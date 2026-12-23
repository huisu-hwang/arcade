/* 시작점: 물리를 올리고 앱을 만든 뒤, 화면 프레임마다 고정 스텝으로 돌린다.
 * Space: 일시정지(렌더는 계속). 탭을 숨기면 멈추고, 돌아오면 밀린 시간 없이 이어 간다. ?fast: 8배속. */
import { initPhysics } from './sim/physics.js';
import { createApp } from './app.js';
import { advance } from './loop.js';
import { TUNING } from './sim/tuning.js';

async function start() {
  await initPhysics();
  const app = createApp({ canvas: document.getElementById('view'), root: document.getElementById('hud') });
  let speed = new URLSearchParams(location.search).has('fast') ? 8 : 1;
  let paused = false, acc = 0, last = performance.now(), raf = null;

  const frame = (now) => {
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    if (!paused) {
      const r = advance(acc, dt * speed, TUNING.step, TUNING.maxStepsPerFrame * speed);
      acc = r.acc;
      for (let i = 0; i < r.steps; i++) app.step();
    }
    app.render(acc / TUNING.step, dt);
    raf = requestAnimationFrame(frame);
  };

  window.addEventListener('resize', () => app.resize());
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    paused = !paused;
    app.setPaused(paused);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
    } else if (raf === null) {
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    }
  });

  window.__league = {                                   // 시험용 고리
    flow: app.flow,
    get league() { return app.flow.league; },
    setSpeed(n) { speed = n; },
  };
  raf = requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  const box = document.createElement('div');
  box.className = 'fatal';
  box.textContent = '불러오지 못했어요. 새로고침해 주세요.';
  document.body.appendChild(box);
});
