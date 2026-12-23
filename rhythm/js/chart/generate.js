/* 길 생성기: 각도(=타이밍)는 그대로 두고 타일마다 회전 방향(spin)만 골라 길의 모양을 정한다.
   빔 탐색으로 겹침을 피하면서 트윌·방향·지그재그·붐빔 비용의 합이 가장 작은 길을 고른다. */

import { nextHeading, signedDeg } from './geometry.js';
import { LIMITS } from './validate.js';

export { checkDeltas, checkSpacing, LIMITS } from './validate.js';

const TWIRL = 1.0;       // 트윌 하나
const HEADING = 0.15;    // line: 목표 방향에서 180° 벗어나면 타일당
const ZIGZAG = 0.4;      // zigzag: 같은 쪽으로 두 번 꺾임
const CROWD = 0.25;      // 인덱스 3 이상 떨어진 타일이 가까이 붙음
const CROWD_DIST = 1.2;
const RAD = Math.PI / 180;

/**
 * items[i] = 타일 i → i+1 공전: { delta, sec(타일 i+1 정박), label, twirl: 'force'|'forbid'|null,
 *            twirlWeight, shape: 'line'|'zigzag'|'free', sectionStart, heading }
 * opts = { startHeading, startSpin, startSec, beam = 64 }
 * → spins (길이 n). 타일 i의 트윌 = spins[i] !== spins[i-1] (spins[-1] = startSpin)
 */
export function chooseSpins(items, opts) {
  const width = opts.beam ?? 64;
  let beam = [{
    spin: opts.startSpin, heading: opts.startHeading, x: 0, y: 0, sec: opts.startSec,
    cost: 0, turn: 0, target: opts.startHeading, parent: null,
  }];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const children = [];
    for (const st of beam) {
      for (const s of [st.spin, -st.spin]) {               // 유지가 먼저
        const twirl = s !== st.spin;
        if (it.twirl === 'force' && !twirl) continue;
        if (it.twirl === 'forbid' && twirl) continue;

        const h = nextHeading(st.heading, s, it.delta);
        const x = st.x + Math.cos(h * RAD), y = st.y + Math.sin(h * RAD);
        const target = it.sectionStart ? (it.heading ?? st.heading) : st.target;
        const turn = signedDeg(h - st.heading);

        let cost = st.cost;
        if (twirl && it.twirl !== 'force' && it.shape !== 'zigzag') cost += TWIRL * it.twirlWeight;
        if (it.shape === 'line') cost += HEADING * Math.abs(signedDeg(h - target)) / 180;
        if (it.shape === 'zigzag' && Math.abs(turn) > 1e-6 && Math.abs(st.turn) > 1e-6 && Math.sign(turn) === Math.sign(st.turn)) cost += ZIGZAG;

        // 부모 사슬: st = 타일 i(k=0), st.parent = 타일 i-1(k=1) … 인덱스 차이 1·2는 각도가 정하므로 건너뛴다
        let dead = false;
        let k = 0;
        for (let node = st; node && it.sec - node.sec <= LIMITS.windowSec; node = node.parent, k++) {
          if (k < LIMITS.minIndexGap - 1) continue;
          const d = Math.hypot(node.x - x, node.y - y);
          if (d < LIMITS.minDist) { dead = true; break; }
          if (d < CROWD_DIST) cost += CROWD;
        }
        if (dead) continue;

        children.push({ spin: s, heading: h, x, y, sec: it.sec, cost, turn, target, parent: st });
      }
    }
    if (children.length === 0) throw new Error(`길을 만들 수 없다: ${i + 1}번 타일 (${it.label}) — 겹침`);
    children.sort((a, b) => a.cost - b.cost);               // 안정 정렬: 같은 비용이면 넣은 순서
    beam = children.slice(0, width);
  }

  const spins = [];
  for (let node = beam[0]; node.parent; node = node.parent) spins.push(node.spin);
  return spins.reverse();
}
