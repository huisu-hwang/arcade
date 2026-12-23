/* 캔버스 두 겹. 아래는 궤적(판매 때만 지움), 위는 매 프레임 다시 그리는 전경. (스펙 §6.2)
 * 카메라: 진자 P개의 최대 도달 원(반지름 R_MAX)이 전부 들어오게 축척을 잡는다. 진자 수가 바뀔 때만 바뀐다.
 * 궤적은 세계 좌표에 붙어 있어서 카메라가 바뀌어도 보존된다 (§6.2 "보존"). */

import { R_MAX, PIVOT_SPACING } from '../physics/constants.js';
import { bobPositions } from '../physics/pendulum.js';
import { CELL, cellCenter, paintedCells } from '../world/paint.js';

const TAU = Math.PI * 2;

export function createRenderer(trailCanvas, fgCanvas, wrap) {
  const trail = trailCanvas.getContext('2d');
  const fg = fgCanvas.getContext('2d');
  const cam = { w: 1, h: 1, dpr: 1, scale: 1, cx: 0, cy: 0, P: 1 };
  const effects = [];
  let lastTips = [];   // 진자별 직전 끝 추(세계 좌표). 프레임 사이에서 궤적을 이어 그린다

  function computeScale() {
    cam.scale = Math.min(0.45 * cam.h / R_MAX, cam.w / (PIVOT_SPACING * R_MAX * (cam.P - 1) + 2 * R_MAX));
    cam.cx = cam.w / 2;
    cam.cy = cam.h / 2;
  }

  function toScreen(x, y) { return { x: cam.cx + x * cam.scale, y: cam.cy + y * cam.scale }; }
  function toWorld(sx, sy) { return { x: (sx - cam.cx) / cam.scale, y: (sy - cam.cy) / cam.scale }; }
  function bobRadiusPx() { return Math.max(5, Math.min(14, 0.05 * cam.scale)); }

  /** 궤적 비트맵을 카메라 변화에 맞춰 다시 투영한다. 옛 그림을 지우고 옮겨 그린다. 세계 좌표에 붙인 그림이 유지된다. */
  function reprojectTrail(oldScale, oldCx, oldCy, oldW, oldH, keep) {
    if (!keep) return;
    trail.clearRect(0, 0, cam.w, cam.h);
    trail.save();
    trail.translate(cam.cx, cam.cy);
    trail.scale(cam.scale / oldScale, cam.scale / oldScale);
    trail.drawImage(keep, -oldCx, -oldCy, oldW, oldH);
    trail.restore();
    keep.width = 0;
  }

  /** 창 크기에 맞춘다. 궤적 비트맵은 세계 좌표에 붙여 보존한다. */
  function resize() {
    if (wrap.clientWidth === 0 || wrap.clientHeight === 0) return;
    const w = Math.max(1, wrap.clientWidth), h = Math.max(1, wrap.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === cam.w && h === cam.h && dpr === cam.dpr) return;
    let keep = null;
    if (trailCanvas.width > 0 && trailCanvas.height > 0) {
      const oldScale = cam.scale, oldCx = cam.cx, oldCy = cam.cy, oldW = cam.w, oldH = cam.h;
      keep = document.createElement('canvas');
      keep.width = trailCanvas.width;
      keep.height = trailCanvas.height;
      keep.getContext('2d').drawImage(trailCanvas, 0, 0);
      cam.w = w; cam.h = h; cam.dpr = dpr;
      for (const c of [trailCanvas, fgCanvas]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      trail.setTransform(dpr, 0, 0, dpr, 0, 0);
      fg.setTransform(dpr, 0, 0, dpr, 0, 0);
      computeScale();
      reprojectTrail(oldScale, oldCx, oldCy, oldW, oldH, keep);
    } else {
      cam.w = w; cam.h = h; cam.dpr = dpr;
      for (const c of [trailCanvas, fgCanvas]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      trail.setTransform(dpr, 0, 0, dpr, 0, 0);
      fg.setTransform(dpr, 0, 0, dpr, 0, 0);
      computeScale();
    }
    lastTips = [];
  }

  function setPendulumCount(P) {
    if (P === cam.P) return;
    const oldScale = cam.scale, oldCx = cam.cx, oldCy = cam.cy, oldW = cam.w, oldH = cam.h;
    let keep = null;
    if (trailCanvas.width > 0 && trailCanvas.height > 0) {
      keep = document.createElement('canvas');
      keep.width = trailCanvas.width;
      keep.height = trailCanvas.height;
      keep.getContext('2d').drawImage(trailCanvas, 0, 0);
    }
    cam.P = P;
    computeScale();
    if (keep) reprojectTrail(oldScale, oldCx, oldCy, oldW, oldH, keep);
    lastTips = [];
  }

  const hueFor = (base, speed) => (base + Math.min(120, speed * 12)) % 360;
  const trailWidth = (brush) => Math.max(2, (2 * brush + 1) * CELL * cam.scale * 0.8);

  /** 이번 프레임의 서브스텝 끝 추 위치들을 폴리라인으로 잇는다. 색은 속도로 돌린다. */
  function drawTrail(steps, palette, brush, dt) {
    if (!steps.length) return;
    const P = steps[0].length;
    trail.lineCap = 'round';
    trail.lineJoin = 'round';
    trail.lineWidth = trailWidth(brush);
    for (let i = 0; i < P; i++) {
      let prev = lastTips[i] || null;
      for (const tips of steps) {
        const t = tips[i];
        if (!t || t.held) { prev = null; continue; }
        if (prev) {
          const a = toScreen(prev.x, prev.y), b = toScreen(t.x, t.y);
          const speed = Math.hypot(t.x - prev.x, t.y - prev.y) / dt;
          trail.strokeStyle = `hsl(${hueFor(palette.hues[i % palette.hues.length], speed)} 90% 62% / 0.9)`;
          trail.beginPath();
          trail.moveTo(a.x, a.y);
          trail.lineTo(b.x, b.y);
          trail.stroke();
        }
        prev = t;
      }
      lastTips[i] = prev;
    }
  }

  function clearTrail() {
    trail.clearRect(0, 0, cam.w, cam.h);
    lastTips = [];
  }

  /** 저장에서 복원: 칠한 셀마다 부드러운 점. 마른 물감 느낌. */
  function restoreTrail(grid, palette) {
    clearTrail();
    const r = Math.max(1.5, CELL * cam.scale * 0.55);
    trail.fillStyle = `hsl(${palette.hues[0]} 40% 55% / 0.35)`;
    for (const { cx, cy } of paintedCells(grid)) {
      const c = cellCenter(cx, cy);
      const s = toScreen(c.x, c.y);
      trail.beginPath();
      trail.arc(s.x, s.y, r, 0, TAU);
      trail.fill();
    }
  }

  function addEffect(e) { effects.push({ t: 0, life: 0.6, hue: 50, ...e }); }

  function drawEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.t += dt;
      const k = e.t / e.life;
      if (k >= 1) { effects.splice(i, 1); continue; }
      if (e.type === 'flash') {
        fg.fillStyle = `rgba(255, 255, 255, ${0.35 * (1 - k)})`;
        fg.fillRect(0, 0, cam.w, cam.h);
        continue;
      }
      const s = toScreen(e.x, e.y);
      if (e.type === 'ring') {
        fg.strokeStyle = `hsl(${e.hue} 90% 70% / ${1 - k})`;
        fg.lineWidth = 2;
        fg.beginPath();
        fg.arc(s.x, s.y, 6 + 30 * k, 0, TAU);
        fg.stroke();
      } else if (e.type === 'burst') {
        fg.fillStyle = `hsl(${e.hue} 90% 65% / ${1 - k})`;
        for (let j = 0; j < 12; j++) {
          const a = (j / 12) * TAU, d = 10 + 50 * k;
          fg.beginPath();
          fg.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 3 * (1 - k) + 1, 0, TAU);
          fg.fill();
        }
      }
    }
  }

  /** 전경: 코인 → 막대 → 피벗 → 추 → 이펙트. held = { pendulum, bob } 또는 null. */
  function drawFrame(state, phys, pivots, palette, held, dt) {
    fg.clearRect(0, 0, cam.w, cam.h);
    const bobR = bobRadiusPx();

    fg.fillStyle = palette.coin;
    for (const c of state.coins) {
      const s = toScreen(c.x, c.y);
      fg.beginPath();
      fg.arc(s.x, s.y, Math.max(4, 0.05 * cam.scale), 0, TAU);
      fg.fill();
    }

    state.pendulums.forEach((p, i) => {
      const pv = pivots[i];
      const pos = bobPositions(p.theta, phys.l);
      const p0 = toScreen(pv.x, pv.y);

      // 쌍둥이: 반투명으로 본 진자 뒤에. 갈라지는 모습이 곧 혼돈도다
      const twin = state.chaos && state.chaos[i] && state.chaos[i].twin;
      if (twin && twin.theta.length === p.theta.length) {
        const tpos = bobPositions(twin.theta, phys.l);
        fg.globalAlpha = 0.35;
        fg.strokeStyle = palette.rod;
        fg.lineWidth = 2;
        fg.lineCap = 'round';
        fg.lineJoin = 'round';
        fg.beginPath();
        fg.moveTo(p0.x, p0.y);
        for (const b of tpos) { const s = toScreen(pv.x + b.x, pv.y + b.y); fg.lineTo(s.x, s.y); }
        fg.stroke();
        fg.fillStyle = palette.bob;
        for (const b of tpos) {
          const s = toScreen(pv.x + b.x, pv.y + b.y);
          fg.beginPath();
          fg.arc(s.x, s.y, bobR * 0.8, 0, TAU);
          fg.fill();
        }
        fg.globalAlpha = 1;
      }

      fg.strokeStyle = palette.rod;
      fg.lineWidth = 3;
      fg.lineCap = 'round';
      fg.lineJoin = 'round';
      fg.beginPath();
      fg.moveTo(p0.x, p0.y);
      for (const b of pos) { const s = toScreen(pv.x + b.x, pv.y + b.y); fg.lineTo(s.x, s.y); }
      fg.stroke();

      fg.fillStyle = palette.muted;
      fg.beginPath();
      fg.arc(p0.x, p0.y, 4, 0, TAU);
      fg.fill();

      pos.forEach((b, k) => {
        const s = toScreen(pv.x + b.x, pv.y + b.y);
        fg.fillStyle = palette.bob;
        fg.beginPath();
        fg.arc(s.x, s.y, bobR, 0, TAU);
        fg.fill();
        if (held && held.pendulum === i && held.bob === k) {
          fg.strokeStyle = palette.accent;
          fg.lineWidth = 3;
          fg.beginPath();
          fg.arc(s.x, s.y, bobR + 5, 0, TAU);
          fg.stroke();
        }
      });
    });

    drawEffects(dt);
  }

  return { cam, resize, setPendulumCount, toScreen, toWorld, bobRadiusPx, drawTrail, clearTrail, restoreTrail, addEffect, drawFrame };
}
