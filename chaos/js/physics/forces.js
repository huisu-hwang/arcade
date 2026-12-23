/* 비보존력 세 가지의 일반화힘. (스펙 §4.3, 혼돈 수익 개편 스펙 §4.2)
 *   베어링 감쇠  Q_i −= c·θ̇_i
 *   모터         목표 에너지로 맞추는 양방향 조절기 — 모자라면 1번 관절을 회전 방향으로 밀고,
 *                넘치면 반대로 잡아당겨(브레이크) 내린다. 다이얼을 낮추면 바로 듣는다
 *   손           잡은 추와 포인터 사이의 스프링+감쇠력을 관절 토크로 바꾼다 */

import { bobPositions, bobVelocities, totalEnergy } from './pendulum.js';
import { HAND_K, MOTOR_START_OMEGA } from './constants.js';

/** −c·ω. 일반 배열로 돌려준다(stepRK4는 Float64Array를 넘기는데, 그 map은 느리고 결과도 형식 배열이다). */
export function dampingForce(omega, c) {
  const Q = new Array(omega.length);
  for (let i = 0; i < omega.length; i++) Q[i] = -c * omega[i];
  return Q;
}

/** 모터 토크(1번 관절). motor = { h, tauMax }. 없으면 0.
 * 부족분 비율 (목표 − E)/목표를 [−1, 1]로 잘라 τ_max에 곱한다. 목표 아래면 회전 방향으로 밀고,
 * 위면 회전을 거슬러 브레이크를 건다(목표의 2배 이상이면 최대 제동). 감쇠만 기다리면 수십 초가 걸린다. */
export function motorTorque(theta, omega, phys, motor) {
  if (!motor) return 0;
  const E = totalEnergy(theta, omega, phys);
  const target = phys.M * phys.g * motor.h;
  const deficit = Math.min(1, Math.max(-1, (target - E) / target));
  // 거의 멈춘 1번 관절: 모자라면 +방향으로 시동을 걸고, 넘치면 아무것도 하지 않는다(브레이크는 거스를 운동 방향이 있어야 한다)
  if (Math.abs(omega[0]) < MOTOR_START_OMEGA) return deficit > 0 ? motor.tauMax * deficit : 0;
  return motor.tauMax * deficit * Math.sign(omega[0]);
}

/** 손 힘. hand = { bob, x, y, k, c }. x·y는 피벗 기준. 잡은 추 k까지의 관절(i ≤ k)에만 걸린다. */
export function handForce(theta, omega, phys, hand) {
  const pos = bobPositions(theta, phys.l);
  const vel = bobVelocities(theta, omega, phys.l);
  const k = hand.bob;
  const Fx = hand.k * (hand.x - pos[k].x) - hand.c * vel[k].vx;
  const Fy = hand.k * (hand.y - pos[k].y) - hand.c * vel[k].vy;
  const Q = new Array(theta.length).fill(0);
  for (let i = 0; i <= k; i++) {
    Q[i] = Fx * phys.l[i] * Math.cos(theta[i]) - Fy * phys.l[i] * Math.sin(theta[i]);
  }
  return Q;
}

/** 손 객체. 강성은 총질량에 비례, 감쇠는 임계 감쇠. */
export function makeHand(phys, bob, x, y) {
  const k = HAND_K * phys.M;
  return { bob, x, y, k, c: 2 * Math.sqrt(k * phys.M) };
}

/** stepRK4에 넘길 forces(theta, omega) 함수를 만든다. */
export function makeForces(phys, { c, motor = null, hand = null }) {
  return (theta, omega) => {
    const Q = dampingForce(omega, c);
    if (motor && !hand) Q[0] += motorTorque(theta, omega, phys, motor); // 잡고 있는 진자에는 모터가 작동하지 않는다
    if (hand) {
      const H = handForce(theta, omega, phys, hand);
      for (let i = 0; i < Q.length; i++) Q[i] += H[i];
    }
    return Q;
  };
}
