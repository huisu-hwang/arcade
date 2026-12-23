/* 부트스트랩. 저장 로드 → 따라잡기 → 고정 타임스텝 루프 → HUD·패널·렌더 → 저장 → 환생·엔딩. (스펙 §6.4)
 * 시뮬레이션 규칙은 전부 sim.js에 있고, 여기는 브라우저와 잇는 배선만 있다. */

import { DT, TIME_SCALE } from './physics/constants.js';
import { createState } from './econ/state.js';
import { canPrestige, butterfliesFor, isEndingTrigger, doPrestige, prestigeThreshold } from './econ/prestige.js';
import { windowRate } from './econ/income.js';
import { clampDials } from './econ/upgrades.js';
import { fmt } from './econ/format.js';
import {
  syncStructure, frameContext, stepSim, coverageNow, previewSale, sellPainting, maybeAutoSell, purchase,
  catchUp as catchUpSim, catchUpCap, resetTwins, noteDialChange, meanChaos,
} from './sim.js';
import { createFlipTracker } from './world/flips.js';
import { save, load, clear, SAVE_KEY } from './save.js';
import { paletteFor, applyPalette } from './ui/palette.js';
import { createRenderer } from './ui/canvas.js';
import { attachInput } from './ui/input.js';
import { createHud } from './ui/hud.js';
import { createPanel } from './ui/panel.js';
import { createDials } from './ui/dials.js';
import { createScreens } from './ui/screens.js';

const SAVE_EVERY = 10;       // 자동 저장 간격 (초)
const ENDING_SECONDS = 6;    // 엔딩 연출 길이
// 엔딩 때 모터 배율. 10배는 5관절+고중력에서 RK4가 발산했다(NaN). 최대 레벨(팔·질량·중력·베어링·모터 최대, 관절 3, 진자 3)에서
// 8초 동안 유한하게 유지되는 가장 큰 정수가 2다(3배부터는 시작 자세에 따라 발산). 남은 경우는 guardEnding()이 받는다.
const ENDING_BOOST = 2;

const $ = (id) => document.getElementById(id);
const els = {
  app: $('app'),
  money: $('money'), rate: $('rate'), butterflies: $('butterflies'), btnPrestige: $('btnPrestige'),
  canvasWrap: $('canvasWrap'), trail: $('trail'), fg: $('fg'), hint: $('hint'), floats: $('floats'),
  btnSell: $('btnSell'), coverageFill: $('coverageFill'), coveragePct: $('coveragePct'), sellValue: $('sellValue'),
  tabs: $('tabs'), qty: $('qty'), items: $('items'), stats: $('stats'), btnReset: $('btnReset'),
  overlay: $('overlay'), dialog: $('dialog'),
  chaos: $('chaos'), chaosFill: $('chaosFill'), dials: $('dials'),
};

/* ── 상태 ── */

// 저장소가 막혀 있어도(쿠키 차단·일부 사생활 모드) 게임은 뜬다. localStorage는 읽기만 해도 던질 수 있어서
// 한 번만 감싸 두고, 없으면 아무것도 안 하는 저장소를 넘긴다. 저장만 안 될 뿐 플레이는 된다.
const NO_STORAGE = { getItem: () => null, setItem() {}, removeItem() {} };
const storage = (() => { try { return window.localStorage; } catch { return null; } })() || NO_STORAGE;

let state = load(storage) || createState((Date.now() % 2147483647) | 0);
state = syncStructure(state);
let ctx = frameContext(state);
let palette = paletteFor(state.prestiges);
applyPalette(palette);

let ending = null;         // 폭주 연출 중이면 { t, ctx }
let realState = null;      // 엔딩 연출 중이면 진짜 state. 이때 `state`에는 버려질 복제본이 들어 있다 (엔딩은 연출일 뿐)
let inputEnabled = true;
let resetting = false;     // "처음부터" 뒤 저장을 막는다
let stale = false;         // 다른 탭이 저장을 바꿨다: 이 탭은 더 저장하지 않고, 보이는 즉시 새로 읽는다

/* ── UI 배선 ── */

