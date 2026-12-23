/* 렌더러: 경기 상태를 읽어 캔버스에 그린다. 보간(alpha)·카메라·흔들림을 맡는다. */
import { cameraTarget, followCamera, worldToScreen } from './camera.js';
import { drawBackground, drawPlatforms } from './draw-stage.js';
import { drawFighter } from './draw-fighter.js';
import { createEffects } from './effects.js';

/** CSS 변수에서 팔레트를 읽는다. */
export function readPalette(el = document.documentElement) {
  const cs = getComputedStyle(el);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    skyTop: v('--sky-top', '#1d1838'), skyBottom: v('--sky-bottom', '#e0794e'),
    skyline: v('--skyline', '#2a2142'), platform: v('--platform', '#2b2533'),
    platformTop: v('--platform-top', '#f3d9a4'), plank: v('--plank', '#5b4a5e'),
    outline: v('--outline', '#17121f'), spark: v('--spark', '#ffb347'),
    sparkHot: v('--spark-hot', '#fff6d8'), dust: v('--dust', '#d8c7b0'),
    window: v('--window', 'rgba(255, 207, 122, 0.35)'),
  };
}

/** minW: 카메라가 보여 주는 최소 폭(m). 작을수록 가까이 당긴다. */
/** 에너지 공: 빛 번짐 + 외곽선 있는 공. */
function drawProjectile(ctx, b, view, pal) {
  const p = view.toScreen(view.lerp(b, 'x'), view.lerp(b, 'y'));
  const r = b.shape.r * view.ppm;
  const g = ctx.createRadialGradient(p.x, p.y, r * 0.3, p.x, p.y, r * 2.4);
  g.addColorStop(0, 'rgba(255, 240, 150, 0.85)');
  g.addColorStop(1, 'rgba(255, 200, 60, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.outline;
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.sparkHot;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
}

export function createRenderer(canvas, { shake = true, minW = 10 } = {}) {
  const ctx = canvas.getContext('2d');
  const pal = readPalette();
  const fx = createEffects({ shake });
  let cam = null;
  let vw = 0, vh = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = canvas.clientWidth; vh = canvas.clientHeight;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
  }

  const r = {
    fx, pal,
    get cam() { return cam; },

    onEvents(events) { fx.onEvents(events); },

    /** alpha: 0~1, 이전 스텝과 현재 스텝 사이 보간 비율. dt: 화면 프레임 시간. 크기가 0이면 null. */
    draw(match, alpha, dt) {
      if (canvas.clientWidth !== vw || canvas.clientHeight !== vh || !vw) resize();
      if (!vw || !vh) return null;                              // 화면에 안 보이는 동안(크기 0)엔 그리지 않는다
      fx.update(dt);
      const a = match.hitstop > 0 ? 1 : alpha;                 // 히트스톱 중엔 멈춘 그대로
      const lerp = (b, k) => {
        const from = k === 'x' ? b.rx : k === 'y' ? b.ry : b.ra;
        return from + (b[k] - from) * a;
      };
      const live = match.fighters.filter((f) => f.active);        // KO·탈락한 파이터는 그리지도 따라가지도 않는다
      const pts = live.map((f) => ({ x: lerp(f.parts.chest, 'x'), y: lerp(f.parts.chest, 'y') }));
      const target = cameraTarget(pts, vw / vh, { minW, margin: Math.min(3, minW * 0.3), bounds: match.stage.blast, maxW: (match.stage.blast.right - match.stage.blast.left) * 0.8 });
      cam = cam ? followCamera(cam, target, dt) : target;
      const sh = fx.shakeOffset();
      const view = {
        ppm: vw / cam.w,
        dt, time: fx.time,
        lerp,
        toScreen: (x, y) => worldToScreen({ x: cam.x + sh.x, y: cam.y + sh.y, w: cam.w }, vw, vh, x, y),
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackground(ctx, vw, vh, cam, match.stage.theme, pal);
      drawPlatforms(ctx, match.world.bodies.filter((b) => b.data?.stage), view, pal);
      for (const p of match.projectiles || []) drawProjectile(ctx, p.body, view, pal);
      for (const f of live) drawFighter(ctx, f, view, pal, fx.time);
      fx.draw(ctx, view, pal);
      return view;
    },
  };
  return r;
}
