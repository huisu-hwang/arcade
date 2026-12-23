/* 연습 시작 지점: 처음부터 + 한 번 도달했던 체크포인트. 연습 판은 기록을 남기지 않는다. */

import { beatToPos } from '../music/song.js';

export function practiceOptions(level, reached) {
  const cps = new Set(level.checkpoints);
  const tiles = [...new Set(reached)].filter((t) => t > 0 && cps.has(t)).sort((a, b) => a - b);
  return [
    { tile: 0, label: '처음부터' },
    ...tiles.map((t) => ({ tile: t, label: `${beatToPos(level.tiles[t].beat, level.song.meter).split('.')[0]}마디부터` })),
  ];
}
