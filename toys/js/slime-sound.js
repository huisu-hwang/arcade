/* 슬라임 소리.
 *
 *   찐득 — 면이 뜯어지는 미세한 분리음을 알갱이로 흩뿌린다
 *   바람 — 매끈한 저역통과 노이즈 한 겹. 물기 없이 스치는 소리
 *
 * 조작(당기기/누르기)과는 무관하다. 어느 쪽으로 만지든 이 소리를 그대로 쓴다.
 * 바깥에서는 start / hold / end / stop 넷만 부르면 된다. */
window.SlimeSound = (function () {
  var COLOR = '#7be04a';

  /* 초당 20~60개쯤이 끈적하게 들린다. 그보다 촘촘해지면 개별 알갱이가
   * 뭉쳐서 그냥 잡음이 되고, 짧은 노드를 초당 수백 개 만드느라 무겁기까지 하다.
   * 찐득에서 이어지는 노이즈를 걷어낸 뒤로는 알갱이가 혼자 소리를 다 낸다.
   * 그만큼 덜 성기게, 하나하나 더 크게 잡았다. */
  var GRAIN_IDLE = 0.05;   // 눌리거나 늘어난 채 가만히 있어도 배어 나오는 끈적임
  var GRAIN_MOVE = 0.14;   // 움직일수록 촘촘해지는 몫
  var GRAIN_CAP = 1;       // 한 프레임에 하나까지

  var squelch = null;      // 이어지는 노이즈 — 두 모드가 성격만 달리해 함께 쓴다
  var groan = null;        // 고무가 버티는 저역 (찐득 전용)
  var grainDebt = 0;
  var lastBubble = 0;
  var mode = 'goo';

  /* 알갱이 하나 — 면이 아주 짧게 뜯어지는 소리.
   * Q를 높게 잡아야 '틱'이 아니라 '쩍'에 가까운 젖은 소리가 난다. */
  function grain(intensity, delay) {
    Sound.noise({
      filter: 'bandpass',
      freq: Sound.rand(650, 2700),
      q: Sound.rand(9, 20),
      dur: Sound.rand(0.006, 0.020),
      gain: Sound.rand(0.10, 0.26) * intensity,
      delay: delay || 0,
      color: COLOR
    });
  }

  var MODES = {
    /* 끈적임은 이어진 소리가 아니라 수많은 작은 끊김이다.
     * 매끈한 노이즈 한 겹으로는 아무리 굴려도 바람 소리에서 못 벗어난다. */
    goo: {
      /* 이어지는 노이즈는 두지 않는다. 아무리 굴려도 바람 소리로 들리고,
       * 알갱이가 그 위에 얹히면 끊김이 묻혀 버린다. 끈적임은 알갱이가 전부 낸다. */
      start: function () {
        groan = Sound.voice({ type: 'triangle', freq: 58, glide: 0.06, color: COLOR });
      },

      hold: function (speed, load, moving, now, active) {
        // 많이 당기거나 깊이 누를수록 높아지는, 고무가 버티는 저음
        if (groan) groan.set(58 + load * 62, Math.min(0.055, 0.006 + moving * 0.045));

        // 손을 뗀 뒤 되돌아가는 동안에도 끈적임은 이어진다
        if (active || speed > 0.5) {
          grainDebt += (GRAIN_IDLE * load + GRAIN_MOVE * speed) * (active ? 1 : 0.7);
          var n = 0;
          while (grainDebt >= 1 && n < GRAIN_CAP) {
            grainDebt -= 1; n++;
            grain(0.35 + 0.65 * Math.max(moving, load * 0.5), 0);
          }
          if (grainDebt > 3) grainDebt = 3;   // 밀린 알갱이가 쌓여 한꺼번에 터지지 않게
        }

        if (speed > 3 && now - lastBubble > Sound.rand(90, 240)) {
          lastBubble = now;
          Sound.noise({ filter: 'bandpass', freq: Sound.rand(280, 620), q: 12, dur: 0.035, gain: 0.13, color: COLOR });
          Sound.tone({ freq: Sound.rand(180, 300), to: Sound.rand(70, 120), type: 'sine', dur: 0.09, gain: 0.10, color: COLOR });
        }
      },

      end: function (s) {
        // 쩍 — 붙어 있던 면이 떨어지는 순간
        Sound.noise({ filter: 'bandpass', freq: 2200, freqTo: 420, q: 3, dur: 0.10, gain: 0.10 + s * 0.20, color: COLOR });
        // 철퍽 — 뒤따라 메워지는 몸통
        Sound.noise({ filter: 'lowpass', freq: 1100, freqTo: 180, dur: 0.30, gain: 0.08 + s * 0.20, delay: 0.03, color: COLOR });
        Sound.tone({ freq: 175, to: 52, type: 'sine', dur: 0.30, gain: 0.07 + s * 0.16, delay: 0.03, color: COLOR });
        // 떨어지고 나서도 실이 몇 가닥 남아 뜯어진다
        for (var i = 0; i < 4; i++) grain(0.9 * s, Sound.rand(0.01, 0.16));
      }
    },

    /* 저역통과 노이즈 한 겹. 알갱이도 저역도 없이 매끈하게 스친다. */
    wind: {
      start: function () {
        squelch = Sound.voice({ source: 'noise', filter: 'lowpass', freq: 400, q: 2, glide: 0.04, color: COLOR });
      },

      hold: function (speed, load, moving, now) {
        if (squelch) squelch.set(300 + speed * 190 + load * 330, Math.min(0.15, 0.008 + speed * 0.022));

        if (speed > 2.4 && now - lastBubble > Sound.rand(70, 190)) {
          lastBubble = now;
          Sound.noise({ filter: 'bandpass', freq: Sound.rand(500, 1100), q: 9, dur: 0.02, gain: 0.09, color: COLOR });
        }
      },

      end: function (s) {
        Sound.noise({ filter: 'lowpass', freq: 1400, freqTo: 220, dur: 0.26, gain: 0.10 + s * 0.24, color: COLOR });
        Sound.tone({ freq: 150, to: 70, type: 'sine', dur: 0.22, gain: 0.08 + s * 0.16, color: COLOR });
      }
    }
  };

  /* ── 종류별 소리 한 겹 ───────────────────────────────
   * 찐득/바람 위에 얹힌다. 종류는 속에 든 것이 내는 소리라서 어느 소리 모드와도 섞인다.
   * 이 겹은 손을 뗀 뒤 되돌아가는 동안에도 계속 울려야 해서(특히 슬랑이)
   * 이어지는 소리를 stop()이 아니라 스스로 크기를 보고 켜고 끈다. */
  var kind = 'basic';
  var layerVoice = null;
  var layerDebt = 0;
  var lastSqueak = 0;

  // 크런치 — 폼 알갱이끼리 비벼지며 나는 아주 짧고 마른 바삭
  function bead(force, delay) {
    Sound.noise({
      filter: 'bandpass', freq: Sound.rand(3200, 7000), q: Sound.rand(3, 8),
      dur: Sound.rand(0.003, 0.008), gain: Sound.rand(0.10, 0.22) * force,
      delay: delay || 0, color: COLOR
    });
  }

  // 샤베트 — 얼음 결을 긁는 서걱. 어택을 살짝 늦춰서 '틱'이 아니라 '석'이 되게 한다
  function shave(force, delay) {
    Sound.noise({
      filter: 'bandpass', freq: Sound.rand(1500, 3800), q: Sound.rand(1.4, 3),
      dur: Sound.rand(0.03, 0.07), attack: 0.012,
      gain: Sound.rand(0.05, 0.11) * force, delay: delay || 0, color: COLOR
    });
  }

  // 이어지는 소리 한 가닥을 크기에 맞춰 켜고 끈다. 경계에서 깜빡이지 않게 켜는 문턱을 더 높게 둔다.
  function layerHold(make, freq, gain) {
    if (gain > 0.004 && !layerVoice) layerVoice = make();
    if (!layerVoice) return;
    if (gain < 0.0015) { layerVoice.stop(); layerVoice = null; return; }
    layerVoice.set(freq, gain);
  }

  function dropLayer() {
    if (layerVoice) { layerVoice.stop(); layerVoice = null; }
    layerDebt = 0;
  }

  var KIND_LAYERS = {
    basic: { hold: function () {}, end: function () {} },

    crunch: {
      hold: function (speed, load, moving, now, active) {
        if (!active && speed < 0.4) return;
        // 움직일수록 알갱이가 많이 부딪힌다. 가만히 눌러 두기만 해도 조금씩 사각거린다.
        layerDebt += speed * 0.32 + (active ? load * 0.05 : 0);
        var n = 0;
        while (layerDebt >= 1 && n < 2) {
          layerDebt -= 1; n++;
          bead(0.45 + 0.55 * Math.max(moving, load * 0.6), Sound.rand(0, 0.014));
        }
        if (layerDebt > 4) layerDebt = 4;
      },
      end: function (s) {
        var n = 6 + Math.floor(s * 12);
        for (var i = 0; i < n; i++) bead(Sound.rand(0.4, 1) * (0.5 + s * 0.5), Sound.rand(0, 0.2));
      }
    },

    sherbet: {
      hold: function (speed, load, moving, now, active) {
        // 깔린 서걱임 한 겹 — 결이 고운 노이즈
        layerHold(function () {
          return Sound.voice({ source: 'noise', filter: 'bandpass', freq: 2400, q: 1.1, glide: 0.06, color: COLOR });
        }, 1700 + load * 1500 + speed * 90, Math.min(0.05, speed * 0.008) * (active ? 1 : 0.6));

        if (!active && speed < 0.4) return;
        layerDebt += speed * 0.16 + (active ? load * 0.03 : 0);
        var n = 0;
        while (layerDebt >= 1 && n < 2) {
          layerDebt -= 1; n++;
          shave(0.5 + 0.5 * moving, Sound.rand(0, 0.02));
        }
        if (layerDebt > 3) layerDebt = 3;
      },
      end: function (s) {
        Sound.noise({ filter: 'bandpass', freq: 2600, freqTo: 900, q: 1.4, dur: 0.2, attack: 0.02, gain: 0.04 + s * 0.08, color: COLOR });
        for (var i = 0; i < 4; i++) shave(0.5 + s * 0.5, Sound.rand(0.01, 0.2));
      }
    },

    /* 슬랑이 — 겉껍질이 속 슬라임을 버티며 끌려가는 낮은 울림.
     * 손을 떼도 천천히 돌아오는 내내 이 울림이 길게 남는다. 그게 이 장난감의 손맛이다. */
    slang: {
      hold: function (speed, load, moving, now, active) {
        layerHold(function () {
          return Sound.voice({ type: 'triangle', freq: 80, glide: 0.08, color: COLOR });
        }, 70 + load * 90 + speed * 4, Math.min(0.07, speed * 0.016 + (active ? load * 0.012 : 0)));

        // 껍질이 접히며 뽀득 — 빨리 움직일 때만, 띄엄띄엄
        if (speed > 1.6 && now - lastSqueak > Sound.rand(110, 260)) {
          lastSqueak = now;
          Sound.noise({ filter: 'bandpass', freq: Sound.rand(320, 720), q: 9, dur: Sound.rand(0.02, 0.04), gain: 0.07 + moving * 0.06, color: COLOR });
        }
      },
      end: function (s) {
        // 뽀옹 — 껍질 안에서 눌렸던 것이 퍼지는 둔한 소리
        Sound.tone({ freq: 230, to: 85, type: 'sine', dur: 0.42, gain: 0.08 + s * 0.14, color: COLOR });
        Sound.noise({ filter: 'lowpass', freq: 600, freqTo: 140, dur: 0.4, gain: 0.05 + s * 0.1, color: COLOR });
      }
    }
  };

  return {
    color: COLOR,

    kind: function () { return kind; },
    setKind: function (name) {
      if (!KIND_LAYERS[name] || name === kind) return false;
      dropLayer();
      kind = name;
      return true;
    },

    mode: function () { return mode; },
    has: function (name) { return !!MODES[name]; },
    setMode: function (name) {
      if (!MODES[name] || name === mode) return false;
      mode = name;
      return true;
    },

    start: function () { MODES[mode].start(); },
    hold: function (speed, load, moving, now, active) {
      MODES[mode].hold(speed, load, moving, now, active);
      KIND_LAYERS[kind].hold(speed, load, moving, now, active);
    },
    end: function (s) { MODES[mode].end(s); KIND_LAYERS[kind].end(s); },

    stop: function () {
      if (squelch) { squelch.stop(); squelch = null; }
      if (groan) { groan.stop(); groan = null; }
      grainDebt = 0;
    }
  };
})();
