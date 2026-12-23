/* 튜닝 상수를 한곳에. 시험장 F3 패널이 이 객체를 직접 고친다(숫자만). */

export const TUNING = {
  gravity: -25,          // m/s²
  substeps: 10,

  standRatio: 0.97,      // 서기높이 = 다리를 폈을 때 골반 높이 × 이 값

  upright: { wn: 12, zeta: 0.45, maxTorqueRatio: 3 },     // 상한 = 비율 × M·g·0.5m. 약하고 덜 감쇠할수록 상체가 출렁인다
  support: { wn: 10, zeta: 0.8, maxForceRatio: 2.5, probe: 0.15 },
  move: { k: 12, groundAccel: 45, airAccel: 18 },

  motor: {
    compliance: 2e-4,    // 세기 1일 때 순응도 (rad/N·m)
    damping: 6,          // 통제도 1일 때 관절 감쇠 (1/s) — 낮을수록 출렁임이 오래 남는다
    limpDamping: 0.6,    // 통제도 0일 때
    minStrength: 0.05,   // 경직 중에도 남는 모터 세기
    landSoft: 0.2,       // 착지 직후 다리 모터 세기 배율
    torque: { neck: 80, waist: 600, sh: 200, el: 120, hip: 400, kn: 300 },   // 기준 체격 토크 상한 N·m
    // 흐물거림: 기술을 쓰지 않을 때 관절별 모터 세기 배율 (기술 중엔 1)
    relax: { neck: 0.6, waist: 0.5, sh: 0.3, el: 0.3, hip: 0.8, kn: 0.8 },
    limitSnap: 0.15,     // 관절이 제한 밖으로 이보다 멀면(rad) 한 번에 잡지 않고 근육 힘(torque)만큼만 되돌린다
  },

  recover: 0.6,          // 경직 뒤 통제도가 1로 오르는 시간 (s)
  coyote: 0.08,
  jumpLock: 0.12,        // 점프 직후 접지 판정을 끄는 시간
  fastFall: 20,          // m/s²
  dropThrough: 0.6,      // 발판 통과 상한 (머리가 발판 아래로 빠지면 더 일찍 끝난다)
  doubleTap: 0.3,
  turnSoft: 0.15,
  landSoftTime: 0.2,     // 착지 뒤 다리를 부드럽게 두는 시간

  walk: { stride: 0.9, hipAmp: 34, kneeBase: -20, kneeAmp: 45, armAmp: 35, bob: 0.04 },
  sway: { amp: 4, freq: 1.7, bob: 0.015 },   // 서 있을 때 상체가 천천히 흔들리고 몸이 살짝 오르내린다

  hit: {
    inflate: 0.04,
    speedMin: 0.7, speedMax: 1.3,
    dirMove: 0.75,       // 넉백 방향에서 기술 각도의 비중 (나머지는 접촉 법선)
    groundMinY: 0.15,
    stunBase: 0.1, stunPerKb: 0.025,
    hitstopBase: 2, hitstopPerDmg: 0.6, hitstopMax: 14,
    partBonus: 0.3,      // 맞은 부위에 더 주는 넉백 비율
    flail: 0.5,          // 맞는 순간 팔다리에 주는 회전 (rad/s, 넉백 1m/s당) — 제각각 휘청이게
    tumble: 0.25,        // 몸통이 뒤로 넘어가는 회전 (rad/s, 넉백 1m/s당)
    shakeMin: 10, shakePerKb: 0.02,
  },
};
