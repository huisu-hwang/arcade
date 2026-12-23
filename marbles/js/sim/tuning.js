/* 튜닝 상수를 한곳에. 길이 단위 1 = 1cm, 구슬 반지름 1, 시간은 초. */

export const TUNING = {
  step: 1 / 120, maxStepsPerFrame: 10,
  gravity: 981, lengthUnit: 2,
  radius: 1, density: 1,
  marbleFriction: 0.4, marbleRestitution: 0.3,
  trackFriction: 0.4, trackRestitution: 0.3,
  linearDamping: 0.8, angularDamping: 0.2,
  trackWidth: 12, wallHeight: 5, cornerRadius: 2, bankWallExtra: 3, bankKeepSlope: 0.5,
  readyTime: 4, intermission: 10,
  stuckTime: 3, stuckEpsilon: 0.5, maxNudges: 3, nudgeSpeed: 40,
  fallMargin: 40, finishGrace: 30, raceTimeLimit: 300,
  funnelHole: 2.6, funnelChute: 24, funnelInset: 8, funnelGap: 4, funnelWall: 3, funnelFall: 6, funnelTurns: 4,
};
