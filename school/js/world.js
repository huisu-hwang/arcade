/* 판 하나가 굴러가는 데 필요한 상태와, 모든 시스템이 같이 쓰는 손잡이들. */

import { Grid, rand, TAU, dist2 } from './core.js';
import { burst, num, shake, hitStop, ring } from './fx.js';

export const ARENA = { w: 2200, h: 1500 };
export const WAVE_LEN = 30;

/** Lv.L에서 다음 레벨까지 필요한 연필. 첫 레벨업은 7초쯤, 10교시면 Lv.11 언저리. */
export const xpFor = (L) => Math.round(10 + 9 * (L - 1) + (L - 1) ** 2);

export const PLACES = [
  { name: '교실',   floor: '#e8dcc4', line: '#d9cbae', prop: 'desk'   },
  { name: '복도',   floor: '#dde3e7', line: '#cad2d9', prop: 'locker' },
  { name: '운동장', floor: '#e2cda6', line: '#d2ba91', prop: 'track'  },
  { name: '급식실', floor: '#eae4d4', line: '#dbd2bd', prop: 'table'  },
  { name: '강당',   floor: '#dbd0e2', line: '#c9bdd3', prop: 'stage'  },
];

export const placeOf = (wave) => PLACES[Math.floor((wave - 1) / 5) % PLACES.length];

/** 5교시마다 돌아오는 보스 교시. 이때는 종이 쳐도 안 끝난다. */
export const isBossWave = (wave) => wave % 5 === 0;

/** 세지 말고 그때그때 확인한다 — 숫자를 따로 들고 있으면 언젠가 어긋나서 판이 안 끝난다. */
export function bossesAlive(g) {
  let n = 0;
  for (const e of g.enemies) if (!e.dead && e.def.boss) n++;
  return n;
}

export function createWorld() {
  return {
    mode: 'play',            // play | break | over
    wave: 1,
    waveT: 0,
    place: PLACES[0],
    placeSeed: 1,

    player: {
      x: ARENA.w / 2, y: ARENA.h / 2, vx: 0, vy: 0, r: 13,
      hp: 100, maxHp: 100, inv: 0, face: 1, walk: 0, hurt: 0,
    },

    enemies: [], proj: [], eproj: [], hazards: [], pickups: [],
    orbits: [], parts: [], rings: [], nums: [], crew: [],
    swings: [], swingQueue: [],  // 휘두른 자국과, 아직 안 나간 덧타
    zaps: [],                   // 고무줄이 튄 자국
    blades: [],                 // 이번 프레임의 컴퍼스 날 위치 — 날아오는 걸 쳐내는 데 쓴다

    skills: {},              // id -> 레벨
    mainWeapon: null,        // 들고 온 주무기. 학용품과 아예 다른 갈래다
    stats: null,             // stats.js가 채운다
    cd: {},                  // 학용품별 남은 쿨타임
    auraAcc: 0,

    pencils: 0, kills: 0, elapsed: 0,
    drinkT: 0,               // 에너지드링크 남은 시간
    // 주운 연필이 곧 경험치다. 판이 끝나면 연필은 그대로 로비로 가져간다.
    level: 1, xp: 0, xpNeed: xpFor(1),
    pendingPicks: 0,         // 레벨업으로 밀려 있는 카드 선택 수
    giftPicks: 0,            // 그중 편의점 가는 애가 준 것
    awakeReady: false,       // 교시마다 굴린 각성 기회가 살아 있는가 — 쓸 때까지 남는다

    cam: { x: ARENA.w / 2, y: ARENA.h / 2 },
    shakeAmt: 0, hitStop: 0,
    spawnAcc: 0,
    orbitAng: 0,
    hurtQueue: [],            // 이번 프레임에 플레이어가 맞은 것들

    grid: new Grid(90),
    _q: [],
  };
}

/* ── 조회 ── */

export function nearestEnemy(g, x, y, maxR = 1e9) {
  let best = null, bd = maxR * maxR;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

export function toughestEnemy(g, x, y, maxR = 700) {
  let best = null, bh = -1;
  const m = maxR * maxR;
  for (const e of g.enemies) {
    if (e.dead) continue;
    if (dist2(x, y, e.x, e.y) > m) continue;
    if (e.hp > bh) { bh = e.hp; best = e; }
  }
  return best;
}

export function randomEnemies(g, n, maxR = 900, from = null) {
  const p = from || g.player;
  const pool = [];
  const m = maxR * maxR;
  for (const e of g.enemies) if (!e.dead && dist2(p.x, p.y, e.x, e.y) <= m) pool.push(e);
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  }
  return out;
}

/* ── 만들어 내기 ── */

export function spawnProj(g, o) {
  g.proj.push({
    x: o.x, y: o.y, vx: o.vx, vy: o.vy,
    r: o.r || 5, dmg: o.dmg, col: o.col || '#25242b',
    pierce: o.pierce || 0, bounce: o.bounce || 0,
    life: o.life || 2.4, kind: o.kind || 'dot',
    spin: 0, hit: null, dead: false,
  });
}

