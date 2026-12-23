/* 세계: 강체와 관절을 들고 XPBD 서브스텝으로 푼다. (Müller 외 2020의 2D판) */
import { aabbOf } from './shapes.js';
import { collide, raycastShape } from './collide.js';
import { CAT, ALL } from './body.js';
import { solveJointPosition, solveJointLimit, solveJointMotor, solveJointVelocity } from './joints.js';

export const MAX_SPEED = 80;
export const MAX_SPIN = 60;
const FIGHTER_FRICTION = 0.3;
const SLOP = 0.001;            // 이만큼의 침투는 허용한다 (쉬는 접촉의 떨림 방지)
const BOUNCE_MIN = 0.5;        // 이보다 느리게 부딪히면 튕기지 않는다 (m/s)
const CONTACT_ITERS = 2;       // 서브스텝마다 접촉을 앞뒤로 두 번 푼다 (쌓인 몸의 떨림·기어감 방지)

const sameBodies = (x, j) => (x.a === j.a && x.b === j.b) || (x.a === j.b && x.b === j.a);
const pairKey = (a, b) => (a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id);

export class World {
  constructor({ gravity = -25, substeps = 10 } = {}) {
    this.gravity = gravity;
    this.substeps = substeps;
    this.bodies = [];
    this.joints = [];
    this.ignored = new Set();
    this.contacts = [];          // 마지막 서브스텝의 접촉 묶음 (디버그용)
    this.brokenJoints = [];
  }

  addBody(b) { this.bodies.push(b); return b; }
  removeBody(b) {
    this.bodies = this.bodies.filter((x) => x !== b);
    for (const j of this.joints.filter((j) => j.a === b || j.b === b)) this.removeJoint(j);
  }
  /** 이은 두 몸은 기본으로 서로 충돌하지 않는다 (j.collide가 참이면 충돌). */
  addJoint(j) {
    this.joints.push(j);
    if (!j.collide) this.ignorePair(j.a, j.b);
    return j;
  }
  removeJoint(j) {
    this.joints = this.joints.filter((x) => x !== j);
    if (!j.collide && !this.joints.some((x) => !x.collide && sameBodies(x, j))) this.unignorePair(j.a, j.b);
  }
  ignorePair(a, b) { this.ignored.add(pairKey(a, b)); }
  unignorePair(a, b) { this.ignored.delete(pairKey(a, b)); }

  canCollide(a, b) {
    if (a.isStatic && b.isStatic) return false;
    if (a.group !== 0 && a.group === b.group) return false;
    if (!(a.category & b.mask) || !(b.category & a.mask)) return false;
    if (this.ignored.size && this.ignored.has(pairKey(a, b))) return false;
    return true;
  }

  /** 넓은 단계: 프레임 동안 만날 수 있는 쌍. */
  broadphase(dt) {
    const boxes = this.bodies.map((b) => {
      const bb = aabbOf(b.shape, b.x, b.y, b.angle);
      const m = Math.hypot(b.vx, b.vy) * dt + 0.1;
      return { minX: bb.minX - m, minY: bb.minY - m, maxX: bb.maxX + m, maxY: bb.maxY + m };
    });
    const pairs = [];
    const n = this.bodies.length;
    for (let i = 0; i < n; i++) {
      const A = boxes[i];
      if (!Number.isFinite(A.minX + A.minY + A.maxX + A.maxY)) continue;   // NaN 몸은 아무와도 짝짓지 않는다
      for (let k = i + 1; k < n; k++) {
        const B = boxes[k];
        if (!Number.isFinite(B.minX + B.minY + B.maxX + B.maxY)) continue;
        if (A.maxX < B.minX || B.maxX < A.minX || A.maxY < B.minY || B.maxY < A.minY) continue;
        const a = this.bodies[i], b = this.bodies[k];
        if (this.canCollide(a, b)) pairs.push([a, b]);
      }
    }
    return pairs;
  }

