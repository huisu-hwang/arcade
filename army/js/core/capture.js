/* 점령: 게이지는 −100(상대)부터 +100(나)까지. 땅 유닛만 점령한다. */

import { C, LINES } from './data.js';

export function captureStep(state, dt) {
  const power = new Map();   // 거점 id → { player, enemy }
  for (const u of state.units) {
    if (u.at === null || u.at === 'base' || u.hp <= 0 || LINES[u.line].air) continue;
    if (!power.has(u.at)) power.set(u.at, { player: 0, enemy: 0 });
    power.get(u.at)[u.side] += LINES[u.line].capture;
  }
  for (const p of state.points) {
    const pw = power.get(p.id);
    if (!pw) continue;
    if ((pw.player > 0) === (pw.enemy > 0)) continue;   // 양쪽 다 있거나(다툼) 점령력 0
    const side = pw.player > 0 ? 'player' : 'enemy';
    const dir = side === 'player' ? 1 : -1;
    const rate = C.CAPTURE_RATE * Math.min(pw[side], C.CAPTURE_POWER_CAP);
    p.gauge = Math.max(-100, Math.min(100, p.gauge + dir * rate * dt));
    if (p.owner && p.owner !== side && p.gauge * dir >= 0) p.owner = null;   // 0을 지나거나 닿으면 중립
    if (p.gauge === dir * 100 && p.owner !== side) {
      p.owner = side;
      state.events.push({ type: 'capture', point: p.id, side });
    }
  }
}
