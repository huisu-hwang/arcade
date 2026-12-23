/* 세 가지가 서로 다른 물건이다.
 *  - WEAPONS(주무기) : 로비에서 뽑아 손에 쥐고 등교하는 것. 한 판에 딱 하나.
 *  - KITS(학용품)    : 판 안에서 쉬는 시간 카드로만 얻는 곁가지 공격.
 *  - STATS(능력)     : 전부를 조금씩 끌어올리는 수치.
 * 주무기마다 전용 강화가 따로 있고, 그 주무기를 들고 있을 때만 카드에 섞인다. */

/* ══ 주무기 ══ */
export const WEAPONS = [
  {
    id: 'sharp', name: '샤프', ico: '✏️', col: '#25242b', rank: 1,
    tag: '원거리', short: '가장 가까운 교과서에 샤프심을 연사한다.',
    fire: 'shot', max: 5,
    lv: [
      { cd: 1.15, n: 2, dmg: 7,  spd: 540, pierce: 0, t: '가장 가까운 교과서에 샤프심 2발' },
      { cd: 1.10, n: 3, dmg: 7,  spd: 550, pierce: 0, t: '3발로 늘어남' },
      { cd: 0.95, n: 3, dmg: 9,  spd: 570, pierce: 1, t: '더 아프게, 한 권 관통' },
      { cd: 0.88, n: 4, dmg: 10, spd: 590, pierce: 1, t: '4발' },
      { cd: 0.78, n: 5, dmg: 12, spd: 620, pierce: 2, t: '5발, 두 권 관통' },
    ],
    ups: [
      { id: 'sharpThick', name: '0.9mm 심', ico: '✒️', max: 3, t: (n) => `샤프심 피해 +${n * 20}%` },
      { id: 'sharpAuto',  name: '자동 샤프', ico: '⚙️', max: 3, t: (n) => `발사 간격 -${n * 10}%` },
      { id: 'sharpBoth',  name: '양손 샤프', ico: '🤲', max: 1, t: () => '반대쪽으로도 똑같이 쏜다' },
    ],
  },
  {
    id: 'pen', name: '볼펜', ico: '🖊️', col: '#1d4ed8', rank: 2,
    tag: '근접', short: '앞쪽을 바짝 붙어서 긋는다. 짧지만 빠르고 아프다.',
    fire: 'swing', max: 5,
    lv: [
      { cd: 0.85, dmg: 14, arc: 1.5, range: 70, knock: 120, t: '앞쪽을 크게 긋는다. 닿는 건 다 벤다' },
      { cd: 0.78, dmg: 14, arc: 1.6, range: 78, knock: 120, t: '더 멀리, 더 자주' },
      { cd: 0.70, dmg: 19, arc: 1.8, range: 82, knock: 130, t: '더 아프고 더 넓게' },
      { cd: 0.62, dmg: 23, arc: 1.9, range: 88, knock: 130, t: '손목이 빨라짐' },
      { cd: 0.52, dmg: 29, arc: 2.2, range: 96, knock: 140, t: '앞이 거의 다 잘린다' },
    ],
    ups: [
      { id: 'penClick', name: '딸깍딸깍',   ico: '✒️', max: 3, t: (n) => `한 번 그을 때 ${n + 1}연타 (덧타는 70% 피해)` },
      { id: 'penInk',   name: '잉크 번짐',   ico: '💧', max: 3, t: (n) => `그은 자리에 잉크가 남아 초당 ${[8, 13, 19][n - 1]} 피해` },
      { id: 'penBack',  name: '뒤돌려 긋기', ico: '🔄', max: 3, t: (n) => `뒤쪽도 같이 벤다 (${[60, 80, 100][n - 1]}% 피해)` },
    ],
  },
  {
    id: 'ruler', name: '30cm 자', ico: '📏', col: '#3f9d6a', rank: 3,
    tag: '근접 · 광역', short: '넓게 후려친다. 느린 대신 앞쪽을 통째로 쓸어버린다.',
    fire: 'swing', max: 5,
    lv: [
      { cd: 1.35, dmg: 26, arc: 2.2, range: 88,  knock: 240, t: '앞쪽을 넓게 후려친다' },
      { cd: 1.25, dmg: 26, arc: 2.4, range: 96,  knock: 250, t: '더 멀리, 더 넓게' },
      { cd: 1.15, dmg: 34, arc: 2.6, range: 100, knock: 260, t: '더 무겁게' },
      { cd: 1.05, dmg: 40, arc: 2.8, range: 108, knock: 280, t: '거의 한 바퀴' },
      { cd: 0.92, dmg: 50, arc: 3.1, range: 118, knock: 320, t: '앞이 전부 날아간다' },
    ],
    ups: [
      { id: 'rulerSmack', name: '후려치기', ico: '💥', max: 3, t: (n) => `맞은 교과서가 ${(0.2 * n).toFixed(1)}초 넘어진다` },
      { id: 'rulerSteel', name: '철자',     ico: '🔩', max: 3, t: (n) => `후려치기 피해 +${n * 25}%` },
      { id: 'rulerTri',   name: '삼각자',   ico: '📐', max: 1, t: () => '좌우로도 같이 후려친다' },
    ],
  },
  {
    id: 'rubber', name: '고무줄', ico: '➰', col: '#d98a1c', rank: 2,
    tag: '연쇄', short: '튕긴 고무줄이 맞은 책에서 옆 책으로 줄줄이 튀어 간다.',
    fire: 'chain', max: 5,
    lv: [
      { cd: 1.00, dmg: 11, jumps: 2, range: 170, t: '맞은 교과서에서 옆으로 두 번 더 튄다' },
      { cd: 0.95, dmg: 12, jumps: 3, range: 180, t: '세 번 튄다' },
      { cd: 0.88, dmg: 15, jumps: 3, range: 190, t: '더 아프게, 더 멀리' },
      { cd: 0.80, dmg: 17, jumps: 4, range: 200, t: '네 번 튄다' },
      { cd: 0.70, dmg: 21, jumps: 5, range: 215, t: '다섯 번, 한 줄로 쓸어 간다' },
    ],
    ups: [
      { id: 'rubberMore',  name: '두 겹 고무줄', ico: '➿', max: 3, t: (n) => `튀는 횟수 +${n}` },
      { id: 'rubberTight', name: '팽팽하게',     ico: '🎯', max: 3, t: (n) => `고무줄 피해 +${n * 20}%` },
      { id: 'rubberSnap',  name: '노란 고무줄',   ico: '🟡', max: 1, t: () => '맞은 교과서가 0.4초 멈칫한다' },
    ],
  },
];

