/* 키보드, 마우스, 터치를 방향 하나로 합친다. 공격은 알아서 나가니 이동만 받으면 된다. */

const keys = new Set();
const state = {
  dx: 0, dy: 0,
  pointer: null,     // 화면을 누르고 있으면 {x,y} (캔버스 좌표)
  pausePressed: false,
};

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function attach(canvas) {
  addEventListener('keydown', (e) => {
    if (e.code in MOVE_KEYS) { keys.add(e.code); e.preventDefault(); }
    if (e.code === 'Escape' || e.code === 'KeyP') state.pausePressed = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); state.pointer = null; });

  let pointerId = null;

  const setPointer = (e) => {
    const r = canvas.getBoundingClientRect();
    state.pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const drop = (e) => {
    if (e && pointerId !== null && e.pointerId !== pointerId) return;
    pointerId = null;
    state.pointer = null;
  };

  canvas.addEventListener('pointerdown', (e) => {
    pointerId = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    setPointer(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.pointer) return;
    // 버튼을 뗀 뒤에도 pointerup이 안 오는 경우가 있다. 그러면 캐릭터가 혼자 계속 걸어간다.
    if (e.pointerType === 'mouse' && e.buttons === 0) { drop(e); return; }
    setPointer(e);
  });

  canvas.addEventListener('lostpointercapture', drop);
  // 창 밖에서 손을 뗄 수도 있으니 문서 전체에서 받는다
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** 이번 프레임의 이동 방향. 길이는 최대 1.
 *  (cx, cy)는 플레이어가 화면 어디에 서 있는지 — 학교 구석에서는 화면 한가운데가 아니다. */
export function readMove(cx, cy) {
  let dx = 0, dy = 0;
  for (const k of keys) { const v = MOVE_KEYS[k]; dx += v[0]; dy += v[1]; }

  if (!dx && !dy && state.pointer) {
    // 누른 지점을 향해 간다. 아주 가까우면 멈춘다 — 손가락 밑에서 떨지 않게.
    const px = state.pointer.x - cx, py = state.pointer.y - cy;
    const d = Math.hypot(px, py);
    if (d > 22) { dx = px / d; dy = py / d; }
  }

  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  return { dx, dy };
}

export function takePause() {
  const v = state.pausePressed;
  state.pausePressed = false;
  return v;
}

export function clearInput() { keys.clear(); state.pointer = null; state.pausePressed = false; }
