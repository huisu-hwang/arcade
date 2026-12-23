/* 좁은 단계 충돌: 접촉 생성, 겹침 검사, 레이캐스트.
 * 인자 A, B는 {shape, x, y, angle}을 가진 것(강체 또는 임시 자세)이다.
 * 접촉: { nx, ny: A→B 법선, depth: 겹친 깊이(>0), ax, ay: A 표면의 점, bx, by: B 표면의 점 } */
import { segmentOf, boxCorners } from './shapes.js';

const EPS = 1e-9;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** 선분 p1q1, p2q2의 최근접점. s, t는 각 선분의 매개변수. */
export function closestSegSeg(p1x, p1y, q1x, q1y, p2x, p2y, q2x, q2y) {
  const d1x = q1x - p1x, d1y = q1y - p1y;
  const d2x = q2x - p2x, d2y = q2y - p2y;
  const rx = p1x - p2x, ry = p1y - p2y;
  const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y;
  const f = d2x * rx + d2y * ry;
  let s, t;
  if (a <= EPS && e <= EPS) { s = 0; t = 0; }
  else if (a <= EPS) { s = 0; t = clamp01(f / e); }
  else {
    const c = d1x * rx + d1y * ry;
    if (e <= EPS) { t = 0; s = clamp01(-c / a); }
    else {
      const b = d1x * d2x + d1y * d2y;
      const denom = a * e - b * b;
      s = denom > EPS ? clamp01((b * f - c * e) / denom) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp01(-c / a); }
      else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
    }
  }
  return { s, t, c1x: p1x + d1x * s, c1y: p1y + d1y * s, c2x: p2x + d2x * t, c2y: p2y + d2y * t };
}

/** 점에서 선분까지 최근접점(매개변수 t 포함). */
export function closestPointSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L > EPS ? clamp01(((px - ax) * dx + (py - ay) * dy) / L) : 0;
  return { t, x: ax + dx * t, y: ay + dy * t };
}

/** 축 위의 두 점 c1(A), c2(B) 사이 접촉. 안 닿으면 null. */
function roundContact(A, B, c1x, c1y, c2x, c2y, ra, rb) {
  let dx = c2x - c1x, dy = c2y - c1y;
  const dist = Math.hypot(dx, dy);
  if (!(dist < ra + rb)) return null;                 // 부정형: NaN이면 접촉 없음
  let nx, ny;
  if (dist > EPS) { nx = dx / dist; ny = dy / dist; }
  else {
    dx = B.x - A.x; dy = B.y - A.y;
    const l = Math.hypot(dx, dy);
    if (l > EPS) { nx = dx / l; ny = dy / l; } else { nx = 0; ny = 1; }
  }
  return { nx, ny, depth: ra + rb - dist, ax: c1x + nx * ra, ay: c1y + ny * ra, bx: c2x - nx * rb, by: c2y - ny * rb };
}

function roundVsRound(A, B) {
  const ga = segmentOf(A.shape, A.x, A.y, A.angle);
  const gb = segmentOf(B.shape, B.x, B.y, B.angle);
  const c = closestSegSeg(ga.ax, ga.ay, ga.bx, ga.by, gb.ax, gb.ay, gb.bx, gb.by);
  const main = roundContact(A, B, c.c1x, c.c1y, c.c2x, c.c2y, ga.r, gb.r);
  if (!main) return [];
  if (A.shape.type !== 'capsule' || B.shape.type !== 'capsule') return [main];
  // 캡슐끼리 나란히 겹치면 최근접점이 서브스텝마다 튀어 떨린다: 끝점 접촉을 더해 둘을 쓴다.
  // 법선이 주 접촉과 거의 같을 때만 더한다 (깊이 엉킨 경우 반대 법선이 섞이면 폭주한다).
  const cands = [main];
  const agree = (k) => k && k.nx * main.nx + k.ny * main.ny > 0.95;
  for (const [ex, ey] of [[ga.ax, ga.ay], [ga.bx, ga.by]]) {
    const cp = closestPointSeg(ex, ey, gb.ax, gb.ay, gb.bx, gb.by);
    const k = roundContact(A, B, ex, ey, cp.x, cp.y, ga.r, gb.r);
    if (agree(k)) cands.push(k);
  }
  for (const [qx, qy] of [[gb.ax, gb.ay], [gb.bx, gb.by]]) {
    const cp = closestPointSeg(qx, qy, ga.ax, ga.ay, ga.bx, ga.by);
    const k = roundContact(A, B, cp.x, cp.y, qx, qy, ga.r, gb.r);
    if (agree(k)) cands.push(k);
  }
  if (cands.length <= 1) return cands;
  cands.sort((p, q) => q.depth - p.depth);
  const first = cands[0];
  const minGap = 0.5 * Math.min(ga.r, gb.r);
  const second = cands.find((k) => Math.hypot(k.ax - first.ax, k.ay - first.ay) > minGap);
  return second ? [first, second] : [first];
}

