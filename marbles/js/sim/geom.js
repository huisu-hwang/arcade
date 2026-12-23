/* 3원소 배열 벡터와 yaw 틀. forward(yaw) = [cos, 0, −sin]: yaw 0은 +X, yaw가 늘면 왼쪽(−Z)으로 돈다. */

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 0 ? scale(a, 1 / l) : [0, 0, 0]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function rotY(v, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

export const forward = (yaw) => rotY([1, 0, 0], yaw);

/** 수평 방향 벡터의 yaw (forward(yawOf(h)) = h). */
export const yawOf = (h) => Math.atan2(-h[2], h[0]);

export const toWorld = (frame, p) => add(frame.pos, rotY(p, frame.yaw));
export const toLocal = (frame, p) => rotY(sub(p, frame.pos), -frame.yaw);
export const compose = (frame, local) => ({ pos: toWorld(frame, local.pos), yaw: frame.yaw + local.yaw });

export function transformMesh(mesh, frame) {
  const v = mesh.vertices, out = new Float64Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    const p = toWorld(frame, [v[i], v[i + 1], v[i + 2]]);
    out[i] = p[0]; out[i + 1] = p[1]; out[i + 2] = p[2];
  }
  return { ...mesh, vertices: out };
}

export function aabb(vertices) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vertices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const x = vertices[i + k];
      if (x < min[k]) min[k] = x;
      if (x > max[k]) max[k] = x;
    }
  }
  return { min, max };
}

export function mergeBoxes(boxes) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], b.min[k]); max[k] = Math.max(max[k], b.max[k]); }
  return { min, max };
}

/** 세 축 모두에서 a.min − margin < b.max 이고 b.min − margin < a.max 면 겹친다. */
export function aabbOverlap(a, b, margin) {
  for (let k = 0; k < 3; k++) {
    if (!(a.min[k] - margin < b.max[k] && b.min[k] - margin < a.max[k])) return false;
  }
  return true;
}
