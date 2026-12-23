/* 위에서 내려다본 유닛 실루엣. 줄기마다 사다리 레벨별 모양 값이 있고, 사다리를 넘으면(개량형)
 * 마지막 모양에 별 표시를 더한다. 그림은 +x 방향을 보고 그린 뒤 회전한다. */

import { LINES } from '../core/data.js';
import { maxHp } from '../core/units.js';

const TAU = Math.PI * 2;
const DARK = 'rgba(0,0,0,0.45)';
const LIGHT = 'rgba(255,255,255,0.4)';
const EDGE = 'rgba(0,0,0,0.7)';

function rect(ctx, x, y, w, h, fill) {
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
}
function poly(ctx, pts, fill, edge = false) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (edge) { ctx.lineWidth = 0.6; ctx.strokeStyle = EDGE; ctx.stroke(); }
}
function bar(ctx, x1, y1, x2, y2, w, stroke) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke();
}
// 위아래 대칭 모양: 위쪽 절반 점들([x, y]…)을 받아 아래를 뒤집어 붙인다
function mirror(ctx, half, fill, edge = true) {
  const pts = [];
  for (let i = 0; i < half.length; i += 2) pts.push(half[i], half[i + 1]);
  for (let i = half.length - 2; i >= 0; i -= 2) pts.push(half[i], -half[i + 1]);
  poly(ctx, pts, fill, edge);
}

// ---------- 줄기별 모양 값(사다리 순서) ----------

const INF = [   // M1 개런드, M16, K2, K2C1
  { gun: 6.5, gw: 1.2, mag: 0, scope: 0, helm: 2.5 },
  { gun: 5.5, gw: 1.0, mag: 1.6, scope: 0, helm: 2.6 },
  { gun: 6.0, gw: 1.0, mag: 1.8, scope: 0, helm: 2.7 },
  { gun: 6.4, gw: 1.1, mag: 1.8, scope: 1.8, helm: 2.8 },
];
const SF = [1, 2, 3, 4, 5].map((n) => ({ gun: 5 + n * 0.4, dots: n, scope: n >= 3 ? 1.6 : 0 }));
const MECH = [  // 트럭, M113, BMP-2, K21
  { L: 11, W: 5.5, cab: 1, tur: 0, gun: 0, hatch: 0 },
  { L: 11, W: 6.6, cab: 0, tur: 0, gun: 0, hatch: 2 },
  { L: 12, W: 6.6, cab: 0, tur: 2.1, gun: 6, hatch: 1 },
  { L: 13, W: 7.2, cab: 0, tur: 2.5, gun: 7, hatch: 1 },
];
const TANK = [  // M4 셔먼, T-55, M60 패튼, K1, M1A2, K2 흑표
  { L: 12, W: 7, tur: 3.2, flat: 0, gun: 7, brake: 0 },
  { L: 12.5, W: 7.2, tur: 3.5, flat: 0, gun: 8, brake: 0 },
  { L: 13.5, W: 7.6, tur: 3.7, flat: 0.4, gun: 9, brake: 0 },
  { L: 14, W: 8, tur: 3.8, flat: 1, gun: 10, brake: 0 },
  { L: 15, W: 8.4, tur: 4.1, flat: 1, gun: 11, brake: 1 },
  { L: 15.5, W: 8.6, tur: 4.3, flat: 1.3, gun: 11.5, brake: 1 },
];
const ARTY = [  // 박격포, M101 견인포, M109 자주포, K9 썬더, M270 다연장, 천무
  { kind: 'mortar', tube: 4.5 },
  { kind: 'towed', tube: 9 },
  { kind: 'spg', L: 12, W: 7, tur: 5.5, tube: 11 },
  { kind: 'spg', L: 13, W: 7.5, tur: 6.2, tube: 13 },
  { kind: 'mlrs', L: 12, W: 7, box: 6, rows: 2, cols: 3, cab: 0 },
  { kind: 'mlrs', L: 14, W: 6.6, box: 7, rows: 2, cols: 4, cab: 1 },
];
const FIGHTER = [   // P-51, F-86, F-4, F-16, F-15K, F-22
  { len: 10, span: 12, sweep: 0, chord: 3, twin: 0, prop: 1 },
  { len: 11, span: 11, sweep: 3.5, chord: 3, twin: 0, prop: 0 },
  { len: 13, span: 11, sweep: 5, chord: 4.5, twin: 0, prop: 0 },
  { len: 12, span: 10, sweep: 4, chord: 3.5, twin: 0, prop: 0 },
  { len: 14, span: 12, sweep: 4.5, chord: 4.5, twin: 1, prop: 0 },
  { len: 13.5, span: 12.5, sweep: 6, chord: 6, twin: 1, prop: 0 },
];
const BOMBER = [    // B-17, B-29, B-52, B-1B, B-2, B-21
  { len: 16, span: 26, sweep: 1, eng: 4, wing: 0 },
  { len: 18, span: 28, sweep: 2, eng: 4, wing: 0 },
  { len: 20, span: 30, sweep: 7, eng: 4, wing: 0 },
  { len: 19, span: 24, sweep: 9, eng: 2, wing: 0 },
  { len: 12, span: 30, sweep: 0, eng: 0, wing: 1 },
  { len: 11, span: 26, sweep: 0, eng: 0, wing: 2 },
];
const HELI = [      // UH-1, AH-1, Mi-24, AH-64, AH-64E
  { len: 10, w: 3.6, blades: 2, stub: 0, dome: 0 },
  { len: 11, w: 2.6, blades: 2, stub: 3, dome: 0 },
  { len: 12, w: 3.6, blades: 5, stub: 4, dome: 0 },
  { len: 12, w: 3.2, blades: 4, stub: 3.5, dome: 0 },
  { len: 12.5, w: 3.2, blades: 4, stub: 3.5, dome: 1 },
];

