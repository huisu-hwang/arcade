/* 수익 계산식. 전부 순수 함수. (혼돈 수익 개편 스펙 §3)
 * 기준값 B = 최근 10초 혼돈 수익의 초당 평균. 궤적·판매·코인·플립은 B에 비례한다.
 * 초당 수익(혼돈·궤적·플립)에는 속도가 들어가지 않는다: 혼돈도 C와 플립 밀도 F는 움직인 거리당 값이고, 새로움은 칸 수의 비율이다.
 * 판매금은 그린 시간에 비례해서, 같은 커버리지를 두 배 빨리 채우면 판매금도 절반이다(그린 시간 1초당 판매금은 같다).
 * 알고 받아들인 예외 둘:
 *  - 판매금의 그린 시간은 300초(SALE_TIME_CAP)까지만 센다. 채우는 데 300초보다 오래 걸리는 느린 진자는 상한에 걸리고,
 *    빠른 진자는 상한 안에서 더 일찍 높은 커버리지에 닿으므로, 그린 시간 1초당 판매금에 약한 속도 의존이 남는다.
 *  - 코인은 타이머로 하나씩 뜨고 12개까지 쌓인다. 빨리 움직이면 떠 있는 코인을 더 일찍 걷어 상한에 막혀 버려지는 스폰을
 *    줄일 수는 있지만, 걷는 수는 스폰 속도를 넘지 못한다(코인 수익 ≤ 스폰 속도 × 코인 하나 값). */

export const CHAOS_RATE = 0.45;        // 진자 하나의 초당 혼돈 수익 = CHAOS_RATE × C × 규모 × 채굴 배율 × 나비 배율
export const TRAIL_RATE = 0.8;         // 진자 하나의 초당 궤적 수익 = B × TRAIL_RATE × 잉크 배율 × 새로움
export const SALE_RATE = 0.3;          // 판매금 = B × SALE_RATE × 잉크 배율 × min(그린 시간, 300) × 커버리지^1.5
export const SALE_TIME_CAP = 300;      // 판매금에 셈하는 그린 시간 상한(초)
export const COIN_RATE = 3;            // 코인 하나 = COIN_RATE × 코인 배율 × B  (= 3초치)
export const FLIP_RATE = 4.5;          // 진자 하나의 초당 플립 수익 = FLIP_RATE × 플립 초 × B × F (F = 팔 길이당 역회전 수).
                                       // FLIP_RATE는 기준 진행 속도(팔 길이/초)라, F × FLIP_RATE = 그 속도로 움직일 때의 초당 플립 수
export const BUTTERFLY_BONUS = 0.03;   // 나비 마리당 혼돈 수익 +3%p (나비 배율 = 1 + BUTTERFLY_BONUS × 나비 수)

/* ── 초 단위 버킷 링. 최근 N초의 초당 평균을 낸다 ── */

export function createWindow(seconds = 10) {
  return { buckets: new Array(seconds).fill(0), idx: 0, clock: 0 };
}

export function recordWindow(w, amount, dt) {
  w.buckets[w.idx] += amount;
  w.clock += dt;
  while (w.clock >= 1) {
    w.clock -= 1;
    w.idx = (w.idx + 1) % w.buckets.length;
    w.buckets[w.idx] = 0;
  }
}

/** 창에 든 합 ÷ 창이 실제로 덮는 시간. 지금 버킷은 clock초만 찼으므로 N이 아니라 (N − 1 + clock)으로 나눈다.
 * N으로 나누면 꾸준한 입력도 1초마다 톱니처럼 오르내린다. */
export function windowRate(w) {
  const span = w.buckets.length - 1 + w.clock;
  if (!(span > 0)) return 0;
  let s = 0;
  for (const b of w.buckets) s += b;
  return s / span;
}

/* ── 수익 ── */

export function butterflyMult(butterflies) {
  return 1 + BUTTERFLY_BONUS * butterflies;
}

/** 진자 하나의 초당 혼돈 수익. 잡은 진자는 부르지 않는다. */
export function chaosRate(C, scale, econ, butterflies) {
  return CHAOS_RATE * C * scale * econ.miningMult * butterflyMult(butterflies);
}

/** 진자 하나의 초당 궤적 수익. 잉크가 없으면(cellMult 0) 0. */
export function trailRate(B, econ, nov) {
  return B * TRAIL_RATE * econ.cellMult * nov;
}

export function coinValue(econ, B) { return COIN_RATE * econ.coinMult * B; }

/** 진자 하나의 초당 플립 수익. F는 팔 길이당 역회전 수라 같은 운동을 빨리 돌려도 같다. 감지기가 없거나 잡은 진자는 부르지 않는다. */
export function flipRate(B, econ, F) {
  return FLIP_RATE * econ.flipSeconds * B * F;
}

export function saleValue(B, econ, canvasAge, coverage) {
  const age = Math.min(SALE_TIME_CAP, Math.max(0, canvasAge));
  const cov = Math.min(1, Math.max(0, coverage));
  return B * SALE_RATE * econ.cellMult * age * cov ** 1.5;
}
