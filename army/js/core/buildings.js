/* 건물: 공장과 생산 건물(막사·전차 기지·활주로) 짓기, 레벨업, 생산 종류, 생산 진행. */

import { BUILDINGS, buildCost, upgradeCost, prodTime } from './data.js';
import { ok, fail, freeSlots } from './economy.js';
import { spawnUnit, roomFor } from './units.js';

// 이 건물에서 지금 뽑을 수 있는(연구한) 줄기들
export const openLines = (state, side, kind) => BUILDINGS[kind].lines.filter((l) => state.sides[side].caps[l] >= 1);

// 유닛을 뽑지 않는 건물(공장·연구소)은 늘 지을 수 있다
const producer = (kind) => BUILDINGS[kind].lines.length > 0;
export const canBuild = (state, side, kind) => !producer(kind) || openLines(state, side, kind).length > 0;

export function nextBuildCost(state, side, kind) {
  const owned = state.sides[side].buildings.filter((b) => b.kind === kind).length;
  return buildCost(kind, owned);
}

export function build(state, side, kind) {
  if (!BUILDINGS[kind]) return fail('bad');
  const s = state.sides[side];
  if (!canBuild(state, side, kind)) return fail('locked');
  if (freeSlots(state, side) <= 0) return fail('slots');
  const cost = nextBuildCost(state, side, kind);
  if (s.money < cost) return fail('money');
  s.money -= cost;
  const produce = producer(kind) ? openLines(state, side, kind)[0] : null;
  s.buildings.push({ id: state.nextId++, kind, level: 1, produce, progress: 0 });
  return ok;
}

export const buildingUpgradeCost = (b) => upgradeCost(b.kind, b.level);

export function upgrade(state, side, buildingId) {
  const s = state.sides[side];
  const b = s.buildings.find((x) => x.id === buildingId);
  if (!b) return fail('bad');
  const cost = buildingUpgradeCost(b);
  if (s.money < cost) return fail('money');
  s.money -= cost;
  b.level += 1;
  return ok;
}

// line이 null이면 생산을 멈춘다. 바꾸면 만들던 한 대는 처음부터.
export function setProduce(state, side, buildingId, line) {
  const s = state.sides[side];
  const b = s.buildings.find((x) => x.id === buildingId);
  if (!b || !producer(b.kind)) return fail('bad');
  if (line !== null && !BUILDINGS[b.kind].lines.includes(line)) return fail('bad');
  if (line !== null && s.caps[line] < 1) return fail('locked');
  if (b.produce !== line) b.progress = 0;
  b.produce = line;
  return ok;
}

// 상한에 닿으면 진행은 다 찬 채로 기다렸다가, 자리가 나면 바로 뽑는다
export function produceStep(state, dt) {
  for (const side of ['player', 'enemy']) {
    for (const b of state.sides[side].buildings) {
      if (!b.produce) continue;
      const t = prodTime(b.produce, b.level);
      b.progress += dt;
      if (b.progress < t) continue;
      if (roomFor(state, side, b.produce)) {
        spawnUnit(state, side, b.produce);
        b.progress -= t;
      } else {
        b.progress = t;
      }
    }
  }
}
