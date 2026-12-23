/* 뉴턴의 요람.
 * 구슬 다섯 개가 각자 진자로 흔들리고, 맞닿으면 속도를 맞바꾼다.
 * 질량이 같은 탄성 충돌이라 속도 교환만으로 운동량이 줄을 타고 반대편 끝까지 전해진다.
 * 한 프레임을 잘게 쪼개 계산해야 가운데 구슬들을 거쳐 한 번에 건너간다. */
window.Cradle = (function () {
  var COLOR = '#9aaabb';
  var NS = 'http://www.w3.org/2000/svg';

  var N = 5, BR = 18;              // 구슬 수, 반지름
  var L = 150, TOP = 26;           // 줄 길이, 매단 높이
  var X0 = 230 - (N - 1) * BR;     // 첫 구슬이 매달린 x
  var GL = 65;                     // g / L (1/s²)
  var SUB = 12;                    // 한 프레임을 몇 번에 나눠 계산할지
  var DT = 1 / 60 / SUB;
  var MAXA = 0.8;                  // 끌어올릴 수 있는 최대 각도(rad)
  var LOSS = 0.998;                // 부딪힐 때마다 잃는 몫
  var AIR = 0.99996;               // 공기 저항

  var root, svg, hint;
  var th = [], om = [];
  var stringEls = [], ballEls = [];
  var held = -1, heldAng = 0, pointerId = null;
  var pinned = [];
  var paused = false;              // 멈춤 상태 — 물리를 정지하고 손으로 옮길 수 있다
  var stopBtn = null;

  // 쇠구슬끼리 부딪히는 소리 — 아주 짧은 딱 소리 뒤에 금속이 가늘게 운다
  function clack(f) {
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(3200, 4200), q: 5, dur: 0.007, gain: 0.32 * f, color: COLOR });
    Sound.tone({ freq: Sound.rand(2400, 2700), type: 'sine', dur: 0.09, gain: 0.07 * f, color: COLOR });
    Sound.tone({ freq: Sound.rand(5100, 5600), type: 'sine', dur: 0.04, gain: 0.03 * f, color: COLOR });
  }

  function anchorX(i) { return X0 + i * 2 * BR; }

  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (460 / r.width), y: (e.clientY - r.top) * (250 / r.height) };
  }

  /* 잡은 구슬을 옆으로 끌면 그쪽에 있는 구슬들이 함께 밀려난다.
   * 밀린 구슬들은 잡은 구슬과 붙어 있는 동안 계산에서 뺀다. */
  function applyHold() {
    pinned = [];
    th[held] = heldAng;
    om[held] = 0;
    pinned[held] = true;
    if (heldAng < 0) {
      for (var j = held - 1; j >= 0; j--) {
        if (th[j] > heldAng) th[j] = heldAng;
        if (th[j] >= heldAng - 1e-9) { pinned[j] = true; om[j] = 0; }
      }
    } else if (heldAng > 0) {
      for (var k = held + 1; k < N; k++) {
        if (th[k] < heldAng) th[k] = heldAng;
        if (th[k] <= heldAng + 1e-9) { pinned[k] = true; om[k] = 0; }
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);

    // 멈춤 상태에서는 물리를 돌리지 않고, 잡은 구슬만 손을 따라 움직인다
    if (paused) {
      if (held >= 0) applyHold();
      render();
      return;
    }

    var impact = 0;

    for (var s = 0; s < SUB; s++) {
      if (held >= 0) applyHold();

      for (var i = 0; i < N; i++) {
        if (pinned[i]) { om[i] = 0; continue; }
        om[i] += -GL * Math.sin(th[i]) * DT;
        om[i] *= AIR;
        th[i] += om[i] * DT;
      }

      // 이웃끼리 겹쳤으면 속도를 맞바꾼다. 바뀐 게 없을 때까지 줄을 따라 되풀이한다.
      for (var pass = 0; pass < N; pass++) {
        var swapped = false;
        for (var k = 0; k < N - 1; k++) {
          if (th[k + 1] >= th[k]) continue;
          if (om[k] > om[k + 1]) {
            var rel = (om[k] - om[k + 1]) * L;
            if (rel > impact) impact = rel;
            var t = om[k];
            om[k] = om[k + 1] * LOSS;
            om[k + 1] = t * LOSS;
            swapped = true;
          }
          var mid = (th[k] + th[k + 1]) / 2;
          th[k] = th[k + 1] = mid;
        }
        if (!swapped) break;
      }
    }

    // 한 프레임 안에서 여러 번 부딪혀도 소리는 가장 센 한 번만 낸다
    if (impact > 25) clack(Math.min(1, impact / 800));
    render();
  }

  function render() {
    for (var i = 0; i < N; i++) {
      var bx = anchorX(i) + L * Math.sin(th[i]);
      var by = TOP + L * Math.cos(th[i]);
      stringEls[i].setAttribute('x2', bx.toFixed(1));
      stringEls[i].setAttribute('y2', by.toFixed(1));
      ballEls[i].setAttribute('cx', bx.toFixed(1));
      ballEls[i].setAttribute('cy', by.toFixed(1));
    }
  }

  function ballAt(p) {
    var best = -1, bestD = BR + 10;
    for (var i = 0; i < N; i++) {
      var d = Math.hypot(p.x - (anchorX(i) + L * Math.sin(th[i])), p.y - (TOP + L * Math.cos(th[i])));
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function release() {
    held = -1;
    pinned = [];
    pointerId = null;
  }

  // 멈춤 상태를 켜고 끈다. 켜면 그 자리에서 속도만 0으로 만들어 정지시킨다(위치는 그대로).
  function setPaused(p) {
    paused = p;
    if (p) { for (var i = 0; i < N; i++) om[i] = 0; }
    if (stopBtn) {
      stopBtn.textContent = p ? '다시 움직이기' : '멈추기';
      stopBtn.setAttribute('aria-pressed', p ? 'true' : 'false');
    }
    if (hint) {
      if (p) { hint.textContent = '멈췄습니다. 구슬을 끌어서 옮겨 보세요'; hint.hidden = false; }
      else { hint.hidden = true; }
    }
  }

  // 끝에서 n개를 들었다가 놓는다
  function lift(n) {
    release();
    if (paused) setPaused(false);   // 들었다 놓으면 다시 움직이게
    for (var i = 0; i < N; i++) { th[i] = i < n ? -0.72 : 0; om[i] = 0; }
    if (hint) hint.hidden = true;
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-cradle]');
    hint = root.querySelector('[data-cradle-hint]');
    var stringsG = svg.querySelector('[data-cradle-strings]');
    var ballsG = svg.querySelector('[data-cradle-balls]');

    for (var i = 0; i < N; i++) {
      th[i] = 0; om[i] = 0;
      var line = document.createElementNS(NS, 'line');
      line.setAttribute('class', 'cradle__string');
      line.setAttribute('x1', anchorX(i));
      line.setAttribute('y1', TOP);
      stringsG.appendChild(line);
      stringEls.push(line);

      var ball = document.createElementNS(NS, 'circle');
      ball.setAttribute('class', 'cradle__ball');
      ball.setAttribute('r', BR);
      ballsG.appendChild(ball);
      ballEls.push(ball);
    }

    svg.addEventListener('pointerdown', function (e) {
      var p = toLocal(e);
      var i = ballAt(p);
      if (i < 0 || pointerId !== null) return;
      e.preventDefault();
      held = i;
      heldAng = th[i];
      pointerId = e.pointerId;
      Grab.capture(svg, pointerId);
      if (hint) hint.hidden = true;
    });
    // 이동과 놓기는 window에서 받는다 — 구슬을 액자 밖까지 끌고 나가도 물리지 않게
    window.addEventListener('pointermove', function (e) {
      if (held < 0 || e.pointerId !== pointerId) return;
      var p = toLocal(e);
      var a = Math.atan2(p.x - anchorX(held), p.y - TOP);
      heldAng = Math.max(-MAXA, Math.min(MAXA, a));
    });
    window.addEventListener('pointerup', function (e) { if (held >= 0 && e.pointerId === pointerId) release(); });
    window.addEventListener('pointercancel', function (e) { if (held >= 0 && e.pointerId === pointerId) release(); });
    window.addEventListener('blur', function () { if (held >= 0) release(); });

    root.querySelectorAll('[data-cradle-lift]').forEach(function (b) {
      b.addEventListener('click', function () { lift(Number(b.dataset.cradleLift)); });
    });
    stopBtn = root.querySelector('[data-cradle-stop]');
    stopBtn.setAttribute('aria-pressed', 'false');
    stopBtn.addEventListener('click', function () {
      setPaused(!paused);
    });

    svg.addEventListener('keydown', function (e) {
      if (e.key === ' ') { e.preventDefault(); lift(1); }
      else if (e.key === 'Enter') { e.preventDefault(); lift(2); }
    });

    render();
    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
