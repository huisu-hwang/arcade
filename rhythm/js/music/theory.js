/* 음 이름 ↔ midi ↔ 주파수. c4 = 60 (가온 다). */

const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

export function noteToMidi(name) {
  const m = /^([a-g])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`음 이름을 읽을 수 없다: ${name}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + STEP[m[1]] + acc;
}

export function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}
