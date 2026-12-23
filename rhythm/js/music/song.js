/* 곡 정의(js/songs/*.js)를 읽어 박 단위 이벤트와 템포 맵을 갖춘 Song으로 만든다. */

import { createTempoMap } from './tempo.js';
import { parseNotes, parseDrums } from './notation.js';

const barLenOf = (meter) => meter[0] * 4 / meter[1];

/** '마디.박[.소수]' → 박(4분음표). 박 단위는 박자표 분모 음표. 예: '9.2.5' = 9마디 2.5박째. */
export function posToBeat(pos, meter) {
  const [barStr, ...rest] = String(pos).split('.');
  const bar = Number(barStr);
  const beat = rest.length ? Number(rest.join('.')) : 1;
  if (!Number.isInteger(bar) || bar < 1) throw new Error(`위치의 마디가 잘못됐다: ${pos}`);
  if (!(beat >= 1 && beat < meter[0] + 1)) throw new Error(`위치의 박이 잘못됐다: ${pos}`);
  return (bar - 1) * barLenOf(meter) + (beat - 1) * 4 / meter[1];
}

/** 박 → '마디.박' (오류 메시지용). */
export function beatToPos(beat, meter) {
  const barLen = barLenOf(meter);
  const bar = Math.floor(beat / barLen + 1e-9) + 1;
  const inBar = Math.round(((beat - (bar - 1) * barLen) * meter[1] / 4 + 1) * 1000) / 1000;
  return `${bar}.${inBar}`;
}

export function loadSong(def) {
  const { meter } = def;
  const barLen = barLenOf(meter);
  const lengthBeats = def.bars * barLen;

  const tempo = createTempoMap(def.tempo.map((t) => (t.to !== undefined
    ? { beat: posToBeat(t.at, meter), bpm: t.bpm, toBpm: t.to, untilBeat: posToBeat(t.until, meter) }
    : { beat: posToBeat(t.at, meter), bpm: t.bpm })));

  const checkEnd = (name, end) => {
    if (end > lengthBeats + 1e-9) throw new Error(`${name} 트랙이 곡 길이(${def.bars}마디)를 넘는다`);
  };

  const tracks = {};
  for (const [name, t] of Object.entries(def.tracks)) {
    const from = posToBeat(t.from ?? '1.1', meter);
    const events = parseNotes(t.notes, barLen).map((e) => ({ ...e, beat: e.beat + from }));
    for (const e of events) checkEnd(name, e.beat + e.dur);
    tracks[name] = { inst: t.inst, vol: t.vol ?? 1, events };
  }

  let drums = null;
  if (def.drums) {
    const from = posToBeat(def.drums.from ?? '1.1', meter);
    const events = parseDrums(def.drums, barLen).map((e) => ({ ...e, beat: e.beat + from }));
    checkEnd('drums', from + def.drums.bars.length * barLen);
    drums = { kit: def.drums.kit, vol: def.drums.vol ?? 1, events };
  }

  return { id: def.id, title: def.title, composer: def.composer, meter, barLen, bars: def.bars, lengthBeats, tempo, tracks, drums };
}
