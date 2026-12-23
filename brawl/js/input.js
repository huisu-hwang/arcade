/* 키보드 → 가상 컨트롤러 버튼. 게임 키는 브라우저 기본 동작(스크롤 등)을 막는다. */

export const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump',
  KeyJ: 'attack', KeyK: 'special', KeyL: 'grab', KeyI: 'block',
  Escape: 'pause',
};

/**
 * held: 지금 누르고 있는 버튼들. 창이 포커스를 잃으면 전부 뗀다(키가 눌린 채 남지 않게).
 * target: 키 이벤트를 받을 곳, win: blur를 받을 창 (테스트에선 가짜를 넣는다).
 */
export function createKeyboard(target = globalThis.window, win = globalThis.window ?? target) {
  const held = {};
  const down = (e) => {
    const b = KEYMAP[e.code];
    if (!b) return;
    held[b] = true;
    e.preventDefault();
  };
  const up = (e) => {
    const b = KEYMAP[e.code];
    if (!b) return;
    held[b] = false;
    e.preventDefault();
  };
  const blur = () => { for (const k of Object.keys(held)) held[k] = false; };
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  win.addEventListener('blur', blur);
  return {
    held,
    snapshot: () => ({ ...held }),
    dispose() {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      win.removeEventListener('blur', blur);
    },
  };
}
