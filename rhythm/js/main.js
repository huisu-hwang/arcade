/* 진입점: 부팅, 캔버스 크기, 프레임 루프. 화면 흐름은 app.js, 오디오는 audio.js.
   ?auto 면 자동 플레이, ?chart=lab 이면 첫 곡을 시험장 차트로. window.__game 은 브라우저 시험용 고리. */

import { CATALOG } from './catalog.js';
import labChart from '../tools/lab-chart.js';
import { createAudio } from './audio.js';
import { createApp } from './app.js';
import { createView, drawScene } from './view/scene.js';
import { createTitle, drawTitle } from './view/title.js';
import { createHallView, drawHall } from './view/hall.js';

const params = new URLSearchParams(location.search);
const AUTO = params.has('auto');
const LAB = params.get('chart') === 'lab';

const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');

let storage;
try { storage = window.localStorage; } catch { storage = null; }
storage ??= { getItem: () => null, setItem: () => {} };

const audio = createAudio();
const app = createApp({ storage, audio, catalog: CATALOG, auto: AUTO, labChart: LAB ? labChart : null });
const titleScene = createTitle();
let view = createView(), viewLevel = null;
const hallView = createHallView();

window.__game = {
  app,
  get session() { return app.session; },
  get snapshot() { return app.snapshot; },
  get calibration() { return app.calibration; },
  get audio() { return audio.ctx; },
  get data() { return app.data; },
  get level() { return app.scene().level; },
  get preview() { return audio.preview; },
};

let cssW = 0, cssH = 0, dpr = 1;
function resize() {
  dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
}
window.addEventListener('resize', resize);
resize();

const t0 = performance.now();
let last = t0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  app.frame();
  const sc = app.scene();
  if (sc.kind === 'play' && sc.level && sc.snapshot) {
    if (viewLevel !== sc.level) { view = createView(); viewLevel = sc.level; }   // 곡이 바뀌면 카메라·꼬리를 새로
    drawScene(g, cssW, cssH, dpr, sc.level, sc.snapshot, view, dt, { reduceFlash: app.data.settings.reduceFlash });
  } else if (sc.kind === 'hall') {
    drawHall(g, cssW, cssH, dpr, sc.hall, hallView, dt);
  } else {
    drawTitle(g, cssW, cssH, dpr, titleScene, (now - t0) / 1000, dt);
  }
  requestAnimationFrame(frame);
}

app.start();
requestAnimationFrame(frame);
