/* 말랑이.
 * 누른 방향으로 납작해지고, 놓으면 종류마다 다르게 되돌아온다.
 *
 *   탱탱   — 스프링이 지나쳐 되돌아오며 통통 튄다
 *   모찌   — 느리게 차오르는 폼. 튀지 않고 몇 초에 걸쳐 천천히 부풀어 오른다
 *   물방울 — 감쇠가 약해 오래 출렁거린다
 *   뽀득   — 고무 껍질이 비벼지며 누를 때마다 뽀드득 운다
 *
 * 화면 갱신은 rAF 한 곳에서만 일어난다. */
window.Squishy = (function () {
  var COLOR = '#ff4d3d';

  var blob, root, wrap, hint;
  var pressed = false;
  var angle = 0;          // 누르는 방향 (rad)
  var target = 0;         // 목표 눌림 정도 0~1
  var value = 0;          // 현재 눌림 정도
  var velocity = 0;
  var pointerId = null;
  var bounceGate = 0;     // 되돌아올 때 소리를 한 번만 내기 위한 잠금
  var lastSign = 0;       // 물방울: 출렁임이 방향을 바꾸는 순간을 잡는다
  var settling = false;   // 모찌: 다 차오른 순간에 한 번 소리를 낸다
  var lastTarget = 0, lastSqueak = 0;

  /* stiff/damp — 누르고 있을 때, outStiff/outDamp — 놓은 뒤
   * kick — 놓을 때 튕겨 나가는 초기 속도, squash — 납작해지는 정도 */
  var KINDS = {
    basic:  { color: '#ff4d3d', stiff: 0.22, damp: 0.80, outStiff: 0.22,  outDamp: 0.80, kick: 0.55, squash: 1 },
    slow:   { color: '#f2b27a', stiff: 0.10, damp: 0.74, outStiff: 0.018, outDamp: 0.55, kick: 0,    squash: 1.05 },
    water:  { color: '#4bb8f0', stiff: 0.16, damp: 0.86, outStiff: 0.16,  outDamp: 0.93, kick: 0.7,  squash: 1.15 },
    squeak: { color: '#f25fb3', stiff: 0.26, damp: 0.78, outStiff: 0.26,  outDamp: 0.78, kick: 0.5,  squash: 0.9 }
  };
  var kind = 'basic';
  function K() { return KINDS[kind]; }

  /* ── 소리 ─────────────────────────────────────────── */

  // 뽀득 — 고무끼리 비벼지는 짧은 삑삑을 몇 번 엇갈려 낸다
  function squeak(force, up) {
    var n = 2 + Math.floor(Sound.rand(0, 3));
    for (var i = 0; i < n; i++) {
      var f = Sound.rand(780, 1250) * (up ? 1.15 : 1);
      Sound.tone({
        freq: f, to: f * (up ? 1.35 : Sound.rand(0.8, 1.2)), type: 'triangle',
        dur: Sound.rand(0.025, 0.05), gain: 0.10 * force, delay: i * Sound.rand(0.03, 0.05), color: COLOR
      });
    }
  }

  var SOUNDS = {
    basic: {
      squeeze: function (amount) {
        var base = 460 - amount * 220;
        Sound.tone({ freq: base, to: base * 0.42, type: 'triangle', dur: 0.20, gain: 0.24, color: COLOR });
        Sound.noise({ filter: 'lowpass', freq: 700, dur: 0.14, gain: 0.07, color: COLOR });
      },
      release: function (amount) {
        var base = 200 + amount * 90;
        Sound.tone({ freq: base, to: base * 2.9, type: 'sine', dur: 0.24, gain: 0.26, color: COLOR });
        Sound.tone({ freq: base * 1.5, to: base * 3.6, type: 'triangle', dur: 0.18, gain: 0.09, delay: 0.02, color: COLOR });
      },
      bounce: function (amount) {
        Sound.tone({ freq: 520 + amount * 400, to: 300, type: 'sine', dur: 0.09, gain: 0.07 * amount, color: COLOR });
      }
    },

    slow: {
      // 푸슉 — 폼 속 공기가 빠져나간다
      squeeze: function (amount) {
        Sound.noise({ filter: 'lowpass', freq: 1100, freqTo: 260, dur: 0.38, attack: 0.03, gain: 0.10 + amount * 0.08, color: COLOR });
        Sound.tone({ freq: 210, to: 110, type: 'sine', dur: 0.3, gain: 0.10, color: COLOR });
      },
      // 스으 — 천천히 공기를 머금으며 차오른다
      release: function (amount) {
        Sound.noise({ filter: 'lowpass', freq: 220, freqTo: 900, dur: 1.4, attack: 0.25, gain: 0.04 + amount * 0.05, color: COLOR });
        Sound.tone({ freq: 110, to: 190, type: 'sine', dur: 1.2, attack: 0.2, gain: 0.04 + amount * 0.04, color: COLOR });
      },
      bounce: function () {},
      // 다 차올랐을 때 아주 작은 뽁
      settle: function () {
        Sound.tone({ freq: 340, to: 520, type: 'sine', dur: 0.08, gain: 0.06, color: COLOR });
      }
    },

    water: {
      // 출렁 — 안에 든 물이 한쪽으로 쏠린다
      squeeze: function (amount) {
        Sound.noise({ filter: 'lowpass', freq: 900, freqTo: 300, dur: 0.22, gain: 0.10 + amount * 0.06, color: COLOR });
        Sound.tone({ freq: 320, to: 170, type: 'sine', dur: 0.2, gain: 0.14, color: COLOR });
      },
      release: function (amount) {
        Sound.noise({ filter: 'bandpass', freq: 700, freqTo: 1500, q: 4, dur: 0.16, gain: 0.08 + amount * 0.08, color: COLOR });
        Sound.tone({ freq: 260, to: 520, type: 'sine', dur: 0.18, gain: 0.12 + amount * 0.08, color: COLOR });
      },
      // 찰랑 — 출렁임이 방향을 바꿀 때마다
      bounce: function (amount) {
        Sound.tone({ freq: Sound.rand(380, 560) + amount * 260, to: Sound.rand(240, 320), type: 'sine', dur: 0.11, gain: 0.09 * amount, color: COLOR });
        Sound.noise({ filter: 'lowpass', freq: 900, dur: 0.05, gain: 0.04 * amount, color: COLOR });
      }
    },

    squeak: {
      squeeze: function (amount) { squeak(0.7 + amount * 0.4, false); },
      release: function (amount) { squeak(0.5 + amount * 0.5, true); },
      bounce: function (amount) {
        Sound.tone({ freq: 900 + amount * 300, to: 700, type: 'triangle', dur: 0.05, gain: 0.06 * amount, color: COLOR });
      }
    }
  };
  function S() { return SOUNDS[kind]; }

  /* ── 조작 ─────────────────────────────────────────── */

  function measure(e) {
    var r = blob.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    var radius = Math.max(r.width, r.height) / 2;
    var dist = Math.sqrt(dx * dx + dy * dy);
    angle = Math.atan2(dy, dx);
    target = Math.min(dist / radius, 1) * 0.85 + 0.15;
  }

  function press(a, t) {
    pressed = true;
    settling = false;
    S().squeeze(t);
    lastTarget = t;
    blob.classList.add('is-squeezed');
    if (hint) hint.hidden = true;
  }

  function release() {
    pressed = false;
    pointerId = null;
    S().release(value);
    velocity += value * K().kick;   // 튕겨 나가는 초기 속도
    target = 0;
    bounceGate = 1;
    lastSign = 1;
    settling = kind === 'slow';
    blob.classList.remove('is-squeezed');
  }

  function down(e) {
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    Grab.capture(blob, pointerId);
    measure(e);
    press(angle, target);
  }

  function move(e) {
    if (!pressed || e.pointerId !== pointerId) return;
    measure(e);
    // 뽀득: 누른 채로 문지르면 그때마다 운다
    if (kind === 'squeak') {
      var now = performance.now();
      if (Math.abs(target - lastTarget) > 0.06 && now - lastSqueak > 70) {
        lastSqueak = now;
        lastTarget = target;
        squeak(0.5, false);
      }
    }
  }

  function up(e) {
    if (!pressed || (pointerId !== null && e.pointerId !== pointerId)) return;
    release();
  }

  function frame() {
    requestAnimationFrame(frame);
    var k = K();

    velocity += (target - value) * (pressed ? k.stiff : k.outStiff);
    velocity *= pressed ? k.damp : k.outDamp;
    value += velocity;

    if (!pressed) {
      if (kind === 'water') {
        // 가운데를 지나칠 때마다 찰랑. 잦아들어도 오래 이어진다.
        var sign = value > 0.015 ? 1 : (value < -0.015 ? -1 : 0);
        if (sign && sign !== lastSign && bounceGate > 0.05) {
          S().bounce(bounceGate);
          bounceGate *= 0.78;
        }
        if (sign) lastSign = sign;
      } else if (value < -0.02 && bounceGate > 0.06) {
        // 되돌아오며 반대편으로 넘어가는 순간마다 짧게 튀는 소리
        S().bounce(bounceGate);
        bounceGate *= 0.45;
      }
      if (settling && value < 0.01) {
        settling = false;
        if (S().settle) S().settle();
      }
      if (Math.abs(value) < 0.002 && Math.abs(velocity) < 0.002) {
        value = 0; velocity = 0; bounceGate = 0;
      }
    }

    var m = value * k.squash;
    var sx = 1 - 0.42 * m;
    var sy = 1 + 0.30 * m;
    var push = 14 * m;
    blob.style.transform =
      'translate(' + (Math.cos(angle) * push).toFixed(2) + 'px,' + (Math.sin(angle) * push).toFixed(2) + 'px) ' +
      'rotate(' + angle.toFixed(4) + 'rad) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ') ' +
      'rotate(' + (-angle).toFixed(4) + 'rad)';
    blob.style.setProperty('--squish', Math.max(0, m).toFixed(3));
  }

  function setKind(next, buttons) {
    if (!KINDS[next] || next === kind) return;
    if (pressed) release();
    wrap.classList.remove('squish--' + kind);
    kind = next;
    COLOR = K().color;
    wrap.classList.add('squish--' + kind);
    value = 0; velocity = 0; target = 0; bounceGate = 0; settling = false;
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.squishyKind === kind));
    });
    // 고른 말랑이를 한 번 눌렀다 놓아 보여 준다
    S().release(0.6);
    velocity = -0.25;
  }

  function setup(el) {
    root = el;
    blob = root.querySelector('[data-blob]');
    wrap = root.querySelector('[data-squish-wrap]');
    wrap.classList.add('squish--' + kind);
    hint = root.querySelector('[data-squishy-hint]');

    blob.addEventListener('pointerdown', function (e) { e.preventDefault(); down(e); });
    // 말랑이 밖에서 손을 떼도 눌린 채로 굳지 않게 window에서 받는다
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', function () { if (pressed) up({ pointerId: pointerId }); });

    // 키보드로도 누를 수 있게
    blob.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (pressed) return;
      e.preventDefault();
      angle = Math.PI / 2; target = 0.8;
      press(angle, target);
    });
    blob.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (!pressed) return;
      release();
    });

    var kindBtns = Array.prototype.slice.call(root.querySelectorAll('[data-squishy-kind]'));
    kindBtns.forEach(function (b) {
      b.addEventListener('click', function () { setKind(b.dataset.squishyKind, kindBtns); });
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
