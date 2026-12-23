/* 음표 문자열과 드럼 칸 패턴을 박 단위 이벤트로 바꾼다.

   음표: 마디는 `|`, 토큰은 `[~]음(:길이)?`.
     음 = c4 · c#4 · db4 · r(쉼표) · [c4 e4 g4](화음),  ~ = 꾸밈음(시간은 정상 차지)
     길이 = w h q e s t, 접미 `.`(×1.5)·`3`(×2/3). 생략하면 직전 길이(마디를 넘어도), 처음은 q.
   드럼: 마디마다 { k, s, h, o } 문자열, steps칸. x = 0.8, X = 1.0, . = 없음. */

import { noteToMidi } from './theory.js';

const BASE_DUR = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 0.125 };
const DRUMS = ['k', 's', 'h', 'o'];
const TOKEN = /\[[^\]]*\](?::\S+)?|\S+/g;

export function parseDuration(tok) {
  const m = /^([whqest])(\.?)(3?)$/.exec(tok);
  if (!m) throw new Error(`길이를 읽을 수 없다: ${tok}`);
  let d = BASE_DUR[m[1]];
  if (m[2]) d *= 1.5;
  if (m[3]) d = d * 2 / 3;
  return d;
}

export function parseNotes(str, barLen) {
  const bars = str.split('|').map((b) => b.trim());
  while (bars.length && bars[bars.length - 1] === '') bars.pop();

  const events = [];
  let dur = 1;
  let beat = 0;
  bars.forEach((bar, bi) => {
    let sum = 0;
    for (const tok of bar.match(TOKEN) || []) {
      const grace = tok.startsWith('~');
      const body = grace ? tok.slice(1) : tok;
      const colon = body.startsWith('[') ? body.indexOf(':', body.indexOf(']')) : body.indexOf(':');
      const pitch = colon < 0 ? body : body.slice(0, colon);
      if (colon >= 0) dur = parseDuration(body.slice(colon + 1));
      if (pitch !== 'r') {
        const names = pitch.startsWith('[') ? pitch.slice(1, -1).trim().split(/\s+/) : [pitch];
        events.push({ beat: beat + sum, dur, midi: names.map(noteToMidi), grace });
      }
      sum += dur;
    }
    if (Math.abs(sum - barLen) > 1e-9) throw new Error(`${bi + 1}마디: 길이 ${sum}박 ≠ ${barLen}박`);
    beat += barLen;
  });
  return events;
}

export function parseDrums({ steps, bars }, barLen) {
  const stepLen = barLen / steps;
  const events = [];
  bars.forEach((bar, bi) => {
    for (const drum of DRUMS) {
      const s = bar[drum];
      if (s === undefined) continue;
      if (s.length !== steps) throw new Error(`${bi + 1}마디 ${drum}: ${steps}칸이어야 한다 (${s.length}칸)`);
      for (let i = 0; i < steps; i++) {
        const c = s[i];
        if (c === '.') continue;
        if (c !== 'x' && c !== 'X') throw new Error(`${bi + 1}마디 ${drum}: 모르는 칸 '${c}'`);
        events.push({ beat: bi * barLen + i * stepLen, drum, vel: c === 'X' ? 1.0 : 0.8 });
      }
    }
  });
  // 박 순, 같은 박이면 k s h o 순 (sort는 안정적이라 위의 넣는 순서가 유지된다)
  return events.sort((a, b) => a.beat - b.beat || DRUMS.indexOf(a.drum) - DRUMS.indexOf(b.drum));
}

export function rep(n, str) {
  return Array(n).fill(str).join(' | ');
}