/* ══ 학용품 — 판 안에서 카드로만 얻는다 ══ */
export const KITS = [
  {
    id: 'compass', name: '컴퍼스 회전', ico: '🧭', col: '#3d6ea8', max: 5,
    lv: [
      { n: 1, dmg: 9,  rot: 2.2, rad: 66, t: '컴퍼스 하나가 주위를 돈다. 날아오는 낱장도 쳐낸다' },
      { n: 2, dmg: 9,  rot: 2.4, rad: 68, t: '두 개로' },
      { n: 2, dmg: 13, rot: 2.6, rad: 72, t: '더 아프게, 더 빠르게' },
      { n: 3, dmg: 14, rot: 2.8, rad: 76, t: '세 개로' },
      { n: 4, dmg: 17, rot: 3.1, rad: 82, t: '네 개, 사방이 막힌다' },
    ],
  },
  {
    id: 'eraser', name: '지우개 튕기기', ico: '🧽', col: '#dd4736', max: 5,
    lv: [
      { cd: 2.2, n: 1, dmg: 11, spd: 340, bounce: 3, t: '벽에 튕기며 뚫고 지나간다' },
      { cd: 2.0, n: 1, dmg: 11, spd: 350, bounce: 4, t: '한 번 더 튕김' },
      { cd: 1.9, n: 2, dmg: 14, spd: 360, bounce: 5, t: '두 개씩' },
      { cd: 1.7, n: 2, dmg: 16, spd: 370, bounce: 6, t: '더 아프게' },
      { cd: 1.5, n: 3, dmg: 20, spd: 390, bounce: 8, t: '세 개, 오래 튕김' },
    ],
  },
  {
    id: 'duster', name: '칠판지우개 낙하', ico: '🧱', col: '#7a5ac4', max: 5,
    lv: [
      { cd: 2.8, n: 1, dmg: 20, aoe: 58, t: '머리 위로 떨어져 분필가루가 터진다' },
      { cd: 2.5, n: 1, dmg: 20, aoe: 66, t: '가루가 더 넓게' },
      { cd: 2.3, n: 2, dmg: 26, aoe: 70, t: '두 개가 동시에' },
      { cd: 2.0, n: 2, dmg: 30, aoe: 76, t: '더 무겁게' },
      { cd: 1.7, n: 3, dmg: 36, aoe: 86, t: '세 개, 쉴 새 없이' },
    ],
  },
  {
    id: 'earphone', name: '몰래 듣는 이어폰', ico: '🎧', col: '#3f9d6a', max: 5,
    lv: [
      { rad: 78,  dps: 14, t: '주변에 음파가 계속 퍼진다' },
      { rad: 90,  dps: 16, t: '더 넓게' },
      { rad: 100, dps: 21, t: '볼륨을 올림' },
      { rad: 112, dps: 25, t: '더 넓고 더 크게' },
      { rad: 126, dps: 32, t: '옆 반까지 들린다' },
    ],
  },
  {
    id: 'tack', name: '물건 흘리기', ico: '📎', col: '#c9711f', max: 5,
    lv: [
      { cd: 3.2, n: 3, dmg: 22, aoe: 38, t: '바닥에 흘려 둔다. 밟으면 넘어진다' },
      { cd: 3.0, n: 4, dmg: 22, aoe: 38, t: '네 개씩' },
      { cd: 2.8, n: 4, dmg: 28, aoe: 44, t: '더 아프고 더 넓게' },
      { cd: 2.5, n: 6, dmg: 32, aoe: 44, t: '여섯 개씩' },
      { cd: 2.2, n: 8, dmg: 40, aoe: 52, t: '여덟 개, 바닥이 안 보인다' },
    ],
  },
];

