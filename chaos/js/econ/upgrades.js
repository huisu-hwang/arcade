/* 업그레이드 정의표와 비용, 그리고 레벨에서 물리·경제 파생값을 뽑는 함수. (스펙 §5.4, §4.4)
 * 숫자를 고칠 때는 이 표만 고친다. */

import { L0, R_MAX, M0, G0, C0 } from '../physics/constants.js';
import { makePhys } from '../physics/pendulum.js';

/* 수익 업그레이드는 레벨당 더하는 방식이다. 비용은 지수로 오르는데 효과가 지수로 오르면
 * 살수록 더 빨리 벌어서 경제가 절벽이 된다(페이스 봇 진단). 물리 업그레이드는 곱셈 그대로다.
 * 자유 모드(엔딩 뒤)에는 수익 배율 넷(FREE_IDS)이 예전 최대를 넘는다. 넘은 레벨마다 배율 ×FREE_STEP, 비용 ×FREE_GROWTH.
 * 그러면 배율은 쓴 돈의 (ln FREE_STEP / ln FREE_GROWTH) 제곱으로 큰다. 수익 경로 하나(채굴 × 잉크·코인 가치·플립 배율)에서
 * 두 지수의 합이 1 이상이면 다시 절벽이라 0.9 이하로 둔다(upgrades.test.js가 지킨다). */
export const MINING_STEP = 0.25;     // 채굴 효율 1레벨당 혼돈 수익 +25%p (chaosRate의 채굴 배율)
export const INK_STEP = 0.25;        // 잉크 2레벨부터 1레벨당 궤적 수익·판매금 +25%p (cellMult, 1레벨 = ×1, 0레벨 = 잉크 없음)
export const COIN_VALUE_STEP = 0.2;  // 코인 가치 1레벨당 코인 +20%p
export const FREE_STEP = 1.1;        // 자유 모드: 예전 최대를 넘은 레벨마다 배율 ×1.1
// 자유 모드: 예전 최대를 넘은 레벨마다 비용 ×1.36 (예전 최대 레벨의 비용 = 원래 곡선의 다음 값). 네 항목 같은 값이라
// 경로마다 지수 합 = 2 × ln 1.1 / ln 1.36 ≈ 0.62. 페이스 봇으로 골랐다(목표 6~45분): 1.30 이하면 늦은 판도 재구매 시간(6~9분)에
// 붙어 판 길이가 늘지 않고 6분 하한에 여유가 적으며, 1.38 이상이면 20번째 판이 30~50분으로 뛰어 45분 상한에 붙는다(스펙 2026-10-14 §5).
// 플립 배율은 원래 비용 증가율이 ×1.4라 넘은 구간에서 비용이 조금 덜 오른다.
export const FREE_GROWTH = 1.36;
export const FREE_IDS = ['mining', 'ink', 'coinValue', 'flipMult'];

/* 다이얼: 모터 세기(0~1)와 무게·길이 비율(아래/위 비의 log2). 플레이어가 슬라이더로 정한다. (스펙 §4) */
export const DEFAULT_DIALS = { motor: 1, massLog: 0, lenLog: 0 };
export const RATIO_STEP = 1.5;       // 비율 조절기 1레벨당 슬라이더 범위 ×1.5

export const TABS = [['physics', '물리'], ['structure', '구조'], ['income', '수익']];

