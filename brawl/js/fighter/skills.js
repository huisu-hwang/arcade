/* 필살기 장치: 기술 데이터의 특수 필드를 물리에 적용한다.
 *   launch     [{at, vx?, vy?}]          그 프레임에 몸 전체 속도를 맞춘다 (앞보기 공간)
 *   noGravity  [from, to]                 그동안 중력을 끈다
 *   slide      [from, to] | true          그 구간 동안 이동 보조(제동)를 끈다 (돌진이 미끄러지듯 이어지게)
 *   walkable   0~1                        땅에서 기술 중에도 이 비율로 걸을 수 있다
 *   stretch    [{from, to, parts, scale, rampIn, rampOut}]  팔다리를 늘였다 줄인다
 *   grapple    {from, to, parts, scale, rampIn, pull, speed} 손이 무대에 닿으면 붙잡고 그쪽으로 끌려 올라간다
 *   spin       {from, to, w}             몸통을 굴린다 (rad/s, 앞으로 구르기가 +)
 *   rocket     {from, to, accel, tilt}    골반에 추진력 (←→로 tilt도까지 기울임)
 *   projectile {at, part, speed, ...}     손에서 공을 쏜다 (match가 만든다)
 *   specialFall true                      끝나면 착지·피격 전까지 공중 점프·위 필살기 금지 */
import { createJoint } from '../physics/joints.js';
import { setMass, CAT } from '../physics/body.js';
import { circle, aabbOf } from '../physics/shapes.js';
import { clamp } from '../physics/vec.js';

const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

/** 팔다리 길이 배율. 캡슐 반길이와 그 부위에 걸린 관절 앵커를 함께 늘인다. */
export function setLimbScale(f, name, s) {
  const b = f.parts[name];
  if (b.baseHalf === undefined) b.baseHalf = b.shape.halfLen;
  const h = b.baseHalf * s;
  if (Math.abs(h - b.shape.halfLen) < 1e-9) return;
  b.shape.halfLen = h;
  setMass(b, b.mass);                                   // 관성 다시 계산
  for (const j of Object.values(f.rig.joints)) {
    if (j.a === b) j.ay = j.baseA.y * s;
    if (j.b === b) j.by = j.baseB.y * s;
  }
  b.limbScale = s;
}

/** 늘이기 구간의 배율: rampIn 동안 1→scale, 끝나기 rampOut 전부터 scale→1. */
function stretchAt(st, frame) {
  if (frame < st.from || frame >= st.to) return 1;
  const rin = st.rampIn ?? 3, rout = st.rampOut ?? 6;
  if (frame < st.from + rin) return lerp(1, st.scale, (frame - st.from + 1) / rin);
  if (frame >= st.to - rout) return lerp(st.scale, 1, (frame - (st.to - rout) + 1) / rout);
  return st.scale;
}

/** 손 끝(아래팔 캡슐의 먼 끝) 세계 좌표. */
export function handPoint(f, part = 'larmF') {
  const b = f.parts[part];
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const h = b.shape.halfLen;
  return { x: b.x + s * h, y: b.y - c * h };        // 국소 (0, −h)
}

/** 프레임마다(물리 스텝 전): 기술의 특수 필드를 적용한다. */
export function moveFrame(f, events) {
  const run = f.move, def = run.def, fr = run.frame;
  const all = f.partList;

  for (const l of def.launch || []) {
    if (l.at !== fr) continue;
    for (const b of all) {
      if (l.vx !== undefined) b.vx = f.facing * l.vx;
      if (l.vy !== undefined) b.vy = l.vy;
    }
    f.grounded = false;
    f.jumpLockT = Math.max(f.jumpLockT, 0.15);       // 버팀이 다시 땅으로 끌어내리지 않게
  }

  if (def.noGravity) {
    const off = fr >= def.noGravity[0] && fr < def.noGravity[1];
    for (const b of all) b.gravityScale = off ? 0 : 1;
  }

  for (const st of def.stretch || []) {
    const s = stretchAt(st, fr);
    for (const p of st.parts) setLimbScale(f, p, s);
  }

  if (def.grapple) grappleFrame(f, def.grapple, run, events);

  f.spinning = !!(def.spin && fr >= def.spin.from && fr < def.spin.to);
  f.rocketOn = !!(def.rocket && fr >= def.rocket.from && fr < def.rocket.to);
  if (f.rocketOn) {
    if (fr === def.rocket.from) { f.grounded = false; f.jumpLockT = Math.max(f.jumpLockT, 0.2); }
    const feet = f.parts.shinF;
    events.push({ type: 'flame', fighter: f.id, x: feet.x, y: feet.y - feet.shape.halfLen });
  }

  if (def.projectile && def.projectile.at === fr && f.env?.spawnProjectile) {
    const hp = handPoint(f, def.projectile.part || 'larmF');
    f.env.spawnProjectile(f, def.projectile, hp.x + f.facing * 0.15, hp.y);
  }
}

