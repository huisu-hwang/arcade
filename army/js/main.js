/* 연결: 불러오기·저장, 고정 틱 루프, 그리기, 조작. 규칙은 core에, 그림과 패널은 ui에 있다. */

import { DT } from './core/data.js';
import { createState } from './core/state.js';
import { step, togglePause } from './core/sim.js';
import { loadGame, offlineCredit, clearSave, createSaver } from './core/save.js';
import { build, upgrade, setProduce } from './core/buildings.js';
import { buySlot } from './core/economy.js';
import { startResearch } from './core/research.js';
import { levelUpUnits, disbandUnits } from './core/units.js';
import { sendUnits } from './core/move.js';
import { fitView, toWorld } from './ui/view.js';
import { framePlan } from './ui/loop.js';
import { Effects } from './ui/effects.js';
import { render } from './ui/render.js';
import { fmt } from './ui/format.js';
import { pickUnit, unitsInBox, pointAt, baseAt, pruneSelection } from './ui/select.js';
import { createHud } from './ui/hud.js';
import { createPanels } from './ui/panels.js';
import { createBar, levelUpPlan } from './ui/bar.js';

const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const toastEl = document.getElementById('toast');

const newSeed = () => (Date.now() % 4294967296) >>> 0;
const loaded = loadGame(localStorage, Date.now());
let state = loaded ? loaded.state : createState(newSeed());
const effects = new Effects();
const ui = { selected: new Set(), drag: null, dpr: 1, t: 0, frame: 0, effects, tab: 'build', buildPick: null };
let view = fitView(1, 1);

let toastTimer = 0;
function toast(text) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3000);
}
// 새로고침 같은 짧은 공백은 알리지 않는다(돈은 그대로 준다)
const awayToast = (credit, sec) => { if (sec >= 10 && credit >= 1) toast(`자리 비운 동안 +${fmt(Math.floor(credit))}원`); };

function giveAway(sec) {
  const credit = offlineCredit(state, sec);
  state.sides.player.money += credit;
  awayToast(credit, sec);
}

// ---------- 행동: 실패하면 이유를 알림으로 ----------
const REASON = { money: '돈이 모자라요', slots: '빈 칸이 없어요. 본진을 넓히세요', locked: '연구가 먼저 필요해요', busy: '이 병과는 다른 연구 중이에요', bad: '지금은 할 수 없어요' };
function attempt(result) {
  if (!result.ok) toast(REASON[result.reason] || REASON.bad);
  return result.ok;
}
const act = {
  build: (kind) => attempt(build(state, 'player', kind)),
  upgrade: (id) => attempt(upgrade(state, 'player', id)),
  setProduce: (id, line) => attempt(setProduce(state, 'player', id, line)),
  buySlot: () => attempt(buySlot(state, 'player')),
  research: (line) => attempt(startResearch(state, 'player', line)),
  levelUp(ids) {
    const plan = levelUpPlan(state, ids);
    if (!plan.n) return toast('연구로 상한을 먼저 올리세요');
    const n = levelUpUnits(state, 'player', ids);
    if (!n) toast(REASON.money);
    else if (n < plan.n) toast(`${n}대만 올렸어요 (돈이 모자라요)`);
  },
  send(ids, dest) { if (ids.length) sendUnits(state, 'player', ids, dest, true); },
  disband(ids) {
    if (!ids.length) return;
    if (!confirm(`고른 유닛 ${ids.length}대를 해산할까요? 되돌릴 수 없고 돈도 돌려받지 못해요.`)) return;
    const n = disbandUnits(state, 'player', ids);
    for (const id of ids) ui.selected.delete(id);
    if (n) toast(`${n}대를 해산했어요`);
  },
  toggleAuto() { state.sides.player.auto = !state.sides.player.auto; },
  togglePause() { togglePause(state); },
  reset() {
    if (!confirm('처음부터 다시 시작할까요? 지금 판의 저장이 지워집니다.')) return;
    clearSave(localStorage);
    state = createState(newSeed());
    ui.selected.clear();
    ui.buildPick = null;
    effects.items = [];
    saver.tick();
  },
};

