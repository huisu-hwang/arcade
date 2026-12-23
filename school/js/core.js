/* 여기저기서 쓰는 작은 도구들. */

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

/** 시드를 넣으면 항상 같은 수열이 나온다. 교실 책상 배치처럼 매번 같아야 하는 것에 쓴다. */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/** 겹치는 것만 빠르게 찾기 위한 격자. 교과서가 200권쯤 되면 이게 없으면 버벅인다. */
export class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  insert(e) {
    const k = ((e.x / this.cell) | 0) * 4096 + ((e.y / this.cell) | 0);
    const a = this.map.get(k);
    if (a) a.push(e); else this.map.set(k, [e]);
  }
  /** out 배열을 재사용해서 매 프레임 쓰레기를 만들지 않는다. */
  query(x, y, r, out) {
    out.length = 0;
    const c = this.cell;
    const x0 = ((x - r) / c) | 0, x1 = ((x + r) / c) | 0;
    const y0 = ((y - r) / c) | 0, y1 = ((y + r) / c) | 0;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const a = this.map.get(gx * 4096 + gy);
        if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
      }
    }
    return out;
  }
}

/** 살아있는 것만 남기고 죽은 건 버린다. splice보다 훨씬 싸다. */
export function compact(arr) {
  let w = 0;
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[w++] = arr[i];
  arr.length = w;
}
