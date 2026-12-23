/* 전투: 같은 거점에 도착한 서로 다른 편 유닛끼리만 싸운다.
 * 표적은 무효가 될 때만 다시 찾는다(긴 시뮬레이션 성능). 죽은 유닛은 모든 공격이 끝난 뒤 한 번에 지운다. */

import { C, DMG, LINES, MAP, POINT } from './data.js';
import { attackOf } from './units.js';
import { stepToward, sendUnits } from './move.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function canHit(attacker, target) {
  if (DMG[attacker.line][LINES[target.line].cls] <= 0) return false;
  const min = LINES[attacker.line].minRange;
  return !(min > 0 && dist(attacker, target) < min);
}

export function damageOf(state, attacker, target) {
  const owner = state.points.find((p) => p.id === attacker.at)?.owner;
  const bonus = owner === attacker.side ? 1 + C.DEFENSE_BONUS : 1;
  return attackOf(attacker) * DMG[attacker.line][LINES[target.line].cls] * bonus;
}

function validTarget(u, t) {
  return t && t.hp > 0 && t.side !== u.side && t.at === u.at && canHit(u, t);
}

function nearestTarget(u, group) {
  let best = null, bd = Infinity;
  for (const t of group) {
    if (!validTarget(u, t)) continue;
    const d = dist(u, t);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

// 땅 유닛이 표적 쪽으로 다가가되 구역 원 밖으로는 나가지 않는다
function approach(u, t, step) {
  stepToward(u, t.x, t.y, step);
  const p = POINT[u.at];
  const dx = u.x - p.x, dy = u.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > MAP.ZONE_R) { u.x = p.x + (dx / d) * MAP.ZONE_R; u.y = p.y + (dy / d) * MAP.ZONE_R; }
}

function fire(state, u, t, group) {
  const L = LINES[u.line];
  state.events.push({ type: 'shot', x1: u.x, y1: u.y, x2: t.x, y2: t.y, line: u.line });
  if (L.splash > 0) {
    // 표적 자리를 중심으로 적 땅 유닛 모두에게 각자의 배수로
    for (const v of group) {
      if (v.side === u.side || v.hp <= 0 || LINES[v.line].air) continue;
      if (Math.hypot(v.x - t.x, v.y - t.y) <= L.splash) v.hp -= damageOf(state, u, v);
    }
    state.events.push({ type: 'boom', x: t.x, y: t.y, r: L.splash });
  } else {
    t.hp -= damageOf(state, u, t);
  }
}

// 하늘 유닛은 거점을 잡지 못한다. 때릴 것이 없는 채로 AIR_IDLE초가 지나면 본진으로 돌아와
// 다음 출격에 다시 나간다(안 그러면 아무도 못 맞히는 곳에서 영원히 맴돌며 유닛 상한을 막는다).
// 플레이어가 직접 보낸 유닛은 그 자리를 지킨다.
function idleAir(state, u, dt) {
  if (!LINES[u.line].air || u.at === 'base' || u.manual) return;
  u.idle = (u.idle || 0) + dt;
  if (u.idle >= C.AIR_IDLE - 1e-9) { u.idle = 0; sendUnits(state, u.side, [u.id], 'base'); }
}

export function combatStep(state, dt) {
  const groups = new Map();
  for (const u of state.units) {
    if (u.at === null || u.at === 'base') continue;
    if (!groups.has(u.at)) groups.set(u.at, []);
    groups.get(u.at).push(u);
  }
  if (groups.size === 0) return;
  const byId = new Map(state.units.map((u) => [u.id, u]));
  let anyDead = false;

  for (const group of groups.values()) {
    if (!group.some((u) => u.side === 'player') || !group.some((u) => u.side === 'enemy')) {
      for (const u of group) { u.target = null; u.cd = Math.max(0, u.cd - dt); idleAir(state, u, dt); }
      continue;
    }
    for (const u of group) {
      if (u.hp <= 0) continue;
      const L = LINES[u.line];
      u.cd -= dt;
      let t = u.target !== null ? byId.get(u.target) : null;
      if (!validTarget(u, t)) {
        t = nearestTarget(u, group);
        u.target = t ? t.id : null;
      }
      if (!t) { u.cd = Math.max(0, u.cd); idleAir(state, u, dt); continue; }
      u.idle = 0;
      if (!L.air && dist(u, t) > L.range) {
        approach(u, t, L.speed * dt);
        u.cd = Math.max(0, u.cd);
        continue;
      }
      if (u.cd > 0) continue;
      fire(state, u, t, group);
      u.cd = L.cd;
      if (t.hp <= 0) anyDead = true;
    }
    if (!anyDead) anyDead = group.some((u) => u.hp <= 0);
  }

  if (!anyDead) return;
  const keep = [];
  for (const u of state.units) {
    if (u.hp > 0) { keep.push(u); continue; }
    state.events.push({ type: 'death', x: u.x, y: u.y, line: u.line, side: u.side });
  }
  state.units = keep;
}
