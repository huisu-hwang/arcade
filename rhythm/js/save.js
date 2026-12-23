/* 설정과 기록 저장 (localStorage 또는 같은 모양의 저장소). 실패하면 기본값/메모리로만 동작.
   읽은 값은 sanitize로 고친다 — 1단계 저장값이나 손으로 깨진 값으로도 게임이 돌아야 한다. */

export const KEY = 'two-planets.v1';
export const GRADES = ['완벽', 'S', 'A', 'B', 'C'];          // 좋은 순
const DIFFICULTIES = ['lenient', 'normal', 'strict'];

export function defaultData() {
  return {
    settings: { offsetMs: 0, difficulty: 'normal', noFail: false, musicVol: 0.8, hitVol: 0.8, reduceFlash: false, unlockAll: false },
    records: {},
  };
}

export function emptyRecord() {
  return { cleared: false, bestAccuracy: null, bestGrade: null, noMiss: false, perfect: false, reached: [] };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const uniqSorted = (xs) => [...new Set(xs)].sort((a, b) => a - b);

function sanitizeRecord(r) {
  return {
    cleared: r.cleared === true,
    bestAccuracy: typeof r.bestAccuracy === 'number' && r.bestAccuracy >= 0 && r.bestAccuracy <= 1 ? r.bestAccuracy : null,
    bestGrade: GRADES.includes(r.bestGrade) ? r.bestGrade : null,
    noMiss: r.noMiss === true,
    perfect: r.perfect === true,
    reached: Array.isArray(r.reached) ? uniqSorted(r.reached.filter(Number.isInteger)) : [],
  };
}

export function sanitize(raw) {
  const d = defaultData();
  const s = isObj(raw) && isObj(raw.settings) ? raw.settings : {};
  const off = Number(s.offsetMs);
  const vol = (v, dflt) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : dflt);
  const bool = (v, dflt) => (typeof v === 'boolean' ? v : dflt);
  const settings = {
    offsetMs: s.offsetMs !== null && s.offsetMs !== '' && Number.isFinite(off) ? clamp(Math.round(off), -300, 300) : 0,
    difficulty: DIFFICULTIES.includes(s.difficulty) ? s.difficulty : 'normal',
    noFail: bool(s.noFail, d.settings.noFail),
    musicVol: vol(s.musicVol, d.settings.musicVol),
    hitVol: vol(s.hitVol, d.settings.hitVol),
    reduceFlash: bool(s.reduceFlash, d.settings.reduceFlash),
    unlockAll: bool(s.unlockAll, d.settings.unlockAll),
  };
  const records = {};
  if (isObj(raw) && isObj(raw.records)) {
    for (const [id, r] of Object.entries(raw.records)) if (isObj(r)) records[id] = sanitizeRecord(r);
  }
  return { settings, records };
}

export function loadData(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (raw === null || raw === undefined) return defaultData();
    return sanitize(JSON.parse(raw));
  } catch {
    return defaultData();
  }
}

export function saveData(storage, data) {
  try {
    storage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

const withRecord = (data, songId, fn) => {
  const rec = fn({ ...emptyRecord(), ...data.records[songId] });
  return { ...data, settings: { ...data.settings }, records: { ...data.records, [songId]: rec } };
};

/** 클리어 기록. 원본은 바꾸지 않는다. → { data, newBest } */
export function recordClear(data, songId, { accuracy, grade, fails, misses }) {
  const prev = data.records[songId]?.bestAccuracy ?? null;
  const newBest = prev === null || accuracy > prev + 1e-12;
  const next = withRecord(data, songId, (r) => ({
    ...r,
    cleared: true,
    bestAccuracy: prev === null ? accuracy : Math.max(prev, accuracy),
    bestGrade: r.bestGrade === null || GRADES.indexOf(grade) < GRADES.indexOf(r.bestGrade) ? grade : r.bestGrade,
    noMiss: r.noMiss || (fails === 0 && misses === 0),
    perfect: r.perfect || grade === '완벽',
  }));
  return { data: next, newBest };
}

/** 도달한 체크포인트(타일 번호) 합치기. 원본은 바꾸지 않는다. */
export function addReached(data, songId, tiles) {
  return withRecord(data, songId, (r) => ({ ...r, reached: uniqSorted([...r.reached, ...tiles]) }));
}

export function isUnlocked(data, catalog, index) {
  return index === 0 || data.settings.unlockAll || data.records[catalog[index - 1].id]?.cleared === true;
}
