/* 2D 벡터 도우미. 벡터는 {x, y} 평범한 객체다. */

export const vec = (x, y) => ({ x, y });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;      // 2D 외적(스칼라)
export const len = (a) => Math.hypot(a.x, a.y);
export const perp = (a) => ({ x: -a.y, y: a.x });           // 반시계 90°

export function norm(a) {
  const l = Math.hypot(a.x, a.y);
  return l > 1e-12 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
}

export function rotate(a, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { x: c * a.x - s * a.y, y: s * a.x + c * a.y };
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (d) => (d * Math.PI) / 180;

/** 각을 (−π, π] 로 접는다. */
export function wrapAngle(a) {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}

export const smoothstep = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
