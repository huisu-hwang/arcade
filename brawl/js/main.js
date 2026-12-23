/* 진입점: 고정 60Hz 시뮬레이션 + 보간 렌더링. 1단계에서는 시험장만 있다(주소 끝 #arena 여부와 상관없이). */
import { DT } from './match.js';
import { createKeyboard } from './input.js';
import { createArena } from './dev/arena.js';

const canvas = document.getElementById('view');
const hud = document.getElementById('hud');
const keyboard = createKeyboard(window);
const app = createArena({ canvas, hud, keyboard, root: document.body });
window.__brawl = app;                    // 브라우저 확인·디버그용

const MAX_STEPS = 5;                     // 한 화면 프레임에 최대 5스텝 (멈췄다 돌아와도 폭주하지 않게)
let acc = 0;
let last = performance.now();
let running = true;

function frame(now) {
  const dt = Math.min(now - last, 250) / 1000;
  last = now;
  if (running) {
    acc += dt;
    let n = 0;
    while (acc >= DT && n < MAX_STEPS) { app.step(); acc -= DT; n++; }
    if (n === MAX_STEPS) acc = 0;
  }
  app.render(acc / DT, dt);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  running = !document.hidden;            // 탭이 숨으면 멈춘다
  last = performance.now();
  acc = 0;
});

requestAnimationFrame(frame);
