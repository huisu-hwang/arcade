/* 흐름: 경주 → 결과 화면 → 다음 경주를 끝없이. 경주가 끝나는 틱에만 리그에 반영하고 저장한다
 * (경주 도중에 닫으면 다시 열 때 같은 경주부터). tick() 하나가 물리 스텝 하나다. */
import { TUNING } from './sim/tuning.js';
import { POINTS, raceSeed, gridFor, applyResult } from './sim/league.js';

const ID12 = [...Array(12).keys()];

export function createFlow({ league, makeRace, save, intermission = TUNING.intermission, repeatSeed = null }) {
  const pauseTicks = Math.round(intermission / TUNING.step);
  let left = 0;

  const flow = {
    league, race: null, phase: 'racing', lastResult: null, header: null,
    tick() {
      const events = [...flow.race.step()];
      if (flow.phase === 'racing') {
        if (flow.race.phase === 'done') finishRace(events);
      } else if (--left === 0) {
        flow.race.dispose();
        startRace();
        events.push({ type: 'race', race: flow.race });
      }
      return events;
    },
  };

  function startRace() {
    const lg = flow.league;
    flow.race = repeatSeed !== null ? makeRace(repeatSeed, ID12.slice()) : makeRace(raceSeed(lg), gridFor(lg));
    flow.header = { season: lg.season, race: lg.race, name: flow.race.course.name };
    flow.phase = 'racing';
  }

  function finishRace(events) {
    const result = flow.race.result();
    const before = flow.league;
    const points = Array(12).fill(0);
    for (const r of result) if (r.status === 'finished') points[r.id] = POINTS[r.place - 1];
    const totals = ID12.map((id) => before.table[id].points + points[id]);   // 시즌이 끝나도 마감 직전 점수
    const { league: next, seasonEnded } = applyResult(before, result);
    flow.league = next;
    if (repeatSeed === null) save(next);
    flow.lastResult = { result, points, totals, seasonEnded };
    flow.phase = 'intermission';
    left = pauseTicks;
    events.push({ type: 'result', ...flow.lastResult });
  }

  startRace();
  return flow;
}
