/* 상단바, 판매 바, 떠오르는 숫자, 첫 방문 힌트. (스펙 §6.1)
 * 텍스트는 바뀔 때만 써서 매 프레임 DOM을 건드리지 않는다. */

import { fmt, fmtRate } from '../econ/format.js';

const CHAOS_BAR_FULL = 2.5;   // 혼돈도 막대 만점(표시용, 5관절 기준값보다 조금 높게)

export function createHud(els) {
  const last = new Map();
  const lastProp = new WeakMap();

  function set(el, text) {
    if (last.get(el) === text) return;
    el.textContent = text;
    last.set(el, text);
  }

  function setProp(el, key, value) {
    let props = lastProp.get(el);
    if (!props) {
      props = {};
      lastProp.set(el, props);
    }
    if (props[key] === value) return;
    if (key === 'disabled') {
      el.disabled = value;
    } else if (key === 'title') {
      el.title = value;
    } else if (key === 'width') {
      el.style.width = value;
    }
    props[key] = value;
  }

  function update({ money, rate, butterflies, canPrestige, prestigeHint, coverage, sellValue, painted, chaos }) {
    set(els.money, fmt(money));
    set(els.rate, fmtRate(rate));
    set(els.butterflies, String(butterflies));
    setProp(els.btnPrestige, 'disabled', !canPrestige);
    setProp(els.btnPrestige, 'title', prestigeHint);
    setProp(els.coverageFill, 'width', (coverage * 100).toFixed(1) + '%');
    set(els.coveragePct, Math.floor(coverage * 100) + '%');
    set(els.sellValue, painted > 0 ? '+' + fmt(sellValue) : '');
    setProp(els.btnSell, 'disabled', painted === 0);
    const c = Number.isFinite(chaos) ? chaos : 0;
    set(els.chaos, c.toFixed(2));
    setProp(els.chaosFill, 'width', (Math.min(1, Math.max(0, c / CHAOS_BAR_FULL)) * 100).toFixed(1) + '%');
  }

  /** 화면 좌표(sx, sy)에서 떠올라 사라지는 글자. */
  function float(text, sx, sy, kind = 'flip') {
    const el = document.createElement('span');
    el.className = 'float float--' + kind;
    el.textContent = text;
    el.style.left = sx + 'px';
    el.style.top = sy + 'px';
    els.floats.appendChild(el);
    setTimeout(() => el.remove(), 1200);
    while (els.floats.childElementCount > 30) els.floats.firstElementChild.remove();
  }

  function showHint(on) { els.hint.hidden = !on; }

  return { update, float, showHint };
}
