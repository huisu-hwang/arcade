/* 논리 좌표(1600×900)와 화면(CSS 픽셀) 좌표 사이. 비율을 지키며 가운데 맞춘다. */

import { MAP } from '../core/data.js';

export function fitView(cw, ch) {
  const scale = Math.min(cw / MAP.W, ch / MAP.H);
  return { scale, ox: (cw - MAP.W * scale) / 2, oy: (ch - MAP.H * scale) / 2 };
}

export const toScreen = (v, x, y) => ({ x: v.ox + x * v.scale, y: v.oy + y * v.scale });
export const toWorld = (v, sx, sy) => ({ x: (sx - v.ox) / v.scale, y: (sy - v.oy) / v.scale });
