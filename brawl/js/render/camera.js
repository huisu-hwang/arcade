/* 카메라: 살아 있는 파이터가 모두 들어오게 맞추고(여백 3m), 지수 감쇠로 따라간다. 순수 함수. */

/**
 * 목표 카메라. points: 세계 점들, aspect: 화면 너비/높이.
 * 반환 { x, y, w }: 화면 가운데의 세계 좌표와 보이는 너비(m).
 */
export function cameraTarget(points, aspect, { margin = 3, minW = 10, maxW = 22.4, bounds = null } = {}) {
  if (!(aspect > 0 && Number.isFinite(aspect))) aspect = 16 / 9;   // 화면 크기가 0이면(숨은 패널) 0/0 = NaN
  if (!points.length) return { x: 0, y: 2, w: minW };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const needW = Math.max(maxX - minX + 2 * margin, (maxY - minY + 2 * margin) * aspect);
  const w = Math.min(maxW, Math.max(minW, needW));
  let x = (minX + maxX) / 2, y = (minY + maxY) / 2;
  if (bounds) {                       // 블래스트 존 밖은 보여 주지 않는다
    const hw = w / 2, hh = w / aspect / 2;
    x = clampCenter(x, bounds.left + hw, bounds.right - hw);
    y = clampCenter(y, bounds.bottom + hh, bounds.top - hh);
  }
  return { x, y, w };
}

function clampCenter(v, lo, hi) {
  if (lo > hi) return (lo + hi) / 2;
  return v < lo ? lo : v > hi ? hi : v;
}

/** 지수 감쇠로 따라가기. tau: 시간 상수(s). 이전 값이 비정상이면 목표로 바로 맞춘다(NaN에 갇히지 않게). */
export function followCamera(cam, target, dt, tau = 0.1) {
  if (!(Number.isFinite(cam.x) && Number.isFinite(cam.y) && Number.isFinite(cam.w))) return { ...target };
  const k = 1 - Math.exp(-dt / tau);
  return { x: cam.x + (target.x - cam.x) * k, y: cam.y + (target.y - cam.y) * k, w: cam.w + (target.w - cam.w) * k };
}

/** 세계 → 화면 픽셀. 화면 y는 아래로 양수. */
export function worldToScreen(cam, vw, vh, x, y) {
  const s = vw / cam.w;
  return { x: vw / 2 + (x - cam.x) * s, y: vh / 2 - (y - cam.y) * s };
}

export const pixelsPerMeter = (cam, vw) => vw / cam.w;
