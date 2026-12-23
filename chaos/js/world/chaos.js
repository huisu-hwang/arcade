/* 혼돈도 — 쌍둥이 진자. (스펙 §2)
 * 진자마다 아주 조금 다른 상태에서 출발한 쌍둥이가 같은 힘을 받으며 같이 움직인다.
 * 둘이 TWIN_SPLIT까지 벌어지면 '갈라짐'이다. 그때까지 끝 추가 움직인 거리(팔 길이 단위)로
 * 로그 발산을 나눈 값이 표본이고, 표본의 이동평균이 혼돈도 C다.
 * 시간이 아니라 움직인 거리로 나누므로, 같은 운동을 빠르게 재생해도 C는 같다 — 돈 계산에서 속도가 빠진다.
 * 같은 파일에 궤적 '새로움'(최근 들어간 칸 중 처음 칠한 칸의 비율)도 둔다. 이것도 칸 수의 비율이라 속도와 무관하다.
 * 역회전 플립 밀도 F(움직인 거리당 역회전 수)도 여기 둔다 — C와 같은 진행 거리로 재고 같은 방식으로 다듬는다. */

import { rand } from './rng.js';

export const TWIN_D0 = 0.01;          // 쌍둥이 출발 거리(상태 거리)
export const TWIN_SPLIT = 0.6;        // 이만큼 벌어지면 갈라짐
export const TWIN_TIMEOUT = 10;       // 팔 길이의 10배를 움직여도 안 갈라지면 시간 초과(규칙 운동)
export const CHAOS_EMA = 0.3;         // 표본 하나가 C를 움직이는 비율
export const STILL_RATE = 0.05;       // 진행 속도 이동평균(팔 길이/초)이 이보다 작으면 멈춘 것
export const STILL_HALF_LIFE = 1;     // 멈춘 진자의 C 반감기(초)
export const NOVELTY_WINDOW = 40;     // 새로움을 재는 최근 칸 수
export const SAMPLE_MIN_PROGRESS = 1; // 표본의 분모(진행 거리) 하한, 팔 길이. 거꾸로 선 자세에서 거의 안 움직이고 갈라져도 혼돈도가 튀지 않게
export const FLIP_WINDOW = 10;        // 플립 밀도 표본 하나를 모으는 진행 거리(팔 길이)
export const FLIP_EMA = 0.3;          // 표본 하나가 플립 밀도 F를 움직이는 비율(C와 같다)

export function createChaos() {
  return {
    twin: null, s: 0, C: 0, moveRate: 0, prevTip: null, logSum: 0, progSum: 0, cell: -1, hist: [], histSum: 0,
    F: 0, flipProg: 0, flipCount: 0,
  };
}

/** 상태 거리. 각속도는 고유 진동수 ω0로 나눠 각도와 같은 단위로 만든다. */
export function stateDistance(p, q, w0) {
  let s = 0;
  for (let i = 0; i < p.theta.length; i++) {
    const a = p.theta[i] - q.theta[i];
    const b = (p.omega[i] - q.omega[i]) / w0;
    s += a * a + b * b;
  }
  return Math.sqrt(s);
}

/** 쌍둥이를 p에서 정확히 TWIN_D0 떨어진 임의 방향에 붙인다(방향은 상태의 rng로 — 결정성 유지). */
export function attachTwin(ch, p, rng, w0) {
  const n = p.theta.length;
  const v = [];
  for (let i = 0; i < 2 * n; i++) v.push(rand(rng) * 2 - 1);
  let norm = Math.hypot(...v);
  if (!(norm > 0)) { v.fill(0); v[0] = 1; norm = 1; }
  const k = TWIN_D0 / norm;
  ch.twin = {
    theta: p.theta.map((t, i) => t + v[i] * k),
    omega: p.omega.map((w, i) => w + v[n + i] * k * w0),
  };
  ch.s = 0;
  ch.prevTip = null;
}

/** 쌍둥이를 뗀다(잡을 때·자세가 순간 이동할 때·구조가 바뀔 때). C·F와 누적 합은 남긴다. */
export function detachTwin(ch) {
  ch.twin = null;
  ch.s = 0;
  ch.prevTip = null;
}

/**
 * 본 진자와 쌍둥이를 이번 서브스텝만큼 적분한 *뒤* 부른다. tip은 피벗 기준 본 진자 끝 추 위치.
 * 갈라짐이나 시간 초과면 표본을 남기고 쌍둥이를 다시 D0 거리로 끌어당긴다(벌어진 방향은 유지). 표본은 진행 거리의 하한으로 정규화돼 거의 안 움직이고도 갈라지면 혼돈도가 튀지 않는다.
 * 로그 발산은 거리를 TWIN_SPLIT에서 잘라 잰다 — 갈라짐 한 번은 많아야 ln(SPLIT/D0)어치다.
 * 돌려주는 step은 이번 서브스텝의 진행 거리(팔 길이) — 플립 쿨다운과 플립 밀도가 같은 값을 쓴다.
 */
