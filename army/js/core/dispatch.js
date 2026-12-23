/* 자동 출격: 본진 대기 병력을 몇 초마다 우선순위에 따라 한 곳으로 보낸다.
 * 플레이어(스위치)와 상대국(항상 켬)이 같이 쓴다. 이미 나가 있는 유닛은 건드리지 않는다. */

import { C, MAP, POINT, LINES } from './data.js';
import { unitPower, maxHp } from './units.js';
import { sendUnits } from './move.js';
import { other } from './state.js';

export const reserveOf = (state, side) =>
  state.units.filter((u) => u.side === side && u.hp > 0 && u.at === 'base' && u.dest === 'base');

// 그 거점에 있거나 가고 있는 병력의 힘
export function strengthAt(state, side, pointId) {
  let sum = 0;
  for (const u of state.units) {
    if (u.side !== side || u.hp <= 0) continue;
    if (u.at === pointId || (u.at === null && u.dest === pointId)) sum += unitPower(u);
  }
  return sum;
}

// 그 거점에 땅 유닛이 있는가. 점령은 땅 유닛만 하므로 하늘 유닛만 있으면 빼앗길 걱정이 없다
export const groundPresent = (state, side, pointId) =>
  state.units.some((u) => u.side === side && u.hp > 0 && u.at === pointId && !LINES[u.line].air);

export function chooseDest(state, side) {
  const foe = other(side);
  const base = MAP.bases[side];
  // 초반 보호: 처음 AI_GRACE초 동안 상대국은 플레이어 쪽 절반(A·C)으로 오지 않는다
  const grace = side === 'enemy' && state.time < C.AI_GRACE;
  const cands = state.points.filter((p) => !(grace && POINT[p.id].x < MAP.W / 2)).map((p, order) => {
    const enemyHere = groundPresent(state, foe, p.id);
    let rank, key = 0;
    if (p.owner === side && enemyHere) { rank = 1; key = -strengthAt(state, foe, p.id); }
    else if (p.owner === null && enemyHere) rank = 2;
    else if (p.owner === null) rank = 3;
    else if (p.owner === foe) { rank = 4; key = strengthAt(state, foe, p.id); }
    else { rank = 5; key = strengthAt(state, side, p.id); }
    const q = POINT[p.id];
    return { id: p.id, rank, key, d: Math.hypot(q.x - base.x, q.y - base.y), order };
  });
  cands.sort((a, b) => a.rank - b.rank || a.key - b.key || a.d - b.d || a.order - b.order);
  return cands[0].id;
}

export function autoDispatchStep(state, dt) {
  for (const side of ['player', 'enemy']) {
    const s = state.sides[side];
    if (!s.auto) continue;
    s.dispatchIn -= dt;
    if (s.dispatchIn > 1e-9) continue;
    s.dispatchIn += C.DISPATCH_EVERY;
    // 플레이어가 직접 불러들인 유닛은 본진에서 다 나을 때까지 쉬게 둔다
    const reserve = reserveOf(state, side).filter((u) => !(u.manual && u.hp < maxHp(u)));
    if (!reserve.length) continue;
    const dest = chooseDest(state, side);
    // 상대 거점을 칠 때는, 이미 가 있는 병력과 합쳐 지키는 쪽보다 셀 때까지 본진에 모은다
    if (state.points.find((p) => p.id === dest).owner === other(side)) {
      const ours = reserve.reduce((a, u) => a + unitPower(u), 0) + strengthAt(state, side, dest);
      if (ours < strengthAt(state, other(side), dest) * (1 + C.DEFENSE_BONUS) * C.ATTACK_MARGIN) continue;
    }
    sendUnits(state, side, reserve.map((u) => u.id), dest);
  }
}
