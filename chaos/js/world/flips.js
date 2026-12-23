/* 역회전 플립. 관절마다 앵커 각도를 두고, 거기서 2π 이상 벗어나면 한 바퀴 돈 것이다. (스펙 §3.2)
 * 한 방향으로 빙빙 도는 것은 규칙 운동이라 세지 않는다 — 바로 전 한 바퀴와 반대 방향으로 돈 바퀴만 센다.
 * floor(θ/2π)의 변화로 세면 0 근처에서 흔들릴 때마다 오탐이 나므로 앵커 방식을 쓴다.
 * 1번 관절(인덱스 0)은 모터가 돌리는 것이라 세지 않는다.
 * 쿨다운은 시간이 아니라 끝 추가 움직인 거리(팔 길이)로 깎는다: 시간으로 깎으면 같은 운동을 빨리 돌릴수록
 * 쿨다운이 덮는 운동이 늘어 세는 수가 속도에 묶인다. */

import { FLIP_COOLDOWN } from '../physics/constants.js';

const TAU = Math.PI * 2;

export function createFlipTracker(theta) {
  return {
    anchor: theta.slice(),
    cooldown: new Array(theta.length).fill(0),
    lastDir: new Array(theta.length).fill(0),      // 관절별 마지막 한 바퀴 방향 (−1, 0 = 아직 없음, +1)
  };
}

/** 이번 스텝에 인정된 역회전 플립 수. progress는 이번 스텝에 끝 추가 움직인 거리(팔 길이, 잡은 동안은 0).
 * 쿨다운 안의 회전은 앵커·방향만 옮기고 세지 않는다. */
export function updateFlips(tr, theta, progress) {
  let count = 0;
  for (let i = 0; i < theta.length; i++) {
    tr.cooldown[i] = Math.max(0, tr.cooldown[i] - progress);
    const d = theta[i] - tr.anchor[i];
    if (!(Math.abs(d) >= TAU)) continue;           // NaN이면 아무 일도 하지 않는다
    const dir = Math.sign(d);
    tr.anchor[i] += TAU * dir;
    if (i === 0) continue;
    const prev = tr.lastDir[i];
    tr.lastDir[i] = dir;
    if (prev === 0 || prev === dir) continue;
    if (tr.cooldown[i] > 0) continue;
    tr.cooldown[i] = FLIP_COOLDOWN;
    count++;
  }
  return count;
}

/** 관절이 늘었을 때(구매·로드) 길이를 맞춘다. */
export function syncFlipTracker(tr, theta) {
  if (!tr.lastDir) tr.lastDir = new Array(tr.anchor.length).fill(0);
  while (tr.anchor.length < theta.length) {
    tr.anchor.push(theta[tr.anchor.length]);
    tr.cooldown.push(0);
    tr.lastDir.push(0);
  }
  return tr;
}
