/* 궤적 격자. 세계 좌표 0.1 m 셀, 진자 4개 기준 최대 범위를 항상 덮는다. (스펙 §5.3)
 * 돈이 되는 건 "새로 칠한 셀"뿐이므로 격자가 곧 장부다. 화면의 궤적 캔버스는 이 장부의 그림이다. */

import { R_MAX, PIVOT_SPACING, MAX_PENDULUMS } from '../physics/constants.js';

export const CELL = R_MAX / 40;
export const GRID_W = Math.round(((MAX_PENDULUMS - 1) * PIVOT_SPACING * R_MAX + 2 * R_MAX) / CELL);
export const GRID_H = Math.round((2 * R_MAX) / CELL);
export const ORIGIN_X = -(GRID_W * CELL) / 2;
export const ORIGIN_Y = -(GRID_H * CELL) / 2;

export function createGrid() {
  return { cells: new Uint8Array(GRID_W * GRID_H), painted: 0 };
}

export function cellCoords(x, y) {
  return { cx: Math.floor((x - ORIGIN_X) / CELL), cy: Math.floor((y - ORIGIN_Y) / CELL) };
}

export function cellCenter(cx, cy) {
  return { x: ORIGIN_X + (cx + 0.5) * CELL, y: ORIGIN_Y + (cy + 0.5) * CELL };
}

/** 세계 좌표가 속한 셀의 인덱스(cy·GRID_W + cx). 격자 밖이면 −1. */
export function cellIndex(x, y) {
  const { cx, cy } = cellCoords(x, y);
  if (!(cx >= 0 && cy >= 0 && cx < GRID_W && cy < GRID_H)) return -1;
  return cy * GRID_W + cx;
}

/** (x, y)를 중심으로 반지름 radius셀 안의 셀을 칠한다. 새로 칠한 셀 수를 돌려준다.
 * mask가 주어지면 도달 가능 셀로만 칠한다. (스펙 §5.3: painted = 칠한 도달 셀) */
export function paintAt(grid, x, y, radius = 0, mask = null) {
  const { cx, cy } = cellCoords(x, y);
  const r2 = radius * radius;
  let added = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= GRID_W || Y >= GRID_H) continue;
      const i = Y * GRID_W + X;
      if (mask && !mask[i]) continue;
      if (!grid.cells[i]) { grid.cells[i] = 1; added++; }
    }
  }
  grid.painted += added;
  return added;
}

/** 어느 피벗에서든 L 안에 있는 셀을 표시한 마스크. 중심이 피벗에서 L 이내인 셀 = 1.
 * 프레임마다 부르지 말고 (P, L)별로 캐시한다. */
export function reachMask(pivots, L) {
  const mask = new Uint8Array(GRID_W * GRID_H);
  const L2 = L * L;
  for (let cy = 0; cy < GRID_H; cy++) {
    for (let cx = 0; cx < GRID_W; cx++) {
      const { x, y } = cellCenter(cx, cy);
      for (const p of pivots) {
        const dx = x - p.x, dy = y - p.y;
        if (dx * dx + dy * dy <= L2) { mask[cy * GRID_W + cx] = 1; break; }
      }
    }
  }
  return mask;
}

/** 중심이 어느 피벗에서든 L 안에 있는 셀 수. 프레임마다 부르지 말고 (P, L)별로 캐시한다. */
export function reachableCount(pivots, L) {
  const mask = reachMask(pivots, L);
  return mask.reduce((sum, bit) => sum + bit);
}

export function coverage(grid, reachable) {
  return reachable > 0 ? Math.min(1, grid.painted / reachable) : 0;
}

export function clearGrid(grid) {
  grid.cells.fill(0);
  grid.painted = 0;
}

export function paintedCells(grid) {
  const out = [];
  for (let i = 0; i < grid.cells.length; i++) {
    if (grid.cells[i]) out.push({ cx: i % GRID_W, cy: Math.floor(i / GRID_W) });
  }
  return out;
}

/** 비트 → base64. 21,760비트 = 2,720바이트 ≈ 3.6KB 문자열. */
export function serializeGrid(grid) {
  const bytes = new Uint8Array(Math.ceil(grid.cells.length / 8));
  for (let i = 0; i < grid.cells.length; i++) if (grid.cells[i]) bytes[i >> 3] |= 1 << (i & 7);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function deserializeGrid(str) {
  const grid = createGrid();
  if (!str) return grid;
  const s = atob(str);
  for (let i = 0; i < grid.cells.length; i++) {
    if ((s.charCodeAt(i >> 3) >> (i & 7)) & 1) { grid.cells[i] = 1; grid.painted++; }
  }
  return grid;
}
