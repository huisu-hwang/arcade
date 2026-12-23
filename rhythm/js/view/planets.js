/* 두 행성 (월드 좌표). 축 행성은 축 타일 위, 도는 행성은 박 위치로 정해진 각도에 있다. */

import { orbitAngle } from '../chart/geometry.js';
import { pivotPlanet } from '../game/play.js';

const RAD = Math.PI / 180;
const R = 0.18;
const TRAIL = 12;
const COLORS = {
  fire: { body: '#ff5a36', core: '#ffd2a8', glow: '255,90,54' },
  ice: { body: '#3fb8ff', core: '#d4f2ff', glow: '63,184,255' },
};

/** 행성 하나 (월드 좌표, 반지름 0.18) — 홀에서도 쓴다 */
export function planet(g, x, y, kind, alpha = 1) {
  const c = COLORS[kind];
  g.globalAlpha = alpha;
  const glow = g.createRadialGradient(x, y, 0, x, y, 0.45);
  glow.addColorStop(0, `rgba(${c.glow},0.35)`);
  glow.addColorStop(1, `rgba(${c.glow},0)`);
  g.fillStyle = glow;
  g.beginPath();
  g.arc(x, y, 0.45, 0, Math.PI * 2);
  g.fill();
  const body = g.createRadialGradient(x - R * 0.3, y + R * 0.3, 0, x, y, R);
  body.addColorStop(0, c.core);
  body.addColorStop(1, c.body);
  g.fillStyle = body;
  g.beginPath();
  g.arc(x, y, R, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

/** view = { trail: [[x,y]...], trailPivot } — 축이 바뀌면 꼬리를 새로 시작한다 */
export function drawPlanets(g, level, snap, view) {
  const t = level.tiles[snap.pivot];
  const pivotKind = pivotPlanet(snap.pivot);
  const orbitKind = pivotKind === 'fire' ? 'ice' : 'fire';
  const a = orbitAngle(t.heading, t.spin, t.half, t.beat, snap.beat) * RAD;

  let r = 1, alpha = 1;
  if (snap.phase === 'failed' && snap.failSec !== null) {   // 궤도를 벗어나 튕겨 나간다
    const k = Math.max(0, snap.songSec - snap.failSec);
    r = 1 + 3 * k;
    alpha = Math.max(0, 1 - k / 0.6);
  }
  const ox = t.x + r * Math.cos(a), oy = t.y + r * Math.sin(a);

  if (view.trailPivot !== snap.pivot) { view.trail = []; view.trailPivot = snap.pivot; }
  view.trail.push([ox, oy]);
  if (view.trail.length > TRAIL) view.trail.shift();

  // 궤도 안내선
  g.globalAlpha = 0.08;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 0.02;
  g.beginPath();
  g.arc(t.x, t.y, 1, 0, Math.PI * 2);
  g.stroke();

  // 꼬리
  const c = COLORS[orbitKind];
  view.trail.forEach(([x, y], k) => {
    const f = (k + 1) / view.trail.length;
    g.globalAlpha = 0.35 * f * alpha;
    g.fillStyle = c.body;
    g.beginPath();
    g.arc(x, y, R * f, 0, Math.PI * 2);
    g.fill();
  });

  planet(g, t.x, t.y, pivotKind);
  planet(g, ox, oy, orbitKind, alpha);
}
