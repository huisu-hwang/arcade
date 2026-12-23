/* 포즈: 관절 → 목표 각(도, 앞보기 공간) + lean(상체 기울기 목표, 도, 앞으로 +)
 * + height(버팀이 받치는 골반 높이, 서기높이 배율. 웅크리면 1보다 작다).
 * 빠진 관절은 idle 값을 쓴다. 이름 있는 포즈는 여기, 캐릭터만의 포즈는 기술 데이터에 객체로 직접 적는다. */
import { TUNING } from '../tuning.js';

export const JOINT_KEYS = ['neck', 'waist', 'shF', 'shB', 'elF', 'elB', 'hipF', 'hipB', 'knF', 'knB'];

export const POSES = {
  idle: { neck: -5, waist: 8, shF: 22, elF: 55, shB: 12, elB: 45, hipF: 18, knF: -22, hipB: -6, knB: -14, lean: 4, height: 1 },
  air: { neck: 0, waist: 6, shF: 70, elF: 50, shB: 50, elB: 60, hipF: 45, knF: -70, hipB: 5, knB: -45, lean: 0 },
  // 일반 공격용
  guard: { shF: 60, elF: 120, shB: 50, elB: 125, lean: 6 },
  jabOut: { shF: 92, elF: 4, shB: 30, elB: 115, waist: 12, lean: 10 },
  windup: { shF: 35, elF: 135, shB: 40, elB: 100, waist: -5, lean: -4 },
  straightOut: { shF: 95, elF: 0, shB: 0, elB: 90, waist: 25, lean: 22, hipF: 40, knF: -35, hipB: -18, knB: -10 },
  crouchLow: { shF: 10, elF: 130, waist: 20, lean: 6, hipF: 60, knF: -80, hipB: 30, knB: -70, height: 0.8 },
  uppercutHigh: { shF: 175, elF: 15, shB: 20, elB: 90, waist: -10, lean: -8, hipF: 15, knF: -10, hipB: -10, knB: -5, height: 1.05 },
  sweepWind: { hipF: 70, knF: -120, hipB: 60, knB: -120, waist: 30, lean: 25, shF: 40, elF: 90, height: 0.6 },
  sweepOut: { hipF: 85, knF: -5, hipB: 70, knB: -130, waist: 35, lean: 30, shF: -20, elF: 40, shB: 60, elB: 60, height: 0.55 },
};

/** 이름 또는 객체 포즈를 idle로 채운 완전한 포즈로. */
export function resolvePose(p) {
  const src = typeof p === 'string' ? POSES[p] : p;
  if (!src) throw new Error('모르는 포즈: ' + p);
  const out = { ...POSES.idle, ...src };
  return out;
}

/** 서 있을 때 천천히 흔들리는 포즈. t: 초. */
export function swayPose(t) {
  const S = TUNING.sway;
  const s = Math.sin(t * S.freq * 2 * Math.PI);
  const base = POSES.idle;
  return { ...base, lean: base.lean + S.amp * s, waist: base.waist + S.amp * 0.6 * s, height: 1 + S.bob * Math.sin(t * S.freq * 4 * Math.PI) };
}

/** 걷기 사이클 포즈. phase: 라디안, amt: 0~1 (서 있음 ↔ 걷기 섞기), t: 초(서 있을 때 흔들림). */
export function walkPose(phase, amt, t = 0) {
  const w = TUNING.walk;
  const s = Math.sin(phase), sb = Math.sin(phase + Math.PI);
  const base = swayPose(t);
  const knee = (ph) => w.kneeBase - w.kneeAmp * Math.max(0, Math.sin(ph + Math.PI / 2));
  const walk = {
    ...base,
    hipF: w.hipAmp * s, hipB: w.hipAmp * sb,
    knF: knee(phase), knB: knee(phase + Math.PI),
    shF: base.shF + w.armAmp * sb, shB: base.shB + w.armAmp * s,
    lean: 10,
    height: 1 - w.bob * Math.abs(Math.cos(phase)),        // 한 걸음마다 한 번 내려앉는다
  };
  return blendPoses(base, walk, amt);
}

export function blendPoses(a, b, t) {
  const out = {};
  for (const k of [...JOINT_KEYS, 'lean', 'height']) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
