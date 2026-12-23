/* 서브스텝 하나를 엮는다: 물리(본 진자 + 쌍둥이) → 혼돈도·플립 밀도 → 혼돈·플립·궤적 수익 → 코인. (혼돈 수익 개편 스펙 §2~3)
 * DOM이 없어서 브라우저 루프(main.js)와 페이스 봇(test/pace.js)이 같은 함수를 쓴다.
 * state는 제자리에서 갱신한다 — 초당 240번 복제하는 건 낭비다. */

import { C_HELD, DT, pivotPositions } from './physics/constants.js';
import { createPendulum, withJoint, bobPositions, stepRK4, stiffOmega, substepCount } from './physics/pendulum.js';
import { makeForces, makeHand } from './physics/forces.js';
import { derivePhysics, deriveEcon, buy } from './econ/upgrades.js';
import {
  chaosRate, trailRate, coinValue, flipRate, saleValue, recordWindow, windowRate,
} from './econ/income.js';
import { paintAt, reachMask, coverage, clearGrid, cellIndex } from './world/paint.js';
import { tickCoins, collectCoins } from './world/coins.js';
import { createFlipTracker, updateFlips, syncFlipTracker } from './world/flips.js';
import {
  createChaos, attachTwin, detachTwin, updateChaos, updateFlipDensity, noteCell, novelty,
} from './world/chaos.js';

/** 레벨에 맞게 진자 수·관절 수·플립 추적기·혼돈 추적기를 맞춘다. 구매·로드 뒤에 부른다.
 * 관절 수가 바뀐 진자는 쌍둥이를 뗀다(다음 서브스텝에 새로 붙는다). 혼돈도 C와 플립 밀도 F는 남긴다. */
export function syncStructure(state) {
  const n = 2 + state.levels.joint;
  const P = 1 + state.levels.pendulum;
  const pendulums = state.pendulums.slice(0, P).map((p) => ({
    theta: p.theta.slice(0, n), omega: p.omega.slice(0, n),
  }));
  while (pendulums.length < P) pendulums.push(createPendulum(n));
  for (let i = 0; i < pendulums.length; i++) {
    while (pendulums[i].theta.length < n) pendulums[i] = withJoint(pendulums[i]);
  }
  const old = Array.isArray(state.flips) ? state.flips : [];
  const flips = pendulums.map((p, i) => (
    old[i] && old[i].anchor.length <= p.theta.length ? syncFlipTracker(old[i], p.theta) : createFlipTracker(p.theta)
  ));
  const oldChaos = Array.isArray(state.chaos) ? state.chaos : [];
  const chaos = pendulums.map((p, i) => {
    const ch = oldChaos[i] || createChaos();
    if (ch.twin && ch.twin.theta.length !== p.theta.length) detachTwin(ch);
    return ch;
  });
  return { ...state, pendulums, flips, chaos };
}

/** (P, L)별 도달 마스크와 도달 셀 수. 마스크 계산은 비싸서 한 번만 한다. */
const reachMemo = new Map();
function reachInfo(pivots, L) {
  const key = pivots.length + ':' + L;
  if (!reachMemo.has(key)) {
    const mask = reachMask(pivots, L);
    let count = 0;
    for (let i = 0; i < mask.length; i++) count += mask[i];
    reachMemo.set(key, { mask, count });
  }
  return reachMemo.get(key);
}

/** 프레임마다 한 번 만들어 서브스텝에 넘기는 파생값 묶음. 레벨이나 다이얼이 바뀌면 다시 만든다.
 * stiffOmega는 서브스텝을 몇 번의 RK4로 나눌지 정하는 뻣뻣함 추정치다(physics/pendulum.js). */
export function frameContext(state) {
  const phys = derivePhysics(state.levels, state.dials);
  const econ = deriveEcon(state.levels);
  const pivots = pivotPositions(phys.P);
  const { mask, count } = reachInfo(pivots, phys.L);
  return { phys, econ, pivots, reachable: count, mask, stiffOmega: stiffOmega(phys) };
}

const finiteOr0 = (x) => (Number.isFinite(x) ? x : 0);
const allFinite = (p) => p.theta.every(Number.isFinite) && p.omega.every(Number.isFinite);

/** 유한하지 않은 금액(NaN·무한)은 버린다. 한 번 들어가면 잔고와 통계가 영영 NaN이 된다. */
function earn(state, amount) {
  if (!Number.isFinite(amount)) return;
  state.money += amount;
  state.runEarned += amount;
  state.stats.totalEarned += amount;
}