const renderer = createRenderer(els.trail, els.fg, els.canvasWrap);
const hud = createHud(els);
const screens = createScreens(els);
const panel = createPanel(els, {
  onBuy: (id, count) => {
    if (realState) return;    // 엔딩 연출 중: 복제본의 구조가 바뀌면 연출 ctx와 어긋나 루프가 죽는다
    const next = purchase(state, id, count);
    if (next === state) return;
    state = next;
    afterStructureChange();
    panel.update(state);
    dials.update(state);     // 새로 산 다이얼이 바로 보이게
  },
});
const dials = createDials(els.dials, {
  onChange: (key, value) => {
    if (realState) return;                         // 엔딩 연출 중에는 바꾸지 않는다
    state.dials = clampDials(state.levels, { ...state.dials, [key]: value });
    ctx = frameContext(state);
    noteDialChange(state, ctx);                    // 쌍둥이는 떼지 않고 새 법칙을 같이 따른다 — 끝 추 기준점만 옮긴다
  },
});
dials.update(state);
const input = attachInput(els.fg, renderer,
  () => ({ state, phys: ctx.phys, pivots: ctx.pivots, enabled: inputEnabled }),
  { onGrab: () => hud.showHint(false) });

function afterStructureChange() {
  ctx = frameContext(state);
  renderer.setPendulumCount(ctx.phys.P);
}

addEventListener('resize', () => renderer.resize());
renderer.resize();
renderer.setPendulumCount(ctx.phys.P);
if (state.paint.painted > 0) renderer.restoreTrail(state.paint, palette);
hud.showHint(state.stats.totalEarned === 0);
panel.updateStats(state, palette.name);

/* ── 따라잡기: 닫혀 있던·숨겨져 있던 시간 중 최대 10분 (물리를 나누는 뻣뻣한 설정은 그만큼 짧게) ── */

function catchUp(seconds) {
  // 상한을 서브스텝 수로 나눈다: 가장 뻣뻣한 설정(물리 6배)에서 10분을 다 따라잡으면 로드·탭 복귀 때 13초쯤 멈춘다 (sim.js catchUpCap)
  const sec = Math.min(catchUpCap(ctx), Math.max(0, seconds));
  if (sec < 1) return;
  // 1초 덩어리마다 자동 판매를 확인한다 (sim.js). 몰아 돌리기만 하면 그림을 한 장밖에 못 판다.
  const { sales } = catchUpSim(state, ctx, sec * TIME_SCALE, DT);
  // 판 적이 있으면 옛 궤적은 팔린 그림이다: 지우고, 마지막 판매 뒤에 칠한 셀이 있으면 격자에서 다시 그린다.
  if (sales > 0) renderer.clearTrail();
  if (ctx.econ.inkOn && state.paint.painted > 0) renderer.restoreTrail(state.paint, palette);
}
if (state.savedAt > 0) catchUp((Date.now() - state.savedAt) / 1000);

// 숨겨진 순간(= 프레임이 멈춘 순간). 보이는 동안은 0. 뒤쪽 탭에서 열렸으면 프레임은 처음부터 돌지 않았다.
let hiddenAt = document.hidden ? Date.now() : 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    input.release();      // 잡은 채로 숨겨지면 따라잡기가 잡은 상태로 도는 일이 없게 놓는다
    persist();
  } else if (stale) {
    location.reload();    // 숨어 있는 동안 다른 탭이 저장을 바꿨다: 따라잡지 말고 새 저장을 읽는다
  } else if (hiddenAt) {
    if (!realState) catchUp((Date.now() - hiddenAt) / 1000);   // 엔딩 연출 중이면 복제본이라 따라잡을 것이 없다
    hiddenAt = 0;
    last = performance.now();
  }
});
addEventListener('pagehide', () => persist());

/* 탭 두 개가 서로의 저장을 덮어쓰지 않게: 다른 탭이 저장하거나 지우면("처음부터") 이 탭은 낡은 것이다.
 * 더 저장하지 않고, 보이고 있으면 바로, 숨어 있으면 다시 보일 때 새로고침해서 새 저장을 받아들인다. */
addEventListener('storage', (e) => {
  if (e.key !== SAVE_KEY && e.key !== null) return;   // key null = 저장소 전체를 비웠다
  stale = true;
  if (!document.hidden) location.reload();
});

function persist() {
  if (resetting || stale) return;
  // 엔딩 연출 중에는 복제본이 아니라 진짜 state를 저장한다: 연출 중 수익과 발산한 수치가 저장에 들어가면 안 된다.
  // 숨어 있으면 저장 시각은 숨겨진 순간이다: 숨은 채로 닫혀도 다음 로드가 숨어 있던 시간을 따라잡는다.
  save(realState ?? state, storage, hiddenAt || Date.now());
}

/* ── 버튼 ── */

function onSold(value) {
  renderer.clearTrail();
  renderer.addEffect({ type: 'flash', life: 0.5 });
  hud.float('그림 판매 +' + fmt(value), renderer.cam.w / 2, renderer.cam.h * 0.4, 'sale');
}

