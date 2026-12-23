/* 쫓아오는 것들. 전부 책이다. 눈이 달렸고, 뒤뚱대며 걸어온다. */

import { TAU, rand, dist2, compact, clamp } from './core.js';
import { ARENA, spawnHazard } from './world.js';
import { burst, ring, shake } from './fx.js';

export const BOOKS = {
  korean:  { id: 'korean',  name: '국어 교과서', hp: 12,  spd: 52, dmg: 9,  r: 15, col: '#c05a3e', page: '#f6efdf' },
  music:   { id: 'music',   name: '음악 교과서', hp: 7,   spd: 88, dmg: 6,  r: 11, col: '#b8579b', page: '#f6efdf' },
  gym:     { id: 'gym',     name: '체육 교과서', hp: 10,  spd: 74, dmg: 11, r: 14, col: '#2f7d5a', page: '#f6efdf', dash: true },
  math:    { id: 'math',    name: '수학 교과서', hp: 15,  spd: 38, dmg: 9,  r: 15, col: '#3d6ea8', page: '#f6efdf', ranged: true },
  sci:     { id: 'sci',     name: '과학 교과서', hp: 18,  spd: 60, dmg: 14, r: 16, col: '#1f7d86', page: '#f6efdf', boom: true },
  dict:    { id: 'dict',    name: '영어 사전',   hp: 58,  spd: 31, dmg: 18, r: 22, col: '#5b4636', page: '#efe6cd' },
  // ── 보스 — 5교시마다 돌아가며 나온다. hint는 등장할 때 띄우는 한 줄 공략 ──
  encyclo:     { id: 'encyclo',     name: '백과사전',     ico: '📕', hp: 430, spd: 33, dmg: 24, r: 34, col: '#8a1f2e', page: '#f2e6c6', boss: true,
                 hint: '펼쳐 읽는 빨간 자리 밖으로 피해' },
  workbook:    { id: 'workbook',    name: '수학 익힘책',   ico: '📘', hp: 380, spd: 26, dmg: 20, r: 34, col: '#24507a', page: '#eef3f8', boss: true,
                 hint: '사방으로 낱장을 뿌린다 — 컴퍼스가 막아 준다' },
  problembook: { id: 'problembook', name: '두꺼운 문제집', ico: '📙', hp: 460, spd: 30, dmg: 30, r: 36, col: '#d4691e', page: '#f6efdf', boss: true,
                 hint: '빨간 줄이 그어지면 옆으로 비켜' },
  yearbook:    { id: 'yearbook',    name: '졸업 앨범',     ico: '📓', hp: 400, spd: 32, dmg: 22, r: 36, col: '#2b2b2b', page: '#efe6cd', boss: true,
                 hint: '쓰러지면 반으로 갈라진다 — 둘 다 잡아야 끝' },
  yearbookHalf:{ id: 'yearbookHalf', name: '반쪽 앨범',    ico: '📓', hp: 1,   spd: 46, dmg: 16, r: 24, col: '#2b2b2b', page: '#efe6cd', boss: true,
                 loot: 4 },
};

// 수학 교과서는 낱장을 던지는 유일한 녀석이라, 많이 나오면 화면이 낱장으로 덮인다.
// 비중을 크게 줄이고 그 자리를 음악·과학 교과서로 채웠다.
const UNLOCK = [
  { at: 1, def: BOOKS.korean, w: 5.0 },
  { at: 2, def: BOOKS.music,  w: 3.2 },
  { at: 3, def: BOOKS.gym,    w: 3.0 },
  { at: 5, def: BOOKS.math,   w: 1.1 },
  { at: 6, def: BOOKS.sci,    w: 2.0 },
  { at: 8, def: BOOKS.dict,   w: 1.2 },
];

const ALIVE_CAP = 240;

function scale(wave) {
  return {
    hp: 1 + (wave - 1) * 0.22,
    spd: Math.min(1.55, 1 + (wave - 1) * 0.013),
    dmg: 1 + (wave - 1) * 0.08,
  };
}

