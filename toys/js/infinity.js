/* 인피니티 큐브.
 * 작은 큐브 여덟 개가 경첩으로 이어져 있어 계속 접어 넘길 수 있다. 끝이 없다.
 *
 * 접힘을 3차원으로 흉내내지 않고, 경첩을 축으로 한쪽을 뒤집는 것으로 그린다.
 * 뒤집히는 쪽이 납작해지는 순간(폭이 0을 지날 때) 두 면이 맞부딪히므로 그때 딸깍 소리를 낸다.
 * 접고 나면 드러난 면의 색을 바꿔서, 같은 모양인데 새 면이 나온 것처럼 보이게 한다. */
window.InfinityCube = (function () {
  var COLOR = '#7c6cf5';
  var FACES = ['#7c6cf5', '#5b49d6', '#9b8cff', '#4a3ab8'];
  var HINGE = 110;           // 경첩이 있는 세로줄
  var FOLD_MS = 240;

  var root, svg, groups, countEl, hint;
  var folds = 0, face = 0;
  var moving = 1;            // 이번에 접히는 쪽 (0 왼쪽, 1 오른쪽)
  var t = 0, folding = false, clacked = false;

  // 두 면이 맞부딪히는 소리 — 플라스틱이라 짧고 메마르다
  function clack() {
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(1600, 2200), q: 5, dur: 0.012, gain: 0.26, color: COLOR });
    Sound.tone({ freq: Sound.rand(300, 360), to: 170, type: 'triangle', dur: 0.05, gain: 0.16, color: COLOR });
  }

  // 접기 시작할 때 경첩이 도는 소리
  function hingeTick() {
    Sound.noise({ filter: 'highpass', freq: 3200, dur: 0.008, gain: 0.10, color: COLOR });
  }

  function paint(group, color) {
    group.querySelectorAll('rect').forEach(function (r) { r.setAttribute('fill', color); });
  }

  function startFold() {
    if (folding) return;
    folding = true;
    t = 0;
    clacked = false;
    hingeTick();
    if (hint) hint.hidden = true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!folding) return;

    if (!t) t = now;
    var k = Math.min(1, (now - t) / FOLD_MS);
    // 폭이 1에서 -1로 줄었다 반대로 뒤집힌다. 0을 지나는 순간이 맞부딪히는 순간이다.
    var sx = 1 - 2 * k;
    groups[moving].setAttribute('transform',
      'translate(' + HINGE + ',0) scale(' + sx.toFixed(4) + ',1) translate(' + (-HINGE) + ',0)');

    if (!clacked && sx <= 0) {
      clacked = true;
      clack();
      face = (face + 1) % FACES.length;
      paint(groups[moving], FACES[face]);
    }

    if (k >= 1) {
      folding = false;
      groups[moving].removeAttribute('transform');
      moving = 1 - moving;            // 다음에는 반대쪽이 접힌다
      folds++;
      countEl.textContent = folds + '번';
    }
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-cube]');
    groups = [svg.querySelector('[data-cube-left]'), svg.querySelector('[data-cube-right]')];
    countEl = root.querySelector('[data-cube-count]');
    hint = root.querySelector('[data-cube-hint]');

    svg.addEventListener('pointerdown', function (e) { e.preventDefault(); startFold(); });
    // 누른 채로 쓸면 계속 접힌다
    svg.addEventListener('pointermove', function (e) {
      if (e.buttons) startFold();
    });
    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      startFold();
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
