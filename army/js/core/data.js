/* 게임 데이터와 공식. 튜닝 손잡이는 전부 여기 모여 있다.
 * 다른 모듈과 테스트는 숫자를 직접 쓰지 않고 여기 값과 공식을 불러 쓴다. */

export const DT = 0.05;   // 고정 틱 간격(초). 초당 20번

export const MAP = {
  W: 1600, H: 900, ZONE_R: 110,
  bases: { player: { x: 100, y: 450 }, enemy: { x: 1500, y: 450 } },
  // 순서가 곧 동점일 때 고르는 순서다
  points: [
    { id: 'A', name: 'A', x: 560, y: 230, mult: 1.5 },
    { id: 'C', name: 'C', x: 560, y: 670, mult: 1.5 },
    { id: 'M', name: '중앙', x: 800, y: 450, mult: 2 },
    { id: 'B', name: 'B', x: 1040, y: 230, mult: 1.5 },
    { id: 'D', name: 'D', x: 1040, y: 670, mult: 1.5 },
  ],
};

export const POINT = Object.fromEntries(MAP.points.map((p) => [p.id, p]));

// 길 그물(스펙 §13.1): 마디 7개와 길 12개. P는 내 본진, E는 붉은 연방 본진, 나머지는 거점 id
export const NODES = {
  P: { x: MAP.bases.player.x, y: MAP.bases.player.y },
  E: { x: MAP.bases.enemy.x, y: MAP.bases.enemy.y },
  ...Object.fromEntries(MAP.points.map((p) => [p.id, { x: p.x, y: p.y }])),
};
export const NODE_NAME = { P: '내 본진', E: '붉은 연방', A: 'A', C: 'C', M: '중앙', B: 'B', D: 'D' };
// 순서가 곧 동점일 때 고르는 순서다
export const ROADS = ['P-A', 'P-C', 'A-C', 'A-M', 'C-M', 'A-B', 'C-D', 'M-B', 'M-D', 'B-D', 'B-E', 'D-E'].map((id) => {
  const [a, b] = id.split('-');
  return { id, a, b, len: Math.hypot(NODES[a].x - NODES[b].x, NODES[a].y - NODES[b].y) };
});
export const ROAD = Object.fromEntries(ROADS.map((r) => [r.id, r]));

// 줄기(유닛 종류). cls는 맞을 때의 갑옷 종류, air는 하늘을 나는지.
// range가 null이면 공중이라 구역 안에서 사거리를 따지지 않는다.
const L = (o) => ({ minRange: 0, splash: 0, ...o });
export const LINES = {
  inf: L({ name: '보병', branch: 'infantry', cls: 'soft', air: false,
    ladder: ['M1 개런드', 'M16', 'K2 소총', 'K2C1'], eras: [1, 3, 4, 6],
    hp: 100, dmg: 10, cd: 1.0, range: 90, speed: 40, build: 4, capture: 1, power: 1, rCost: 60, rTime: 200, lvCost: 40 }),
  mech: L({ name: '기계화', branch: 'infantry', cls: 'light', air: false,
    ladder: ['트럭', 'M113', 'BMP-2', 'K21'], eras: [1, 3, 4, 6],
    hp: 220, dmg: 14, cd: 0.8, range: 90, speed: 70, build: 8, capture: 1, power: 2.2, rCost: 250, rTime: 200, lvCost: 90 }),
  sf: L({ name: '특수부대', branch: 'infantry', cls: 'soft', air: false,
    ladder: ['훈련 1', '훈련 2', '훈련 3', '훈련 4', '훈련 5'], eras: [1, 2, 3, 5, 6],
    hp: 160, dmg: 30, cd: 1.0, range: 100, speed: 50, build: 14, capture: 3, power: 3, rCost: 500, rTime: 200, lvCost: 150 }),
  tank: L({ name: '탱크', branch: 'tank', cls: 'heavy', air: false,
    ladder: ['M4 셔먼', 'T-55', 'M60 패튼', 'K1', 'M1A2 에이브럼스', 'K2 흑표'], eras: [1, 2, 3, 4, 5, 6],
    hp: 600, dmg: 45, cd: 2.0, range: 120, speed: 45, build: 15, capture: 0.5, power: 6, rCost: 400, rTime: 200, lvCost: 200 }),
  arty: L({ name: '포병', branch: 'artillery', cls: 'light', air: false,
    ladder: ['박격포', 'M101 견인포', 'M109 자주포', 'K9 썬더', 'M270 다연장', '천무'], eras: [1, 2, 3, 4, 5, 6],
    hp: 140, dmg: 60, cd: 3.5, range: 280, minRange: 60, splash: 40, speed: 35, build: 16, capture: 0.5, power: 4, rCost: 450, rTime: 200, lvCost: 180 }),
  fighter: L({ name: '전투기', branch: 'air', cls: 'plane', air: true,
    ladder: ['P-51 머스탱', 'F-86 세이버', 'F-4 팬텀', 'F-16', 'F-15K', 'F-22 랩터'], eras: [1, 2, 3, 4, 5, 6],
    hp: 260, dmg: 35, cd: 1.2, range: null, speed: 220, build: 20, capture: 0, power: 5, rCost: 700, rTime: 200, lvCost: 250 }),
  bomber: L({ name: '폭격기', branch: 'air', cls: 'plane', air: true,
    ladder: ['B-17', 'B-29', 'B-52', 'B-1B', 'B-2 스피릿', 'B-21 레이더'], eras: [1, 2, 3, 4, 5, 6],
    hp: 400, dmg: 90, cd: 5.0, range: null, splash: 60, speed: 120, build: 30, capture: 0, power: 7, rCost: 900, rTime: 200, lvCost: 350 }),
  heli: L({ name: '헬기', branch: 'air', cls: 'heli', air: true,
    ladder: ['UH-1 휴이', 'AH-1 코브라', 'Mi-24 하인드', 'AH-64 아파치', 'AH-64E'], eras: [2, 3, 4, 5, 6],
    hp: 300, dmg: 50, cd: 1.8, range: null, speed: 110, build: 18, capture: 0, power: 5, rCost: 750, rTime: 200, lvCost: 260 }),
};