/**
 * 서브스텝 하나. held = { pendulum, bob, x, y }(세계 좌표) 또는 null. boost는 엔딩 연출 배율(보통 1).
 * 잡고 있는 진자는 물리만 돌고 쌍둥이·혼돈도·플립 밀도·수익·궤적·코인·플립을 내지 않는다(C·F는 그대로 둔다).
 * 역회전 플립은 사건마다 돈을 주지 않는다: 진자마다 플립 밀도 F(팔 길이당 역회전 수)를 재고, 감지기가 있으면
 * 초당 flipRate(B, econ, F)를 번다. ev.flips·ev.flipAt은 화면의 "플립!" 글자와 통계용 사건 기록이다.
 * 쌍둥이는 본 진자와 같은 힘(감쇠·모터)을 받는다. 손 힘은 받지 않는다(잡는 동안은 떼어 둔다).
 * 운동이 뻣뻣하면(ω_s·dt가 STIFF_REF를 넘으면 — 주로 극단 비율, 중립이라도 짧은 팔·높은 중력·관절 5개면)
 * 물리만 dt를 sub개로 나눠 적분한다(본 진자와 쌍둥이가 같은 sub). 나머지는 dt에 한 번이다.
 */
export function stepSim(state, ctx, dt, held = null, boost = 1) {
  const { phys, econ, pivots } = ctx;
  const sub = substepCount(ctx.stiffOmega ?? stiffOmega(phys), dt);
  const h = dt / sub;
  const B = windowRate(state.baseWin);
  const ev = {
    chaos: 0, trail: 0, newCells: 0, coinsAt: [], coinValue: 0,
    flips: 0, flipAt: [], flipIncome: 0, splitAt: [], tips: [],
  };
  const activeBobs = [];
  let chaosSum = 0;
  let trailSum = 0;
  let flipSum = 0;

  for (let i = 0; i < state.pendulums.length; i++) {
    const p = state.pendulums[i];
    const ch = state.chaos[i];
    const pivot = pivots[i];
    const isHeld = !!held && held.pendulum === i;
    const hand = isHeld ? makeHand(phys, held.bob, held.x - pivot.x, held.y - pivot.y) : null;
    let motor = isHeld ? null : phys.motor;
    if (motor && boost !== 1) motor = { h: motor.h * boost, tauMax: motor.tauMax * boost };
    const c = isHeld ? C_HELD : (boost === 1 ? phys.c : 0);
    const forces = makeForces(phys, { c, motor, hand });
    for (let k = 0; k < sub; k++) stepRK4(p, phys, forces, h);

    // 안전망: 수치가 발산하면(NaN·무한) 매달려 정지한 상태로 되돌리고 이번 서브스텝은 아무것도 벌지 않는다
    const broke = !allFinite(p);
    if (broke) {
      p.theta.fill(0);
      p.omega.fill(0);
      state.flips[i] = createFlipTracker(p.theta);
      detachTwin(ch);
    }

    const pos = bobPositions(p.theta, phys.l);
    const tip = pos[pos.length - 1];
    const tipW = { x: pivot.x + tip.x, y: pivot.y + tip.y, held: isHeld };
    ev.tips.push(tipW);
    if (broke) continue;

    // 잡은 동안: 플립 앵커·방향만 따라간다(진행 거리 0이라 쿨다운도 그대로). 쌍둥이는 떼고 C·F는 건드리지 않는다
    if (isHeld) { updateFlips(state.flips[i], p.theta, 0); detachTwin(ch); continue; }

    // 쌍둥이: 없으면 이번에 붙이기만 하고, 있으면 같은 힘으로 적분한 뒤 갈라짐을 잰다
    let step = 0, measured = false;   // 이번 서브스텝의 진행 거리(팔 길이) — 쌍둥이가 있을 때만 잰다
    if (!ch.twin) {
      attachTwin(ch, p, state.rng, phys.w0);
    } else {
      for (let k = 0; k < sub; k++) stepRK4(ch.twin, phys, forces, h);
      if (!allFinite(ch.twin)) {
        detachTwin(ch);
      } else {
        const r = updateChaos(ch, p, tip, phys.L, phys.w0, dt);
        if (r.split) ev.splitAt.push({ x: tipW.x, y: tipW.y, i });
        step = r.step;
        measured = true;
      }
    }
    // 역회전 플립: 감지기가 없어도 앵커·방향·쿨다운·밀도 F는 따라간다(쿨다운도 F도 진행 거리로 잰다)
    const flipped = updateFlips(state.flips[i], p.theta, step);
    if (measured) updateFlipDensity(ch, flipped, step, dt);
    chaosSum += chaosRate(ch.C, phys.scale, econ, state.butterflies);
    if (econ.flipsOn) flipSum += flipRate(B, econ, ch.F);

    for (const b of pos) activeBobs.push({ x: pivot.x + b.x, y: pivot.y + b.y });
    if (econ.inkOn) {
      const added = paintAt(state.paint, tipW.x, tipW.y, econ.brushRadius, ctx.mask);
      ev.newCells += added;
      noteCell(ch, cellIndex(tipW.x, tipW.y), added > 0);   // 이 칸에 들어오며 새로 칠한 것이 있었나 — 붓이 굵어도 새 길이면 1
      trailSum += trailRate(B, econ, novelty(ch));
    }
    if (econ.flipsOn && flipped) {
      ev.flips += flipped;
      const j = pos[Math.min(1, pos.length - 1)];
      ev.flipAt.push({ x: pivot.x + j.x, y: pivot.y + j.y });
    }
  }

  ev.chaos = chaosSum * dt;
  recordWindow(state.baseWin, finiteOr0(ev.chaos), dt);   // 창에 NaN이 들어가면 B가 10초 동안 NaN이 된다
  ev.trail = trailSum * dt;
  ev.flipIncome = flipSum * dt;
  if (econ.inkOn) state.canvasAge += dt;
  if (econ.coinsOn) {
    tickCoins(state, dt, econ.coinInterval, pivots, phys.L);
    ev.coinsAt = collectCoins(state.coins, activeBobs, econ.magnetRadius);
    ev.coinValue = ev.coinsAt.length * coinValue(econ, B);
  }

  const total = ev.chaos + ev.trail + ev.coinValue + ev.flipIncome;
  earn(state, total);
  recordWindow(state.totalWin, finiteOr0(total), dt);
  state.stats.flips += ev.flips;
  state.stats.coins += ev.coinsAt.length;
  state.stats.playTime += dt;
  return ev;
}