/** 반지름 r인 점(원)과 상자. 반환 법선은 상자 → 원 방향. */
function circleVsBox(px, py, r, B) {
  const c = Math.cos(B.angle), s = Math.sin(B.angle);
  const dx0 = px - B.x, dy0 = py - B.y;
  const lx = c * dx0 + s * dy0, ly = -s * dx0 + c * dy0;
  const { hw, hh } = B.shape;
  const cx = lx < -hw ? -hw : lx > hw ? hw : lx;
  const cy = ly < -hh ? -hh : ly > hh ? hh : ly;
  let nlx, nly, depth, bx, by;
  if (cx !== lx || cy !== ly) {
    const ddx = lx - cx, ddy = ly - cy;
    const dist = Math.hypot(ddx, ddy);
    if (!(dist < r)) return null;
    nlx = ddx / dist; nly = ddy / dist; depth = r - dist; bx = cx; by = cy;
  } else {
    const penX = hw - Math.abs(lx), penY = hh - Math.abs(ly);
    if (penX < penY) {
      const sg = lx < 0 ? -1 : 1;
      nlx = sg; nly = 0; depth = r + penX; bx = sg * hw; by = ly;
    } else {
      const sg = ly < 0 ? -1 : 1;
      nlx = 0; nly = sg; depth = r + penY; bx = lx; by = sg * hh;
    }
  }
  const nx = c * nlx - s * nly, ny = s * nlx + c * nly;
  return { nx, ny, depth, boxX: B.x + c * bx - s * by, boxY: B.y + s * bx + c * by };
}

/** 원·캡슐 A 대 상자 B. 법선은 A → B. */
function roundVsBox(A, B) {
  const g = segmentOf(A.shape, A.x, A.y, A.angle);
  const out = [];
  const ends = A.shape.type === 'circle' ? [[g.ax, g.ay]] : [[g.ax, g.ay], [g.bx, g.by]];
  for (const [ex, ey] of ends) {
    const h = circleVsBox(ex, ey, g.r, B);
    if (!h) continue;
    out.push({
      nx: -h.nx, ny: -h.ny, depth: h.depth,
      ax: ex - h.nx * g.r, ay: ey - h.ny * g.r,
      bx: h.boxX, by: h.boxY,
    });
  }
  if (A.shape.type === 'capsule') {
    // 상자 꼭짓점이 캡슐 몸통을 찌르는 경우 (모서리에 걸쳐 누운 팔다리)
    for (const q of boxCorners(B.shape, B.x, B.y, B.angle)) {
      const cp = closestPointSeg(q.x, q.y, g.ax, g.ay, g.bx, g.by);
      if (cp.t <= 0 || cp.t >= 1) continue;          // 끝점은 위에서 다뤘다
      const dx = cp.x - q.x, dy = cp.y - q.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= g.r || dist <= EPS) continue;
      const nx = dx / dist, ny = dy / dist;            // 상자 → 캡슐
      out.push({ nx: -nx, ny: -ny, depth: g.r - dist, ax: cp.x - nx * g.r, ay: cp.y - ny * g.r, bx: q.x, by: q.y });
    }
  }
  return out;
}

