/* 강체. 질량 0이면 정적이다(역질량·역관성 0). */
import { inertiaOf } from './shapes.js';

export const CAT = { WORLD: 1, FIGHTER: 2, ITEM: 4, PROJECTILE: 8 };
export const ALL = 0xffff;

let nextId = 1;

export function createBody({
  shape, x = 0, y = 0, angle = 0, mass = 0,
  friction = 0.8, restitution = 0.1,
  category = CAT.WORLD, mask = ALL, group = 0,
  oneWay = false, gravityScale = 1, data = null,
}) {
  const isStatic = !(mass > 0);
  const inertia = isStatic ? 0 : inertiaOf(shape, mass);
  return {
    id: nextId++, shape,
    x, y, angle, vx: 0, vy: 0, w: 0,
    px: x, py: y, pa: angle,          // 서브스텝 시작 자세 (XPBD 속도 계산용)
    rx: x, ry: y, ra: angle,          // 프레임 시작 자세 (렌더 보간용)
    fx: 0, fy: 0, torque: 0,          // 이번 서브스텝에 쌓인 외력
    mass: isStatic ? 0 : mass, inertia,
    invMass: isStatic ? 0 : 1 / mass, invI: isStatic ? 0 : 1 / inertia,
    isStatic, friction, restitution, category, mask, group, oneWay, gravityScale,
    dropThrough: false,               // 참이면 한쪽 통과 발판을 무시한다
    data,
  };
}

export function localToWorld(b, lx, ly) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return { x: b.x + c * lx - s * ly, y: b.y + s * lx + c * ly };
}

export function worldToLocal(b, wx, wy) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const dx = wx - b.x, dy = wy - b.y;
  return { x: c * dx + s * dy, y: -s * dx + c * dy };
}

/** 세계 점 (wx, wy)에서 강체의 속도. */
export function pointVelocity(b, wx, wy) {
  return { x: b.vx - b.w * (wy - b.y), y: b.vy + b.w * (wx - b.x) };
}

/** 질량을 가진 강체를 다시 잰다(길이·질량을 바꾼 뒤). */
export function setMass(b, mass) {
  b.mass = mass;
  b.inertia = inertiaOf(b.shape, mass);
  b.invMass = 1 / mass;
  b.invI = 1 / b.inertia;
}
