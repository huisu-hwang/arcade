/* 반 친구들. 뽑아서 편성하면 옆에 붙어 같이 싸우고, 있는 것만으로 버프를 준다. */

import { TAU, rand, dist2, clamp } from './core.js';
import {
  ARENA, spawnProj, spawnHazard, spawnPickup,
  damageArea, damageEnemy, nearestEnemy, toughestEnemy, randomEnemies,
} from './world.js';
import { stunEnemies } from './enemies.js';
import { burst, ring, shake } from './fx.js';

export const RANKS = ['', '반 친구', '친한 친구', '절친'];

/** lv에 따라 버프가 얼마나 붙는지. 레벨 1이 기본값이고 레벨당 15%씩 더 준다. */
export const buffAmount = (def, lv) => def.buff.per * (1 + 0.15 * (lv - 1));

export function buffLabel(def, lv) {
  const b = def.buff;
  const a = buffAmount(def, lv);
  switch (b.key) {
    case 'power':  return `공격력 +${Math.round(a * 100)}%`;
    case 'haste':  return `공격 속도 +${Math.round(a * 100)}%`;
    case 'size':   return `학용품 크기 +${Math.round(a * 100)}%`;
    case 'move':   return `이동 속도 +${Math.round(a * 100)}%`;
    case 'magnet': return `줍는 범위 +${Math.round(a * 100)}%`;
    case 'pencil': return `연필 획득 +${Math.round(a * 100)}%`;
    case 'maxHp':  return `최대 체력 +${Math.round(a)}`;
    case 'extraPick': return '3교시마다 공짜 카드 한 장';
    default: return '';
  }
}

export const FRIENDS = [
  {
    id: 'deskmate', name: '짝꿍', ico: '✏️', rank: 1, col: '#c9711f',
    act: '옆에 붙어서 지우개를 던진다.',
    buff: { key: 'power', per: 0.08 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      const t = nearestEnemy(g, f.x, f.y, 430);
      if (!t) { f.cd = 0.15; return; }
      f.cd = 1.4;
      const a = Math.atan2(t.y - f.y, t.x - f.x);
      spawnProj(g, {
        x: f.x, y: f.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
        r: 6, dmg: (8 + 4 * (f.lv - 1)) * g.stats.power, col: '#c9711f', kind: 'eraser', life: 1.4,
      });
    },
  },
  {
    id: 'track', name: '육상부', ico: '👟', rank: 1, col: '#2f7d5a',
    act: '교과서에 달려들어 들이받는다.',
    buff: { key: 'move', per: 0.08 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.dash > 0) {
        f.dash -= dt;
        f.x += f.dvx * dt; f.y += f.dvy * dt;
        if (f.dash <= 0) {
          damageArea(g, f.x, f.y, 46, (16 + 8 * (f.lv - 1)) * g.stats.power, { knock: 210 });
          burst(g, f.x, f.y, '#2f7d5a', 10, 190, 0.35);
        }
        return;
      }
      if (f.cd > 0) return;
      const t = nearestEnemy(g, f.x, f.y, 420);
      if (!t) { f.cd = 0.2; return; }
      f.cd = 2.6;
      const a = Math.atan2(t.y - f.y, t.x - f.x);
      f.dash = 0.3; f.dvx = Math.cos(a) * 900; f.dvy = Math.sin(a) * 900;
    },
  },
  {
    id: 'art', name: '미술부', ico: '🎨', rank: 2, col: '#7a5ac4',
    act: '물감을 뿌려 밟으면 계속 아픈 자리를 만든다.',
    buff: { key: 'size', per: 0.10 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      const t = nearestEnemy(g, f.x, f.y, 520) || g.player;
      f.cd = 4.2;
      spawnHazard(g, {
        x: clamp(t.x, 20, ARENA.w - 20), y: clamp(t.y, 20, ARENA.h - 20),
        r: 74 * g.stats.size, dmg: (10 + 4 * (f.lv - 1)) * 0.4 * g.stats.power,
        kind: 'field', tick: 0.4, life: 5.5, col: 'rgba(122,90,196,.30)',
      });
    },
  },
  {
    id: 'band', name: '밴드부', ico: '🎸', rank: 2, col: '#dd4736',
    act: '기타 소리로 주변을 통째로 밀어낸다.',
    buff: { key: 'haste', per: 0.10 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      f.cd = 5;
      const r = 165 * g.stats.size;
      const n = damageArea(g, f.x, f.y, r, (14 + 7 * (f.lv - 1)) * g.stats.power, { knock: 270 });
      ring(g, f.x, f.y, 'rgba(221,71,54,.6)', 14, r, 0.42);
      if (n) shake(g, 3);
    },
  },
  {
    id: 'top', name: '전교 1등', ico: '📗', rank: 2, col: '#3d6ea8',
    act: '가장 두꺼운 교과서만 골라 문제집으로 저격한다.',
    buff: { key: 'power', per: 0.12 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      const t = toughestEnemy(g, f.x, f.y, 720);
      if (!t) { f.cd = 0.2; return; }
      f.cd = 2.2;
      const a = Math.atan2(t.y - f.y, t.x - f.x);
      spawnProj(g, {
        x: f.x, y: f.y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
        r: 8, dmg: (26 + 13 * (f.lv - 1)) * g.stats.power, pierce: 2,
        col: '#3d6ea8', kind: 'book', life: 1.6,
      });
    },
  },
  {
    id: 'nurse', name: '보건부원', ico: '🩹', rank: 2, col: '#e57399',
    act: '틈틈이 반창고를 붙여 줘서 체력이 조금씩 찬다.',
    buff: { key: 'maxHp', per: 15 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      f.cd = 8;
      const p = g.player;
      if (p.hp >= p.maxHp) { f.cd = 1; return; }     // 다 찼으면 아껴 둔다
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (0.05 + 0.01 * f.lv));
      ring(g, p.x, p.y, 'rgba(229,115,153,.65)', 8, 46, 0.4);
      burst(g, p.x, p.y - 10, '#e57399', 6, 70, 0.45);
    },
  },
  {
    id: 'librarian', name: '도서부', ico: '📚', rank: 3, col: '#5b4636',
    act: '다 너덜너덜해진 교과서를 골라 책꽂이에 꽂아 버린다.',
    buff: { key: 'haste', per: 0.08 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      // 체력이 30% 아래로 떨어진 교과서만. 백과사전은 너무 커서 안 꽂힌다.
      const r = 260, rr = r * r, picks = [];
      for (const e of g.enemies) {
        if (e.dead || e.def.boss || e.hp > e.maxHp * 0.3) continue;
        if (dist2(f.x, f.y, e.x, e.y) <= rr) picks.push(e);
      }
      if (!picks.length) { f.cd = 0.5; return; }
      f.cd = 6;
      picks.sort((a, b) => dist2(f.x, f.y, a.x, a.y) - dist2(f.x, f.y, b.x, b.y));
      for (const e of picks.slice(0, 3 + f.lv)) {
        burst(g, e.x, e.y, '#5b4636', 6, 110, 0.35);
        damageEnemy(g, e, e.hp + 1, { quiet: true });
      }
      ring(g, f.x, f.y, 'rgba(91,70,54,.55)', 10, r, 0.4);
    },
  },
  {
    id: 'leader', name: '반장', ico: '📋', rank: 3, col: '#3f9d6a',
    act: '큰 소리로 주의를 끌어 주변 교과서를 잠깐 세운다.',
    buff: { key: 'magnet', per: 0.25 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      f.cd = 6;
      const list = [];
      const r = 215;
      for (const e of g.enemies) if (!e.dead && dist2(f.x, f.y, e.x, e.y) < r * r) list.push(e);
      if (!list.length) { f.cd = 0.4; return; }
      stunEnemies(list, 1.5 + 0.2 * f.lv, g, '#3f9d6a');
      ring(g, f.x, f.y, 'rgba(63,157,106,.6)', 12, r, 0.4);
    },
  },
  {
    id: 'hacker', name: '컴퓨터부', ico: '💻', rank: 3, col: '#25242b',
    act: '전산을 헝클어 아무 교과서나 몇 권 멈춰 세운다.',
    buff: { key: 'pencil', per: 0.20 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      f.cd = 7;
      const list = randomEnemies(g, 4 + f.lv, 900, f);
      if (!list.length) { f.cd = 0.5; return; }
      stunEnemies(list, 2.4, g, '#5ad4ff');
    },
  },
  {
    id: 'store', name: '편의점 가는 애', ico: '🥤', rank: 3, col: '#ffd23f',
    act: '3교시마다 봉지를 들고 돌아와 카드를 한 장 공짜로 준다. 가끔 에너지드링크도 흘린다.',
    buff: { key: 'extraPick', per: 0 },
    update(f, g, dt) {
      f.cd -= dt;
      if (f.cd > 0) return;
      f.cd = 13 - f.lv;
      spawnPickup(g, f.x, f.y, 'drink');
    },
  },
];

