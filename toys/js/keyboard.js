/* 기계식 키보드.
 * 화면 키를 누르는 것과 실제 키보드를 치는 것이 같은 경로를 탄다.
 * 스위치 3종은 소리 재료의 배합만 다르다. */
window.Keyboard = (function () {
  var COLOR = '#3b4de8';

  /* [code, 라벨, 폭(1u 기준)] — 표준 60% 배열, 각 행의 합은 15u */
  var ROWS = [
    [['Backquote', '`'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'],
     ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'],
     ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', 'Back', 2]],
    [['Tab', 'Tab', 1.5], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'],
     ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'],
     ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
    [['CapsLock', 'Caps', 1.75], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'],
     ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'],
     ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.25]],
    [['ShiftLeft', 'Shift', 2.25], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'],
     ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'],
     ['Slash', '/'], ['ShiftRight', 'Shift', 2.75]],
    [['ControlLeft', 'Ctrl', 1.25], ['MetaLeft', 'Win', 1.25], ['AltLeft', 'Alt', 1.25],
     ['Space', '', 6.25], ['AltRight', 'Alt', 1.25], ['Fn', 'Fn', 1.25],
     ['ContextMenu', 'Menu', 1.25], ['ControlRight', 'Ctrl', 1.25]]
  ];

  /* 스위치별 소리 배합. 한 번 누를 때 여러 층이 겹쳐 울린다.
   *   noise = 접점이 부딪히는 잡음, tone = 바닥을 치는 몸통 소리.
   * 층을 쌓아야 소리에 두께가 생긴다. 하나만 쓰면 얇고 싸구려로 들린다. */
  var SWITCHES = {
    blue: {
      down: [
        { noise: 'bandpass', freq: 3500, q: 9,   dur: 0.009, gain: 0.30 },  // 날카로운 접점
        { noise: 'bandpass', freq: 1450, q: 2.4, dur: 0.032, gain: 0.18 },  // 몸통
        { tone: 330, to: 200, type: 'triangle',  dur: 0.085, gain: 0.28 },  // 바닥
        { tone: 2650, type: 'square', dur: 0.032, gain: 0.055, delay: 0.005 } // 스프링 울림
      ],
      up: [
        { noise: 'bandpass', freq: 2800, q: 7,   dur: 0.009, gain: 0.20 },
        { tone: 430, to: 300, type: 'triangle',  dur: 0.045, gain: 0.11 }
      ]
    },
    brown: {
      down: [
        { noise: 'bandpass', freq: 1900, q: 3.5, dur: 0.018, gain: 0.26 },
        { tone: 210, to: 140, type: 'triangle',  dur: 0.075, gain: 0.24 },
        { noise: 'lowpass',  freq: 600,          dur: 0.040, gain: 0.10 }
      ],
      up: [
        { noise: 'bandpass', freq: 1500, q: 3,   dur: 0.013, gain: 0.12 },
        { tone: 280, to: 200, type: 'triangle',  dur: 0.040, gain: 0.08 }
      ]
    },
    red: {
      down: [
        { noise: 'lowpass',  freq: 820,          dur: 0.034, gain: 0.20 },
        { tone: 130, to: 95, type: 'sine',       dur: 0.090, gain: 0.30 },
        { noise: 'lowpass',  freq: 2000,         dur: 0.008, gain: 0.06 }
      ],
      up: [
        { noise: 'lowpass',  freq: 700,          dur: 0.022, gain: 0.09 },
        { tone: 180, to: 140, type: 'sine',      dur: 0.050, gain: 0.09 }
      ]
    }
  };

  var current = 'blue';
  var keyEls = {};   // code -> element
  var held = {};     // code -> true (오토리핏으로 소리가 겹치는 것을 막는다)
  var root;

  function hit(code, phase) {
    var layers = SWITCHES[current][phase];
    // 넓은 키는 판이 커서 더 낮고 길게 울린다
    var wide = code === 'Space' || code === 'Enter' || code === 'Backspace';
    var detune = Sound.rand(0.94, 1.07) * (wide ? 0.84 : 1);
    var stretch = wide ? 1.3 : 1;

    layers.forEach(function (l) {
      if (l.noise) {
        Sound.noise({
          filter: l.noise,
          freq: l.freq * detune,
          q: l.q,
          dur: l.dur * stretch,
          gain: l.gain,
          delay: l.delay,
          color: COLOR
        });
      } else {
        Sound.tone({
          freq: l.tone * detune,
          to: l.to ? l.to * detune : 0,
          type: l.type,
          dur: l.dur * stretch,
          gain: l.gain * (wide ? 1.15 : 1),
          delay: l.delay,
          color: COLOR
        });
      }
    });
  }

  function press(code) {
    if (held[code]) return;
    held[code] = true;
    var el = keyEls[code];
    if (el) el.classList.add('is-down');
    hit(code, 'down');
  }

  function release(code) {
    if (!held[code]) return;
    delete held[code];
    var el = keyEls[code];
    if (el) el.classList.remove('is-down');
    hit(code, 'up');
  }

  function releaseAll() {
    Object.keys(held).forEach(release);
  }

  function build(board) {
    ROWS.forEach(function (row) {
      var rowEl = document.createElement('div');
      rowEl.className = 'kb__row';
      row.forEach(function (k) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'kb__key';
        if (k[0] === 'Space') el.classList.add('kb__key--space');
        el.style.setProperty('--w', k[2] || 1);
        el.dataset.code = k[0];
        el.textContent = k[1];
        el.setAttribute('aria-label', k[1] || '스페이스');
        keyEls[k[0]] = el;
        rowEl.appendChild(el);
      });
      board.appendChild(rowEl);
    });
  }

  function setup(el) {
    root = el;
    var board = root.querySelector('[data-kb-board]');
    build(board);

    board.addEventListener('pointerdown', function (e) {
      var key = e.target.closest('.kb__key');
      if (!key) return;
      e.preventDefault();
      press(key.dataset.code);
    });
    board.addEventListener('pointerup', function (e) {
      var key = e.target.closest('.kb__key');
      if (key) release(key.dataset.code);
    });
    board.addEventListener('pointerleave', releaseAll);
    board.addEventListener('pointercancel', releaseAll);

    /* 화면 키에 포커스가 갔을 때의 스페이스/엔터는 브라우저가 click으로 바꾼다.
     * 그 경로에서도 소리가 나도록 keydown을 직접 받는다. */
    board.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      var key = e.target.closest('.kb__key');
      if (!key) return;
      e.preventDefault();
      press(key.dataset.code);
    });
    board.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      var key = e.target.closest('.kb__key');
      if (key) release(key.dataset.code);
    });

    // 실제 키보드 입력
    window.addEventListener('keydown', function (e) {
      if (!keyEls[e.code]) return;
      if (e.target.closest('.kb__board')) return;    // 화면 키 조작과 겹치지 않게
      if (e.target.matches('input, textarea')) return;
      if (e.code === 'Space' || e.code === 'Tab' || e.code === 'Backspace') e.preventDefault();
      press(e.code);
    });
    window.addEventListener('keyup', function (e) {
      if (keyEls[e.code]) release(e.code);
    });
    window.addEventListener('blur', releaseAll);

    // 스위치 전환
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-switch]');
      if (!btn) return;
      current = btn.dataset.switch;
      root.querySelectorAll('[data-switch]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      hit('KeyF', 'down');   // 바뀐 소리를 바로 들려준다
    });
  }

  return { setup: setup };
})();
