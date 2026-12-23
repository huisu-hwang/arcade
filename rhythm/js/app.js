/* 화면 흐름: 타이틀 → 홀(곡 선택) → 플레이 ⇄ 일시정지 → 결과 → 홀. 설정·보정은 타이틀·홀 위에 덮인다.
   기록: 연습 시작·실패 없음·자동 플레이 판은 클리어 기록을 남기지 않는다(도달 체크포인트는 남긴다). */

import { buildLevel } from './chart/build.js';
import { createSession } from './game/session.js';
import { attachInput } from './game/input.js';
import { createAudioClock } from './game/clock.js';
import { computeOffset } from './game/calibrate.js';
import { createGate } from './game/gate.js';
import { isActivePhase } from './game/play.js';
import { accuracy, grade } from './game/judge.js';
import { loadData, saveData, recordClear, addReached, isUnlocked } from './save.js';
import { practiceOptions } from './game/practice.js';
import * as screens from './view/screens.js';

const CAL_CLICKS = 16, CAL_GAP = 0.6;    // 보정: 100 BPM 딸깍 16번, 앞 4번은 듣기

export function createApp({ storage, audio, catalog, auto = false, labChart = null }) {
  let data = loadData(storage);
  const save = () => saveData(storage, data);
  const gate = createGate();             // 곡 준비·보정 시작이 도는 동안 같은 입력이 두 번 들어와도 한 번만

  const levels = new Map();
  const levelOf = (entry) => {
    if (!levels.has(entry.id)) levels.set(entry.id, buildLevel(entry.song, labChart && entry === catalog[0] ? labChart : entry.chart));
    return levels.get(entry.id);
  };

  let kind = 'title';                    // 'title' | 'hall' | 'play'
  let hallIndex = 0, previewTimer = null; // 홀에서 마지막으로 고른 곡(세션 동안 기억)
  let session = null, snapshot = null, current = null, detachInput = null, calibration = null;

  /* ---------- 공통 ---------- */

  function attachGameInput() {
    detachInput?.();
    detachInput = attachInput(window, { onPress: (t) => session?.press(t), onEscape: pause });
  }

  function detachGameInput() {
    detachInput?.();
    detachInput = null;
  }

  function endSession() {
    session?.stop();
    session = null;
    snapshot = null;
    detachGameInput();
  }

  async function needAudio() {
    if (await audio.ensure()) return true;
    screens.showMessage('소리를 켤 수 없어요. 브라우저의 소리 설정을 확인해 주세요.', '아무 키나 눌러 처음으로', title);
    return false;
  }

  /* ---------- 타이틀·홀 ---------- */

  function stopPreview() {
    clearTimeout(previewTimer);
    audio.preview.stop();
  }

  function title() {
    endSession();
    stopPreview();
    kind = 'title';
    screens.showTitle({ onStart: () => gate.run(enterHall), onSettings: () => settings(title) });
  }

  async function enterHall() {
    if (!(await needAudio())) return;
    return openHall();
  }

  /** 곡 선택 홀. 문(gate) 안에서 불러도 되도록 문을 직접 쓰지 않는다 */
  function openHall() {
    endSession();
    kind = 'hall';
    showHall();
    schedulePreview();
  }

  function showHall() {
    const entry = catalog[hallIndex];
    const level = levelOf(entry);
    screens.showHallPanel({
      title: entry.song.title, composer: entry.song.composer, level: entry.level, stars: entry.stars,
      record: data.records[entry.id] ?? null, unlocked: isUnlocked(data, catalog, hallIndex),
      practice: practiceOptions(level, data.records[entry.id]?.reached ?? []), index: hallIndex, count: catalog.length,
    }, {
      onStart: (fromTile) => gate.run(() => startSong(hallIndex, fromTile)),
      onPrev: () => moveHall(-1),
      onNext: () => moveHall(1),
      onSettings: () => { stopPreview(); settings(() => { kind = 'hall'; showHall(); schedulePreview(); }); },
      onBack: title,
    });
  }

  function moveHall(d) {
    const next = Math.min(catalog.length - 1, Math.max(0, hallIndex + d));
    if (next === hallIndex) return;
    hallIndex = next;
    showHall();
    schedulePreview();
  }

  /** 고른 곡이 0.3초 그대로면 하이라이트를 미리 들려준다 */
  function schedulePreview() {
    stopPreview();
    const entry = catalog[hallIndex];
    previewTimer = setTimeout(() => {
      if (kind === 'hall') audio.preview.play(entry, levelOf(entry), data.settings.musicVol);
    }, 300);
  }

  const toHall = () => gate.run(openHall);

  /* ---------- 플레이 ---------- */

  async function startSong(index, fromTile = 0) {
    if (!(await needAudio())) return;
    const entry = catalog[index];
    const level = levelOf(entry);
    endSession();
    stopPreview();
    hallIndex = index;
    screens.showLoading('곡을 준비하는 중…');
    let music;
    try {
      music = await audio.music(entry, level);
    } catch (e) {
      screens.showMessage(`곡을 준비하지 못했어요: ${e.message}`, '아무 키나 눌러 처음으로', title);
      return;
    }
    if (document.hidden) { title(); return; }       // 준비하는 사이 탭을 숨겼으면 시작하지 않는다
    screens.hideOverlay();
    current = { entry, index, level, fromTile };
    session = createSession({
      ctx: audio.ctx, level, music, tick: audio.tick, settings: data.settings,
      practice: fromTile > 0, onClear, onCheckpoint,
    });
    kind = 'play';
    attachGameInput();
    session.start(fromTile);
  }

  function pause() {
    if (!session?.pause()) return;
    detachGameInput();
    screens.showPause({
      onResume: () => { screens.hideOverlay(); attachGameInput(); session.resume(); },
      onRestart: () => gate.run(() => startSong(current.index, current.fromTile)),
      onQuit: toHall,
    });
  }

  function onCheckpoint(reached) {
    data = addReached(data, current.entry.id, reached);
    save();
  }

  function onClear({ counts, fails, practice }) {
    detachGameInput();
    const noRecord = practice || data.settings.noFail || auto;
    let newBest = false;
    if (!noRecord) {
      ({ data, newBest } = recordClear(data, current.entry.id, { accuracy: accuracy(counts), grade: grade(counts), fails, misses: counts.miss }));
      save();
    }
    const nextIndex = current.index + 1;
    const next = nextIndex < catalog.length && isUnlocked(data, catalog, nextIndex) ? catalog[nextIndex] : null;
    screens.showResult({ counts, fails, practice: noRecord, newBest, nextTitle: next?.song.title }, {
      onRetry: () => gate.run(() => startSong(current.index, current.fromTile)),
      onNext: () => gate.run(() => startSong(nextIndex, 0)),
      onHome: toHall,
    });
  }

  /* ---------- 설정·보정 ---------- */

  function settings(back) {
    screens.showSettings(data.settings, {
      onChange: (s) => { data = { ...data, settings: s }; save(); },
      onCalibrate: () => gate.run(() => calibrate(() => settings(back))),
      onClose: back,
    });
  }

  async function calibrate(back) {
    if (!(await needAudio())) return;
    const ctx = audio.ctx;
    const clock = createAudioClock(ctx);
    let timer = null, detach = null;
    const sources = [];
    const stop = () => {
      clearInterval(timer);
      detach?.();
      for (const s of sources) { try { s.stop(); } catch { /* 이미 멈춤 */ } }
      calibration = null;
    };
    const cancel = () => { stop(); back(); };

    const ui = screens.showCalibrate({
      onCancel: cancel,
      onBegin: () => {
        const t0 = ctx.currentTime + CAL_GAP;
        const clicks = Array.from({ length: CAL_CLICKS }, (_, i) => t0 + i * CAL_GAP);
        const taps = [];
        for (const t of clicks) {
          const src = ctx.createBufferSource();
          src.buffer = audio.tick;
          src.connect(ctx.destination);
          src.start(t);
          sources.push(src);
        }
        calibration = { clicks, taps };
        detach = attachInput(window, { onPress: (perfMs) => taps.push(clock.fromEvent(perfMs)), onEscape: cancel });
        timer = setInterval(() => {
          const now = clock.now();
          clicks.forEach((c, i) => ui.setDot(i, now >= c ? 'done' : 'wait'));
          if (now > clicks[CAL_CLICKS - 1] + CAL_GAP) {
            clearInterval(timer);
            detach();
            const r = computeOffset(taps, clicks);
            calibration = { clicks, taps, result: r };
            ui.showResult(r.offsetSec === null ? null : Math.round(r.offsetSec * 1000), {
              onSave: (ms) => { data = { ...data, settings: { ...data.settings, offsetMs: ms } }; save(); stop(); back(); },
              onRetry: () => { stop(); gate.run(() => calibrate(back)); },
              onCancel: cancel,
            });
          }
        }, 30);
      },
    });
  }

  /* ---------- 창 이탈·프레임 ---------- */

  const playing = () => session && isActivePhase(session.play.state.phase) && !session.paused;
  window.addEventListener('blur', () => { if (playing() && !auto) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); });

  return {
    start: title,
    frame() {
      if (!session) return;
      if (auto) session.autoplay();
      snapshot = session.frame() ?? snapshot;
    },
    scene: () => ({
      kind, level: current?.level ?? null, snapshot,
      hall: kind === 'hall' ? {
        entries: catalog.map((e, i) => ({ num: String(i + 1), title: e.song.title, unlocked: isUnlocked(data, catalog, i) })),
        selected: hallIndex,
        beat: audio.preview.beat() ?? (performance.now() / 1000) * (100 / 60),     // 미리 듣기가 없으면 100 BPM
        theme: catalog[hallIndex].chart.theme ?? 'night',
      } : null,
    }),
    get session() { return session; },
    get snapshot() { return snapshot; },
    get calibration() { return calibration; },
    get data() { return data; },
  };
}
