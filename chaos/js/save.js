/* 저장·복원. localStorage 키 하나에 JSON. 격자는 base64 비트, 플립 추적기는 저장하지 않고 다시 만든다. (스펙 §7)
 * 복원은 의심 많게: 빠진 필드는 기본값, 모양이 안 맞는 값은 버린다. 저장이 깨져도 게임은 뜬다. */

import { SAVE_VERSION, createState } from './econ/state.js';
import { serializeGrid, deserializeGrid, createGrid } from './world/paint.js';
import { syncStructure } from './sim.js';
import { UPGRADE_BY_ID, DEFAULT_DIALS, clampDials, levelCap } from './econ/upgrades.js';

export const SAVE_KEY = 'chaos-tycoon.v1';
// 자유 모드에서 한계가 없는 레벨은 예전 최대 + 2000까지만 읽는다 — 망가진 저장만 막는다. 거기서 배율은 약 1e82로 유한하고
// (1.1^k는 약 +7420에서 Infinity가 된다), 정상 플레이는 비용이 넘치는 약 +2260 근처에서 멈춘다.
export const MAX_SAVED_OVER = 2000;

export function serialize(state, now = 0) {
  const { flips, chaos, paint, ...rest } = state;      // 플립·쌍둥이 추적기는 계산용이라 저장하지 않는다
  return { ...rest, paint: serializeGrid(paint), savedAt: now };
}

/** 버전이 낮은 저장을 현재 형태로. v1의 kinWin(운동 수익 창)은 뜻이 달라져서 버린다 — 기준 창은 빈 채로 시작한다. */
export function migrate(raw) {
  if (!(raw.version >= 2)) {
    const { kinWin, ...rest } = raw;
    return rest;
  }
  return raw;
}

const num = (v) => (Number.isFinite(v) ? v : 0);

function pickNumbers(obj, template) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const k of Object.keys(template)) if (Number.isFinite(obj[k])) out[k] = obj[k];
  return out;
}

function validPendulums(arr) {
  if (!Array.isArray(arr) || !arr.length) return null;
  const ok = arr.every((p) => Array.isArray(p?.theta) && Array.isArray(p?.omega)
    && p.theta.length === p.omega.length && p.theta.length >= 2
    && p.theta.every(Number.isFinite) && p.omega.every(Number.isFinite));
  return ok ? arr.map((p) => ({ theta: p.theta.slice(), omega: p.omega.slice() })) : null;
}

function validWindow(w) {
  if (!w || !Array.isArray(w.buckets) || !w.buckets.length || !w.buckets.every(Number.isFinite) || !Number.isInteger(w.idx)) return null;
  return { buckets: w.buckets.slice(), idx: ((w.idx % w.buckets.length) + w.buckets.length) % w.buckets.length, clock: num(w.clock) };
}

export function deserialize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = migrate(raw);
  const base = createState(Number.isFinite(r?.rng?.s) ? r.rng.s : 1);

  // 레벨을 각각 0~상한 정수로 클램프. 자유 모드면 수익 배율 넷은 안전 상한까지, 나머지는 예전 최대까지
  const endingSeen = !!r.endingSeen;
  const levelsPicked = pickNumbers(r.levels, base.levels);
  const levels = { ...base.levels };
  for (const k of Object.keys(base.levels)) {
    const max = UPGRADE_BY_ID[k] ? Math.min(levelCap(k, endingSeen), UPGRADE_BY_ID[k].max + MAX_SAVED_OVER) : 0;
    levels[k] = Math.min(max, Math.max(0, Math.floor(levelsPicked[k] ?? 0)));
  }

  // 격자를 try/catch로 파싱. 깨진 base64는 빈 격자로 복구.
  let paint;
  try {
    paint = typeof r.paint === 'string' ? deserializeGrid(r.paint) : createGrid();
  } catch {
    paint = createGrid();
  }

  const s = {
    ...base,
    money: num(r.money),
    runEarned: num(r.runEarned),
    butterflies: Math.max(0, Math.floor(num(r.butterflies))),
    prestiges: Math.max(0, Math.floor(num(r.prestiges))),
    endingSeen,
    levels,
    stats: { ...base.stats, ...pickNumbers(r.stats, base.stats) },
    pendulums: validPendulums(r.pendulums) || base.pendulums,
    coins: Array.isArray(r.coins) ? r.coins.filter((c) => Number.isFinite(c?.x) && Number.isFinite(c?.y)).map((c) => ({ x: c.x, y: c.y })) : [],
    coinTimer: num(r.coinTimer),
    paint,
    dials: clampDials(levels, { ...DEFAULT_DIALS, ...pickNumbers(r.dials, DEFAULT_DIALS) }),
    canvasAge: Math.max(0, num(r.canvasAge)),
    baseWin: validWindow(r.baseWin) || base.baseWin,
    chaos: null,
    totalWin: validWindow(r.totalWin) || base.totalWin,
    savedAt: num(r.savedAt),
    version: SAVE_VERSION,
    flips: null,
  };
  return syncStructure(s);
}

export function save(state, storage, now = Date.now()) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(serialize(state, now)));
    return true;
  } catch {
    return false;
  }
}

export function load(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    return raw ? deserialize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function clear(storage) {
  try { storage.removeItem(SAVE_KEY); } catch { /* 저장소가 없으면 지울 것도 없다 */ }
}