// ---------- 줄기별 그리기 ----------

function soldier(ctx, c, p, beret) {
  circle(ctx, -0.5, 0, 3.2, c);
  bar(ctx, 0.5, 1.6, 0.5 + p.gun, 1.6, p.gw || 1, '#2b2b2b');
  if (p.mag) rect(ctx, 2, 1.6, 1, p.mag, '#2b2b2b');
  if (p.scope) rect(ctx, 2.5, 0.6, p.scope, 0.9, '#111');
  circle(ctx, -0.5, 0, p.helm || 2.4, beret ? '#3b2a4a' : DARK);
  for (let i = 0; i < (p.dots || 0); i++) circle(ctx, -3.2, -2 + i, 0.5, '#e8d27a');
}

function tracks(ctx, L, W) {
  rect(ctx, -L / 2, -W / 2, L, W * 0.22, '#262626');
  rect(ctx, -L / 2, W / 2 - W * 0.22, L, W * 0.22, '#262626');
}

function mech(ctx, c, p) {
  if (p.cab) {
    rect(ctx, -p.L / 2, -p.W / 2, p.L * 0.65, p.W, c);
    rect(ctx, -p.L / 2 + 0.6, -p.W / 2 + 0.6, p.L * 0.65 - 1.2, p.W - 1.2, DARK);
    rect(ctx, p.L * 0.18, -p.W / 2 + 0.3, p.L * 0.3, p.W - 0.6, c);
    return;
  }
  tracks(ctx, p.L, p.W);
  mirror(ctx, [-p.L / 2, p.W * 0.32, p.L / 2 - 2, p.W * 0.32, p.L / 2, p.W * 0.15], c);
  for (let i = 0; i < p.hatch; i++) circle(ctx, -p.L / 4 + i * 2.5, 0, 0.9, DARK);
  if (p.tur) { circle(ctx, 0, 0, p.tur, c); bar(ctx, p.tur * 0.6, 0, p.tur + p.gun, 0, 0.9, '#1d1d1d'); }
}

function tank(ctx, c, p) {
  tracks(ctx, p.L, p.W);
  mirror(ctx, [-p.L / 2, p.W * 0.3, p.L / 2 - 1.5, p.W * 0.3, p.L / 2, p.W * 0.18], c);
  const t = p.tur, f = p.flat;
  if (f) mirror(ctx, [-t * 1.2, t * 0.85, t * (0.5 + f * 0.2), t * (0.95 - f * 0.1), t * (0.9 + f * 0.15), t * 0.45], c);
  else circle(ctx, -0.5, 0, t, c);
  circle(ctx, -t * 0.3, -t * 0.35, t * 0.28, DARK);   // 해치
  bar(ctx, t * 0.6, 0, t * 0.6 + p.gun, 0, 1.3, '#1d1d1d');
  if (p.brake) rect(ctx, t * 0.6 + p.gun - 1, -1, 1.4, 2, '#1d1d1d');
}

