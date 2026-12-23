/* 색 테마 (순수 데이터). 차트의 palette 이벤트가 이 이름들 사이를 섞는다. */

export const THEME_KEYS = ['bgInner', 'bgOuter', 'tileUpA', 'tileUpB', 'tilePassed', 'dot', 'accent', 'glow'];

export const THEMES = {
  night: { bgInner: '#1b1f3a', bgOuter: '#0a0c1a', tileUpA: '#e8e4ff', tileUpB: '#dcd7f7', tilePassed: '#6b6f9a', dot: '#9aa0d8', accent: '#ffd166', glow: '#ffffff' },
  dawn: { bgInner: '#4a2f5e', bgOuter: '#160d26', tileUpA: '#ffe6f0', tileUpB: '#f6d6e6', tilePassed: '#8a6a8f', dot: '#c59ac0', accent: '#ffb38a', glow: '#fff2f7' },
  dusk: { bgInner: '#5a2d2a', bgOuter: '#1a0c10', tileUpA: '#fff0dc', tileUpB: '#f6e2c8', tilePassed: '#8f6a5c', dot: '#d0a07a', accent: '#ffd166', glow: '#fff6ea' },
};

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex2 = (v) => Math.round(v).toString(16).padStart(2, '0');

/** 두 테마를 t(0~1)만큼 섞는다. 채널마다 선형 보간 후 반올림. */
export function mixTheme(a, b, t) {
  const out = {};
  for (const k of THEME_KEYS) {
    const ca = parse(a[k]), cb = parse(b[k]);
    out[k] = '#' + ca.map((v, i) => hex2(v + (cb[i] - v) * t)).join('');
  }
  return out;
}
