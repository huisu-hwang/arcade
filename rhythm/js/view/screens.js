/* 오버레이 화면들(DOM): 타이틀, 설정, 준비 중, 일시정지, 결과, 오프셋 보정.
   화면마다 단축키를 걸고, 다른 화면으로 가면 푼다. 단축키는 shortcutOf로 읽어 한글 입력기에서도 먹는다. */

import { LABEL, KINDS, accuracy, grade } from '../game/judge.js';
import { shortcutOf } from '../game/input.js';

const el = () => document.getElementById('overlay');
let cleanup = null;

function show(html, cls = '') {
  cleanup?.();
  cleanup = null;
  el().className = cls;
  el().innerHTML = html;
  el().hidden = false;
}

function keys(map) {
  const on = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const fn = map[shortcutOf(e)];
    if (fn) { e.preventDefault(); fn(); }
  };
  window.addEventListener('keydown', on);
  cleanup = () => window.removeEventListener('keydown', on);
}

const fmtOffset = (ms) => `${ms > 0 ? '+' : ''}${Math.round(ms)}ms`;
const $ = (sel) => el().querySelector(sel);

export function hideOverlay() {
  cleanup?.();
  cleanup = null;
  el().hidden = true;
  el().className = '';
  el().innerHTML = '';
}

export function showLoading(text) {
  show(`<div class="panel"><p>${text}</p></div>`);
}

export function showMessage(text, hint, onAny) {
  show(`<div class="panel"><p>${text}</p><p class="hint">${hint}</p></div>`);
  const go = (e) => {
    if (e.type === 'keydown' && e.repeat) return;
    cleanup?.();
    cleanup = null;
    onAny();
  };
  window.addEventListener('keydown', go);
  window.addEventListener('pointerdown', go);
  cleanup = () => { window.removeEventListener('keydown', go); window.removeEventListener('pointerdown', go); };
}

/** 아무 키(설정 S·Tab·F키·수정키 조합 빼고)나 클릭으로 시작 */
export function showTitle({ onStart, onSettings }) {
  show(`<div class="panel bare title">
    <h1 class="logo">두 행성의 춤</h1>
    <p class="sub">박자에 맞춰 아무 키나</p>
    <p class="hint blink">아무 키나 눌러 시작</p>
    <div class="row"><button id="settings">설정 <kbd>S</kbd></button></div>
  </div>`, 'title');
  $('#settings').addEventListener('click', onSettings);
  const onKey = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || /^F\d{1,2}$/.test(e.key)) return;
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape'].includes(e.key)) return;
    e.preventDefault();
    if (shortcutOf(e) === 's') onSettings(); else onStart();
  };
  const onPointer = (e) => { if (!e.target.closest('button')) onStart(); };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onPointer);
  cleanup = () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer); };
}

/** 곡 선택 홀의 아래쪽 패널.
    info = { title, composer, level, stars, record, unlocked, practice: [{ tile, label }], index, count } */
export function showHallPanel(info, { onStart, onPrev, onNext, onSettings, onBack }) {
  const r = info.record;
  const rec = r?.cleared
    ? `최고 ${(r.bestAccuracy * 100).toFixed(2)}% · ${r.bestGrade}${r.noMiss ? ' <span class="chip">노미스</span>' : ''}${r.perfect ? ' <span class="chip">완벽</span>' : ''}`
    : '아직 기록 없음';
  const from = info.practice.length > 1
    ? `<label class="opt">시작 지점 <select id="from">${info.practice.map((o) => `<option value="${o.tile}">${o.label}</option>`).join('')}</select></label>`
    : '';
  show(`<div class="panel hall">
    <div class="hall-row">
      <button id="prev" aria-label="이전 곡" ${info.index === 0 ? 'disabled' : ''}>◀</button>
      <div class="hall-info">
        <h2>${info.title}</h2>
        <p class="sub">${info.composer} · ${info.level} <span class="stars">${'★'.repeat(info.stars)}</span></p>
        <p class="rec">${rec}</p>
      </div>
      <button id="next" aria-label="다음 곡" ${info.index === info.count - 1 ? 'disabled' : ''}>▶</button>
    </div>
    ${info.unlocked ? from : ''}
    <div class="row">
      ${info.unlocked ? '<button id="start" class="primary">시작 <kbd>Enter</kbd></button>' : '<p class="sub">앞 곡을 클리어하면 열려요</p>'}
      <button id="settings">설정 <kbd>S</kbd></button>
    </div>
  </div>`, 'hall');
  const start = () => { if (info.unlocked) onStart(Number($('#from')?.value ?? 0)); };
  $('#prev').addEventListener('click', onPrev);
  $('#next').addEventListener('click', onNext);
  $('#settings').addEventListener('click', onSettings);
  if (info.unlocked) $('#start').addEventListener('click', start);
  keys({ ArrowLeft: onPrev, a: onPrev, ArrowRight: onNext, d: onNext, Enter: start, s: onSettings, Escape: onBack });
}