/** 여러 서브스텝을 몰아서 돌린다(따라잡기·봇). 레벨이 바뀌지 않는 동안만 쓴다. */
export function runFor(state, ctx, seconds, dt, held = null) {
  const steps = Math.round(seconds / dt);
  const sum = { steps, newCells: 0, flips: 0, coins: 0 };
  for (let i = 0; i < steps; i++) {
    const ev = stepSim(state, ctx, dt, held);
    sum.newCells += ev.newCells;
    sum.flips += ev.flips;
    sum.coins += ev.coinsAt.length;
  }
  return sum;
}

export function coverageNow(state, ctx) {
  return coverage(state.paint, ctx.reachable);
}

export function previewSale(state, ctx) {
  return saleValue(windowRate(state.baseWin), ctx.econ, state.canvasAge, coverageNow(state, ctx));
}

export function sellPainting(state, ctx) {
  const value = previewSale(state, ctx);
  clearGrid(state.paint);
  state.canvasAge = 0;
  earn(state, value);
  state.stats.paintings += 1;
  return value;
}

export function maybeAutoSell(state, ctx) {
  if (ctx.econ.autoSell && coverageNow(state, ctx) >= 0.8) return sellPainting(state, ctx);
  return 0;
}

/** 도달 범위(진자 수 P·총 팔 길이 L)가 바뀐 뒤 부른다. 새 피벗 어디서도 L 밖인 코인을 버리고,
 * 새 도달 마스크 밖의 칠한 셀을 지운 뒤 painted를 다시 센다.
 * 원래 state와 공유하는 코인 배열·격자는 건드리지 않고 새로 만든다. */
export function pruneToReach(state) {
  const { P, L } = derivePhysics(state.levels);
  const pivots = pivotPositions(P);
  const L2 = L * L;
  const coins = state.coins.filter((c) => pivots.some((p) => (c.x - p.x) ** 2 + (c.y - p.y) ** 2 <= L2));
  const { mask } = reachInfo(pivots, L);
  const cells = state.paint.cells.slice();
  let painted = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] && !mask[i]) cells[i] = 0;
    painted += cells[i];
  }
  return { ...state, coins, paint: { ...state.paint, cells, painted } };
}