function make(g, def, x, y) {
  const s = scale(g.wave);
  const hp = def.hp * s.hp * (def.boss ? 1 + (g.wave / 5 - 1) * 0.35 : 1);
  return {
    def, x, y, vx: 0, vy: 0, kx: 0, ky: 0,
    r: def.r, hp, maxHp: hp,
    spd: def.spd * s.spd, dmg: def.dmg * s.dmg,
    stun: 0, flash: 0, orbCd: 0, atkCd: rand(0.4, 2.2),
    dashT: 0, dashCd: rand(1, 3), phase: rand(TAU), skill: rand(3, 6),
    dead: false,
  };
}

/** 화면 밖, 그러나 학교 안쪽에 세운다. */
function edgeSpot(g, view) {
  const p = g.player;
  const d = Math.max(view.w, view.h) * 0.62 + 70;
  for (let i = 0; i < 12; i++) {
    const a = rand(TAU);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x > 30 && y > 30 && x < ARENA.w - 30 && y < ARENA.h - 30) return { x, y };
  }
  return {
    x: clamp(p.x + rand(-1, 1) * d, 30, ARENA.w - 30),
    y: clamp(p.y + rand(-1, 1) * d, 30, ARENA.h - 30),
  };
}

/** 두꺼운 문제집 돌진 — 예고선도 이 값으로 길이를 잰다 */
export const CHARGE = { aim: 0.85, time: 0.55, mul: 11 };

// 5교시 백과사전 → 10교시 수학 익힘책 → 15교시 두꺼운 문제집 → 20교시 졸업 앨범 → 다시 처음
const ROTATION = [BOOKS.encyclo, BOOKS.workbook, BOOKS.problembook, BOOKS.yearbook];
export const bossFor = (wave) => ROTATION[(Math.floor(wave / 5) - 1) % ROTATION.length];
export const bossCount = (wave) => 1 + Math.floor(wave / 20);

/** 이번 교시의 보스를 세우고, 무엇이 나왔는지 돌려준다 — 등장 안내에 쓴다. */
export function spawnBoss(g, view) {
  const def = bossFor(g.wave);
  const n = bossCount(g.wave);
  for (let i = 0; i < n; i++) {
    const s = edgeSpot(g, view);
    g.enemies.push(make(g, def, s.x, s.y));
    ring(g, s.x, s.y, 'rgba(138,31,46,.7)', 10, 130, 0.6);
  }
  shake(g, 9);
  return { def, n };
}

/* ── 보스마다 다른 수 ── */

/** 졸업 앨범이 쓰러지면 반쪽 둘로 갈라진다. world.js의 damageEnemy가 부른다. */
BOOKS.yearbook.onDeath = (g, e) => {
  for (const side of [-1, 1]) {
    const h = make(g, BOOKS.yearbookHalf, clamp(e.x + side * 34, 30, ARENA.w - 30), e.y);
    h.hp = h.maxHp = e.maxHp * 0.32;
    h.kx = side * 260;                       // 양옆으로 튕겨 나가며 갈라진다
    g.enemies.push(h);
  }
  ring(g, e.x, e.y, 'rgba(224,178,60,.8)', 10, 120, 0.45);
};

