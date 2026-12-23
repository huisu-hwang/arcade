/* 화면 위 표시: 위쪽 경주 이름, 오른쪽 미끄러지는 순위 띠, 일시정지 표시. 줄은 한 번 만들고 transform만 바꾼다. */
import { MARBLES } from '../sim/roster.js';

const ROW_H = 26;
const OUT = new Set(['fell', 'stuck', 'timeout']);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function createHud(root) {
  root.replaceChildren();
  const top = el('div', 'hud-top');
  const paused = el('div', 'hud-paused', '일시정지');
  paused.hidden = true;
  const panel = el('div', 'hud-order');
  const ranks = el('div', 'hud-ranks');
  const rowsBox = el('div', 'hud-rows');
  rowsBox.style.height = `${12 * ROW_H}px`;
  for (let i = 0; i < 12; i++) ranks.appendChild(el('div', 'hud-rank', String(i + 1)));
  panel.append(ranks, rowsBox);
  root.append(top, paused, panel);

  const rows = MARBLES.map((m) => {
    const row = el('div', 'hud-row');
    const dot = el('span', 'hud-dot');
    dot.style.background = m.color;
    dot.style.borderColor = m.color2;
    const name = el('span', 'hud-name', m.name);
    const label = el('span', 'hud-label');
    const pts = el('span', 'hud-pts');
    row.append(dot, name, label, pts);
    row.style.transform = `translateY(${m.id * ROW_H}px)`;
    rowsBox.appendChild(row);
    return { row, label, pts, last: '' };
  });

  let headerText = '';
  return {
    setHeader({ season, race, name }) {
      const t = `시즌 ${season} · 제 ${race}경주/12 · ${name}`;
      if (t !== headerText) { headerText = t; top.textContent = t; }
    },
    setRows(list) {
      for (const r of list) {
        const ui = rows[r.id];
        const pts = r.points === null ? '' : `+${r.points}  ${r.total}점`;
        const key = `${r.rank}|${r.label}|${pts}|${OUT.has(r.status)}`;
        if (key === ui.last) continue;
        ui.last = key;
        ui.row.style.transform = `translateY(${r.rank * ROW_H}px)`;
        ui.row.classList.toggle('out', OUT.has(r.status));
        ui.label.textContent = r.label;
        ui.pts.textContent = pts;
      }
    },
    setPaused(on) { paused.hidden = !on; },
  };
}
