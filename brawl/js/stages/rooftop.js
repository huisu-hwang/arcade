/* 옥상: 본 발판(14m × 1m, 윗면 y=0) + 한쪽 통과 발판 2개(3.5m, 윗면 y=2.3, x=±3.5).
 * 발판 높이는 한 번 점프(발이 약 2.4m 오름)로 올라설 수 있게 잡았다. */

export const ROOFTOP = {
  id: 'rooftop',
  name: '옥상',
  theme: 'rooftop',
  bodies: [
    { box: [7, 0.5], x: 0, y: -0.5 },
    { box: [1.75, 0.15], x: -3.5, y: 2.15, oneWay: true },
    { box: [1.75, 0.15], x: 3.5, y: 2.15, oneWay: true },
  ],
  blast: { left: -14, right: 14, top: 12, bottom: -8 },
  spawns: [
    { x: -3, y: 0, facing: 1 },
    { x: 3, y: 0, facing: -1 },
    { x: -1, y: 0, facing: 1 },
    { x: 1, y: 0, facing: -1 },
  ],
  respawn: { x: 0, y: 6 },
};