els.btnSell.addEventListener('click', () => {
  if (state.paint.painted === 0 || realState) return;
  onSold(sellPainting(state, ctx));
});

els.btnPrestige.addEventListener('click', async () => {
  if (!canPrestige(state) || realState) return;
  const isEnding = isEndingTrigger(state);
  const ok = await screens.confirmPrestige({
    gained: butterfliesFor(state.runEarned, state.prestiges), prestiges: state.prestiges, isEnding, runEarned: state.runEarned,
  });
  if (!ok) return;
  if (isEnding) {
    // 엔딩 연출은 복제본에서 돌린다. 진짜 state는 6초 동안 그대로라 나비 수가 대화상자와 같고, 발산해도 저장이 안전하다.
    const real = state;
    try {
      realState = real;
      state = structuredClone(real);
      await playEnding(real);
    } finally {
      // 연출이 중간에 실패해도 진짜 state·화면·입력을 되돌린다
      state = real;
      realState = null;
      ending = null;
      inputEnabled = true;
      dials.setEnabled(true);
      els.app.classList.remove('is-white');
      afterStructureChange();
    }
  }
  state = doPrestige(state).state;       // 열 번째면 doPrestige가 endingSeen을 세운다 — 연출은 다시 나오지 않고 자유 모드가 된다
  palette = paletteFor(state.prestiges);
  applyPalette(palette);
  renderer.clearTrail();
  afterStructureChange();
  input.release();
  panel.updateStats(state, palette.name);
  persist();
});

els.btnReset.addEventListener('click', async () => {
  if (!(await screens.confirmReset())) return;
  resetting = true;
  clear(storage);
  location.reload();
});

/* ── 엔딩 연출: 6초 폭주 → 흰 화면 → 엔딩 대화상자 ── */

