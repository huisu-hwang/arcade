/* 플레이 상태기계. 시간은 판정 기준 곡 시각(초, 오프셋은 호출하는 쪽이 이미 뺐다)으로 받는다.
   ready → countdown(시작 타일 정박까지) → playing → failed(체크포인트로 다시) / cleared */

import { windowsFor, judge, countsOf } from './judge.js';

export const pivotPlanet = (i) => (i % 2 === 0 ? 'fire' : 'ice');

/** 판이 돌고 있는 단계 — 창을 떠나면 그만둘 단계다. 결과(cleared)·대기(ready)는 남긴다. */
export const isActivePhase = (phase) => phase === 'countdown' || phase === 'playing' || phase === 'failed';

export function createPlay(level, { difficulty = 'normal', noFail = false } = {}) {
  const { tiles } = level;
  const tempo = level.song.tempo;
  const last = tiles.length - 1;
  const cpSet = new Set(level.checkpoints.filter((i) => i > 0));

  const state = {
    phase: 'ready',
    pivot: 0,
    checkpoint: 0,
    results: Array(tiles.length).fill(null),
    tooEarly: Array(tiles.length).fill(0),
    fails: 0,
    reached: [],
    failSec: null,
  };

  const lateEdge = (i) => tiles[i].sec + windowsFor(tiles, i, difficulty).late.far;

  function arrive(i) {
    state.pivot = i;
    if (cpSet.has(i)) {
      state.checkpoint = i;
      if (!state.reached.includes(i)) state.reached.push(i);
    }
    if (i === last) state.phase = 'cleared';
  }

  function startIfDue(sec) {
    if (state.phase === 'countdown' && sec >= tiles[state.pivot].sec) state.phase = 'playing';
  }

  return {
    state,

    begin(fromTile = state.checkpoint) {
      state.pivot = fromTile;
      state.phase = 'countdown';
      state.failSec = null;
      for (let i = fromTile + 1; i < tiles.length; i++) { state.results[i] = null; state.tooEarly[i] = 0; }
      return { audioFromSec: tempo.beatToSec(tiles[fromTile].beat - 4) };
    },

    press(sec) {
      startIfDue(sec);
      if (state.phase !== 'playing') return null;
      const next = state.pivot + 1;
      if (next > last) return null;
      const kind = judge(sec - tiles[next].sec, windowsFor(tiles, next, difficulty));
      if (kind === 'miss') return null;              // 범위를 지난 누름: 같은 시각의 update가 미스로 처리한다
      if (kind === 'tooEarly') {
        state.tooEarly[next]++;
        return { kind, tile: next, tileSec: tiles[next].sec };
      }
      state.results[next] = kind;
      arrive(next);
      return { kind, tile: next, tileSec: tiles[next].sec };
    },

    update(sec) {
      startIfDue(sec);
      const events = [];
      while (state.phase === 'playing' && state.pivot < last && sec > lateEdge(state.pivot + 1)) {
        const next = state.pivot + 1;
        state.results[next] = 'miss';
        if (noFail) {
          events.push({ type: 'miss', tile: next });
          arrive(next);
          if (state.phase === 'cleared') events.push({ type: 'clear' });
        } else {
          state.fails++;
          state.phase = 'failed';
          state.failSec = sec;
          events.push({ type: 'fail', tile: next });
        }
      }
      return events;
    },

    counts: () => countsOf(state.results, state.tooEarly),
  };
}
