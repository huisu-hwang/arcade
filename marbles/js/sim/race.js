/* 경주 하나: 대기 → 게이트 열림 → 달리기 → 끝. step()이 물리 한 스텝과 규칙을 돌리고 이벤트를 낸다.
 * 시간은 정수 스텝 카운터로 센다(실수를 더해 가면 출발이 한 스텝 밀린다). */
import { TUNING as T } from './tuning.js';
import { createRng, hashSeed } from './rng.js';
import { sub, dot } from './geom.js';
import { buildCourse } from './course.js';
import { createRaceWorld } from './physics.js';
import { createStuckWatch, stuckStep, crossingTime, sortCrossings, raceOrder, shouldEnd, nudgeVelocity } from './raceRules.js';

/** initPhysics()가 끝난 뒤에 부른다. grid[slot] = 구슬 id. */
export function createRace({ seed, grid, course = buildCourse(seed) }) {
  const world = createRaceWorld(course);
  const rng = createRng(hashSeed(seed, 3));
  const goStep = Math.round(T.readyTime / T.step);
  const finishIndex = course.modules.length - 1;
  const finishD = (pos) => dot(sub(pos, course.finish.pos), course.finish.normal);

  const marbles = [], watch = [], prevD = [];
  grid.forEach((id, slot) => {
    const pos = course.slots[slot].slice();
    world.addMarble(id, pos);
    const loc = course.locate(0, pos);
    marbles[id] = {
      id, status: 'racing', moduleIndex: loc.moduleIndex, progress: loc.s, place: null, finishTime: null, nudges: 0,
      pos, prevPos: pos.slice(), quat: [0, 0, 0, 1], prevQuat: [0, 0, 0, 1],
    };
    watch[id] = createStuckWatch();
    prevD[id] = null;
  });

  let n = 0, places = 0;
  const race = {
    seed, course, grid, marbles,
    phase: 'ready', time: 0, raceTime: 0, firstFinish: null, duration: null,

    step() {
      const events = [];
      for (const m of marbles) { m.prevPos = m.pos.slice(); m.prevQuat = m.quat.slice(); }
      world.step();
      n++;
      race.time = n * T.step;
      if (race.phase === 'ready' && n === goStep) {
        world.openGate();
        race.phase = 'running';
        events.push({ type: 'go' });
      }
      if (race.phase !== 'ready') race.raceTime = (n - goStep) * T.step;

      for (const m of marbles) {
        const p = world.position(m.id);
        if (p) { m.pos = p; m.quat = world.rotation(m.id); }
      }
      if (race.phase !== 'running') return events;

      const out = (m, reason, remove) => {
        m.status = reason;
        if (remove) world.removeMarble(m.id);
        events.push({ type: 'out', id: m.id, reason });
      };
      const crossings = [];
      for (const m of marbles) {
        if (m.status !== 'racing') continue;
        const wasInFinish = m.moduleIndex === finishIndex;
        const loc = course.locate(m.moduleIndex, m.pos, m.progress);
        m.moduleIndex = loc.moduleIndex; m.progress = loc.s;
        if (m.pos[1] < course.minY - T.fallMargin) { out(m, 'fell', true); continue; }

        if (m.moduleIndex === finishIndex) {
          const d = finishD(m.pos);
          if (wasInFinish && prevD[m.id] !== null) {
            const t = crossingTime(prevD[m.id], d, race.raceTime, T.step);
            if (t !== null) { crossings.push({ id: m.id, t }); prevD[m.id] = d; continue; }
          }
          prevD[m.id] = d;
        }

        const st = stuckStep(watch[m.id], m.progress, race.raceTime);
        if (st === 'nudge') {
          world.nudge(m.id, nudgeVelocity(rng, course.frameAt(m.progress).fwd));
          m.nudges = watch[m.id].nudges;
          events.push({ type: 'nudge', id: m.id });
        } else if (st === 'stuck') {
          out(m, 'stuck', true);
        }
      }

      for (const c of sortCrossings(crossings)) {
        const m = marbles[c.id];
        m.status = 'finished'; m.place = ++places; m.finishTime = c.t;
        if (race.firstFinish === null) race.firstFinish = c.t;
        events.push({ type: 'finish', id: c.id, place: m.place, time: c.t });
      }

      if (shouldEnd({ marbles, raceTime: race.raceTime, firstFinish: race.firstFinish })) {
        for (const m of marbles) if (m.status === 'racing') out(m, 'timeout', false);
        race.phase = 'done';
        race.duration = race.raceTime;
        events.push({ type: 'done' });
      }
      return events;
    },

    order() { return raceOrder(marbles); },

    result() {
      return race.order().map((id) => {
        const m = marbles[id];
        return { id, place: m.place, status: m.status, time: m.finishTime };
      });
    },

    dispose() { world.dispose(); },
  };
  return race;
}
