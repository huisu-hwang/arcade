/* 코일 스프링.
 * 한쪽 끝은 고정, 다른 끝을 당기면 코일 간격이 벌어진다.
 * 놓으면 스프링 힘으로 줄었다 늘었다 하며 잦아든다.
 * 길이가 빠르게 바뀌는 동안 쇠가 쓰르륵 울고, 늘었다 줄기를 뒤집는 순간마다 팅 소리가 난다. */
window.Coil = (function () {
  var COLOR = '#b9c0cc';
  var NS = 'http://www.w3.org/2000/svg';

  var X0 = 50, Y = 110;      // 고정된 끝
  var REST = 150, MIN = 60, MAX = 330;
  var LOOPS = 16;
  var STIFF = 0.055, DAMP = 0.94;

  var root, svg, loops = [], grip, hint, stretchEl;
  var len = REST, vel = 0;
  var held = false, pointerId = null;
  var shimmer = null;
  var lastDir = 0;

  function voiceOn() {
    if (shimmer) return;
    shimmer = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 1200, q: 3, glide: 0.04, color: COLOR });
  }
  function voiceOff() {
    if (shimmer) { shimmer.stop(); shimmer = null; }
  }

  // 늘었다 줄기를 뒤집는 순간 쇠가 우는 소리
  function ping(speed) {
    var f = Math.min(1, speed / 9);
    var base = Sound.rand(900, 1400);
    Sound.tone({ freq: base, type: 'sine', dur: 0.14, gain: 0.05 + f * 0.1, color: COLOR });
    Sound.tone({ freq: base * 2.02, type: 'sine', dur: 0.08, gain: 0.02 + f * 0.04, color: COLOR });
    Sound.noise({ filter: 'bandpass', freq: base * 2.4, q: 8, dur: 0.01, gain: 0.04 + f * 0.08, color: COLOR });
  }

  function render() {
    var gap = len / LOOPS;
    for (var i = 0; i < loops.length; i++) {
      var x = X0 + gap * i;
      loops[i].setAttribute('cx', x.toFixed(1));
      // 당길수록 코일이 납작해진다 — 철사가 펴지는 셈
      loops[i].setAttribute('ry', (30 - (len - REST) * 0.03).toFixed(1));
    }
    grip.setAttribute('transform', 'translate(' + (X0 + len).toFixed(1) + ',' + Y + ')');
    if (stretchEl) stretchEl.textContent = Math.round(len / REST * 100) + '%';
  }

  function frame() {
    requestAnimationFrame(frame);

    if (!held) {
      vel += (REST - len) * STIFF;
      vel *= DAMP;
      len += vel;
      if (len < MIN) { len = MIN; vel = -vel * 0.5; }
      if (len > MAX) { len = MAX; vel = -vel * 0.5; }

      var dir = vel > 0.2 ? 1 : vel < -0.2 ? -1 : 0;
      if (dir && lastDir && dir !== lastDir) ping(Math.abs(vel));
      if (dir) lastDir = dir;
      if (Math.abs(vel) < 0.05 && Math.abs(len - REST) < 0.3) { len = REST; vel = 0; lastDir = 0; }
    }

    var speed = Math.abs(vel);
    if (held || speed > 0.25) {
      voiceOn();
      shimmer.set(900 + speed * 110 + (len - REST) * 1.6, Math.min(0.07, 0.004 + speed * 0.012));
    } else if (shimmer) {
      voiceOff();
    }

    render();
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-coil]');
    grip = svg.querySelector('[data-coil-grip]');
    hint = root.querySelector('[data-coil-hint]');
    stretchEl = root.querySelector('[data-coil-stretch]');
    var g = svg.querySelector('[data-coil-loops]');

    for (var i = 0; i <= LOOPS; i++) {
      var e2 = document.createElementNS(NS, 'ellipse');
      e2.setAttribute('class', 'coil__loop');
      e2.setAttribute('cy', Y);
      e2.setAttribute('rx', 7);
      e2.setAttribute('ry', 30);
      g.appendChild(e2);
      loops.push(e2);
    }

    svg.addEventListener('pointerdown', function (e) {
      if (pointerId !== null) return;
      var r = svg.getBoundingClientRect();
      var x = (e.clientX - r.left) * (420 / r.width);
      if (Math.abs(x - (X0 + len)) > 40) return;   // 손잡이만 잡힌다
      e.preventDefault();
      pointerId = e.pointerId;
      Grab.capture(svg, pointerId);
      held = true;
      lastDir = 0;
      if (hint) hint.hidden = true;
    });
    // 이동과 놓기는 window에서 받는다 — 멀리 끌고 나가도 물리지 않게
    window.addEventListener('pointermove', function (e) {
      if (!held || e.pointerId !== pointerId) return;
      var r = svg.getBoundingClientRect();
      var x = (e.clientX - r.left) * (420 / r.width);
      var next = Math.max(MIN, Math.min(MAX, x - X0));
      vel = next - len;
      len = next;
    });
    function letGo(e) {
      if (!held || (e && pointerId !== null && e.pointerId !== pointerId)) return;
      held = false;
      pointerId = null;
    }
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    window.addEventListener('blur', function () { letGo(); });

    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      // 끝까지 당겼다 놓는다
      len = MAX;
      vel = 0;
      lastDir = 0;
      if (hint) hint.hidden = true;
    });

    render();
    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
