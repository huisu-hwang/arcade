/* 가상 컨트롤러: 플레이어(키보드)와 CPU가 똑같이 이것만 채운다.
 * held: 지금 누르고 있는 것, pressed: 이번 프레임에 눌린 것, buffer: 눌림을 몇 프레임 기억한다. */

export const BUTTONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'special', 'grab', 'block', 'pause'];
export const BUFFER_FRAMES = 6;

export function createPad() {
  const pad = { held: {}, pressed: {}, buffer: {} };
  for (const b of BUTTONS) { pad.held[b] = false; pad.pressed[b] = false; pad.buffer[b] = 0; }
  return pad;
}

/**
 * 한 프레임 입력을 넣는다. held: {버튼: 참/거짓}.
 * frozen이 참이면(히트스톱 중) 새 눌림만 기억하고 버퍼는 줄이지 않는다.
 */
export function padFrame(pad, held, frozen = false) {
  for (const b of BUTTONS) {
    const now = !!held[b];
    pad.pressed[b] = now && !pad.held[b];
    pad.held[b] = now;
    if (pad.pressed[b]) pad.buffer[b] = BUFFER_FRAMES;
    else if (!frozen && pad.buffer[b] > 0) pad.buffer[b]--;
  }
}

/** 버퍼에 눌림이 남아 있으면 써 버리고 참. */
export function consume(pad, b) {
  if (pad.buffer[b] > 0) { pad.buffer[b] = 0; return true; }
  return false;
}

export function stickX(pad) {
  return (pad.held.right ? 1 : 0) - (pad.held.left ? 1 : 0);
}

/** 필살기 방향: ↑는 위, ←→는 옆, 그 밖(↓ 포함)은 기본. */
export function specialDirection(pad) {
  if (pad.held.up) return 'up';
  if (stickX(pad) !== 0) return 'side';
  return 'neutral';
}

/** 기술 방향: ↑·↓가 먼저, 그다음 ←·→는 옆, 아무것도 없으면 기본. */
export function moveDirection(pad) {
  if (pad.held.up) return 'up';
  if (pad.held.down) return 'down';
  if (stickX(pad) !== 0) return 'side';
  return 'neutral';
}
