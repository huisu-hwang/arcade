/* 물리·세계 상수. 여기 말고 다른 곳에 숫자를 박지 않는다. (스펙 §4.6) */

export const DT = 1 / 240;          // 고정 서브스텝 (초)
export const TIME_SCALE = 1.0;      // 실시간 대비 시뮬레이션 배속. 튜닝용
export const L0 = 2;                // 초기 총 팔 길이 (m)
export const R_MAX = 4;             // 세계 반지름 (m) = 팔 길이 최대 레벨의 총길이
export const M0 = 1;                // 추 하나의 초기 질량 (kg)
export const G0 = 9.81;             // 초기 중력
export const C0 = 0.02;             // 초기 관절 감쇠 계수
export const C_HELD = 2.0;          // 잡고 있는 동안의 감쇠
export const HAND_K = 200;          // 손 스프링 강성 = HAND_K × 총질량
export const PIVOT_SPACING = 1.6;   // 피벗 간격 = PIVOT_SPACING × R_MAX
export const MAX_JOINTS = 5;
export const MAX_PENDULUMS = 4;
export const MOTOR_START_OMEGA = 0.05;  // 1번 관절이 이보다 느리면(rad/s) 회전 방향이 없다고 본다: 모터는 에너지가 모자랄 때만 +방향으로 시동을 걸고, 넘치면 0(거스를 방향이 없어 브레이크도 없다)
export const FLIP_COOLDOWN = 5;         // 관절당 플립 쿨다운 — 끝 추 진행 거리(팔 길이). 예전 1.5초 × 끝 추 속도 약 3.3(팔 길이/초).
                                        // 떨림 오탐은 역회전·한 바퀴 규칙이 이미 막는다. 쿨다운은 아래 막대가 아주 짧은 극단 비율의 채찍질이 F를 독차지하지 않게 묶는다
export const STIFF_REF = 0.16;          // 뻣뻣함 ω_s·dt가 이 값 이하면 서브스텝을 나누지 않는다(중립 비율의 최대 레벨 5관절 = 0.152).
                                        // 넘는 것은 주로 극단 비율이지만, 중립이라도 팔이 짧고 중력이 크면(예: 5관절·중력 25·팔 0~25) 2로 나뉜다 — 해는 없고 조금 비쌀 뿐
export const STIFF_POW = 1.5;           // 넘으면 서브스텝 = ceil((ω_s·dt / STIFF_REF)^1.5) — 극단 비율일수록 운동 중 장력이 더 튄다

/** 진자 P개의 피벗 위치(세계 좌표). 같은 높이 y=0에 가로로 늘어선다. */
export function pivotPositions(P) {
  const out = [];
  for (let i = 0; i < P; i++) out.push({ x: (i - (P - 1) / 2) * PIVOT_SPACING * R_MAX, y: 0 });
  return out;
}
