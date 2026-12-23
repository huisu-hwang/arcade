/* 곡 목록: 메인 홀에 놓이는 순서 = 해금 순서. */

import twinkleSong from './songs/twinkle.js';
import twinkleChart from './charts/twinkle.js';

export const CATALOG = [
  { id: 'twinkle', level: '튜토리얼', stars: 1, song: twinkleSong, chart: twinkleChart },
];

export const entryIndex = (id) => CATALOG.findIndex((e) => e.id === id);