function playTimeText(sec) {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}시간 ${m}분` : `${m}분 ${t % 60}초`;
}

/** real은 진짜 state — 엔딩 대화상자의 통계는 복제본이 아니라 이걸로 보여 준다. */
function playEnding(real) {
  return new Promise((resolve, reject) => {
    // 모터가 없어도 폭주하도록 연출용 모터를 끼운다
    const phys = ctx.phys.motor ? ctx.phys
      : { ...ctx.phys, motor: { h: 4 * ctx.phys.L, tauMax: 0.3 * ctx.phys.M * ctx.phys.g * ctx.phys.L } };
    ending = { t: 0, ctx: { ...ctx, phys } };
    inputEnabled = false;
    dials.setEnabled(false);     // 연출 중에는 다이얼이 상태를 바꾸지 못한다: 눈금만 움직이는 일이 없게 잠근다
    input.release();
    // 타이머 콜백의 예외는 거절로 바꾼다: 호출부의 finally가 진짜 state를 되돌릴 수 있게.
    setTimeout(() => {
      try {
        els.app.classList.add('is-white');
        setTimeout(async () => {
          try {
            ending = null;
            await screens.showEnding(real.stats, playTimeText(real.stats.playTime));
            els.app.classList.remove('is-white');
            inputEnabled = true;
            resolve();
          } catch (e) {
            reject(e);
          }
        }, 1200);
      } catch (e) {
        reject(e);
      }
    }, ENDING_SECONDS * 1000);
  });
}

/* 안전망: 엔딩 복제본이 수치적으로 발산하면(NaN) 그 진자를 들어 올린 자세로 되돌리고 플립 추적기를 새로 만든다.
 * NaN이 번진 복제본의 수익 수치는 진짜 값으로 되돌린다. 복제본은 버려질 것이라 마음대로 고쳐도 된다. */
function guardEnding() {
  let broke = false;
  state.pendulums.forEach((p, i) => {
    if (p.theta.every(Number.isFinite) && p.omega.every(Number.isFinite)) return;
    broke = true;
    p.theta.fill(2.5);
    p.omega.fill(0);
    state.flips[i] = createFlipTracker(p.theta);
  });
  if (!broke) return;
  resetTwins(state);      // 진자가 들어 올린 자세로 순간 이동했으니 쌍둥이도 새로 붙인다
  state.money = realState.money;
  state.runEarned = realState.runEarned;
  state.stats = { ...realState.stats };
  state.baseWin = structuredClone(realState.baseWin);
  state.totalWin = structuredClone(realState.totalWin);
}

/* ── 루프 ── */

const finitePos = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

let last = performance.now();
let acc = 0, saveTimer = 0, statsTimer = 0, panelTimer = 0;
const lastSplitShown = [];     // 진자별 마지막으로 "갈라짐"을 띄운 시각(ms)

function frame(now) {
  requestAnimationFrame(frame);     // 맨 앞에서 다음 프레임을 건다: 이 프레임이 던져도 루프는 죽지 않는다
  let real = (now - last) / 1000;
  last = now;
  if (real > 0.25) real = 0.25;     // 랙 스파이크는 잘라 낸다
  if (real < 0) real = 0;
  acc += real * TIME_SCALE;

  const held = input.held;
  const simCtx = ending ? ending.ctx : ctx;
  const boost = ending ? ENDING_BOOST : 1;
  const steps = [];
  const sum = { flipAt: [], coinsAt: [], coinValue: 0, splitAt: [] };
  while (acc >= DT) {
    const ev = stepSim(state, simCtx, DT, held, boost);
    steps.push(ev.tips);
    if (ev.flips) sum.flipAt.push(...ev.flipAt);
    if (ev.coinsAt.length) { sum.coinsAt.push(...ev.coinsAt); sum.coinValue += ev.coinValue; }
    if (ev.splitAt.length) sum.splitAt.push(...ev.splitAt);
    acc -= DT;
  }
  if (realState) guardEnding();     // 이펙트를 만들기 전에: 발산한 복제본을 먼저 고친다

  if (ending) ending.t += real;
  const pal = ending ? { ...palette, hues: palette.hues.map((h) => (h + ending.t * 240) % 360) } : palette;

  // 엔딩 폭주 중에는 잉크가 없어도 궤적을 그린다 (색이 빠르게 순환하는 것이 연출이다)
  if ((ctx.econ.inkOn || ending) && steps.length) renderer.drawTrail(steps, pal, ctx.econ.brushRadius, DT);

  // 발산한 프레임의 위치(NaN)로는 이펙트·글자를 만들지 않는다
  const flipAt = sum.flipAt.filter(finitePos);
  for (const p of flipAt) renderer.addEffect({ type: 'burst', x: p.x, y: p.y, hue: pal.hues[0], life: 0.7 });
  if (flipAt.length) {
    // 플립은 사건마다 돈을 주지 않는다(초당 수익에 플립 밀도로 들어간다) — 글자만 띄운다
    const s = renderer.toScreen(flipAt[0].x, flipAt[0].y);
    hud.float('플립!', s.x, s.y - 20, 'flip');
  }
  const coinsAt = sum.coinsAt.filter(finitePos);
  for (const c of coinsAt) renderer.addEffect({ type: 'ring', x: c.x, y: c.y, hue: 48, life: 0.4 });
  if (coinsAt.length && Number.isFinite(sum.coinValue)) {
    const s = renderer.toScreen(coinsAt[0].x, coinsAt[0].y);
    hud.float('+' + fmt(sum.coinValue), s.x, s.y - 14, 'coin');
  }
  // 갈라짐: 진자마다 초당 최대 한 번 작은 글자
  for (const sp of sum.splitAt.filter(finitePos)) {
    if (now - (lastSplitShown[sp.i] || 0) < 1000) continue;
    lastSplitShown[sp.i] = now;
    const s = renderer.toScreen(sp.x, sp.y);
    hud.float('갈라짐', s.x, s.y - 12, 'split');
  }

  if (!realState) {
    const sold = maybeAutoSell(state, ctx);
    if (sold > 0) onSold(sold);
  }

  hud.update({
    money: state.money,
    rate: windowRate(state.totalWin),
    butterflies: state.butterflies,
    canPrestige: canPrestige(state) && !realState,
    prestigeHint: `이번 판 누적 ${fmt(state.runEarned)} / 필요 ${fmt(prestigeThreshold(state.prestiges))}`,
    coverage: coverageNow(state, ctx),
    sellValue: previewSale(state, ctx),
    painted: state.paint.painted,
    chaos: meanChaos(state, held),
  });
  panelTimer += real;
  if (panelTimer >= 0.1) { panelTimer = 0; panel.update(state); dials.update(state); }
  statsTimer += real;
  if (statsTimer >= 0.5) { statsTimer = 0; panel.updateStats(state, palette.name); }

  renderer.drawFrame(state, ctx.phys, ctx.pivots, pal, held, real);

  saveTimer += real;
  if (saveTimer >= SAVE_EVERY) { saveTimer = 0; persist(); }
}
requestAnimationFrame(frame);

/* 주소 끝에 #dev 를 붙이면 콘솔에서 상태를 만질 수 있다. 예: tycoon.state.money = 1e6 */
if (location.hash === '#dev') {
  window.tycoon = {
    get state() { return state; },
    set state(s) { state = syncStructure(s); afterStructureChange(); },
    ctx: () => ctx,
  };
}
