/* 슬라임의 모양과 조작.
 * 소리는 slime-sound.js가 따로 맡는다. 여기서는 만지는 방식 두 가지만 다룬다.
 *
 *   당기기 — 끌어올리면 가닥이 늘어나고 허리가 가늘어진다
 *   누르기 — 눌러 파고들면 자국이 패고 둘레가 부풀어 오른다
 *
 * 두 방식 모두 step()에서 {speed, load}를 내놓고, 소리는 그 두 숫자만 보고 난다.
 * 그래서 조작과 소리를 자유롭게 섞을 수 있다. */
window.Slime = (function () {
  var VB_W = 420, VB_H = 300;
  var BASE_X = VB_W / 2, BASE_Y = 236;   // 바닥에 붙어 있는 지점
  var REST_Y = 196;                      // 당기기에서 아무것도 안 할 때 꼭대기

  var root, svg, path, tex, wrap, hint;
  var touch = 'pull';
  var active = false, pointerId = null;

  /* 종류마다 손을 따라오는 빠르기와 되돌아가는 방식이 다르다.
   *   follow  — 당기는 동안 손을 따라오는 비율
   *   spring/damp/sag — 놓은 뒤 스프링으로 돌아갈 때의 세기·감쇠·처짐
   *   ease    — 0이 아니면 스프링 대신 이 비율로 미끄러지듯 천천히 돌아간다 (튀지 않는다)
   *   fillIn/fillOut — 누르기에서 파고드는 빠르기와 메워지는 빠르기 */
  var KINDS = {
    basic:   { follow: 0.17, spring: 0.045, damp: 0.86, sag: 0.55, ease: 0,     fillIn: 0.10, fillOut: 0.035 },
    // 알갱이가 섞여 조금 뻑뻑하다
    crunch:  { follow: 0.14, spring: 0.05,  damp: 0.83, sag: 0.55, ease: 0,     fillIn: 0.08, fillOut: 0.045 },
    // 묽고 부드럽다. 손을 잘 따라오고 조금 더 처진다
    sherbet: { follow: 0.21, spring: 0.038, damp: 0.88, sag: 0.62, ease: 0,     fillIn: 0.13, fillOut: 0.03 },
    // 겉껍질이 속 슬라임을 감싸고 있어서 버티며 끌려오고, 아주 천천히 제자리로 돌아온다
    slang:   { follow: 0.10, spring: 0,     damp: 0,    sag: 0,    ease: 0.022, fillIn: 0.07, fillOut: 0.009 }
  };
  var kind = 'basic';
  function K() { return KINDS[kind]; }

  var fmt = function (x, y) { return x.toFixed(1) + ' ' + y.toFixed(1) + ' '; };

  var TOUCHES = {
    /* ── 당기기 ───────────────────────────────────────── */
    pull: {
      hint: '끌어올려 보세요',

      hx: BASE_X, hy: REST_Y,      // 지금 꼭대기 위치
      tx: BASE_X, ty: REST_Y,      // 따라가려는 위치
      vx: 0, vy: 0,

      reset: function () {
        this.hx = this.tx = BASE_X; this.hy = this.ty = REST_Y;
        this.vx = this.vy = 0;
      },

      begin: function (p) { this.tx = p.x; this.ty = p.y; },

      move: function (p) {
        this.tx = p.x;
        this.ty = Math.min(p.y, BASE_Y - 12);   // 바닥 밑으로는 안 내려간다
      },

      step: function (on) {
        var px = this.hx, py = this.hy;
        var k = K();
        if (on) {
          this.hx += (this.tx - this.hx) * k.follow;   // 손을 그대로 따라오지 않고 끌린다
          this.hy += (this.ty - this.hy) * k.follow;
        } else if (k.ease) {
          // 슬랑이: 튀지 않고 천천히 미끄러져 돌아온다. 그동안 손맛(소리)이 계속 남는다.
          this.hx += (BASE_X - this.hx) * k.ease;
          this.hy += (REST_Y - this.hy) * k.ease;
          if (Math.abs(this.hx - BASE_X) < 0.3 && Math.abs(this.hy - REST_Y) < 0.3) this.reset();
        } else {
          // 놓으면 중력에 처졌다가 제자리로. 튀지 않게 세게 감쇠한다.
          this.vx += (BASE_X - this.hx) * k.spring;
          this.vy += (REST_Y - this.hy) * k.spring + k.sag;
          this.vx *= k.damp; this.vy *= k.damp;
          this.hx += this.vx; this.hy += this.vy;
          if (Math.abs(this.hx - BASE_X) < 0.3 && Math.abs(this.hy - REST_Y) < 0.3 &&
              Math.hypot(this.vx, this.vy) < 0.3) {
            this.reset();
          }
        }
        return {
          speed: Math.hypot(this.hx - px, this.hy - py),
          load: Math.min(this.stretch() / 150, 1)
        };
      },

      release: function () { this.vx = this.vy = 0; return Math.min(this.stretch() / 140, 1); },

      stretch: function () { return Math.hypot(this.hx - BASE_X, this.hy - REST_Y); },

      /* 늘어난 만큼 허리가 가늘어지는 기둥 하나.
       * 폭은 항상 가닥이 뻗은 방향의 수직으로 준다. 가로로만 주면 가닥이 기울었을 때
       * 한쪽 면만 휘어서 지느러미처럼 보인다. */
      path: function () {
        var s = this.stretch();
        // 가만히 있을 때는 넓고 납작한 덩어리다. 당길수록 꼭대기와 허리가 함께 가늘어진다.
        var neck = Math.max(8, 78 - s * 0.42);
        var waist = Math.max(5, 84 - s * 0.55);

        var ang = Math.atan2(this.hy - BASE_Y, this.hx - BASE_X);
        var nx = Math.cos(ang - Math.PI / 2);          // 가닥에 수직인 방향
        var ny = Math.sin(ang - Math.PI / 2);
        var dx = Math.cos(ang), dy = Math.sin(ang);    // 가닥이 뻗은 방향
        var midX = (BASE_X + this.hx) / 2;
        var midY = (BASE_Y + this.hy) / 2;

        return 'M ' + fmt(BASE_X - 92, BASE_Y) +
          'C ' + fmt(BASE_X - 78, BASE_Y - 22) +
                 fmt(midX + nx * waist, midY + ny * waist) +
                 fmt(this.hx + nx * neck, this.hy + ny * neck) +
          'Q ' + fmt(this.hx + dx * neck * 0.9, this.hy + dy * neck * 0.9) +
                 fmt(this.hx - nx * neck, this.hy - ny * neck) +
          'C ' + fmt(midX - nx * waist, midY - ny * waist) +
                 fmt(BASE_X + 78, BASE_Y - 22) +
                 fmt(BASE_X + 92, BASE_Y) +
          'Z';
      }
    },

    /* ── 누르기 ───────────────────────────────────────── */
    press: {
      hint: '눌러 보세요',

      SPAN: 96,        // 누를 수 있는 좌우 범위
      SAMPLES: 64,     // 윗면을 몇 점으로 그릴지 — 자국 테두리가 각지지 않을 만큼

      px: BASE_X,      // 누르고 있는 자리
      aim: 0,          // 손가락 높이가 정하는 목표 깊이
      depth: 0,        // 지금 파인 깊이 0~1

      reset: function () { this.px = BASE_X; this.aim = 0; this.depth = 0; },

      begin: function (p) { this.move(p); },

      move: function (p) {
        this.px = Math.max(BASE_X - this.SPAN, Math.min(BASE_X + this.SPAN, p.x));
        // 아래로 내리누를수록 깊게 들어간다
        this.aim = Math.max(0.25, Math.min(1, (p.y - (REST_Y - 46)) / 86));
      },

      step: function (on) {
        var was = this.depth, wasX = this.px;
        // 들어갈 때보다 메워질 때가 느리다. 점성이 있는 것은 되돌아오는 데 시간이 걸린다.
        if (on) this.depth += (this.aim - this.depth) * K().fillIn;
        else this.depth -= this.depth * K().fillOut;
        if (this.depth < 0.0005) this.depth = 0;

        return {
          // 파고드는 속도와 옆으로 문지르는 속도를 함께 센다 — 치대도 소리가 나야 한다
          speed: Math.abs(this.depth - was) * 70 + (on ? Math.abs(this.px - wasX) * 0.5 : 0),
          load: this.depth
        };
      },

      release: function () { return this.depth; },

      /* 돔 하나에 누른 자리만 옴폭 꺼뜨린다.
       * 자국은 손가락만 해야 한다. 넓게 퍼뜨리면 눌린 게 아니라 녹아내린 것처럼 보인다.
       * 밀려난 부피는 자국 양옆에 테두리로 솟는다 — 그래야 파낸 구멍이 아니라 누른 자국이다.
       * 바닥까지 뚫지 않게 깊이는 돔 높이에 매어 둔다. */
      path: function () {
        var d = this.depth;
        var halfW = 100 + d * 16;
        var domeH = 46 - d * 8;
        var sigma = 17 + d * 7;
        var dip = d * domeH * 0.86;
        var rim = dip * 0.30;
        var rimSigma = sigma * 0.85;
        var rimAt = sigma * 2;

        var out = '';
        for (var i = 0; i <= this.SAMPLES; i++) {
          var x = BASE_X - halfW + (2 * halfW) * (i / this.SAMPLES);
          var u = (x - BASE_X) / halfW;
          var off = x - this.px;
          var y = BASE_Y - domeH * Math.sqrt(Math.max(0, 1 - u * u));
          y += dip * Math.exp(-(off * off) / (2 * sigma * sigma));
          var lip = Math.abs(off) - rimAt;
          y -= rim * Math.exp(-(lip * lip) / (2 * rimSigma * rimSigma));
          out += (i === 0 ? 'M ' : 'L ') + fmt(x, Math.min(y, BASE_Y));
        }
        return out + 'Z';
      }
    }
  };

  function shape() { return TOUCHES[touch]; }

  function toLocal(e) {
    var r = svg.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (VB_W / r.width),
      y: (e.clientY - r.top) * (VB_H / r.height)
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var s = shape();
    var m = s.step(active);
    SlimeSound.hold(m.speed, m.load, Math.min(m.speed / 6, 1), now, active);
    draw();
  }

  // 몸통과 속 무늬(알갱이·얼음결)는 같은 모양을 쓴다
  function draw() {
    var d = shape().path();
    path.setAttribute('d', d);
    tex.setAttribute('d', d);
  }

  function down(e) {
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    Grab.capture(svg, pointerId);
    active = true;
    shape().begin(toLocal(e));
    if (hint) hint.hidden = true;
    SlimeSound.start();
  }

  function up(e) {
    if (!active || (e && pointerId !== null && e.pointerId !== pointerId)) return;
    active = false;
    pointerId = null;
    SlimeSound.stop();
    SlimeSound.end(shape().release());
  }

  /* 조작을 바꾸면 이전 모양은 버린다. 두 방식은 상태가 서로 아무 관계가 없다. */
  function setTouch(next, buttons) {
    if (!TOUCHES[next] || next === touch) return;
    if (active) up();
    shape().reset();
    touch = next;
    shape().reset();
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.slimeTouch === touch));
    });
    if (hint) { hint.textContent = shape().hint; hint.hidden = false; }
    draw();
  }

  /* 종류를 바꾸면 모양은 그대로 두고 물성과 소리만 바꾼다. */
  function setKind(next, buttons) {
    if (!KINDS[next] || next === kind) return;
    if (active) up();
    wrap.classList.remove('slime--' + kind);
    kind = next;
    wrap.classList.add('slime--' + kind);
    SlimeSound.setKind(kind);
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.slimeKind === kind));
    });
    SlimeSound.end(0.55);   // 고른 종류의 손맛을 바로 들려준다
  }

  function setSound(next, buttons) {
    if (!SlimeSound.has(next)) return;
    var wasPlaying = active;
    if (wasPlaying) SlimeSound.stop();
    if (!SlimeSound.setMode(next)) return;
    if (wasPlaying) SlimeSound.start();
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.slimeSound === SlimeSound.mode()));
    });
    if (!wasPlaying) SlimeSound.end(0.55);   // 고른 소리를 바로 들려준다
  }

  function setup(el) {
    root = el;
    svg = root.querySelector('[data-slime]');
    path = svg.querySelector('[data-slime-body]');
    tex = svg.querySelector('[data-slime-tex]');
    wrap = root.querySelector('.slime');
    wrap.classList.add('slime--' + kind);
    hint = root.querySelector('[data-slime-hint]');

    svg.addEventListener('pointerdown', function (e) { e.preventDefault(); down(e); });
    /* 조작 도중의 이동과 놓기는 window에서 받는다. 포인터 캡처는 편의일 뿐이고,
     * 캡처가 실패했거나 창 밖에서 손을 떼면 요소에는 pointerup이 오지 않는다.
     * 그때 소리가 물린 채로 남으면 슬라임이 영영 울게 된다. */
    window.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== pointerId) return;
      shape().move(toLocal(e));
    });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', function () { up(); });

    var touchBtns = Array.prototype.slice.call(root.querySelectorAll('[data-slime-touch]'));
    touchBtns.forEach(function (b) {
      b.addEventListener('click', function () { setTouch(b.dataset.slimeTouch, touchBtns); });
    });

    var soundBtns = Array.prototype.slice.call(root.querySelectorAll('[data-slime-sound]'));
    soundBtns.forEach(function (b) {
      b.addEventListener('click', function () { setSound(b.dataset.slimeSound, soundBtns); });
    });

    var kindBtns = Array.prototype.slice.call(root.querySelectorAll('[data-slime-kind]'));
    kindBtns.forEach(function (b) {
      b.addEventListener('click', function () { setKind(b.dataset.slimeKind, kindBtns); });
    });

    draw();
    requestAnimationFrame(frame);
  }

  return { setup: setup };
})();
