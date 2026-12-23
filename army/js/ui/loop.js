/* 프레임마다 몇 틱을 돌릴지. 짧은 공백은 버리고(최대 10틱), 1초가 넘는 공백은 자리 비움으로 넘긴다. */

import { DT } from '../core/data.js';

export const MAX_STEPS = 10;
export const AWAY_MS = 1000;

export function framePlan(accum, elapsedMs) {
  if (!(elapsedMs >= 0)) return { steps: 0, accum, awaySec: 0 };
  if (elapsedMs > AWAY_MS) return { steps: 0, accum, awaySec: elapsedMs / 1000 };
  const a = accum + elapsedMs / 1000;
  let steps = Math.floor(a / DT + 1e-9);
  let rest = Math.max(0, a - steps * DT);
  if (steps > MAX_STEPS) { steps = MAX_STEPS; rest = Math.max(0, a % DT); }
  return { steps, accum: rest, awaySec: 0 };
}
