/* 코인. 어느 피벗을 중심으로든 [0.3L, L] 띠 안에 뜨고, 추가 반지름 안으로 들어오면 걷는다. (스펙 §5.2) */

import { rand } from './rng.js';

export const MAX_COINS = 12;

export function spawnCoin(rng, pivots, L) {
  const p = pivots[Math.floor(rand(rng) * pivots.length)];
  const r = L * Math.sqrt(0.09 + 0.91 * rand(rng));   // 띠 안에 면적 균일
  const a = rand(rng) * Math.PI * 2;
  return { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
}

/** 타이머를 돌려 간격마다 하나씩 스폰. 12개가 차 있으면 타이머만 흘려보낸다. */
export function tickCoins(state, dt, interval, pivots, L) {
  state.coinTimer += dt;
  while (state.coinTimer >= interval) {
    state.coinTimer -= interval;
    if (state.coins.length < MAX_COINS) state.coins.push(spawnCoin(state.rng, pivots, L));
  }
}

/** bobs(세계 좌표) 중 하나라도 radius 안에 있는 코인을 걷는다. 걷은 코인의 위치 배열을 돌려주고 coins에서 지운다. */
export function collectCoins(coins, bobs, radius) {
  const r2 = radius * radius;
  const got = [];
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    for (const b of bobs) {
      const dx = b.x - c.x, dy = b.y - c.y;
      if (dx * dx + dy * dy <= r2) { got.push(c); coins.splice(i, 1); break; }
    }
  }
  return got;
}
