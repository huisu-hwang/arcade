/* 작은 DOM 도우미. 값이 바뀐 때만 DOM을 건드려 매 프레임 갱신해도 싸다. */

import { LINES } from '../core/data.js';
import { maxHp } from '../core/units.js';
import { drawUnit } from './silhouettes.js';
import { COLORS } from './render.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

// el[prop]이 다를 때만 쓴다
export function put(el, prop, value) {
  const k = '_v_' + prop;
  if (el[k] === value) return;
  el[k] = value;
  if (prop === 'width') el.style.width = value;
  else if (prop === 'class') el.className = value;
  else el[prop] = value;
}

// 유닛 실루엣 아이콘(오른쪽을 본다)
export function unitIcon(line, level = 1, size = 34) {
  const c = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = size + 'px';
  c.className = 'unitIcon';
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const fit = size / (line === 'bomber' ? 46 : LINES[line].air ? 32 : 30);
  g.translate(size / 2, size / 2);
  g.scale(fit, fit);
  const u = { id: -1, side: 'player', line, level, x: 0, y: 0, px: -1, py: 0 };
  u.hp = maxHp(u);
  drawUnit(g, { ...u, level: Math.min(level, LINES[line].ladder.length) }, 0, 0, COLORS.player, 0.3);
  return c;
}
