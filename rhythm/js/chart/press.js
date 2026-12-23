/* 차트 구간의 누를 박 고르기. press = 원천을 `+`로 이은 것.
   원천: 트랙 이름 · drums:<글자들>(예 drums:ks) · 균일 분할(quarters·eighths·sixteenths·triplets, from부터 격자). */

import { posToBeat } from '../music/song.js';

const GRID = { quarters: 1, eighths: 0.5, sixteenths: 0.25, triplets: 1 / 3 };
const EPS = 1e-6;

export function selectPresses(song, section) {
  const from = posToBeat(section.from, song.meter);
  const to = posToBeat(section.to, song.meter);
  if (section.skip !== undefined && section.skip !== 'grace') throw new Error(`모르는 skip: ${section.skip}`);

  const raw = [];
  for (const src of section.press.split('+')) {
    if (src in GRID) {
      for (let k = 0; from + k * GRID[src] < to - 1e-9; k++) raw.push(from + k * GRID[src]);
    } else if (src.startsWith('drums:')) {
      const letters = src.slice('drums:'.length);
      if (!song.drums) throw new Error(`드럼 트랙이 없다: ${src}`);
      if (!/^[ksho]+$/.test(letters)) throw new Error(`모르는 드럼 글자: ${src}`);
      for (const e of song.drums.events) if (letters.includes(e.drum)) raw.push(e.beat);
    } else if (song.tracks[src]) {
      for (const e of song.tracks[src].events) {
        if (section.skip === 'grace' && e.grace) continue;
        raw.push(e.beat);
      }
    } else {
      throw new Error(`모르는 누름 원천: ${src}`);
    }
  }

  const sorted = raw.filter((b) => b >= from - 1e-9 && b < to - 1e-9).sort((a, b) => a - b);
  const out = [];
  for (const b of sorted) {
    const last = out[out.length - 1];
    if (last !== undefined && b - last < EPS) continue;                      // 같은 박
    if (last !== undefined && section.minGap && b - last < section.minGap - 1e-9) continue;
    out.push(b);
  }
  return out;
}
