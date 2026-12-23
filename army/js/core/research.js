/* 연구: 줄기마다 레벨 상한을 하나씩 올린다. 병과마다 동시에 하나씩. */

import { BRANCH_OF, researchCost, researchTime, modelName, labSpeed, aiResearchSpeed } from './data.js';
import { ok, fail } from './economy.js';

// 연구가 1초에 몇 초분 진행되는가. 플레이어는 연구소, 상대국은 시간 곡선(스펙 §6.4)
export function researchSpeed(state, side) {
  if (side === 'enemy') return aiResearchSpeed(state.time);
  let sp = 1;
  for (const b of state.sides[side].buildings) if (b.kind === 'lab') sp += labSpeed(b.level);
  return sp;
}

// 시간은 지금 연구 속도로 나눈, 실제로 걸릴 초다
export function researchInfo(state, side, line) {
  const s = state.sides[side];
  const sp = researchSpeed(state, side);
  const cap = s.caps[line];
  const nextCap = cap + 1;
  const slot = s.research[BRANCH_OF[line]];
  return {
    cap,
    nextCap,
    nextName: modelName(line, nextCap),
    cost: researchCost(line, nextCap),
    time: researchTime(line, nextCap) / sp,
    busy: slot !== null,
    active: slot && slot.line === line ? { left: slot.left / sp, total: researchTime(line, slot.toCap) / sp } : null,
  };
}

export function startResearch(state, side, line) {
  const s = state.sides[side];
  const branch = BRANCH_OF[line];
  if (!branch) return fail('bad');
  if (s.research[branch] !== null) return fail('busy');
  const toCap = s.caps[line] + 1;
  const cost = researchCost(line, toCap);
  if (s.money < cost) return fail('money');
  s.money -= cost;
  s.research[branch] = { line, toCap, left: researchTime(line, toCap) };
  return ok;
}

export function researchStep(state, dt) {
  for (const side of ['player', 'enemy']) {
    const s = state.sides[side];
    let sp = 0;   // 연구 중일 때만 센다
    for (const branch of Object.keys(s.research)) {
      const r = s.research[branch];
      if (!r) continue;
      if (!sp) sp = researchSpeed(state, side);
      r.left -= dt * sp;
      if (r.left > 1e-9) continue;
      s.caps[r.line] = Math.max(s.caps[r.line], r.toCap);
      s.research[branch] = null;
      state.events.push({ type: 'research', side, line: r.line, cap: r.toCap });
    }
  }
}
