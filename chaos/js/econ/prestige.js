/* 나비효과(환생). (스펙 §5.5~5.6)
 * 이번 판 누적 수익이 10만 × 5^횟수 이상이면 가능. 나비 = floor(3 × (누적/그 회차 임계값)^0.25).
 * 열 번째 환생을 확인하는 순간이 엔딩 — 엔딩 연출은 main.js가, 판정은 여기서. 열 번째 환생부터 endingSeen(자유 모드)이 선다. */

import { createState } from './state.js';

export const PRESTIGE_BASE = 1e5;
export const PRESTIGE_GROWTH = 5;
export const BUTTERFLY_BASE = 3;     // 임계값에 딱 맞춰 환생하면 나비 3마리
export const BUTTERFLY_EXP = 0.25;   // 임계값의 몇 배를 벌었는가에 대한 수확체감 지수
export const ENDING_AT = 10;

export function prestigeThreshold(prestiges) {
  return PRESTIGE_BASE * PRESTIGE_GROWTH ** prestiges;
}

export function canPrestige(state) {
  return state.runEarned >= prestigeThreshold(state.prestiges);
}

/** 나비 = floor(3 × (누적 / 그 회차 임계값)^0.25). 오버슛해도 폭발하지 않는다. */
export function butterfliesFor(runEarned, prestiges = 0) {
  const ratio = Math.max(0, runEarned) / prestigeThreshold(prestiges);
  return Math.floor(BUTTERFLY_BASE * ratio ** BUTTERFLY_EXP);
}

/** 지금 환생하면 열 번째가 되고, 아직 엔딩을 안 봤는가. */
export function isEndingTrigger(state) {
  return state.prestiges + 1 === ENDING_AT && !state.endingSeen;
}

/** 환생 적용. 새 state와 얻은 나비 수. 원본은 건드리지 않는다.
 * 열 번째 환생이면 endingSeen을 세운다(자유 모드: 수익 배율 한계가 풀린다). 한 번 서면 그대로다. */
export function doPrestige(state) {
  const gained = butterfliesFor(state.runEarned, state.prestiges);
  const fresh = createState(state.rng.s);
  return {
    gained,
    state: {
      ...fresh,
      butterflies: state.butterflies + gained,
      prestiges: state.prestiges + 1,
      endingSeen: state.endingSeen || state.prestiges + 1 >= ENDING_AT,
      stats: { ...state.stats },
    },
  };
}
