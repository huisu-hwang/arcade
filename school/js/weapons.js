/* 공격이 알아서 나가는 부분. 조준도, 발사도 플레이어가 하지 않는다.
 * 주무기 하나 + 판에서 주운 학용품들이 각자 자기 쿨타임으로 돈다. */

import { TAU, rand, dist2, compact, clamp } from './core.js';
import { WEAPON_BY_ID, KIT_BY_ID } from './skills.js';
import { ARENA, spawnProj, spawnHazard, damageEnemy, damageArea, damageArc, nearestEnemy, randomEnemies } from './world.js';
import { cooldown } from './stats.js';
import { burst, ring, shake } from './fx.js';

const hasKit = (g, id) => (g.skills[id] || 0) > 0;
const kitPar = (g, id) => KIT_BY_ID[id].lv[g.skills[id] - 1];
const up = (g, id) => g.skills[id] || 0;
/** 그 물건이 각성했는가. Lv.5를 찍어야만 열리는 판이 다른 강화다. */
const aw = (g, id) => !!g.skills['awake_' + id];

export function updateWeapons(g, dt) {
  g.blades.length = 0;
  updateMain(g, dt);
  updateKits(g, dt);
}

/* ══ 주무기 ══ */

function updateMain(g, dt) {
  const def = WEAPON_BY_ID[g.mainWeapon];
  if (!def) return;
  const lv = g.skills[def.id] || 0;
  if (!lv) return;
  const k = def.lv[lv - 1];
  const p = g.player, st = g.stats;

  if (def.fire === 'shot') {
    g.cd.main = (g.cd.main || 0) - dt;
    if (g.cd.main > 0) return;
    const t = nearestEnemy(g, p.x, p.y, 640);
    if (!t) { g.cd.main = 0.12; return; }

    const A = aw(g, 'sharp');                        // 각성 · 연필깎이
    const auto = up(g, 'sharpAuto');                 // 자동 샤프 — 간격 단축
    g.cd.main = cooldown(g, k.cd * (1 - 0.10 * auto) * (A ? 0.7 : 1));

    const dmg = k.dmg * st.power * (1 + 0.20 * up(g, 'sharpThick'));   // 0.9mm 심
    const n = k.n + (A ? 3 : 0);
    const pierce = k.pierce + (A ? 3 : 0);
    const base = Math.atan2(t.y - p.y, t.x - p.x);
    const dirs = up(g, 'sharpBoth') ? [base, base + Math.PI] : [base];  // 양손 샤프

    for (const d of dirs) {
      for (let i = 0; i < n; i++) {
        const a = d + (i - (n - 1) / 2) * 0.11;
        spawnProj(g, {
          x: p.x, y: p.y, vx: Math.cos(a) * k.spd, vy: Math.sin(a) * k.spd,
          r: 3.4 * st.size, dmg, pierce,
          col: def.col, kind: 'sharp', life: 1.5,
        });
      }
    }
    return;
  }

  if (def.fire === 'chain') {
    g.cd.main = (g.cd.main || 0) - dt;
    if (g.cd.main > 0) return;
    const t = nearestEnemy(g, p.x, p.y, 420);
    if (!t) { g.cd.main = 0.12; return; }
    g.cd.main = cooldown(g, k.cd);
    chain(g, def, k, t);
    // 각성 · 고무줄 다발 — 두 번째 가닥은 다른 책에서 시작한다
    if (aw(g, 'rubber')) {
      let second = null, bd = 420 * 420;
      for (const e of g.enemies) {
        if (e.dead || e === t) continue;
        const d = dist2(p.x, p.y, e.x, e.y);
        if (d < bd) { bd = d; second = e; }
      }
      if (second) chain(g, def, k, second);
    }
    return;
  }

  // 휘두르는 주무기 (볼펜 · 30cm 자)
  g.cd.main = (g.cd.main || 0) - dt;
  if (g.cd.main <= 0) {
    const bigRuler = def.id === 'ruler' && aw(g, 'ruler');    // 각성 · 1m 자
    const reach = k.range * st.size * (bigRuler ? 1.6 : 1);
    const t = nearestEnemy(g, p.x, p.y, reach + 110);
    if (t) {
      g.cd.main = cooldown(g, k.cd * (bigRuler ? 0.9 : 1));
      const ang = Math.atan2(t.y - p.y, t.x - p.x);
      const extra = def.id === 'pen' ? up(g, 'penClick') : 0;         // 딸깍딸깍 — 덧타
      for (let i = 0; i <= extra; i++) {
        g.swingQueue.push({ t: i * 0.09, ang, mul: i === 0 ? 1 : 0.7 });
      }
    } else g.cd.main = 0.1;
  }

  for (let i = g.swingQueue.length - 1; i >= 0; i--) {
    const s = g.swingQueue[i];
    s.t -= dt;
    if (s.t > 0) continue;
    g.swingQueue.splice(i, 1);
    swing(g, def, k, s.ang, s.mul);
  }
}

