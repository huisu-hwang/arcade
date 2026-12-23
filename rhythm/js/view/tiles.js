/* 타일 그리기. 띠는 월드 좌표, 트윌·속도 아이콘은 화면 좌표(worldToScreen)로 그린다.
   타일 i = (p[i-1]+p[i])/2 → p[i] → (p[i]+p[i+1])/2 두 선분의 띠. */

import { worldToScreen } from './camera.js';

const RAD = Math.PI / 180;
const RIBBON = 0.42;
const APPEAR_AHEAD = 3;     // 초: 정박 3초 전부터
const APPEAR_TIME = 0.25;   // 초: 0.25초 동안 떠오른다

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (p) => 1 - (1 - p) * (1 - p);

/** 앞으로 올 타일의 등장 상태. 아직 안 보이면 null */
export function tileAppear(t, i, pivot, songSec) {
  if (i <= pivot) return { alpha: i < pivot ? 0.5 : 1, rise: 0 };
  const p = clamp01((songSec - (t.sec - APPEAR_AHEAD)) / APPEAR_TIME);
  if (p <= 0) return null;
  return { alpha: p, rise: -0.3 * (1 - easeOut(p)) };
}

const range = (level, pivot) => [Math.max(0, pivot - 30), Math.min(level.tiles.length - 1, pivot + 80)];

function ends(tiles, i) {
  const t = tiles[i];
  const prev = tiles[i - 1] ?? { x: t.x - Math.cos(t.heading * RAD), y: t.y - Math.sin(t.heading * RAD) };
  const next = tiles[i + 1] ?? { x: t.x + Math.cos(t.heading * RAD), y: t.y + Math.sin(t.heading * RAD) };
  return [(prev.x + t.x) / 2, (prev.y + t.y) / 2, (t.x + next.x) / 2, (t.y + next.y) / 2];
}

function ribbon(g, tiles, i, rise) {
  const t = tiles[i];
  const [ax, ay, bx, by] = ends(tiles, i);
  g.beginPath();
  g.moveTo(ax, ay + rise);
  g.lineTo(t.x, t.y + rise);
  g.lineTo(bx, by + rise);
  g.stroke();
}

/** 월드 변환 상태에서 부른다 */
export function drawTiles(g, level, snap, theme) {
  const { tiles } = level;
  const { pivot, songSec } = snap;
  const [lo, hi] = range(level, pivot);
  g.lineJoin = 'round';
  g.lineCap = 'butt';

  for (let i = lo; i <= hi; i++) {
    const t = tiles[i];
    const ap = tileAppear(t, i, pivot, songSec);
    if (!ap) continue;
    const { alpha, rise } = ap;

    if (i === pivot) {                       // 축 타일: 밝은 테두리
      g.globalAlpha = 0.55;
      g.strokeStyle = theme.glow;
      g.lineWidth = RIBBON + 0.08;
      ribbon(g, tiles, i, 0);
    }
    g.globalAlpha = alpha;
    g.strokeStyle = i < pivot ? theme.tilePassed : i % 2 ? theme.tileUpA : theme.tileUpB;
    g.lineWidth = RIBBON;
    ribbon(g, tiles, i, rise);

    if (i > pivot && !t.twirl) {             // 앞으로 올 타일의 중심 점 (트윌 타일은 아이콘이 대신)
      g.fillStyle = theme.dot;
      g.beginPath();
      g.arc(t.x, t.y + rise, 0.05, 0, Math.PI * 2);
      g.fill();
    }
    if (t.checkpoint) {                      // 체크포인트 깃발
      g.strokeStyle = theme.accent;
      g.fillStyle = theme.accent;
      g.lineWidth = 0.03;
      g.beginPath();
      g.moveTo(t.x, t.y + rise);
      g.lineTo(t.x, t.y + rise + 0.45);
      g.stroke();
      g.beginPath();
      g.moveTo(t.x, t.y + rise + 0.45);
      g.lineTo(t.x + 0.25, t.y + rise + 0.37);
      g.lineTo(t.x, t.y + rise + 0.29);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** 트윌: 300° 원호와 화살촉. ccw면 화면에서 반시계로 도는 화살표 */
function twirlIcon(g, x, y, ccw, color) {
  const r = 11, sweep = (300 * Math.PI) / 180;
  const a0 = -Math.PI / 2 + 0.5;
  const a1 = ccw ? a0 - sweep : a0 + sweep;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(x, y, r, a0, a1, ccw);
  g.stroke();
  const px = x + r * Math.cos(a1), py = y + r * Math.sin(a1);
  const tx = ccw ? Math.sin(a1) : -Math.sin(a1), ty = ccw ? -Math.cos(a1) : Math.cos(a1);   // 진행 방향
  const nx = Math.cos(a1), ny = Math.sin(a1);
  g.beginPath();
  g.moveTo(px + tx * 4.5, py + ty * 4.5);
  g.lineTo(px + nx * 3.8 - tx * 2, py + ny * 3.8 - ty * 2);
  g.lineTo(px - nx * 3.8 - tx * 2, py - ny * 3.8 - ty * 2);
  g.closePath();
  g.fill();
}

const ratioText = (r) => `×${Number(r.toFixed(2))}`;

/** 화면 변환(dpr만 곱한 상태)에서 부른다. m = viewTransform(...) */
export function drawTileIcons(g, level, snap, m, theme) {
  const { tiles } = level;
  const { pivot, songSec } = snap;
  const [, hi] = range(level, pivot);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = pivot; i <= hi; i++) {
    const t = tiles[i];
    if (!t.twirl && !t.speedChange) continue;
    const ap = tileAppear(t, i, pivot, songSec);
    if (!ap) continue;
    const [sx, sy] = worldToScreen(m, t.x, t.y + ap.rise);
    g.globalAlpha = ap.alpha;
    // 아이콘은 타일 한가운데: 트윌 고리 안에 속도 그림, 배율은 그 아래 (카메라 회전과 무관하게 똑바로)
    if (t.twirl) twirlIcon(g, sx, sy, t.spin > 0, theme.accent);
    if (t.speedChange) {                    // 밝은 타일 위에서도 보이게 어두운 원판을 깐다
      g.fillStyle = theme.bgOuter;
      g.globalAlpha = 0.9 * ap.alpha;
      g.beginPath();
      g.arc(sx, sy, 10.5, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = ap.alpha;
      g.font = '14px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
      g.fillText(t.speedChange.ratio > 1 ? '🐇' : '🐌', sx, sy + 1);
      g.font = '700 11px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      g.fillStyle = theme.bgOuter;
      g.fillText(ratioText(t.speedChange.ratio), sx, sy + 19);
    }
  }
  g.globalAlpha = 1;
}
