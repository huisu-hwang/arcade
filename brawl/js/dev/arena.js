/* 시험장: 옥상 무대에서 두 가지 놀이.
 *   🥊 연습    샌드백(입력 없음)을 때려 본다. 떨어지면 0%로 다시 선다.
 *   🤖 CPU 대전 CPU 1~3명과 목숨 3개짜리 대전. 끝까지 남으면 이기고, 내가 탈락하면 진다.
 * 키: 1~4 내 캐릭터, 5 상대 캐릭터 바꾸기, C 놀이 바꾸기, R 다시 하기, F2 디버그, F3 조절판.
 * 왼쪽 위 버튼으로 놀이·CPU 수·CPU 세기를 고른다. */
import { TUNING } from '../tuning.js';
import { createMatch } from '../match.js';
import { CHARS, ROSTER } from '../chars/index.js';
import { createCpu } from '../ai/cpu.js';
import { createRenderer } from '../render/renderer.js';
import { drawOverlay } from './overlay.js';
import { createTuningPanel } from './tuning-panel.js';

const STOCKS = 3;

export function createArena({ canvas, hud, keyboard, root }) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const renderer = createRenderer(canvas, { shake: !reduced });
  const panel = createTuningPanel(root);
  const stats = { fps: 60, stepMs: 0, log: [] };
  let match, cpus = [], showDebug = false;
  let mode = 'practice';                          // 'practice' | 'cpu'
  let mine = 0, other = 0;                        // ROSTER 번호 (other: 샌드백 또는 첫 CPU)
  let cpuCount = 1, level = 3, round = 0;
  const cards = new Map();                        // 파이터 → HUD 카드

  /* ── 왼쪽 위 놀이 고르기 ── */
  const bar = document.createElement('nav');
  bar.className = 'modebar';
  bar.setAttribute('aria-label', '놀이 고르기');
  const btn = (label, onClick, title = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (title) b.title = title;
    b.onclick = () => { onClick(); b.blur(); };         // 포커스가 남으면 다음 키가 버튼으로 간다
    return b;
  };
  const row = (labelText, buttons) => {
    const r = document.createElement('div');
    r.className = 'modebar__row';
    if (labelText) {
      const l = document.createElement('span');
      l.className = 'modebar__label';
      l.textContent = labelText;
      r.append(l);
    }
    r.append(...buttons);
    return r;
  };
  const modeBtns = { practice: btn('🥊 연습', () => setMode('practice')), cpu: btn('🤖 CPU 대전', () => setMode('cpu')) };
  const countBtns = [1, 2, 3].map((n) => btn(n + '명', () => { cpuCount = n; newMatch(); }));
  const levelBtns = [1, 2, 3, 4, 5].map((n) => btn(String(n), () => { level = n; newMatch(); },
    ['살살', '조금 살살', '보통', '세게', '아주 세게'][n - 1]));
  const cpuRows = [row('CPU', countBtns), row('세기', levelBtns)];
  bar.append(row('', [modeBtns.practice, modeBtns.cpu]), ...cpuRows);
  root.append(bar);

  /* ── 결과 배너 ── */
  const banner = document.createElement('div');
  banner.className = 'banner';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  root.append(banner);

  function setMode(m) { mode = m; newMatch(); }

  function syncBar() {
    for (const [m, b] of Object.entries(modeBtns)) b.setAttribute('aria-pressed', String(mode === m));
    countBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(cpuCount === i + 1)));
    levelBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(level === i + 1)));
    for (const r of cpuRows) r.hidden = mode !== 'cpu';
  }

  function newMatch() {
    round++;
    if (mode === 'practice') {
      match = createMatch({
        stage: 'rooftop', mode: 'arena',
        fighters: [
          { char: ROSTER[mine] },
          { char: ROSTER[other], color: '#a7b0c4', label: '샌드백 (' + CHARS[ROSTER[other]].name + ')' },
        ],
      });
      cpus = [];
    } else {
      // CPU는 내 캐릭터를 뺀 나머지를 돌려 가며 고른다 (색이 겹치지 않게)
      const pool = ROSTER.filter((_, i) => i !== mine);
      const picks = Array.from({ length: cpuCount }, (_, i) => pool[(other + i) % pool.length]);
      match = createMatch({
        stage: 'rooftop', mode: 'vs', stocks: STOCKS, playerId: 1, seed: round,
        fighters: [
          { char: ROSTER[mine], label: '나 · ' + CHARS[ROSTER[mine]].name },
          ...picks.map((c) => ({ char: c, label: 'CPU · ' + CHARS[c].name })),
        ],
      });
      cpus = match.fighters.slice(1).map((f, i) => createCpu({ match, fighter: f, difficulty: level, seed: round * 10 + i }));
    }
    banner.hidden = true;
    syncBar();
    buildHud();
  }

  function buildHud() {
    hud.replaceChildren();
    cards.clear();
    for (const f of match.fighters) {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.setProperty('--fighter', f.color);
      card.innerHTML = `<span class="card__name"></span><span class="card__pct">0%</span><span class="card__stocks"></span>`;
      card.querySelector('.card__name').textContent = f.label;
      hud.append(card);
      cards.set(f, { el: card, pct: card.querySelector('.card__pct'), stocks: card.querySelector('.card__stocks'), shown: '' });
    }
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = mode === 'cpu'
      ? '1~4 내 캐릭터 · 5 CPU 바꾸기 · A D 이동 · Space 점프 · J 공격 · K 필살기 (W·A·D와 함께) · S 두 번 발판 통과 · R 다시 하기 · C 연습으로'
      : '1~4 내 캐릭터 · 5 샌드백 바꾸기 · A D 이동 · Space 점프 · J 공격 · K 필살기 (W·A·D와 함께) · S 두 번 발판 통과 · R 리셋 · C CPU 대전 · F2 디버그 · F3 조절판';
    hud.append(hint);
  }

  function updateHud() {
    for (const [f, c] of cards) {
      const p = Math.floor(f.percent);
      if (c.pct.textContent !== p + '%') {
        c.pct.textContent = p + '%';
        c.pct.style.color = p >= 120 ? 'var(--pct-hot)' : p >= 60 ? 'var(--pct-warm)' : 'var(--pct-cool)';
        c.pct.classList.remove('bump'); void c.pct.offsetWidth; c.pct.classList.add('bump');
      }
      const st = match.mode === 'vs' ? (f.out ? '탈락' : '●'.repeat(Math.max(0, f.stocks))) : '';
      if (c.shown !== st) {
        c.stocks.textContent = st;
        c.el.classList.toggle('card--out', f.out);
        c.shown = st;
      }
    }
  }

  function showResult() {
    const won = match.winner === 1;
    banner.innerHTML = '<strong></strong><span>R을 누르면 다시 해요</span>';
    banner.querySelector('strong').textContent = won ? '🏆 이겼다!' : '😵 졌다…';
    banner.classList.toggle('banner--won', won);
    banner.hidden = false;
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;                                 // 꾹 누르면 경기가 계속 새로 시작되지 않게
    const n = /^Digit([1-5])$/.exec(e.code);
    if (n && +n[1] <= ROSTER.length) { mine = +n[1] - 1; newMatch(); }
    else if (n && n[1] === '5') { other = (other + 1) % ROSTER.length; newMatch(); }
    else if (e.code === 'KeyC') setMode(mode === 'cpu' ? 'practice' : 'cpu');
    else if (e.code === 'KeyR') newMatch();
    else if (e.code === 'F2') { showDebug = !showDebug; e.preventDefault(); }
    else if (e.code === 'F3') { panel.toggle(); e.preventDefault(); }
  });

  newMatch();

  return {
    step() {
      match.world.gravity = TUNING.gravity;          // 조절판 값을 바로 반영
      match.world.substeps = Math.max(1, Math.round(TUNING.substeps));
      const t0 = performance.now();
      const inputs = [keyboard.snapshot(), ...(cpus.length ? cpus.map((c) => c.think()) : [{}])];
      const events = match.step(inputs);
      stats.stepMs = stats.stepMs * 0.9 + (performance.now() - t0) * 0.1;
      for (const e of events) {
        if (e.type === 'reset' || e.type === 'ko') stats.log.push(`${e.type} #${e.fighter}${e.reason ? ' (' + e.reason + ')' : ''}`);
        if (e.type === 'end') showResult();
      }
      if (stats.log.length > 50) stats.log.splice(0, stats.log.length - 50);
      renderer.onEvents(events);
    },
    render(alpha, dt) {
      stats.fps = stats.fps * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05;
      const view = renderer.draw(match, alpha, dt);
      if (showDebug && view) drawOverlay(canvas.getContext('2d'), match, view, stats);
      updateHud();
    },
    get match() { return match; },
    get mode() { return mode; },
    renderer,
  };
}