function arty(ctx, c, p) {
  if (p.kind === 'mortar') {
    circle(ctx, 0, 0, 2.6, c);
    bar(ctx, -2, -2, 0, 0, 0.6, '#1d1d1d');
    bar(ctx, -2, 2, 0, 0, 0.6, '#1d1d1d');
    bar(ctx, 0, 0, p.tube, 0, 1.4, '#1d1d1d');
  } else if (p.kind === 'towed') {
    bar(ctx, 0, 0, -6, -3, 0.8, '#1d1d1d');
    bar(ctx, 0, 0, -6, 3, 0.8, '#1d1d1d');
    rect(ctx, -0.8, -3.6, 1.6, 1.4, '#262626');
    rect(ctx, -0.8, 2.2, 1.6, 1.4, '#262626');
    rect(ctx, 0.6, -2.4, 1.2, 4.8, c);
    bar(ctx, 0, 0, p.tube, 0, 1.1, '#1d1d1d');
  } else if (p.kind === 'spg') {
    tracks(ctx, p.L, p.W);
    mirror(ctx, [-p.L / 2, p.W * 0.3, p.L / 2, p.W * 0.3], c);
    rect(ctx, -p.L / 2 + 0.8, -p.tur / 2, p.tur, p.tur, c);
    rect(ctx, -p.L / 2 + 1.6, -p.tur / 2 + 0.8, p.tur - 1.6, 1.2, DARK);
    bar(ctx, -p.L / 2 + p.tur, 0, -p.L / 2 + p.tur + p.tube, 0, 1.2, '#1d1d1d');
  } else {
    if (p.cab) { rect(ctx, -p.L / 2, -p.W / 2, p.L, p.W, '#262626'); rect(ctx, p.L / 2 - 3, -p.W / 2 + 0.4, 3, p.W - 0.8, c); }
    else { tracks(ctx, p.L, p.W); mirror(ctx, [-p.L / 2, p.W * 0.3, p.L / 2, p.W * 0.3], c); }
    rect(ctx, -p.L / 2 + 0.5, -p.box / 2, p.box, p.box, c);
    for (let r = 0; r < p.rows; r++) for (let k = 0; k < p.cols; k++) {
      circle(ctx, -p.L / 2 + 1.5 + k * (p.box - 2) / Math.max(1, p.cols - 1), -p.box / 4 + r * p.box / 2, 0.7, DARK);
    }
  }
}

function fighter(ctx, c, p) {
  const s = p.span / 2, x0 = -p.len * 0.05;
  mirror(ctx, [x0 + p.chord * 0.6, 0.8, x0 - p.sweep, s, x0 - p.sweep - p.chord * 0.6, s, x0 - p.chord * 0.6, 0.8], c);
  const tx = -p.len / 2;
  if (p.twin) mirror(ctx, [tx + 2.5, 1.2, tx, s * 0.45, tx - 0.8, s * 0.45, tx, 1.2], c);
  else mirror(ctx, [tx + 2, 0.5, tx, s * 0.4, tx - 0.8, s * 0.4, tx, 0.5], c);
  mirror(ctx, [p.len / 2, 0, p.len / 2 - 2.5, 1, -p.len / 2, 1], c);
  ctx.beginPath(); ctx.ellipse(p.len / 2 - 3.2, 0, 1.4, 0.6, 0, 0, TAU); ctx.fillStyle = LIGHT; ctx.fill();
  if (p.prop) bar(ctx, p.len / 2 + 0.3, -2.4, p.len / 2 + 0.3, 2.4, 0.6, '#1d1d1d');
}

function bomber(ctx, c, p) {
  const s = p.span / 2;
  if (p.wing) {
    // 날개 하나뿐인 비행기: 뒷전이 톱니 모양(B-2) 또는 W 모양(B-21)
    const L = p.len;
    const half = p.wing === 1
      ? [L / 2, 0, -L * 0.3, s, -L * 0.5, s, -L * 0.25, s * 0.66, -L * 0.5, s * 0.33, -L * 0.3, 0.01]
      : [L / 2, 0, -L * 0.3, s, -L * 0.5, s, -L * 0.2, s * 0.5, -L * 0.45, 0.01];
    mirror(ctx, half, c);
    ctx.beginPath(); ctx.ellipse(L / 2 - 2, 0, 1.6, 0.7, 0, 0, TAU); ctx.fillStyle = LIGHT; ctx.fill();
    return;
  }
  const x0 = p.len * 0.05;
  mirror(ctx, [x0 + 2, 1, x0 - p.sweep, s, x0 - p.sweep - 2.5, s, x0 - 2.5, 1], c);
  mirror(ctx, [-p.len / 2 + 3, 0.8, -p.len / 2 + 0.5, s * 0.35, -p.len / 2 - 0.5, s * 0.35, -p.len / 2, 0.8], c);
  mirror(ctx, [p.len / 2, 0, p.len / 2 - 3, 1.5, -p.len / 2, 1.2], c);
  for (let i = 1; i <= p.eng / 2; i++) {
    const k = i / (p.eng / 2 + 1);
    for (const sg of [-1, 1]) circle(ctx, x0 - p.sweep * k + 0.5, sg * s * k, 1.1, DARK);
  }
}