/** 한 번 휘두르기. 어느 방향으로 몇 번 나가는지는 전용 강화가 정한다. */
function swing(g, def, k, ang, mul) {
  const p = g.player, st = g.stats;
  const bigRuler = def.id === 'ruler' && aw(g, 'ruler');      // 각성 · 1m 자
  const range = k.range * st.size * (bigRuler ? 1.6 : 1);
  const arc = bigRuler ? TAU : k.arc;                          // 사방 전체

  const dirs = [{ a: ang, m: 1 }];
  if (def.id === 'pen') {
    const back = up(g, 'penBack');                                   // 뒤돌려 긋기
    if (back) dirs.push({ a: ang + Math.PI, m: [0.6, 0.8, 1][back - 1] });
  } else if (def.id === 'ruler') {
    if (up(g, 'rulerTri')) {                                         // 삼각자
      dirs.push({ a: ang + 1.9, m: 1 }, { a: ang - 1.9, m: 1 });
    }
  }

  const steel = def.id === 'ruler' ? up(g, 'rulerSteel') : 0;        // 철자
  const dmg = k.dmg * st.power * mul * (1 + 0.25 * steel);
  const stun = def.id === 'ruler' ? 0.2 * up(g, 'rulerSmack') : 0;   // 후려치기
  const ink = def.id === 'pen' ? up(g, 'penInk') : 0;                // 잉크 번짐

  for (const d of dirs) {
    const hit = damageArc(g, p.x, p.y, d.a, arc, range, dmg * d.m, {
      knock: k.knock, stun: stun || undefined,
    });
    g.swings.push({ x: p.x, y: p.y, ang: d.a, arc, range, col: def.col, t: 0, life: 0.18, dead: false });
    if (hit) burst(g, p.x + Math.cos(d.a) * range * 0.7, p.y + Math.sin(d.a) * range * 0.7, def.col, 4, 130, 0.24);
    if (hit && def.id === 'ruler') shake(g, 1.6);

    // 각성 · 만년필 — 그을 때마다 잉크 칼날이 날아간다
    if (def.id === 'pen' && aw(g, 'pen')) {
      spawnProj(g, {
        x: p.x, y: p.y, vx: Math.cos(d.a) * 520, vy: Math.sin(d.a) * 520,
        r: 7 * st.size, dmg: dmg * d.m, pierce: 6,
        col: '#1d4ed8', kind: 'ink', life: 1.2,
      });
    }
    if (ink) {
      spawnHazard(g, {
        x: clamp(p.x + Math.cos(d.a) * range * 0.55, 20, ARENA.w - 20),
        y: clamp(p.y + Math.sin(d.a) * range * 0.55, 20, ARENA.h - 20),
        r: range * 0.5, dmg: [8, 13, 19][ink - 1] * 0.4 * st.power,
        kind: 'field', tick: 0.4, life: 3, col: 'rgba(29,78,216,.24)',
      });
    }
  }
}

