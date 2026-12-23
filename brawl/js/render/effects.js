/* 이펙트: 타격 불꽃, 피해 숫자, 착지 먼지, 화면 흔들림. 경기 이벤트를 받아 만든다. */
import { TUNING } from '../tuning.js';
import { createRng } from '../rng.js';

export function createEffects({ shake = true } = {}) {
  const rng = createRng(4242);
  const parts = [];
  const fx = { parts, shakeAmp: 0, shakeOn: shake, time: 0 };

  fx.onEvents = (events) => {
    for (const e of events) {
      if (e.type === 'hit') {
        const n = 6 + Math.round(e.dmg * 0.6);
        for (let i = 0; i < n; i++) {
          const a = rng.range(0, Math.PI * 2), sp = rng.range(4, 9) + e.dmg * 0.4;
          parts.push({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.18, max: 0.18, size: 0.12 + e.dmg * 0.012 });
        }
        parts.push({ kind: 'ring', x: e.x, y: e.y, life: 0.15, max: 0.15, size: 0.25 + e.dmg * 0.03 });
        parts.push({ kind: 'num', x: e.x, y: e.y + 0.3, vx: 0, vy: 2.5, life: 0.7, max: 0.7, text: String(Math.round(e.dmg)) });
        if (e.kbv > TUNING.hit.shakeMin) fx.shakeAmp = Math.max(fx.shakeAmp, TUNING.hit.shakePerKb * e.kbv);
      } else if (e.type === 'ko') {
        // 나간 자리에서 무대 가운데 쪽으로 빛줄기 + 큰 고리 + 큰 흔들림
        const dx = 0 - e.x, dy = 2 - e.y, l = Math.hypot(dx, dy) || 1;
        parts.push({ kind: 'beam', x: e.x, y: e.y, tx: e.x + (dx / l) * 7, ty: e.y + (dy / l) * 7, life: 0.6, max: 0.6, size: 0.9 });
        parts.push({ kind: 'ring', x: e.x, y: e.y, life: 0.4, max: 0.4, size: 1.4 });
        for (let i = 0; i < 16; i++) {
          const a = rng.range(0, Math.PI * 2), sp = rng.range(8, 16);
          parts.push({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3, max: 0.3, size: 0.2 });
        }
        fx.shakeAmp = Math.max(fx.shakeAmp, 0.35);
      } else if (e.type === 'respawn') {
        parts.push({ kind: 'ring', x: e.x, y: e.y, life: 0.5, max: 0.5, size: 0.8 });
      } else if (e.type === 'flame') {
        for (let i = 0; i < 3; i++) {
          parts.push({ kind: 'flame', x: e.x + rng.range(-0.08, 0.08), y: e.y, vx: rng.range(-0.8, 0.8), vy: rng.range(-7, -4), life: 0.22, max: 0.22, size: rng.range(0.1, 0.18) });
        }
      } else if (e.type === 'grab') {
        parts.push({ kind: 'ring', x: e.x, y: e.y, life: 0.2, max: 0.2, size: 0.25 });
      } else if (e.type === 'fizzle') {
        for (let i = 0; i < 6; i++) {
          const a = rng.range(0, Math.PI * 2);
          parts.push({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 0.15, max: 0.15, size: 0.06 });
        }
      } else if (e.type === 'land' || e.type === 'jump') {
        for (let i = 0; i < 5; i++) {
          parts.push({ kind: 'dust', x: e.x + rng.range(-0.3, 0.3), y: e.y + 0.05, vx: rng.range(-1.2, 1.2), vy: rng.range(0.2, 0.9), life: 0.35, max: 0.35, size: rng.range(0.08, 0.16) });
        }
      }
    }
  };

  fx.update = (dt) => {
    fx.time += dt;
    for (const p of parts) {
      p.life -= dt;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.kind === 'spark') { p.vx *= 0.86; p.vy *= 0.86; }
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    fx.shakeAmp *= Math.exp(-dt / 0.08);          // 약 0.25초에 걸쳐 잦아든다
    if (fx.shakeAmp < 0.002) fx.shakeAmp = 0;
  };

  /** 이번 프레임 화면 흔들림 (세계 m). */
  fx.shakeOffset = () => {
    if (!fx.shakeOn || !fx.shakeAmp) return { x: 0, y: 0 };
    return { x: Math.sin(fx.time * 91) * fx.shakeAmp, y: Math.cos(fx.time * 77) * fx.shakeAmp };
  };

  fx.draw = (ctx, view, pal) => {
    ctx.save();
    ctx.lineCap = 'round';
    for (const p of parts) {
      const t = p.life / p.max;
      const s = view.toScreen(p.x, p.y);
      if (p.kind === 'spark') {
        const e = view.toScreen(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.strokeStyle = t > 0.5 ? pal.sparkHot : pal.spark;
        ctx.lineWidth = Math.max(1.5, p.size * view.ppm * t);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = pal.sparkHot;
        ctx.globalAlpha = t;
        ctx.lineWidth = Math.max(2, 0.06 * view.ppm);
        ctx.beginPath(); ctx.arc(s.x, s.y, p.size * view.ppm * (1.6 - t), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'beam') {
        const e = view.toScreen(p.tx, p.ty);
        ctx.globalAlpha = t;
        ctx.strokeStyle = pal.sparkHot;
        ctx.lineWidth = Math.max(4, p.size * view.ppm * t);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'flame') {
        ctx.fillStyle = t > 0.5 ? pal.sparkHot : pal.spark;
        ctx.globalAlpha = Math.min(1, t * 1.5);
        ctx.beginPath(); ctx.arc(s.x, s.y, p.size * view.ppm * (0.5 + t * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'dust') {
        ctx.fillStyle = pal.dust;
        ctx.globalAlpha = t * 0.7;
        ctx.beginPath(); ctx.arc(s.x, s.y, p.size * view.ppm * (1.5 - t * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'num') {
        ctx.globalAlpha = Math.min(1, t * 2);
        ctx.font = `800 ${Math.max(14, 0.42 * view.ppm)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = pal.outline;
        ctx.strokeText(p.text, s.x, s.y);
        ctx.fillStyle = pal.sparkHot;
        ctx.fillText(p.text, s.x, s.y);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };

  return fx;
}
