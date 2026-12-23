/* 코스 조각 다섯 가지. 전부 조각 자기 좌표다: 입구는 원점, +X를 본다, 바닥 가운데가 길(path)이다.
 * 조각 하나가 삼각형 메시를 내고, 물리와 화면이 같은 메시를 쓴다.
 * 이음매(출발의 출구 ~ 결승의 입구)의 단면은 전부 표준 홈과 같아서 꼭짓점이 그대로 맞물린다. */
import { TUNING } from './tuning.js';
import { add, sub, scale, dot, cross, norm, len, rotY, forward, yawOf } from './geom.js';
import { troughProfile, sweep, capMesh, straightPath, arcPath, joinPaths, placePath, remeasure } from './sweep.js';

export const MODULE_TYPES = ['start', 'slope', 'bank', 'funnel', 'finish'];
const RAD = Math.PI / 180;
const UP = [0, 1, 0];
const T = TUNING;

export const standardProfile = () => troughProfile({ width: T.trackWidth, wallL: T.wallHeight, wallR: T.wallHeight, corner: T.cornerRadius });

/** 폴리라인에서 가장 가까운 점의 s. */
function projectS(path, p, from = 0, to = path.length - 1) {
  let best = Infinity, bestS = path[from].s;
  for (let i = from; i < to; i++) {
    const a = path[i].pos, b = path[i + 1].pos, ab = sub(b, a);
    const l2 = dot(ab, ab);
    const t = l2 > 0 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / l2)) : 0;
    const d = sub(p, add(a, scale(ab, t)));
    const dd = dot(d, d);
    if (dd < best) { best = dd; bestS = path[i].s + t * (path[i + 1].s - path[i].s); }
  }
  return bestS;
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const tagged = (samples, part) => samples.map((s) => ({ ...s, part }));

function finishModule(type, params, parts) {
  const { path } = parts;
  const length = path.at(-1).s;
  const last = path.at(-1);
  const exit = parts.exit ?? { pos: last.pos.slice(), yaw: yawOf(norm([last.fwd[0], 0, last.fwd[2]])) };
  const progress = parts.progress ?? ((p) => projectS(path, p));
  return { type, params, length, exit, ...parts, progress: (p, prev) => clamp(progress(p, prev), 0, length) };
}

/* ── 출발: 게이트 뒤 우리(폭 18) → 게이트 → 좁아지는 비탈(18→12) ─────────────────── */
const PEN_W = 18, PEN_L = 8, PEN_GRADE = 2, RAMP_L = 40, RAMP_GRADE = 8;
const SLOT_DX = 2.6, SLOT_DZ = 2.4;

function buildStart() {
  const pen = straightPath({ length: PEN_L, grade: PEN_GRADE, n: 3 });
  const rampN = 9;
  const path = joinPaths(pen, straightPath({ length: RAMP_L, grade: RAMP_GRADE, n: rampN }));
  const wide = troughProfile({ width: PEN_W, wallL: T.wallHeight, wallR: T.wallHeight, corner: T.cornerRadius });
  const profAt = (i) => {
    if (i < pen.length) return wide;
    const k = i - (pen.length - 1);
    if (k === rampN - 1) return standardProfile();
    return troughProfile({ width: PEN_W + (T.trackWidth - PEN_W) * (k / (rampN - 1)), wallL: T.wallHeight, wallR: T.wallHeight, corner: T.cornerRadius });
  };
  const floorY = (x) => -x * Math.tan(PEN_GRADE * RAD);
  const slots = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
    const x = 6.6 - SLOT_DX * r;
    slots.push([x, floorY(x) + T.radius + 0.05, (c - 2.5) * SLOT_DZ]);
  }
  const gate = { look: 'gate', ...capMesh(pen.at(-1), wide) };
  return finishModule('start', {}, {
    meshes: [{ look: 'track', ...sweep(path, profAt) }, { look: 'track', ...capMesh(path[0], wide) }],
    gate, slots, path,
  });
}

/* ── 비탈 ──────────────────────────────────────────────────────────────────────── */
function buildSlope({ length, grade }) {
  const path = straightPath({ length, grade, n: Math.max(2, Math.ceil(length / 25) + 1) });
  return finishModule('slope', { length, grade }, { meshes: [{ look: 'track', ...sweep(path, standardProfile()) }], path });
}