  /**
   * 한쪽 통과 발판: 위에서 내려온 몸만 받는다. ny는 발판→몸 법선의 y. 참이면 접촉을 버린다.
   * 올라가는 중인 몸은 늘 통과한다 — 바닥이 윗면 바로 아래(허용치 안)에 왔을 때 받아 버리면
   * 부위마다 차례로 위로 밀려나 엘리베이터처럼 몸을 쏘아 올린다.
   */
  passesOneWay(platform, body, ny) {
    if (body.dropThrough) return true;
    if (ny < 0.7) return true;
    if (body.vy - platform.vy > 0.5) return true;
    const top = platform.y + (platform.shape.type === 'box' ? platform.shape.hh : 0);
    const prevBottom = aabbOf(body.shape, body.px, body.py, body.pa).minY;
    return prevBottom < top - 0.05;
  }

  /** 쌍마다 접촉 묶음(매니폴드)을 만든다. */
  makeManifolds(pairs) {
    const out = [];
    for (const [a, b] of pairs) {
      const points = [];
      for (const k of collide(a, b)) {
        if (a.oneWay && this.passesOneWay(a, b, k.ny)) continue;
        if (b.oneWay && this.passesOneWay(b, a, -k.ny)) continue;
        points.push({
          nx: k.nx, ny: k.ny,
          la: toLocal(a, k.ax, k.ay), lb: toLocal(b, k.bx, k.by),   // 각 몸의 국소 접촉점
          vn0: relNormalVel(a, b, k), lambda: 0,
        });
      }
      if (!points.length) continue;
      const both = a.category === CAT.FIGHTER && b.category === CAT.FIGHTER;
      out.push({
        a, b, points, lambdaN: 0,
        friction: both ? FIGHTER_FRICTION : Math.sqrt(a.friction * b.friction),
        restitution: Math.max(a.restitution, b.restitution),
      });
    }
    return out;
  }

  /**
   * 한 프레임 진행. hooks.preSubstep(h)는 적분 전에 외력을 쌓는 곳,
   * hooks.postSubstep(h)는 속도 풀이 뒤(타격 판정 등).
   * 반환: 비정상 값(NaN·무한대)이 생긴 강체 목록.
   */
  step(dt, hooks = {}) {
    const n = this.substeps, h = dt / n;
    const pairs = this.broadphase(dt);
    const dyn = this.bodies.filter((b) => !b.isStatic);
    const g = this.gravity;

    for (let s = 0; s < n; s++) {
      if (hooks.preSubstep) hooks.preSubstep(h);
      for (const b of dyn) {
        b.px = b.x; b.py = b.y; b.pa = b.angle;
        b.vx += h * b.fx * b.invMass;
        b.vy += h * (g * b.gravityScale + b.fy * b.invMass);
        b.w += h * b.torque * b.invI;
        b.fx = 0; b.fy = 0; b.torque = 0;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
        if (b.w > MAX_SPIN) b.w = MAX_SPIN; else if (b.w < -MAX_SPIN) b.w = -MAX_SPIN;
        b.x += h * b.vx; b.y += h * b.vy; b.angle += h * b.w;
      }

      for (const j of this.joints) { j.lambdaMotor = 0; solveJointPosition(j); }
      for (const j of this.joints) solveJointLimit(j, h);
      for (const j of this.joints) solveJointMotor(j, h);

      const manifolds = this.makeManifolds(pairs);
      // 순서 편향을 줄이려고 번갈아 앞뒤로 푼다
      for (let it = 0; it < CONTACT_ITERS; it++) {
        if ((s + it) & 1) for (let i = manifolds.length - 1; i >= 0; i--) solveManifoldPosition(manifolds[i]);
        else for (const m of manifolds) solveManifoldPosition(m);
      }

      for (const b of dyn) {
        b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h; b.w = (b.angle - b.pa) / h;
      }
      for (const m of manifolds) solveManifoldVelocity(m, h);
      for (const j of this.joints) solveJointVelocity(j, h);

      this.contacts = manifolds;
      if (hooks.postSubstep) hooks.postSubstep(h);
    }

    const broken = this.joints.filter((j) => j.broken);
    for (const j of broken) this.removeJoint(j);
    this.brokenJoints = broken;

    return dyn.filter((b) => !(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.angle)
      && Number.isFinite(b.vx) && Number.isFinite(b.vy) && Number.isFinite(b.w)));
  }

  /** 가장 가까운 맞은 점. filter(body, hit)가 거짓이면 그 몸은 건너뛴다. */
  raycast(ox, oy, dx, dy, maxDist, mask = ALL, filter = null) {
    const l = Math.hypot(dx, dy);
    dx /= l; dy /= l;
    let best = null;
    for (const b of this.bodies) {
      if (!(b.category & mask)) continue;
      const hit = raycastShape(b, ox, oy, dx, dy, maxDist);
      if (!hit || (best && hit.t >= best.dist)) continue;
      const res = { body: b, dist: hit.t, x: ox + dx * hit.t, y: oy + dy * hit.t, nx: hit.nx, ny: hit.ny };
      if (filter && !filter(b, res)) continue;
      best = res;
    }
    return best;
  }

  /** 자세에 놓인 모양과 겹치는 강체들. */
  queryShape(shape, x, y, angle, mask = ALL, filter = null) {
    const probe = { shape, x, y, angle };
    const out = [];
    for (const b of this.bodies) {
      if (!(b.category & mask)) continue;
      if (filter && !filter(b)) continue;
      if (collide(probe, b).length) out.push(b);
    }
    return out;
  }
}

