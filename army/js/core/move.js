/* 명령과 이동: 거점으로 보내기, 귀환, 땅 이동(길 그물), 공중 선회.
 * 도착한 땅 유닛의 위치는 전투(combat.js)만 바꾼다.
 *
 * 땅 유닛은 길을 따라 간다(스펙 §13.1). u.path는 남은 마디이고 첫 칸이 지금 향하는 마디,
 * u.from은 마지막으로 지난 마디다. 마지막 칸(목적지 마디)에는 한가운데로 가지 않고 곧장 설 자리(tx,ty)로 간다.
 * path가 비어 있으면 곧장 (tx,ty)로 간다. */

import { C, LINES, MAP, POINT, NODES } from './data.js';
import { rand } from './rng.js';
import { nearBase } from './units.js';
import { findPath, pathCost, roadBetween, railUsable, nodeOfPlace, baseNode } from './roads.js';

export const ORBIT_R = { fighter: 70, heli: 70, bomber: 100 };

// 도착해서 설 자리. 땅 유닛은 거점 안 자기 편 쪽 절반, 공중은 중심(선회는 moveStep이 한다)
export function postFor(state, side, dest, line) {
  if (dest === 'base') return nearBase(state, side);
  const p = POINT[dest];
  if (LINES[line].air) return { x: p.x, y: p.y };
  // 플레이어는 왼쪽 반원(90°~270°), 상대는 오른쪽 반원
  const a = Math.PI / 2 + rand(state) * Math.PI + (side === 'enemy' ? Math.PI : 0);
  const d = Math.sqrt(rand(state)) * MAP.ZONE_R * 0.8;
  return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
}

// 내 편이고 살아 있는 유닛만 움직인다. 명령을 받은 대수를 돌려준다.
// manual은 플레이어가 직접 내린 명령인지다. 자동화(하늘 유닛 복귀, 자동 출격)는 그런 유닛을 뒤집지 않는다.
export function sendUnits(state, side, ids, dest, manual = false) {
  if (dest !== 'base' && !POINT[dest]) return 0;
  const want = new Set(ids);
  let n = 0;
  for (const u of state.units) {
    if (!want.has(u.id) || u.side !== side || u.hp <= 0) continue;
    n++;
    u.idle = 0; u.manual = manual;
    if (u.dest === dest) continue;   // 이미 그곳으로 가거나 그곳에 있다
    const t = postFor(state, side, dest, u.line);
    u.dest = dest; u.target = null;
    u.tx = t.x; u.ty = t.y;
    if (!LINES[u.line].air) routeFrom(state, u);
    u.at = null;
  }
  return n;
}

// u.dest까지 경로를 다시 잡는다(땅 유닛). u.at은 아직 떠나기 전의 자리다.
export function routeFrom(state, u) {
  const side = u.side, to = nodeOfPlace(side, u.dest);
  if (u.at !== null) {
    // 거점이나 본진에 서 있으면 이미 그 마디에 있는 것으로 친다. 구역 한가운데로 걸어 들어갔다 나오지 않는다
    u.from = nodeOfPlace(side, u.at);
    u.path = findPath(state, side, u.from, to).slice(1);
    return;
  }
  if (u.from && u.path && u.path.length) {
    // 길 위: 가던 쪽 끝과 되돌아가는 쪽 끝 중 전체 시간이 덜 드는 쪽
    const ahead = u.path[0], back = u.from;
    const road = roadBetween(back, ahead);
    const sp = road && railUsable(state, side, road) ? C.RAIL_SPEED : 1;
    const cost = (c) => Math.hypot(u.x - NODES[c].x, u.y - NODES[c].y) / sp + pathCost(state, side, findPath(state, side, c, to));
    if (cost(back) < cost(ahead) - 1e-9) { u.from = ahead; u.path = findPath(state, side, back, to); }
    else u.path = findPath(state, side, ahead, to);
    return;
  }
  // 길을 모르는 유닛(판 1 저장에서 옮겨 온 유닛): 가장 가까운 마디부터. 상대 본진은 빼고
  const foe = baseNode(side === 'player' ? 'enemy' : 'player');
  let near = null, best = Infinity;
  for (const [id, q] of Object.entries(NODES)) {
    const d = Math.hypot(u.x - q.x, u.y - q.y);
    if (id !== foe && d < best) { best = d; near = id; }
  }
  u.from = null;
  u.path = findPath(state, side, near, to);
}

function groundStep(state, u, step) {
  const path = u.path || (u.path = []);
  if (!path.length) {
    if (stepToward(u, u.tx, u.ty, step)) { u.at = u.dest; u.from = null; }
    return;
  }
  const road = u.from ? roadBetween(u.from, path[0]) : null;
  const s = road && railUsable(state, u.side, road) ? step * C.RAIL_SPEED : step;
  if (path.length === 1) {
    // 마지막 구간: 목적지 마디의 한가운데가 아니라 설 자리로
    if (stepToward(u, u.tx, u.ty, s)) { u.at = u.dest; u.from = null; u.path = []; }
    return;
  }
  const q = NODES[path[0]];
  if (stepToward(u, q.x, q.y, s)) {
    u.from = path[0];
    // 마디마다 남은 경로를 다시 정한다. 그 사이 철도가 깔리거나 주인이 바뀌었으면 여기서 반영된다
    u.path = findPath(state, u.side, u.from, nodeOfPlace(u.side, u.dest)).slice(1);
  }
}

// (x,y)를 (tx,ty) 쪽으로 최대 step만큼. 닿으면 true. 거리 0이어도 NaN이 나지 않는다.
export function stepToward(u, tx, ty, step) {
  const dx = tx - u.x, dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  if (d <= step || d < 1e-9) { u.x = tx; u.y = ty; return true; }
  u.x += (dx / d) * step; u.y += (dy / d) * step;
  return false;
}

export function moveStep(state, dt) {
  for (const u of state.units) {
    const L = LINES[u.line];
    const step = L.speed * dt;
    if (u.at === null) {
      if (L.air && u.dest !== 'base') {
        const p = POINT[u.dest];
        stepToward(u, p.x, p.y, step);
        if (Math.hypot(u.x - p.x, u.y - p.y) <= MAP.ZONE_R) {
          u.at = u.dest;
          u.ang = Math.atan2(u.y - p.y, u.x - p.x);
        }
      } else if (L.air) {
        if (stepToward(u, u.tx, u.ty, step)) u.at = u.dest;
      } else {
        groundStep(state, u, step);
      }
    } else if (L.air && u.at !== 'base') {
      // 선회: 원 위의 점이 돌고, 유닛은 그 점을 쫓는다(구역 안에서 안으로만 움직인다)
      const p = POINT[u.at];
      const r = ORBIT_R[u.line];
      u.ang += (L.speed * 0.6 / r) * dt;
      stepToward(u, p.x + Math.cos(u.ang) * r, p.y + Math.sin(u.ang) * r, step);
    }
  }
}
