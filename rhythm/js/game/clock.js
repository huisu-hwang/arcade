/* 기준 시계 = 오디오 출력 시각. 화면 시각(performance.now, 이벤트 timeStamp)을
   "그 순간 스피커에서 나오고 있는 소리의 컨텍스트 시각"으로 바꾼다. */

/** stamp = ctx.getOutputTimestamp() 결과 { contextTime, performanceTime } */
export const perfToContext = (perfMs, stamp) => stamp.contextTime + (perfMs - stamp.performanceTime) / 1000;

/** anchor = { ctx: 재생을 시작한 컨텍스트 시각, song: 그때의 곡 시각 } */
export const songSecAt = (ctxSec, anchor) => anchor.song + (ctxSec - anchor.ctx);

const STALE_MS = 250;   // 이보다 오래된 출력 타임스탬프는 믿지 않는다(멈췄다 다시 켠 직후 등)

/** 브라우저 전용 */
export function createAudioClock(ctx) {
  const toCtx = (perfMs) => {
    if (ctx.state && ctx.state !== 'running') return ctx.currentTime;      // 멈춘 컨텍스트: 시계도 멈춘다
    const stamp = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
    if (stamp && stamp.contextTime > 0 && performance.now() - stamp.performanceTime < STALE_MS) return perfToContext(perfMs, stamp);
    const latency = ctx.outputLatency || ctx.baseLatency || 0;
    return ctx.currentTime - latency + (perfMs - performance.now()) / 1000;
  };
  return { now: () => toCtx(performance.now()), fromEvent: (perfMs) => toCtx(perfMs) };
}
