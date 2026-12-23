/* 상대국 AI. 플레이어와 같은 행동 함수만 쓴다. 다른 점은 수입 곡선(economy.js)뿐이다. */

import { C, DMG, LINES, BRANCHES, BUILDINGS, researchCost, levelUpCost } from './data.js';
import { other } from './state.js';
import { unitPower, levelUpUnits } from './units.js';
import { freeSlots } from './economy.js';
import { build, upgrade, setProduce, nextBuildCost, canBuild, openLines, buildingUpgradeCost } from './buildings.js';
import { startResearch } from './research.js';
import { sendUnits } from './move.js';
import { chooseDest, groundPresent } from './dispatch.js';

const PRODUCTION = ['barracks', 'depot', 'airfield'];
const MAX_BUYS = 8;
const KEEP_AT_POINT = 2;

// 반대편이 거점에 내놓은 병력에 가장 잘 듣는 줄기. 안 보이면 상한이 가장 높은 줄기.
export function counterLine(state, side, kind) {
  const lines = openLines(state, side, kind);
  if (!lines.length) return null;
  const foes = state.units.filter((u) => u.side === other(side) && u.hp > 0 && u.at !== null && u.at !== 'base');
  const score = foes.length
    ? (l) => foes.reduce((sum, f) => sum + DMG[l][LINES[f.line].cls] * unitPower(f), 0)
    : (l) => state.sides[side].caps[l];
  let best = lines[0], bs = score(best);
  for (const l of lines.slice(1)) { const v = score(l); if (v > bs) { bs = v; best = l; } }
  return best;
}

// 각 항목에서 지금 살 수 있는 가장 싼 것 하나: { cost, buy } 또는 null
const CATEGORIES = [
  function research(state) {
    const s = state.sides.enemy;
    let best = null;
    for (const [branch, lines] of Object.entries(BRANCHES)) {
      if (s.research[branch]) continue;
      for (const l of lines) {
        const cost = researchCost(l, s.caps[l] + 1);
        if (!best || cost < best.cost) best = { cost, buy: () => startResearch(state, 'enemy', l) };
      }
    }
    return best;
  },
  function construct(state) {
    const s = state.sides.enemy;
    if (freeSlots(state, 'enemy') <= 0) return null;
    const kinds = PRODUCTION.filter((k) => canBuild(state, 'enemy', k));
    if (!kinds.length) return null;
    const owned = (k) => s.buildings.filter((b) => b.kind === k).length;
    // 한 종류는 칸의 1/3까지만: 나중에 열릴 전차 기지·활주로 자리를 남긴다
    const room = kinds.filter((k) => owned(k) < Math.ceil(s.slots / PRODUCTION.length));
    if (!room.length) return null;
    const k = room.reduce((a, b) => (owned(b) < owned(a) ? b : a));
    return { cost: nextBuildCost(state, 'enemy', k), buy: () => build(state, 'enemy', k) };
  },
  function improve(state) {
    const bs = state.sides.enemy.buildings;
    if (!bs.length) return null;
    const b = bs.reduce((a, x) => (buildingUpgradeCost(x) < buildingUpgradeCost(a) ? x : a));
    return { cost: buildingUpgradeCost(b), buy: () => upgrade(state, 'enemy', b.id) };
  },
  function train(state) {
    const s = state.sides.enemy;
    let best = null, bp = -1;
    for (const u of state.units) {
      if (u.side !== 'enemy' || u.hp <= 0 || u.level >= s.caps[u.line]) continue;
      const p = unitPower(u);
      if (p > bp) { bp = p; best = u; }
    }
    return best ? { cost: levelUpCost(best.line, best.level + 1), buy: () => levelUpUnits(state, 'enemy', [best.id]) } : null;
  },
];

// 연구와 건설은 살 수 있으면 바로 산다. 레벨업은 가진 돈의 절반까지만 써서
// 나머지가 다음 연구·건설을 위해 모이게 한다(안 그러면 싼 레벨업이 돈을 다 먹는다).
const [research, construct, improve, train] = CATEGORIES;
export const AI_UPGRADE_SHARE = 0.5;

function spend(state) {
  const s = state.sides.enemy;
  let buys = 0;
  for (const pick of [research, construct]) {
    const c = pick(state);
    if (c && c.cost <= s.money) { c.buy(); buys++; }
  }
  let budget = s.money * AI_UPGRADE_SHARE;
  while (buys < MAX_BUYS) {
    const options = [improve(state), train(state)].filter((c) => c && c.cost <= budget);
    if (!options.length) return;
    const c = options.reduce((a, b) => (b.cost < a.cost ? b : a));
    c.buy();
    budget -= c.cost;
    buys++;
  }
}

// 플레이어가 없는 내 거점에 3대를 넘게 놀고 있으면 2대만 남기고 보낸다
function rebalance(state) {
  for (const p of state.points) {
    if (p.owner !== 'enemy') continue;
    if (groundPresent(state, 'player', p.id)) continue;
    const mine = state.units.filter((u) => u.hp > 0 && u.at === p.id && u.side === 'enemy');
    if (mine.length <= KEEP_AT_POINT + 1) continue;
    const dest = chooseDest(state, 'enemy');
    if (dest === p.id) continue;
    sendUnits(state, 'enemy', mine.slice(KEEP_AT_POINT).map((u) => u.id), dest);
  }
}

function think(state) {
  for (const b of state.sides.enemy.buildings) {
    if (!BUILDINGS[b.kind].lines.length) continue;
    const best = counterLine(state, 'enemy', b.kind);
    if (best && best !== b.produce) setProduce(state, 'enemy', b.id, best);
  }
  spend(state);
  rebalance(state);
}

export function aiStep(state, dt) {
  const ai = state.sides.enemy.ai;
  ai.thinkIn -= dt;
  if (ai.thinkIn > 1e-9) return;
  ai.thinkIn += C.AI_THINK_EVERY;
  think(state);
}