export const UPGRADES = [
  { id: 'arm',       tab: 'physics',   name: '팔 길이',     base: 15,   growth: 1.25, max: 30, effect: '총 팔 길이 +2.3% (규모↑)' },
  { id: 'mass',      tab: 'physics',   name: '추 질량',     base: 20,   growth: 1.30, max: 40, effect: '추 질량 ×1.15 (규모 ×1.15)' },
  { id: 'gravity',   tab: 'physics',   name: '중력',        base: 40,   growth: 1.35, max: 25, effect: '중력 ×1.10 (규모 ×1.10)' },
  { id: 'bearing',   tab: 'physics',   name: '베어링',      base: 30,   growth: 1.30, max: 30, effect: '마찰 ×0.9' },
  { id: 'motor',     tab: 'physics',   name: '모터',        base: 12,   growth: 1.40, max: 20, effect: '모터 세기 다이얼. 최대 세기 ×1.08' },
  { id: 'massRatio', tab: 'physics',   name: '무게 비율 조절기', base: 150, growth: 3.0, max: 5, effect: '무게 비율 슬라이더 범위 ×1.5' },
  { id: 'lenRatio',  tab: 'physics',   name: '길이 비율 조절기', base: 150, growth: 3.0, max: 5, effect: '길이 비율 슬라이더 범위 ×1.5' },
  { id: 'joint',     tab: 'structure', name: '관절 추가',   costs: [16, 50000, 5e6],    max: 3, effect: '관절 하나 추가 (최대 5)' },
  { id: 'pendulum',  tab: 'structure', name: '진자 추가',   costs: [2000, 200000, 2e7], max: 3, effect: '진자 하나 추가 (최대 4)' },
  { id: 'coinGen',   tab: 'structure', name: '코인 발생기', base: 300,  growth: 1,    max: 1,  effect: '코인이 떠다닌다. 추로 스치면 획득' },
  { id: 'flipDet',   tab: 'structure', name: '플립 감지기', base: 1000, growth: 1,    max: 1,  effect: '움직인 거리당 아랫관절 역회전이 잦을수록 초당 수익' },
  { id: 'mining',    tab: 'income',    name: '채굴 효율',   base: 25,   growth: 1.22, max: 50, effect: '혼돈 수익 +25%p', freeEffect: '혼돈 수익' },
  { id: 'ink',       tab: 'income',    name: '잉크',        base: 10,   growth: 1.20, max: 50, effect: '궤적이 남는다. 궤적·판매 +25%p', freeEffect: '궤적·판매' },
  { id: 'brush',     tab: 'income',    name: '붓 굵기',     base: 250,  growth: 2.0,  max: 4,  effect: '붓 반지름 +1셀' },
  { id: 'dealer',    tab: 'income',    name: '화상(畫商)',  base: 5000, growth: 1,    max: 1,  effect: '커버리지 80%에서 자동 판매' },
  { id: 'coinValue', tab: 'income',    name: '코인 가치',   base: 200,  growth: 1.25, max: 40, requires: 'coinGen', effect: '코인 +20%p', freeEffect: '코인' },
  { id: 'coinRate',  tab: 'income',    name: '코인 빈도',   base: 300,  growth: 1.30, max: 25, requires: 'coinGen', effect: '스폰 간격 ×0.92' },
  { id: 'magnet',    tab: 'income',    name: '자석',        base: 400,  growth: 1.50, max: 10, requires: 'coinGen', effect: '획득 반지름 ×1.2' },
  { id: 'flipMult',  tab: 'income',    name: '플립 배율',   base: 800,  growth: 1.40, max: 30, requires: 'flipDet', effect: '플립 수익 +20%p', freeEffect: '플립 수익' },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export function freshLevels() {
  return Object.fromEntries(UPGRADES.map((u) => [u.id, 0]));
}

/** 레벨 상한. free = 자유 모드(state.endingSeen) — 그때 FREE_IDS는 한계가 없다. 엔딩 전에는 예전 최대. */
export function levelCap(id, free = false) {
  return free && FREE_IDS.includes(id) ? Infinity : UPGRADE_BY_ID[id].max;
}

export function cost(id, level, free = false) {
  const u = UPGRADE_BY_ID[id];
  if (level >= levelCap(id, free)) return Infinity;
  if (u.costs) return u.costs[level];
  if (level <= u.max) return u.base * u.growth ** level;
  return u.base * u.growth ** u.max * FREE_GROWTH ** (level - u.max);
}

export function costFor(id, level, count, free = false) {
  let s = 0;
  for (let i = 0; i < count; i++) s += cost(id, level + i, free);
  return s;
}

/** 지금 돈으로 연달아 살 수 있는 레벨 수. 자유 모드는 상한이 Infinity라, 비용이 넘쳐 Infinity가 되거나
 * 돈이 유한하지 않으면(Infinity·NaN — `Infinity > Infinity`는 거짓이다) 거기서 멈춘다. */
export function maxAffordable(id, level, money, free = false) {
  if (!Number.isFinite(money)) return 0;
  const cap = levelCap(id, free);
  let n = 0, spent = 0;
  while (level + n < cap) {
    const c = cost(id, level + n, free);
    if (!Number.isFinite(c) || spent + c > money) break;
    spent += c;
    n++;
  }
  return n;
}

export function isUnlocked(levels, id) {
  const r = UPGRADE_BY_ID[id].requires;
  return !r || levels[r] > 0;
}

export function canBuy(levels, id, money, count = 1, free = false) {
  if (count < 1 || !isUnlocked(levels, id) || levels[id] + count > levelCap(id, free)) return false;
  const price = costFor(id, levels[id], count, free);
  return Number.isFinite(price) && price <= money;    // 넘쳐서 Infinity가 된 값은 돈이 Infinity여도 못 산다
}

/** 구매. 살 수 없으면 원래 state를 그대로 돌려준다. 구조(관절·진자 수)는 sim.js의 syncStructure가 맞춘다.
 * 자유 모드 여부는 state.endingSeen으로 정한다. */
export function buy(state, id, count = 1) {
  const free = !!state.endingSeen;
  if (!canBuy(state.levels, id, state.money, count, free)) return state;
  const price = costFor(id, state.levels[id], count, free);
  return { ...state, money: state.money - price, levels: { ...state.levels, [id]: state.levels[id] + count } };
}

export function ratioRange(level) {
  return RATIO_STEP ** level;
}

/** 다이얼을 지금 레벨에서 고를 수 있는 범위로 자른다. 망가진 값은 기본값. */
export function clampDials(levels, dials) {
  const fin = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const side = (v, level) => {
    if (!(level > 0)) return 0;
    const r = Math.log2(ratioRange(level));
    return Math.min(r, Math.max(-r, fin(v, 0)));
  };
  return {
    motor: Math.min(1, Math.max(0, fin(dials?.motor, 1))),
    massLog: side(dials?.massLog, levels.massRatio),
    lenLog: side(dials?.lenLog, levels.lenRatio),
  };
}

/** 레벨·다이얼 → 물리 파라미터. 모든 진자가 공유한다.
 * scale(규모) = 총질량 × 중력 × 팔 길이를 처음 값으로 나눈 것 — 혼돈 수익에 곱해지는 '발전소 크기'(속도가 아니다). */
export function derivePhysics(levels, dials = DEFAULT_DIALS) {
  const d = clampDials(levels, dials);
  const n = 2 + levels.joint;
  const P = 1 + levels.pendulum;
  const L = L0 * 2 ** (levels.arm / 30);
  const m = M0 * 1.15 ** levels.mass;
  const g = G0 * 1.1 ** levels.gravity;
  const c = C0 * 0.9 ** levels.bearing;
  const phys = makePhys(n, L, m, g, 2 ** d.massLog, 2 ** d.lenLog);
  let motor = null;
  if (levels.motor > 0 && d.motor > 0) {
    const hMax = Math.min(4 * L, L * 1.08 ** (levels.motor - 1));
    const tauMax = 0.05 * phys.M * g * L * (1 + 0.25 * (levels.motor - 1));
    motor = { h: d.motor * hMax, tauMax };
  }
  const scale = (phys.M * g * L) / (2 * M0 * G0 * L0);
  return { ...phys, P, c, motor, scale, w0: Math.sqrt(g / L) };
}

/** 레벨 → 경제 파생값. 수익 배율 넷은 예전 최대까지 더하고, 넘은 레벨(자유 모드)마다 ×FREE_STEP을 곱한다. */
export function deriveEcon(levels) {
  const lv = (id) => Math.min(levels[id], UPGRADE_BY_ID[id].max);                        // 예전 최대까지의 레벨(더하기)
  const over = (id) => FREE_STEP ** Math.max(0, levels[id] - UPGRADE_BY_ID[id].max);   // 넘은 레벨의 곱(엔딩 전에는 1)
  return {
    miningMult: (1 + MINING_STEP * lv('mining')) * over('mining'),
    inkOn: levels.ink > 0,
    cellMult: levels.ink > 0 ? (1 + INK_STEP * (lv('ink') - 1)) * over('ink') : 0,
    brushRadius: levels.brush,
    autoSell: levels.dealer > 0,
    coinsOn: levels.coinGen > 0,
    coinMult: (1 + COIN_VALUE_STEP * lv('coinValue')) * over('coinValue'),
    coinInterval: 4 * 0.92 ** levels.coinRate,
    magnetRadius: 0.06 * R_MAX * 1.2 ** levels.magnet,
    flipsOn: levels.flipDet > 0,
    flipSeconds: (5 + lv('flipMult')) * over('flipMult'),   // 플립 초: 역회전 한 번이 B 몇 초치인가(기준 진행 속도 FLIP_RATE에서). 레벨당 +1 = 기본의 +20%p
  };
}

/** 패널의 다음 레벨 효과 문구. 자유 모드에서 예전 최대에 닿으면 곱셈 문구("혼돈 수익 ×1.1")다. */
export function effectText(id, level, free = false) {
  const u = UPGRADE_BY_ID[id];
  return free && u.freeEffect && level >= u.max ? `${u.freeEffect} ×${FREE_STEP}` : u.effect;
}
