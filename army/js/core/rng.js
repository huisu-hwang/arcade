/* 시드 난수(mulberry32). 상태가 숫자 하나(state.rng)라 저장·복원이 쉽다.
 * 시뮬레이션의 유일한 난수원이다. 다른 난수 함수는 쓰지 않는다. */

export function rand(state) {
  state.rng = (state.rng + 0x6D2B79F5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
