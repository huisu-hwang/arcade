/* 포인터 → 잡은 추. 마우스·터치 공통. (스펙 §6.3)
 * pointerdown에서 가장 가까운 추가 잡기 반경(max(24px, 추 반지름×2)) 안이면 잡고,
 * move로 손 위치(세계 좌표)를 갱신하고, up/cancel에서 놓는다. */

import { bobPositions } from '../physics/pendulum.js';

export function attachInput(fgCanvas, renderer, getScene, { onGrab = null, onRelease = null } = {}) {
  let held = null;

  function localPoint(e) {
    const r = fgCanvas.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  }

  function nearestBob(sx, sy) {
    const { state, phys, pivots } = getScene();
    let best = null, bestD = Infinity;
    state.pendulums.forEach((p, pi) => {
      bobPositions(p.theta, phys.l).forEach((b, bi) => {
        const s = renderer.toScreen(pivots[pi].x + b.x, pivots[pi].y + b.y);
        const d = Math.hypot(s.x - sx, s.y - sy);
        if (d < bestD) { bestD = d; best = { pendulum: pi, bob: bi }; }
      });
    });
    return best && bestD <= Math.max(24, 2 * renderer.bobRadiusPx()) ? best : null;
  }

  fgCanvas.addEventListener('pointerdown', (e) => {
    if (held || getScene().enabled === false) return;
    const { sx, sy } = localPoint(e);
    const hit = nearestBob(sx, sy);
    if (!hit) return;
    const w = renderer.toWorld(sx, sy);
    held = { ...hit, x: w.x, y: w.y, pointerId: e.pointerId };
    fgCanvas.setPointerCapture(e.pointerId);
    fgCanvas.classList.add('is-holding');
    e.preventDefault();
    if (onGrab) onGrab(held);
  });

  fgCanvas.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.pointerId) return;
    const { sx, sy } = localPoint(e);
    const w = renderer.toWorld(sx, sy);
    held.x = w.x;
    held.y = w.y;
  });

  function release(e) {
    if (!held || (e && e.pointerId !== held.pointerId)) return;
    held = null;
    fgCanvas.classList.remove('is-holding');
    if (onRelease) onRelease();
  }
  fgCanvas.addEventListener('pointerup', release);
  fgCanvas.addEventListener('pointercancel', release);
  fgCanvas.addEventListener('lostpointercapture', release);

  return {
    get held() { return held; },
    release: () => release(null),
  };
}
