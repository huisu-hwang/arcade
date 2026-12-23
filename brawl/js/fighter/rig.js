/* 파이터의 몸: 강체 11개 + 관절 10개. 각도 0이면 모든 부위가 세로로 선다(차렷).
 * 팔다리는 앞(F, 카메라 쪽)과 뒤(B). 포즈 각도는 "앞보기 공간"(양수 = 바라보는 쪽 앞·위로)이다. */
import { createBody, CAT, ALL } from '../physics/body.js';
import { circle, capsule } from '../physics/shapes.js';
import { createJoint } from '../physics/joints.js';
import { deg } from '../physics/vec.js';

/** 기준 체격(번쩍, 키 약 1.75m, 80kg). half는 캡슐 반길이(중심 간 길이의 절반). */
export const BASE = {
  head: { r: 0.16, mass: 5 },
  chest: { half: 0.18, r: 0.15, mass: 25 },
  pelvis: { half: 0.07, r: 0.14, mass: 15 },
  uarm: { half: 0.14, r: 0.07, mass: 2.5 },
  larm: { half: 0.13, r: 0.06, mass: 2 },
  thigh: { half: 0.19, r: 0.09, mass: 8 },
  shin: { half: 0.19, r: 0.08, mass: 5 },
};

export const PART_NAMES = ['head', 'chest', 'pelvis', 'uarmF', 'larmF', 'uarmB', 'larmB', 'thighF', 'shinF', 'thighB', 'shinB'];

/**
 * 관절: [이름, 부모, 자식, 제한(도, 앞보기 공간), dir, 토크 종류].
 * dir: 아래로 매달린 부위(팔·다리)는 앞으로 돌림 = 반시계(+1),
 *      위로 선 부위(가슴·머리)는 앞으로 기울임 = 시계(−1). (오른쪽을 볼 때)
 */
export const JOINT_DEFS = [
  ['neck', 'chest', 'head', [-30, 40], -1, 'neck'],
  ['waist', 'pelvis', 'chest', [-25, 60], -1, 'waist'],
  ['shF', 'chest', 'uarmF', [-80, 200], 1, 'sh'],
  ['shB', 'chest', 'uarmB', [-80, 200], 1, 'sh'],
  ['elF', 'uarmF', 'larmF', [0, 150], 1, 'el'],
  ['elB', 'uarmB', 'larmB', [0, 150], 1, 'el'],
  ['hipF', 'pelvis', 'thighF', [-40, 130], 1, 'hip'],
  ['hipB', 'pelvis', 'thighB', [-40, 130], 1, 'hip'],
  ['knF', 'thighF', 'shinF', [-150, 0], 1, 'kn'],
  ['knB', 'thighB', 'shinB', [-150, 0], 1, 'kn'],
];

/** 체격 배율을 적용한 치수. build: {size, limb, thick, mass}. */
export function dimsOf(build) {
  const { size = 1, limb = 1, thick = 1, mass = 1 } = build;
  const d = {};
  for (const [k, v] of Object.entries(BASE)) {
    const isLimb = k === 'uarm' || k === 'larm' || k === 'thigh' || k === 'shin';
    d[k] = {
      half: v.half !== undefined ? v.half * size * (isLimb ? limb : 1) : undefined,
      r: v.r * size * thick,
      mass: v.mass * mass,
    };
  }
  return d;
}

/** 다리를 폈을 때 골반 중심 높이(발바닥 기준). */
export function straightPelvisHeight(d) {
  return d.shin.r + 2 * d.shin.half + 2 * d.thigh.half + d.pelvis.half;
}

/**
 * 세계에 몸을 만든다. (x, groundY): 발바닥이 닿는 지점.
 * 반환: { parts, joints, defs, dims, standHeight, totalMass, iUpper, iLower }
 */
