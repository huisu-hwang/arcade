/* 곡 정의 + 차트 정의 → 레벨(타일 목록).
   소유 규칙: 누름 박은 [from, to)가 그 박을 담는 구간의 것, 타일 0은 첫 구간의 것.
   공전 i(타일 i → i+1)의 설정(half, shape, heading, 트윌 허용)은 모두 타일 i를 가진 구간에서 온다. */

import { loadSong, posToBeat, beatToPos } from '../music/song.js';
import { selectPresses } from './press.js';
import { deltaDeg, layout } from './geometry.js';
import { chooseSpins, checkDeltas, checkSpacing } from './generate.js';
import { buildTimeline } from './events.js';

const EPS = 1e-6;

export function buildLevel(songDef, chartDef) {
  const song = loadSong(songDef);
  const { meter, barLen, tempo } = song;
  const sections = chartDef.sections;
  const startBeat = posToBeat(chartDef.start, meter);

  // 구간은 시간순이고 겹치지 않아야 한다 (타일 0은 첫 구간의 것이라는 규칙이 이것에 기댄다)
  sections.forEach((sec, k) => {
    if (!(posToBeat(sec.from, meter) < posToBeat(sec.to, meter))) throw new Error(`${sec.name}: 구간의 끝이 시작보다 앞이다`);
    if (k > 0 && posToBeat(sec.from, meter) < posToBeat(sections[k - 1].to, meter) - EPS) {
      throw new Error(`구간 순서가 틀렸다: ${sections[k - 1].name} → ${sec.name}`);
    }
  });

  // 누름 박과 소유 구간
  const owned = [];
  sections.forEach((sec, si) => {
    for (const b of selectPresses(song, sec)) owned.push({ beat: b, si });
  });
  owned.sort((a, b) => a.beat - b.beat);
  for (let k = 1; k < owned.length; k++) {
    if (owned[k].beat - owned[k - 1].beat < EPS) {
      throw new Error(`구간이 겹친다: ${sections[owned[k - 1].si].name} / ${sections[owned[k].si].name} (${beatToPos(owned[k].beat, meter)})`);
    }
  }
  if (owned.length === 0) throw new Error('누를 박이 하나도 없다');
  if (!(owned[0].beat > startBeat + EPS)) throw new Error(`시작 위치 ${chartDef.start}는 첫 누름보다 앞이어야 한다`);

  const beats = [startBeat, ...owned.map((o) => o.beat)];
  const owner = [0, ...owned.map((o) => o.si)];
  const n = beats.length - 1;                                  // 공전 수
  const secs = beats.map((b) => tempo.beatToSec(b));

  // 구간별 half: 지정값, 없으면 구간 안 간격의 최빈값(같은 수면 작은 쪽)
  const halves = sections.map((sec, si) => {
    if (sec.half !== undefined) return sec.half;
    const count = new Map();
    for (let i = 1; i < beats.length - 1; i++) {
      if (owner[i] !== si || owner[i + 1] !== si) continue;
      const g = Math.round((beats[i + 1] - beats[i]) / EPS) * EPS;
      count.set(g, (count.get(g) || 0) + 1);
    }
    let best = 1, bestN = 0;
    for (const [g, c] of count) if (c > bestN || (c === bestN && g < best)) { best = g; bestN = c; }
    return best;
  });
  const halfOf = (i) => halves[owner[i]];

  // 각도
  const deltas = [], labels = [];
  for (let i = 0; i < n; i++) {
    deltas.push(deltaDeg(beats[i + 1] - beats[i], halfOf(i)));
    labels.push(`${sections[owner[i]].name} ${beatToPos(beats[i + 1], meter)}`);
  }
  const bad = checkDeltas(deltas, labels);
  if (bad.length) {
    const shown = bad.slice(0, 10).map((p) => `  ${p.msg}`);
    if (bad.length > 10) shown.push(`  …외 ${bad.length - 10}개`);
    throw new Error(`각도가 허용 범위를 벗어났다:\n${shown.join('\n')}`);
  }

  // 구간 첫 타일, 강제 트윌
  const firstTile = sections.map((_, si) => owner.indexOf(si));
  const forced = new Set();
  sections.forEach((sec) => {
    for (const pos of sec.twirl ?? []) {
      const b = posToBeat(pos, meter);
      const t = beats.findIndex((x) => Math.abs(x - b) < EPS);
      if (t < 0) throw new Error(`${sec.name}: 트윌 위치 ${pos}에 타일이 없다`);
      forced.add(t);
    }
  });

  const items = [];
  for (let i = 0; i < n; i++) {
    const sec = sections[owner[i]];
    const sectionStart = firstTile[owner[i]] === i;
    let w = 1;
    const onDownbeat = Math.abs(beats[i] / barLen - Math.round(beats[i] / barLen)) < EPS;
    if (sectionStart || onDownbeat) w *= 0.3;
    const gapPrev = i > 0 ? secs[i] - secs[i - 1] : Infinity;
    if (Math.min(gapPrev, secs[i + 1] - secs[i]) < 0.3) w *= 3;
    items.push({
      delta: deltas[i], sec: secs[i + 1], label: labels[i],
      twirl: forced.has(i) ? 'force' : sec.noTwirl ? 'forbid' : null,
      twirlWeight: w, shape: sec.shape ?? 'free', sectionStart, heading: sec.heading ?? null,
    });
  }

  const startHeading = chartDef.heading ?? 0;
  const startSpin = chartDef.spin === 'ccw' ? 1 : -1;
  const spins = chooseSpins(items, { startHeading, startSpin, startSec: secs[0] });
  const { headings, xs, ys } = layout(startHeading, deltas, spins);

  const crowded = checkSpacing(xs, ys, secs);
  if (crowded.length) throw new Error(`생성된 길이 겹친다(생성기 버그): 타일 ${crowded[0].a}·${crowded[0].b}`);

  // 체크포인트: 0 + checkpoint 구간의 첫 타일
  const cps = new Set([0]);
  sections.forEach((sec, si) => { if (sec.checkpoint && firstTile[si] >= 0) cps.add(firstTile[si]); });
  const checkpoints = [...cps].sort((a, b) => a - b);

  // 순간 속도 변화(°/초)가 5% 넘는 타일
  const speed = (half, bpm) => (180 / half) * bpm / 60;

  const tiles = beats.map((beat, i) => {
    const spin = i < n ? spins[i] : spins[n - 1];
    const prevSpin = i === 0 ? startSpin : spins[i - 1];
    let speedChange = null;
    if (i >= 1) {
      const ratio = speed(halfOf(i), tempo.bpmAt(beat)) / speed(halfOf(i - 1), tempo.bpmAt(beat - 1e-9));
      if (Math.abs(ratio - 1) > 0.05) speedChange = { ratio };
    }
    return {
      i, beat, sec: secs[i], half: halfOf(i), delta: i < n ? deltas[i] : null, spin,
      heading: headings[i], x: xs[i], y: ys[i],
      twirl: i < n && spin !== prevSpin,
      checkpoint: i > 0 && cps.has(i),
      speedChange, section: sections[owner[i]].name,
    };
  });

  const theme = chartDef.theme ?? 'night';
  const timeline = buildTimeline(chartDef.events ?? [], meter, { theme });
  return { song, tiles, checkpoints, theme, timeline };
}
