/* 파이터 그리기: 둥근 캡슐을 굵게 채운 벡터 실루엣.
 * 층마다 외곽선을 먼저 다 그리고 채움을 그 위에 그려서, 같은 층 안의 이음매엔 선이 안 생긴다.
 * 층: 뒤 팔다리(어둡게) → 몸통·머리 → 앞 팔다리. */
import { segmentOf } from '../physics/shapes.js';
import { drawAccessoryBack, drawAccessoryFront, drawLimbStripes } from './draw-accessory.js';

const LAYERS = [
  ['uarmB', 'larmB', 'thighB', 'shinB'],
  ['pelvis', 'chest', 'head'],
  ['thighF', 'shinF', 'uarmF', 'larmF'],
];
const OUTLINE_PX = 2.5;

/** 색을 어둡게 (0~1, 1이면 그대로). */
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

function partPath(ctx, b, view) {
  const x = view.lerp(b, 'x'), y = view.lerp(b, 'y'), a = view.lerp(b, 'angle');
  if (b.shape.type === 'circle') {
    const p = view.toScreen(x, y);
    return { circle: true, x: p.x, y: p.y, r: b.shape.r * view.ppm };
  }
  const g = segmentOf(b.shape, x, y, a);
  const p = view.toScreen(g.ax, g.ay), q = view.toScreen(g.bx, g.by);
  return { circle: false, ax: p.x, ay: p.y, bx: q.x, by: q.y, r: g.r * view.ppm };
}

function strokePart(ctx, s, extra) {
  if (s.circle) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r + extra, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 2 * s.r + 2 * extra;
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
    ctx.stroke();
  }
}

export function drawFighter(ctx, f, view, pal, time) {
  ctx.save();
  if (f.invulnT > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  drawAccessoryBack(ctx, f, view, pal);
  ctx.lineCap = 'round';
  LAYERS.forEach((names, li) => {
    const shapes = names.map((n) => partPath(ctx, f.parts[n], view));
    ctx.lineCap = 'round';
    ctx.strokeStyle = ctx.fillStyle = pal.outline;
    for (const s of shapes) strokePart(ctx, s, OUTLINE_PX);
    const col = li === 0 ? shade(f.color, 0.72) : f.color;
    ctx.strokeStyle = ctx.fillStyle = col;
    for (const s of shapes) strokePart(ctx, s, 0);
    drawLimbStripes(ctx, f, view, names);
  });
  const lenses = drawAccessoryFront(ctx, f, view, pal);
  if (!lenses) drawFace(ctx, f, view, pal);
  ctx.restore();
}

/** 눈 두 개. 경직이면 X눈, 기술 중이면 실눈. */
function drawFace(ctx, f, view, pal) {
  const head = f.parts.head;
  const x = view.lerp(head, 'x'), y = view.lerp(head, 'y'), a = view.lerp(head, 'angle');
  const r = head.shape.r;
  const c = Math.cos(a), s = Math.sin(a);
  const eye = (lx, ly) => view.toScreen(x + c * lx - s * ly, y + s * lx + c * ly);
  const e1 = eye(f.facing * 0.2 * r, 0.12 * r), e2 = eye(f.facing * 0.62 * r, 0.12 * r);
  const er = Math.max(1.5, 0.13 * r * view.ppm);
  ctx.strokeStyle = ctx.fillStyle = pal.outline;
  ctx.lineWidth = Math.max(1.5, er * 0.6);
  for (const e of [e1, e2]) {
    if (f.state === 'stun') {
      ctx.beginPath();
      ctx.moveTo(e.x - er, e.y - er); ctx.lineTo(e.x + er, e.y + er);
      ctx.moveTo(e.x + er, e.y - er); ctx.lineTo(e.x - er, e.y + er);
      ctx.stroke();
    } else if (f.state === 'move') {
      ctx.beginPath();
      ctx.moveTo(e.x - er, e.y); ctx.lineTo(e.x + er, e.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, er * 0.7, er, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