function bossSkill(e, g) {
  switch (e.def.id) {
    case 'encyclo': {
      e.skill = rand(5.5, 8);
      // 펼쳐 읽기 — 글자가 쏟아져 바닥에 오래 남는다
      spawnHazard(g, {
        x: e.x, y: e.y, r: 150, dmg: e.dmg * 0.45, kind: 'field',
        life: 6, tick: 0.5, col: 'rgba(138,31,46,.22)', foe: true,
      });
      ring(g, e.x, e.y, 'rgba(138,31,46,.7)', 12, 160, 0.5);
      // 낱장이 떨어져 나와 교과서가 된다
      for (let i = 0; i < 4; i++) {
        const a = rand(TAU);
        g.enemies.push(make(g, BOOKS.korean, e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70));
      }
      shake(g, 5);
      break;
    }
    case 'workbook': {
      e.skill = rand(3.2, 4.4);
      // 문제지 뿌리기 — 열두 장이 사방으로. 틈은 매번 다른 곳에 난다
      const n = 12, off = rand(TAU);
      for (let i = 0; i < n; i++) {
        const a = off + (TAU / n) * i;
        g.eproj.push({
          x: e.x, y: e.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
          r: 7, dmg: e.dmg * 0.45, life: 4, spin: rand(TAU), dead: false,
        });
      }
      ring(g, e.x, e.y, 'rgba(36,80,122,.7)', 10, 90, 0.35);
      break;
    }
    case 'yearbook': {
      e.skill = rand(5.5, 7);
      // 동창 호출 — 음악 교과서 다섯 권이 둘러싸며 나온다
      for (let i = 0; i < 5; i++) {
        const a = (TAU / 5) * i + rand(0.4);
        g.enemies.push(make(g, BOOKS.music, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80));
      }
      ring(g, e.x, e.y, 'rgba(224,178,60,.7)', 12, 110, 0.45);
      break;
    }
    default:
      e.skill = 99;
  }
}

export function updateSpawner(g, dt, view) {
  if (g.enemies.length >= ALIVE_CAP) return;
  const rate = Math.min(8.5, 0.85 + g.wave * 0.30);
  g.spawnAcc += rate * dt;

  const table = UNLOCK.filter((u) => g.wave >= u.at);
  let total = 0;
  for (const u of table) total += u.w;

  while (g.spawnAcc >= 1 && g.enemies.length < ALIVE_CAP) {
    g.spawnAcc -= 1;
    let r = rand(total), def = table[0].def;
    for (const u of table) { r -= u.w; if (r <= 0) { def = u.def; break; } }
    const s = edgeSpot(g, view);
    g.enemies.push(make(g, def, s.x, s.y));
  }
}