export const LINE_IDS = Object.keys(LINES);

export const BRANCHES = {
  infantry: ['inf', 'mech', 'sf'],
  tank: ['tank'],
  artillery: ['arty'],
  air: ['fighter', 'bomber', 'heli'],
};
export const BRANCH_NAMES = { infantry: '보병', tank: '탱크', artillery: '포병', air: '공중' };
export const BRANCH_OF = Object.fromEntries(Object.entries(BRANCHES).flatMap(([b, ls]) => ls.map((l) => [l, b])));

export const BUILDINGS = {
  factory: { name: '공장', lines: [] },
  barracks: { name: '막사', lines: ['inf', 'sf'] },
  depot: { name: '전차 기지', lines: ['tank', 'mech', 'arty'] },
  airfield: { name: '활주로', lines: ['fighter', 'bomber', 'heli'] },
  lab: { name: '연구소', lines: [] },      // 유닛을 뽑지 않고 연구를 빠르게 한다(스펙 §6.4)
};
export const BUILDING_OF = Object.fromEntries(Object.entries(BUILDINGS).flatMap(([k, b]) => b.lines.map((l) => [l, k])));

// DMG[공격 줄기][표적 cls]. 0이면 그 표적을 때릴 수 없다.
export const DMG = {
  inf: { soft: 1, light: 0.6, heavy: 0.25, heli: 0.5, plane: 0 },
  mech: { soft: 1.1, light: 0.7, heavy: 0.3, heli: 0.5, plane: 0 },
  sf: { soft: 1.8, light: 1, heavy: 0.6, heli: 0.3, plane: 0 },
  tank: { soft: 1.8, light: 1.5, heavy: 1, heli: 0, plane: 0 },
  arty: { soft: 1.5, light: 1.2, heavy: 0.6, heli: 0, plane: 0 },
  fighter: { soft: 0, light: 0, heavy: 0, heli: 2, plane: 1.5 },
  bomber: { soft: 1.2, light: 1.5, heavy: 1, heli: 0, plane: 0 },
  heli: { soft: 0.8, light: 1.5, heavy: 2.2, heli: 0, plane: 0 },
};

export const C = {
  // 스펙이 정한 값
  START_SLOTS: 12,
  UNIT_CAP: 150,
  GROUND_CAP: 100,         // 150대 중 땅 유닛 몫
  AIR_CAP: 50,             // 150대 중 하늘 유닛 몫
  DEFENSE_BONUS: 1,        // 자기 거점에서 싸우면 공격력 +100%
  CAPTURE_RATE: 10,        // 점령력 1당 초당 게이지
  OFFLINE_RATE: 0.25,
  OFFLINE_MAX: 8 * 3600,
  // 튜닝 값
  START_MONEY: 100,
  CAPTURE_POWER_CAP: 5,
  HEAL_RATE: 0.05,         // 본진에서 초당 최대 체력의 비율
  DISPATCH_EVERY: 3,
  ATTACK_MARGIN: 1.2,      // 상대 거점은 지키는 힘의 이 배수가 모여야 친다
  AI_GRACE: 600,           // 초반 보호: 이 시각(초)까지 상대국은 플레이어 쪽 거점(A·C)을 치러 오지 않는다
  AIR_IDLE: 10,            // 때릴 것이 없는 하늘 유닛이 본진으로 돌아오기까지(초)
  AI_THINK_EVERY: 2,
  LADDER_STEP: 1.35,
  IMPROVED_STEP: 1.10,
  EVENTS_MAX: 500,
  // 길, 보급선, 철도(스펙 §13)
  RAIL_SPEED: 3,           // 두 끝을 쥔 편의 땅 유닛이 철도 위에서 빨라지는 배수
  RAIL_BASE: 2000,         // 첫 철도 값
  RAIL_GROWTH: 1.8,        // 철도 하나 깔 때마다 다음 값이 이만큼 곱해진다
  POINT_HEAL: 0.01,        // 보급된 자기 거점에서 초당 최대 체력의 비율
  RAIL_HEAL: 0.02,         // 본진에서 철도로만 이어진 자기 거점이면
  CUT_ATTACK: 0.5,         // 보급이 끊긴 곳에 선 땅 유닛의 공격력 배수
  AI_RAIL_SHARE: 0.25,     // 상대국(과 페이스 봇)은 철도 값이 돈의 이 비율 이하일 때만 깐다
  GRID: 160,               // 표적 찾기 격자 칸 크기(px)
};

