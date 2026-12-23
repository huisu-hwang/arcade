/* 탱탱볼.
 * 상자 안에서 중력을 받아 튄다. 벽에 부딪힐 때마다 부딪힌 세기만큼 소리가 커지고 높아진다.
 * 끌었다 놓으면 던져지고, 빈 곳을 누르면 거기로 떨어진다. */
window.BouncyBall = (function () {
  var COLOR = '#ff8a3d';

  var R = 26;
  var GRAVITY = 0.62;
  var BOUNCE = 0.78;      // 되튀는 비율
  var AIR = 0.995;
  var FLOOR_DRAG = 0.98;
  var QUIET = 1.6;        // 이보다 느리면 소리를 내지 않는다

  var root, arena, ball, hint;
  var W = 0, H = 0;
  var x = 80, y = 60, vx = 4.4, vy = 0;
  var held = false, pointerId = null;
  var grabDX = 0, grabDY = 0;
  var lastX = 0, lastY = 0;
  var asleep = false;

  function resize() {
    var r = arena.getBoundingClientRect();
    W = r.width; H = r.height;
    x = Math.min(Math.max(x, R), Math.max(R, W - R));
    y = Math.min(Math.max(y, R), Math.max(R, H - R));
  }

  function thud(speed) {
    var f = Math.min(speed / 22, 1);
    Sound.noise({
      filter: 'bandpass', freq: 260 + f * 900, q: 3.2,
      dur: 0.035 + f * 0.02, gain: 0.10 + f * 0.26, color: COLOR
    });
    Sound.tone({
      freq: 120 + f * 220, to: 70 + f * 90, type: 'sine',
      dur: 0.09 + f * 0.06, gain: 0.10 + f * 0.22, color: COLOR
    });
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!W) resize();

    if (held) {
      ball.style.transform = 'translate(' + (x - R) + 'px,' + (y - R) + 'px)';
      return;
    }
    if (asleep) return;

    vy += GRAVITY;
    vx *= AIR; vy *= AIR;
    x += vx; y += vy;

    if (x < R)      { x = R;     vx = -vx * BOUNCE; if (Math.abs(vx) > QUIET) thud(Math.abs(vx)); }
    if (x > W - R)  { x = W - R; vx = -vx * BOUNCE; if (Math.abs(vx) > QUIET) thud(Math.abs(vx)); }
    if (y < R)      { y = R;     vy = -vy * BOUNCE; if (Math.abs(vy) > QUIET) thud(Math.abs(vy)); }
    if (y > H - R) {
      y = H - R;
      if (Math.abs(vy) > QUIET) thud(Math.abs(vy));
      vy = -vy * BOUNCE;
      vx *= FLOOR_DRAG;
    }

    // 바닥에서 거의 멈추면 계산을 접는다
    if (y > H - R - 0.6 && Math.abs(vy) < 1.2 && Math.abs(vx) < 0.25) {
      y = H - R; vy = 0; vx = 0; asleep = true;
    }

    var squash = Math.min(Math.abs(vy) / 26, 0.3);
    ball.style.transform =
      'translate(' + (x - R).toFixed(1) + 'px,' + (y - R).toFixed(1) + 'px) ' +
      'scale(' + (1 + squash).toFixed(3) + ',' + (1 - squash).toFixed(3) + ')';
  }

  function wake() { asleep = false; }

  function setup(el) {
    root = el;
    arena = root.querySelector('[data-arena]');
    ball = root.querySelector('[data-bouncy]');
    hint = root.querySelector('[data-bouncy-hint]');

    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(arena);
    else window.addEventListener('resize', resize);

    arena.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (hint) hint.hidden = true;
      var r = arena.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      var onBall = Math.hypot(px - x, py - y) <= R + 10;

      if (onBall) {
        held = true;
        pointerId = e.pointerId;
        Grab.capture(arena, pointerId);
        grabDX = x - px; grabDY = y - py;
        lastX = x; lastY = y;
        vx = vy = 0;
        ball.classList.add('is-held');
      } else {
        // 빈 곳을 누르면 거기서 떨어뜨린다
        x = Math.min(Math.max(px, R), W - R);
        y = Math.min(Math.max(py, R), H - R);
        vx = Sound.rand(-2, 2); vy = 0;
        wake();
      }
    });

    // 상자 밖으로 끌고 나가도 계속 따라오고, 밖에서 놓아도 제대로 던져진다
    window.addEventListener('pointermove', function (e) {
      if (!held || e.pointerId !== pointerId) return;
      var r = arena.getBoundingClientRect();
      lastX = x; lastY = y;
      x = Math.min(Math.max(e.clientX - r.left + grabDX, R), W - R);
      y = Math.min(Math.max(e.clientY - r.top + grabDY, R), H - R);
    });

    function letGo(e) {
      if (!held || (e && e.pointerId !== pointerId)) return;
      held = false;
      pointerId = null;
      ball.classList.remove('is-held');
      // 마지막 한 프레임의 이동량이 곧 던지는 속도가 된다
      vx = Math.max(-38, Math.min(38, (x - lastX) * 1.6));
      vy = Math.max(-38, Math.min(38, (y - lastY) * 1.6));
      wake();
    }
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);

    root.querySelector('[data-bouncy-toss]').addEventListener('click', function () {
      x = W * 0.5; y = H * 0.3;
      vx = Sound.rand(-14, 14); vy = Sound.rand(-6, 2);
      if (hint) hint.hidden = true;
      wake();
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