/** 상자의 두 축(국소 x, y의 세계 방향)과 반폭. */
function boxAxes(S) {
  const c = Math.cos(S.angle), s = Math.sin(S.angle);
  return [{ x: c, y: s, e: S.shape.hw, o: S.shape.hh }, { x: -s, y: c, e: S.shape.hh, o: S.shape.hw }];
}

/** 상자-상자: 분리축(SAT)으로 기준면을 고르고, 상대 상자의 면을 기준면 양옆으로 잘라 접촉점 둘을 만든다. */
function boxVsBox(A, B) {
  const axA = boxAxes(A), axB = boxAxes(B);
  const dx = B.x - A.x, dy = B.y - A.y;
  const extent = (axes, nx, ny) => axes[0].e * Math.abs(axes[0].x * nx + axes[0].y * ny)
    + axes[1].e * Math.abs(axes[1].x * nx + axes[1].y * ny);
  let best = null;
  for (const [owner, axes] of [['A', axA], ['B', axB]]) {
    for (const ax of axes) {
      const d = dx * ax.x + dy * ax.y;
      const ov = extent(axA, ax.x, ax.y) + extent(axB, ax.x, ax.y) - Math.abs(d);
      if (ov <= 0) return [];
      // B의 축은 확실히 더 얕을 때만 고른다 (기준면이 서브스텝마다 뒤바뀌면 떨린다)
      const better = !best || (owner === best.owner ? ov < best.ov : ov < 0.95 * best.ov - 0.001);
      if (better) {
        const sg = d < 0 ? -1 : 1;
        best = { ov, owner, ax, nx: ax.x * sg, ny: ax.y * sg };
      }
    }
  }
  // n은 기준 상자 → 상대 상자
  const ref = best.owner === 'A' ? A : B, inc = best.owner === 'A' ? B : A;
  const nx = best.owner === 'A' ? best.nx : -best.nx, ny = best.owner === 'A' ? best.ny : -best.ny;
  const tx = -ny, ty = nx;
  const faceX = ref.x + nx * best.ax.e, faceY = ref.y + ny * best.ax.e;
  const sideExt = best.ax.o;

  // 상대 상자에서 n과 가장 반대 방향인 면의 두 끝
  let inc1 = null, inc2 = null, most = Infinity;
  for (const ax of boxAxes(inc)) {
    for (const sg of [-1, 1]) {
      const fnx = ax.x * sg, fny = ax.y * sg;
      const dd = fnx * nx + fny * ny;
      if (dd < most) {
        most = dd;
        const cx = inc.x + fnx * ax.e, cy = inc.y + fny * ax.e;
        const ex = -fny * ax.o, ey = fnx * ax.o;
        inc1 = { x: cx + ex, y: cy + ey }; inc2 = { x: cx - ex, y: cy - ey };
      }
    }
  }
  // 기준면 양옆(접선 좌표 ±sideExt)으로 자른다
  const sOf = (p) => (p.x - ref.x) * tx + (p.y - ref.y) * ty;
  let p1 = inc1, p2 = inc2;
  for (const lim of [-sideExt, sideExt]) {
    const s1 = sOf(p1) - lim, s2 = sOf(p2) - lim;
    const keepSide = lim < 0 ? 1 : -1;                // 안쪽 부호
    const in1 = s1 * keepSide >= 0, in2 = s2 * keepSide >= 0;
    if (!in1 && !in2) return [];
    if (in1 !== in2) {
      const t = s1 / (s1 - s2);
      const q = { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
      if (in1) p2 = q; else p1 = q;
    }
  }
  const out = [];
  for (const p of [p1, p2]) {
    const sep = (p.x - faceX) * nx + (p.y - faceY) * ny;
    if (sep >= 0) continue;
    const q = { x: p.x - nx * sep, y: p.y - ny * sep };      // 기준면 위로 투영
    if (best.owner === 'A') out.push({ nx, ny, depth: -sep, ax: q.x, ay: q.y, bx: p.x, by: p.y });
    else out.push({ nx: -nx, ny: -ny, depth: -sep, ax: p.x, ay: p.y, bx: q.x, by: q.y });
  }
  return out;
}

const flip = (cs) => cs.map((k) => ({ nx: -k.nx, ny: -k.ny, depth: k.depth, ax: k.bx, ay: k.by, bx: k.ax, by: k.ay }));

/** A와 B의 접촉 목록(없으면 빈 배열). */
export function collide(A, B) {
  const ta = A.shape.type, tb = B.shape.type;
  if (ta !== 'box' && tb !== 'box') return roundVsRound(A, B);
  if (ta === 'box' && tb === 'box') return boxVsBox(A, B);
  if (ta === 'box') return flip(roundVsBox(B, A));
  return roundVsBox(A, B);
}

/** 가장 깊은 접촉 하나, 없으면 null. */
export function overlap(A, B) {
  let best = null;
  for (const k of collide(A, B)) if (!best || k.depth > best.depth) best = k;
  return best;
}

function rayCircle(ox, oy, dx, dy, cx, cy, r) {
  const mx = ox - cx, my = oy - cy;
  const b = mx * dx + my * dy;
  const cc = mx * mx + my * my - r * r;
  if (cc <= 0) return { t: 0, nx: -dx, ny: -dy };      // 시작점이 안에 있다
  if (b > 0) return null;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return { t, nx: (ox + dx * t - cx) / r, ny: (oy + dy * t - cy) / r };
}

/** 모양 S에 대한 레이캐스트. (dx, dy)는 단위 벡터. 맞으면 {t, nx, ny}. */
export function raycastShape(S, ox, oy, dx, dy, maxDist) {
  let hit = null;
  const keep = (h) => { if (h && h.t <= maxDist && (!hit || h.t < hit.t)) hit = h; };
  const type = S.shape.type;
  if (type === 'circle') {
    keep(rayCircle(ox, oy, dx, dy, S.x, S.y, S.shape.r));
    return hit;
  }
  // 국소 좌표로 옮긴다
  const c = Math.cos(S.angle), s = Math.sin(S.angle);
  const rx = ox - S.x, ry = oy - S.y;
  const lox = c * rx + s * ry, loy = -s * rx + c * ry;
  const ldx = c * dx + s * dy, ldy = -s * dx + c * dy;
  const toWorld = (h) => h && { t: h.t, nx: c * h.nx - s * h.ny, ny: s * h.nx + c * h.ny };

  if (type === 'capsule') {
    const { halfLen: h, r } = S.shape;
    const cp = closestPointSeg(lox, loy, 0, h, 0, -h);
    if (Math.hypot(lox - cp.x, loy - cp.y) <= r) return { t: 0, nx: -dx, ny: -dy };
    keep(toWorld(rayCircle(lox, loy, ldx, ldy, 0, h, r)));
    keep(toWorld(rayCircle(lox, loy, ldx, ldy, 0, -h, r)));
    if (Math.abs(ldx) > EPS) {
      for (const side of [-1, 1]) {
        const t = (side * r - lox) / ldx;
        if (t < 0 || Math.sign(ldx) === side) continue;   // 안에서 나가는 면은 제외
        const y = loy + ldy * t;
        if (y >= -h && y <= h) keep(toWorld({ t, nx: side, ny: 0 }));
      }
    }
    return hit;
  }

  // 상자: 슬랩
  const { hw, hh } = S.shape;
  let tmin = -Infinity, tmax = Infinity, nlx = 0, nly = 0;
  for (const [o, d, e, ax] of [[lox, ldx, hw, 0], [loy, ldy, hh, 1]]) {
    if (Math.abs(d) < EPS) {
      if (o < -e || o > e) return null;
      continue;
    }
    let t1 = (-e - o) / d, t2 = (e - o) / d, sg = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; sg = 1; }
    if (t1 > tmin) { tmin = t1; nlx = ax === 0 ? sg : 0; nly = ax === 1 ? sg : 0; }
    if (t2 < tmax) tmax = t2;
  }
  if (tmax < Math.max(tmin, 0)) return null;
  if (tmin < 0) return { t: 0, nx: -dx, ny: -dy };
  keep(toWorld({ t: tmin, nx: nlx, ny: nly }));
  return hit;
}
