/* 합성 악기 (브라우저 전용, Web Audio). 이벤트 하나마다 노드를 만들어 ev.t에 시작하고 스스로 멈춘다.
   out = { dry: 마스터로 가는 노드, wet: 리버브 입력 }, shared = { noise: AudioBuffer, pianoWave: PeriodicWave } */

import { midiToFreq } from './theory.js';

/** 결정적 노이즈(같은 곡은 늘 같은 소리) */
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeNoiseBuffer(ctx, sec) {
  const len = Math.ceil(sec * ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = lcg(12345);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  return buf;
}

/** 슈뢰더식 리버브: 좌우 4개씩 콤 필터(지연 + 감쇠 되먹임). 노드 수가 곡 길이와 무관하다.
    컨볼버(2초 임펄스)는 작은별 렌더에만 2.5초가 들었다.
    로우패스는 되먹임 고리 밖(입력)에 둔다 — 고리 안의 BiquadFilter는 수십 초 뒤 상태가 깨져 NaN을 낸다.
    → { input, output } */
export function makeReverb(ctx, { rt60 = 1.6, damp = 3200 } = {}) {
  const input = ctx.createBiquadFilter();
  input.type = 'lowpass';
  input.frequency.value = damp;
  input.Q.value = 0;
  const output = ctx.createChannelMerger(2);
  const DELAYS = [[0.0297, 0.0371, 0.0411, 0.0437], [0.0313, 0.0353, 0.0427, 0.0459]];
  DELAYS.forEach((side, ch) => {
    const sum = ctx.createGain();
    sum.gain.value = 0.25;
    sum.connect(output, 0, ch);
    for (const d of side) {
      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = d;
      const fb = ctx.createGain();
      fb.gain.value = Math.pow(10, -3 * d / rt60);   // rt60초 뒤 −60dB
      input.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(sum);
    }
  });
  return { input, output };
}

/** 피아노풍 배음(1 : 0.35 : 0.12)을 오실레이터 하나로 */
export function makePianoWave(ctx) {
  return ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.35, 0.12]), { disableNormalization: true });
}

/** 타격음: 2kHz 사인 + 노이즈, 2ms 어택, 40ms 지수 감쇠, 피크 0.6 */
export function makeTickBuffer(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.ceil(0.2 * sr);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const r = lcg(99);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = t < 0.002 ? t / 0.002 : Math.exp(-(t - 0.002) / 0.04);
    d[i] = 0.6 * env * (0.8 * Math.sin(2 * Math.PI * 2000 * t) + 0.2 * (r() * 2 - 1));
  }
  return buf;
}

const WET = new Set(['piano', 'pad']);

/** → { node, end }: 소리가 완전히 끝나는 시각. 렌더러가 그 뒤에 node를 끊어 그래프를 작게 유지한다. */
export function playVoice(ctx, out, ev, shared) {
  const amp = ctx.createGain();
  amp.gain.value = 0;
  amp.connect(out.dry);
  if (WET.has(ev.inst)) amp.connect(out.wet);
  const v = VOICES[ev.inst === 'drum' ? `drum_${ev.drum}` : ev.inst];
  if (!v) throw new Error(`모르는 악기: ${ev.inst}${ev.drum ? ' ' + ev.drum : ''}`);
  return { node: amp, end: v(ctx, amp, ev, shared) };
}

function osc(ctx, type, freq, t, stop, dest, gain = 1, detuneCents = 0) {
  const o = ctx.createOscillator();
  if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
  o.frequency.value = freq;
  o.detune.value = detuneCents;
  if (gain === 1) o.connect(dest);
  else {
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(dest);
  }
  o.start(t);
  o.stop(stop);
  return o;
}

function noise(ctx, shared, t, stop, dest) {
  const s = ctx.createBufferSource();
  s.buffer = shared.noise;
  s.connect(dest);
  s.start(t, (t * 7.919) % 0.5);
  s.stop(stop);
  return s;
}

function filter(ctx, type, freq, dest, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(dest);
  return f;
}

const VOICES = {
  piano(ctx, amp, ev, shared) {
    const { t, dur } = ev;
    const f = midiToFreq(ev.midi);
    const peak = 0.28 * ev.vel;
    const end = t + dur + 0.4;
    const g = amp.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak, t + 0.005);
    g.setTargetAtTime(0, t + 0.005, 0.5);
    g.setTargetAtTime(0, end, 0.01);
    const stop = end + 0.1;
    osc(ctx, shared.pianoWave, f, t, stop, amp);
    // 해머 노이즈 3ms
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.15, t);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.003);
    hg.connect(amp);
    noise(ctx, shared, t, t + 0.01, filter(ctx, 'highpass', 2000, hg));
    return stop;
  },

  pad(ctx, amp, ev) {
    const { t, dur } = ev;
    const f = midiToFreq(ev.midi);
    const g = amp.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(0.10 * ev.vel, t + 0.15);
    g.setValueAtTime(0.10 * ev.vel, t + dur);
    g.setTargetAtTime(0, t + dur, 0.4 / 3);
    const stop = t + dur + 0.6;
    const lp = filter(ctx, 'lowpass', 1800, amp);
    osc(ctx, 'sawtooth', f, t, stop, lp, 0.5, -7);
    osc(ctx, 'sawtooth', f, t, stop, lp, 0.5, 7);
    return stop;
  },

  bass(ctx, amp, ev) {
    const { t, dur } = ev;
    const f = midiToFreq(ev.midi);
    const g = amp.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(0.32 * ev.vel, t + 0.008);
    g.setValueAtTime(0.32 * ev.vel, t + dur);
    g.setTargetAtTime(0, t + dur, 0.08 / 3);
    const stop = t + dur + 0.2;
    const lp = filter(ctx, 'lowpass', 700, amp);
    osc(ctx, 'triangle', f, t, stop, lp, 0.8);
    osc(ctx, 'sine', f, t, stop, lp, 0.6);
    return stop;
  },

  drum_k(ctx, amp, ev) {
    const { t } = ev;
    amp.gain.setValueAtTime(0.9 * ev.vel, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    const o = osc(ctx, 'sine', 150, t, t + 0.32, amp);
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    return t + 0.32;
  },

  drum_s(ctx, amp, ev, shared) {
    const { t } = ev;
    amp.gain.setValueAtTime(0.5 * ev.vel, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    noise(ctx, shared, t, t + 0.2, filter(ctx, 'bandpass', 1800, amp, 0.8));
    osc(ctx, 'triangle', 190, t, t + 0.12, amp, 0.6);
    return t + 0.2;
  },

  drum_h(ctx, amp, ev, shared) {
    const { t } = ev;
    amp.gain.setValueAtTime(0.25 * ev.vel, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    noise(ctx, shared, t, t + 0.06, filter(ctx, 'highpass', 7000, amp));
    return t + 0.06;
  },

  drum_o(ctx, amp, ev, shared) {
    const { t } = ev;
    amp.gain.setValueAtTime(0.3 * ev.vel, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    noise(ctx, shared, t, t + 0.42, filter(ctx, 'highpass', 6000, amp));
    return t + 0.42;
  },
};