/* ══ 능력 ══ */
export const STATS = [
  { id: 'power',  name: '필기력',     ico: '💪', max: 8, per: 0.15, t: (n) => `공격력 +${n * 15}%` },
  { id: 'haste',  name: '속기 훈련',   ico: '⚡', max: 8, per: 0.12, t: (n) => `공격 속도 +${n * 12}%` },
  { id: 'size',   name: '대형 학용품', ico: '🔎', max: 6, per: 0.12, t: (n) => `학용품 크기 +${n * 12}%` },
  { id: 'move',   name: '복도 질주',   ico: '👟', max: 6, per: 0.08, t: (n) => `이동 속도 +${n * 8}%` },
  { id: 'vit',    name: '급식 만렙',   ico: '🍚', max: 8, per: 20,   t: (n) => `최대 체력 +${n * 20} · 지금 회복` },
  { id: 'magnet', name: '눈치 백단',   ico: '🧲', max: 5, per: 0.25, t: (n) => `줍는 범위 +${n * 25}%` },
];

/* ══ 각성 ══
 * Lv.5를 찍은 것에만 열린다. 한 번 먹으면 그 물건의 성질이 통째로 바뀐다.
 * 교시가 끝날 때마다 절반의 확률로 기회가 생기고, 다음 레벨업부터 먹을 때까지 카드로 뜬다. */
export const AWAKENINGS = [
  { id: 'awake_sharp',    of: 'sharp',    name: '연필깎이',     ico: '🌀', t: '샤프심 3발 더 · 3권 더 관통 · 훨씬 빠르게' },
  { id: 'awake_pen',      of: 'pen',      name: '만년필',       ico: '🖋️', t: '그을 때마다 잉크 칼날이 앞으로 날아간다' },
  { id: 'awake_ruler',    of: 'ruler',    name: '1m 자',        ico: '📐', t: '사방 전체를 후려친다 · 사거리 1.6배' },
  { id: 'awake_rubber',   of: 'rubber',   name: '고무줄 다발',   ico: '🧶', t: '두 가닥이 따로 튀고, 각각 두 번 더 튄다' },
  { id: 'awake_compass',  of: 'compass',  name: '자석 컴퍼스',   ico: '🧲', t: '안쪽에 한 겹이 더 생겨 반대로 돈다 · 날이 두 배' },
  { id: 'awake_eraser',   of: 'eraser',   name: '왕지우개',     ico: '🪨', t: '두 개 더 · 크기 1.8배 · 끝없이 튕긴다' },
  { id: 'awake_duster',   of: 'duster',   name: '칠판 통째로',   ico: '🌫️', t: '두 배로 떨어지고, 떨어진 자리에 분필가루가 남는다' },
  { id: 'awake_earphone', of: 'earphone', name: '스피커',       ico: '🔊', t: '범위 1.6배 · 피해 1.4배 · 음파가 밀어낸다' },
  { id: 'awake_tack',     of: 'tack',     name: '사물함 엎기',   ico: '🗄️', t: '두 배로 흘리고, 밟으면 1.5초 넘어진다' },
];

export const AWAKE_BY_ID = Object.fromEntries(AWAKENINGS.map((a) => [a.id, a]));

