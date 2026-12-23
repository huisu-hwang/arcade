/* 지도에서 고르기. 좌표는 전부 논리(월드) 좌표다. */

import { MAP } from '../core/data.js';
import { reserveOf } from '../core/dispatch.js';

export const PICK_R = 12;

const mine = (state, side) => state.units.filter((u) => u.side === side && u.hp > 0);

// 반지름 안의 가장 가까운 내 유닛
export function pickUnit(state, side, wx, wy) {
  let best = null, bd = PICK_R;
  for (const u of mine(state, side)) {
    const d = Math.hypot(u.x - wx, u.y - wy);
    if (d <= bd) { bd = d; best = u.id; }
  }
  return best;
}

export function unitsInBox(state, side, box) {
  const x1 = Math.min(box.x1, box.x2), x2 = Math.max(box.x1, box.x2);
  const y1 = Math.min(box.y1, box.y2), y2 = Math.max(box.y1, box.y2);
  return mine(state, side).filter((u) => u.x >= x1 && u.x <= x2 && u.y >= y1 && u.y <= y2).map((u) => u.id);
}

export function pointAt(wx, wy) {
  const p = MAP.points.find((q) => Math.hypot(q.x - wx, q.y - wy) <= MAP.ZONE_R);
  return p ? p.id : null;
}

// 본진 사각형(render.js의 그림과 같은 크기) 안인가
export function baseAt(side, wx, wy) {
  const b = MAP.bases[side];
  return Math.abs(wx - b.x) <= 80 && Math.abs(wy - b.y) <= 130;
}

// 죽었거나 남의 것이 된 id를 뺀다
export function pruneSelection(state, side, ids) {
  const alive = new Set(mine(state, side).map((u) => u.id));
  return ids.filter((id) => alive.has(id));
}

export function reserveCounts(state, side) {
  const out = {};
  for (const u of reserveOf(state, side)) out[u.line] = (out[u.line] || 0) + 1;
  return out;
}
