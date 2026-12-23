/* 오버레이 대화상자 셋. 전부 Promise라 main.js가 await로 흐름을 잇는다. (스펙 §5.5~5.6) */

import { fmt } from '../econ/format.js';
import { BUTTERFLY_BONUS } from '../econ/income.js';

export function createScreens(els) {
  let pending = null;

  function el(tag, cls = '', text = null) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== null) e.textContent = text;
    return e;
  }

  /** build(dialog, close)로 내용을 채우고, close(value)가 불리면 resolve.
   * 다른 대화상자가 열리면 기존 약속을 cancelValue로 해결한다. */
  function open(build, cancelValue, focusCancel = false) {
    return new Promise((resolve) => {
      els.dialog.replaceChildren();

      let handleEscape = null;

      const close = (v) => {
        els.overlay.hidden = true;
        els.dialog.replaceChildren();
        if (handleEscape) {
          document.removeEventListener('keydown', handleEscape);
        }
        pending = null;
        resolve(v);
      };

      if (pending) {
        pending.close(pending.cancelValue);
      }

      pending = { close, cancelValue };

      build(els.dialog, close);
      els.overlay.hidden = false;

      // Escape 키는 확인 대화상자에서만 (엔딩은 제외)
      if (cancelValue !== true) {
        handleEscape = (e) => {
          if (e.key === 'Escape') {
            close(cancelValue);
          }
        };
        document.addEventListener('keydown', handleEscape);
      }

      const buttonToFocus = focusCancel
        ? els.dialog.querySelector('button:not(.is-primary)') || els.dialog.querySelector('button')
        : (els.dialog.querySelector('button.is-primary') || els.dialog.querySelector('button'));
      if (buttonToFocus) buttonToFocus.focus();
    });
  }

  function actions(dialog, close, buttons) {
    const box = el('div', 'dialog__actions');
    for (const [label, value, primary] of buttons) {
      const b = el('button', primary ? 'is-primary' : '', label);
      b.type = 'button';
      b.addEventListener('click', () => close(value));
      box.appendChild(b);
    }
    dialog.appendChild(box);
  }

  function statsBlock(pairs) {
    const box = el('section', 'stats');
    for (const [k, v] of pairs) {
      const row = el('div');
      row.append(el('span', '', k), el('b', '', v));
      box.appendChild(row);
    }
    return box;
  }

  function confirmPrestige({ gained, prestiges, isEnding, runEarned }) {
    return open((d, close) => {
      d.appendChild(el('h2', '', isEnding ? '열 번째 나비효과' : `${prestiges + 1}번째 나비효과`));
      d.appendChild(el('p', '', `이번 판 누적 ${fmt(runEarned)} 카오스. 나비 ${gained}마리를 얻고(마리당 전체 수익 +${Math.round(BUTTERFLY_BONUS * 100)}%), 돈·업그레이드·그림은 처음으로 돌아갑니다.`));
      if (isEnding) d.appendChild(el('p', '', '열 번째 나비가 날아오르면 무슨 일이 일어날지는 아무도 모릅니다.'));
      actions(d, close, [['아직', false, false], ['나비효과 일으키기', true, true]]);
    }, false, true);   // 되돌릴 수 없는 버튼이 아니라 "아직"에 포커스: Enter 한 번에 판이 날아가지 않게
  }

  function showEnding(stats, playTimeText) {
    return open((d, close) => {
      d.appendChild(el('h2', '', '완전한 혼돈'));
      d.appendChild(el('p', '', '열 번째 나비가 날아오르자 진자는 더 이상 예측할 수 없는 곳으로 갔다. 연구소의 기록은 여기까지다.'));
      d.appendChild(statsBlock([
        ['총 카오스', fmt(stats.totalEarned)],
        ['총 플립', fmt(stats.flips)],
        ['판 그림', fmt(stats.paintings)],
        ['총 코인', fmt(stats.coins)],
        ['플레이 시간', playTimeText],
      ]));
      actions(d, close, [['자유 모드로 계속', true, true]]);
    }, true);
  }

  function confirmReset() {
    return open((d, close) => {
      d.appendChild(el('h2', '', '처음부터'));
      d.appendChild(el('p', '', '저장을 지우고 완전히 새로 시작합니다. 나비와 환생 횟수도 사라집니다.'));
      actions(d, close, [['취소', false, false], ['지우고 새로 시작', true, true]]);
    }, false, true);
  }

  return { confirmPrestige, showEnding, confirmReset };
}
