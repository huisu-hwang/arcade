/* 리그 저장. 읽은 값은 모양을 전부 검사하고, 하나라도 이상하면 null(새 리그로 시작).
 * 저장소가 없거나 접근이 예외를 던져도(사생활 모드 등) 게임은 돌아야 한다. */

export const STORAGE_KEY = 'marble-league-v1';
const N = 12;

export const serialize = (league) => JSON.stringify(league);

const isCount = (v) => Number.isFinite(v) && v >= 0;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validTable(t) {
  return Array.isArray(t) && t.length === N && t.every((row, i) => row && row.id === i
    && isCount(row.points) && Array.isArray(row.places) && row.places.length === N && row.places.every(isCount)
    && (row.lastPlace === null || isInt(row.lastPlace, 1, N)));
}

function validCareer(c) {
  return Array.isArray(c) && c.length === N && c.every((row, i) => row && row.id === i
    && isCount(row.seasonWins) && isCount(row.raceWins) && isCount(row.podiums));
}

function validHistory(h) {
  return Array.isArray(h) && h.every((e) => e && isInt(e.season, 1, Infinity) && isInt(e.champion, 0, N - 1)
    && Array.isArray(e.order) && e.order.length === N);
}

export function deserialize(text) {
  let v;
  try { v = JSON.parse(text); } catch { return null; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  if (v.version !== 1) return null;
  if (!isInt(v.seed, 0, 2 ** 32 - 1) || !isInt(v.season, 1, Infinity) || !isInt(v.race, 1, N)) return null;
  if (!validTable(v.table) || !validCareer(v.career) || !validHistory(v.history)) return null;
  return v;
}

export function loadLeague(storage) {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    return text == null ? null : deserialize(text);
  } catch { return null; }
}

export function saveLeague(storage, league) {
  if (!storage) return false;
  try { storage.setItem(STORAGE_KEY, serialize(league)); return true; } catch { return false; }
}