export const FRIEND_BY_ID = Object.fromEntries(FRIENDS.map((f) => [f.id, f]));

export const POOLS = {
  1: FRIENDS.filter((f) => f.rank === 1).map((f) => f.id),
  2: FRIENDS.filter((f) => f.rank === 2).map((f) => f.id),
  3: FRIENDS.filter((f) => f.rank === 3).map((f) => f.id),
};

export const DRAW_COST = 30;
const RATES = [[1, 0.45], [2, 0.40], [3, 0.15]];

export function rollFriend() {
  let r = Math.random();
  for (const [rank, p] of RATES) {
    if (r < p) return POOLS[rank][(Math.random() * POOLS[rank].length) | 0];
    r -= p;
  }
  return POOLS[1][0];
}

/** 레벨 n에서 n+1로 가는 데 필요한 조각 수. */
export const shardsNeeded = (lv) => lv;
export const MAX_FRIEND_LV = 5;

/* ── 판이 시작될 때 편성된 친구를 실체로 만든다 ── */

export function makeCrew(g, team, savedFriends) {
  const crew = [];
  let i = 0;
  for (const id of team) {
    if (!id) continue;
    const def = FRIEND_BY_ID[id];
    if (!def) continue;
    const lv = savedFriends[id]?.lv || 1;
    crew.push({
      def, lv, id,
      x: g.player.x, y: g.player.y,
      ang: (TAU / 3) * i, cd: rand(0.3, 1.2),
      dash: 0, dvx: 0, dvy: 0, bob: rand(TAU),
    });
    i++;
  }
  g.crew = crew;
  return crew;
}

export function updateCrew(g, dt) {
  const p = g.player;
  for (const f of g.crew) {
    f.bob += dt * 3;
    if (f.dash <= 0) {
      // 뒤를 졸졸 따라온다. 정확히 붙지 않고 조금씩 흔들리게.
      f.ang += dt * 0.7;
      const tx = p.x + Math.cos(f.ang) * 52;
      const ty = p.y + Math.sin(f.ang) * 40;
      f.x += (tx - f.x) * Math.min(1, dt * 4.5);
      f.y += (ty - f.y) * Math.min(1, dt * 4.5);
    }
    f.x = clamp(f.x, 10, ARENA.w - 10);
    f.y = clamp(f.y, 10, ARENA.h - 10);
    f.def.update(f, g, dt);
  }
}