/** 고무줄 한 번 튕기기. 맞은 책에서 아직 안 맞은 가장 가까운 책으로 넘어가고, 넘어갈 때마다 조금씩 약해진다. */
function chain(g, def, k, first) {
  const p = g.player, st = g.stats;
  const jumps = k.jumps + up(g, 'rubberMore') + (aw(g, 'rubber') ? 2 : 0);   // 두 겹 고무줄
  const range = k.range * st.size;
  let dmg = k.dmg * st.power * (1 + 0.20 * up(g, 'rubberTight'));            // 팽팽하게
  const stun = up(g, 'rubberSnap') ? 0.4 : 0;                                // 노란 고무줄

  const hit = new Set();
  let fx = p.x, fy = p.y, cur = first;
  for (let i = 0; i <= jumps && cur; i++) {
    hit.add(cur);
    g.zaps.push({ x1: fx, y1: fy, x2: cur.x, y2: cur.y, col: def.col, t: 0, life: 0.18, dead: false });
    damageEnemy(g, cur, dmg, { knock: 40, fromX: fx, fromY: fy, stun: stun || undefined });
    fx = cur.x; fy = cur.y;          // 죽었어도 그 자리에서 다음 책으로 튄다
    dmg *= 0.88;

    let best = null, bd = range * range;
    const list = g.grid.query(fx, fy, range, g._q);
    for (let j = 0; j < list.length; j++) {
      const e = list[j];
      if (e.dead || hit.has(e)) continue;
      const d = dist2(fx, fy, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    cur = best;
  }
}

/** 휘두른 자국과 고무줄 자국은 잠깐 보였다 사라진다. */
export function updateSwings(g, dt) {
  for (const s of g.swings) { s.t += dt; if (s.t >= s.life) s.dead = true; }
  compact(g.swings);
  for (const z of g.zaps) { z.t += dt; if (z.t >= z.life) z.dead = true; }
  compact(g.zaps);
}

/* ══ 학용품 ══ */

function updateKits(g, dt) {
  const p = g.player;
  const st = g.stats;

  /* 컴퍼스 회전 — 계속 돌고 있으니 쿨타임이 없다 */
  if (hasKit(g, 'compass')) {
    const k = kitPar(g, 'compass');
    const A = aw(g, 'compass');                       // 각성 · 자석 컴퍼스
    g.orbitAng = (g.orbitAng || 0) + k.rot * (A ? 1.3 : 1) * dt;
    const rad = k.rad * st.size;
    const dmg = k.dmg * st.power;
    // 각성하면 안쪽에 한 겹이 더 생겨 반대로 돈다. 궤도를 넓히면 붙은 놈을 놓쳐서 이쪽이 낫다.
    const rings = A ? [{ r: rad, d: 1 }, { r: rad * 0.55, d: -1 }] : [{ r: rad, d: 1 }];
    const br = 13 * st.size;
    for (const ring of rings) {
      for (let i = 0; i < k.n; i++) {
        const a = g.orbitAng * ring.d + (TAU / k.n) * i;
        const bx = p.x + Math.cos(a) * ring.r, by = p.y + Math.sin(a) * ring.r;
        g.blades.push({ x: bx, y: by, r: br });   // 날아오는 낱장을 여기서 쳐낸다
        const list = g.grid.query(bx, by, br + 30, g._q);
        for (const e of list) {
          if (e.dead || e.orbCd > 0) continue;
          const rr = br + e.r;
          if (dist2(bx, by, e.x, e.y) <= rr * rr) {
            e.orbCd = 0.34;
            damageEnemy(g, e, dmg, { knock: 90, fromX: p.x, fromY: p.y });
          }
        }
      }
    }
  }

  /* 지우개 튕기기 — 벽에 맞고 돌아온다 */
  if (hasKit(g, 'eraser')) {
    const k = kitPar(g, 'eraser');
    g.cd.eraser = (g.cd.eraser || 0) - dt;
    if (g.cd.eraser <= 0) {
      g.cd.eraser = cooldown(g, k.cd);
      const A = aw(g, 'eraser');                      // 각성 · 왕지우개
      const n = k.n + (A ? 2 : 0);
      const t = nearestEnemy(g, p.x, p.y, 800);
      const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : rand(TAU);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.6;
        spawnProj(g, {
          x: p.x, y: p.y, vx: Math.cos(a) * k.spd, vy: Math.sin(a) * k.spd,
          r: 9 * st.size * (A ? 1.8 : 1), dmg: k.dmg * st.power * (A ? 1.3 : 1),
          pierce: 999, bounce: A ? 20 : k.bounce,
          col: '#dd4736', kind: 'eraser', life: A ? 13 : 9,
        });
      }
    }
  }

  /* 칠판지우개 낙하 — 머리 위에서 떨어진다 */
  if (hasKit(g, 'duster')) {
    const k = kitPar(g, 'duster');
    g.cd.duster = (g.cd.duster || 0) - dt;
    if (g.cd.duster <= 0) {
      const A = aw(g, 'duster');                      // 각성 · 칠판 통째로
      const targets = randomEnemies(g, k.n * (A ? 2 : 1), 620);
      if (targets.length) {
        g.cd.duster = cooldown(g, k.cd);
        for (const t of targets) {
          spawnHazard(g, {
            x: t.x, y: t.y, r: k.aoe * st.size * (A ? 1.15 : 1), dmg: k.dmg * st.power,
            kind: 'drop', life: 0.42, col: '#7a5ac4', dust: A,
          });
        }
      } else g.cd.duster = 0.2;
    }
  }

  /* 몰래 듣는 이어폰 — 가만히 있어도 주변이 깎인다 */
  if (hasKit(g, 'earphone')) {
    const k = kitPar(g, 'earphone');
    const tick = 0.35;
    g.auraAcc += dt;
    if (g.auraAcc >= tick) {
      g.auraAcc -= tick;
      const A = aw(g, 'earphone');                    // 각성 · 스피커
      const r = k.rad * st.size * (A ? 1.6 : 1);
      damageArea(g, p.x, p.y, r, k.dps * tick * st.power * (A ? 1.4 : 1),
        { quiet: true, knock: A ? 70 : 0 });
      ring(g, p.x, p.y, A ? 'rgba(63,157,106,.8)' : 'rgba(63,157,106,.55)', r * 0.72, r, 0.34);
    }
  }

  /* 물건 흘리기 — 깔아두고 기다린다 */
  if (hasKit(g, 'tack')) {
    const k = kitPar(g, 'tack');
    g.cd.tack = (g.cd.tack || 0) - dt;
    if (g.cd.tack <= 0) {
      const A = aw(g, 'tack');                        // 각성 · 사물함 엎기
      g.cd.tack = cooldown(g, k.cd);
      for (let i = 0; i < k.n * (A ? 2 : 1); i++) {
        const a = rand(TAU), d = rand(30, A ? 170 : 130);
        spawnHazard(g, {
          x: clamp(p.x + Math.cos(a) * d, 20, ARENA.w - 20),
          y: clamp(p.y + Math.sin(a) * d, 20, ARENA.h - 20),
          r: k.aoe * st.size * (A ? 1.3 : 1), dmg: k.dmg * st.power,
          kind: 'mine', life: 14, arm: 0.35, col: '#c9711f',
          stun: A ? 1.5 : 0.7,
        });
      }
    }
  }
}

/* ══ 날아다니는 것들 ══ */

export function updateProjectiles(g, dt) {
  for (const p of g.proj) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt;
    p.spin += dt * 12;

    if (p.bounce > 0) {
      if (p.x < p.r) { p.x = p.r; p.vx = -p.vx; p.bounce--; }
      else if (p.x > ARENA.w - p.r) { p.x = ARENA.w - p.r; p.vx = -p.vx; p.bounce--; }
      if (p.y < p.r) { p.y = p.r; p.vy = -p.vy; p.bounce--; }
      else if (p.y > ARENA.h - p.r) { p.y = ARENA.h - p.r; p.vy = -p.vy; p.bounce--; }
      if (p.bounce <= 0) p.life = Math.min(p.life, 0.5);
    } else if (p.x < -40 || p.y < -40 || p.x > ARENA.w + 40 || p.y > ARENA.h + 40) {
      p.dead = true;
    }

    if (p.life <= 0) { p.dead = true; continue; }

    const list = g.grid.query(p.x, p.y, p.r + 34, g._q);
    for (const e of list) {
      if (e.dead) continue;
      if (p.hit && p.hit.has(e)) continue;
      const rr = p.r + e.r;
      if (dist2(p.x, p.y, e.x, e.y) > rr * rr) continue;

      damageEnemy(g, e, p.dmg, { knock: p.kind === 'eraser' ? 130 : 45, fromX: p.x, fromY: p.y });
      burst(g, p.x, p.y, p.col, 3, 90, 0.25);

      if (p.pierce >= 999) {
        // 지우개는 같은 책을 잠깐 못 때린다. 안 그러면 붙어서 즉사시킨다.
        if (!p.hit) p.hit = new Set();
        p.hit.add(e);
        if (!p.reHit) p.reHit = [];
        p.reHit.push({ e, t: 0.4 });
      } else if (p.pierce > 0) {
        if (!p.hit) p.hit = new Set();
        p.hit.add(e);
        p.pierce--;
      } else { p.dead = true; break; }
    }
  }
  compact(g.proj);
}