export function updateEnemies(g, dt) {
  const p = g.player;

  g.grid.clear();
  for (const e of g.enemies) if (!e.dead) g.grid.insert(e);

  for (const e of g.enemies) {
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.orbCd > 0) e.orbCd -= dt;

    // 반장이 주의를 끌거나, 컴퓨터부가 얼리거나, 흘린 물건에 걸리면 멈춘다
    if (e.stun > 0) {
      e.stun -= dt;
      e.x += e.kx * dt; e.y += e.ky * dt;
      e.kx *= 0.86; e.ky *= 0.86;
      // 기절한 채로 밴드부·자에 맞으면 벽 밖까지 밀려났다. 여기서도 학교 안에 붙잡아 둔다.
      e.x = clamp(e.x, e.r, ARENA.w - e.r);
      e.y = clamp(e.y, e.r, ARENA.h - e.r);
      continue;
    }

    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    let sp = e.spd;

    if (e.def.dash) {
      e.dashCd -= dt;
      if (e.dashT > 0) { e.dashT -= dt; sp = e.spd * 3.1; }
      else if (e.dashCd <= 0 && d < 340) { e.dashT = 0.34; e.dashCd = rand(1.8, 3.2); }
    }

    if (e.def.ranged) {
      // 적당히 떨어져서 낱장을 뜯어 던진다
      if (d < 260) sp = -e.spd * 0.7;
      else if (d < 330) sp = 0;
      e.atkCd -= dt;
      if (e.atkCd <= 0 && d < 520) {
        e.atkCd = rand(3.0, 4.2);            // 예전엔 1.8~2.6초였다. 너무 자주 날아왔다.
        const a = Math.atan2(dy, dx);
        g.eproj.push({
          x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
          r: 6, dmg: e.dmg * 0.6, life: 3, spin: 0, dead: false,
        });
      }
    }

    let dirX = dx / d, dirY = dy / d;

    if (e.def.id === 'problembook') {
      // 두꺼운 문제집 — 노려보고(빨간 줄) → 그 방향으로 들이받는다. 노린 뒤엔 방향을 안 바꾼다.
      if (e.mode === 'aim') {
        sp = 0;
        e.aimT -= dt;
        if (e.aimT <= 0) { e.mode = 'charge'; e.chargeT = CHARGE.time; shake(g, 3); }
      } else if (e.mode === 'charge') {
        sp = e.spd * CHARGE.mul;
        dirX = Math.cos(e.aimAng); dirY = Math.sin(e.aimAng);
        e.chargeT -= dt;
        if (e.chargeT <= 0) { e.mode = null; e.skill = rand(3.2, 4.6); }
      } else {
        e.skill -= dt;
        if (e.skill <= 0) { e.mode = 'aim'; e.aimT = CHARGE.aim; e.aimAng = Math.atan2(dy, dx); }
      }
    } else if (e.def.boss) {
      e.skill -= dt;
      if (e.skill <= 0) bossSkill(e, g);
    }

    e.x += dirX * sp * dt + e.kx * dt;
    e.y += dirY * sp * dt + e.ky * dt;
    e.kx *= 0.86; e.ky *= 0.86;

    // 서로 겹쳐서 한 덩어리가 되는 걸 막는다
    const near = g.grid.query(e.x, e.y, e.r + 26, g._q);
    for (let i = 0; i < near.length; i++) {
      const o = near[i];
      if (o === e || o.dead) continue;
      const ox = e.x - o.x, oy = e.y - o.y;
      const dd = ox * ox + oy * oy;
      const rr = e.r + o.r;
      if (dd > 0.01 && dd < rr * rr) {
        const l = Math.sqrt(dd);
        const push = ((rr - l) / l) * 0.5;
        e.x += ox * push; e.y += oy * push;
      }
    }

    e.x = clamp(e.x, e.r, ARENA.w - e.r);
    e.y = clamp(e.y, e.r, ARENA.h - e.r);

    // 닿으면 모서리에 찍힌다
    const rr = e.r + p.r;
    if (dist2(e.x, e.y, p.x, p.y) < rr * rr) g.hurtQueue.push(e.dmg);
  }

  compact(g.enemies);
}

export function updateEnemyProjectiles(g, dt) {
  const p = g.player;
  for (const q of g.eproj) {
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.life -= dt; q.spin += dt * 9;
    if (q.life <= 0 || q.x < -30 || q.y < -30 || q.x > ARENA.w + 30 || q.y > ARENA.h + 30) { q.dead = true; continue; }

    // 돌고 있는 컴퍼스에 걸리면 쳐낸다
    let blocked = false;
    for (let i = 0; i < g.blades.length; i++) {
      const b = g.blades[i];
      const br = q.r + b.r;
      if (dist2(q.x, q.y, b.x, b.y) < br * br) { blocked = true; break; }
    }
    if (blocked) {
      q.dead = true;
      burst(g, q.x, q.y, '#3d6ea8', 7, 170, 0.3);
      ring(g, q.x, q.y, 'rgba(61,110,168,.75)', 3, 24, 0.22);
      continue;
    }

    const rr = q.r + p.r;
    if (dist2(q.x, q.y, p.x, p.y) < rr * rr) {
      q.dead = true;
      g.hurtQueue.push(q.dmg);
      burst(g, q.x, q.y, '#f3f0e6', 6, 120, 0.3);
    }
  }
  compact(g.eproj);
}

/** 반장·컴퓨터부가 쓴다. */
export function stunEnemies(list, sec, g, col) {
  for (const e of list) {
    if (!e || e.dead) continue;
    e.stun = Math.max(e.stun, sec);
    burst(g, e.x, e.y - e.r, col, 4, 70, 0.4);
  }
}
