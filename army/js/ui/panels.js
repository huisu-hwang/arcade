/* 오른쪽 패널: 건설 탭(칸 격자, 건물 카드, 본진 넓히기)과 연구 탭(병과별 줄기 사다리).
 * 구조가 바뀔 때만 DOM을 새로 만들고, 그 사이에는 값만 고친다. */

import { LINES, BRANCHES, BRANCH_NAMES, BUILDINGS, modelName, factoryIncome, labSpeed, prodTime } from '../core/data.js';
import { freeSlots, nextSlotCost } from '../core/economy.js';
import { canBuild, nextBuildCost, openLines, buildingUpgradeCost } from '../core/buildings.js';
import { researchInfo, researchSpeed } from '../core/research.js';
import { roomFor } from '../core/units.js';
import { fmt } from './format.js';
import { h, put, unitIcon } from './dom.js';

export const ICON = { factory: '🏭', barracks: '🪖', depot: '🛡️', airfield: '🛫', lab: '🔬' };
const KINDS = ['factory', 'lab', 'barracks', 'depot', 'airfield'];
const lockReason = (kind) => `${BUILDINGS[kind].lines.map((l) => LINES[l].name).join('·')} 중 하나를 먼저 연구`;
const secText = (s) => { const t = Math.ceil(s); return t >= 60 ? `${Math.floor(t / 60)}분${t % 60 ? ` ${t % 60}초` : ''}` : `${t}초`; };

