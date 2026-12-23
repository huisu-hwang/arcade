/* 판정: 누름이 다음 타일 정박에서 얼마나 어긋났는지(err = 누른 시각 − 정박, 초)로 5단계를 매긴다. */

export const BASE = { perfect: 0.050, near: 0.085, far: 0.130 };
export const DIFFICULTY = { lenient: 1.4, normal: 1.0, strict: 0.7 };
export const WEIGHT = { perfect: 1, earlyNear: 0.75, lateNear: 0.75, early: 0.4, late: 0.4, tooEarly: 0, miss: 0 };
export const LABEL = { perfect: '정확', earlyNear: '조금 빠름', lateNear: '조금 느림', early: '빠름', late: '느림', tooEarly: '너무 빠름', miss: '미스' };
export const KINDS = Object.keys(LABEL);

const GAP_SHARE = 0.45;   // 빠른 연타에서 경계가 이웃 간격의 45%를 넘지 않게

function side(mult, cap) {
  return {
    perfect: Math.min(BASE.perfect * mult, cap),
    near: Math.min(BASE.near * mult, cap),
    far: Math.min(BASE.far * mult, cap),
  };
}

/** 타일 i의 판정 범위(초, 양수). 빠른 쪽은 이전 간격, 느린 쪽은 다음 간격으로 제한한다. */
export function windowsFor(tiles, i, difficulty = 'normal') {
  const mult = DIFFICULTY[difficulty] ?? 1;
  const earlyCap = i > 0 ? GAP_SHARE * (tiles[i].sec - tiles[i - 1].sec) : Infinity;
  const lateCap = i + 1 < tiles.length ? GAP_SHARE * (tiles[i + 1].sec - tiles[i].sec) : Infinity;
  return { early: side(mult, earlyCap), late: side(mult, lateCap) };
}

export function judge(err, w) {
  if (err < 0) {
    const e = -err;
    if (e <= w.early.perfect) return 'perfect';
    if (e <= w.early.near) return 'earlyNear';
    if (e <= w.early.far) return 'early';
    return 'tooEarly';
  }
  if (err <= w.late.perfect) return 'perfect';
  if (err <= w.late.near) return 'lateNear';
  if (err <= w.late.far) return 'late';
  return 'miss';
}

/** results[i] = 판정 또는 null, tooEarlyPerTile[i] = 그 타일에서 너무 빠름 횟수 */
export function countsOf(results, tooEarlyPerTile) {
  const c = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (const r of results) if (r) c[r]++;
  for (const n of tooEarlyPerTile) c.tooEarly += n || 0;
  return c;
}

export function accuracy(counts) {
  let total = 0, sum = 0;
  for (const k of KINDS) { total += counts[k]; sum += counts[k] * WEIGHT[k]; }
  return total === 0 ? 1 : sum / total;
}

export function grade(counts) {
  const others = KINDS.filter((k) => k !== 'perfect').reduce((s, k) => s + counts[k], 0);
  if (others === 0 && counts.perfect > 0) return '완벽';
  const a = accuracy(counts);
  if (a >= 0.97) return 'S';
  if (a >= 0.93) return 'A';
  if (a >= 0.85) return 'B';
  return 'C';
}
