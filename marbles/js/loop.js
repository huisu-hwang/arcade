/* 고정 스텝 누적기: 화면 프레임 시간을 물리 스텝 수로 바꾼다. 밀린 시간이 너무 많으면(탭에서 돌아옴) 버린다. */
import { TUNING } from './sim/tuning.js';

export function advance(acc, elapsed, step = TUNING.step, maxSteps = TUNING.maxStepsPerFrame) {
  acc += elapsed;
  let steps = Math.floor(acc / step + 1e-9);        // 1/60 ÷ 1/120이 1.999…로 떨어지는 것 막기
  if (steps >= maxSteps) return { steps: maxSteps, acc: 0 };
  return { steps, acc: acc - steps * step };
}
