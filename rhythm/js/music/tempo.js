/* 템포 맵: 박(4분음표) ↔ 초. 계단 변화와 선형 가속 구간(bpm이 박에 대해 직선)을 닫힌 식으로 푼다. */

const EPS = 1e-12;

/**
 * entries: [{ beat, bpm, toBpm?, untilBeat? }] — 첫 항목은 0박, 박 오름차순.
 * toBpm/untilBeat가 있으면 beat~untilBeat 동안 bpm→toBpm으로 선형 변화, 그 뒤 다음 항목까지 toBpm 유지.
 */
export function createTempoMap(entries) {
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('템포 맵이 비었다');
  if (entries[0].beat !== 0) throw new Error('템포 맵의 첫 항목은 0박이어야 한다');

  // 구간: { startBeat, startSec, bpm0, k }  (k = 박당 bpm 변화량, 일정 구간은 0)
  const pieces = [];
  let sec = 0;
  const push = (startBeat, bpm0, k, endBeat) => {
    const p = { startBeat, startSec: sec, bpm0, k };
    pieces.push(p);
    if (endBeat !== Infinity) sec = secIn(p, endBeat);
  };

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const next = entries[i + 1];
    if (!(e.bpm > 0)) throw new Error(`${e.beat}박: bpm은 양수여야 한다`);
    if (next && !(next.beat > e.beat)) throw new Error(`${next.beat}박: 템포 항목은 박 오름차순이어야 한다`);
    const end = next ? next.beat : Infinity;

    if (e.toBpm !== undefined || e.untilBeat !== undefined) {
      if (!(e.toBpm > 0)) throw new Error(`${e.beat}박: 가속 목표 bpm은 양수여야 한다`);
      if (!(e.untilBeat > e.beat)) throw new Error(`${e.beat}박: 가속 끝은 시작보다 뒤여야 한다`);
      if (e.untilBeat > end) throw new Error(`${e.beat}박: 가속 구간이 다음 템포 항목(${end}박)과 겹친다`);
      const k = (e.toBpm - e.bpm) / (e.untilBeat - e.beat);
      push(e.beat, e.bpm, k, e.untilBeat);
      if (e.untilBeat < end) push(e.untilBeat, e.toBpm, 0, end);
    } else {
      push(e.beat, e.bpm, 0, end);
    }
  }

  const pieceAtBeat = (b) => {
    let p = pieces[0];
    for (const q of pieces) { if (q.startBeat <= b) p = q; else break; }
    return p;
  };
  const pieceAtSec = (t) => {
    let p = pieces[0];
    for (const q of pieces) { if (q.startSec <= t) p = q; else break; }
    return p;
  };

  return {
    beatToSec: (b) => secIn(pieceAtBeat(b), b),
    secToBeat: (t) => beatIn(pieceAtSec(t), t),
    bpmAt: (b) => { const p = pieceAtBeat(b); return p.bpm0 + p.k * (b - p.startBeat); },
  };
}

function secIn(p, b) {
  const db = b - p.startBeat;
  if (Math.abs(p.k) < EPS) return p.startSec + db * 60 / p.bpm0;
  return p.startSec + (60 / p.k) * Math.log((p.bpm0 + p.k * db) / p.bpm0);
}

function beatIn(p, t) {
  const dt = t - p.startSec;
  if (Math.abs(p.k) < EPS) return p.startBeat + dt * p.bpm0 / 60;
  return p.startBeat + (p.bpm0 * Math.exp(p.k * dt / 60) - p.bpm0) / p.k;
}