function toLocal(b, wx, wy) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const dx = wx - b.x, dy = wy - b.y;
  return { x: c * dx + s * dy, y: -s * dx + c * dy };
}

function at(b, l, x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x + c * l.x - s * l.y, y: y + s * l.x + c * l.y };
}

// B의 속도 − A의 속도, 법선 성분 (음수면 다가오는 중)
function relNormalVel(a, b, k) {
  const vax = a.vx - a.w * (k.ay - a.y), vay = a.vy + a.w * (k.ax - a.x);
  const vbx = b.vx - b.w * (k.by - b.y), vby = b.vy + b.w * (k.bx - b.x);
  return (vbx - vax) * k.nx + (vby - vay) * k.ny;
}

/** 접촉점 하나의 현재 상태: 깊이(허용치를 뺀 것)와 팔 벡터. */
function pointState(a, b, p) {
  const pa = at(a, p.la, a.x, a.y, a.angle), pb = at(b, p.lb, b.x, b.y, b.angle);
  const rax = pa.x - a.x, ray = pa.y - a.y, rbx = pb.x - b.x, rby = pb.y - b.y;
  return {
    depth: (pa.x - pb.x) * p.nx + (pa.y - pb.y) * p.ny - SLOP,
    rax, ray, rbx, rby,
    cra: rax * p.ny - ray * p.nx, crb: rbx * p.ny - rby * p.nx,
  };
}

/** 방향 (nx, ny)로 크기 l의 위치 보정: a는 −, b는 + 쪽으로. 정적 몸은 건드리지 않는다(NaN × 0 = NaN). */
function pushPair(a, b, st, nx, ny, l) {
  const px = nx * l, py = ny * l;
  if (!a.isStatic) { a.x -= px * a.invMass; a.y -= py * a.invMass; a.angle -= a.invI * (st.rax * py - st.ray * px); }
  if (!b.isStatic) { b.x += px * b.invMass; b.y += py * b.invMass; b.angle += b.invI * (st.rbx * py - st.rby * px); }
}

function solvePointAlone(m, p) {
  const { a, b } = m;
  const st = pointState(a, b, p);
  if (st.depth <= 0) return;
  const w = a.invMass + a.invI * st.cra * st.cra + b.invMass + b.invI * st.crb * st.crb;
  if (w <= 0) return;
  const l = st.depth / w;
  p.lambda += l; m.lambdaN += l;
  pushPair(a, b, st, p.nx, p.ny, l);
}