const hud = createHud(document.getElementById('hud'), act);
const panels = createPanels(document.getElementById('panel'), act, ui);
const bar = createBar(document.getElementById('bar'), act, ui);

// ---------- 지도 조작 ----------
function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  ui.dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(r.width * ui.dpr));
  canvas.height = Math.max(1, Math.round(r.height * ui.dpr));
  view = fitView(r.width, r.height);
}
window.addEventListener('resize', resize);
resize();

const worldOf = (e) => {
  const r = canvas.getBoundingClientRect();
  return toWorld(view, e.clientX - r.left, e.clientY - r.top);
};
let press = null;   // { sx, sy, w }

// 고른 병력을 그 자리(거점이나 본진)로 보낸다. 보낼 곳이 아니면 false
function commandAt(w) {
  if (!ui.selected.size) return false;
  const dest = pointAt(w.x, w.y) || (baseAt('player', w.x, w.y) ? 'base' : null);
  if (!dest) return false;
  act.send([...ui.selected], dest);
  return true;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2) { commandAt(worldOf(e)); return; }
  if (e.button !== 0) return;
  press = { sx: e.clientX, sy: e.clientY, w: worldOf(e), shift: e.shiftKey };
});
window.addEventListener('mousemove', (e) => {
  if (!press) return;
  if (!ui.drag && Math.hypot(e.clientX - press.sx, e.clientY - press.sy) < 6) return;
  const w = worldOf(e);
  ui.drag = { x1: press.w.x, y1: press.w.y, x2: w.x, y2: w.y };
});
window.addEventListener('mouseup', (e) => {
  if (!press || e.button !== 0) return;
  const { w, shift } = press;
  press = null;
  if (ui.drag) {
    const ids = unitsInBox(state, 'player', ui.drag);
    ui.drag = null;
    if (!shift) ui.selected.clear();
    for (const id of ids) ui.selected.add(id);
    return;
  }
  if (!shift && commandAt(w)) return;
  const id = pickUnit(state, 'player', w.x, w.y);
  if (id !== null) {
    if (!shift) ui.selected.clear();
    if (shift && ui.selected.has(id)) ui.selected.delete(id); else ui.selected.add(id);
  } else if (!shift) ui.selected.clear();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { ui.selected.clear(); ui.buildPick = null; }
  if (e.key === 'Delete' && ui.selected.size) act.disband([...ui.selected]);
  if (e.code === 'Space') {
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    act.togglePause();
  }
});

// ---------- 저장과 자리 비움 ----------
// 숨긴 동안에는 저장하지 않는다(createSaver 설명). 숨기는 순간 한 번 저장한다
const saver = createSaver(localStorage, () => state, () => document.hidden, () => Date.now());
setInterval(saver.tick, 10_000);
window.addEventListener('beforeunload', saver.tick);

let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    saver.hide();
  } else if (hiddenAt !== null) {
    giveAway((Date.now() - hiddenAt) / 1000);
    hiddenAt = null;
    last = performance.now();
    accum = 0;
  }
});

// ---------- 루프 ----------
let last = performance.now();
let accum = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  const plan = framePlan(accum, now - last);
  last = now;
  accum = plan.accum;
  if (plan.awaySec && hiddenAt === null) giveAway(plan.awaySec);
  for (let i = 0; i < plan.steps; i++) step(state);
  effects.ingest(state.events);
  state.events.length = 0;
  effects.update(Math.min(0.1, plan.steps * DT || 0.016));
  if (ui.selected.size) {
    const kept = pruneSelection(state, 'player', [...ui.selected]);
    if (kept.length !== ui.selected.size) ui.selected = new Set(kept);
  }
  ui.t = state.time;
  ui.frame++;
  render(ctx, view, state, state.paused ? 1 : accum / DT, ui);
  hud.update(state);
  panels.update(state);
  bar.update(state, ui);
}
requestAnimationFrame(frame);

if (loaded) awayToast(loaded.credit, loaded.awaySec);

// 브라우저 확인용 손잡이
window.__army = { get state() { return state; }, set state(s) { state = s; }, ui };
