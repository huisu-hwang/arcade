/* 관절: 회전 관절(위치), 각도 제한, 모터, 감쇠. XPBD로 푼다.
 * 상대각 φ = b.angle − a.angle − ref. 연속값이라 접지 않는다(관절은 제한 안에서 움직이므로). */

/**
 * @param a, b      강체
 * @param anchorA   a의 국소 앵커 {x, y}
 * @param anchorB   b의 국소 앵커 {x, y}
 * @param opts.limit    {lo, hi} 라디안 또는 null
 * @param opts.damping  상대 각속도 감쇠(1/s)
 * @param opts.breakDist 이 거리보다 벌어지면 끊는다(m) 또는 null
 * @param opts.collide  true면 이은 두 몸끼리도 충돌한다 (기본 false)
 */
export function createJoint(a, b, anchorA, anchorB, opts = {}) {
  return {
    a, b,
    ax: anchorA.x, ay: anchorA.y, bx: anchorB.x, by: anchorB.y,
    ref: opts.ref ?? b.angle - a.angle,
    limit: opts.limit ?? null,
    limitCompliance: 0,
    limitMaxTorque: Infinity,   // 제한이 한 서브스텝에 쓸 수 있는 토크 상한 (N·m)
    motor: { on: false, target: 0, compliance: 1e-4, maxTorque: Infinity },
    damping: opts.damping ?? 0,
    breakDist: opts.breakDist ?? null,
    collide: opts.collide ?? false,
    broken: false,
    lambdaMotor: 0,
  };
}

export function relAngle(j) { return j.b.angle - j.a.angle - j.ref; }

function anchorWorld(body, lx, ly) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { rx: c * lx - s * ly, ry: s * lx + c * ly };
}

/** 점 위치 제약 (두 앵커를 한 점으로). */
export function solveJointPosition(j) {
  const { a, b } = j;
  const ra = anchorWorld(a, j.ax, j.ay), rb = anchorWorld(b, j.bx, j.by);
  const dx = b.x + rb.rx - (a.x + ra.rx), dy = b.y + rb.ry - (a.y + ra.ry);
  const c = Math.hypot(dx, dy);
  if (c < 1e-12) return;
  if (j.breakDist !== null && c > j.breakDist) { j.broken = true; return; }
  const nx = dx / c, ny = dy / c;                // a의 앵커 → b의 앵커
  const cra = ra.rx * ny - ra.ry * nx, crb = rb.rx * ny - rb.ry * nx;
  const w = a.invMass + a.invI * cra * cra + b.invMass + b.invI * crb * crb;
  if (w <= 0) return;
  const dl = c / w;
  const px = nx * dl, py = ny * dl;
  // a는 +n 쪽으로, b는 −n 쪽으로 (정적 몸은 건드리지 않는다: NaN × 0 = NaN)
  if (!a.isStatic) { a.x += px * a.invMass; a.y += py * a.invMass; a.angle += a.invI * (ra.rx * py - ra.ry * px); }
  if (!b.isStatic) { b.x -= px * b.invMass; b.y -= py * b.invMass; b.angle -= b.invI * (rb.rx * py - rb.ry * px); }
}

/** 각도 제약 C = φ − 목표. 반환값은 이번에 더한 λ. */
function angular(j, C, alphaTilde, lambda, maxLambda) {
  const { a, b } = j;
  const w = a.invI + b.invI;
  if (w <= 0) return 0;
  let dl = (C - alphaTilde * lambda) / (w + alphaTilde);
  if (maxLambda !== Infinity) {
    const nl = Math.max(-maxLambda, Math.min(maxLambda, lambda + dl));
    dl = nl - lambda;
  }
  if (!a.isStatic) a.angle += a.invI * dl;
  if (!b.isStatic) b.angle -= b.invI * dl;
  return dl;
}

export function solveJointLimit(j, h) {
  if (!j.limit) return;
  const phi = relAngle(j);
  const at = j.limitCompliance / (h * h);
  const maxL = j.limitMaxTorque * h * h;
  if (phi < j.limit.lo) angular(j, phi - j.limit.lo, at, 0, maxL);
  else if (phi > j.limit.hi) angular(j, phi - j.limit.hi, at, 0, maxL);
}

/** 모터: 목표 상대각으로 당긴다. 토크 상한은 λ ≤ τ·h² 로 건다. */
export function solveJointMotor(j, h) {
  const m = j.motor;
  if (!m.on) return;
  const at = m.compliance / (h * h);
  const maxL = m.maxTorque * h * h;
  j.lambdaMotor += angular(j, relAngle(j) - m.target, at, j.lambdaMotor, maxL);
}

/** 속도 단계: 상대 각속도 감쇠. */
export function solveJointVelocity(j, h) {
  if (j.damping <= 0) return;
  const { a, b } = j;
  const w = a.invI + b.invI;
  if (w <= 0) return;
  const k = Math.min(h * j.damping, 1);
  const J = (-k * (b.w - a.w)) / w;
  if (!a.isStatic) a.w -= a.invI * J;
  if (!b.isStatic) b.w += b.invI * J;
}
