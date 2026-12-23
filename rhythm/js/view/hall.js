/* 메인 홀(곡 선택): 곧은 길 위에 곡 포털이 3칸마다 놓이고, 고른 포털에서 두 행성이 박에 맞춰 돈다.
   길·포털·행성은 월드 좌표(1단위 = min(w,h)/7, y 위), 번호·제목은 화면 좌표. */

import { planet } from './planets.js';
import { THEMES } from './themes.js';

const SPACING = 3;
const FOLLOW = 8;
const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

export function createHallView() {
  let s = 77;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return { camX: 0, ready: false, stars: Array.from({ length: 120 }, () => ({ x: r(), y: r(), size: 0.5 + r() * 1.5, a: 0.3 + r() * 0.6 })) };
}

/** hall = { entries: [{ num, title, unlocked }], selected, beat, theme } */
export function drawHall(g, w, h, dpr, hall, hv, dt) {
  const theme = THEMES[hall.theme] ?? THEMES.night;
  const target = hall.selected * SPACING;
  if (!hv.ready) { hv.camX = target; hv.ready = true; }
  hv.camX += (target - hv.camX) * (1 - Math.exp(-FOLLOW * dt));

  const u = Math.min(w, h) / 7;
  const cy = h * 0.4;                                     // 길 높이 (아래쪽은 정보 패널 자리)
  const toScreen = (x, y) => [w / 2 + (x - hv.camX) * u, cy - y * u];
  const frac = hall.beat - Math.floor(hall.beat);

  // 배경
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createRadialGradient(w / 2, cy, 0, w / 2, cy, Math.hypot(w, h) / 2);
  bg.addColorStop(0, theme.bgInner);
  bg.addColorStop(1, theme.bgOuter);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  for (const st of hv.stars) {
    g.globalAlpha = st.a;
    g.fillRect((((st.x * w - hv.camX * u * 0.2) % w) + w) % w, st.y * h, st.size, st.size);
  }
  g.globalAlpha = 0.05 * Math.max(0, 1 - frac * 2);       // 박 맥동
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;

  // 월드: 길 띠
  g.setTransform(dpr * u, 0, 0, -dpr * u, dpr * (w / 2 - hv.camX * u), dpr * cy);
  const n = hall.entries.length;
  g.lineWidth = 0.42;
  g.lineCap = 'butt';
  for (let x = -SPACING; x <= (n - 1) * SPACING + SPACING; x++) {
    g.strokeStyle = x % 2 ? theme.tileUpA : theme.tileUpB;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.moveTo(x - 0.5, 0);
    g.lineTo(x + 0.5, 0);
    g.stroke();
  }
  g.globalAlpha = 1;

  // 포털 고리
  hall.entries.forEach((e, i) => {
    const sel = i === hall.selected;
    const r = 0.5 * (sel ? 1 + 0.08 * (1 - frac) : 1);
    g.globalAlpha = e.unlocked ? 1 : 0.35;
    g.strokeStyle = theme.accent;
    g.lineWidth = sel ? 0.07 : 0.045;
    g.fillStyle = theme.bgOuter;
    g.beginPath();
    g.arc(i * SPACING, 0, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });
  g.globalAlpha = 1;

  // 고른 포털에서 도는 두 행성: 불은 포털 가운데, 얼음은 박당 180°로 끊김 없이 돈다
  const px = hall.selected * SPACING;
  const a = Math.PI * (1 - hall.beat);
  g.globalAlpha = 0.08;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 0.02;
  g.beginPath();
  g.arc(px, 0, 1, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
  planet(g, px, 0, 'fire');
  planet(g, px + Math.cos(a), Math.sin(a), 'ice');

  // 화면: 번호·자물쇠·제목
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  hall.entries.forEach((e, i) => {
    const [sx, sy] = toScreen(i * SPACING, 0);
    if (sx < -200 || sx > w + 200) return;
    const sel = i === hall.selected;
    g.globalAlpha = e.unlocked ? 1 : 0.5;
    if (!e.unlocked) {
      g.font = `16px ${EMOJI}`;
      g.fillText('🔒', sx, sy);
    } else if (!sel) {
      g.font = `700 18px ${FONT}`;
      g.fillStyle = theme.tileUpA;
      g.fillText(e.num, sx, sy);
    }
    g.font = `${sel ? 600 : 400} 14px ${FONT}`;
    g.fillStyle = sel ? '#ffffff' : theme.dot;
    g.fillText(e.title, sx, sy + 0.95 * u);
  });
  g.globalAlpha = 1;
}
