/* HUD (화면 좌표): 진행 바, 정확도, 실패 횟수, 카운트다운. */

import { accuracy } from '../game/judge.js';

const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

export function drawHud(g, level, snap, w, h, theme) {
  const last = level.tiles.length - 1;

  // 진행 바 + 체크포인트 눈금
  const x0 = 16, x1 = w - 16, y = 14;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(x0, y, x1 - x0, 4);
  g.fillStyle = '#e8e4ff';
  g.fillRect(x0, y, (x1 - x0) * (snap.pivot / last), 4);
  g.fillStyle = theme.accent;
  for (const c of snap.checkpoints) if (c > 0) g.fillRect(x0 + (x1 - x0) * (c / last) - 1, y - 3, 2, 10);

  g.font = `600 16px ${FONT}`;
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(232,228,255,0.85)';
  g.textAlign = 'right';
  g.fillText(`정확도 ${(accuracy(snap.counts) * 100).toFixed(2)}%`, w - 16, 28);
  g.textAlign = 'left';
  g.fillText(`실패 ${snap.fails}`, 16, 28);

  if (snap.countdown) {
    g.globalAlpha = 1 - 0.6 * snap.countdown.since;     // 카운트다운 박 기준 (정수 박이 아니어도 맞다)
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 96px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(String(snap.countdown.n), w / 2, h / 2 - 120);
    g.globalAlpha = 1;
  }
}
