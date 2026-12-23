/* 팝잇.
 * 뽁뽁이와 달리 끝이 없다. 눌러 넣고, 뒤집어서 다시 눌러 넣는다.
 * 넣는 소리와 빼는 소리의 방향이 반대다. */
window.PopIt = (function () {
  var COLOR = '#b24be8';
  var COLS = 8, ROWS = 5;

  var root, pad, flipBtn;
  var dragging = false;
  var dragMode = null;   // 한 번 쓸어내리는 동안은 한 방향으로만 뒤집는다

  function pushIn() {
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(620, 860), q: 6, dur: 0.020, gain: 0.30, color: COLOR });
    Sound.tone({ freq: Sound.rand(360, 440), to: Sound.rand(140, 180), type: 'sine', dur: 0.075, gain: 0.22, color: COLOR });
  }

  function pushOut() {
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(1000, 1350), q: 6, dur: 0.016, gain: 0.26, color: COLOR });
    Sound.tone({ freq: Sound.rand(260, 320), to: Sound.rand(480, 600), type: 'sine', dur: 0.065, gain: 0.19, color: COLOR });
  }

  function flip(el, mode) {
    if (!el) return;
    var isIn = el.classList.contains('is-in');
    if (mode === 'in' && isIn) return;
    if (mode === 'out' && !isIn) return;
    el.classList.toggle('is-in', !isIn);
    el.setAttribute('aria-pressed', String(!isIn));
    if (isIn) pushOut(); else pushIn();
  }

  function flipAll() {
    var bumps = pad.querySelectorAll('.popit__bump');
    var anyOut = false;
    bumps.forEach(function (b) { if (!b.classList.contains('is-in')) anyOut = true; });
    bumps.forEach(function (b, i) {
      var target = anyOut;
      if (b.classList.contains('is-in') === target) return;
      // 한꺼번에 뒤집되 위에서 아래로 번지듯 소리가 난다
      setTimeout(function () { flip(b, target ? 'in' : 'out'); }, i * 14);
    });
  }

  function build() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < COLS * ROWS; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'popit__bump';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', '돌기 ' + (i + 1));
      frag.appendChild(b);
    }
    pad.appendChild(frag);
    pad.style.setProperty('--cols', COLS);
  }

  function setup(el) {
    root = el;
    pad = root.querySelector('[data-popit-pad]');
    flipBtn = root.querySelector('[data-popit-flip]');
    build();

    pad.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.popit__bump');
      if (!b) return;
      e.preventDefault();
      dragging = true;
      // 처음 건드린 돌기의 반대 방향으로 쓸어 나간다
      dragMode = b.classList.contains('is-in') ? 'out' : 'in';
      flip(b, dragMode);
    });
    pad.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var t = document.elementFromPoint(e.clientX, e.clientY);
      if (t && t.classList.contains('popit__bump')) flip(t, dragMode);
    });
    window.addEventListener('pointerup', function () { dragging = false; dragMode = null; });
    window.addEventListener('pointercancel', function () { dragging = false; dragMode = null; });

    pad.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      var b = e.target.closest('.popit__bump');
      if (!b) return;
      e.preventDefault();
      flip(b);
    });

    flipBtn.addEventListener('click', flipAll);
  }

  return { setup: setup };
})();
