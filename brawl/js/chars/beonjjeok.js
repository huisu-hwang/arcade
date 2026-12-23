/* 번쩍 — 기준 체격. 고글과 가슴 번개 무늬. 필살기: 에너지 공 · 번개 돌진 · 로켓 점프.
 * 프레임 표기: 시작/활성/회복 (60fps). kb: base/growth, 각도는 앞보기 기준 도(0=앞, 90=위). */

export const BEONJJEOK = {
  id: 'beonjjeok',
  name: '번쩍',
  color: '#f2c84b',
  accessory: 'goggles',
  build: { size: 1, limb: 1, thick: 1, mass: 1 },
  weight: 1.0,           // 넉백을 나누는 체중 배율
  walk: 6.0,
  jump: 11,
  airJump: 10,
  airJumps: 1,
  motor: 1.0,
  // CPU 사거리표: 골반 간 거리 dx(m), 높이 차 dy(m, 상대가 위면 +). 테스트가 표 한가운데에서 실제로 맞는지 확인한다
  aiWant: 0.6,
  ai: [
    { key: 'attack', dir: 'neutral', dx: [0.35,0.75], dy: [-0.7,0.9], role: 'fast', weight: 2 },
    { key: 'attack', dir: 'side', dx: [0.4,0.95], dy: [-0.7,0.9], role: 'kill' },
    { key: 'attack', dir: 'up', dx: [0.35,0.95], dy: [-0.3,1.8], role: 'antiAir' },
    { key: 'attack', dir: 'down', dx: [0.4,0.95], dy: [-0.7,0.5], role: 'fast' },
    { key: 'special', dir: 'neutral', dx: [1.6,4.5], dy: [-1,1], role: 'ranged' },
    { key: 'special', dir: 'side', dx: [1.6,4], dy: [-0.6,0.8], role: 'kill', travel: 5.5 },
  ],
  moves: {
    // 잽: 손F, 4/4/10
    neutral: {
      id: 'neutral', name: '잽', frames: 18,
      keys: [{ t: 0, pose: 'guard' }, { t: 2, pose: 'jabOut', stiff: 1 }, { t: 9, pose: 'guard', stiff: 0.8 }],
      hits: [{ from: 4, to: 8, parts: ['larmF'], dmg: 4, kb: { base: 3, growth: 2, angle: 30 }, vRef: 6 }],
    },
    // 스트레이트: 손F, 6/5/16
    side: {
      id: 'side', name: '스트레이트', frames: 27,
      keys: [{ t: 0, pose: 'windup' }, { t: 4, pose: 'straightOut', stiff: 1 }, { t: 14, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 6, to: 11, parts: ['larmF'], dmg: 9, kb: { base: 6, growth: 12, angle: 30 }, vRef: 8 }],
      forces: [{ from: 4, to: 8, on: 'pelvis', accel: [10, 0] }],
    },
    // 올려치기: 손F, 7/6/16
    up: {
      id: 'up', name: '올려치기', frames: 29,
      keys: [{ t: 0, pose: 'crouchLow' }, { t: 5, pose: 'uppercutHigh', stiff: 1 }, { t: 16, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 7, to: 13, parts: ['larmF', 'uarmF'], dmg: 9, kb: { base: 7, growth: 13, angle: 85 }, vRef: 8 }],
    },
    // 다리 쓸기: 발F, 6/5/16
    down: {
      id: 'down', name: '다리 쓸기', frames: 27,
      keys: [{ t: 0, pose: 'sweepWind' }, { t: 4, pose: 'sweepOut', stiff: 1 }, { t: 14, pose: 'idle', stiff: 0.7 }],
      hits: [{ from: 6, to: 11, parts: ['shinF'], dmg: 8, kb: { base: 5, growth: 11, angle: 20 }, vRef: 8 }],
    },
  },
  specials: {
    // 에너지 공: 12/–/20. 튕기는 공, 동시에 하나만
    neutral: {
      id: 'sp-neutral', name: '에너지 공', frames: 32,
      keys: [
        { t: 0, pose: { shF: 50, elF: 130, shB: 40, elB: 130, waist: -5, lean: -6 } },
        { t: 10, pose: { shF: 95, elF: 0, shB: 85, elB: 10, waist: 15, lean: 14 }, stiff: 1 },
        { t: 22, pose: 'guard', stiff: 0.7 },
      ],
      hits: [],
      projectile: {
        at: 12, part: 'larmF', speed: 11, r: 0.18, mass: 0.5, restitution: 0.7, gravityScale: 0.5, life: 2, bounces: 3,
        hit: { dmg: 7, kb: { base: 5, growth: 6, angle: 40 }, vRef: 11 },
      },
    },
    // 번개 돌진: 10/12/24. 수평 20m/s, 12프레임 동안 중력 무시
    side: {
      id: 'sp-side', name: '번개 돌진', frames: 46,
      keys: [
        { t: 0, pose: { shF: 30, elF: 120, shB: 30, elB: 120, hipF: 40, knF: -80, waist: -10, lean: -10, height: 0.8 } },
        { t: 10, pose: { shF: 120, elF: 0, shB: 110, elB: 0, hipF: -10, knF: -10, hipB: -20, knB: -10, waist: 40, lean: 55 }, stiff: 1 },
        { t: 24, pose: 'air', stiff: 0.6 },
      ],
      hits: [{ from: 10, to: 22, parts: ['chest', 'head', 'uarmF', 'larmF'], dmg: 10, kb: { base: 6, growth: 11, angle: 30 }, vRef: 15 }],
      launch: [{ at: 10, vx: 20, vy: 1 }, { at: 22, vx: 3 }],   // 돌진이 끝나면 딱 멈춘다 (안 그러면 무대 밖까지 날아간다)
      noGravity: [10, 22],
      slide: [10, 22],
    },
    // 로켓 점프: 4/30/30. 30프레임 동안 위로 34m/s²(중력 25를 이기고 남는 9), ←→로 ±25°. 발 아래 불꽃에 닿으면 맞는다
    up: {
      id: 'sp-up', name: '로켓 점프', frames: 64,
      keys: [
        { t: 0, pose: { hipF: 50, knF: -80, hipB: 40, knB: -80, height: 0.8 } },
        { t: 4, pose: { shF: 165, elF: 10, shB: 155, elB: 10, hipF: 5, knF: -5, hipB: -5, knB: -5, lean: 0 }, stiff: 1 },
        { t: 34, pose: 'air', stiff: 0.6 },
      ],
      hits: [{ from: 4, to: 34, parts: ['shinF', 'shinB'], dmg: 5, kb: { base: 4, growth: 5, angle: -60 }, vRef: 6 }],
      launch: [{ at: 4, vy: 3 }],
      rocket: { from: 4, to: 34, accel: 34, tilt: 25 },
      specialFall: true,
    },
  },
};
