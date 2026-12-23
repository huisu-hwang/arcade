/* 곡 → 초 단위 연주 일정표. 렌더러가 이것만 보고 소리를 만든다. */

export function buildSchedule(song) {
  const { tempo } = song;
  const out = [];
  for (const track of Object.values(song.tracks)) {
    for (const e of track.events) {
      const t = tempo.beatToSec(e.beat);
      const dur = tempo.beatToSec(e.beat + e.dur) - t;
      for (const midi of e.midi) out.push({ t, dur, inst: track.inst, midi, vel: track.vol });
    }
  }
  if (song.drums) {
    for (const e of song.drums.events) {
      out.push({ t: tempo.beatToSec(e.beat), dur: 0, inst: 'drum', drum: e.drum, vel: song.drums.vol * e.vel });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

export const songEndSec = (song) => song.tempo.beatToSec(song.lengthBeats);
