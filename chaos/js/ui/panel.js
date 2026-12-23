/* 업그레이드 패널: 탭·수량 토글·항목·통계. (스펙 §5.4, §6.1)
 * 행 DOM은 탭을 바꿀 때만 다시 만들고, 프레임마다는 숫자와 버튼 상태만 갱신한다. */

import {
  UPGRADES, UPGRADE_BY_ID, TABS, costFor, maxAffordable, isUnlocked, canBuy, levelCap, effectText,
} from '../econ/upgrades.js';
import { fmt } from '../econ/format.js';

export function createPanel(els, { onBuy }) {
  let tab = 'physics';
  let qty = 1;               // 1 | 10 | 'max'
  let lastState = null;
  const rows = new Map();    // id → { row, lv, effect, buy }

  for (const [id, label] of TABS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.tab = id;
    b.addEventListener('click', () => { tab = id; buildRows(); refreshTabs(); if (lastState) update(lastState); });
    els.tabs.appendChild(b);
  }
  function refreshTabs() {
    for (const b of els.tabs.children) b.classList.toggle('is-on', b.dataset.tab === tab);
  }

  for (const b of els.qty.querySelectorAll('button[data-qty]')) {
    b.addEventListener('click', () => {
      qty = b.dataset.qty === 'max' ? 'max' : Number(b.dataset.qty);
      for (const o of els.qty.children) o.classList.toggle('is-on', o === b);
      if (lastState) update(lastState);
    });
  }

  function buildRows() {
    els.items.replaceChildren();
    rows.clear();
    for (const u of UPGRADES.filter((x) => x.tab === tab)) {
      const row = document.createElement('div');
      row.className = 'item';
      const name = document.createElement('span');
      name.className = 'item__name';
      name.textContent = u.name;
      const buy = document.createElement('button');
      buy.className = 'item__buy';
      buy.type = 'button';
      buy.addEventListener('click', () => onBuy(u.id, countFor(u.id)));
      const lv = document.createElement('span');
      lv.className = 'item__lv';
      const effect = document.createElement('span');
      effect.className = 'item__effect';
      row.append(name, buy, lv, effect);
      els.items.appendChild(row);
      rows.set(u.id, { row, lv, effect, buy, lastLv: null, lastEffect: null, lastBuyText: null, lastBuyDisabled: null, lastLocked: null });
    }
  }

  /** 수량 토글에 따라 이번 클릭에 살 개수. 최소 1(살 수 없으면 버튼이 비활성이라 문제없다).
   * 자유 모드(endingSeen)에서는 수익 배율 넷의 상한이 없다(levelCap). */
  function countFor(id) {
    if (!lastState) return 1;
    const lvl = lastState.levels[id];
    const free = !!lastState.endingSeen;
    if (qty === 'max') return Math.max(1, maxAffordable(id, lvl, lastState.money, free));
    return Math.max(1, Math.min(qty, levelCap(id, free) - lvl));
  }

  function update(state) {
    lastState = state;
    const free = !!state.endingSeen;
    for (const [id, r] of rows) {
      const u = UPGRADE_BY_ID[id];
      const lvl = state.levels[id];
      const unlocked = isUnlocked(state.levels, id);
      const cap = levelCap(id, free);
      const maxed = lvl >= cap;
      const n = maxed ? 0 : countFor(id);
      const price = maxed ? 0 : costFor(id, lvl, n, free);

      const locked = !unlocked;
      if (r.lastLocked !== locked) {
        r.row.classList.toggle('is-locked', locked);
        r.lastLocked = locked;
      }

      const lvText = u.max === 1 ? (maxed ? '보유' : '미보유') : (cap === Infinity ? `Lv ${lvl}` : `Lv ${lvl} / ${u.max}`);
      if (r.lastLv !== lvText) {
        r.lv.textContent = lvText;
        r.lastLv = lvText;
      }

      const effect = unlocked ? effectText(id, lvl, free) : `🔒 ${UPGRADE_BY_ID[u.requires].name} 필요`;
      if (r.lastEffect !== effect) {
        r.effect.textContent = effect;
        r.lastEffect = effect;
      }

      const buyText = maxed ? 'MAX' : (n > 1 ? `×${n}  ${fmt(price)}` : fmt(price));
      if (r.lastBuyText !== buyText) {
        r.buy.textContent = buyText;
        r.lastBuyText = buyText;
      }

      const buyDisabled = maxed || !unlocked || !canBuy(state.levels, id, state.money, n, free);
      if (r.lastBuyDisabled !== buyDisabled) {
        r.buy.disabled = buyDisabled;
        r.lastBuyDisabled = buyDisabled;
      }
    }
  }

  function updateStats(state, paletteName) {
    const t = Math.floor(state.stats.playTime);
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const time = h > 0 ? `${h}시간 ${m}분` : `${m}분 ${String(s).padStart(2, '0')}초`;
    const data = [
      ['환생', `${state.prestiges}회 · ${paletteName}`],
      ['총 카오스', fmt(state.stats.totalEarned)],
      ['플립', fmt(state.stats.flips)],
      ['판 그림', fmt(state.stats.paintings)],
      ['코인', fmt(state.stats.coins)],
      ['플레이 시간', time],
    ];
    els.stats.replaceChildren(...data.map(([k, v]) => {
      const d = document.createElement('div');
      const a = document.createElement('span');
      a.textContent = k;
      const b = document.createElement('b');
      b.textContent = v;
      d.append(a, b);
      return d;
    }));
  }

  buildRows();
  refreshTabs();
  return { update, updateStats };
}
