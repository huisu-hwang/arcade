/* 뭉치 — 크고 무거운 장사. 느리지만 잘 안 날아가고 한 방이 세다. 빨간 머리띠.
 * 필살기: 풍차 · 어깨 돌진 · 슈퍼 어퍼컷. */

const P = {
  hookWind: { shF: 60, elF: 120, shB: 40, elB: 110, waist: -10, lean: -5 },
  hookOut: { shF: 85, elF: 55, shB: 30, elB: 110, waist: 25, lean: 15 },
  hammerUp: { shF: 175, elF: 30, shB: 60, elB: 90, waist: -15, lean: -10 },
  hammerDown: { shF: 60, elF: 5, shB: 20, elB: 90, waist: 40, lean: 32, hipF: 35, knF: -40, height: 0.9 },
  headLow: { neck: 35, waist: 35, lean: 30, shF: 20, elF: 90, hipF: 60, knF: -80, hipB: 30, knB: -70, height: 0.8 },
  headUp: { neck: 10, waist: 15, lean: 20, shF: 0, elF: 30, shB: 0, elB: 30, hipF: 10, knF: -5, hipB: -5, knB: -5, height: 1.08 },
  stompUp: { hipF: 100, knF: -90, hipB: -5, knB: -10, waist: -5, lean: -5, shF: 60, elF: 60 },
  stompDown: { hipF: 30, knF: -5, hipB: -10, knB: -15, waist: 15, lean: 10, height: 0.95 },
  millA: { shF: 185, elF: 0, shB: 0, elB: 0, waist: 0, lean: 0 },
  millB: { shF: 0, elF: 0, shB: 185, elB: 0, waist: 0, lean: 0 },
  crouch: { hipF: 50, knF: -70, hipB: 30, knB: -60, waist: 20, lean: 10, shF: 30, elF: 110, height: 0.82 },
  charge: { shF: 15, elF: 125, shB: 10, elB: 125, waist: 35, lean: 38, hipF: 40, knF: -40, hipB: -20, knB: -20 },
};

export const MUNGCHI = {
  id: 'mungchi',
  name: '뭉치',
  color: '#6fbf4a',
  accessory: 'headband',
  build: { size: 1.15, limb: 0.95, thick: 1.4, mass: 1.6 },
  weight: 1.35,
  walk: 4.8,
  jump: 10,
  airJump: 9,
  airJumps: 1,
  motor: 1.4,
  // CPU 사거리표: 골반 간 거리 dx(m), 높이 차 dy(m, 상대가 위면 +). 테스트가 표 한가운데에서 실제로 맞는지 확인한다
  aiWant: 0.65,
  ai: [
    { key: 'attack', dir: 'neutral', dx: [0.45,0.85], dy: [-0.7,0.9], role: 'fast', weight: 2 },
    { key: 'attack', dir: 'side', dx: [0.5,1.05], dy: [-0.7,0.9], role: 'kill' },
    { key: 'attack', dir: 'up', dx: [0.45,0.85], dy: [-0.3,1.8], role: 'antiAir' },
    { key: 'attack', dir: 'down', dx: [0.5,1.1], dy: [-0.7,0.5], role: 'fast' },
    { key: 'special', dir: 'neutral', dx: [0.45,0.95], dy: [-0.7,0.9], role: 'fast' },
    { key: 'special', dir: 'side', dx: [1.4,3.4], dy: [-0.6,0.8], role: 'kill', travel: 3.5 },
  ],
  moves: {
    // 훅: 손F, 6/4/12
    neutral: {
      id: 'neutral', name: '훅', frames: 22,
      keys: [{ t: 0, pose: P.hookWind }, { t: 3, pose: P.hookOut, stiff: 1 }, { t: 12, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 6, to: 10, parts: ['larmF', 'uarmF'], dmg: 6, kb: { base: 4, growth: 3, angle: 35 }, vRef: 6 }],
    },
    // 해머 펀치: 손F, 9/5/20
    side: {
      id: 'side', name: '해머 펀치', frames: 34,
      keys: [{ t: 0, pose: P.hammerUp }, { t: 6, pose: P.hammerDown, stiff: 1 }, { t: 18, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 9, to: 14, parts: ['larmF', 'uarmF'], dmg: 13, kb: { base: 7, growth: 14, angle: 35 }, vRef: 9 }],
    },
    // 박치기: 머리, 9/6/20
    up: {
      id: 'up', name: '박치기', frames: 35,
      keys: [{ t: 0, pose: P.headLow }, { t: 5, pose: P.headUp, stiff: 1.3 }, { t: 18, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 5, to: 13, parts: ['head', 'chest'], dmg: 12, kb: { base: 8, growth: 14, angle: 88 }, vRef: 5 }],
      forces: [{ from: 5, to: 9, on: 'chest', accel: [10, 4] }],      // 앞·위로 들이받는다
    },
    // 발 구르기: 발F, 8/6/18
    down: {
      id: 'down', name: '발 구르기', frames: 32,
      keys: [{ t: 0, pose: P.stompUp }, { t: 5, pose: P.stompDown, stiff: 1 }, { t: 16, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 8, to: 14, parts: ['shinF'], dmg: 11, kb: { base: 6, growth: 12, angle: 15 }, vRef: 7 }],
    },
  },
  specials: {
    // 풍차: 10/30/20. 팔을 번갈아 휘두르며 6번 맞힌다. 천천히 걸을 수 있다
    neutral: {
      id: 'sp-neutral', name: '풍차', frames: 60,
      keys: [
        { t: 0, pose: P.crouch },
        ...[10, 15, 20, 25, 30, 35].map((t, i) => ({ t, pose: i % 2 ? P.millB : P.millA, stiff: 1 })),
        { t: 40, pose: 'idle', stiff: 0.7 },
      ],
      hits: [10, 15, 20, 25, 30, 35].map((from, i) => ({
        from, to: from + 5, parts: ['larmF', 'uarmF', 'larmB', 'uarmB'], dmg: 2,
        kb: i < 5 ? { base: 2, growth: 0, angle: 45 } : { base: 6, growth: 11, angle: 45 }, vRef: 5,
      })),
      walkable: 0.4,
    },
    // 어깨 돌진: 12/14/22. 앞으로 12m/s
    side: {
      id: 'sp-side', name: '어깨 돌진', frames: 48,
      keys: [{ t: 0, pose: P.crouch }, { t: 12, pose: P.charge, stiff: 1 }, { t: 26, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 12, to: 26, parts: ['chest', 'uarmF', 'head'], dmg: 13, kb: { base: 7, growth: 13, angle: 25 }, vRef: 10 }],
      launch: [{ at: 12, vx: 12 }, { at: 26, vx: 2 }],
      slide: [12, 26],
    },
    // 슈퍼 어퍼컷: 6/12/30. 위로 14m/s
    up: {
      id: 'sp-up', name: '슈퍼 어퍼컷', frames: 48,
      keys: [{ t: 0, pose: 'crouchLow' }, { t: 6, pose: 'uppercutHigh', stiff: 1 }, { t: 18, pose: 'air', stiff: 0.6 }],
      hits: [{ from: 6, to: 18, parts: ['larmF', 'uarmF'], dmg: 12, kb: { base: 7, growth: 12, angle: 80 }, vRef: 10 }],
      launch: [{ at: 6, vy: 14 }],
      specialFall: true,
    },
  },
};
