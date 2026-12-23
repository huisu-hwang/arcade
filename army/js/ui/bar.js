/* 아래 막대: 대기 병력 아이콘, 선택 정보, 레벨업·귀환·해산 단추, 자동 출격 스위치 */

import { LINES, LINE_IDS, modelName, levelUpCost } from '../core/data.js';
import { maxHp } from '../core/units.js';
import { reserveOf } from '../core/dispatch.js';
import { POINT } from '../core/data.js';
import { fmt } from './format.js';
import { h, put, unitIcon } from './dom.js';
import { reserveCounts } from './select.js';

const placeText = (u) => (u.at === 'base' ? '본진' : u.at ? `${POINT[u.at].name} 거점` : `${u.dest === 'base' ? '본진' : POINT[u.dest].name + ' 거점'}(으)로 이동 중`);

// 고른 유닛 중 지금 레벨을 올릴 수 있는 것과 그 합계
export function levelUpPlan(state, ids) {
  const caps = state.sides.player.caps;
  let n = 0, total = 0;
  for (const id of ids) {
    const u = state.units.find((x) => x.id === id);
    if (!u || u.side !== 'player' || u.hp <= 0 || u.level >= caps[u.line]) continue;
    n++; total += levelUpCost(u.line, u.level + 1);
  }
  return { n, total };
}

export function createBar(root, act, ui) {
  const reserve = h('div', { class: 'reserve' });
  const info = h('div', { class: 'selInfo' });
  const lvBtn = h('button', { class: 'lvBtn', onclick: () => act.levelUp([...ui.selected]) });
  const homeBtn = h('button', { onclick: () => act.send([...ui.selected], 'base') }, '🏠 귀환');
  const dropBtn = h('button', { class: 'dropBtn', title: '고른 유닛을 없앱니다(돈은 돌려받지 못함) · Delete 키', onclick: () => act.disband([...ui.selected]) }, '🗑 해산');
  const autoBtn = h('button', { class: 'auto', title: '대기 병력을 3초마다 알아서 거점으로 보냅니다', onclick: act.toggleAuto }, '🤖 자동 출격');
  root.append(h('span', { class: 'label' }, '대기'), reserve, info, h('span', { class: 'spacer' }), lvBtn, homeBtn, dropBtn, autoBtn);

  let key = '', lastState = null;
  const counts = {};

  return {
    update(state) {
      const rc = reserveCounts(state, 'player');
      const lines = LINE_IDS.filter((l) => rc[l]);
      const k = lines.join(',');
      if (k !== key || state !== lastState) {
        key = k; lastState = state;
        reserve.replaceChildren();
        if (!lines.length) reserve.append(h('span', { class: 'muted' }, '없음'));
        for (const l of lines) {
          counts[l] = h('span', { class: 'count' });
          reserve.append(h('button', {
            class: 'resBtn', title: `대기 중인 ${LINES[l].name} 전부 고르기 (Shift: 더하기)`,
            onclick: (e) => {
              const ids = reserveOf(state, 'player').filter((u) => u.line === l).map((u) => u.id);
              if (!e.shiftKey) ui.selected.clear();
              for (const id of ids) ui.selected.add(id);
            },
          }, unitIcon(l, 1, 30), counts[l]));
        }
      }
      for (const l of lines) put(counts[l], 'textContent', String(rc[l]));

      const sel = [...ui.selected].map((id) => state.units.find((u) => u.id === id)).filter(Boolean);
      let text;
      if (!sel.length) text = '유닛을 고르고(클릭·끌기) 거점을 누르면 보냅니다 · 오른쪽 클릭도 됩니다';
      else if (sel.length === 1) {
        const u = sel[0];
        text = `${modelName(u.line, u.level)} · Lv${u.level} · 체력 ${Math.ceil(u.hp)}/${Math.ceil(maxHp(u))} · ${placeText(u)}`;
      } else {
        const by = {};
        for (const u of sel) by[u.line] = (by[u.line] || 0) + 1;
        text = LINE_IDS.filter((l) => by[l]).map((l) => `${LINES[l].name} ${by[l]}`).join(' · ');
      }
      put(info, 'textContent', text);

      const plan = levelUpPlan(state, [...ui.selected]);
      put(lvBtn, 'textContent', plan.n ? `⬆ 레벨업 ${plan.n}대 (${fmt(plan.total)}원)` : sel.length ? '⬆ 레벨업 (연구 상한)' : '⬆ 레벨업');
      put(lvBtn, 'disabled', !plan.n);
      put(homeBtn, 'disabled', !sel.length);
      put(dropBtn, 'disabled', !sel.length);
      put(dropBtn, 'textContent', sel.length ? `🗑 해산 ${sel.length}대` : '🗑 해산');
      put(autoBtn, 'class', state.sides.player.auto ? 'auto on' : 'auto');
    },
  };
}