const BUILD = {
  factory: { base: 60, growth: 2.6, upg: 40, upgGrowth: 1.7 },
  barracks: { base: 120, growth: 1.8, upg: 60, upgGrowth: 1.6 },
  depot: { base: 400, growth: 1.8, upg: 200, upgGrowth: 1.6 },
  airfield: { base: 800, growth: 1.8, upg: 400, upgGrowth: 1.6 },
  lab: { base: 1000, growth: 2.6, upg: 400, upgGrowth: 1.7 },
};

// 연구는 시대를 따른다: 같은 시대의 무기는 줄기가 달라도 연구 시간이 같다.
// 그래서 돈이 많은 쪽도 무기 수준은 시간만큼만 앞서 나간다(눈덩이를 늦춘다).
const R_TIME_GROWTH = 2;      // 시대가 하나 오를 때 연구 시간 배율
const R_COST_GROWTH = 2.5;    // 시대가 하나 오를 때 연구 비용 배율

// 사다리 칸(상한)의 시대. 사다리를 넘은 개량형은 6, 7, 8…로 이어진다
export function eraOf(line, cap) {
  const e = LINES[line].eras;
  return cap <= e.length ? e[cap - 1] : e[e.length - 1] + (cap - e.length);
}

// 레벨의 무기 이름. 사다리를 넘으면 "마지막 무기 개량 +n"
export function modelName(line, level) {
  const lad = LINES[line].ladder;
  if (level <= lad.length) return lad[level - 1];
  return `${lad[lad.length - 1]} 개량 +${level - lad.length}`;
}

// 체력·공격에 곱하는 레벨 배율
export function statMult(line, level) {
  const n = LINES[line].ladder.length;
  return C.LADDER_STEP ** (Math.min(level, n) - 1) * C.IMPROVED_STEP ** Math.max(0, level - n);
}

export const levelUpCost = (line, toLevel) => LINES[line].lvCost * 1.7 ** (toLevel - 2);
export const researchCost = (line, toCap) => LINES[line].rCost * R_COST_GROWTH ** (eraOf(line, toCap) - 1);
export const researchTime = (line, toCap) => LINES[line].rTime * R_TIME_GROWTH ** (eraOf(line, toCap) - 1);
export const factoryIncome = (level) => 4 * 1.2 ** (level - 1);
// 연구소 하나가 더해 주는 연구 속도. 연구 속도 = 1 + 연구소마다 이 값의 합.
// 레벨마다 일정하게 는다: 복리로 불리면 시대마다 2배인 연구 시간을 통째로 지워 버린다(스펙 §6.4)
export const labSpeed = (level) => 0.25 + 0.12 * (level - 1);
export const buildCost = (kind, owned) => BUILD[kind].base * BUILD[kind].growth ** owned;
export const upgradeCost = (kind, level) => BUILD[kind].upg * BUILD[kind].upgGrowth ** (level - 1);
export const prodTime = (line, buildingLevel) => LINES[line].build * 0.9 ** (buildingLevel - 1);
export const slotCost = (bought) => 2000 * 3 ** bought;
// 상대국 기본 수입: 첫 1시간은 x^1.2로 오르다 1시간 ≈ 830/초, 그 뒤 x^0.5에 AI_K를 곱한 것. x는 시간 단위.
// 상대국은 공장 없이 전부 군대에 쓰므로 AI_K < 1이다. 0.4·x^0.6이었다가 "상대국이 너무 빨리 강해져"
// 뒤 30초마다 손대는 봇에 맞춰 0.35·x^0.5로 낮췄다(스펙 §8.1)
export const AI_K = 0.35;
export const aiBaseIncome = (t) => { const x = t / 3600; return AI_K * (4 + 830 * (x < 1 ? x ** 1.2 : x ** 0.5)); };
// 상대국 연구 속도: 연구소 대신 플레이 시간에 따라 오른다. 보통 봇의 연구 속도(연구소 1~2개)의 시드 평균에
// 최소제곱으로 맞췄다(1시간 1.8배, 3시간 2.7배, 5시간 3.5배, 10시간 5배 남짓)
export const AI_RA = 4.7, AI_RTAU = 19500;
export const aiResearchSpeed = (t) => 1 + AI_RA * (1 - Math.exp(-t / AI_RTAU));
export const enemyPowerLevel = (t) => 1 + Math.floor(Math.log(aiBaseIncome(t) / aiBaseIncome(0)) / Math.log(1.5));