export function updateChaos(ch, p, tip, L, w0, dt) {
  const step = ch.prevTip ? Math.hypot(tip.x - ch.prevTip.x, tip.y - ch.prevTip.y) / L : 0;
  if (ch.prevTip) { ch.prevTip.x = tip.x; ch.prevTip.y = tip.y; } else ch.prevTip = { x: tip.x, y: tip.y };   // 서브스텝마다 새로 만들지 않는다
  ch.s += step;
  ch.moveRate += (step / dt - ch.moveRate) * Math.min(1, dt / 1);   // 1초 시간상수

  let split = false;
  let sample = null;
  const d = stateDistance(p, ch.twin, w0);
  if (!(d > 0) || !Number.isFinite(d)) {
    detachTwin(ch);                                // 겹치거나 발산했으면 다음 서브스텝에 다시 붙인다
  } else if (d >= TWIN_SPLIT || ch.s >= TWIN_TIMEOUT) {
    split = d >= TWIN_SPLIT;
    // 거리는 갈라짐 기준에서 자른다: 비율을 극단으로 돌려 운동이 수치적으로 뻣뻣해지면 RK4 한 스텝에 거리가 기준을 몇 자릿수나
    // 넘어설 수 있다(적분 오차지 혼돈이 아니다). 자르면 갈라짐 한 번이 많아야 ln(SPLIT/D0)어치라 표본·누적 합이 튀지 않는다.
    const log = Math.max(0, Math.log(Math.min(d, TWIN_SPLIT) / TWIN_D0));
    if (ch.s > 0) {
      sample = log / Math.max(ch.s, SAMPLE_MIN_PROGRESS);
      ch.C += CHAOS_EMA * (sample - ch.C);
      ch.logSum += log;
      ch.progSum += ch.s;
    }
    const k = TWIN_D0 / d;
    ch.twin = {
      theta: p.theta.map((t, i) => t + (ch.twin.theta[i] - t) * k),
      omega: p.omega.map((w, i) => w + (ch.twin.omega[i] - w) * k),
    };
    ch.s = 0;
  }
  if (ch.moveRate < STILL_RATE) ch.C *= 0.5 ** (dt / STILL_HALF_LIFE);
  return { split, sample, step };
}

/** 역회전 플립 밀도 F(팔 길이당 플립 수)를 갱신한다. updateChaos 바로 뒤에, 그 step과 이번 서브스텝에 센 역회전 수로 부른다.
 * 진행 거리가 FLIP_WINDOW만큼 모이면 표본 = 플립 수 ÷ 진행 거리를 C처럼 이동평균한다. 시간이 아니라 움직인 거리로 나누므로
 * 같은 운동을 빨리 돌려도 F는 같다. 멈춘 진자는 C와 같은 반감기로 준다(moveRate는 updateChaos가 갱신한 값). */
export function updateFlipDensity(ch, flips, step, dt) {
  ch.flipProg += step;
  ch.flipCount += flips;
  if (ch.flipProg >= FLIP_WINDOW) {
    ch.F += FLIP_EMA * (ch.flipCount / ch.flipProg - ch.F);
    ch.flipProg = 0;
    ch.flipCount = 0;
  }
  if (ch.moveRate < STILL_RATE) ch.F *= 0.5 ** (dt / STILL_HALF_LIFE);
}

/** 끝 추가 다른 칸으로 들어갈 때 그 칸이 새 칸이었는지 기록한다. 같은 칸에 머무는 동안은 기록하지 않는다.
 * histSum은 hist의 합(정수라 오차가 없다) — novelty가 서브스텝마다 40칸을 다시 더하지 않게 한다. */
export function noteCell(ch, idx, wasNew) {
  if (idx === ch.cell) return;
  ch.cell = idx;
  if (typeof ch.histSum !== 'number') ch.histSum = ch.hist.reduce((a, b) => a + b, 0);
  const x = wasNew ? 1 : 0;
  ch.hist.push(x);
  ch.histSum += x;
  if (ch.hist.length > NOVELTY_WINDOW) ch.histSum -= ch.hist.shift();
}

export function novelty(ch) {
  if (!ch.hist.length) return 0;
  const s = typeof ch.histSum === 'number' ? ch.histSum : ch.hist.reduce((a, b) => a + b, 0);
  return s / ch.hist.length;
}
