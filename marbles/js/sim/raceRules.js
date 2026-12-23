/* 경주 규칙: 끼임 시계, 결승 보간, 순서, 종료 판정, 툭 속도. 물리와 무관한 순수 함수. */
import { TUNING as T } from './tuning.js';
import { add, scale, norm, cross } from './geom.js';

export function createStuckWatch() {
  return { best: -Infinity, since: 0, nudges: 0 };
}

/** 진행값 s가 시각 t에 들어올 때마다 부른다. watch를 고친다. */
export function stuckStep(watch, s, t) {
  if (s > watch.best + T.stuckEpsilon) {
    watch.best = s; watch.since = t;
    return 'none';
  }
  if (t - watch.since < T.stuckTime) return 'none';
  if (watch.nudges < T.maxNudges) {
    watch.nudges++; watch.since = t;
    return 'nudge';
  }
  return 'stuck';
}

/** 결승면까지의 부호 거리가 스텝 동안 d0 → d1로 바뀌었을 때, 넘은 시각(선형 보간). 안 넘었으면 null. */
export function crossingTime(d0, d1, tEnd, dt) {
  if (!(d0 < 0 && d1 >= 0)) return null;
  return tEnd - dt + (dt * -d0) / (d1 - d0);
}

/** 한 스텝에 여럿이 넘으면 보간 시각 순, 같으면 id 순. */
export function sortCrossings(list) {
  return [...list].sort((a, b) => a.t - b.t || a.id - b.id);
}

const byProgress = (a, b) => b.progress - a.progress || a.id - b.id;

/** 결승(순위) → 달리는 중(진행값) → 나머지(진행값). id 배열. */
export function raceOrder(marbles) {
  const fin = marbles.filter((m) => m.status === 'finished').sort((a, b) => a.place - b.place);
  const run = marbles.filter((m) => m.status === 'racing').sort(byProgress);
  const out = marbles.filter((m) => m.status !== 'finished' && m.status !== 'racing').sort(byProgress);
  return [...fin, ...run, ...out].map((m) => m.id);
}

export function shouldEnd({ marbles, raceTime, firstFinish }) {
  if (!marbles.some((m) => m.status === 'racing')) return true;
  if (firstFinish !== null && raceTime - firstFinish >= T.finishGrace) return true;
  return raceTime >= T.raceTimeLimit;
}

/** 끼인 구슬을 앞·위로 살짝 띄우는 속도 변화. 옆 성분은 rng로. */
export function nudgeVelocity(rng, fwd) {
  const h = norm([fwd[0], 0, fwd[2]]);
  const right = cross(h, [0, 1, 0]);
  const u = rng.range(-0.4, 0.4);
  return scale(norm(add(add(scale(fwd, 0.6), [0, 0.7, 0]), scale(right, u))), T.nudgeSpeed);
}
