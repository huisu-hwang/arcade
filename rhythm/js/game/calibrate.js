/* 오프셋 보정: 메트로놈 클릭에 맞춰 탭한 시각에서 사람·입력 장치의 지연을 잰다. */

/** 탭마다 가장 가까운 클릭과의 차. 앞 skip개 클릭(듣기)과 ±maxAbs 밖은 버리고 중앙값. 6개 미만이면 null. */
export function computeOffset(taps, clicks, { skip = 4, maxAbs = 0.150 } = {}) {
  const diffs = [];
  for (const t of taps) {
    let best = -1;
    for (let i = 0; i < clicks.length; i++) {
      if (best < 0 || Math.abs(t - clicks[i]) < Math.abs(t - clicks[best])) best = i;
    }
    if (best < skip) continue;
    const d = t - clicks[best];
    if (Math.abs(d) <= maxAbs) diffs.push(d);
  }
  if (diffs.length < 6) return { offsetSec: null, used: diffs.length };
  diffs.sort((a, b) => a - b);
  const m = diffs.length >> 1;
  const offsetSec = diffs.length % 2 ? diffs[m] : (diffs[m - 1] + diffs[m]) / 2;
  return { offsetSec, used: diffs.length };
}
