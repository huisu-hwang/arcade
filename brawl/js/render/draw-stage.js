/* 무대 그리기: 하늘, 먼 건물 실루엣(패럴랙스), 발판. */
import { boxCorners } from '../physics/shapes.js';
import { createRng } from '../rng.js';

const DEPTH = 0.5;      // 먼 층은 절반 크기로 보인다
const PARALLAX = 0.3;   // 카메라 움직임의 30%만 따라간다
const skylines = new Map();

function skyline(theme) {
  if (skylines.has(theme)) return skylines.get(theme);
  const rng = createRng(theme.length * 7919 + 13);
  const blocks = [];
  for (let x = -60; x < 60;) {
    const w = rng.range(2, 5);
    const h = rng.range(2.5, 9);
    const lit = [];
    if (rng.next() < 0.7) {
      for (let wy = 0.8; wy < h - 0.6; wy += 0.9) {
        for (let wx = 0.5; wx < w - 0.5; wx += 0.8) if (rng.next() < 0.35) lit.push([wx, wy]);
      }
    }
    blocks.push({ x, w, h, lit });
    x += w + rng.range(0.2, 1.2);
  }
  skylines.set(theme, blocks);
  return blocks;
}

/** 하늘 그라데이션과 먼 건물. 건물 밑동은 무대 윗면 높이쯤이라 앞의 발판이 가린다. */
export function drawBackground(ctx, vw, vh, cam, theme, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  const k = (vw / cam.w) * DEPTH;
  const sx = (wx) => vw / 2 + (wx - cam.x * PARALLAX) * k;
  const baseY = vh / 2 + (cam.y * PARALLAX) * k;
  for (const b of skyline(theme)) {
    const x0 = sx(b.x), w = b.w * k;
    if (x0 > vw || x0 + w < 0) continue;
    const top = baseY - b.h * k;
    ctx.fillStyle = pal.skyline;
    ctx.fillRect(x0, top, w, vh - top);
    ctx.fillStyle = pal.window;
    const s = 0.28 * k;
    for (const [wx, wy] of b.lit) ctx.fillRect(x0 + wx * k, baseY - wy * k - s, s, s);
  }
}

/** 정적·동적 상자 발판. 한쪽 통과 발판은 밝은 판자, 아랫면은 점선. */
export function drawPlatforms(ctx, bodies, view, pal) {
  for (const b of bodies) {
    if (b.shape.type !== 'box') continue;
    const x = view.lerp(b, 'x'), y = view.lerp(b, 'y'), a = view.lerp(b, 'angle');
    const pts = boxCorners(b.shape, x, y, a).map((p) => view.toScreen(p.x, p.y));
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = b.oneWay ? pal.plank : pal.platform;
    ctx.fill();
    // 윗면 하이라이트 (꼭짓점 3→2가 윗변)
    ctx.strokeStyle = pal.platformTop;
    ctx.lineWidth = Math.max(2, view.ppm * 0.06);
    ctx.beginPath();
    ctx.moveTo(pts[3].x, pts[3].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.stroke();
    if (b.oneWay) {
      ctx.setLineDash([view.ppm * 0.18, view.ppm * 0.12]);
      ctx.strokeStyle = pal.outline;
      ctx.lineWidth = Math.max(1, view.ppm * 0.03);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
