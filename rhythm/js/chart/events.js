/* 차트 이벤트 타임라인: 위치를 박으로 풀어 두고, fxAt(timeline, beat)로 그 순간의 연출 상태를 낸다.
   camera  zoom·rotate·dx·dy는 그 순간의 값에서 목표로 이동(진행 중이던 이동 위면 그 보간값에서), shake는 줄어드는 흔들림
   palette 직전 테마에서 새 테마로 섞기 · flash 줄어드는 섬광 · pulse 배경 맥동 설정 바꾸기 */

import { posToBeat } from '../music/song.js';
import { THEMES } from '../view/themes.js';

export const EASE = {
  linear: (p) => p,
  inOut: (p) => p * p * (3 - 2 * p),
  out: (p) => 1 - (1 - p) * (1 - p),
};

const CAM_FIELDS = ['zoom', 'rotate', 'dx', 'dy'];
const CAM_DEFAULT = { zoom: 1, rotate: 0, dx: 0, dy: 0 };
const PULSE_DEFAULT = { strength: 0.06, every: 1, at: 0 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const progress = (seg, beat) => (seg.dur > 0 ? clamp01((beat - seg.start) / seg.dur) : 1);

function valueAt(segs, dflt, beat) {
  let seg = null;
  for (const s of segs) { if (s.start <= beat) seg = s; else break; }
  if (!seg) return dflt;
  return seg.from + (seg.to - seg.from) * EASE[seg.ease](progress(seg, beat));
}

export function buildTimeline(events, meter, { theme = 'night' } = {}) {
  if (!THEMES[theme]) throw new Error(`모르는 테마: ${theme}`);
  const sorted = events
    .map((e, i) => ({ ...e, n: i + 1, beat: posToBeat(e.at, meter) }))
    .sort((a, b) => a.beat - b.beat || a.n - b.n);

  const tracks = { zoom: [], rotate: [], dx: [], dy: [] };
  const shakes = [], flashes = [], palettes = [], pulses = [];
  let lastTheme = theme;

  for (const e of sorted) {
    switch (e.type) {
      case 'camera': {
        const ease = e.ease ?? 'inOut';
        if (!EASE[ease]) throw new Error(`이벤트 ${e.n}번: 모르는 이징 ${ease}`);
        const dur = e.dur ?? 1;
        for (const f of CAM_FIELDS) {
          if (e[f] === undefined) continue;
          tracks[f].push({ start: e.beat, dur, from: valueAt(tracks[f], CAM_DEFAULT[f], e.beat), to: e[f], ease });
        }
        if (e.shake) shakes.push({ start: e.beat, dur, amount: e.shake });
        break;
      }
      case 'palette':
        if (!THEMES[e.theme]) throw new Error(`이벤트 ${e.n}번: 모르는 테마 ${e.theme}`);
        palettes.push({ start: e.beat, dur: e.dur ?? 2, from: lastTheme, to: e.theme });
        lastTheme = e.theme;
        break;
      case 'flash':
        flashes.push({ start: e.beat, dur: e.dur ?? 1, strength: e.strength ?? 0.6 });
        break;
      case 'pulse':
        pulses.push({ at: e.beat, strength: e.strength ?? PULSE_DEFAULT.strength, every: e.every ?? PULSE_DEFAULT.every });
        break;
      default:
        throw new Error(`이벤트 ${e.n}번: 모르는 종류 ${e.type}`);
    }
  }
  return { theme, tracks, shakes, flashes, palettes, pulses };
}

/** 줄어드는 효과(흔들림·섬광)의 지금 세기: 시작에서 1, 길이 끝에서 0, 밖이면 null */
const fading = (ev, beat) => (beat >= ev.start && beat < ev.start + ev.dur ? 1 - (beat - ev.start) / ev.dur : null);

export function fxAt(tl, beat) {
  const camera = {};
  for (const f of CAM_FIELDS) camera[f] = valueAt(tl.tracks[f], CAM_DEFAULT[f], beat);
  camera.shake = 0;
  for (const s of tl.shakes) { const k = fading(s, beat); if (k !== null) camera.shake += s.amount * k; }

  let palette = { from: tl.theme, to: tl.theme, mix: 1 };
  for (const p of tl.palettes) if (p.start <= beat) palette = { from: p.from, to: p.to, mix: progress(p, beat) };

  let flash = 0;
  for (const f of tl.flashes) { const k = fading(f, beat); if (k !== null) flash = Math.max(flash, f.strength * k); }

  let pulse = PULSE_DEFAULT;
  for (const p of tl.pulses) if (p.at <= beat) pulse = p;

  return { camera, palette, flash, pulse: { strength: pulse.strength, every: pulse.every, at: pulse.at } };
}

/** 배경 맥동 세기: 마지막 맥동 박에서 0.25초 동안 줄어든다 */
export function pulseAmount(pulse, beat, secPerBeat) {
  const phase = ((((beat - pulse.at) % pulse.every) + pulse.every) % pulse.every);
  return pulse.strength * Math.max(0, 1 - (phase * secPerBeat) / 0.25);
}
