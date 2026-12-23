/* 찍찍이.
 * 끈이 왼쪽 끝에 박음질돼 있고 나머지는 바닥 갈고리에 붙어 있다.
 * 손잡이를 당기면, 이미 뜯긴 길이보다 멀리 당긴 만큼 붙은 쪽을 더 뜯는다.
 *
 * 벨크로 소리는 고리 하나하나가 갈고리에서 빠지는 소리가 모인 것이다.
 * 뜯긴 길이에 비례해 짧은 파열음을 뿌리면, 천천히 떼면 찌직 찌직 끊기고
 * 확 떼면 알갱이가 촘촘해져 찌이익 하고 이어진다. */
window.Velcro = (function () {
  var COLOR = '#a3b43c';

  var Y = 145;                  // 끈이 붙는 줄
  var START = 40, END = 380;    // 박음질된 끝, 붙어 있는 끈의 끝
  var FLAP = 20;                // 붙지 않고 늘어진 손잡이 쪽 여유
  var REST = { x: END + 16, y: Y - 10 };   // 다 붙었을 때 살짝 들린 손잡이

  var root, svg, strap, loops, tab, stat, hint;
  var peel = END;               // 여기부터 오른쪽은 떨어져 있다
  var tx = REST.x, ty = REST.y;
  var dragging = false, pointerId = null;
  var ripped = 0, stuck = 0;    // 이번 프레임에 뜯긴 / 다시 붙은 길이
  var ripDebt = 0, stickDebt = 0;
  var rip = null;
  var bottomed = false;

  /* ── 소리 ─────────────────────────────────────────── */

  // 고리 하나가 빠지는 소리
  function ripGrain() {
    Sound.noise({
      filter: 'bandpass',
      freq: Sound.rand(1400, 5200),
      q: Sound.rand(1.5, 5),
      dur: Sound.rand(0.002, 0.006),
      gain: Sound.rand(0.08, 0.22),
      delay: Sound.rand(0, 0.016),   // 한 프레임 안에서 흩어 놔야 뭉쳐 들리지 않는다
      color: COLOR
    });
  }

  // 다시 붙을 때 고리가 갈고리에 걸리는 소리 — 뜯을 때보다 훨씬 작고 낮다
  function stickGrain() {
    Sound.noise({
      filter: 'bandpass',
      freq: Sound.rand(900, 2000),
      q: 1.2,
      dur: Sound.rand(0.003, 0.006),
      gain: Sound.rand(0.02, 0.05),
      delay: Sound.rand(0, 0.016),
      color: COLOR
    });
  }

  // 끝까지 다 떨어졌을 때 끈이 툭 풀리는 소리
  function looseThud() {
    Sound.noise({ filter: 'lowpass', freq: 600, dur: 0.06, gain: 0.12, color: COLOR });
    Sound.tone({ freq: 160, to: 90, type: 'sine', dur: 0.08, gain: 0.10, color: COLOR });
  }

  /* ── 끈 ───────────────────────────────────────────── */

  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (420 / r.width), y: (e.clientY - r.top) * (220 / r.height) };
  }

  /* 떨어진 끈의 길이는 (END - peel) + FLAP 이다.
   * 손이 그보다 멀리 있으면 붙은 쪽을 한 칸씩 뜯어 길이를 늘린다.
   * 다 뜯겼는데도 더 멀면 손잡이는 끈 길이만큼만 따라온다. */
  function pull(p) {
    var before = peel;
    while (peel > START && Math.hypot(p.x - peel, p.y - Y) > (END - peel) + FLAP) peel -= 1;
    ripped += before - peel;

    var free = (END - peel) + FLAP;
    var d = Math.hypot(p.x - peel, p.y - Y);
    if (d > free) {
      p = { x: peel + (p.x - peel) / d * free, y: Y + (p.y - Y) / d * free };
    }
    tx = p.x;
    ty = p.y;
  }

  function render() {
    // 떨어진 부분은 바닥을 따라 나오다가 손잡이 쪽으로 휘어 올라간다
    var cx = peel + (tx - peel) * 0.45;
    var cy = Y + (ty - Y) * 0.15;
    var d = 'M ' + START + ' ' + Y +
      ' L ' + peel.toFixed(1) + ' ' + Y +
      ' Q ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1);
    strap.setAttribute('d', d);
    loops.setAttribute('d', d);

    var ang = Math.atan2(ty - cy, tx - cx) * 180 / Math.PI;
    tab.setAttribute('transform', 'translate(' + tx.toFixed(1) + ',' + ty.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');

    stat.textContent = Math.round((END - peel) / (END - START) * 100) + '%';
  }

  /* ── 프레임 ───────────────────────────────────────── */

  function frame() {
    requestAnimationFrame(frame);

    // 손을 놓으면 떨어진 부분이 도로 누우며 붙는다
    if (!dragging && (peel < END || Math.abs(tx - REST.x) > 0.3 || Math.abs(ty - REST.y) > 0.3)) {
      var before = peel;
      peel = Math.min(END, peel + 7);
      stuck += peel - before;
      tx += (REST.x - tx) * 0.2;
      ty += (REST.y - ty) * 0.2;
    }

    if (ripped > 0) {
      ripDebt += ripped * 0.8;
      var n = 0;
      while (ripDebt >= 1 && n < 6) { ripDebt -= 1; n++; ripGrain(); }
      if (ripDebt > 6) ripDebt = 6;
    }
    // 확 뜯으면 알갱이 사이가 메워져 찌이익 하고 이어진다
    if (rip) rip.set(2000 + ripped * 90, Math.min(0.14, ripped * 0.014));

    if (stuck > 0) {
      stickDebt += stuck * 0.35;
      var m = 0;
      while (stickDebt >= 1 && m < 3) { stickDebt -= 1; m++; stickGrain(); }
      if (stickDebt > 3) stickDebt = 3;
    }

    if (peel <= START && !bottomed) { bottomed = true; looseThud(); }
    if (peel > START + 30) bottomed = false;

    ripped = 0;
    stuck = 0;
    render();
  }

  /* ── 조작 ─────────────────────────────────────────── */

  function grab(id) {
    dragging = true;
    pointerId = id;
    rip = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 2200, q: 0.9, glide: 0.03, color: COLOR });
    if (hint) hint.hidden = true;
  }

  function letGo(e) {
    if (!dragging || (e && pointerId !== null && e.pointerId !== pointerId)) return;
    dragging = false;
    pointerId = null;
    if (rip) { rip.stop(); rip = null; }
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-velcro]');
    strap = svg.querySelector('[data-velcro-strap]');
    loops = svg.querySelector('[data-velcro-loops]');
    tab = svg.querySelector('[data-velcro-tab]');
    stat = root.querySelector('[data-velcro-stat]');
    hint = root.querySelector('[data-velcro-hint]');

    svg.addEventListener('pointerdown', function (e) {
      if (dragging) return;
      var p = toLocal(e);
      if (Math.hypot(p.x - tx, p.y - ty) > 34) return;   // 손잡이만 잡힌다
      e.preventDefault();
      Grab.capture(svg, e.pointerId);
      grab(e.pointerId);
    });
    // 이동과 놓기는 window에서 받는다 — 끈을 멀리 끌고 나가도 물리지 않게
    window.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== pointerId) return;
      pull(toLocal(e));
    });
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    window.addEventListener('blur', function () { letGo(); });

    // 스페이스를 누르고 있으면 조금씩 뜯긴다
    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!dragging) grab('key');
      pull({ x: tx - 14, y: ty - 9 });
    });
    svg.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (pointerId === 'key') letGo();
    });

    render();
    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
