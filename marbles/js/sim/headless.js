/* 화면 없이 경주 하나를 끝까지 돌려 요약한다(시험·튜닝용). */
import { initPhysics } from './physics.js';
import { createRace } from './race.js';
import { buildCourse } from './course.js';

const ID12 = [...Array(12).keys()];

/** incidents: 툭·탈락이 난 구슬과 그때 있던 조각 종류(튜닝 도구가 쓴다). */
export async function simulateRace(seed, { grid = ID12, middle } = {}) {
  await initPhysics();
  const t0 = performance.now();
  const race = createRace({ seed, grid, course: buildCourse(seed, { middle }) });
  const outs = { fell: 0, stuck: 0, timeout: 0 }, incidents = [];
  let nudges = 0;
  while (race.phase !== 'done') {
    for (const e of race.step()) {
      if (e.type !== 'nudge' && e.type !== 'out') continue;
      const m = race.marbles[e.id];
      incidents.push({ kind: e.type === 'nudge' ? 'nudge' : e.reason, id: e.id, module: race.course.modules[m.moduleIndex].type, moduleIndex: m.moduleIndex, t: race.raceTime });
      if (e.type === 'nudge') nudges++; else outs[e.reason]++;
    }
  }
  const result = race.result();
  const summary = {
    seed, result, duration: race.duration, firstFinish: race.firstFinish, nudges, outs,
    slotWins: result[0].status === 'finished' ? grid.indexOf(result[0].id) : -1,
    incidents, ms: 0,
  };
  race.dispose();
  summary.ms = performance.now() - t0;
  return summary;
}
