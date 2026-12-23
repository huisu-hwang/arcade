/* 자석 구슬.
 * 구슬 여덟 개가 서로 당긴다. 가까울수록 세게 당기지만 끝없이 세지지는 않게 힘에 상한을 둔다.
 * 겹치면 밀어내므로 저절로 줄줄이 사슬이 된다.
 * 하나를 끌어 사슬에서 떼어 내고, 놓으면 도로 달라붙는다.
 * 위에서 내려다본 책상이라 중력은 없다. 대신 감쇠가 있어 결국 멈춘다. */
window.Magnets = (function () {
  var COLOR = '#5d6b7c';
  var NS = 'http://www.w3.org/2000/svg';

  var N = 8, R = 12;
  var W = 420, H = 200;
  /* 힘은 거리에 곧게 비례해 줄어든다. 붙기 직전이 가장 세고, 범위 끝에서 정확히 0,
   * 그 밖에서는 아예 서로를 못 느낀다.  힘 = MAX_PULL × (1 − 거리 ÷ RANGE)
   * 반비례(1/거리)로 두면 아무리 멀어도 약하게나마 끌려서 결국 전부 한 덩어리가 된다. */
  var RANGE = 110;           // 이보다 멀면 서로를 못 느낀다 (px)
  var MAX_PULL = 0.35;       // 가장 가까울 때의 힘
  /* 힘에만 상한을 두면 여러 구슬이 한 구슬을 동시에 당길 때 합쳐져서 세진다.
   * 속도 자체를 묶어야 달려드는 세기가 예측대로 잡힌다. */
  var MAX_SPEED = 2.4;       // 구슬이 낼 수 있는 최고 속도 (px/프레임)
  var DAMP = 0.88;           // 저항. 1에 가까울수록 더 세게 달려든다.
  var WALL = 0.4;            // 벽에 부딪힐 때 남는 속도

  /* 붙은 구슬은 미세하게 떨면서 붙었다/떨어졌다 판정을 되풀이한다.
   * 그대로 두면 달라붙는 소리가 끊이지 않으므로 세 겹으로 막는다. */
  var SNAP_SPEED = 0.9;      // 이보다 느리게 닿으면 소리를 내지 않는다
  var DETACH = R * 3.6;      // 이만큼 멀어져야 떨어진 것으로 본다 (붙는 거리의 1.8배)
  var SNAP_GAP = 250;        // 같은 쌍은 이 시간 안에 다시 소리 내지 않는다 (ms)
  var STILL = 0.05;          // 이보다 느리면 멈춘 것으로 보고 떨림을 없앤다

  var root, svg, hint;
  var balls = [];
  var touching = {};         // "i:j" — 지금 붙어 있는 쌍. 새로 붙는 순간만 소리를 내려고 기억한다.
  var snapAt = {};           // "i:j" — 그 쌍이 마지막으로 소리를 낸 시각
  var held = -1, pointerId = null;

  // 쇠구슬이 달라붙는 소리 — 아주 짧고 금속 맛이 난다
  function snap(speed) {
    var f = Math.min(1, speed / 6);
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(2300, 3200), q: 7, dur: 0.008, gain: 0.08 + f * 0.18, color: COLOR });
    Sound.tone({ freq: Sound.rand(1400, 1800), to: 900, type: 'sine', dur: 0.05, gain: 0.04 + f * 0.08, color: COLOR });
  }

  // 붙어 있던 구슬을 억지로 떼어 낼 때
  function peel() {
    Sound.noise({ filter: 'bandpass', freq: 900, q: 2, dur: 0.03, gain: 0.07, color: COLOR });
  }

  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }

  function render() {
    for (var i = 0; i < N; i++) {
      balls[i].el.setAttribute('cx', balls[i].x.toFixed(1));
      balls[i].el.setAttribute('cy', balls[i].y.toFixed(1));
    }
  }

  function frame() {
    requestAnimationFrame(frame);

    // 서로 당기기
    for (var i = 0; i < N; i++) {
      for (var j = i + 1; j < N; j++) {
        var a = balls[i], b = balls[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.hypot(dx, dy) || 0.01;
        // 이미 붙은 쌍끼리는 더 당기지 않는다. 계속 당기면 맞물린 채 떨기만 한다.
        var f = (d > R * 2 && d < RANGE) ? MAX_PULL * (1 - d / RANGE) : 0;
        var ux = dx / d, uy = dy / d;
        if (i !== held) { a.vx += ux * f; a.vy += uy * f; }
        if (j !== held) { b.vx -= ux * f; b.vy -= uy * f; }

        var key = i + ':' + j;
        if (d < R * 2 + 0.5) {
          if (!touching[key]) {
            touching[key] = 1;
            // 세게 부딪혔을 때만, 그것도 같은 쌍이 연달아는 아니게
            var closing = Math.hypot(a.vx - b.vx, a.vy - b.vy);
            var now = performance.now();
            if (closing > SNAP_SPEED && now - (snapAt[key] || 0) > SNAP_GAP) {
              snapAt[key] = now;
              snap(closing);
            }
          }
        } else if (touching[key] && d > DETACH) {
          delete touching[key];
          if (held === i || held === j) peel();
        }

        // 겹치면 밀어낸다
        if (d < R * 2) {
          var push = (R * 2 - d) / 2;
          if (i !== held) { a.x -= ux * push; a.y -= uy * push; }
          if (j !== held) { b.x += ux * push; b.y += uy * push; }
          /* 자리만 밀어내고 속도를 그대로 두면 서로 파고드는 속도가 남아
           * 붙은 채로 영원히 떨린다. 파고드는 속도 성분을 없앤다. */
          var closing = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (closing < 0) {
            var imp = closing * 0.5;
            if (i !== held) { a.vx += ux * imp; a.vy += uy * imp; }
            if (j !== held) { b.vx -= ux * imp; b.vy -= uy * imp; }
          }
        }
      }
    }

    for (var k = 0; k < N; k++) {
      var p = balls[k];
      if (k !== held) {
        p.vx *= DAMP; p.vy *= DAMP;
        // 거의 멈췄으면 아예 세워 둔다. 떨림이 남으면 붙는 판정이 되풀이된다.
        if (Math.abs(p.vx) < STILL) p.vx = 0;
        if (Math.abs(p.vy) < STILL) p.vy = 0;
        var sp = Math.hypot(p.vx, p.vy);
        if (sp > MAX_SPEED) { p.vx = p.vx / sp * MAX_SPEED; p.vy = p.vy / sp * MAX_SPEED; }
        p.x += p.vx; p.y += p.vy;
      }
      if (p.x < R) { p.x = R; p.vx = -p.vx * WALL; }
      if (p.x > W - R) { p.x = W - R; p.vx = -p.vx * WALL; }
      if (p.y < R) { p.y = R; p.vy = -p.vy * WALL; }
      if (p.y > H - R) { p.y = H - R; p.vy = -p.vy * WALL; }
    }
    render();
  }

  function nearest(p) {
    var best = -1, bestD = R + 10;
    for (var i = 0; i < N; i++) {
      var d = Math.hypot(p.x - balls[i].x, p.y - balls[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function scatter() {
    for (var i = 0; i < N; i++) {
      balls[i].x = Sound.rand(R + 20, W - R - 20);
      balls[i].y = Sound.rand(R + 10, H - R - 10);
      balls[i].vx = balls[i].vy = 0;
    }
    touching = {};
    Sound.noise({ filter: 'bandpass', freq: 1800, q: 1.5, dur: 0.1, gain: 0.12, color: COLOR });
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-magnets]');
    hint = root.querySelector('[data-magnets-hint]');
    var g = svg.querySelector('[data-magnet-balls]');

    for (var i = 0; i < N; i++) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', 'magnet__ball');
      c.setAttribute('r', R);
      g.appendChild(c);
      balls.push({ x: 60 + i * 40, y: H / 2 + (i % 2 ? 18 : -18), vx: 0, vy: 0, el: c });
    }

    svg.addEventListener('pointerdown', function (e) {
      if (pointerId !== null) return;
      var p = toLocal(e);
      var i = nearest(p);
      if (i < 0) return;
      e.preventDefault();
      held = i;
      pointerId = e.pointerId;
      Grab.capture(svg, pointerId);
      if (hint) hint.hidden = true;
    });
    // 이동과 놓기는 window에서 받는다 — 판 밖에서 손을 떼도 구슬이 물리지 않게
    window.addEventListener('pointermove', function (e) {
      if (held < 0 || e.pointerId !== pointerId) return;
      var p = toLocal(e);
      var b = balls[held];
      b.vx = p.x - b.x;        // 놓는 순간의 기세
      b.vy = p.y - b.y;
      b.x = Math.max(R, Math.min(W - R, p.x));
      b.y = Math.max(R, Math.min(H - R, p.y));
    });
    function letGo(e) {
      if (held < 0 || (e && pointerId !== null && e.pointerId !== pointerId)) return;
      held = -1;
      pointerId = null;
    }
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    window.addEventListener('blur', function () { letGo(); });

    root.querySelector('[data-magnets-scatter]').addEventListener('click', scatter);

    // 첫 프레임이 돌기 전에도 구슬이 제자리에 보이게 한 번 그려 둔다 (배경 탭에서 열렸을 때)
    render();

    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      scatter();
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
