/* 타격: 서브스텝마다 판정(detectHits), 프레임 끝에 처리(resolveHits). */
import { TUNING } from '../tuning.js';
import { overlap } from '../physics/collide.js';
import { pointVelocity } from '../physics/body.js';
import { activeHits } from '../fighter/moves.js';
import { clamp, deg } from '../physics/vec.js';

const inflated = (shape, d) => ({ ...shape, r: shape.r + d });

/**
 * 열린 타격 창의 부위(반지름을 조금 부풀림)가 다른 파이터의 몸에 닿았는지 본다.
 * 대상마다 창 하나에서 한 번만 맞는다. 판정은 pending 배열에 쌓기만 한다.
 */
export function detectHits(fighters, pending) {
  const inflate = TUNING.hit.inflate;
  for (const atk of fighters) {
    if (atk.state !== 'move' || !atk.move) continue;
    for (const { index, hit } of activeHits(atk.move)) {
      const already = atk.move.hitSets[index];
      for (const partName of hit.parts) {
        const part = atk.parts[partName];
        const probe = { shape: inflated(part.shape, inflate), x: part.x, y: part.y, angle: part.angle };
        for (const tgt of fighters) {
          if (tgt === atk || already.has(tgt.id) || tgt.invulnT > 0) continue;
          for (const tp of tgt.partList) {
            const k = overlap(probe, tp);
            if (!k) continue;
            const va = pointVelocity(part, k.ax, k.ay), vb = pointVelocity(tp, k.bx, k.by);
            pending.push({
              attacker: atk, target: tgt, hit, part, targetPart: tp,
              x: (k.ax + k.bx) / 2, y: (k.ay + k.by) / 2, nx: k.nx, ny: k.ny,
              relSpeed: Math.hypot(va.x - vb.x, va.y - vb.y),
            });
            already.add(tgt.id);
            break;
          }
        }
      }
    }
  }
}

/** 넉백 속도 (m/s). p는 맞은 뒤의 %. */
export function knockbackSpeed(kb, percent, weight) {
  return (kb.base + (kb.growth * percent) / 100) / weight;
}

export function hitstopFrames(dmg) {
  const H = TUNING.hit;
  return Math.min(H.hitstopBase + Math.round(dmg * H.hitstopPerDmg), H.hitstopMax);
}

/**
 * 쌓인 타격을 처리한다: 피해, 넉백(맞은 몸 전체의 속도를 맞춤), 경직.
 * 반환: 이번 프레임의 히트스톱 프레임 수(가장 큰 값).
 */
export function resolveHits(pending, events) {
  const H = TUNING.hit;
  let stop = 0;
  for (const p of pending) {
    const { attacker: atk, target: tgt, hit } = p;
    const s = clamp(p.relSpeed / hit.vRef, H.speedMin, H.speedMax);
    const dmg = Math.round(hit.dmg * s * 10) / 10;
    tgt.percent = Math.min(999, Math.round((tgt.percent + dmg) * 10) / 10);
    const kbv = knockbackSpeed(hit.kb, tgt.percent, tgt.char.weight);

    // 방향: 기술 각도(바라보는 쪽 기준, 투사체는 날아가던 쪽)와 실제 접촉 법선을 섞는다
    const a = deg(hit.kb.angle);
    const face = p.dirSign ?? atk.facing;
    let dx = H.dirMove * face * Math.cos(a) + (1 - H.dirMove) * p.nx;
    let dy = H.dirMove * Math.sin(a) + (1 - H.dirMove) * p.ny;
    let l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    if (tgt.grounded && dy < H.groundMinY) {          // 땅에 선 대상은 떠오르게
      dy = H.groundMinY;
      dx = Math.sign(dx || face) * Math.sqrt(1 - dy * dy);
    }

    for (const b of tgt.partList) { b.vx = dx * kbv; b.vy = dy * kbv; }
    p.targetPart.vx += dx * kbv * H.partBonus;
    p.targetPart.vy += dy * kbv * H.partBonus;
    // 흐물: 팔다리는 제각각 휘청이고(결정론적인 값), 몸통은 맞은 방향 반대로 넘어간다
    tgt.partList.forEach((b, i) => { b.w += H.flail * kbv * Math.sin(i * 12.9898 + tgt.percent * 78.233); });
    const tumble = -Math.sign(dx || face) * H.tumble * kbv;
    tgt.parts.chest.w += tumble;
    tgt.parts.pelvis.w += tumble;
    tgt.stun(H.stunBase + H.stunPerKb * kbv);

    const hs = hitstopFrames(dmg);
    stop = Math.max(stop, hs);
    events.push({
      type: 'hit', attacker: atk.id, target: tgt.id, x: p.x, y: p.y,
      dmg, kbv, percent: tgt.percent, hitstop: hs, dirX: dx, dirY: dy,
    });
  }
  return stop;
}
