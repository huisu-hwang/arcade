/* 액티브 래그돌 제어: 관절 모터 목표 설정(프레임마다)과 보조 힘(서브스텝마다).
 * 보조 힘은 모두 통제도 c를 곱한다. c=0이면 완전히 흐물거린다. */
import { TUNING } from '../tuning.js';
import { wrapAngle, clamp, deg } from '../physics/vec.js';
import { JOINT_DEFS, toWorldAngle } from './rig.js';
import { relAngle } from '../physics/joints.js';
import { moveSubstep } from './skills.js';

/** 포즈를 관절 모터 목표로. stiff: 0~1 기술이 정한 모터 세기. */
export function setMotors(f, pose, stiff = 1) {
  const T = TUNING.motor;
  const strength = Math.max(f.c, T.minStrength) * f.char.motor * stiff;
  const torqueScale = f.char.build.mass * f.char.build.size;
  // 착지 직후엔 다리를 부드럽게: 접힌 무릎이 용수철처럼 튕겨 다시 뜨는 것을 막는다
  const legSoft = f.landSoftT > 0 ? T.landSoft : 1;
  const relaxed = f.state !== 'move';
  for (const [name, , , , , kind] of JOINT_DEFS) {
    const j = f.rig.joints[name];
    const s = strength * (kind === 'hip' || kind === 'kn' ? legSoft : 1) * (relaxed ? T.relax[kind] : 1);
    j.motor.on = true;
    j.motor.target = toWorldAngle(name, f.facing, pose[name]);
    j.motor.compliance = T.compliance / Math.max(s, 1e-3);
    j.motor.maxTorque = T.torque[kind] * torqueScale * s;
    j.damping = T.limpDamping + (T.damping - T.limpDamping) * f.c;
    j.limitCompliance = f.turnT > 0 ? 2e-3 : 0;      // 돌아선 직후엔 제한을 부드럽게 (무릎 튕김 방지)
    // 제한 밖에 멀리 벗어난 관절은 근육 힘만큼만 되돌린다: 큰 어긋남을 한 번에 되돌리면 몸이 튕겨 날아간다
    // (착지 순간 돌아서면 공중 자세로 접힌 무릎이 뒤집힌 제한 밖에 남고, 착지 충격에 더 꺾인다)
    j.limitMaxTorque = limitGap(j) > T.limitSnap ? T.torque[kind] * torqueScale : Infinity;
  }
}

/** 관절이 제한 밖으로 벗어난 크기 (rad, 안이면 0). */
function limitGap(j) {
  if (!j.limit) return 0;
  const phi = relAngle(j);
  return phi < j.limit.lo ? j.limit.lo - phi : phi > j.limit.hi ? phi - j.limit.hi : 0;
}

/** 서브스텝마다: 균형 토크, 버팀, 이동, 빨리 떨어지기, 기술 힘. */
export function applyAssists(f) {
  const P = f.rig.parts;
  const M = f.rig.totalMass;
  const g = Math.abs(TUNING.gravity);
  const c = f.c;

  if (c > 0) {
    // 1. 균형: 가슴과 골반을 목표 각으로
    const U = TUNING.upright;
    const cap = U.maxTorqueRatio * M * g * 0.5;
    const upright = (body, I, target) => {
      const err = wrapAngle(target - body.angle);
      const t = I * (U.wn * U.wn * err - 2 * U.zeta * U.wn * body.w);
      body.torque += clamp(t, -cap, cap) * c;
    };
    if (!f.spinning) {                                  // 회오리처럼 몸을 굴리는 동안엔 세우지 않는다
      upright(P.chest, f.rig.iUpper, -f.facing * deg(f.lean));
      upright(P.pelvis, f.rig.iLower, 0);
    }

    // 2. 버팀: 골반을 서기높이로 받친다
    if (f.grounded) {
      const S = TUNING.support;
      const err = f.rig.standHeight * f.heightScale - f.groundDist;
      let F = M * (0.9 * g + S.wn * S.wn * err - 2 * S.zeta * S.wn * P.pelvis.vy);
      F = clamp(F, 0, S.maxForceRatio * M * g);
      P.pelvis.fy += F * c;
    }

    // 3. 이동: 목표 속도로 (공중에서 입력이 없으면 힘을 주지 않는다)
    if (!f.noLocomotion && (f.grounded || f.intentX !== 0)) {
      const Mv = TUNING.move;
      const vx = (P.pelvis.vx * P.pelvis.mass + P.chest.vx * P.chest.mass) / (P.pelvis.mass + P.chest.mass);
      const amax = f.grounded ? Mv.groundAccel : Mv.airAccel;
      const a = clamp(Mv.k * (f.intentX * f.walkSpeed - vx), -amax, amax) * c;
      const share = M / (P.pelvis.mass + P.chest.mass);
      P.pelvis.fx += a * P.pelvis.mass * share;
      P.chest.fx += a * P.chest.mass * share;
    }
  }

  // 4. 빨리 떨어지기: 몸 전체에 같은 가속
  if (f.fastFall) for (const b of f.partList) b.fy -= TUNING.fastFall * b.mass;

  // 5. 기술 힘 (앞보기 공간 가속도 → 세계)
  for (const fo of f.moveForces) {
    const body = P[fo.on];
    body.fx += f.facing * fo.accel[0] * M;
    body.fy += fo.accel[1] * M;
  }

  // 6. 필살기 장치 (몸통 굴리기, 로켓)
  moveSubstep(f);
}
