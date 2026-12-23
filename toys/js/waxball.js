/* 왁스 뿌수기 볼.
 *
 * 이 페이지에서 유일하게 되돌릴 수 없는 장난감이다.
 * 때리면 금이 번지고, 다섯 번째에 쪼개지고, 떨어진 조각은 눌러서 더 잘게 부순다.
 * 충분히 잘아지면 가루가 되어 사라진다. 새로 놓는 수밖에 없다.
 *
 * 마른 것이 깨지는 소리는 한 방이 아니라 연달아 번지는 미세한 쪼개짐이다.
 * 그래서 금 하나에도 짧은 파열음을 여러 개 흩뿌린다. */
window.WaxBall = (function () {
  var COLOR = '#e0c07a';
  var NS = 'http://www.w3.org/2000/svg';

  var CX = 210, CY = 118, R = 74;        // 통짜 왁스볼 — 받침에 얹혀 있다
  var FLOOR = 196, LEFT = 52, RIGHT = 368;   // 조각이 앉는 줄과 받침 양옆
  var GRAVITY = 0.55;

  /* 종류마다 단단함과 깨지는 결이 다르다.
   *   hits    — 이만큼 때리면 쪼개진다
   *   pieces  — 쪼개질 때 나오는 큰 조각 수
   *   minSize — 이보다 잘면 더 쪼개지지 않고 가루가 된다
   *   snap    — 쪼개지는 소리의 높이 범위, thud — 때릴 때 둔한 울림의 높이
   *   hollow  — 속이 빈 껍데기. 통통 울리고, 고리 모양 파편으로 깨진다
   *   glitter — 속에 반짝이가 박혀 있어서 부술 때마다 쏟아진다 */
  var KINDS = {
    basic:   { label: '왁스볼',        hits: 5, pieces: 11, minSize: 13, snap: [2400, 5200], thud: 98,
               skin: ['#fbf2d8', '#ecd9a8', '#c9a968'] },
    hard:    { label: '단단한 왁스볼', hits: 9, pieces: 7,  minSize: 18, snap: [1500, 3600], thud: 72, heavy: true,
               skin: ['#f8dcab', '#dca45c', '#9a6526'] },
    shell:   { label: '껍질 왁스볼',   hits: 2, pieces: 16, minSize: 9,  snap: [3600, 7800], thud: 150, hollow: true,
               skin: ['#fffdf6', '#f4ead6', '#d9c6a3'] },
    glitter: { label: '반짝이 왁스볼', hits: 5, pieces: 11, minSize: 13, snap: [2600, 5600], thud: 98, glitter: true,
               skin: ['#fdeaf4', '#f2b6d4', '#c47aa3'] }
  };
  var kind = 'basic';
  function K() { return KINDS[kind]; }
  var GLINT_COLORS = ['#fff6c2', '#ffd75e', '#ffffff', '#c9f2ff', '#ffb0de'];

  var root, svg, ballG, cracksG, shardsG, glintsG, sparkG, statusEl, resetBtn, hint;
  var hits = 0, broken = false;
  var shake = 0, shakeAng = 0, shakePhase = 0;
  var shards = [];
  var sparks = [];

  /* ── 소리 ─────────────────────────────────────────── */

  // 마른 것이 쪼개지는 소리 — 짧고 높고 잔향이 없다
  function snap(force, delay) {
    Sound.noise({
      filter: 'bandpass',
      freq: Sound.rand(K().snap[0], K().snap[1]),
      q: Sound.rand(6, 14),
      dur: Sound.rand(0.006, 0.014),
      gain: Sound.rand(0.14, 0.30) * force,
      delay: delay || 0,
      color: COLOR
    });
  }

  // 속이 꽉 찬 것을 때리는 둔한 소리. 껍질은 속이 비어서 통 하고 울린다.
  function thud(force) {
    var k = K();
    if (k.hollow) {
      Sound.tone({ freq: 620, to: 540, type: 'sine', dur: 0.16, gain: 0.16 * force, color: COLOR });
      Sound.noise({ filter: 'bandpass', freq: 1250, q: 18, dur: 0.12, gain: 0.12 * force, color: COLOR });
      Sound.noise({ filter: 'highpass', freq: 2500, dur: 0.012, gain: 0.14 * force, color: COLOR });
      return;
    }
    var heavy = k.heavy ? 1.4 : 1;
    Sound.noise({ filter: 'lowpass', freq: 330, dur: 0.05 * heavy, gain: 0.18 * force * heavy, color: COLOR });
    Sound.tone({ freq: k.thud, to: k.thud * 0.63, type: 'sine', dur: 0.09 * heavy, gain: 0.22 * force * heavy, color: COLOR });
  }

  // 반짝이가 흩어지는 소리 — 아주 작고 높은 방울 몇 개
  function twinkle(n) {
    for (var i = 0; i < n; i++) {
      Sound.tone({
        freq: Sound.rand(3200, 6400), type: 'sine', dur: Sound.rand(0.04, 0.09),
        gain: Sound.rand(0.015, 0.04), delay: Sound.rand(0, 0.25), color: COLOR
      });
    }
  }

  /* 금은 한 번에 가지 않는다. 때린 자리에서 시작해 잘게 번져 나간다. */
  function crackRun(force) {
    thud(force);
    snap(force, 0);
    var n = 3 + Math.floor(Sound.rand(0, 4));
    for (var i = 0; i < n; i++) snap(force * Sound.rand(0.4, 0.9), Sound.rand(0.008, 0.075));
    Sound.tone({
      freq: Sound.rand(200, 320), to: Sound.rand(90, 140),
      type: 'triangle', dur: 0.07, gain: 0.12 * force, color: COLOR
    });
  }

  function shatterSound() {
    var k = K();
    if (k.hollow) {
      // 얇은 껍데기가 와르르 — 몸통 울림 없이 바삭한 파열만 길게
      Sound.noise({ filter: 'highpass', freq: 2200, freqTo: 5000, dur: 0.12, gain: 0.16, color: COLOR });
      for (var j = 0; j < 26; j++) snap(Sound.rand(0.4, 0.9), Sound.rand(0, 0.32));
      return;
    }
    var heavy = k.heavy ? 1.3 : 1;
    Sound.tone({ freq: 120 / heavy, to: 54 / heavy, type: 'sine', dur: 0.30 * heavy, gain: 0.30 * heavy, color: COLOR });
    Sound.noise({ filter: 'lowpass', freq: 900, freqTo: 200, dur: 0.22 * heavy, gain: 0.22 * heavy, color: COLOR });
    for (var i = 0; i < 18; i++) snap(Sound.rand(0.5, 1), Sound.rand(0, 0.28));
    if (k.glitter) twinkle(10);
  }

  // 부스러지는 소리 — 아주 짧고 마른 알갱이 여러 개
  function crumbleSound(size) {
    var n = 8 + Math.floor(size * 0.35);
    for (var i = 0; i < n; i++) {
      Sound.noise({
        filter: 'highpass',
        freq: Sound.rand(3000, 7000),
        dur: Sound.rand(0.003, 0.009),
        gain: Sound.rand(0.06, 0.16),
        delay: Sound.rand(0, 0.13),
        color: COLOR
      });
    }
    Sound.tone({ freq: Sound.rand(160, 260), to: 90, type: 'triangle', dur: 0.08, gain: 0.10, color: COLOR });
  }

  // 조각이 받침에 떨어지는 소리 — 작을수록 높다
  function landing(size, speed) {
    var f = Math.min(speed / 14, 1);
    Sound.noise({ filter: 'bandpass', freq: 800 + (60 - size) * 44, q: 4, dur: 0.016, gain: 0.04 + f * 0.13, color: COLOR });
    Sound.tone({ freq: 150 + (60 - size) * 4, to: 82, type: 'sine', dur: 0.05, gain: 0.03 + f * 0.09, color: COLOR });
  }

  /* ── 모양 ─────────────────────────────────────────── */

  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (420 / r.width), y: (e.clientY - r.top) * (260 / r.height) };
  }

  /* 때린 자리에서 갈라져 나가는 금. 공 밖으로는 나가지 못하게 반지름을 물린다. */
  function addCracks(px, py) {
    var branches = 3 + Math.floor(Sound.rand(0, 3));
    for (var b = 0; b < branches; b++) {
      var a = Sound.rand(0, Math.PI * 2);
      var x = px, y = py;
      var d = 'M ' + px.toFixed(1) + ' ' + py.toFixed(1);
      var steps = 4 + Math.floor(Sound.rand(0, 3));
      var len = Sound.rand(10, 22);
      for (var s = 0; s < steps; s++) {
        a += Sound.rand(-0.55, 0.55);
        x += Math.cos(a) * len;
        y += Math.sin(a) * len;
        var dx = x - CX, dy = y - CY, rr = Math.hypot(dx, dy);
        if (rr > R * 0.94) { x = CX + dx / rr * R * 0.94; y = CY + dy / rr * R * 0.94; }
        d += ' L ' + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      var el = document.createElementNS(NS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('class', 'wax__crack');
      cracksG.appendChild(el);
    }
  }

  /* 조각 하나를 만들어 물리에 올린다. 점들은 무게중심 기준으로 옮겨 두어야
   * 회전시켰을 때 제자리에서 도는 것처럼 보인다. */
  function addShard(pts, x, y, size, vx, vy) {
    var cx = 0, cy = 0;
    for (var i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; }
    cx /= pts.length; cy /= pts.length;

    var el = document.createElementNS(NS, 'polygon');
    el.setAttribute('points', pts.map(function (p) {
      return (p[0] - cx).toFixed(1) + ',' + (p[1] - cy).toFixed(1);
    }).join(' '));
    el.setAttribute('class', 'wax__shard');
    shardsG.appendChild(el);

    var f = {
      el: el, size: size,
      x: x + cx, y: y + cy,
      vx: vx == null ? Sound.rand(-3.2, 3.2) : vx,
      vy: vy == null ? Sound.rand(-5.5, -1) : vy,
      rot: Sound.rand(0, 360), vrot: Sound.rand(-7, 7),
      // 큰 조각일수록 높이 앉아야 한다. 받침 바닥을 뚫고 내려간 것처럼 보이면 안 된다.
      rest: FLOOR - size * 0.68 - Sound.rand(0, 5),
      asleep: false
    };
    el.__shard = f;
    shards.push(f);
    return f;
  }

  // 잘게 쪼갤 때 쓰는 제멋대로 생긴 파편
  function makeShard(radius) {
    var n = 5 + Math.floor(Sound.rand(0, 4));
    var pts = [];
    var a = Sound.rand(0, Math.PI * 2);
    for (var i = 0; i < n; i++) {
      a += (Math.PI * 2) / n * Sound.rand(0.7, 1.3);
      var rr = radius * Sound.rand(0.55, 1);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return pts;
  }

  /* ── 상태 ─────────────────────────────────────────── */

  function hitBall(p) {
    var k = K();
    hits++;
    addCracks(p.x, p.y);
    shakeAng = Math.atan2(p.y - CY, p.x - CX) + Math.PI;   // 때린 반대쪽으로 밀린다
    shake = k.heavy ? 3 : (k.hollow ? 7 : 5);              // 단단할수록 덜 흔들린다
    crackRun(0.5 + (hits / k.hits) * 0.5);
    if (k.glitter) spray(p.x, p.y, 4);
    if (hits >= k.hits) shatterBall();
    updateStatus();
  }

  function shatterBall() {
    var k = K();
    broken = true;
    ballG.style.display = 'none';

    var N = k.pieces;
    var base = Sound.rand(0, Math.PI * 2);
    for (var i = 0; i < N; i++) {
      var a0 = base + (i / N) * Math.PI * 2;
      var a1 = base + ((i + 1) / N) * Math.PI * 2;
      var pts = [], s, a;
      if (k.hollow) {
        // 속이 빈 껍데기라 조각은 얇은 고리 토막이다 — 바깥 호를 따라갔다가 안쪽 호로 돌아온다
        for (s = 0; s <= 4; s++) {
          a = a0 + (a1 - a0) * (s / 4);
          pts.push([Math.cos(a) * R * Sound.rand(0.95, 1), Math.sin(a) * R * Sound.rand(0.95, 1)]);
        }
        for (s = 4; s >= 0; s--) {
          a = a0 + (a1 - a0) * (s / 4);
          pts.push([Math.cos(a) * R * Sound.rand(0.8, 0.86), Math.sin(a) * R * Sound.rand(0.8, 0.86)]);
        }
      } else {
        pts.push([Sound.rand(-8, 8), Sound.rand(-8, 8)]);
        for (s = 0; s <= 4; s++) {
          a = a0 + (a1 - a0) * (s / 4);
          var rr = R * Sound.rand(0.86, 1);
          pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
        }
      }
      var mid = (a0 + a1) / 2;
      var push = k.hollow ? 1.3 : 1;
      addShard(pts, CX, CY, k.hollow ? R * 0.3 : R * 0.46 * Math.sqrt(11 / N),
        Math.cos(mid) * Sound.rand(1.4, 3.6) * push,
        Math.sin(mid) * Sound.rand(1.4, 3.6) * push - 2);
    }
    if (k.glitter) spray(CX, CY, 40);
    shatterSound();
  }

  /* 반짝이 — 작은 점들이 튀어 올랐다가 받침에 떨어지며 사라진다 */
  function spray(x, y, n) {
    for (var i = 0; i < n; i++) {
      var el = document.createElementNS(NS, 'circle');
      el.setAttribute('r', Sound.rand(0.9, 2.2).toFixed(1));
      el.setAttribute('fill', GLINT_COLORS[Math.floor(Sound.rand(0, GLINT_COLORS.length))]);
      el.setAttribute('class', 'wax__spark');
      sparkG.appendChild(el);
      sparks.push({
        el: el, x: x + Sound.rand(-6, 6), y: y + Sound.rand(-6, 6),
        vx: Sound.rand(-3.5, 3.5), vy: Sound.rand(-6, -1.5),
        life: Sound.rand(70, 130)
      });
    }
  }

  function smash(f) {
    var k = K();
    var idx = shards.indexOf(f);
    if (idx >= 0) shards.splice(idx, 1);
    f.el.remove();
    crumbleSound(f.size);
    if (k.glitter) { spray(f.x, f.y, 6 + Math.floor(f.size * 0.4)); twinkle(3); }

    if (f.size > k.minSize) {
      for (var i = 0; i < 3; i++) {
        addShard(makeShard(f.size * 0.62), f.x + Sound.rand(-6, 6), f.y + Sound.rand(-6, 6),
          f.size * 0.58, Sound.rand(-3, 3), Sound.rand(-4.5, -1));
      }
    }
    updateStatus();
  }

  function updateStatus() {
    if (!broken) {
      statusEl.textContent = hits === 0 ? '말짱한 ' + K().label : '금 ' + cracksG.childElementCount + '줄';
    } else if (shards.length) {
      statusEl.textContent = '조각 ' + shards.length + '개';
    } else {
      statusEl.textContent = '가루만 남음';
    }
    resetBtn.disabled = (hits === 0 && !broken);
  }

  function reset() {
    shards.forEach(function (f) { f.el.remove(); });
    shards = [];
    sparks.forEach(function (p) { p.el.remove(); });
    sparks = [];
    while (cracksG.firstChild) cracksG.removeChild(cracksG.firstChild);
    ballG.style.display = '';
    ballG.removeAttribute('transform');
    hits = 0; broken = false; shake = 0;
    updateStatus();
    Sound.noise({ filter: 'lowpass', freq: 500, dur: 0.09, gain: 0.14, color: COLOR });
    Sound.tone({ freq: 150, to: 90, type: 'sine', dur: 0.12, gain: 0.16, color: COLOR });
  }

  /* 종류를 바꾸면 새 공을 놓는다. 깨진 조각을 다른 재질로 바꿔 칠할 수는 없다. */
  function setKind(next, buttons) {
    if (!KINDS[next] || next === kind) return;
    svg.classList.remove('wax--' + kind);
    kind = next;
    svg.classList.add('wax--' + kind);
    var stops = svg.querySelectorAll('#waxSkin stop');
    K().skin.forEach(function (c, i) { if (stops[i]) stops[i].setAttribute('stop-color', c); });
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.waxKind === kind));
    });
    reset();
  }

  // 반짝이 왁스볼 표면에 박힌 점들. 공 안쪽에만 흩어 둔다.
  function makeGlints() {
    for (var i = 0; i < 46; i++) {
      var a = Sound.rand(0, Math.PI * 2);
      var rr = R * Math.sqrt(Math.random()) * 0.92;
      var el = document.createElementNS(NS, 'circle');
      el.setAttribute('cx', (CX + Math.cos(a) * rr).toFixed(1));
      el.setAttribute('cy', (CY + Math.sin(a) * rr).toFixed(1));
      el.setAttribute('r', Sound.rand(0.9, 2.1).toFixed(1));
      el.setAttribute('fill', GLINT_COLORS[i % GLINT_COLORS.length]);
      glintsG.appendChild(el);
    }
  }

  /* ── 프레임 ───────────────────────────────────────── */

  function frame() {
    requestAnimationFrame(frame);

    // 때린 직후의 진동. 몇 프레임 만에 잦아든다.
    if (shake > 0.06) {
      shake *= 0.76;
      shakePhase++;
      var s = shake * (shakePhase % 2 ? 1 : -1);
      ballG.setAttribute('transform',
        'translate(' + (Math.cos(shakeAng) * s).toFixed(2) + ',' + (Math.sin(shakeAng) * s).toFixed(2) + ')');
    } else if (shake) {
      shake = 0;
      ballG.removeAttribute('transform');
    }

    for (var i = 0; i < shards.length; i++) {
      var f = shards[i];
      if (f.asleep) continue;

      f.vy += GRAVITY;
      f.vx *= 0.995;
      f.x += f.vx; f.y += f.vy; f.rot += f.vrot;

      if (f.y > f.rest) {
        var speed = Math.abs(f.vy);
        f.y = f.rest;
        if (speed > 1.2) landing(f.size, speed);
        f.vy = -f.vy * 0.34;
        f.vx *= 0.72;
        f.vrot *= 0.45;
      }
      var pad = f.size * 0.4;
      if (f.x < LEFT + pad) { f.x = LEFT + pad; f.vx = -f.vx * 0.5; }
      if (f.x > RIGHT - pad) { f.x = RIGHT - pad; f.vx = -f.vx * 0.5; }

      if (f.y >= f.rest - 0.5 && Math.abs(f.vy) < 1.1 && Math.abs(f.vx) < 0.2 && Math.abs(f.vrot) < 0.7) {
        f.y = f.rest; f.vy = 0; f.vx = 0; f.vrot = 0; f.asleep = true;
      }

      f.el.setAttribute('transform',
        'translate(' + f.x.toFixed(1) + ',' + f.y.toFixed(1) + ') rotate(' + f.rot.toFixed(1) + ')');
    }

    for (var j = sparks.length - 1; j >= 0; j--) {
      var p = sparks[j];
      p.vy += GRAVITY * 0.6;
      p.x += p.vx; p.y += p.vy;
      if (p.y > FLOOR - 2) { p.y = FLOOR - 2; p.vy = -p.vy * 0.3; p.vx *= 0.6; }
      if (p.x < LEFT || p.x > RIGHT) p.vx = -p.vx;
      p.life--;
      if (p.life <= 0) { p.el.remove(); sparks.splice(j, 1); continue; }
      p.el.setAttribute('cx', p.x.toFixed(1));
      p.el.setAttribute('cy', p.y.toFixed(1));
      // 떨어지는 동안 반짝이다가 사라진다
      p.el.setAttribute('opacity', (Math.min(1, p.life / 30) * (0.55 + 0.45 * Math.abs(Math.sin(p.life * 0.5)))).toFixed(2));
    }
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-wax]');
    ballG = svg.querySelector('[data-wax-ball]');
    cracksG = svg.querySelector('[data-wax-cracks]');
    shardsG = svg.querySelector('[data-wax-shards]');
    glintsG = svg.querySelector('[data-wax-glints]');
    sparkG = svg.querySelector('[data-wax-sparkles]');
    svg.classList.add('wax--' + kind);
    makeGlints();
    statusEl = root.querySelector('[data-wax-status]');
    resetBtn = root.querySelector('[data-wax-reset]');
    hint = root.querySelector('[data-wax-hint]');

    svg.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (hint) hint.hidden = true;
      if (e.target.__shard) { smash(e.target.__shard); return; }
      var p = toLocal(e);
      if (!broken && Math.hypot(p.x - CX, p.y - CY) <= R) hitBall(p);
    });

    // 키보드로도 때릴 수 있게 — 아무 데나 한 대
    svg.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (hint) hint.hidden = true;
      if (!broken) {
        var a = Sound.rand(0, Math.PI * 2), rr = Sound.rand(0, R * 0.7);
        hitBall({ x: CX + Math.cos(a) * rr, y: CY + Math.sin(a) * rr });
      } else if (shards.length) {
        smash(shards[Math.floor(Sound.rand(0, shards.length))]);
      }
    });

    resetBtn.addEventListener('click', reset);

    var kindBtns = Array.prototype.slice.call(root.querySelectorAll('[data-wax-kind]'));
    kindBtns.forEach(function (b) {
      b.addEventListener('click', function () { setKind(b.dataset.waxKind, kindBtns); });
    });

    updateStatus();
    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
