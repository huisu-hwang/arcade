/* 입력: 아무 키 · 마우스 왼쪽 · 터치. 자동 반복, 기능키, Ctrl·Alt·Cmd 조합은 누름이 아니다. */

const NOT_PRESS = new Set(['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'ContextMenu', 'OS']);

export function isPressKey(e) {
  if (e.repeat) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;   // Ctrl+R 같은 브라우저 단축키는 그대로 둔다
  if (NOT_PRESS.has(e.key)) return false;
  if (/^F\d{1,2}$/.test(e.key)) return false;
  return true;
}

/** 화면 단축키 이름. 한글 입력기가 켜져 있으면 e.key가 'Process'나 자모로 오므로 글자 키는 e.code로 읽는다. */
export function shortcutOf(e) {
  if (/^Key[A-Z]$/.test(e.code ?? '')) return e.code.slice(3).toLowerCase();
  if (e.code === 'NumpadEnter') return 'Enter';
  return e.key;
}

/** 브라우저 전용. onPress(perfMs)는 이벤트에 찍힌 시각을 받는다. → detach() */
export function attachInput(target, { onPress, onEscape }) {
  const onKey = (e) => {
    if (e.key === 'Escape') { if (!e.repeat) onEscape?.(); return; }
    if (!isPressKey(e)) return;
    e.preventDefault();
    onPress(e.timeStamp);
  };
  const onPointer = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    onPress(e.timeStamp);
  };
  target.addEventListener('keydown', onKey);
  target.addEventListener('pointerdown', onPointer);
  return () => {
    target.removeEventListener('keydown', onKey);
    target.removeEventListener('pointerdown', onPointer);
  };
}
