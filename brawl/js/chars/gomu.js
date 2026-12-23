/* 고무 — 팔다리가 길고 관절이 물렁한 고무 인간. 가장 흐느적거린다. 팔다리 줄무늬.
 * 필살기: 채찍 팔 · 늘어나는 펀치 · 갈고리(팔을 늘여 위를 잡고 끌어올리기). */

const P = {
  whipBack: { shF: -60, elF: 10, shB: 60, elB: 60, waist: -15, lean: -8 },
  whipFwd: { shF: 100, elF: 0, shB: 0, elB: 60, waist: 25, lean: 18 },
  whipLow: { shF: -50, elF: 0, shB: 40, elB: 60, waist: 15, lean: 10, hipF: 40, knF: -50, height: 0.9 },
  whipOver: { shF: 195, elF: 0, shB: 20, elB: 60, waist: -10, lean: -10, height: 1.03 },
  reachUp: { shF: 150, elF: 0, shB: 30, elB: 60, waist: -5, lean: -5 },
  jab: { shF: 76, elF: 4, shB: 30, elB: 115, waist: 12, lean: 10 },          // 키가 커서 조금 아래로 뻗는다
  stretchOut: { shF: 108, elF: 0, shB: 0, elB: 90, waist: 20, lean: 15, hipF: 30, knF: -30, hipB: -15, knB: -10 },
};

export const GOMU = {
  id: 'gomu',
  name: '고무',
  color: '#ef7fb4',
  accessory: 'stripes',
  build: { size: 1, limb: 1.3, thick: 0.8, mass: 0.9 },
  weight: 0.9,
  walk: 5.8,
  jump: 11,
  airJump: 10,
  airJumps: 1,
  motor: 0.7,
  // CPU 사거리표: 골반 간 거리 dx(m), 높이 차 dy(m, 상대가 위면 +). 테스트가 표 한가운데에서 실제로 맞는지 확인한다
  aiWant: 0.8,
  aiLedgeGap: 0.2,      // 갈고리는 모서리에 바짝 붙어 무대 높이에서 써야 손이 윗면에 걸린다
  ai: [
    { key: 'attack', dir: 'neutral', dx: [0.35,0.95], dy: [-0.7,0.9], role: 'fast', weight: 2 },
    { key: 'attack', dir: 'side', dx: [0.45,1.15], dy: [-0.7,0.9], role: 'kill' },
    { key: 'attack', dir: 'up', dx: [0.35,0.95], dy: [-0.3,1.8], role: 'antiAir' },
    { key: 'attack', dir: 'down', dx: [0.45,1.15], dy: [-0.7,0.5], role: 'fast' },
    { key: 'special', dir: 'neutral', dx: [0.6,1.35], dy: [-0.7,0.9], role: 'kill' },
    { key: 'special', dir: 'side', dx: [1.1,1.9], dy: [-0.6,0.8], role: 'kill' },
  ],
  moves: {
    // 채찍 잽: 손F (팔이 길다), 5/4/12
    neutral: {
      id: 'neutral', name: '채찍 잽', frames: 21,
      keys: [{ t: 0, pose: 'guard' }, { t: 2, pose: P.jab, stiff: 1.3 }, { t: 10, pose: 'guard', stiff: 0.7 }],
      hits: [{ from: 5, to: 10, parts: ['larmF'], dmg: 4, kb: { base: 3, growth: 2, angle: 30 }, vRef: 7 }],
    },
    // 휘두르기: 아래팔F, 8/6/18
    side: {
      id: 'side', name: '휘두르기', frames: 32,
      keys: [{ t: 0, pose: P.whipBack }, { t: 3, pose: P.whipFwd, stiff: 1.6 }, { t: 18, pose: 'guard', stiff: 0.6 }],
      hits: [{ from: 11, to: 18, parts: ['larmF'], dmg: 9, kb: { base: 6, growth: 12, angle: 30 }, vRef: 10 }],
    },
    // 올려 휘두르기: 아래팔F, 8/7/18
    up: {
      id: 'up', name: '올려 휘두르기', frames: 33,
      keys: [{ t: 0, pose: P.whipLow }, { t: 3, pose: P.whipOver, stiff: 1.6 }, { t: 18, pose: 'guard', stiff: 0.6 }],
      hits: [{ from: 10, to: 18, parts: ['larmF'], dmg: 9, kb: { base: 7, growth: 12, angle: 85 }, vRef: 10 }],
    },
    // 낮은 휘두르기: 정강이F, 7/6/18
    down: {
      id: 'down', name: '낮은 휘두르기', frames: 31,
      keys: [{ t: 0, pose: 'sweepWind' }, { t: 4, pose: 'sweepOut', stiff: 1 }, { t: 15, pose: 'idle', stiff: 0.6 }],
      hits: [{ from: 7, to: 13, parts: ['shinF'], dmg: 8, kb: { base: 5, growth: 11, angle: 15 }, vRef: 8 }],
    },
  },
  specials: {
    // 채찍 팔: 10/8/22. 아래팔이 1.8배로 늘어난다
    neutral: {
      id: 'sp-neutral', name: '채찍 팔', frames: 44,
      keys: [{ t: 0, pose: P.whipBack }, { t: 6, pose: P.whipFwd, stiff: 1.8 }, { t: 24, pose: 'guard', stiff: 0.6 }],
      hits: [{ from: 13, to: 22, parts: ['larmF'], dmg: 10, kb: { base: 7, growth: 13, angle: 35 }, vRef: 10 }],
      stretch: [{ from: 8, to: 26, parts: ['larmF'], scale: 1.8, rampIn: 2, rampOut: 6 }],
    },
    // 늘어나는 펀치: 14/6/28. 위팔·아래팔이 2.5배
    side: {
      id: 'sp-side', name: '늘어나는 펀치', frames: 48,
      keys: [{ t: 0, pose: 'windup' }, { t: 12, pose: P.stretchOut, stiff: 2.5 }, { t: 30, pose: 'guard', stiff: 0.6 }],
      hits: [{ from: 14, to: 22, parts: ['larmF'], dmg: 14, kb: { base: 7, growth: 15, angle: 25 }, vRef: 12 }],
      stretch: [{ from: 12, to: 30, parts: ['uarmF', 'larmF'], scale: 2.5, rampIn: 2, rampOut: 8 }],
    },
    // 갈고리: 8/20/24. 팔을 위·앞으로 3배까지 늘이고, 무대에 닿으면 붙잡아 끌어올린다
    up: {
      id: 'sp-up', name: '갈고리', frames: 52,
      keys: [{ t: 0, pose: P.reachUp, stiff: 2 }, { t: 30, pose: 'air', stiff: 0.6 }],
      hits: [{ from: 8, to: 28, parts: ['larmF'], dmg: 6, kb: { base: 5, growth: 6, angle: 80 }, vRef: 6 }],
      grapple: { from: 4, to: 30, parts: ['uarmF', 'larmF'], scale: 3, rampIn: 6, pull: 20 },
      specialFall: true,
    },
  },
};