export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const KIT_BY_ID = Object.fromEntries(KITS.map((k) => [k.id, k]));
export const STAT_BY_ID = Object.fromEntries(STATS.map((s) => [s.id, s]));
export const UP_BY_ID = Object.fromEntries(WEAPONS.flatMap((w) => w.ups.map((u) => [u.id, u])));
export const ALL_BY_ID = { ...WEAPON_BY_ID, ...KIT_BY_ID, ...STAT_BY_ID, ...UP_BY_ID, ...AWAKE_BY_ID };

/** Lv.5를 찍고 아직 각성 안 한 것 중 하나. 없으면 null. */
export function awakeCard(levels) {
  const pool = [];
  for (const a of AWAKENINGS) {
    if (levels[a.id]) continue;                       // 이미 각성함
    const owner = WEAPON_BY_ID[a.of] || KIT_BY_ID[a.of];
    if (!owner) continue;
    if ((levels[a.of] || 0) < owner.max) continue;    // 아직 Lv.5가 아님
    pool.push({ type: 'awake', def: a, lv: 1, owner });
  }
  if (!pool.length) return null;
  return pool[(Math.random() * pool.length) | 0];
}

export const AWAKE_CHANCE = 0.5;

/* ── 주무기 뽑기 ── */
export const WEAPON_RANKS = ['', '흔한 것', '좋은 것', '귀한 것'];
export const WEAPON_COST = 25;
export const MAX_CASE_LV = 3;      // 로비에서 올릴 수 있는 시작 레벨 한도

const WEAPON_RATES = [[1, 0.50], [2, 0.35], [3, 0.15]];
const POOLS = {
  1: WEAPONS.filter((w) => w.rank === 1).map((w) => w.id),
  2: WEAPONS.filter((w) => w.rank === 2).map((w) => w.id),
  3: WEAPONS.filter((w) => w.rank === 3).map((w) => w.id),
};

export function rollWeapon() {
  let r = Math.random();
  for (const [rank, p] of WEAPON_RATES) {
    if (r < p) return POOLS[rank][(Math.random() * POOLS[rank].length) | 0];
    r -= p;
  }
  return POOLS[1][0];
}

/* ── 쉬는 시간 카드 ── */

/** 주무기 강화 카드. 쉬는 시간마다 반드시 한 자리를 차지한다. 만렙이면 null. */
export function mainCard(levels, mainId) {
  const def = WEAPON_BY_ID[mainId];
  if (!def) return null;
  const lv = levels[mainId] || 0;
  if (lv >= def.max) return null;
  return { type: 'main', def, lv: lv + 1 };
}

/** 곁들일 카드들 — 학용품, 주무기 전용 강화, 능력. */
export function drawCards(levels, mainId, count = 3) {
  const main = WEAPON_BY_ID[mainId];
  const kitCount = KITS.filter((k) => levels[k.id]).length + 1;   // 주무기도 한 자루로 친다
  const pool = [];

  for (const k of KITS) {
    const lv = levels[k.id] || 0;
    if (lv >= k.max) continue;
    // 곁가지가 두 개 미만이면 새 학용품이 잘 나오게 민다. 능력만 쌓다 딜이 말라죽는 걸 막는다.
    const w = lv === 0 ? (kitCount < 3 ? 5 : 2) : 3;
    for (let i = 0; i < w; i++) pool.push({ type: 'kit', def: k, lv: lv + 1 });
  }

  // 들고 온 주무기의 전용 강화만 섞인다
  if (main) {
    for (const u of main.ups) {
      const lv = levels[u.id] || 0;
      if (lv >= u.max) continue;
      for (let i = 0; i < 4; i++) pool.push({ type: 'up', def: u, lv: lv + 1, owner: main });
    }
  }

  for (const s of STATS) {
    const lv = levels[s.id] || 0;
    if (lv >= s.max) continue;
    for (let i = 0; i < 3; i++) pool.push({ type: 'stat', def: s, lv: lv + 1 });
  }

  const out = [];
  const used = new Set();
  let guard = 0;
  while (out.length < count && pool.length && guard++ < 400) {
    const c = pool[(Math.random() * pool.length) | 0];
    if (used.has(c.def.id)) continue;
    used.add(c.def.id);
    out.push(c);
  }
  return out;
}

export function cardText(c) {
  if (c.type === 'kit' || c.type === 'main') return c.def.lv[c.lv - 1].t;
  if (c.type === 'awake') return c.def.t;
  return c.def.t(c.lv);
}

export function cardTag(c) {
  if (c.type === 'awake') return `${c.owner.name} 각성`;
  if (c.type === 'main') return '주무기';
  if (c.type === 'up') return `${c.owner ? c.owner.name : '주무기'} 전용`;
  if (c.type === 'kit') return '학용품';
  return '능력';
}
