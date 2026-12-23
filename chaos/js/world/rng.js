/* 시드 난수(mulberry32). 상태가 숫자 하나(s)라 저장·복원이 쉽다.
 * 시뮬레이션의 유일한 난수원. Math.random은 어디서도 쓰지 않는다. */

export function createRng(seed = 1) {
  return { s: (seed >>> 0) || 1 };
}

export function rand(rng) {
  rng.s = (rng.s + 0x6D2B79F5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randRange(rng, lo, hi) {
  return lo + (hi - lo) * rand(rng);
}
