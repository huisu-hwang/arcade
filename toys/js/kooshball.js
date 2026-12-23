/* 쿠시볼.
 * 고무 가닥이 잔뜩 박힌 공. 손이 지나가면 가닥이 밀렸다가 제자리로 튕겨 돌아온다.
 * 가닥마다 따로 스프링을 물려 두고, 한 프레임에 한 번만 그린다. */
window.KooshBall = (function () {
  var COLOR = '#ff8a3d';

  var COUNT = 72;
  var CORE = 24;        // 가닥이 시작하는 반지름
  var LEN = 50;         // 가닥 기본 길이
  var REACH = 30;       // 손이 이만큼 가까워지면 가닥이 밀린다

  /* 공놀이 색 안에서만 논다. 다른 장난감 색을 끌어오면 공이 아니라 색종이로 보인다. */
  var HUES = ['#ff8a3d', '#ff4d3d', '#ffc93c', '#ffab5e', '#e8571f'];

  var root, svg, group, hint;
  var strands = [];
  var pointer = null;
  var lastPluck = 0;

  function build() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < COUNT; i++) {
      var a = (i / COUNT) * Math.PI * 2;
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke', HUES[i % HUES.length]);
      line.setAttribute('stroke-width', '3.4');
      line.setAttribute('stroke-linecap', 'round');
      frag.appendChild(line);
      strands.push({
        base: a,
        len: LEN * Sound.rand(0.82, 1.18),
        bend: 0,          // 각도 어긋남
        vel: 0,
        el: line,
        hot: false        // 이미 밀린 가닥인지 — 소리를 한 번만 내게 한다
      });
    }
    group.appendChild(frag);
  }

  function pluck(force) {
    var now = performance.now();
    if (now - lastPluck < 24) return;   // 한꺼번에 쓸면 소리가 벽이 된다
    lastPluck = now;
    Sound.tone({
      freq: Sound.rand(720, 1500), to: Sound.rand(300, 500),
      type: 'triangle', dur: 0.05, gain: 0.05 * force, color: COLOR
    });
    Sound.noise({ filter: 'bandpass', freq: Sound.rand(2200, 3600), q: 7, dur: 0.008, gain: 0.05 * force, color: COLOR });
  }

  /* 화면 좌표를 뷰박스 좌표로 옮긴다 */
  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    var s = 200 / r.width;   // viewBox는 -100..100
    return { x: (e.clientX - r.left) * s - 100, y: (e.clientY - r.top) * s - 100 };
  }

  function frame() {
    requestAnimationFrame(frame);

    for (var i = 0; i < strands.length; i++) {
      var s = strands[i];
      var a = s.base + s.bend;
      var tipX = Math.cos(a) * (CORE + s.len);
      var tipY = Math.sin(a) * (CORE + s.len);

      if (pointer) {
        var dx = tipX - pointer.x, dy = tipY - pointer.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < REACH) {
          // 손 반대쪽으로 밀어낸다. 부호는 외적으로 정한다.
          var push = (1 - d / REACH) * 0.09;
          var cross = Math.cos(a) * pointer.y - Math.sin(a) * pointer.x;
          s.vel -= Math.sign(cross) * push;
          if (!s.hot) { s.hot = true; pluck(Math.min(1, push * 12)); }
        } else if (d > REACH * 1.6) {
          s.hot = false;
        }
      } else {
        s.hot = false;
      }

      s.vel += -s.bend * 0.26;
      s.vel *= 0.84;
      s.bend += s.vel;

      var fa = s.base + s.bend;
      s.el.setAttribute('x1', (Math.cos(fa) * CORE).toFixed(2));
      s.el.setAttribute('y1', (Math.sin(fa) * CORE).toFixed(2));
      s.el.setAttribute('x2', (Math.cos(fa) * (CORE + s.len)).toFixed(2));
      s.el.setAttribute('y2', (Math.sin(fa) * (CORE + s.len)).toFixed(2));
    }
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-koosh]');
    group = svg.querySelector('[data-koosh-strands]');
    hint = root.querySelector('[data-koosh-hint]');
    build();

    svg.addEventListener('pointermove', function (e) {
      pointer = toLocal(e);
      if (hint) hint.hidden = true;
    });
    svg.addEventListener('pointerleave', function () { pointer = null; });
    svg.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      pointer = toLocal(e);
      // 눌러서 가닥을 한꺼번에 흐트러뜨린다
      strands.forEach(function (s) { s.vel += Sound.rand(-0.22, 0.22); });
      Sound.noise({ filter: 'highpass', freq: 2600, dur: 0.12, gain: 0.16, color: COLOR });
    });

    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
