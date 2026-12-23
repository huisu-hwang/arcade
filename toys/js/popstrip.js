/* 포피트 팔찌.
 * 한 줄로 휜 띠에 칸 열둘. 팝잇과 달리 한 줄이라 끝에서 끝까지 쓸어 넘길 수 있다.
 * 칸 번호에 따라 소리가 높아져서, 빠르게 쓸면 주룩 올라가는 소리가 된다.
 * 다 넘기면 반대쪽으로 다시 넘기면 되니 끝이 없다. */
window.PopStrip = (function () {
  var COLOR = '#39d98a';
  var NS = 'http://www.w3.org/2000/svg';

  var CELLS = 12;
  var CX = 210, CY = 210, RAD = 150;   // 띠가 그리는 호
  var SPREAD = 112;                    // 호가 벌어진 각도 (도)

  var root, svg, countEl, hint;
  var cells = [];
  var flipped = 0;
  var dragging = false, dragMode = null;

  function angleOf(i) {
    var t = CELLS === 1 ? 0.5 : i / (CELLS - 1);
    return (-SPREAD / 2 + SPREAD * t) * Math.PI / 180;
  }

  /* 칸이 높을수록 높은 소리. 넣을 때는 내려가고 뺄 때는 올라간다. */
  function pop(i, into) {
    var step = 1 + i * 0.075;
    Sound.noise({
      filter: 'bandpass', freq: (into ? 760 : 1180) * step, q: 7,
      dur: into ? 0.018 : 0.015, gain: 0.26, color: COLOR
    });
    Sound.tone({
      freq: (into ? 430 : 320) * step, to: (into ? 180 : 560) * step,
      type: 'sine', dur: 0.06, gain: 0.2, color: COLOR
    });
  }

  function flip(cell, mode) {
    if (!cell) return;
    var isIn = cell.classList.contains('is-in');
    if (mode === 'in' && isIn) return;
    if (mode === 'out' && !isIn) return;
    cell.classList.toggle('is-in', !isIn);
    cell.setAttribute('aria-pressed', String(!isIn));
    flipped += isIn ? -1 : 1;
    pop(Number(cell.dataset.i), !isIn);
    countEl.textContent = flipped + ' / ' + CELLS;
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-strip]');
    countEl = root.querySelector('[data-strip-count]');
    hint = root.querySelector('[data-strip-hint]');
    var band = svg.querySelector('[data-strip-band]');
    var g = svg.querySelector('[data-strip-cells]');

    // 띠 자체
    var d = '';
    for (var k = 0; k <= 40; k++) {
      var a = angleOf((k / 40) * (CELLS - 1));
      var x = CX + Math.sin(a) * RAD, y = CY - Math.cos(a) * RAD;
      d += (k ? 'L ' : 'M ') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    }
    band.setAttribute('d', d);

    for (var i = 0; i < CELLS; i++) {
      var ang = angleOf(i);
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', 'strip__cell');
      c.setAttribute('r', 15);
      c.setAttribute('cx', (CX + Math.sin(ang) * RAD).toFixed(1));
      c.setAttribute('cy', (CY - Math.cos(ang) * RAD).toFixed(1));
      c.setAttribute('tabindex', '0');
      c.setAttribute('role', 'button');
      c.setAttribute('aria-pressed', 'false');
      c.setAttribute('aria-label', (i + 1) + '번 칸');
      c.dataset.i = i;
      g.appendChild(c);
      cells.push(c);
    }

    countEl.textContent = '0 / ' + CELLS;

    svg.addEventListener('pointerdown', function (e) {
      var cell = e.target.closest('.strip__cell');
      if (!cell) return;
      e.preventDefault();
      dragging = true;
      // 처음 건드린 칸의 반대 방향으로만 쓸어 나간다
      dragMode = cell.classList.contains('is-in') ? 'out' : 'in';
      flip(cell, dragMode);
      if (hint) hint.hidden = true;
    });
    svg.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var t = document.elementFromPoint(e.clientX, e.clientY);
      if (t && t.classList.contains('strip__cell')) flip(t, dragMode);
    });
    window.addEventListener('pointerup', function () { dragging = false; dragMode = null; });
    window.addEventListener('pointercancel', function () { dragging = false; dragMode = null; });

    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      var cell = e.target.closest('.strip__cell');
      if (!cell) return;
      e.preventDefault();
      flip(cell);
    });
  }

  return { setup: setup };
})();
