/* 오디오: AudioContext 하나, 타격음 버퍼, 곡 렌더 캐시(곡마다 한 번만), 곡 선택 홀의 미리 듣기. 브라우저 전용.
   ensure()는 첫 사용자 입력 안에서 부른다(자동재생 정책). */

import { renderSong } from './music/render.js';
import { makeTickBuffer } from './music/instruments.js';
import { posToBeat } from './music/song.js';
import { createCache } from './game/cache.js';
import { createAudioClock } from './game/clock.js';

const FADE_IN = 0.4, FADE_OUT = 0.8, LOOP_GAP = 1.0, STOP_FADE = 0.15;

export function createAudio() {
  let ctx = null, tick = null, clock = null;
  const songs = new Map();                       // 곡 id → Song (렌더할 때 쓴다)
  const cache = createCache((id) => renderSong(songs.get(id), { sampleRate: ctx.sampleRate }));

  function music(entry, level) {
    songs.set(entry.id, level.song);
    return cache.get(entry.id);
  }

  /* 미리 듣기: 요청 번호가 그대로일 때만 재생 — 곡을 빠르게 넘기면 마지막 것만 남는다 */
  const pv = { req: 0, active: false, src: null, gain: null, timer: null, from: 0, startCtx: 0, tempo: null, sources: new Set() };

  function fadeOutAll() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const s of pv.sources) {
      try {
        s._gain.gain.cancelScheduledValues(t);
        s._gain.gain.setValueAtTime(s._gain.gain.value, t);
        s._gain.gain.linearRampToValueAtTime(0, t + STOP_FADE);
        s.stop(t + STOP_FADE + 0.02);
      } catch { /* 이미 멈춤 */ }
    }
  }

  const preview = {
    async play(entry, level, vol = 1) {
      const req = ++pv.req;
      clearTimeout(pv.timer);
      fadeOutAll();
      pv.active = true;
      pv.src = null;
      let buf;
      try { buf = await music(entry, level); } catch { return; }
      if (req !== pv.req || !ctx) return;

      const { meter, tempo } = level.song;
      const p = entry.chart.preview ?? { from: '3.1', bars: 4 };
      const fromBeat = posToBeat(p.from, meter);
      const toBeat = fromBeat + p.bars * meter[0] * 4 / meter[1];
      const from = tempo.beatToSec(fromBeat), len = tempo.beatToSec(toBeat) - from;
      pv.tempo = tempo;
      pv.from = from;

      const once = () => {
        if (req !== pv.req) return;
        const g = ctx.createGain();
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src._gain = g;
        src.connect(g).connect(ctx.destination);
        const t = ctx.currentTime + 0.05;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + FADE_IN);
        g.gain.setValueAtTime(vol, t + len - FADE_OUT);
        g.gain.linearRampToValueAtTime(0, t + len);
        src.start(t, from, len);
        pv.sources.add(src);
        src.onended = () => { pv.sources.delete(src); if (pv.src === src) pv.src = null; };
        pv.src = src;
        pv.startCtx = t;
        pv.timer = setTimeout(once, (len + LOOP_GAP) * 1000);
      };
      once();
    },

    stop() {
      ++pv.req;
      clearTimeout(pv.timer);
      fadeOutAll();
      pv.active = false;
      pv.src = null;
    },

    get playing() { return pv.active; },
    /** 살아 있는 미리 듣기 소스 수 (시험용) */
    get sources() { return pv.sources.size; },

    /** 미리 듣기 곡의 지금 박. 소리가 나는 중이 아니면 null */
    beat() {
      if (!pv.src || !clock) return null;
      return pv.tempo.secToBeat(pv.from + (clock.now() - pv.startCtx));
    },
  };

  return {
    async ensure() {
      try {
        ctx ??= new AudioContext({ latencyHint: 'interactive' });
        await ctx.resume();
        tick ??= makeTickBuffer(ctx);
        clock ??= createAudioClock(ctx);
        return true;
      } catch {
        return false;
      }
    },
    get ctx() { return ctx; },
    get tick() { return tick; },
    music,
    preview,
  };
}