export function buildRig(world, build, x, groundY, group, standRatio) {
  const d = dimsOf(build);
  const opts = (shape, mass, y, name) => createBody({
    shape, mass, x, y, angle: 0, friction: 0.8, restitution: 0.1,
    category: CAT.FIGHTER, mask: ALL, group, data: { part: name },
  });

  // 발바닥에서 위로 쌓는다
  const shinY = groundY + d.shin.r + d.shin.half;
  const kneeY = shinY + d.shin.half;
  const thighY = kneeY + d.thigh.half;
  const hipY = thighY + d.thigh.half;
  const pelvisY = hipY + d.pelvis.half;
  const waistY = pelvisY + d.pelvis.half;
  const chestY = waistY + d.chest.half;
  const neckY = chestY + d.chest.half;
  const headY = neckY + d.head.r * 0.85;
  const shoulderY = neckY - 0.3 * d.chest.r;
  const uarmY = shoulderY - d.uarm.half;
  const elbowY = uarmY - d.uarm.half;
  const larmY = elbowY - d.larm.half;

  const P = {
    head: opts(circle(d.head.r), d.head.mass, headY, 'head'),
    chest: opts(capsule(d.chest.half, d.chest.r), d.chest.mass, chestY, 'chest'),
    pelvis: opts(capsule(d.pelvis.half, d.pelvis.r), d.pelvis.mass, pelvisY, 'pelvis'),
  };
  for (const s of ['F', 'B']) {
    P['uarm' + s] = opts(capsule(d.uarm.half, d.uarm.r), d.uarm.mass, uarmY, 'uarm' + s);
    P['larm' + s] = opts(capsule(d.larm.half, d.larm.r), d.larm.mass, larmY, 'larm' + s);
    P['thigh' + s] = opts(capsule(d.thigh.half, d.thigh.r), d.thigh.mass, thighY, 'thigh' + s);
    P['shin' + s] = opts(capsule(d.shin.half, d.shin.r), d.shin.mass, shinY, 'shin' + s);
  }
  for (const n of PART_NAMES) world.addBody(P[n]);

  const jointY = { neck: neckY, waist: waistY, shF: shoulderY, shB: shoulderY, elF: elbowY, elB: elbowY,
    hipF: hipY, hipB: hipY, knF: kneeY, knB: kneeY };
  const J = {};
  for (const [name, pa, ch, lim] of JOINT_DEFS) {
    const a = P[pa], b = P[ch], y = jointY[name];
    J[name] = world.addJoint(createJoint(a, b, { x: 0, y: y - a.y }, { x: 0, y: y - b.y }, {
      ref: 0, limit: { lo: deg(lim[0]), hi: deg(lim[1]) },
    }));
    J[name].baseA = { x: 0, y: y - a.y };       // 팔다리를 늘일 때(필살기) 기준이 되는 원래 앵커
    J[name].baseB = { x: 0, y: y - b.y };
  }

  const totalMass = PART_NAMES.reduce((s, n) => s + P[n].mass, 0);
  // 균형 토크에 쓰는 유효 관성: 윗몸(가슴 기준), 아랫몸(골반 기준)
  const about = (c, names) => names.reduce((s, n) => s + P[n].inertia + P[n].mass * (P[n].y - c.y) ** 2, 0);
  const iUpper = about(P.chest, ['chest', 'head', 'uarmF', 'larmF', 'uarmB', 'larmB']);
  const iLower = about(P.pelvis, ['pelvis', 'thighF', 'shinF', 'thighB', 'shinB']);

  return {
    parts: P, joints: J, dims: d,
    standHeight: straightPelvisHeight(d) * standRatio,
    totalMass, iUpper, iLower,
  };
}

/** 바라보는 방향에 맞춰 관절 제한을 거울로 바꾼다. f: +1 오른쪽, −1 왼쪽. */
export function applyFacingLimits(rig, f) {
  for (const [name, , , lim, dir] of JOINT_DEFS) {
    const s = f * dir;
    const lo = deg(lim[0]), hi = deg(lim[1]);
    rig.joints[name].limit = s > 0 ? { lo, hi } : { lo: -hi, hi: -lo };
  }
}

/** 앞보기 공간 각도(도) → 세계 상대각(라디안). */
export function toWorldAngle(name, f, degValue) {
  const dir = JOINT_DEFS.find((j) => j[0] === name)[4];
  return f * dir * deg(degValue);
}
