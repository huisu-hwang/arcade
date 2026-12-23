/* 뽁뽁이.
 * 클릭해도 되고, 누른 채로 쓸어도 지나가는 방울이 터진다.
 * 터진 방울은 사라지지 않고 눌린 자국으로 남는다. */
window.BubbleWrap = (function () {
  var COLOR = '#2fd4c8';
  var TOTAL = 96;

  var root, sheet, counterEl, resetBtn;
  var popped = 0;
  var dragging = false;

  function popSound() {
    var f = Sound.rand(950, 1750);
    Sound.noise({ filter: 'bandpass', freq: f, q: 9, dur: 0.018, gain: 0.34, color: COLOR });
    Sound.tone({
      freq: Sound.rand(560, 920),
      to: Sound.rand(170, 290),
      type: 'sine',
      dur: 0.07,
      gain: 0.20,
      color: COLOR
    });
  }

  function clearSound() {
    [0, 1, 2, 3].forEach(function (i) {
      Sound.tone({ freq: 440 * Math.pow(2, i / 4), type: 'triangle', dur: 0.22, gain: 0.16, delay: i * 0.07, color: COLOR });
    });
  }

  function updateCount() {
    counterEl.textContent = popped + ' / ' + TOTAL;
    root.classList.toggle('is-clear', popped === TOTAL);
    resetBtn.disabled = popped === 0;
  }

  function pop(el) {
    if (!el || el.classList.contains('is-popped')) return;
    el.classList.add('is-popped');
    el.setAttribute('aria-pressed', 'true');
    el.style.setProperty('--tilt', Sound.rand(-9, 9).toFixed(1) + 'deg');
    popped++;
    popSound();
    updateCount();
    if (popped === TOTAL) clearSound();
  }

  function reset() {
    sheet.querySelectorAll('.wrap__bubble').forEach(function (b) {
      b.classList.remove('is-popped');
      b.setAttribute('aria-pressed', 'false');
    });
    popped = 0;
    updateCount();
    Sound.noise({ filter: 'lowpass', freq: 1800, freqTo: 400, dur: 0.35, gain: 0.14, color: COLOR });
  }

  function build() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < TOTAL; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'wrap__bubble';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', '방울 ' + (i + 1));
      frag.appendChild(b);
    }
    sheet.appendChild(frag);
  }

  function setup(el) {
    root = el;
    sheet = root.querySelector('[data-wrap-sheet]');
    counterEl = root.querySelector('[data-wrap-count]');
    resetBtn = root.querySelector('[data-wrap-reset]');

    build();
    updateCount();

    sheet.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.wrap__bubble');
      if (!b) return;
      e.preventDefault();
      dragging = true;
      pop(b);
    });
    // 누른 채 쓸어 넘기기. pointer capture를 풀어야 지나가는 요소에 이벤트가 간다.
    sheet.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var b = document.elementFromPoint(e.clientX, e.clientY);
      if (b && b.classList.contains('wrap__bubble')) pop(b);
    });
    window.addEventListener('pointerup', function () { dragging = false; });
    window.addEventListener('pointercancel', function () { dragging = false; });

    sheet.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      var b = e.target.closest('.wrap__bubble');
      if (!b) return;
      e.preventDefault();
      pop(b);
    });

    resetBtn.addEventListener('click', reset);
  }

  return { setup: setup };
})();
