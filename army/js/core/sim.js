/* 한 틱(DT초)의 순서. 브라우저 루프와 페이스 봇이 같은 step을 쓴다. */

import { C, DT } from './data.js';
import { earn } from './economy.js';
import { researchStep } from './research.js';
import { produceStep } from './buildings.js';
import { aiStep } from './ai.js';
import { autoDispatchStep } from './dispatch.js';
import { moveStep } from './move.js';
import { combatStep } from './combat.js';
import { captureStep } from './capture.js';
import { healAtBase } from './units.js';

export function step(state) {
  if (state.paused) return;
  state.time += DT;
  for (const u of state.units) { u.px = u.x; u.py = u.y; }
  earn(state, DT);
  researchStep(state, DT);
  produceStep(state, DT);
  aiStep(state, DT);
  autoDispatchStep(state, DT);
  moveStep(state, DT);
  combatStep(state, DT);
  captureStep(state, DT);
  healAtBase(state, DT);
  if (state.events.length > C.EVENTS_MAX) state.events.splice(0, state.events.length - C.EVENTS_MAX);
}

export function runFor(state, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) step(state);
}

export function togglePause(state) {
  state.paused = !state.paused;
}
