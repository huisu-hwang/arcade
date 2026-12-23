/* 캐릭터 소품: 번쩍 고글·가슴 번개, 뭉치 머리띠, 날쌘 스카프(그리기 전용 줄 물리), 고무 줄무늬. */
import { segmentOf } from '../physics/shapes.js';

const ACCENT = { goggles: '#8fd3ff', headband: '#e2412f', scarf: '#ff8a3d', stripes: '#c8487f' };

/** 머리 기준 국소 좌표 (lx: 바라보는 쪽 +, ly: 머리 위 +) → 화면. */
function headPt(f, view, lx, ly) {
  const h = f.parts.head;
  const x = view.lerp(h, 'x'), y = view.lerp(h, 'y'), a = view.lerp(h, 'angle');
  const c = Math.cos(a), s = Math.sin(a);
  const r = h.shape.r;
  const wx = f.facing * lx * r, wy = ly * r;
  return view.toScreen(x + c * wx - s * wy, y + s * wx + c * wy);
}

/** 몸 뒤에 그리는 것: 머리띠 꼬리, 스카프. */
export function drawAccessoryBack(ctx, f, view, pal) {
  const kind = f.char.accessory;
  if (kind === 'headband') {
    const r = f.parts.head.shape.r * view.ppm;
    const wave = Math.sin(view.time * 14 + f.id) * 0.25;
    const knot = headPt(f, view, -0.95, 0.35);
    ctx.lineCap = 'round';
    for (const [len, off] of [[1.3, 0.2], [1.0, -0.25]]) {
      const tip = headPt(f, view, -0.95 - len, 0.35 + off + wave - Math.min(0.6, Math.abs(f.parts.chest.vx) * 0.04));
      ctx.strokeStyle = pal.outline; ctx.lineWidth = r * 0.38 + 4;
      ctx.beginPath(); ctx.moveTo(knot.x, knot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.strokeStyle = ACCENT.headband; ctx.lineWidth = r * 0.38;
      ctx.beginPath(); ctx.moveTo(knot.x, knot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    }
  } else if (kind === 'scarf') {
    const pts = updateScarf(f, view.dt);
    const scr = pts.map((p) => view.toScreen(p.x, p.y));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [col, w] of [[pal.outline, 0.2 * view.ppm + 4], [ACCENT.scarf, 0.2 * view.ppm]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      scr.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }
}

/** 팔다리 층을 칠한 뒤: 고무 줄무늬. */
export function drawLimbStripes(ctx, f, view, names) {
  if (f.char.accessory !== 'stripes') return;
  ctx.strokeStyle = ACCENT.stripes;
  ctx.lineCap = 'butt';
  for (const n of names) {
    if (!/arm|thigh|shin/.test(n)) continue;
    const b = f.parts[n];
    const g = segmentOf(b.shape, view.lerp(b, 'x'), view.lerp(b, 'y'), view.lerp(b, 'angle'));
    const r = g.r * view.ppm;
    ctx.lineWidth = Math.max(2, r * 0.55);
    for (const t of [0.3, 0.7]) {
      const x = g.ax + (g.bx - g.ax) * t, y = g.ay + (g.by - g.ay) * t;
      const p = view.toScreen(x, y);
      const ux = g.bx - g.ax, uy = g.by - g.ay, l = Math.hypot(ux, uy) || 1;
      const nx = (-uy / l) * r * 0.95, ny = (ux / l) * r * 0.95;      // 화면에서 y가 뒤집혀도 길이는 같다
      ctx.beginPath(); ctx.moveTo(p.x - nx, p.y + ny); ctx.lineTo(p.x + nx, p.y - ny); ctx.stroke();
    }
  }
}

/** 얼굴 위에 그리는 것: 고글, 머리띠 띠, 가슴 번개. 고글이면 눈 대신 렌즈를 그리므로 참을 돌려준다. */
export function drawAccessoryFront(ctx, f, view, pal) {
  const kind = f.char.accessory;
  const r = f.parts.head.shape.r * view.ppm;
  if (kind === 'goggles') {
    // 가슴 번개
    const ch = f.parts.chest;
    const cx = view.lerp(ch, 'x'), cy = view.lerp(ch, 'y'), a = view.lerp(ch, 'angle');
    const c = Math.cos(a), s = Math.sin(a), k = ch.shape.r;
    const bolt = [[0.1, 0.9], [-0.35, 0.05], [0.15, 0.05], [-0.2, -0.85]].map(([lx, ly]) => {
      const wx = f.facing * lx * k, wy = ly * k;
      return view.toScreen(cx + c * wx - s * wy, cy + s * wx + c * wy);
    });
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(3, k * view.ppm * 0.28);
    ctx.beginPath(); bolt.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    // 고글 끈과 렌즈
    const b1 = headPt(f, view, -1, 0.15), b2 = headPt(f, view, 1, 0.15);
    ctx.strokeStyle = pal.outline; ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    for (const lx of [0.2, 0.62]) {
      const p = headPt(f, view, lx, 0.15);
      ctx.fillStyle = pal.outline;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.27, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ACCENT.goggles;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.19, 0, Math.PI * 2); ctx.fill();
      if (f.state === 'stun') {
        ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.5, r * 0.08);
        const e = r * 0.12;
        ctx.beginPath(); ctx.moveTo(p.x - e, p.y - e); ctx.lineTo(p.x + e, p.y + e); ctx.moveTo(p.x + e, p.y - e); ctx.lineTo(p.x - e, p.y + e); ctx.stroke();
      }
    }
    return true;
  }
  if (kind === 'headband') {
    const b1 = headPt(f, view, -0.98, 0.42), b2 = headPt(f, view, 0.98, 0.42);
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.outline; ctx.lineWidth = r * 0.36 + 4;
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    ctx.strokeStyle = ACCENT.headband; ctx.lineWidth = r * 0.36;
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
  }
  return false;
}

/** 날쌘 스카프: 목에 매단 6마디 줄. 그리기 전용 Verlet (경기 결과에 영향 없음). */
function updateScarf(f, dt) {
  const ch = f.parts.chest;
  const c = Math.cos(ch.angle), s = Math.sin(ch.angle);
  const top = { x: ch.x - s * ch.shape.halfLen, y: ch.y + c * ch.shape.halfLen };
  const SEG = 0.13, N = 6;
  if (!f._scarf || Math.hypot(f._scarf[0].x - top.x, f._scarf[0].y - top.y) > 3) {
    f._scarf = Array.from({ length: N }, (_, i) => ({ x: top.x - f.facing * SEG * i, y: top.y, px: top.x - f.facing * SEG * i, py: top.y }));
  }
  const pts = f._scarf;
  const h = Math.min(dt || 1 / 60, 1 / 30);
  pts[0].x = pts[0].px = top.x; pts[0].y = pts[0].py = top.y;
  for (let i = 1; i < N; i++) {
    const p = pts[i];
    const vx = (p.x - p.px) * 0.96, vy = (p.y - p.py) * 0.96;
    p.px = p.x; p.py = p.y;
    p.x += vx - f.facing * 0.4 * h * h * 60;           // 살짝 뒤로 나부낀다
    p.y += vy - 9 * h * h;
  }
  for (let it = 0; it < 4; it++) {
    for (let i = 1; i < N; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      const k = (d - SEG) / d;
      if (i === 1) { b.x -= dx * k; b.y -= dy * k; }
      else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
    }
  }
  return pts;
}
