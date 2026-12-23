/* 환생 횟수마다 바뀌는 팔레트 10종. (스펙 §6.5) hues는 진자 4개의 궤적 기본 색상(hue). */

export const PALETTES = [
  { name: '연구소', bg: '#0e1116', panel: '#151a22', ink: '#e8ecf3', muted: '#8b95a7', accent: '#6ea8fe', rod: '#9aa5b8', bob: '#f2f5fa', coin: '#f5c542', hues: [200, 320, 45, 130] },
  { name: '새벽',   bg: '#120f1a', panel: '#1b1626', ink: '#efe9ff', muted: '#9c8fb8', accent: '#c084fc', rod: '#a89ac4', bob: '#fbf7ff', coin: '#fcd34d', hues: [270, 190, 30, 340] },
  { name: '심해',   bg: '#061219', panel: '#0b1c25', ink: '#dff6ff', muted: '#7fa6b5', accent: '#22d3ee', rod: '#8bb3c2', bob: '#ecfeff', coin: '#fbbf24', hues: [185, 220, 160, 60] },
  { name: '숲',     bg: '#0b140e', panel: '#112016', ink: '#e7f5ea', muted: '#86a48e', accent: '#4ade80', rod: '#93ad9a', bob: '#f0fdf4', coin: '#facc15', hues: [140, 90, 40, 200] },
  { name: '노을',   bg: '#170c0a', panel: '#231311', ink: '#fff0ea', muted: '#b08c82', accent: '#fb923c', rod: '#c49a8e', bob: '#fff7ed', coin: '#fde047', hues: [20, 350, 50, 290] },
  { name: '잉크',   bg: '#0a0a12', panel: '#12121c', ink: '#f1f1fb', muted: '#8c8ca6', accent: '#818cf8', rod: '#9b9bb8', bob: '#f8f8ff', coin: '#fbbf24', hues: [240, 280, 200, 320] },
  { name: '황혼',   bg: '#140f18', panel: '#1f1724', ink: '#f8eefc', muted: '#a58ab0', accent: '#f472b6', rod: '#b797c1', bob: '#fdf2f8', coin: '#fde68a', hues: [320, 270, 20, 180] },
  { name: '오로라', bg: '#07120f', panel: '#0d1f1a', ink: '#e6fff7', muted: '#7fb3a3', accent: '#2dd4bf', rod: '#8fc1b3', bob: '#f0fdfa', coin: '#fcd34d', hues: [160, 200, 280, 100] },
  { name: '용암',   bg: '#160808', panel: '#241010', ink: '#ffecec', muted: '#b58585', accent: '#f87171', rod: '#c69393', bob: '#fff1f2', coin: '#fbbf24', hues: [0, 30, 330, 50] },
  { name: '백열',   bg: '#111111', panel: '#1a1a1a', ink: '#ffffff', muted: '#9a9a9a', accent: '#e5e5e5', rod: '#bbbbbb', bob: '#ffffff', coin: '#ffd54a', hues: [0, 90, 180, 270] },
];

export function paletteFor(prestiges) {
  return PALETTES[Math.max(0, Math.min(PALETTES.length - 1, prestiges | 0))];
}

const KEYS = ['bg', 'panel', 'ink', 'muted', 'accent', 'rod', 'bob', 'coin'];

export function applyPalette(pal, root = document.documentElement) {
  for (const k of KEYS) root.style.setProperty('--' + k, pal[k]);
}