/** 바뀌면 곧바로 onChange(새 설정) */
export function showSettings(settings, { onChange, onCalibrate, onClose }) {
  const s = { ...settings };
  const radio = (v, label) => `<label class="opt"><input type="radio" name="diff" value="${v}" ${s.difficulty === v ? 'checked' : ''}>${label}</label>`;
  const check = (id, on) => `<input type="checkbox" id="${id}" ${on ? 'checked' : ''}>`;
  const range = (id, v) => `<input type="range" id="${id}" min="0" max="100" value="${Math.round(v * 100)}"><output id="${id}-v">${Math.round(v * 100)}%</output>`;
  show(`<div class="panel wide">
    <h1>설정</h1>
    <div class="form">
      <span class="k">판정</span><span class="opts">${radio('lenient', '느슨')}${radio('normal', '보통')}${radio('strict', '엄격')}</span>
      <label class="k" for="nofail">실패 없음</label><span>${check('nofail', s.noFail)} <small>연습용, 기록은 남지 않아요</small></span>
      <label class="k" for="music">음악 음량</label><span class="slider">${range('music', s.musicVol)}</span>
      <label class="k" for="hit">타격음 음량</label><span class="slider">${range('hit', s.hitVol)}</span>
      <label class="k" for="flash">번쩍임 줄이기</label><span>${check('flash', s.reduceFlash)}</span>
      <label class="k" for="unlock">모든 곡 열기</label><span>${check('unlock', s.unlockAll)}</span>
      <span class="k">오프셋</span><span><b>${fmtOffset(s.offsetMs)}</b> <button id="calib">보정하기 <kbd>C</kbd></button></span>
    </div>
    <div class="row"><button id="close" class="primary">닫기 <kbd>Esc</kbd></button></div>
  </div>`);
  const changed = () => onChange({ ...s });
  el().querySelectorAll('input[name=diff]').forEach((r) => r.addEventListener('change', () => { s.difficulty = r.value; changed(); }));
  $('#nofail').addEventListener('change', (e) => { s.noFail = e.target.checked; changed(); });
  $('#flash').addEventListener('change', (e) => { s.reduceFlash = e.target.checked; changed(); });
  $('#unlock').addEventListener('change', (e) => { s.unlockAll = e.target.checked; changed(); });
  for (const [id, key] of [['music', 'musicVol'], ['hit', 'hitVol']]) {
    $(`#${id}`).addEventListener('input', (e) => {
      s[key] = Number(e.target.value) / 100;
      $(`#${id}-v`).textContent = `${e.target.value}%`;
      changed();
    });
  }
  $('#calib').addEventListener('click', onCalibrate);
  $('#close').addEventListener('click', onClose);
  keys({ Escape: onClose, c: onCalibrate });
}

export function showPause({ onResume, onRestart, onQuit }) {
  show(`<div class="panel">
    <h1>일시정지</h1>
    <div class="row"><button id="resume" class="primary">계속 <kbd>Enter</kbd></button></div>
    <div class="row"><button id="restart">처음부터 <kbd>R</kbd></button><button id="quit">곡 선택 <kbd>Q</kbd></button></div>
  </div>`);
  $('#resume').addEventListener('click', onResume);
  $('#restart').addEventListener('click', onRestart);
  $('#quit').addEventListener('click', onQuit);
  keys({ Enter: onResume, Escape: onResume, r: onRestart, q: onQuit });
}

