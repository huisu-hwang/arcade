/* 한국식 큰 수 표기. 1,234 / 1.23만 / 4.56억 / 7.89조 / 경 / 해 */

const UNITS = [['해', 1e20], ['경', 1e16], ['조', 1e12], ['억', 1e8], ['만', 1e4]];

/** 유효숫자 3자리로 반올림한 후 포맷. */
function roundTo3SigFigs(x) {
  if (x === 0) return 0;
  const magnitude = Math.floor(Math.log10(Math.abs(x)));
  const scale = Math.pow(10, magnitude - 2);
  return Math.round(x / scale) * scale;
}

/** 반올림된 값을 유효숫자 3자리 형식으로 표시. */
function formatSig3(x) {
  if (x < 10) return x.toFixed(2);
  if (x < 100) return x.toFixed(1);
  return String(Math.floor(x));
}

function withCommas(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmt(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n >= 1e24) return n.toExponential(2);

  for (let i = 0; i < UNITS.length; i++) {
    const [name, v] = UNITS[i];
    if (n >= v) {
      let rounded = roundTo3SigFigs(n / v);
      let unitIndex = i;

      // 반올림으로 인해 10000 이상이면 다음 (더 큰) 단위로 이동
      while (unitIndex > 0 && rounded >= 10000) {
        unitIndex--;
        rounded = roundTo3SigFigs(n / UNITS[unitIndex][1]);
      }

      return formatSig3(rounded) + UNITS[unitIndex][0];
    }
  }

  // 100 미만의 소수는 소수점을 보인다. 버림하면 초반 수익이 "+0/s"로 보인다.
  if (!Number.isInteger(n)) {
    if (n < 10) return n.toFixed(2);
    if (n < 100) return n.toFixed(1);
  }
  return withCommas(Math.floor(n));
}

export const fmtRate = (n) => '+' + fmt(n) + '/초';

// 5025 → '1:23:45'
export function timeText(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
