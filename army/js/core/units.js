/* 유닛: 만들기, 레벨별 능력치, 한 대씩 레벨업, 본진 회복. */

import { C, LINES, MAP, statMult, levelUpCost } from './data.js';
import { rand } from './rng.js';

export const maxHp = (u) => LINES[u.line].hp * statMult(u.line, u.level);
export const attackOf = (u) => LINES[u.line].dmg * statMult(u.line, u.level);
export const unitPower = (u) => LINES[u.line].power * statMult(u.line, u.level);

// 본진에서 반지름 r 안의 무작위 자리
export function nearBase(state, side, r = 40) {
  const b = MAP.bases[side];
  const a = rand(state) * Math.PI * 2;
  const d = Math.sqrt(rand(state)) * r;
  return { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d };
}

export function spawnUnit(state, side, line) {
  const p = nearBase(state, side);
  const u = {
    id: state.nextId++, side, line, level: 1, hp: 0,
    x: p.x, y: p.y, px: p.x, py: p.y,
    dest: 'base', at: 'base', tx: p.x, ty: p.y, ang: 0, cd: 0, target: null,
    path: [], from: null,   // 땅 유닛의 남은 경로(마디 id)와 마지막으로 지난 마디(스펙 §13.1)
  };
  u.hp = maxHp(u);
  state.units.push(u);
  return u;
}

// 그 줄기를 하나 더 뽑을 자리가 있는가: 땅은 GROUND_CAP, 하늘은 AIR_CAP까지(합계 UNIT_CAP)
export function roomFor(state, side, line) {
  const air = LINES[line].air;
  let n = 0;
  for (const u of state.units) if (u.side === side && LINES[u.line].air === air) n++;
  return n < (air ? C.AIR_CAP : C.GROUND_CAP);
}

// 고른 순서대로, 상한과 돈이 허락하는 데까지 한 단계씩 올린다. 올린 대수를 돌려준다.
export function levelUpUnits(state, side, ids) {
  const s = state.sides[side];
  const byId = new Map(state.units.map((u) => [u.id, u]));
  let n = 0;
  for (const id of ids) {
    const u = byId.get(id);
    if (!u || u.side !== side || u.hp <= 0) continue;
    if (u.level >= s.caps[u.line]) continue;
    const cost = levelUpCost(u.line, u.level + 1);
    if (s.money < cost) continue;
    const ratio = u.hp / maxHp(u);
    s.money -= cost;
    u.level += 1;
    u.hp = ratio * maxHp(u);
    n++;
  }
  return n;
}

// 해산: 고른 내 유닛을 바로 없앤다. 돈은 돌려주지 않는다. 지운 수를 돌려준다.
// 이 유닛을 노리던 적은 죽은 유닛과 똑같이 다음 걸음에서 새 표적을 고른다
export function disbandUnits(state, side, ids) {
  const drop = new Set(ids);
  const before = state.units.length;
  state.units = state.units.filter((u) => !(u.side === side && drop.has(u.id)));
  return before - state.units.length;
}

export function healAtBase(state, dt) {
  for (const u of state.units) {
    if (u.at !== 'base') continue;
    const m = maxHp(u);
    if (u.hp < m) u.hp = Math.min(m, u.hp + m * C.HEAL_RATE * dt);
  }
}