/** 위치 단계: 침투를 없애고(점 두 개면 2×2로 동시에) 정지 마찰을 건다. */
function solveManifoldPosition(m) {
  const { a, b, points } = m;
  if (points.length === 2) {
    const [p1, p2] = points;
    const s1 = pointState(a, b, p1), s2 = pointState(a, b, p2);
    let done = false;
    if (s1.depth > 0 && s2.depth > 0) {
      const nn = p1.nx * p2.nx + p1.ny * p2.ny;
      const k11 = a.invMass + b.invMass + a.invI * s1.cra * s1.cra + b.invI * s1.crb * s1.crb;
      const k22 = a.invMass + b.invMass + a.invI * s2.cra * s2.cra + b.invI * s2.crb * s2.crb;
      const k12 = (a.invMass + b.invMass) * nn + a.invI * s1.cra * s2.cra + b.invI * s1.crb * s2.crb;
      const det = k11 * k22 - k12 * k12;
      // 조건수가 나쁘면(두 점이 사실상 한 점) 블록으로 풀지 않는다 — Box2D의 상한 1000
      if (k11 * k11 < 1000 * det) {
        const l1 = (k22 * s1.depth - k12 * s2.depth) / det;
        const l2 = (k11 * s2.depth - k12 * s1.depth) / det;
        if (l1 >= 0 && l2 >= 0) {
          p1.lambda += l1; p2.lambda += l2; m.lambdaN += l1 + l2;
          pushPair(a, b, s1, p1.nx, p1.ny, l1);
          pushPair(a, b, s2, p2.nx, p2.ny, l2);
          done = true;
        }
      }
    }
    if (!done) {
      // 동시에 풀 수 없으면 깊은 점부터 하나씩
      if (s2.depth > s1.depth) { solvePointAlone(m, p2); solvePointAlone(m, p1); }
      else { solvePointAlone(m, p1); solvePointAlone(m, p2); }
    }
  } else {
    for (const p of points) solvePointAlone(m, p);
  }
  staticFriction(m);
}

/** 접촉점들의 평균(법선 λ 가중)을 마찰 기준점으로 쓴다. */
function frictionAnchor(m) {
  let sx = 0, sy = 0, tx = 0, ty = 0, nx = 0, ny = 0, wsum = 0;
  for (const p of m.points) {
    const w = p.lambda > 0 ? p.lambda : 0;
    sx += p.la.x * w; sy += p.la.y * w; tx += p.lb.x * w; ty += p.lb.y * w;
    nx += p.nx * w; ny += p.ny * w; wsum += w;
  }
  if (wsum <= 0) return null;
  const nl = Math.hypot(nx, ny);
  if (nl < 1e-12) return null;
  return { la: { x: sx / wsum, y: sy / wsum }, lb: { x: tx / wsum, y: ty / wsum }, nx: nx / nl, ny: ny / nl };
}

/** 정지 마찰: 이번 서브스텝 동안 기준점이 미끄러진 접선 변위를 되돌린다. */
function staticFriction(m) {
  if (m.lambdaN <= 0) return;
  const { a, b } = m;
  const f = frictionAnchor(m);
  if (!f) return;
  const pa2 = at(a, f.la, a.x, a.y, a.angle), pb2 = at(b, f.lb, b.x, b.y, b.angle);
  const pa0 = at(a, f.la, a.px, a.py, a.pa), pb0 = at(b, f.lb, b.px, b.py, b.pa);
  let dx = (pa2.x - pa0.x) - (pb2.x - pb0.x), dy = (pa2.y - pa0.y) - (pb2.y - pb0.y);
  const dn = dx * f.nx + dy * f.ny;
  dx -= dn * f.nx; dy -= dn * f.ny;
  const d = Math.hypot(dx, dy);
  if (d < 1e-12) return;
  const tx = dx / d, ty = dy / d;
  const st = { rax: pa2.x - a.x, ray: pa2.y - a.y, rbx: pb2.x - b.x, rby: pb2.y - b.y };
  const cta = st.rax * ty - st.ray * tx, ctb = st.rbx * ty - st.rby * tx;
  const wt = a.invMass + a.invI * cta * cta + b.invMass + b.invI * ctb * ctb;
  if (wt <= 0) return;
  const lt = d / wt;
  if (lt > m.friction * m.lambdaN) return;      // 정지 마찰 한계를 넘으면 동마찰이 맡는다
  // a의 점이 b의 점보다 (dx, dy)만큼 더 갔다: a를 −t, b를 +t 쪽으로
  pushPair(a, b, st, tx, ty, lt);
}

