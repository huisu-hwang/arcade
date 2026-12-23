/* 한 프레임 그리기: 배경(테마·맥동) → 섬광 → 타일 → 아이콘 → 파문·행성 → 판정 글자·HUD.
   연출은 snap.fx(= fxAt(timeline, beat))만 본다. */

import { createCamera, updateCamera, viewTransform, setWorldTransform, unitPx } from './camera.js';
import { drawTiles, drawTileIcons } from './tiles.js';
import { drawPlanets } from './planets.js';
import { drawRipples, drawJudgeTexts } from './effects.js';
import { drawHud } from './hud.js';
import { THEMES, mixTheme } from './themes.js';
import { pulseAmount } from '../chart/events.js';

const STARS = 120;
const REDUCED = 0.3;   // 번쩍임 줄이기: 섬광·맥동 배율

export function createView() {
  let s = 2024;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const stars = Array.from({ length: STARS }, () => ({ x: r(), y: r(), size: 0.5 + r() * 1.5, a: 0.3 + r() * 0.6 }));
  return { cam: createCamera(), trail: [], trailPivot: -1, stars };
}

function drawBackground(g, view, snap, w, h, theme, bpm, k) {
  const bg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
  bg.addColorStop(0, theme.bgInner);
  bg.addColorStop(1, theme.bgOuter);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // 별: 카메라의 0.2배로 움직인다
  const u = unitPx(view.cam, w, h);
  const px = -view.cam.x * u * 0.2, py = view.cam.y * u * 0.2;
  g.fillStyle = '#ffffff';
  for (const st of view.stars) {
    const x = (((st.x * w + px) % w) + w) % w;
    const y = (((st.y * h + py) % h) + h) % h;
    g.globalAlpha = st.a;
    g.fillRect(x, y, st.size, st.size);
  }

  const pulse = pulseAmount(snap.fx.pulse, snap.beat, 60 / bpm) * k;
  if (pulse > 0) {
    g.globalAlpha = pulse;
    g.fillRect(0, 0, w, h);
  }
  g.globalAlpha = 1;
}

/** snap: session.frame() 결과(또는 대기·자동 스냅숏). opts.reduceFlash: 섬광·맥동 ×0.3, 흔들림 0 / opts.hud: false면 HUD 없음 */
export function drawScene(g, w, h, dpr, level, snap, view, dt, { reduceFlash = false, hud = true } = {}) {
  updateCamera(view.cam, level, snap.pivot, dt);
  const { fx } = snap;
  const theme = mixTheme(THEMES[fx.palette.from], THEMES[fx.palette.to], fx.palette.mix);
  const k = reduceFlash ? REDUCED : 1;
  const m = viewTransform(view.cam, reduceFlash ? { ...fx.camera, shake: 0 } : fx.camera, w, h, snap.beat);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground(g, view, snap, w, h, theme, level.song.tempo.bpmAt(snap.beat), k);
  if (fx.flash > 0) {
    g.globalAlpha = Math.min(1, fx.flash * k);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }

  setWorldTransform(g, m, dpr);
  drawTiles(g, level, snap, theme);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTileIcons(g, level, snap, m, theme);          // 아이콘은 행성 아래
  setWorldTransform(g, m, dpr);
  drawRipples(g, level, snap);
  drawPlanets(g, level, snap, view);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawJudgeTexts(g, level, snap, m);
  if (hud && snap.phase !== 'ready') drawHud(g, level, snap, w, h, theme);   // 대기 화면엔 HUD 없음
}
