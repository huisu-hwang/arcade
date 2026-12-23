/* 카메라: 축 타일에서 진행 방향으로 조금 앞을 부드럽게 따라간다. 1단위 = min(w,h)/7 px, 화면 y는 뒤집는다.
   차트의 카메라 이벤트(줌·회전·이동·흔들림)는 viewTransform에서 그 위에 얹는다.
   월드 그림(setWorldTransform)과 화면 좌표 그림(worldToScreen)은 같은 행렬을 써야 자리가 맞는다. */

const RAD = Math.PI / 180;
const LOOKAHEAD = 0.8;
const FOLLOW = 6;

export function createCamera() {
  return { x: 0, y: 0, zoom: 1, ready: false };
}

export const unitPx = (cam, w, h) => (Math.min(w, h) / 7) * cam.zoom;

export function updateCamera(cam, level, pivot, dt) {
  const t = level.tiles[pivot];
  const next = level.tiles[pivot + 1] ?? t;
  const tx = t.x + LOOKAHEAD * Math.cos(next.heading * RAD);
  const ty = t.y + LOOKAHEAD * Math.sin(next.heading * RAD);
  if (!cam.ready) { cam.x = tx; cam.y = ty; cam.ready = true; return; }
  const k = 1 - Math.exp(-FOLLOW * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

/** 월드 → 화면(CSS px) 아핀 행렬. camFx = fxAt(...).camera, beat는 흔들림 무늬용 */
export function viewTransform(cam, camFx, w, h, beat) {
  const u = unitPx(cam, w, h) * camFx.zoom;
  const th = camFx.rotate * RAD;
  const cx = cam.x + camFx.dx + camFx.shake * Math.sin(beat * 37.1);
  const cy = cam.y + camFx.dy + camFx.shake * Math.cos(beat * 29.3);
  const a = u * Math.cos(th), b = -u * Math.sin(th), c = -u * Math.sin(th), d = -u * Math.cos(th);
  return { a, b, c, d, e: w / 2 - (a * cx + c * cy), f: h / 2 - (b * cx + d * cy) };
}

export const worldToScreen = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];

export function setWorldTransform(g, m, dpr) {
  g.setTransform(dpr * m.a, dpr * m.b, dpr * m.c, dpr * m.d, dpr * m.e, dpr * m.f);
}
