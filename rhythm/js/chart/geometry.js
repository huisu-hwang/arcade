/* 길의 기하. 각도는 도(°), 수학 좌표(반시계 +, y 위). 타일 간 거리 = 궤도 반지름 = 1.
   돌던 행성은 진입 방향의 뒤(h + 180°)에서 출발해 spin 방향으로 Δ만큼 돌아 다음 타일 방향에 닿는다. */

const RAD = Math.PI / 180;

/** 반 바퀴(180°)에 half박이 걸릴 때, gap박 동안 도는 각도 */
export const deltaDeg = (gap, half) => 180 * gap / half;

/** [0, 360). 360에 아주 가까운 값은 0으로 붙인다(부동소수 찌꺼기). */
export function normDeg(a) {
  const r = ((a % 360) + 360) % 360;
  return r >= 360 - 1e-9 ? 0 : r;
}

/** (−180, 180] */
export function signedDeg(a) {
  const r = normDeg(a);
  return r > 180 ? r - 360 : r;
}

export const nextHeading = (h, s, delta) => normDeg(h + 180 + s * delta);

/** 타일 0을 원점에 두고 headings·xs·ys(길이 n+1)를 낸다. */
export function layout(startHeading, deltas, spins) {
  const headings = [startHeading], xs = [0], ys = [0];
  for (let i = 0; i < deltas.length; i++) {
    const h = nextHeading(headings[i], spins[i], deltas[i]);
    headings.push(h);
    xs.push(xs[i] + Math.cos(h * RAD));
    ys.push(ys[i] + Math.sin(h * RAD));
  }
  return { headings, xs, ys };
}

/** 축 타일(진입 방향 heading, 박 tileBeat)에서 도는 행성의 각도. 박의 함수라 템포가 변해도 음악과 함께 간다. */
export const orbitAngle = (heading, spin, half, tileBeat, beat) => heading + 180 + spin * 180 * (beat - tileBeat) / half;