export function createPanels(root, act, ui) {
  const tabs = h('nav', { class: 'tabs' });
  const body = h('div', { class: 'tabBody' });
  root.append(tabs, body);
  const tabBtn = {};
  for (const [id, label] of [['build', '🏗️ 건설'], ['research', '🔬 연구']]) {
    tabBtn[id] = h('button', { onclick: () => { ui.tab = id; } }, label);
    tabs.append(tabBtn[id]);
  }

  let key = '';
  let lastState = null;
  let updaters = [];

  function buildTab(state) {
    const p = state.sides.player;
    const head = h('div', { class: 'row head' });
    const used = h('span');
    const slotBtn = h('button', { onclick: () => act.buySlot() });
    head.append(used, h('span', { class: 'spacer' }), slotBtn);
    updaters.push(() => {
      put(used, 'textContent', `칸 ${p.buildings.length}/${p.slots}`);
      const cost = nextSlotCost(state, 'player');
      put(slotBtn, 'textContent', `본진 넓히기 ${fmt(cost)}원`);
      put(slotBtn, 'disabled', p.money < cost);
    });
    body.append(head);

    if (ui.buildPick !== null) {
      const box = h('div', { class: 'chooser' }, h('div', { class: 'chooserTitle' }, '무엇을 지을까요?'));
      for (const kind of KINDS) {
        const open = canBuild(state, 'player', kind);
        const cost = h('span', { class: 'cost' });
        const btn = h('button', { class: 'pick', onclick: () => { if (act.build(kind)) ui.buildPick = null; } },
          h('span', { class: 'big' }, ICON[kind]),
          h('span', { class: 'pickText' }, h('b', {}, BUILDINGS[kind].name),
            open ? cost : h('small', {}, lockReason(kind))));
        if (!open) btn.disabled = true;
        updaters.push(() => {
          if (!open) return;
          const c = nextBuildCost(state, 'player', kind);
          put(cost, 'textContent', `${fmt(c)}원`);
          put(btn, 'disabled', p.money < c);
        });
        box.append(btn);
      }
      box.append(h('button', { class: 'cancel', onclick: () => { ui.buildPick = null; } }, '취소'));
      body.append(box);
    }

    const grid = h('div', { class: 'slots' });
    for (let i = 0; i < p.slots; i++) {
      const b = p.buildings[i];
      if (!b) {
        grid.append(h('button', { class: 'slot empty' + (ui.buildPick === i ? ' on' : ''), onclick: () => { ui.buildPick = i; } }, '＋ 빈 칸'));
        continue;
      }
      const lv = h('span', { class: 'lv' });
      const up = h('button', { class: 'up', onclick: () => act.upgrade(b.id) });
      const card = h('div', { class: 'slot card' },
        h('div', { class: 'cardHead' }, h('span', { class: 'big' }, ICON[b.kind]), h('b', {}, BUILDINGS[b.kind].name), lv));
      updaters.push(() => {
        put(lv, 'textContent', `Lv${b.level}`);
        const c = buildingUpgradeCost(b);
        put(up, 'textContent', `⬆ ${fmt(c)}원`);
        put(up, 'disabled', p.money < c);
      });
      if (b.kind === 'factory') {
        const inc = h('div', { class: 'note' });
        card.append(inc);
        updaters.push(() => put(inc, 'textContent', `+${fmt(factoryIncome(b.level))}/초`));
      } else if (b.kind === 'lab') {
        const sp = h('div', { class: 'note' });
        card.append(sp);
        updaters.push(() => put(sp, 'textContent', `연구 +${Math.round(labSpeed(b.level) * 100)}%`));
      } else {
        const lines = openLines(state, 'player', b.kind);
        const pick = h('div', { class: 'produce' });
        const btns = [[null, '멈춤'], ...lines.map((l) => [l, LINES[l].name])].map(([l, name]) => {
          const el = h('button', { onclick: () => act.setProduce(b.id, l) }, name);
          pick.append(el);
          return [l, el];
        });
        const fill = h('i');
        const barText = h('span');
        card.append(pick, h('div', { class: 'bar' }, fill, barText));
        updaters.push(() => {
          for (const [l, el] of btns) put(el, 'class', b.produce === l ? 'on' : '');
          if (!b.produce) { put(fill, 'width', '0%'); put(barText, 'textContent', '생산 멈춤'); return; }
          const t = prodTime(b.produce, b.level);
          const full = b.progress >= t;
          put(fill, 'width', `${Math.min(100, (b.progress / t) * 100).toFixed(1)}%`);
          put(barText, 'textContent', full && !roomFor(state, 'player', b.produce) ? (LINES[b.produce].air ? '하늘 병력 한도' : '땅 병력 한도') : `${LINES[b.produce].name} ${t.toFixed(1)}초마다`);
        });
      }
      card.append(up);
      grid.append(card);
    }
    body.append(grid);
  }

  function researchTab(state) {
    const p = state.sides.player;
    const speed = h('div', { class: 'note rspeed' });
    body.append(speed);
    updaters.push(() => {
      const sp = researchSpeed(state, 'player');
      put(speed, 'textContent', sp > 1 ? `🔬 연구 속도 ×${sp.toFixed(2)}` : '🔬 연구소를 지으면 연구가 빨라집니다');
    });
    for (const [branch, lines] of Object.entries(BRANCHES)) {
      const busy = h('small');
      body.append(h('h3', {}, BRANCH_NAMES[branch], ' ', busy));
      updaters.push(() => {
        const r = p.research[branch];
        put(busy, 'textContent', r ? `· 연구 중: ${modelName(r.line, r.toCap)}` : '');
      });
      for (const line of lines) {
        const cap = p.caps[line];
        const now = h('div', { class: 'now' });
        const next = h('div', { class: 'next' });
        const btn = h('button', { onclick: () => act.research(line) });
        const fill = h('i');
        const barText = h('span');
        const bar = h('div', { class: 'bar' }, fill, barText);
        body.append(h('div', { class: 'rline' + (cap ? '' : ' locked') },
          unitIcon(line, Math.max(1, cap)),
          h('div', { class: 'rtext' }, h('b', {}, LINES[line].name), now, next, bar),
          btn));
        updaters.push(() => {
          const info = researchInfo(state, 'player', line);
          put(now, 'textContent', info.cap ? `지금: ${modelName(line, info.cap)} (Lv${info.cap}까지)` : '아직 없음');
          put(next, 'textContent', `다음: ${info.nextName} · ${fmt(info.cost)}원 · ${secText(info.time)}`);
          if (info.active) {
            put(bar, 'class', 'bar');
            put(fill, 'width', `${(100 * (1 - info.active.left / info.active.total)).toFixed(1)}%`);
            put(barText, 'textContent', `남은 시간 ${secText(info.active.left)}`);
            put(btn, 'textContent', '연구 중');
            put(btn, 'disabled', true);
          } else {
            put(bar, 'class', 'bar hidden');
            put(btn, 'textContent', info.busy ? '다른 연구 중' : '연구');
            put(btn, 'disabled', info.busy || p.money < info.cost);
          }
        });
      }
    }
  }

  return {
    update(state) {
      const p = state.sides.player;
      if (ui.buildPick !== null && freeSlots(state, 'player') <= 0) ui.buildPick = null;
      if (ui.buildPick !== null && p.buildings[ui.buildPick]) ui.buildPick = p.buildings.length;
      const k = [ui.tab, ui.buildPick, p.slots, p.buildings.map((b) => b.id + b.kind).join(','),
        Object.values(p.caps).join(',')].join('|');
      if (k !== key || state !== lastState) {   // 새 판이면 옛 상태를 잡은 갱신 함수를 버린다
        key = k;
        lastState = state;
        body.replaceChildren();
        updaters = [];
        (ui.tab === 'research' ? researchTab : buildTab)(state);
        for (const [id, el] of Object.entries(tabBtn)) el.className = ui.tab === id ? 'on' : '';
      }
      for (const f of updaters) f();
    },
  };
}