function heli(ctx, c, p, t, seed) {
  bar(ctx, 0, 0, -p.len, 0, 1.2, c);   // 꼬리
  bar(ctx, -p.len + 0.5, -2, -p.len + 0.5, 2, 0.8, '#1d1d1d');
  if (p.stub) { rect(ctx, -1.2, -p.stub - p.w / 2, 2.4, p.stub * 2 + p.w, c); }
  ctx.beginPath(); ctx.ellipse(0.5, 0, p.len * 0.32, p.w / 2, 0, 0, TAU); ctx.fillStyle = c; ctx.fill();
  ctx.lineWidth = 0.6; ctx.strokeStyle = EDGE; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(2.4, 0, 1.3, p.w / 3, 0, 0, TAU); ctx.fillStyle = LIGHT; ctx.fill();
  const r = p.len * 0.55, a0 = t * 22 + seed;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < p.blades; i++) {
    const a = a0 + (i * TAU) / p.blades;
    bar(ctx, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0.7, '#111');
  }
  ctx.globalAlpha = 1;
  if (p.dome) circle(ctx, 0, 0, 1.3, '#555');
}

const DRAW = {
  inf: (ctx, c, i) => soldier(ctx, c, INF[i], false),
  sf: (ctx, c, i) => soldier(ctx, c, SF[i], true),
  mech: (ctx, c, i) => mech(ctx, c, MECH[i]),
  tank: (ctx, c, i) => tank(ctx, c, TANK[i]),
  arty: (ctx, c, i) => arty(ctx, c, ARTY[i]),
  fighter: (ctx, c, i) => fighter(ctx, c, FIGHTER[i]),
  bomber: (ctx, c, i) => bomber(ctx, c, BOMBER[i]),
  heli: (ctx, c, i, t, seed) => heli(ctx, c, HELI[i], t, seed),
};

export const UNIT_SCALE = 2;
const LINE_SCALE = { bomber: 0.75 };   // 폭격기는 실제로도 크지만 화면을 덮지 않게
const facing = new Map();   // 유닛 id → 마지막으로 본 방향(멈춰 있어도 방향을 유지)

export function facingOf(u) {
  const dx = u.x - u.px, dy = u.y - u.py;
  if (Math.hypot(dx, dy) > 1e-3) facing.set(u.id, Math.atan2(dy, dx));
  if (facing.has(u.id)) return facing.get(u.id);
  return u.side === 'player' ? 0 : Math.PI;
}

export const forgetFacing = (aliveIds) => { for (const id of facing.keys()) if (!aliveIds.has(id)) facing.delete(id); };

function star(ctx, x, y, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  poly(ctx, pts, '#ffd447', true);
}

export function drawUnit(ctx, u, x, y, color, t) {
  const L = LINES[u.line];
  const n = L.ladder.length;
  const idx = Math.min(u.level, n) - 1;
  ctx.save();
  ctx.translate(x, y);
  const k = UNIT_SCALE * (LINE_SCALE[u.line] || 1);
  ctx.scale(k, k);
  ctx.save();
  ctx.rotate(facingOf(u));
  DRAW[u.line](ctx, color, idx, t, (u.id * 1.7) % TAU);
  ctx.restore();
  const R = L.air ? (u.line === 'bomber' ? 14 : 8) : (u.line === 'tank' || u.line === 'arty' || u.line === 'mech' ? 8 : 5);
  if (u.level > n) star(ctx, -R, -R, 2.2);
  if (u.level >= 2) {
    circle(ctx, R, -R, 2.2, '#101418');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 3px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(u.level), R, -R + 0.2);
  }
  const m = maxHp(u);
  if (u.hp < m) {
    rect(ctx, -5, -R - 3.5, 10, 1.4, 'rgba(0,0,0,0.6)');
    rect(ctx, -5, -R - 3.5, 10 * Math.max(0, u.hp / m), 1.4, u.hp / m > 0.4 ? '#6fdc6f' : '#ff6a5c');
  }
  ctx.restore();
}
