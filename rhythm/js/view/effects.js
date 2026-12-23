/* 타격 효과: 파문(월드 좌표)과 판정 글자(화면 좌표). */

import { LABEL } from '../game/judge.js';
import { worldToScreen } from './camera.js';

export const JUDGE_COLOR = {
  perfect: '#6dff8a',
  earlyNear: '#c6ff6d', lateNear: '#c6ff6d',
  early: '#ffb347', late: '#ffb347',
  tooEarly: '#ff5d5d', miss: '#ff5d5d',
};

const RIPPLE_SEC = 0.35;
const TEXT_SEC = 0.6;

export function drawRipples(g, level, snap) {
  for (const p of snap.popups) {
    if (p.kind === 'tooEarly' || p.kind === 'miss') continue;
    const k = (snap.songSec - p.at) / RIPPLE_SEC;
    if (k < 0 || k > 1) continue;
    const t = level.tiles[p.tile];
    g.globalAlpha = 1 - k;
    g.strokeStyle = JUDGE_COLOR[p.kind];
    g.lineWidth = 0.05;
    g.beginPath();
    g.arc(t.x, t.y, 0.9 * k + 0.05, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** 화면 변환(dpr만 곱한 상태)에서 부른다. m = viewTransform(...) */
export function drawJudgeTexts(g, level, snap, m) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 20px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  for (const p of snap.popups) {
    const k = (snap.songSec - p.at) / TEXT_SEC;
    if (k < 0 || k > 1) continue;
    const t = level.tiles[p.tile];
    const [sx, sy] = worldToScreen(m, t.x, t.y);
    g.globalAlpha = 1 - k;
    g.fillStyle = JUDGE_COLOR[p.kind];
    g.fillText(LABEL[p.kind], sx, sy - 44 - 24 * k);
  }
  g.globalAlpha = 1;
}
