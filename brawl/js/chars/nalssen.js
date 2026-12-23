/* 날쌘 — 작고 가벼운 발차기 장인. 3단 점프, 빠르지만 잘 날아간다. 펄럭이는 스카프.
 * 필살기: 연속 발차기 · 날아차기 대시 · 회오리 발차기. */

const P = {
  chamberF: { hipF: 95, knF: -110, hipB: -5, knB: -15, lean: -5, shF: 50, elF: 100 },
  kickF: { hipF: 100, knF: -5, hipB: -10, knB: -15, lean: -12, waist: -8, shF: 40, elF: 90, shB: 60, elB: 80 },
  kickB: { hipB: 100, knB: -5, hipF: -10, knF: -15, lean: -12, waist: -8, shF: 60, elF: 80, shB: 40, elB: 90 },
  roundWind: { hipF: 60, knF: -120, hipB: -5, knB: -15, waist: -15, lean: -10, shF: 70, elF: 90 },
  roundKick: { hipF: 115, knF: -10, hipB: 0, knB: -20, waist: -20, lean: -22, shF: -20, elF: 40, shB: 80, elB: 60 },
  flipKick: { hipF: 130, knF: -5, hipB: -20, knB: -10, waist: -25, lean: -40, shF: -40, elF: 20, shB: -30, elB: 20 },
  sweepWindB: { hipF: 70, knF: -120, hipB: 60, knB: -120, waist: 30, lean: 25, shF: 60, elF: 60, height: 0.6 },
  sweepOutB: { hipF: 70, knF: -130, hipB: 85, knB: -5, waist: 35, lean: 30, shF: -20, elF: 40, shB: 60, elB: 60, height: 0.55 },
  flyKick: { hipF: 95, knF: -5, hipB: -30, knB: -60, waist: -10, lean: -15, shF: -20, elF: 30, shB: 40, elB: 60 },
  tornado: { hipF: 100, knF: -5, hipB: -40, knB: -5, shF: 95, elF: 0, shB: 95, elB: 0, waist: 0, lean: 0 },
};

const kick = (from, last) => ({
  from, to: from + 4, dmg: 3,
  kb: last ? { base: 5, growth: 9, angle: 35 } : { base: 2, growth: 0, angle: 30 }, vRef: 6,
});

