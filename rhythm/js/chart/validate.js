/* 길 제약 검사 (스펙 §4.3). */

export const LIMITS = { minDelta: 10, maxDelta: 340, minDist: 0.55, windowSec: 8, minIndexGap: 3 };

/** 범위를 벗어난 Δ마다 { tile, msg } */
export function checkDeltas(deltas, labels) {
  const out = [];
  deltas.forEach((d, i) => {
    if (d < LIMITS.minDelta - 1e-9 || d > LIMITS.maxDelta + 1e-9) {
      out.push({ tile: i, msg: `${labels[i]}: 각도 ${d.toFixed(1)}° (허용 ${LIMITS.minDelta}~${LIMITS.maxDelta}°)` });
    }
  });
  return out;
}

/** 인덱스 차이 ≥ 3, 정박 시각 차 ≤ 8초인데 중심 거리 < 0.55인 쌍. secs는 오름차순. */
export function checkSpacing(xs, ys, secs) {
  const out = [];
  for (let a = 0; a < xs.length; a++) {
    for (let b = a + LIMITS.minIndexGap; b < xs.length; b++) {
      if (secs[b] - secs[a] > LIMITS.windowSec) break;
      const dist = Math.hypot(xs[b] - xs[a], ys[b] - ys[a]);
      if (dist < LIMITS.minDist) out.push({ a, b, dist });
    }
  }
  return out;
}

/** 곡 난이도별 권장 각도 범위 (§4.3). 벗어나도 오류는 아니고 미리보기에서 경고한다. */
const BANDS = { 튜토리얼: [45, 270], 쉬움: [45, 270], 보통: [30, 300], '보통+': [30, 300] };

export const recommendedBand = (level) => BANDS[level] ?? [LIMITS.minDelta, LIMITS.maxDelta];

export function checkRecommended(tiles, [lo, hi]) {
  const out = [];
  tiles.forEach((t, i) => {
    if (t.delta !== null && t.delta !== undefined && (t.delta < lo - 1e-9 || t.delta > hi + 1e-9)) out.push({ tile: i, delta: t.delta });
  });
  return out;
}
