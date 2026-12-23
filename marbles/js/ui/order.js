/* 순위 띠에 그릴 줄들(순수 데이터). */
import { MARBLES } from '../sim/roster.js';

/** 0.1초 단위에서 반올림한 m:ss.s */
export function formatTime(sec) {
  const t = Math.round(sec * 10), m = Math.floor(t / 600), r = t - m * 600;
  return `${m}:${String(Math.floor(r / 10)).padStart(2, '0')}.${r % 10}`;
}

const OUT_LABEL = { fell: '탈락', stuck: '멈춤', timeout: '시간 초과' };

export function orderRows(race, lastResult = null) {
  return race.order().map((id, rank) => {
    const m = race.marbles[id], info = MARBLES[id];
    const label = m.status === 'finished' ? formatTime(m.finishTime) : OUT_LABEL[m.status] ?? '';
    return {
      id, rank, name: info.name, color: info.color, status: m.status, label,
      points: lastResult ? lastResult.points[id] : null,
      total: lastResult ? lastResult.totals[id] : null,
    };
  });
}
