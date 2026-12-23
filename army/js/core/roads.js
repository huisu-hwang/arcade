/* 길 그물(스펙 §13): 경로 찾기, 보급 지도, 철도 규칙. 순수 모듈이다.
 * 마디 id는 본진 'P'(플레이어)·'E'(상대국)와 거점 id('A','C','M','B','D')다. */

import { C, NODES, ROADS, ROAD } from './data.js';
import { ok, fail } from './economy.js';

const NODE_IDS = Object.keys(NODES);
const NEIGHBORS = Object.fromEntries(NODE_IDS.map((n) => [n, []]));
for (const r of ROADS) {
  NEIGHBORS[r.a].push({ node: r.b, road: r });
  NEIGHBORS[r.b].push({ node: r.a, road: r });
}

export const baseNode = (side) => (side === 'player' ? 'P' : 'E');
const foeBase = (side) => (side === 'player' ? 'E' : 'P');
export const nodeOfPlace = (side, place) => (place === 'base' ? baseNode(side) : place);

export function roadBetween(a, b) {
  return ROAD[`${a}-${b}`] || ROAD[`${b}-${a}`] || null;
}

const ownerOf = (state, node) => state.points.find((p) => p.id === node)?.owner ?? null;

// 그 편이 그 마디를 쥐었는가. 자기 본진은 늘 자기 것, 상대 본진은 늘 아니다
export function holds(state, side, node) {
  if (node === baseNode(side)) return true;
  if (node === foeBase(side)) return false;
  return ownerOf(state, node) === side;
}

export function railUsable(state, side, road) {
  return state.rails.includes(road.id) && holds(state, side, road.a) && holds(state, side, road.b);
}

const legTime = (state, side, road) => road.len / (railUsable(state, side, road) ? C.RAIL_SPEED : 1);

// banned에 든 마디는 지나지도 닿지도 않는 최단 시간 경로. 없으면 null
function dijkstra(state, side, from, to, banned) {
  const dist = { [from]: 0 }, prev = {}, done = new Set();
  for (;;) {
    let cur = null;
    for (const n of NODE_IDS) if (!done.has(n) && dist[n] !== undefined && (cur === null || dist[n] < dist[cur])) cur = n;
    if (cur === null) return null;
    if (cur === to) break;
    done.add(cur);
    for (const { node, road } of NEIGHBORS[cur]) {
      if (done.has(node) || banned.has(node)) continue;
      const d = dist[cur] + legTime(state, side, road);
      if (dist[node] === undefined || d < dist[node] - 1e-9) { dist[node] = d; prev[node] = cur; }
    }
  }
  const path = [to];
  while (path[0] !== from) path.unshift(prev[path[0]]);
  return path;
}

// from에서 to까지 걸리는 시간이 가장 짧은 마디 목록([from, …, to]).
// 상대 본진은 지나지 않는다. 출발·목적지가 아닌 상대 거점은 피하되, 피해서 못 가면 지나간다.
export function findPath(state, side, from, to) {
  if (from === to) return [from];
  const foe = foeBase(side);
  const keep = (n) => n === from || n === to;
  const strict = new Set(NODE_IDS.filter((n) => !keep(n) && (n === foe || (n !== baseNode(side) && ownerOf(state, n) !== null && ownerOf(state, n) !== side))));
  return dijkstra(state, side, from, to, strict)
    || dijkstra(state, side, from, to, new Set(keep(foe) ? [] : [foe]))
    || [from, to];
}

// 경로를 따라 걸리는 시간(속도 1 기준 거리)
export function pathCost(state, side, path) {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += legTime(state, side, roadBetween(path[i - 1], path[i]));
  return sum;
}

// 마디마다 { ok, rail }(스펙 §13.3).
// 자기 마디: 본진에서 자기 마디만 거쳐 닿으면 ok. 그중 쓸 수 있는 철도로만 닿으면 rail.
// 남의 마디: ok인 자기 마디와 길로 바로 이어져 있으면 ok(공격하는 앞쪽).
export function supplyMap(state, side) {
  const reach = (useRoad) => {
    const seen = new Set([baseNode(side)]), queue = [baseNode(side)];
    while (queue.length) {
      const cur = queue.shift();
      for (const { node, road } of NEIGHBORS[cur]) {
        if (seen.has(node) || !holds(state, side, node) || !useRoad(road)) continue;
        seen.add(node); queue.push(node);
      }
    }
    return seen;
  };
  const okOwn = reach(() => true);
  const railOwn = reach((r) => railUsable(state, side, r));
  const map = {};
  for (const n of NODE_IDS) {
    const okNode = holds(state, side, n) ? okOwn.has(n)
      : n !== foeBase(side) && NEIGHBORS[n].some(({ node }) => okOwn.has(node));
    map[n] = { ok: okNode, rail: okNode && railOwn.has(n) };
  }
  return map;
}

// 한 틱 안에서는 sim이 계산해 둔 state.supply를 쓰고, 시각이 다르면 새로 계산한다
export function supplied(state, side, node) {
  const cache = state.supply;
  if (cache && cache.t === state.time && cache[side]) return cache[side][node];
  return supplyMap(state, side)[node];
}

export const railCost = (state, side) => C.RAIL_BASE * C.RAIL_GROWTH ** state.sides[side].railsBuilt;

// kind: used 깔림·사용 중 / idle 깔림·두 끝을 쥐어야 사용 / can 깔 수 있음 / ends 두 끝을 쥐어야 깔 수 있음
export function railStatus(state, side, roadId) {
  const road = ROAD[roadId];
  const cost = railCost(state, side);
  if (state.rails.includes(roadId)) return { kind: railUsable(state, side, road) ? 'used' : 'idle', cost };
  return { kind: holds(state, side, road.a) && holds(state, side, road.b) ? 'can' : 'ends', cost };
}

export function layRail(state, side, roadId) {
  if (!Object.hasOwn(ROAD, roadId)) return fail('bad');
  const st = railStatus(state, side, roadId);
  if (st.kind === 'used' || st.kind === 'idle') return fail('laid');
  if (st.kind === 'ends') return fail('ends');
  const s = state.sides[side];
  if (s.money < st.cost) return fail('money');
  s.money -= st.cost;
  s.railsBuilt += 1;
  state.rails.push(roadId);
  state.events.push({ type: 'rail', road: roadId, side });
  return ok;
}
