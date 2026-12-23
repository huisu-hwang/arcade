/* 돈: 거점 배율, 수입, 벌기, 본진 넓히기. */

import { C, POINT, factoryIncome, aiBaseIncome, slotCost } from './data.js';

export const ok = { ok: true };
export const fail = (reason) => ({ ok: false, reason });

// 플레이어는 쥔 거점의 배율을 모두 곱한다. 상대국은 더한다(1 + Σ(배율−1), 다 쥐어도 4배):
// 상대국이 초반 땅따먹기 한 번으로 눈덩이처럼 불어나 사람이 따라잡지 못하는 일을 막는다
export function pointMult(state, side) {
  let m = 1;
  for (const p of state.points) {
    if (p.owner !== side) continue;
    if (side === 'enemy') m += POINT[p.id].mult - 1; else m *= POINT[p.id].mult;
  }
  return m;
}

// 플레이어는 공장 수입, 상대국은 국력 곡선. 둘 다 거점 배율을 곱한다.
export function incomeOf(state, side) {
  const s = state.sides[side];
  const base = side === 'player'
    ? s.buildings.reduce((sum, b) => sum + (b.kind === 'factory' ? factoryIncome(b.level) : 0), 0)
    : aiBaseIncome(state.time);
  return base * pointMult(state, side);
}

export function earn(state, dt) {
  for (const side of ['player', 'enemy']) state.sides[side].money += incomeOf(state, side) * dt;
}

export const freeSlots = (state, side) => state.sides[side].slots - state.sides[side].buildings.length;

export const nextSlotCost = (state, side) => slotCost(state.sides[side].slots - C.START_SLOTS);

export function buySlot(state, side) {
  const s = state.sides[side];
  const cost = nextSlotCost(state, side);
  if (s.money < cost) return fail('money');
  s.money -= cost;
  s.slots += 1;
  return ok;
}
