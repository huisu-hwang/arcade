/* 다이얼 셋: 모터 세기, 무게 비율, 길이 비율. (혼돈 수익 개편 스펙 §4.2~4.3, §5)
 * 해당 업그레이드를 사기 전에는 숨긴다. 값을 바꾸면 onChange(key, value)로 알리고 적용은 main.js가 한다.
 * 비율 슬라이더는 −100..100 눈금이고, 상태에는 아래/위 비의 log2 값으로 들어간다(범위 ±log2(1.5^레벨)).
 * 텍스트·숨김은 바뀔 때만 쓰고, 슬라이더 눈금은 DOM 값과 비교해 어긋나면 다시 쓴다(상태가 진실이다).
 * 사용자가 지금 끌고 있는 슬라이더만 덮어쓰지 않는다. 엔딩 연출 중에는 setEnabled(false)로 잠근다. */

import { ratioRange } from '../econ/upgrades.js';

const ROWS = [
  { key: 'motor', level: 'motor', label: (v) => `모터 세기 ${Math.round(v * 100)}%` },
  { key: 'massLog', level: 'massRatio', label: (v) => `무게 비율 아래:위 = ${(2 ** v).toFixed(2)} : 1` },
  { key: 'lenLog', level: 'lenRatio', label: (v) => `길이 비율 아래:위 = ${(2 ** v).toFixed(2)} : 1` },
];

export function createDials(container, { onChange }) {
  const rows = ROWS.map((def) => {
    const row = document.createElement('label');
    row.className = 'dial';
    row.hidden = true;
    const text = document.createElement('span');
    text.className = 'dial__label';
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'dial__input';
    input.step = '1';
    input.min = def.key === 'motor' ? '0' : '-100';
    input.max = '100';
    row.append(text, input);
    container.appendChild(row);
    return { def, row, text, input, span: 1, dragging: false, last: { hidden: null, text: null } };
  });

  // 슬라이더 눈금(정수) ↔ 다이얼 값
  const toValue = (r, raw) => (r.def.key === 'motor' ? raw / 100 : (raw / 100) * r.span);
  const toRaw = (r, v) => (r.def.key === 'motor' ? Math.round(v * 100) : (r.span > 0 ? Math.round((v / r.span) * 100) : 0));

  for (const r of rows) {
    r.input.addEventListener('input', () => onChange(r.def.key, toValue(r, Number(r.input.value))));
    const drag = (on) => () => { r.dragging = on; };
    r.input.addEventListener('pointerdown', drag(true));
    r.input.addEventListener('pointerup', drag(false));
    r.input.addEventListener('pointercancel', drag(false));
    r.input.addEventListener('blur', drag(false));        // 포인터를 놓는 이벤트를 놓쳐도 끌기 상태가 남지 않게
  }

  function update(state) {
    let any = false;
    for (const r of rows) {
      const level = state.levels[r.def.level];
      const hidden = !(level > 0);
      if (hidden !== r.last.hidden) { r.row.hidden = hidden; r.last.hidden = hidden; }
      if (hidden) continue;
      any = true;
      r.span = r.def.key === 'motor' ? 1 : Math.log2(ratioRange(level));
      const v = state.dials[r.def.key];
      const text = r.def.label(v);
      if (text !== r.last.text) { r.text.textContent = text; r.last.text = text; }
      const raw = String(toRaw(r, v));
      if (r.input.value !== raw && !r.dragging) r.input.value = raw;
    }
    if (container.hidden === any) container.hidden = !any;
  }

  /** 엔딩 연출처럼 값을 바꿀 수 없는 동안은 슬라이더를 잠근다. 끌던 중이었어도 끌기 상태를 푼다. */
  function setEnabled(on) {
    for (const r of rows) {
      r.input.disabled = !on;
      if (!on) r.dragging = false;
    }
  }

  return { update, setEnabled };
}