export function spawnHazard(g, o) {
  g.hazards.push({
    x: o.x, y: o.y, r: o.r, dmg: o.dmg, col: o.col || '#c9711f',
    kind: o.kind || 'field',       // field: 계속 깎음 / mine: 밟으면 한 번 터짐
    tick: o.tick || 0.35, acc: 0,
    life: o.life || 8, t: 0, arm: o.arm || 0,
    foe: !!o.foe,                  // 백과사전 연설처럼 플레이어를 노리는 장판
    stun: o.stun || 0,             // 밟았을 때 넘어지는 시간
    dust: !!o.dust,                // 터진 자리에 가루가 남는가 (칠판지우개 각성)
    dead: false,
  });
}

/** 바닥에 깔릴 수 있는 연필 수. 넘치면 새로 흘린 몫을 가장 오래된 연필에 얹는다 — 값은 그대로, 개수만 묶는다. */
const PENCIL_CAP = 300;

export function spawnPickup(g, x, y, kind, val = 1) {
  if (kind === 'pencil') {
    let n = 0, oldest = null;
    for (const k of g.pickups) {
      if (k.dead || k.kind !== 'pencil') continue;
      n++;
      if (!oldest) oldest = k;
    }
    if (n >= PENCIL_CAP) { oldest.val += val; return; }
  }
  const a = rand(TAU), s = rand(30, 90);
  g.pickups.push({
    x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
    kind, val, t: 0, dead: false,
  });
}

/* ── 때리기 ── */

export function damageEnemy(g, e, dmg, opts = {}) {
  if (e.dead) return;
  e.hp -= dmg;
  e.flash = 0.09;
  if (opts.stun) e.stun = Math.max(e.stun, opts.stun);   // 물건을 밟고 넘어진 상태
  if (opts.knock) {
    const dx = e.x - (opts.fromX ?? g.player.x), dy = e.y - (opts.fromY ?? g.player.y);
    const d = Math.hypot(dx, dy) || 1;
    e.kx += (dx / d) * opts.knock;
    e.ky += (dy / d) * opts.knock;
  }
  if (!opts.quiet) num(g, e.x, e.y - e.r - 4, dmg, dmg >= 30);

  if (e.hp <= 0) {
    e.dead = true;
    g.kills++;
    burst(g, e.x, e.y, e.def.col, e.def.boss ? 30 : 9, e.def.boss ? 280 : 150);
    if (e.def.boss) {
      ring(g, e.x, e.y, '#dd4736', 20, 220, 0.5);
      shake(g, 14); hitStop(g, 0.09);
      const loot = e.def.loot ?? 12;                 // 반쪽 앨범은 조금만 떨군다
      for (let i = 0; i < loot; i++) spawnPickup(g, e.x, e.y, 'pencil', 3);
      if (!e.def.loot) spawnPickup(g, e.x, e.y, 'milk');
      e.def.onDeath?.(g, e);                         // 졸업 앨범은 여기서 반쪽 둘로 갈라진다
    } else {
      // 과학 교과서는 쓰러지면서 낱장을 사방으로 터뜨린다. 컴퍼스로 쳐낼 수 있다.
      if (e.def.boom) {
        for (let i = 0; i < 4; i++) {
          const a = (TAU / 4) * i + Math.PI / 4;
          g.eproj.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230,
            r: 6, dmg: e.dmg * 0.45, life: 1.5, spin: 0, dead: false,
          });
        }
        ring(g, e.x, e.y, 'rgba(31,125,134,.7)', 6, 62, 0.3);
      }
      spawnPickup(g, e.x, e.y, 'pencil', 1);
      const r = Math.random();
      if (r < 0.035) spawnPickup(g, e.x, e.y, 'milk');
      else if (r < 0.055) spawnPickup(g, e.x, e.y, 'magnet');
    }
  } else if (dmg >= 28) {
    shake(g, 2.2);
  }
}

/** 앞쪽 부채꼴을 한 번에. 볼펜이 쓴다.
 *  몸에 붙어 있는 상대는 각도를 따지지 않고 맞는다 — 코앞인데 안 맞으면 억울하다. */
export function damageArc(g, x, y, ang, arc, range, dmg, opts = {}) {
  const list = g.grid.query(x, y, range + 40, g._q);
  const half = arc / 2;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead) continue;
    const dx = e.x - x, dy = e.y - y;
    const d = Math.hypot(dx, dy);
    if (d > range + e.r) continue;
    if (d > e.r + 8) {
      let da = Math.abs(Math.atan2(dy, dx) - ang);
      if (da > Math.PI) da = TAU - da;
      if (da > half) continue;
    }
    damageEnemy(g, e, dmg, { ...opts, fromX: x, fromY: y });
    n++;
  }
  return n;
}

/** 원 안에 있는 모두를 한 번에. 칠판지우개, 물건 흘리기, 밴드부가 쓴다. */
export function damageArea(g, x, y, r, dmg, opts = {}) {
  const list = g.grid.query(x, y, r + 30, g._q);
  const rr = r * r;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d <= rr + e.r * e.r) {
      damageEnemy(g, e, dmg, { ...opts, fromX: x, fromY: y });
      n++;
    }
  }
  return n;
}
