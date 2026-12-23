/* 위쪽 막대: 돈, 수입, 거점 수, 상대국 국력, 일시정지, 플레이 시간, 처음부터 다시 */

import { MAP, enemyPowerLevel } from '../core/data.js';
import { incomeOf, pointMult } from '../core/economy.js';
import { fmt, timeText } from './format.js';
import { h, put } from './dom.js';

export function createHud(root, act) {
  const money = h('span', { class: 'money' });
  const income = h('span', { class: 'income' });
  const points = h('span', { class: 'chip' });
  const enemy = h('span', { class: 'chip enemy' });
  const time = h('span', { class: 'time' });
  const pause = h('button', { class: 'pause', title: '일시정지 (Space)', onclick: act.togglePause });
  const reset = h('button', { class: 'reset', onclick: act.reset }, '처음부터 다시');
  root.append(
    h('strong', { class: 'title' }, '거점 타이쿤'),
    h('span', { class: 'moneyBox' }, '💰 ', money, ' ', income),
    points, enemy,
    h('span', { class: 'spacer' }),
    pause, time, reset,
  );

  return {
    update(state) {
      const p = state.sides.player;
      put(money, 'textContent', fmt(Math.floor(p.money)) + '원');
      const mult = pointMult(state, 'player');
      put(income, 'textContent', `+${fmt(incomeOf(state, 'player'))}/초` + (mult > 1 ? ` (×${+mult.toFixed(2)})` : ''));
      const own = state.points.filter((q) => q.owner === 'player').length;
      put(points, 'textContent', `🚩 거점 ${own}/${MAP.points.length}`);
      put(enemy, 'textContent', `붉은 연방 국력 Lv${enemyPowerLevel(state.time)}`);
      put(pause, 'textContent', state.paused ? '▶' : '⏸');
      put(pause, 'class', state.paused ? 'pause on' : 'pause');
      put(time, 'textContent', (state.paused ? '멈춤 · ' : '') + timeText(state.time));
    },
  };
}
