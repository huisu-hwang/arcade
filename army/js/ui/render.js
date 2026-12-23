/* 맵 전체 그리기: 땅, 길, 본진, 거점, 유닛(보간), 효과, 선택. 상태는 읽기만 한다. */

import { MAP, POINT, LINES } from '../core/data.js';
import { drawUnit, forgetFacing } from './silhouettes.js';

export const COLORS = { player: '#5b9cf0', enemy: '#e5534b', neutral: '#9aa094' };
const RGB = { player: '91,156,240', enemy: '229,83,75', null: '154,160,148' };
const ICON = { factory: '🏭', barracks: '🪖', depot: '🛡️', airfield: '🛫', lab: '🔬' };

let ground = null;   // 땅 무늬는 한 번만 만든다
function groundCanvas() {
  if (ground || typeof document === 'undefined') return ground;
  ground = document.createElement('canvas');
  ground.width = MAP.W; ground.height = MAP.H;
  const g = ground.getContext('2d');
  const grad = g.createLinearGradient(0, 0, MAP.W, MAP.H);
  grad.addColorStop(0, '#34422b'); grad.addColorStop(1, '#2b3724');
  g.fillStyle = grad; g.fillRect(0, 0, MAP.W, MAP.H);
  let seed = 12345;
  const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 220; i++) {
    g.globalAlpha = 0.06 + r() * 0.08;
    g.fillStyle = r() < 0.5 ? '#4a5a36' : '#232d1d';
    g.beginPath(); g.ellipse(r() * MAP.W, r() * MAP.H, 20 + r() * 70, 10 + r() * 40, r() * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 0.22; g.strokeStyle = '#8c7a55'; g.lineWidth = 18; g.lineCap = 'round';
  const roads = [];
  for (const side of ['player', 'enemy']) for (const p of MAP.points) roads.push([MAP.bases[side], p]);
  for (const [a, b] of roads) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  g.globalAlpha = 1;
  return ground;
}

function drawBase(ctx, state, side) {
  const b = MAP.bases[side];
  const left = side === 'player';
  ctx.fillStyle = 'rgba(15,20,15,0.75)';
  ctx.strokeStyle = `rgba(${RGB[side]},0.9)`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(b.x - 80, b.y - 130, 160, 260, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS[side];
  ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(left ? '내 본진' : '붉은 연방', b.x, b.y - 150);
  const bs = state.sides[side].buildings;
  ctx.font = '15px sans-serif';
  bs.forEach((bd, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    if (row > 5) return;
    ctx.fillText(ICON[bd.kind], b.x - 54 + col * 36, b.y - 105 + row * 32);
  });
}

function drawPoint(ctx, p) {
  const q = POINT[p.id];
  const R = MAP.ZONE_R;
  ctx.fillStyle = `rgba(${RGB[p.owner]},0.12)`;
  ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, Math.PI * 2); ctx.fill();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = `rgba(${RGB[p.owner]},0.55)`; ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  if (p.gauge !== 0) {
    const side = p.gauge > 0 ? 'player' : 'enemy';
    ctx.strokeStyle = COLORS[side]; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(q.x, q.y, R + 7, -Math.PI / 2, -Math.PI / 2 + (Math.abs(p.gauge) / 100) * Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(q.x, q.y + 6); ctx.lineTo(q.x, q.y - 26); ctx.stroke();
  ctx.fillStyle = p.owner ? COLORS[p.owner] : COLORS.neutral;
  ctx.beginPath(); ctx.moveTo(q.x, q.y - 26); ctx.lineTo(q.x + 18, q.y - 20); ctx.lineTo(q.x, q.y - 14); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(`${q.name} ×${q.mult}`, q.x + 1, q.y + R + 25);
  ctx.fillStyle = '#f2f4ea'; ctx.fillText(`${q.name} ×${q.mult}`, q.x, q.y + R + 24);
}

export function render(ctx, view, state, alpha, ui) {
  const dpr = ui.dpr || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0e120e';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.ox, dpr * view.oy);

  const g = groundCanvas();
  if (g) ctx.drawImage(g, 0, 0);
  drawBase(ctx, state, 'player');
  drawBase(ctx, state, 'enemy');
  for (const p of state.points) drawPoint(ctx, p);

  const sel = ui.selected || new Set();
  const pos = (u) => ({ x: u.px + (u.x - u.px) * alpha, y: u.py + (u.y - u.py) * alpha });
  const ground = [], air = [];
  for (const u of state.units) (LINES[u.line].air ? air : ground).push(u);

  for (const u of state.units) {
    if (!sel.has(u.id)) continue;
    const p = pos(u);
    ctx.strokeStyle = '#a6f07a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, LINES[u.line].air ? 16 : 11, 0, Math.PI * 2); ctx.stroke();
  }
  for (const u of ground) { const p = pos(u); drawUnit(ctx, u, p.x, p.y, COLORS[u.side], ui.t || 0); }
  if (ui.effects) ui.effects.draw(ctx);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const u of air) { const p = pos(u); ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 12, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const u of air) { const p = pos(u); drawUnit(ctx, u, p.x, p.y, COLORS[u.side], ui.t || 0); }

  if (ui.drag) {
    const d = ui.drag;
    ctx.strokeStyle = '#a6f07a'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.strokeRect(Math.min(d.x1, d.x2), Math.min(d.y1, d.y2), Math.abs(d.x2 - d.x1), Math.abs(d.y2 - d.y1));
    ctx.setLineDash([]);
  }
  if (ui.frame % 300 === 0) forgetFacing(new Set(state.units.map((u) => u.id)));
}