/** 지우개가 같은 책을 다시 때릴 수 있게 0.4초 뒤에 명단에서 지운다. */
export function updateProjHitMemory(g, dt) {
  for (const p of g.proj) {
    if (!p.reHit) continue;
    for (let i = p.reHit.length - 1; i >= 0; i--) {
      p.reHit[i].t -= dt;
      if (p.reHit[i].t <= 0) { p.hit.delete(p.reHit[i].e); p.reHit.splice(i, 1); }
    }
  }
}

/* ══ 바닥에 깔린 것들 ══ */

export function updateHazards(g, dt) {
  for (const h of g.hazards) {
    h.t += dt;

    if (h.kind === 'drop') {
      if (h.t >= h.life) {
        h.dead = true;
        damageArea(g, h.x, h.y, h.r, h.dmg, { knock: 110 });
        burst(g, h.x, h.y, '#e8e2f5', 16, 200, 0.5);
        ring(g, h.x, h.y, 'rgba(122,90,196,.6)', 8, h.r, 0.3);
        shake(g, 3);
        if (h.dust) {                                 // 각성 · 칠판 통째로
          spawnHazard(g, {
            x: h.x, y: h.y, r: h.r * 0.85, dmg: h.dmg * 0.10,
            kind: 'field', tick: 0.4, life: 3, col: 'rgba(122,90,196,.22)',
          });
        }
      }
      continue;
    }

    if (h.kind === 'mine') {
      if (h.t >= h.life) { h.dead = true; continue; }
      if (h.t < h.arm) continue;
      const list = g.grid.query(h.x, h.y, 26, g._q);
      for (const e of list) {
        if (e.dead) continue;
        const rr = 12 + e.r;
        if (dist2(h.x, h.y, e.x, e.y) <= rr * rr) {
          h.dead = true;
          // 걸린 김에 잠깐 넘어진다 — 이 학용품의 진짜 값어치는 이쪽이다
          damageArea(g, h.x, h.y, h.r, h.dmg, { knock: 150, stun: h.stun || 0.7 });
          burst(g, h.x, h.y, '#c9711f', 12, 210, 0.4);
          ring(g, h.x, h.y, 'rgba(201,113,31,.6)', 6, h.r, 0.26);
          shake(g, 2.5);
          break;
        }
      }
      continue;
    }

    // field — 밟고 있는 동안 계속 깎인다 (잉크, 미술부 물감, 백과사전 연설)
    if (h.t >= h.life) { h.dead = true; continue; }
    h.acc += dt;
    if (h.acc >= h.tick) {
      h.acc -= h.tick;
      if (h.foe) {
        const p = g.player;
        const rr = h.r + p.r;
        if (dist2(h.x, h.y, p.x, p.y) <= rr * rr) g.hurtQueue.push(h.dmg);
      } else {
        damageArea(g, h.x, h.y, h.r, h.dmg, { quiet: true });
      }
    }
  }
  compact(g.hazards);
}
