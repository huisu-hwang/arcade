/* 때린 느낌을 만드는 것들 — 튀는 가루, 뜨는 숫자, 화면 흔들림, 아주 짧은 정지. */

import { rand, TAU, compact } from './core.js';

const MAX_PARTS = 420;

export function burst(g, x, y, col, n = 8, spd = 130, life = 0.45) {
  if (g.parts.length > MAX_PARTS) return;
  for (let i = 0; i < n; i++) {
    const a = rand(TAU), s = rand(spd * 0.35, spd);
    g.parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      r: rand(1.6, 3.8), life, max: life, col, dead: false,
    });
  }
}

export function ring(g, x, y, col, r0, r1, life = 0.3) {
  g.rings.push({ x, y, col, r0, r1, t: 0, life, dead: false });
}

export function num(g, x, y, v, crit = false) {
  if (g.nums.length > 90) g.nums.shift();
  g.nums.push({ x: x + rand(-7, 7), y, v: Math.round(v), t: 0, life: 0.62, crit, dead: false });
}

export function shake(g, amount) {
  g.shakeAmt = Math.min(22, g.shakeAmt + amount);
}

/** 큰 게 맞았을 때 한 프레임 남짓 얼려서 무게를 준다. */
export function hitStop(g, s) {
  g.hitStop = Math.max(g.hitStop, s);
}

export function updateFx(g, dt) {
  for (const p of g.parts) {
    p.life -= dt;
    if (p.life <= 0) { p.dead = true; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.90; p.vy *= 0.90;
  }
  compact(g.parts);

  for (const r of g.rings) {
    r.t += dt;
    if (r.t >= r.life) r.dead = true;
  }
  compact(g.rings);

  for (const n of g.nums) {
    n.t += dt;
    if (n.t >= n.life) n.dead = true;
    n.y -= 42 * dt;
  }
  compact(g.nums);

  g.shakeAmt *= Math.pow(0.0015, dt);
  if (g.shakeAmt < 0.05) g.shakeAmt = 0;
}
