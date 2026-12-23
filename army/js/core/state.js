/* 새 판의 상태. 모양은 계획의 "공유 계약"과 같고 save.js가 같은 모양을 검증한다. */

import { C, MAP, LINE_IDS } from './data.js';

function newSide(state, buildings) {
  return {
    money: C.START_MONEY,
    slots: C.START_SLOTS,
    buildings: buildings.map(([kind, produce]) => ({ id: state.nextId++, kind, level: 1, produce, progress: 0 })),
    caps: Object.fromEntries(LINE_IDS.map((l) => [l, l === 'inf' ? 1 : 0])),
    research: { infantry: null, tank: null, artillery: null, air: null },
    auto: true,
    dispatchIn: C.DISPATCH_EVERY,
    railsBuilt: 0,   // 이 편이 깐 철도 수. 다음 철도 값을 정한다
  };
}

export function createState(seed = 1) {
  const state = {
    version: 1,
    rng: seed >>> 0,
    time: 0,
    paused: false,
    nextId: 1,
    sides: null,
    points: MAP.points.map((p) => ({ id: p.id, gauge: 0, owner: null })),
    units: [],
    rails: [],       // 철도가 깔린 길 id. 편이 없고 부서지지 않는다(스펙 §13.4)
    events: [],
  };
  const player = newSide(state, [['factory', null], ['barracks', 'inf']]);
  const enemy = newSide(state, [['barracks', 'inf']]);   // 상대국은 공장을 짓지 않는다
  enemy.ai = { thinkIn: C.AI_THINK_EVERY };
  state.sides = { player, enemy };
  return state;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');
