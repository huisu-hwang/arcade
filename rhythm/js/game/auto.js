/* 자동 스냅숏: 모든 타일을 정확히 눌렀다고 치고 곡 시각에서 바로 그릴 상태를 낸다.
   맵 미리보기의 게임 화면, 메인 홀 등 플레이 상태기계 없이 그릴 때 쓴다. */

import { fxAt } from '../chart/events.js';
import { countdownAt } from './countdown.js';

export function autoSnapshot(level, songSec) {
  const { tiles } = level;
  const beat = level.song.tempo.secToBeat(songSec);
  const last = tiles.length - 1;

  let lo = 0, hi = last;                       // 정박이 songSec 이하인 마지막 타일
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tiles[mid].sec <= songSec) lo = mid; else hi = mid - 1;
  }
  const pivot = lo;
  const phase = songSec < tiles[0].sec ? 'countdown' : songSec >= tiles[last].sec ? 'cleared' : 'playing';

  return {
    songSec, beat, phase, pivot, failSec: null, popups: [],
    countdown: phase === 'countdown' ? countdownAt(tiles[0].beat, beat) : null,
    counts: { perfect: pivot, earlyNear: 0, lateNear: 0, early: 0, late: 0, tooEarly: 0, miss: 0 },
    fails: 0, checkpoints: level.checkpoints,
    fx: fxAt(level.timeline, beat),
  };
}