// b의 속도 − a의 속도 (접촉점에서)
function relVel(a, b, st) {
  return {
    x: (b.vx - b.w * st.rby) - (a.vx - a.w * st.ray),
    y: (b.vy + b.w * st.rbx) - (a.vy + a.w * st.rax),
  };
}

/** 방향 (dx, dy)로 상대 속도(b − a)를 dv만큼 바꾸는 충격량. */
function applyVel(a, b, st, dx, dy, dv) {
  const cra = st.rax * dy - st.ray * dx, crb = st.rbx * dy - st.rby * dx;
  const w = a.invMass + a.invI * cra * cra + b.invMass + b.invI * crb * crb;
  if (w <= 0) return;
  const p = dv / w, px = dx * p, py = dy * p;
  if (!a.isStatic) { a.vx -= px * a.invMass; a.vy -= py * a.invMass; a.w -= a.invI * (st.rax * py - st.ray * px); }
  if (!b.isStatic) { b.vx += px * b.invMass; b.vy += py * b.invMass; b.w += b.invI * (st.rbx * py - st.rby * px); }
}

/**
 * 속도 단계: 동마찰(기준점 하나)과 반발.
 * 반발은 실제로 부딪힌 접촉(BOUNCE_MIN 이상)에만 건다. 쉬는 접촉에 점마다 속도를 맞추면
 * 차례대로 푸는 탓에 회전 에너지가 조금씩 쌓여 쌓인 상자가 결국 무너진다.
 */
function solveManifoldVelocity(m, h) {
  if (m.lambdaN <= 0) return;
  const { a, b } = m;
  const f = frictionAnchor(m);
  if (f) {
    const pa = at(a, f.la, a.x, a.y, a.angle);
    const st = { rax: pa.x - a.x, ray: pa.y - a.y, rbx: pa.x - b.x, rby: pa.y - b.y };
    const v = relVel(a, b, st);
    const vn = v.x * f.nx + v.y * f.ny;
    const tvx = v.x - vn * f.nx, tvy = v.y - vn * f.ny;
    const vt = Math.hypot(tvx, tvy);
    if (vt > 1e-9) {
      // 법선 충격량은 λn/h. 마찰 충격량은 그 μ배를 넘지 못한다 → 속도 변화 상한 = μ·λn·w_t / h
      const tx = tvx / vt, ty = tvy / vt;
      const cta = st.rax * ty - st.ray * tx, ctb = st.rbx * ty - st.rby * tx;
      const wt = a.invMass + a.invI * cta * cta + b.invMass + b.invI * ctb * ctb;
      const dv = Math.min((m.friction * m.lambdaN * wt) / h, vt);
      applyVel(a, b, st, tx, ty, -dv);
    }
  }
  if (m.restitution <= 0) return;
  for (const p of m.points) {
    if (p.lambda <= 0 || p.vn0 > -BOUNCE_MIN) continue;
    const pa = at(a, p.la, a.x, a.y, a.angle);
    const st = { rax: pa.x - a.x, ray: pa.y - a.y, rbx: pa.x - b.x, rby: pa.y - b.y };
    const v = relVel(a, b, st);
    const vn = v.x * p.nx + v.y * p.ny;
    const dv = -m.restitution * p.vn0 - vn;
    if (dv > 0) applyVel(a, b, st, p.nx, p.ny, dv);
  }
}
