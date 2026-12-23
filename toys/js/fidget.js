/* 딸깍이 모음: 토글 스위치, 볼펜 노크, 라이터, 로터리 다이얼.
 * 네 개가 서로를 모른다. setup에서 각자 자기 요소만 붙잡는다. */
window.Fidget = (function () {
  var COLOR = '#ffc93c';

  /* ── 토글 스위치 ── */
  function setupToggle(el) {
    var on = false;
    el.addEventListener('click', function () {
      on = !on;
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', String(on));
      // 켤 때와 끌 때의 접점 소리가 미묘하게 다르다
      Sound.noise({ filter: 'highpass', freq: on ? 4200 : 3400, dur: 0.012, gain: 0.30, color: COLOR });
      Sound.tone({ freq: on ? 1450 : 1050, to: on ? 900 : 620, type: 'square', dur: 0.028, gain: 0.10, color: COLOR });
    });
  }

  /* ── 볼펜 노크 ── */
  function setupPen(el) {
    var out = false;
    el.addEventListener('click', function () {
      out = !out;
      el.classList.toggle('is-out', out);
      el.setAttribute('aria-pressed', String(out));
      Sound.noise({ filter: 'bandpass', freq: 2600, q: 5, dur: 0.014, gain: 0.30, color: COLOR });
      if (out) {
        // 심이 나올 때는 스프링이 한 번 더 울린다
        Sound.tone({ freq: 1900, to: 1100, type: 'square', dur: 0.04, gain: 0.10, delay: 0.012, color: COLOR });
      } else {
        Sound.tone({ freq: 820, to: 420, type: 'triangle', dur: 0.05, gain: 0.12, delay: 0.008, color: COLOR });
      }
    });
  }

  /* ── 라이터 ── */
  function setupLighter(el) {
    var lit = false;
    el.addEventListener('click', function () {
      lit = !lit;
      el.classList.toggle('is-lit', lit);
      el.setAttribute('aria-pressed', String(lit));
      if (lit) {
        // 치익 — 플린트를 긁는 소리
        Sound.noise({ filter: 'highpass', freq: 2400, freqTo: 6000, dur: 0.09, gain: 0.26, color: COLOR });
        Sound.noise({ filter: 'bandpass', freq: 300, q: 0.7, dur: 0.5, gain: 0.05, delay: 0.07, color: COLOR });
      } else {
        Sound.noise({ filter: 'lowpass', freq: 900, freqTo: 180, dur: 0.14, gain: 0.14, color: COLOR });
      }
    });
  }

  /* ── 로터리 다이얼 ── */
  function setupDial(el) {
    var STEP = 15;              // 디텐트 간격(도)
    var knob = el.querySelector('[data-dial-knob]');
    var readout = el.querySelector('[data-dial-readout]');
    var deg = 0;
    var notch = 0;
    var dragging = false;
    var lastAngle = 0;

    function angleAt(e) {
      var r = knob.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    }

    function tick() {
      Sound.noise({ filter: 'bandpass', freq: Sound.rand(2600, 3400), q: 8, dur: 0.010, gain: 0.24, color: COLOR });
      Sound.tone({ freq: Sound.rand(1500, 1800), type: 'square', dur: 0.018, gain: 0.06, color: COLOR });
    }

    function apply() {
      knob.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';
      var n = Math.round(deg / STEP);
      if (n !== notch) { notch = n; tick(); }
      if (readout) readout.textContent = (((notch % 24) + 24) % 24) + ' / 24';
    }

    knob.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      dragging = true;
      lastAngle = angleAt(e);
      Grab.capture(knob, e.pointerId);
      el.classList.add('is-turning');
    });
    // 손잡이 밖으로 나가도 계속 돌아가야 한다
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var a = angleAt(e);
      var d = a - lastAngle;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      deg += d;
      lastAngle = a;
      apply();
    });
    function stop(e) {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('is-turning');
      if (e && e.pointerId != null) Grab.release(knob, e.pointerId);
    }
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);

    knob.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      deg += e.key === 'ArrowRight' ? STEP : -STEP;
      apply();
    });

    apply();
  }

  function setup(root) {
    setupToggle(root.querySelector('[data-toggle]'));
    setupPen(root.querySelector('[data-pen]'));
    setupLighter(root.querySelector('[data-lighter]'));
    setupDial(root.querySelector('[data-dial]'));
  }

  return { setup: setup };
})();
