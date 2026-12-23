/* 카운트다운: 시작 타일 정박 3·2·1박 전. since = 그 박부터 지난 박 (글자 페이드에 쓴다). */

export function countdownAt(tileBeat, beat) {
  const d = tileBeat - beat;
  if (!(d > 0 && d <= 3)) return null;
  const n = Math.ceil(d);
  return { n, since: n - d };
}