/* ── 기운 커브: 바깥 벽이 가운데서 bankWallExtra만큼 높다(양끝은 표준) ──────────────── */
function buildBank({ radius, angle, grade, bank }) {
  const L = radius * Math.abs(angle) * RAD, n = Math.ceil(L / 4) + 1, hw = T.trackWidth / 2;
  // 단면 안 어디든 내리막이 비탈의 bankKeepSlope만큼 남게 기울기를 제한한다(낙차가 모자란 짧은 커브).
  const maxSin = ((1 - T.bankKeepSlope) * Math.tan(grade * RAD) * L) / (2 * hw);
  const tilt = Math.min(bank, Math.asin(Math.min(1, maxSin)) / RAD);
  const path = arcPath({ radius, angle, grade, bank: tilt, n, halfWidth: hw });
  const left = angle > 0;   // 왼쪽으로 돌면 중심이 왼쪽 → 바깥은 오른쪽
  const profAt = (i) => {
    const extra = T.bankWallExtra * Math.sin(Math.PI * (i / (n - 1)));
    return troughProfile({ width: T.trackWidth, corner: T.cornerRadius,
      wallL: T.wallHeight + (left ? 0 : extra), wallR: T.wallHeight + (left ? extra : 0) });
  };
  return finishModule('bank', { radius, angle, grade, bank }, {
    meshes: [{ look: 'track', ...sweep(path, profAt) }], path, exit: { pos: path.at(-1).pos.slice(), yaw: angle * RAD },
  });
}

