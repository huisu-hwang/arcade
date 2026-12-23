/* 게임 상태 하나. chaos·flips는 저장하지 않는 계산용 필드다(로드 때 syncStructure가 다시 만든다). */

import { freshLevels, DEFAULT_DIALS } from './upgrades.js';
import { createWindow } from './income.js';
import { createPendulum } from '../physics/pendulum.js';
import { createRng } from '../world/rng.js';
import { createGrid } from '../world/paint.js';
import { createFlipTracker } from '../world/flips.js';
import { createChaos } from '../world/chaos.js';

export const SAVE_VERSION = 2;

export function createState(seed = 1) {
  const p = createPendulum(2);
  return {
    version: SAVE_VERSION,
    money: 0,
    runEarned: 0,
    levels: freshLevels(),
    dials: { ...DEFAULT_DIALS },
    butterflies: 0,
    prestiges: 0,
    endingSeen: false,
    stats: { totalEarned: 0, flips: 0, paintings: 0, coins: 0, playTime: 0 },
    pendulums: [p],
    flips: [createFlipTracker(p.theta)],
    chaos: [createChaos()],
    coins: [],
    coinTimer: 0,
    paint: createGrid(),
    canvasAge: 0,
    rng: createRng(seed),
    baseWin: createWindow(10),       // 최근 10초 혼돈 수익 — 기준값 B
    totalWin: createWindow(10),      // 최근 10초 총수익(판매 제외) — 화면의 초당 수익
    savedAt: 0,
  };
}
