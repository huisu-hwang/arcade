/* 세션: 오디오(곡 버퍼·타격음), 오디오 출력 시계, 입력을 플레이 상태기계에 잇는다 (브라우저 전용).
   곡 시각(songSec)은 소리 기준, 판정 시각은 거기서 사용자 오프셋을 뺀 값이다.
   일시정지는 컨텍스트를 멈추지 않고 소리만 모두 멈춘다 — 재개는 지금 타일(실패 중이면 체크포인트)에서 4박 카운트다운. */

import { createAudioClock, songSecAt } from './clock.js';
import { createPlay, isActivePhase } from './play.js';
import { countdownAt } from './countdown.js';
import { fxAt } from '../chart/events.js';

const FAIL_RESTART_SEC = 0.6;
const CLEAR_RESULT_SEC = 1.5;
const POPUP_LIFE = 1.0;

/**
 * opts = { ctx, level, music: AudioBuffer, tick: AudioBuffer,
 *          settings: { offsetMs, difficulty, noFail, musicVol?, hitVol? },
 *          practice, onClear({ counts, fails, practice }), onCheckpoint(reached) }
 */
export function createSession({ ctx, level, music, tick, settings, practice = false, onClear, onCheckpoint }) {
  const clock = createAudioClock(ctx);
  const { tiles } = level;
  const tempo = level.song.tempo;
  const offset = (settings.offsetMs || 0) / 1000;
  const musicVol = settings.musicVol ?? 1;
  const hitVol = settings.hitVol ?? 1;
  const play = createPlay(level, { difficulty: settings.difficulty, noFail: settings.noFail });

  const sources = new Set();
  let anchor = null;         // { ctx: 재생 시작 컨텍스트 시각, song: 그때의 곡 시각 }
  let musicGain = null;
  let popups = [];           // { tile, kind, at(곡 시각) }
  let pending = null;        // { type: 'restart' | 'clear' | 'done', at(곡 시각) }
  let failAudioSec = null;
  let paused = false, resumeTile = 0, frozen = null;
  let notified = 0;          // onCheckpoint로 알린 도달 체크포인트 수

  const track = (src) => {
    sources.add(src);
    src.onended = () => sources.delete(src);
    return src;
  };

  function stopAll() {
    for (const s of sources) { try { s.stop(); } catch { /* 이미 멈춤 */ } }
    sources.clear();
  }

  const songNow = () => songSecAt(clock.now(), anchor);
  const ctxAtSong = (songSec) => anchor.ctx + (songSec - anchor.song);

  function scheduleTick(songSec, gain = 1) {
    const src = ctx.createBufferSource();
    src.buffer = tick;
    const g = ctx.createGain();
    g.gain.value = gain * hitVol;
    src.connect(g).connect(ctx.destination);
    src.start(Math.max(ctx.currentTime, ctxAtSong(songSec)));
    track(src);
  }

  function handleHit(r, atSong) {
    popups.push({ tile: r.tile, kind: r.kind, at: atSong });
    if (r.kind !== 'tooEarly') scheduleTick(Math.max(r.tileSec, atSong));   // 일찍 → 정박에, 늦게 → 바로
  }

  /** 상태를 바꾸지 않고 지금 그릴 스냅숏만 만든다 */
  function snapshotAt(songSec) {
    const beat = tempo.secToBeat(songSec);
    const st = play.state;
    return {
      songSec, beat, phase: st.phase, pivot: st.pivot, failSec: failAudioSec,
      popups, countdown: st.phase === 'countdown' ? countdownAt(tiles[st.pivot].beat, beat) : null,
      counts: play.counts(), fails: st.fails, checkpoints: level.checkpoints,
      fx: fxAt(level.timeline, beat),
    };
  }

  const session = {
    play,
    get paused() { return paused; },

    start(fromTile) {
      stopAll();
      paused = false;
      const { audioFromSec } = play.begin(fromTile);
      const when = ctx.currentTime + 0.1;
      const src = ctx.createBufferSource();
      src.buffer = music;
      musicGain = ctx.createGain();
      musicGain.gain.value = musicVol;
      src.connect(musicGain).connect(ctx.destination);
      if (audioFromSec >= 0) src.start(when, audioFromSec);
      else src.start(when - audioFromSec, 0);               // 곡 시작 전은 무음으로 채운다
      track(src);
      anchor = { ctx: when, song: audioFromSec };
      const tb = tiles[play.state.pivot].beat;
      for (const k of [3, 2, 1]) scheduleTick(tempo.beatToSec(tb - k), 0.5);
      popups = [];
      pending = null;
      failAudioSec = null;
    },

    stop() {
      stopAll();
      anchor = null;
      pending = null;
      paused = false;
    },

    /** 판이 도는 중(카운트다운·진행·실패 대기)일 때만 멈춘다 → 멈췄으면 true */
    pause() {
      if (!anchor || paused || !isActivePhase(play.state.phase)) return false;
      resumeTile = play.state.phase === 'failed' ? play.state.checkpoint : play.state.pivot;
      frozen = snapshotAt(songNow());
      stopAll();
      pending = null;
      paused = true;
      return true;
    },

    resume() {
      if (!paused) return;
      session.start(resumeTile);
    },

    press(perfMs) {
      if (!anchor || paused) return;
      const atSong = songSecAt(clock.fromEvent(perfMs), anchor);
      const r = play.press(atSong - offset);
      if (r) handleHit(r, atSong);
    },

    /** 자동 플레이(시험·관람용): 정박이 지난 타일을 순서대로 정확히 누른다. frame() 전에 부른다. */
    autoplay() {
      if (!anchor || paused) return;
      const now = songNow();
      const st = play.state;
      while ((st.phase === 'countdown' || st.phase === 'playing') && st.pivot + 1 < tiles.length && tiles[st.pivot + 1].sec <= now - offset) {
        const r = play.press(tiles[st.pivot + 1].sec);
        if (!r) break;
        handleHit(r, now);
      }
    },

    frame() {
      if (!anchor) return null;
      if (paused) return frozen;
      const songSec = songNow();
      for (const ev of play.update(songSec - offset)) {
        if (ev.type === 'miss' || ev.type === 'fail') popups.push({ tile: ev.tile, kind: 'miss', at: songSec });
        if (ev.type === 'fail') {
          failAudioSec = songSec;
          musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);   // 0.3초에 걸쳐 줄인다
          pending = { type: 'restart', at: songSec + FAIL_RESTART_SEC };
        }
      }
      if (play.state.reached.length > notified) {
        notified = play.state.reached.length;
        onCheckpoint?.([...play.state.reached]);
      }
      if (play.state.phase === 'cleared' && !pending) pending = { type: 'clear', at: songSec + CLEAR_RESULT_SEC };
      if (pending && songSec >= pending.at) {
        const p = pending;
        pending = null;
        if (p.type === 'restart') {
          session.start();
          return session.frame();      // 새 기준 시각으로 다시 — 옛 시각으로 그리면 한 프레임 번쩍인다
        }
        pending = { type: 'done', at: Infinity };
        onClear?.({ counts: play.counts(), fails: play.state.fails, practice });
      }
      popups = popups.filter((p) => songSec - p.at < POPUP_LIFE);
      return snapshotAt(songSec);
    },

    activeSources: () => sources.size,
  };
  return session;
}