/* ── 깔때기: 활강로 → 원뿔 안을 빙글빙글 → 가운데 구멍 → 아래 출구 홈 ───────────────── */
function buildFunnel({ rim: R, cone, hand, exitTurn }) {
  const hole = T.funnelHole, tc = Math.tan(cone * RAD);
  const chute = tagged(straightPath({ length: T.funnelChute, grade: 4, n: 5 }), 'chute');
  const E = chute.at(-1).pos;
  const r0 = R - T.funnelInset;
  const yr = E[1] - T.funnelGap;                     // 원뿔 테두리 높이
  const yh = yr - (R - hole) * tc;                   // 구멍 높이
  const coneY = (r) => yr - (R - r) * tc;
  const C = [E[0], yr, -hand * r0];
  const d0 = [0, 0, hand];                           // C → E 방향(수평)
  const Theta = 2 * Math.PI * T.funnelTurns;

  // 원뿔(고리 면)과 테두리 벽
  const SEG = 48, RINGS = 8, cv = [], ci = [];
  const ringPt = (r, a, y) => [C[0] + r * Math.cos(a), y, C[2] + r * Math.sin(a)];
  for (let i = 0; i <= RINGS; i++) {
    const r = R - ((R - hole) * i) / RINGS;
    for (let j = 0; j < SEG; j++) cv.push(...ringPt(r, (2 * Math.PI * j) / SEG, coneY(r)));
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = a + SEG, d = b + SEG;
    ci.push(a, b, c, b, d, c);
  }
  const wv = [], wi = [];
  for (let j = 0; j < SEG; j++) {
    const a = (2 * Math.PI * j) / SEG;
    wv.push(...ringPt(R, a, yr), ...ringPt(R, a, yr + T.funnelWall));
  }
  for (let j = 0; j < SEG; j++) {
    const a = 2 * j, b = 2 * ((j + 1) % SEG);
    wi.push(a, b, a + 1, b, b + 1, a + 1);
  }

  // 나선(진행값·카메라용): θ에 고르게 96마디
  const NS = 96, spiralRaw = [];
  for (let i = 0; i <= NS; i++) {
    const th = (Theta * i) / NS, r = r0 - ((r0 - hole) * th) / Theta;
    const dir = rotY(d0, hand * th);
    const pos = [C[0] + dir[0] * r, coneY(r), C[2] + dir[2] * r];
    const h = rotY([1, 0, 0], hand * th);           // 접선(θ=0에서 +X)
    spiralRaw.push({ pos, fwd: h, up: UP.slice(), right: cross(h, UP), part: 'spiral' });
  }

  // 출구 홈: 구멍 아래 H에 떨어지고 exitTurn 방향으로 나간다. H보다 4만큼 뒤에서 시작해 막는다.
  const yaw = exitTurn * RAD, d = forward(yaw);
  const H = [C[0], yh - T.funnelFall, C[2]];
  const back = 4, tg4 = Math.tan(4 * RAD);
  const S0 = [H[0] - d[0] * back, H[1] + back * tg4, H[2] - d[2] * back];
  const trough = placePath(joinPaths(straightPath({ length: back, grade: 4, n: 2 }),
    straightPath({ length: R + 12, grade: 4, n: Math.ceil((R + 12) / 10) + 1 })), { pos: S0, yaw });
  const exitPart = tagged(trough.slice(1), 'exit');
  const dropFwd = norm([d[0], -1, d[2]]);
  const drop = [{ pos: [C[0], yh, C[2]], fwd: dropFwd, up: UP.slice(), right: cross(d, UP), part: 'drop' }];

  const path = remeasure([...chute, ...spiralRaw, ...drop, ...exitPart]);
  const iSp0 = chute.length, iSp1 = iSp0 + NS, iDrop = iSp1 + 1;
  const sp0 = path[iSp0].s;

  const progress = (p, prevS = -Infinity) => {
    if (p[1] < yh - 2) return projectS(path, p, iDrop, path.length - 1);
    const dx = p[0] - C[0], dz = p[2] - C[2], rh = Math.hypot(dx, dz);
    // 구멍 안: 나선을 다 돌고 떨어지는 중이다. 반지름이 작으면 각도가 의미 없으니 나선 끝 → drop → 출구에 투영
    if (rh < hole && p[1] < yr + T.funnelWall) return projectS(path, p, iSp1, path.length - 1);
    if (rh <= R + 1 && p[1] < yr + T.funnelWall) {
      // 바퀴 수는 직전 값을 따라 센다(반지름만 보면 같은 반지름을 도는 구슬이 반 바퀴마다 뒤로 뛴다)
      let fracPrev = 0;
      if (prevS > sp0) {
        let k = iSp0;
        while (k < iSp1 && path[k + 1].s < prevS) k++;
        fracPrev = k >= iSp1 ? 1 : (k - iSp0 + (prevS - path[k].s) / (path[k + 1].s - path[k].s)) / NS;
      }
      const thPrev = clamp(fracPrev, 0, 1) * Theta;
      let phi = hand * (yawOf([dx, 0, dz]) - yawOf(d0));
      phi = ((phi % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const k = Math.max(0, Math.round((thPrev - phi) / (2 * Math.PI)));
      const frac = clamp((phi + 2 * Math.PI * k) / Theta, 0, 1) * NS;
      const i = Math.min(NS - 1, Math.floor(frac));
      return path[iSp0 + i].s + (frac - i) * (path[iSp0 + i + 1].s - path[iSp0 + i].s);
    }
    return projectS(path, p, 0, iSp0 - 1);
  };

  const std = standardProfile();
  return finishModule('funnel', { rim: R, cone, hand, exitTurn }, {
    meshes: [
      { look: 'track', ...sweep(chute, std) },
      { look: 'funnel', vertices: new Float64Array(cv), indices: new Uint32Array(ci) },
      { look: 'funnel', vertices: new Float64Array(wv), indices: new Uint32Array(wi) },
      { look: 'track', ...sweep(trough, std) },
      { look: 'track', ...capMesh(trough[0], std) },
    ],
    path, center: C, hand, exit: { pos: path.at(-1).pos.slice(), yaw }, progress,
  });
}

/* ── 결승: 2° 홈 100(결승선 x=60) → 평평한 그릇 40 → 막음 ──────────────────────────── */
function buildFinish() {
  const path = joinPaths(straightPath({ length: 100, grade: 2, n: 6 }), straightPath({ length: 40, grade: 0, n: 3 }));
  const std = standardProfile();
  const line = path[3];                               // x = 60
  return finishModule('finish', {}, {
    meshes: [{ look: 'track', ...sweep(path, std) }, { look: 'track', ...capMesh(path.at(-1), std) }],
    path, finishLine: { pos: line.pos.slice(), normal: norm([line.fwd[0], 0, line.fwd[2]]), s: line.s },
  });
}

export function buildModule(type, params = {}) {
  switch (type) {
    case 'start': return buildStart();
    case 'slope': return buildSlope(params);
    case 'bank': return buildBank(params);
    case 'funnel': return buildFunnel(params);
    case 'finish': return buildFinish();
    default: throw new Error(`모르는 조각: ${type}`);
  }
}

export function randomParams(type, rng) {
  switch (type) {
    case 'slope': return { length: rng.int(500, 900), grade: rng.range(2, 3.5) };
    case 'bank': return { radius: rng.range(35, 55), angle: rng.pick([90, -90, 180, -180]), grade: rng.range(3, 4), bank: rng.range(12, 20) };
    case 'funnel': return { rim: rng.range(24, 32), cone: rng.range(10, 13), hand: rng.pick([1, -1]), exitTurn: rng.pick([0, 90, -90, 180]) };
    default: return {};
  }
}