/** 갈고리: 팔을 늘이며 손이 무대에 닿는지 보고, 닿으면 점 관절로 붙잡고 팔을 줄여 끌어올린다. */
function grappleFrame(f, g, run, events) {
  const fr = run.frame;
  const st = run.grapple || (run.grapple = { joint: null, pullT: 0, from: 1, done: false });
  if (st.done) return;
  if (!st.joint) {
    const s = stretchAt({ from: g.from, to: g.to, scale: g.scale, rampIn: g.rampIn ?? 6, rampOut: 6 }, fr);
    for (const p of g.parts) setLimbScale(f, p, s);
    if (fr < g.from || fr >= g.to - 6) return;
    const hp = handPoint(f);
    const hand = f.parts.larmF;
    const hit = f.world.queryShape(circle(hand.shape.r + 0.06), hp.x, hp.y, 0, CAT.WORLD)[0];
    if (!hit) return;
    const c = Math.cos(hit.angle), s2 = Math.sin(hit.angle);
    const dx = hp.x - hit.x, dy = hp.y - hit.y;
    st.body = hit;
    st.local = { x: c * dx + s2 * dy, y: -s2 * dx + c * dy };
    st.joint = f.world.addJoint(createJoint(hand, hit, { x: 0, y: -hand.shape.halfLen }, st.local, { breakDist: 1.2 }));
    st.from = hand.limbScale ?? 1;
    events.push({ type: 'grab', fighter: f.id, x: hp.x, y: hp.y });
    return;
  }
  // 붙잡았다: 몸을 붙잡은 점 쪽으로 끌어당긴다 (팔 길이를 확 줄이면 새총처럼 튕긴다)
  st.pullT++;
  const B = st.body, cb = Math.cos(B.angle), sb = Math.sin(B.angle);
  const ax = B.x + cb * st.local.x - sb * st.local.y, ay = B.y + sb * st.local.x + cb * st.local.y;
  const P = f.parts.pelvis;
  const dx = ax - P.x, dy = ay - P.y, dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(g.speed ?? 9, dist * 6);
  for (const b of f.partList) { b.vx = (dx / dist) * speed; b.vy = (dy / dist) * speed; }
  // 팔은 남은 거리만큼만 늘여 둔다
  const sh = f.parts.uarmF;
  const armBase = 2 * (sh.baseHalf + f.parts.larmF.baseHalf);
  const need = Math.hypot(ax - sh.x, ay - sh.y) / armBase;
  const sc = clamp(need, 1, st.from);
  for (const p of g.parts) setLimbScale(f, p, sc);
  st.joint.ay = -f.parts.larmF.shape.halfLen;          // 손 앵커도 따라 줄인다
  if (dist < 0.9 || P.y > ay - 0.2 || st.pullT >= g.pull || st.joint.broken) {
    st.topY = aabbOf(B.shape, B.x, B.y, B.angle).maxY;          // 붙잡은 것의 윗면 (발판 아랫면을 잡았어도 그 위로)
    releaseGrapple(f, run, true);
  }
}

function releaseGrapple(f, run, boost) {
  const st = run.grapple;
  if (!st) return;
  if (st.joint && !st.joint.broken) f.world.removeJoint(st.joint);
  st.joint = null;
  st.done = true;
  for (const p of ['uarmF', 'larmF']) setLimbScale(f, p, 1);
  if (boost) {
    // 붙잡은 것의 윗면 + 서기높이까지 골반이 오르도록(발이 윗면을 넘게) 띄우고, 붙잡은 쪽으로 밀어 모서리를 넘게 한다
    const rise = Math.max(0, (st.topY ?? f.parts.pelvis.y) + 1.15 * f.rig.standHeight - f.parts.pelvis.y);
    const vy = Math.min(14, Math.max(6, Math.sqrt(2 * 25 * rise)));
    for (const b of f.partList) { b.vy = vy; b.vx = f.facing * 3; }
  }
}

/** 서브스텝마다: 몸통 굴리기, 로켓 추진. */
export function moveSubstep(f) {
  const run = f.move;
  if (!run) return;
  const def = run.def;
  if (f.spinning) {
    const target = -f.facing * def.spin.w;              // 앞으로 구르기 = 오른쪽을 볼 때 시계 방향
    f.parts.chest.torque += f.rig.iUpper * 30 * (target - f.parts.chest.w);
    f.parts.pelvis.torque += f.rig.iLower * 30 * (target - f.parts.pelvis.w);
  }
  if (f.rocketOn) {
    const R = def.rocket;
    const th = (f.stick * R.tilt * Math.PI) / 180;
    const F = f.rig.totalMass * R.accel;
    f.parts.pelvis.fx += Math.sin(th) * F;
    f.parts.pelvis.fy += Math.cos(th) * F;
  }
}

/** 기술이 끝나거나 끊길 때: 늘인 팔다리·중력·갈고리를 원래대로. */
export function endMove(f) {
  if (f.move?.grapple) releaseGrapple(f, f.move, false);
  for (const b of f.partList) {
    b.gravityScale = 1;
    if (b.limbScale !== undefined && b.limbScale !== 1) setLimbScale(f, b.data.part, 1);
  }
  f.spinning = false;
  f.rocketOn = false;
}
