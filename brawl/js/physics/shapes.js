/* 모양: 원, 캡슐, 상자. 캡슐의 축은 몸의 국소 y축이다(각도 0이면 세로로 선다). */

export const circle = (r) => ({ type: 'circle', r });
export const capsule = (halfLen, r) => ({ type: 'capsule', halfLen, r });
export const box = (hw, hh) => ({ type: 'box', hw, hh });

/** 질량 m인 모양의 관성 모멘트(무게중심 기준). */
export function inertiaOf(shape, m) {
  switch (shape.type) {
    case 'circle': return 0.5 * m * shape.r * shape.r;
    case 'capsule': {
      const L = 2 * shape.halfLen + 2 * shape.r;
      const w = 2 * shape.r;
      return (m * (L * L + w * w)) / 12;
    }
    case 'box': {
      const w = 2 * shape.hw, h = 2 * shape.hh;
      return (m * (w * w + h * h)) / 12;
    }
  }
  throw new Error('모르는 모양: ' + shape.type);
}

/** 캡슐 축 선분의 두 끝(세계 좌표). 원은 두 끝이 중심으로 같다. */
export function segmentOf(shape, x, y, angle) {
  if (shape.type === 'circle') return { ax: x, ay: y, bx: x, by: y, r: shape.r };
  const h = shape.halfLen;
  const ux = -Math.sin(angle) * h, uy = Math.cos(angle) * h;   // 국소 (0, h)를 돌린 것
  return { ax: x + ux, ay: y + uy, bx: x - ux, by: y - uy, r: shape.r };
}

/** 상자의 꼭짓점 4개(세계 좌표, 반시계). */
export function boxCorners(shape, x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const { hw, hh } = shape;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([lx, ly]) => ({ x: x + c * lx - s * ly, y: y + s * lx + c * ly }));
}

/** 자세 (x, y, angle)에 놓인 모양의 AABB. */
export function aabbOf(shape, x, y, angle) {
  if (shape.type === 'box') {
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    const ex = c * shape.hw + s * shape.hh, ey = s * shape.hw + c * shape.hh;
    return { minX: x - ex, minY: y - ey, maxX: x + ex, maxY: y + ey };
  }
  const g = segmentOf(shape, x, y, angle);
  return {
    minX: Math.min(g.ax, g.bx) - g.r, minY: Math.min(g.ay, g.by) - g.r,
    maxX: Math.max(g.ax, g.bx) + g.r, maxY: Math.max(g.ay, g.by) + g.r,
  };
}
