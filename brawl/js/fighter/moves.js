/* 기술 실행기. 기술은 데이터다:
 * { id, frames, keys: [{t, pose, stiff}], hits: [{from, to, parts, dmg, kb:{base, growth, angle}, vRef}],
 *   forces: [{from, to, on, accel:[ax, ay]}] }
 * 키프레임은 보간하지 않는다: 각 키의 시각부터 그 포즈를 목표로 삼고, 실제 움직임은 모터가 만든다(물리로 휘두름). */
import { resolvePose } from './poses.js';

export function startMove(def) {
  return { def, frame: 0, hitSets: def.hits.map(() => new Set()), done: false };
}

export function advanceMove(run) {
  run.frame++;
  if (run.frame >= run.def.frames) run.done = true;
}

/** 지금 프레임의 목표 포즈와 모터 세기. */
export function movePose(run) {
  const keys = run.def.keys;
  let k = keys[0];
  for (const key of keys) if (key.t <= run.frame) k = key;
  return { pose: resolvePose(k.pose), stiff: k.stiff ?? 1 };
}

/** 지금 열려 있는 타격 창들: [{index, hit}]. */
export function activeHits(run) {
  const out = [];
  run.def.hits.forEach((hit, index) => {
    if (run.frame >= hit.from && run.frame < hit.to) out.push({ index, hit });
  });
  return out;
}

export function activeForces(run) {
  return (run.def.forces || []).filter((f) => run.frame >= f.from && run.frame < f.to);
}
