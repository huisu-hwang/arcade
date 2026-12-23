/* 리그 규칙: 경주 점수, 시즌 순위와 동점 규칙, 출발 칸 순환, 시즌 마감과 통산 기록.
 * 함수는 원래 리그를 바꾸지 않고 새 리그를 돌려준다. */
import { createRng, hashSeed } from './rng.js';

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];
export const RACES_PER_SEASON = 12;
const N = 12;
const IDS = [...Array(N).keys()];

const emptyTable = () => IDS.map((id) => ({ id, points: 0, places: Array(N).fill(0), lastPlace: null }));

export function createLeague(seed) {
  return {
    version: 1,
    seed: seed >>> 0,
    season: 1,
    race: 1,
    table: emptyTable(),
    history: [],
    career: IDS.map((id) => ({ id, seasonWins: 0, raceWins: 0, podiums: 0 })),
  };
}

export const raceSeed = (league) => hashSeed(league.seed, league.season, league.race);

/** 칸 s(0~5가 앞줄)에 설 구슬 id. 시즌마다 섞은 순서를 경주마다 한 칸씩 돌려서,
 *  한 시즌 12경주 동안 모든 구슬이 모든 칸을 정확히 한 번씩 쓴다. */
export function gridFor(league) {
  const rng = createRng(hashSeed(league.seed, league.season, 999));
  const perm = IDS.slice();
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  return IDS.map((s) => perm[(s + league.race - 1) % N]);
}

/** 시즌 순위: 점수 → 1위 횟수 → 2위 횟수 … → 마지막 경주 순위 → id. */
export function standings(table) {
  return table.slice().sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    for (let k = 0; k < N; k++) if (b.places[k] !== a.places[k]) return b.places[k] - a.places[k];
    const la = a.lastPlace ?? Infinity, lb = b.lastPlace ?? Infinity;
    if (la !== lb) return la - lb;
    return a.id - b.id;
  }).map((row) => row.id);
}

/** result: 최종 순서의 { id, place, status, time }. 결승한 구슬만 순위 점수를 받는다. */
export function applyResult(league, result) {
  const lg = structuredClone(league);
  result.forEach((r, i) => {
    const row = lg.table[r.id];
    row.lastPlace = i + 1;
    if (r.status !== 'finished') return;
    row.points += POINTS[r.place - 1];
    row.places[r.place - 1]++;
    if (r.place === 1) lg.career[r.id].raceWins++;
  });
  lg.race++;
  let seasonEnded = null;
  if (lg.race > RACES_PER_SEASON) {
    const order = standings(lg.table);
    seasonEnded = { season: lg.season, order, champion: order[0] };
    lg.history.push(seasonEnded);
    lg.career[order[0]].seasonWins++;
    for (const id of order.slice(0, 3)) lg.career[id].podiums++;
    lg.season++;
    lg.race = 1;
    lg.table = emptyTable();
  }
  return { league: lg, seasonEnded: seasonEnded && structuredClone(seasonEnded) };
}