export const NALSSEN = {
  id: 'nalssen',
  name: '날쌘',
  color: '#3fc1d9',
  accessory: 'scarf',
  build: { size: 0.85, limb: 1, thick: 0.9, mass: 0.65 },
  weight: 0.75,
  walk: 7.5,
  jump: 12,
  airJump: 11,
  airJumps: 2,
  motor: 0.9,
  // CPU 사거리표: 골반 간 거리 dx(m), 높이 차 dy(m, 상대가 위면 +). 테스트가 표 한가운데에서 실제로 맞는지 확인한다
  aiWant: 0.6,
  ai: [
    { key: 'attack', dir: 'neutral', dx: [0.35,0.85], dy: [-0.7,0.9], role: 'fast', weight: 2 },
    { key: 'attack', dir: 'side', dx: [0.4,1.05], dy: [-0.7,0.9], role: 'kill' },
    { key: 'attack', dir: 'up', dx: [0.35,1.1], dy: [-0.3,1.8], role: 'antiAir' },
    { key: 'attack', dir: 'down', dx: [0.35,0.75], dy: [-0.7,0.5], role: 'fast' },
    { key: 'special', dir: 'neutral', dx: [0.4,1.05], dy: [-0.7,0.9], role: 'fast' },
    { key: 'special', dir: 'side', dx: [1.6,4], dy: [-0.6,0.8], role: 'kill', travel: 5.5 },
  ],
  moves: {
    // 앞차기: 발F, 3/4/8
    neutral: {
      id: 'neutral', name: '앞차기', frames: 15,
      keys: [{ t: 0, pose: P.chamberF }, { t: 2, pose: P.kickF, stiff: 1 }, { t: 7, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 3, to: 7, parts: ['shinF'], dmg: 3, kb: { base: 3, growth: 2, angle: 30 }, vRef: 6 }],
    },
    // 돌려차기: 발F, 5/5/14
    side: {
      id: 'side', name: '돌려차기', frames: 24,
      keys: [{ t: 0, pose: P.roundWind }, { t: 3, pose: P.roundKick, stiff: 1 }, { t: 10, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 5, to: 10, parts: ['shinF'], dmg: 8, kb: { base: 5, growth: 11, angle: 30 }, vRef: 8 }],
    },
    // 공중제비 차기: 발F, 6/6/14
    up: {
      id: 'up', name: '공중제비 차기', frames: 26,
      keys: [{ t: 0, pose: 'crouchLow' }, { t: 4, pose: P.flipKick, stiff: 1 }, { t: 12, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 6, to: 12, parts: ['shinF', 'thighF'], dmg: 8, kb: { base: 6, growth: 12, angle: 85 }, vRef: 8 }],
    },
    // 쓸어차기: 발B, 5/5/14
    down: {
      id: 'down', name: '쓸어차기', frames: 24,
      keys: [{ t: 0, pose: P.sweepWindB }, { t: 3, pose: P.sweepOutB, stiff: 1 }, { t: 10, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 5, to: 10, parts: ['shinB'], dmg: 7, kb: { base: 4, growth: 10, angle: 20 }, vRef: 7 }],
    },
  },
  specials: {
    // 연속 발차기: 6/24/14. 앞발·뒷발을 번갈아 4번
    neutral: {
      id: 'sp-neutral', name: '연속 발차기', frames: 44,
      keys: [
        { t: 0, pose: P.chamberF },
        { t: 4, pose: P.kickF, stiff: 1 }, { t: 10, pose: P.kickB, stiff: 1 },
        { t: 16, pose: P.kickF, stiff: 1 }, { t: 22, pose: P.kickB, stiff: 1 },
        { t: 30, pose: 'idle', stiff: 0.7 },
      ],
      hits: [
        { ...kick(6, false), parts: ['shinF'] }, { ...kick(12, false), parts: ['shinB'] },
        { ...kick(18, false), parts: ['shinF'] }, { ...kick(24, true), parts: ['shinB'] },
      ],
    },
    // 날아차기 대시: 8/16/20. 앞 15m/s, 위 3m/s. 공중에선 한 번만
    side: {
      id: 'sp-side', name: '날아차기 대시', frames: 44,
      keys: [{ t: 0, pose: P.roundWind }, { t: 8, pose: P.flyKick, stiff: 1 }, { t: 24, pose: 'air', stiff: 0.6 }],
      hits: [{ from: 8, to: 24, parts: ['shinF', 'thighF'], dmg: 11, kb: { base: 7, growth: 12, angle: 30 }, vRef: 12 }],
      launch: [{ at: 8, vx: 15, vy: 3 }, { at: 24, vx: 3 }],
      slide: [8, 24],
      airOnce: true,
    },
    // 회오리 발차기: 5/24/25. 위로 15m/s, 몸이 돌며 3번
    up: {
      id: 'sp-up', name: '회오리 발차기', frames: 54,
      keys: [{ t: 0, pose: 'crouchLow' }, { t: 5, pose: P.tornado, stiff: 1 }, { t: 29, pose: 'air', stiff: 0.6 }],
      hits: [
        { from: 5, to: 13, parts: ['shinF', 'shinB'], dmg: 3, kb: { base: 2, growth: 0, angle: 70 }, vRef: 8 },
        { from: 13, to: 21, parts: ['shinF', 'shinB'], dmg: 3, kb: { base: 2, growth: 0, angle: 70 }, vRef: 8 },
        { from: 21, to: 29, parts: ['shinF', 'shinB'], dmg: 3, kb: { base: 6, growth: 9, angle: 75 }, vRef: 8 },
      ],
      launch: [{ at: 5, vy: 15 }],
      spin: { from: 5, to: 29, w: 16 },
      specialFall: true,
    },
  },
};
