/* 피젯 스피너.
 * 잡고 휙 돌려 던지면 베어링 마찰만 받으며 오래 돈다.
 * 빨리 돌수록 윙 소리가 높아지고, 날개가 지나갈 때마다 바람이 한 번씩 끊긴다.
 * 돌고 있을 때 잡으면 멈춘다. */
window.Spinner = (function () {
  var COLOR = '#ff5fa8';
  var MAX = 90;            // 프레임당 최대 회전(도)
  var FRICTION = 0.9945;   // 베어링 마찰 — 1에 가까울수록 오래 돈다

  var root, svg, rotor, shadow, rpmEl, hint, wrap;
  var angle = 0, vel = 0;
  var held = false, pointerId = null, lastAng = 0, lastT = 0;
  var hiss = null, hum = null;
  var lobePhase = 0;
  var lastRpm = -1;

  function ptrAng(e) {
    var r = svg.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  }

  function clamp(v) { return Math.max(-MAX, Math.min(MAX, v)); }

  /* ── 소리 ─────────────────────────────────────────── */

  function voicesOn() {
    if (hiss) return;
    hiss = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 900, q: 1.4, glide: 0.08, color: COLOR });
    hum = Sound.voice({ type: 'triangle', freq: 80, glide: 0.08, color: COLOR });
  }

  function voicesOff() {
    if (hiss) { hiss.stop(); hiss = null; }
    if (hum) { hum.stop(); hum = null; }
  }

  // 날개가 한 번 지나갈 때마다 바람이 끊기는 소리
  function whoosh(s) {
    Sound.noise({ filter: 'lowpass', freq: 380 + s * 30, dur: 0.045, gain: Math.min(0.13, s * 0.0022), color: COLOR });
  }

  // 돌고 있는 걸 손으로 잡아 세우는 소리
  function brake(s) {
    Sound.noise({ filter: 'bandpass', freq: 1600, q: 2, dur: 0.07, gain: Math.min(0.2, s * 0.004), color: COLOR });
    Sound.tone({ freq: 220, to: 120, type: 'triangle', dur: 0.06, gain: 0.08, color: COLOR });
  }

  function kickSound() {
    Sound.noise({ filter: 'bandpass', freq: 2600, q: 4, dur: 0.012, gain: 0.22, color: COLOR });
    Sound.tone({ freq: 700, to: 380, type: 'triangle', dur: 0.04, gain: 0.08, color: COLOR });
  }

  /* ── 프레임 ───────────────────────────────────────── */

  function frame() {
    requestAnimationFrame(frame);

    if (held) {
      vel *= 0.7;   // 잡고 가만히 있으면 멈춘다
    } else {
      vel *= FRICTION;
      if (Math.abs(vel) < 0.03) vel = 0;
      angle += vel;
    }
    angle %= 360;
    var t = 'rotate(' + angle.toFixed(2) + ')';
    rotor.setAttribute('transform', t);
    shadow.setAttribute('transform', t);

    var s = Math.abs(vel);
    if (s > 0.35) {
      voicesOn();
      // 빨리 돌수록 윙 소리가 높고 커진다
      hiss.set(650 + s * 60, Math.min(0.075, s * 0.0016));
      hum.set(60 + s * 5, Math.min(0.05, s * 0.0011));
      // 날개가 셋이라 120도마다 바람이 끊긴다
      lobePhase += s;
      if (lobePhase >= 120) { lobePhase %= 120; whoosh(s); }
    } else if (hiss) {
      voicesOff();
    }

    var rpm = Math.round(s * 60 / 360 * 60);
    if (rpm !== lastRpm) { rpmEl.textContent = rpm + ' rpm'; lastRpm = rpm; }
    wrap.classList.toggle('is-fast', s > 20);
  }

  /* ── 조작 ─────────────────────────────────────────── */

  function down(e) {
    if (pointerId !== null) return;
    e.preventDefault();
    pointerId = e.pointerId;
    Grab.capture(svg, pointerId);
    if (Math.abs(vel) > 6) brake(Math.abs(vel));
    held = true;
    lastAng = ptrAng(e);
    lastT = performance.now();
    if (hint) hint.hidden = true;
  }

  function move(e) {
    if (!held || e.pointerId !== pointerId) return;
    var a = ptrAng(e);
    var d = a - lastAng;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    lastAng = a;
    var now = performance.now();
    var dt = Math.max(6, now - lastT);
    lastT = now;
    angle += d;
    vel = clamp(vel * 0.3 + d * (16.7 / dt) * 0.7);
  }

  function up(e) {
    if (!held || (e && pointerId !== null && e.pointerId !== pointerId)) return;
    held = false;
    pointerId = null;
    // 놓기 직전에 손이 멈춰 있었으면 돌지 않는다. 휙 던져야 돈다.
    if (performance.now() - lastT > 80) vel = 0;
  }

  function kick(dir) {
    var sign = dir || (vel < 0 ? -1 : 1);
    vel = clamp(vel + sign * 28);
    kickSound();
    if (hint) hint.hidden = true;
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-spin]');
    rotor = svg.querySelector('[data-spin-rotor]');
    shadow = svg.querySelector('[data-spin-shadow]');
    rpmEl = root.querySelector('[data-spin-rpm]');
    hint = root.querySelector('[data-spin-hint]');
    wrap = root.querySelector('[data-spin-wrap]');

    svg.addEventListener('pointerdown', down);
    // 이동과 놓기는 window에서 받는다 — 스피너 밖에서 손을 떼도 물리지 않게
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', function () { up(); });

    root.querySelector('[data-spin-kick]').addEventListener('click', function () { kick(); });

    svg.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); kick(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); kick(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); kick(-1); }
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
