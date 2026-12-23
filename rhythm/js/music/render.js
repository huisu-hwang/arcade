/* 곡 전체를 OfflineAudioContext로 한 번에 AudioBuffer로 렌더한다 (브라우저 전용).
   재생 중 스케줄링 흔들림이 없고, 체크포인트 되감기는 버퍼 오프셋 재생으로 정확하다.

   음을 처음부터 전부 연결해 두면 브라우저가 128샘플마다 그래프 전체를 돌아 매우 느리다(작은별 21초).
   그래서 1초마다 렌더를 잠깐 멈추고(suspend), 곧 울릴 음만 연결하고 끝난 음은 끊는다. */

import { buildSchedule, songEndSec } from './schedule.js';
import { playVoice, makeNoiseBuffer, makeReverb, makePianoWave } from './instruments.js';

const STEP = 1;        // 초: 렌더를 멈추는 간격
const LEAD = 0.5;      // 초: 다음 멈춤보다 이만큼 더 앞서 연결

export async function renderSong(song, { sampleRate = 48000, tailSec = 2.5 } = {}) {
  const totalSec = songEndSec(song) + tailSec;
  const ctx = new OfflineAudioContext(2, Math.ceil(totalSec * sampleRate), sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);

  const reverb = makeReverb(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.18;
  reverb.output.connect(wet).connect(master);

  const shared = { noise: makeNoiseBuffer(ctx, 1), pianoWave: makePianoWave(ctx) };
  const out = { dry: master, wet: reverb.input };
  const events = buildSchedule(song);
  let next = 0;
  let live = [];

  const feed = (until) => {
    for (; next < events.length && events[next].t < until; next++) live.push(playVoice(ctx, out, events[next], shared));
  };
  const prune = (now) => {
    live = live.filter((v) => {
      if (v.end + 0.05 < now) { v.node.disconnect(); return false; }
      return true;
    });
  };

  if (typeof ctx.suspend === 'function') {
    feed(STEP + LEAD);
    for (let T = STEP; T < totalSec; T += STEP) {
      ctx.suspend(T).then(() => { prune(T); feed(T + STEP + LEAD); ctx.resume(); });
    }
  } else {
    feed(Infinity);    // 멈출 수 없는 브라우저: 느리지만 결과는 같다
  }
  return ctx.startRendering();
}
