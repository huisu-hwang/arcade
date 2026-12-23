/* 타이틀 배경: 두 행성이 끝없는 곧은 길을 90 BPM으로 굴러간다.
   게임 그리기(drawScene)를 그대로 쓰도록 곧은 길 레벨을 만들어 자동 스냅숏으로 그린다. */

import { createTempoMap } from '../music/tempo.js';
import { buildTimeline } from '../chart/events.js';
import { autoSnapshot } from '../game/auto.js';
import { createView, drawScene } from './scene.js';

const BPM = 90;
const TILES = 4000;            // 44분 남짓 — 돌아 감길 일이 없다

export function createTitle() {
  const tempo = createTempoMap([{ beat: 0, bpm: BPM }]);
  const tiles = Array.from({ length: TILES }, (_, i) => ({
    i, beat: i, sec: tempo.beatToSec(i), half: 1, delta: 180, spin: -1, heading: 0,
    x: i, y: 0, twirl: false, checkpoint: false, speedChange: null, section: '',
  }));
  const level = {
    song: { tempo, meter: [4, 4] }, tiles, checkpoints: [0], theme: 'night',
    timeline: buildTimeline([{ at: '1.1', type: 'pulse', strength: 0.04, every: 1 }], [4, 4]),
  };
  return { level, view: createView() };
}

/** t = 타이틀이 열린 뒤 지난 초 */
export function drawTitle(g, w, h, dpr, title, t, dt) {
  const snap = autoSnapshot(title.level, t + 2);
  drawScene(g, w, h, dpr, title.level, snap, title.view, dt, { hud: false });
}
