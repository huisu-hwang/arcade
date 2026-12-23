/* 저장과 복원. 저장소(localStorage 모양)와 현재 시각은 바깥에서 받으므로 이 모듈은 순수하다.
 * 깨졌거나 옛 버전이거나 손으로 고친 데이터는 null로 돌려, 부르는 쪽이 새 판으로 시작하게 한다. */

import { C, LINES, BUILDINGS, BRANCHES, MAP } from './data.js';
import { incomeOf } from './economy.js';

export const SAVE_KEY = 'army-tycoon.v1';

const SIDES = ['player', 'enemy'];
const POINT_IDS = MAP.points.map((p) => p.id);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const fin = (...xs) => xs.every(Number.isFinite);
const int = (x, min = 0) => Number.isInteger(x) && x >= min;
const isLine = (l) => Object.hasOwn(LINES, l);
const placeOk = (p) => p === 'base' || POINT_IDS.includes(p);

function buildingOk(b) {
  return isObj(b) && int(b.id, 1) && Object.hasOwn(BUILDINGS, b.kind) && int(b.level, 1) && fin(b.progress) && b.progress >= 0
    && (b.produce === null || BUILDINGS[b.kind].lines.includes(b.produce));
}

function researchOk(r) {
  return isObj(r) && Object.keys(BRANCHES).every((br) => {
    const x = r[br];
    return x === null || (isObj(x) && BRANCHES[br].includes(x.line) && int(x.toCap, 1) && fin(x.left));
  });
}

function sideOk(s, side) {
  if (!isObj(s) || !fin(s.money, s.dispatchIn) || !int(s.slots, C.START_SLOTS) || typeof s.auto !== 'boolean') return false;
  if (!Array.isArray(s.buildings) || s.buildings.length > s.slots || !s.buildings.every(buildingOk)) return false;
  if (!isObj(s.caps) || !Object.keys(LINES).every((l) => int(s.caps[l]))) return false;
  if (!researchOk(s.research)) return false;
  return side !== 'enemy' || (isObj(s.ai) && fin(s.ai.thinkIn));
}

function pointOk(p, i) {
  return isObj(p) && p.id === POINT_IDS[i] && fin(p.gauge) && Math.abs(p.gauge) <= 100 && (p.owner === null || SIDES.includes(p.owner));
}

function unitOk(u) {
  return isObj(u) && int(u.id, 1) && SIDES.includes(u.side) && isLine(u.line) && int(u.level, 1)
    && fin(u.hp, u.x, u.y, u.px, u.py, u.tx, u.ty, u.ang, u.cd)
    && placeOk(u.dest) && (u.at === null || placeOk(u.at)) && (u.target === null || int(u.target, 1))
    && (u.manual === undefined || typeof u.manual === 'boolean');
}

function valid(s) {
  if (!isObj(s) || s.version !== 1 || !int(s.rng) || !fin(s.time) || !int(s.nextId, 1) || typeof s.paused !== 'boolean') return false;
  if (!isObj(s.sides) || !SIDES.every((side) => sideOk(s.sides[side], side))) return false;
  if (!Array.isArray(s.points) || s.points.length !== POINT_IDS.length || !s.points.every(pointOk)) return false;
  return Array.isArray(s.units) && s.units.every(unitOk);
}

export function serialize(state, nowMs) {
  return JSON.stringify({ ...state, events: undefined, savedAt: nowMs });
}

// 검증에 통과한 상태(events는 빈 배열) 또는 null
export function deserialize(text) {
  let o;
  try { o = JSON.parse(text); } catch { return null; }
  if (!valid(o)) return null;
  delete o.savedAt;
  o.events = [];
  return o;
}

export function offlineCredit(state, seconds) {
  const sec = Math.min(Math.max(0, Number.isFinite(seconds) ? seconds : 0), C.OFFLINE_MAX);
  return sec * incomeOf(state, 'player') * C.OFFLINE_RATE;
}

export function saveGame(storage, state, nowMs) {
  storage.setItem(SAVE_KEY, serialize(state, nowMs));
}

// { state, awaySec, credit } 또는 null. credit은 이미 플레이어 돈에 더해져 있다.
export function loadGame(storage, nowMs) {
  const text = storage.getItem(SAVE_KEY);
  if (!text) return null;
  let savedAt = 0;
  try { savedAt = JSON.parse(text).savedAt; } catch { return null; }
  const state = deserialize(text);
  if (!state) return null;
  const awaySec = Number.isFinite(savedAt) ? Math.max(0, (nowMs - savedAt) / 1000) : 0;
  const credit = offlineCredit(state, awaySec);
  state.sides.player.money += credit;
  return { state, awaySec, credit };
}

export function clearSave(storage) {
  storage.removeItem(SAVE_KEY);
}

// 언제 저장할지. tick은 10초마다와 페이지를 닫을 때, hide는 탭을 숨길 때 부른다.
// 숨긴 동안에는 저장하지 않는다: 숨긴 순간의 savedAt이 자리 비움 시작 시각으로 남아야 하고,
// 멈춘 숨은 탭이 다른 탭의 진행을 덮어쓰면 안 된다.
export function createSaver(storage, getState, isHidden, now) {
  return {
    tick() { if (!isHidden()) saveGame(storage, getState(), now()); },
    hide() { saveGame(storage, getState(), now()); },
  };
}
