/* 스트레스볼.
 * 말랑이가 튕겨 나오는 반면 이쪽은 끈적하다. 쥐고 있으면 계속 눌리고,
 * 놓아도 튀지 않고 천천히 돌아온다. 쥔 채로 있으면 삐걱거리는 소리가 이어진다. */
window.StressBall = (function () {
  var COLOR = '#ff8a3d';

  var ball, root, hint;
  var held = false;
  var grip = 0;         // 현재 눌린 정도 0~1
  var strength = 1;     // 가장자리를 잡을수록 세게 쥐어진다
  var creak = null;     // 이어지는 삐걱 소리
  var lastCreakAt = 0;
  var pointerId = null;

  var SQUEEZE = 0.055;  // 쥐어지는 속도
  var RELEASE = 0.030;  // 풀리는 속도 — 일부러 느리다

  function measure(e) {
    var r = ball.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    var d = Math.sqrt(dx * dx + dy * dy) / (r.width / 2);
    strength = 0.55 + Math.min(d, 1) * 0.45;
  }

  function down(e) {
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    Grab.capture(ball, pointerId);
    held = true;
    measure(e);
    if (hint) hint.hidden = true;
    ball.classList.add('is-held');
    creak = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 400, q: 4, glide: 0.05, color: COLOR });
    Sound.noise({ filter: 'lowpass', freq: 900, dur: 0.09, gain: 0.10, color: COLOR });
  }

  function up(e) {
    if (!held) return;
    if (pointerId !== null && e && e.pointerId !== pointerId) return;
    held = false;
    pointerId = null;
    ball.classList.remove('is-held');
    if (creak) { creak.stop(); creak = null; }
    // 푸슉 — 공기가 다시 차오르는 소리
    Sound.noise({ filter: 'lowpass', freq: 1600, freqTo: 300, dur: 0.28, gain: 0.16 * grip, color: COLOR });
  }

  function frame(now) {
    requestAnimationFrame(frame);

    var before = grip;
    if (held) grip += (strength - grip) * SQUEEZE;
    else grip -= grip * RELEASE;
    if (grip < 0.0005) grip = 0;

    if (creak) {
      var moving = Math.abs(grip - before) * 400;   // 빨리 조일수록 밝게
      creak.set(320 + grip * 1900 + moving * 300, Math.min(0.09, 0.012 + moving * 0.10));
    }

    // 꽉 쥐고 버티는 동안 고무가 삐걱대는 소리를 띄엄띄엄 끼워 넣는다
    if (held && grip > 0.55 && now - lastCreakAt > Sound.rand(120, 260)) {
      lastCreakAt = now;
      Sound.noise({ filter: 'bandpass', freq: Sound.rand(1400, 2600), q: 11, dur: 0.05, gain: 0.05 * grip, color: COLOR });
    }

    ball.style.transform = 'scale(' + (1 + 0.30 * grip).toFixed(4) + ',' + (1 - 0.34 * grip).toFixed(4) + ')';
    ball.style.setProperty('--grip', grip.toFixed(3));
  }

  function setup(el) {
    root = el;
    ball = root.querySelector('[data-stress]');
    hint = root.querySelector('[data-stress-hint]');

    ball.addEventListener('pointerdown', function (e) { e.preventDefault(); down(e); });
    // 놓기는 window에서 받는다 — 공 밖에서 손을 떼도 삐걱대는 소리가 물리지 않게
    window.addEventListener('pointermove', function (e) { if (held && e.pointerId === pointerId) measure(e); });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', function () { up(); });

    ball.addEventListener('keydown', function (e) {
      if ((e.key !== ' ' && e.key !== 'Enter') || held) return;
      e.preventDefault();
      held = true; strength = 1;
      if (hint) hint.hidden = true;
      ball.classList.add('is-held');
      creak = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 400, q: 4, glide: 0.05, color: COLOR });
    });
    ball.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      up();
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
