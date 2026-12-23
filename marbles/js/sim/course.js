/* 코스 조립: 시드로 조각 배치를 정하고, 앞 조각의 출구 틀에 다음 조각을 놓는다.
 * 바로 이웃이 아닌 조각과 겹치면 다시 뽑는다(같은 rng를 이어 써서 결정적). */
import { TUNING } from './tuning.js';
import { createRng, hashSeed } from './rng.js';
import { buildModule, randomParams } from './modules.js';
import { courseName } from './names.js';
import { sub, dot, cross, lerp, norm, rotY, forward, toWorld, toLocal, compose, transformMesh, aabb, mergeBoxes, aabbOverlap } from './geom.js';

const OVERLAP_MARGIN = 10;
const PARAM_RETRIES = 8;
const COURSE_RETRIES = 20;

/** 1단계 배치: 길이 6~9, 깔때기 정확히 2개(이웃 아님), 같은 종류 연속 없음, 나머지는 비탈·커브. */
export function planMiddle(rng) {
  const n = rng.int(6, 9);
  const i = rng.int(0, n - 3), j = rng.int(i + 2, n - 1);
  const out = [];
  for (let k = 0; k < n; k++) {
    if (k === i || k === j) { out.push('funnel'); continue; }
    const prev = out[k - 1];
    out.push(prev === 'slope' ? 'bank' : prev === 'bank' ? 'slope' : rng.pick(['slope', 'bank']));
  }
  return out;
}

function tryPlace(types, rng) {
  let frame = { pos: [0, 0, 0], yaw: 0 }, s0 = 0;
  const mods = [];
  for (const type of types) {
    let placed = null;
    for (let k = 0; k < PARAM_RETRIES && !placed; k++) {
      const mod = buildModule(type, randomParams(type, rng));
      const worldMeshes = mod.meshes.map((m) => transformMesh(m, frame));
      const box = mergeBoxes(worldMeshes.map((m) => aabb(m.vertices)));
      if (mods.slice(0, -1).some((o) => aabbOverlap(o.box, box, OVERLAP_MARGIN))) continue;
      const out = compose(frame, mod.exit);
      const fwd = forward(out.yaw);
      placed = { ...mod, frame, s0, box, worldMeshes, exitWorld: { pos: out.pos, fwd, right: cross(fwd, [0, 1, 0]) } };
    }
    if (!placed) return null;
    mods.push(placed);
    s0 += placed.length;
    frame = compose(frame, placed.exit);
  }
  return mods;
}

export function buildCourse(seed, { middle } = {}) {
  const rng = createRng(hashSeed(seed, 1));
  const name = courseName(createRng(hashSeed(seed, 2)));
  let mods = null;
  for (let attempt = 0; attempt < COURSE_RETRIES && !mods; attempt++) {
    mods = tryPlace(['start', ...(middle ?? planMiddle(rng)), 'finish'], rng);
  }
  if (!mods) throw new Error(`코스를 겹치지 않게 놓지 못했다 (시드 ${seed})`);
  return finalize(seed, name, mods);
}

function finalize(seed, name, mods) {
  const start = mods[0], fin = mods.at(-1);
  const meshes = mods.flatMap((m) => m.worldMeshes);
  let minY = Infinity;
  for (const m of meshes) for (let k = 1; k < m.vertices.length; k += 3) if (m.vertices[k] < minY) minY = m.vertices[k];
  const length = fin.s0 + fin.length;
  const last = mods.length - 1;

  const moduleAt = (s) => {
    let i = 0;
    while (i < last && mods[i + 1].s0 <= s) i++;
    return i;
  };

  /** 진행값 s의 가운데 선 위치와 진행 방향(세계 좌표). */
  function frameAt(s) {
    const S = Math.min(length, Math.max(0, s));
    const m = mods[moduleAt(S)], ls = S - m.s0, path = m.path;
    let k = 0;
    while (k < path.length - 2 && path[k + 1].s < ls) k++;
    const a = path[k], b = path[k + 1];
    const t = b.s > a.s ? Math.min(1, Math.max(0, (ls - a.s) / (b.s - a.s))) : 0;
    return { pos: toWorld(m.frame, lerp(a.pos, b.pos, t)), fwd: norm(rotY(lerp(a.fwd, b.fwd, t), m.frame.yaw)) };
  }

  /** 구슬 위치의 조각 번호와 진행값. 출구 평면을 지났고, 출구 단면 근처(옆으로 홈 폭 안, 위아래 15 안)면
   *  다음 조각으로 넘어간다. 거리로 자르지 않는 건, 표본 간격이나 빠른 구슬이 출구에서 멀리 떨어져 잡혀도 넘어가게. */
  function locate(moduleIndex, pos, prevS = -Infinity) {
    let mi = moduleIndex;
    while (mi < last) {
      const ex = mods[mi].exitWorld, d = sub(pos, ex.pos);
      const side = Math.abs(dot(d, ex.right));
      if (dot(d, ex.fwd) > 0 && side < TUNING.trackWidth && Math.abs(d[1]) < 3 * TUNING.wallHeight) mi++;
      else break;
    }
    const m = mods[mi];
    return { moduleIndex: mi, s: m.s0 + m.progress(toLocal(m.frame, pos), prevS - m.s0) };
  }

  const fl = fin.finishLine;
  return {
    seed, name,
    modules: mods,
    meshes,
    gate: transformMesh(start.gate, start.frame),
    slots: start.slots.map((p) => toWorld(start.frame, p)),
    finish: { pos: toWorld(fin.frame, fl.pos), normal: rotY(fl.normal, fin.frame.yaw), s: fin.s0 + fl.s },
    length, minY, frameAt, locate,
  };
}