/** summary = { counts, fails, practice, newBest, nextTitle } — practice면 등급 대신 「연습」 */
export function showResult(summary, { onRetry, onNext, onHome }) {
  const { counts, fails, practice, newBest, nextTitle } = summary;
  const rows = KINDS.map((k) => `<tr><td>${LABEL[k]}</td><td>${counts[k]}</td></tr>`).join('');
  show(`<div class="panel">
    <h1>${practice ? '연습 끝' : '클리어!'}</h1>
    ${newBest ? '<p><span class="badge">신기록!</span></p>' : ''}
    <p class="big">정확도 ${(accuracy(counts) * 100).toFixed(2)}%</p>
    <p class="grade">${practice ? '연습' : grade(counts)}</p>
    <table class="counts">${rows}</table>
    <p class="sub">실패 ${fails}번</p>
    <div class="row">
      <button id="retry" class="primary">다시 <kbd>R</kbd></button>
      ${nextTitle ? `<button id="next">다음 곡 · ${nextTitle} <kbd>N</kbd></button>` : ''}
      <button id="home">곡 선택 <kbd>Esc</kbd></button>
    </div>
  </div>`);
  $('#retry').addEventListener('click', onRetry);
  $('#home').addEventListener('click', onHome);
  const map = { r: onRetry, Escape: onHome };
  if (nextTitle) { $('#next').addEventListener('click', onNext); map.n = onNext; }
  keys(map);
}

/** → ui: { setDot(i, state), showResult(offsetMs|null, handlers) } */
export function showCalibrate({ onBegin, onCancel }) {
  const dots = Array.from({ length: 16 }, (_, i) => `<span class="dot${i < 4 ? ' listen' : ''}" data-i="${i}"></span>`).join('');
  show(`<div class="panel">
    <h1>오프셋 보정</h1>
    <p>딸깍 소리에 맞춰 아무 키나 누르세요</p>
    <p class="sub">처음 네 번은 듣기만 하세요</p>
    <div class="dots">${dots}</div>
    <p class="hint" id="cal-hint">아무 키나 누르면 시작 · Esc 취소</p>
  </div>`);
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    cleanup?.();
    cleanup = null;
    $('#cal-hint').textContent = '듣기… 다섯 번째부터 누르세요';
    onBegin();
  };
  const onKey = (e) => {
    if (e.repeat) return;
    if (e.key === 'Escape') { e.preventDefault(); onCancel(); return; }
    start();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', start);
  cleanup = () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', start); };

  return {
    setDot(i, state) {
      const d = $(`.dot[data-i="${i}"]`);
      if (d) d.dataset.state = state;
    },
    showResult(offsetMs, { onAdjust, onSave, onRetry, onCancel: cancel }) {
      const hint = $('#cal-hint');
      if (offsetMs === null) {
        hint.outerHTML = `<p>탭이 부족해요. 다시 해 주세요</p>
          <div class="row"><button id="again" class="primary">다시</button><button id="cancel">취소</button></div>`;
        $('#again').addEventListener('click', onRetry);
        $('#cancel').addEventListener('click', cancel);
        keys({ Enter: onRetry, Escape: cancel });
        return;
      }
      let ms = offsetMs;
      hint.outerHTML = `<p class="big">오프셋 <b id="cal-val">${fmtOffset(ms)}</b></p>
        <div class="row"><button id="minus">−5</button><button id="plus">+5</button></div>
        <div class="row"><button id="save" class="primary">저장 <kbd>Enter</kbd></button><button id="cancel">취소 <kbd>Esc</kbd></button></div>`;
      const val = $('#cal-val');
      const adjust = (d) => { ms += d; val.textContent = fmtOffset(ms); onAdjust?.(ms); };
      $('#minus').addEventListener('click', () => adjust(-5));
      $('#plus').addEventListener('click', () => adjust(5));
      $('#save').addEventListener('click', () => onSave(ms));
      $('#cancel').addEventListener('click', cancel);
      keys({ Enter: () => onSave(ms), Escape: cancel });
    },
  };
}