export const MAX_CATCHUP = 600;   // 따라잡기 상한(초) — 끝판(진자 4개·5관절) 보통 설정에서 렌더 없이 약 2.5초 걸린다

/** 지금 설정에서 따라잡을 수 있는 최대 시간(초). 물리를 k개로 나누는 뻣뻣한 설정은 서브스텝 하나가 k배 비싸므로
 * 상한도 1/k로 줄여, 로드·탭 복귀 때 멈추는 시간이 보통 설정 수준을 넘지 않게 한다(가장 뻣뻣한 구석은 6배 → 100초). */
export function catchUpCap(ctx, dt = DT) {
  return MAX_CATCHUP / substepCount(ctx.stiffOmega ?? stiffOmega(ctx.phys), dt);
}

/**
 * 따라잡기: 닫혀 있던·숨겨져 있던 seconds초를 렌더 없이 몰아서 돌린다.
 * 1초 덩어리로 나눠 돌리고(마지막 덩어리는 짧다) 덩어리마다 자동 판매를 확인한다.
 * 돌려주는 값: steps = 돈 서브스텝 수, sold = 판매금 합, sales = 판 그림 수.
 */
export function catchUp(state, ctx, seconds, dt) {
  const out = { steps: 0, sold: 0, sales: 0 };
  const whole = Math.floor(Math.max(0, seconds));
  const rest = Math.max(0, seconds) - whole;
  for (let i = 0; i <= whole; i++) {
    const chunk = i < whole ? 1 : rest;
    if (chunk <= 0) break;
    out.steps += runFor(state, ctx, chunk, dt).steps;
    const v = maybeAutoSell(state, ctx);
    if (v > 0) { out.sold += v; out.sales++; }
  }
  return out;
}

/** 구매 + 구조 동기화. 진자 수나 팔 길이가 바뀌면 도달 범위 밖을 치운다. 못 사면 같은 객체. */
export function purchase(state, id, count = 1) {
  const next = buy(state, id, count);
  if (next === state) return state;
  const synced = syncStructure(next);
  const before = derivePhysics(state.levels), after = derivePhysics(next.levels);
  return before.P !== after.P || before.L !== after.L ? pruneToReach(synced) : synced;
}

/** 모든 쌍둥이를 뗀다. 자세가 순간 이동한 뒤 부른다(다음 서브스텝에 새로 붙는다). 다이얼 변경에는 쓰지 않는다(noteDialChange). */
export function resetTwins(state) {
  for (const ch of state.chaos) detachTwin(ch);
}

/** 다이얼(모터 세기·비율)을 바꾼 뒤, 새 다이얼로 만든 ctx와 함께 부른다.
 * 쌍둥이는 본 진자와 같은 힘을 받으므로 둘 다 새 법칙을 따라가면 된다 — 떼지 않는다. 떼면 아직 갈라지지 않은 구간이 버려져서
 * 슬라이더를 흔들기만 해도 규칙적인(느리게 갈라지는) 구간이 잘려 나가고 혼돈도가 오른다. 진행 거리 s도 그대로 둔다.
 * 길이 비율이 바뀌면 끝 추 위치만 순간 이동하므로, 진행 거리의 기준점(prevTip)을 새 위치로 옮겨 그 이동을 진행으로 세지 않는다.
 * (기준점을 지우기만 하면 다음 서브스텝의 진짜 움직임이 빠져서, 프레임마다 흔들면 진행 거리가 1/4 줄고 혼돈도가 오른다.) */
export function noteDialChange(state, ctx) {
  state.chaos.forEach((ch, i) => {
    if (!ch.prevTip) return;
    const pos = bobPositions(state.pendulums[i].theta, ctx.phys.l);
    const tip = pos[pos.length - 1];
    ch.prevTip.x = tip.x;
    ch.prevTip.y = tip.y;
  });
}

/** 잡지 않은 진자들의 혼돈도 평균(화면 표시용). 모두 잡았으면 0. */
export function meanChaos(state, held = null) {
  let s = 0, n = 0;
  state.chaos.forEach((ch, i) => {
    if (held && held.pendulum === i) return;
    s += ch.C;
    n++;
  });
  return n ? s / n : 0;
}

/** 봇·테스트용: 모든 진자를 angle rad로 들어 올려 놓는다. 자세가 순간 이동하므로 쌍둥이를 뗀다. */
export function liftAll(state, angle = 2.5) {
  for (const p of state.pendulums) { p.theta.fill(angle); p.omega.fill(0); }
  resetTwins(state);
}
