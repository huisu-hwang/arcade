/* 홈 단면을 길을 따라 쓸어 삼각형 메시를 만든다.
 * 단면은 수평 진행 방향 h에 수직인 연직면 위에 놓는다(경사에 수직이 아니다).
 * 그래야 경사가 다른 두 조각의 이음매 단면이 똑같아진다. right = h × up. */
import { add, sub, scale, cross, norm, len, rotY, toWorld, yawOf } from './geom.js';

const RAD = Math.PI / 180;
const UP = [0, 1, 0];

/** 왼쪽 벽 꼭대기 [−w/2, wallL] → 둥근 바닥 → 오른쪽 벽 꼭대기 [w/2, wallR]. 점 개수는 늘 2 + 2(cornerSegs+1). */
export function troughProfile({ width, wallL, wallR, corner, cornerSegs = 4 }) {
  const hw = width / 2, c = corner;
  const pts = [[-hw, wallL]];
  for (let i = 0; i <= cornerSegs; i++) {
    const a = Math.PI + (i / cornerSegs) * (Math.PI / 2);
    pts.push([i === 0 ? -hw : -hw + c + c * Math.cos(a), i === cornerSegs ? 0 : c + c * Math.sin(a)]);
  }
  for (let i = 0; i <= cornerSegs; i++) {
    const a = 1.5 * Math.PI + (i / cornerSegs) * (Math.PI / 2);
    pts.push([i === cornerSegs ? hw : hw - c + c * Math.cos(a), i === 0 ? 0 : c + c * Math.sin(a)]);
  }
  pts.push([hw, wallR]);
  return pts;
}

/** 단면을 표본마다 놓고 이웃 표본끼리 띠로 잇는다. 삼각형 (a,b,c),(b,d,c) — 바닥 법선이 위. */
export function sweep(samples, profileOrFn) {
  const profAt = typeof profileOrFn === 'function' ? profileOrFn : () => profileOrFn;
  const P = profAt(0).length, n = samples.length;
  const vertices = new Float64Array(n * P * 3);
  let w = 0;
  for (let k = 0; k < n; k++) {
    const s = samples[k], prof = profAt(k);
    if (prof.length !== P) throw new Error('단면마다 점 개수가 같아야 한다');
    for (const [lat, u] of prof) {
      const p = add(add(s.pos, scale(s.right, lat)), scale(s.up, u));
      vertices[w++] = p[0]; vertices[w++] = p[1]; vertices[w++] = p[2];
    }
  }
  const indices = new Uint32Array((n - 1) * (P - 1) * 6);
  w = 0;
  for (let k = 0; k < n - 1; k++) {
    for (let j = 0; j < P - 1; j++) {
      const a = k * P + j, b = a + 1, c = a + P, d = c + 1;
      indices[w++] = a; indices[w++] = b; indices[w++] = c;
      indices[w++] = b; indices[w++] = d; indices[w++] = c;
    }
  }
  return { vertices, indices };
}

/** 단면을 막는 벽(무게중심에서 부채꼴). 단면은 볼록이라 부채꼴로 덮인다. */
export function capMesh(sample, profile) {
  const P = profile.length;
  const pts = profile.map(([lat, u]) => add(add(sample.pos, scale(sample.right, lat)), scale(sample.up, u)));
  const c = scale(pts.reduce((acc, p) => add(acc, p), [0, 0, 0]), 1 / P);
  const vertices = new Float64Array((P + 1) * 3);
  pts.concat([c]).forEach((p, i) => { vertices[i * 3] = p[0]; vertices[i * 3 + 1] = p[1]; vertices[i * 3 + 2] = p[2]; });
  const indices = [];
  for (let j = 0; j < P; j++) indices.push(P, j, (j + 1) % P);
  return { vertices, indices: new Uint32Array(indices) };
}

/** 표본들을 틀 위에 옮긴다(위치는 toWorld, 방향은 yaw만큼 회전). */
export function placePath(samples, frame) {
  return samples.map((smp) => ({
    ...smp,
    pos: toWorld(frame, smp.pos),
    fwd: rotY(smp.fwd, frame.yaw), up: rotY(smp.up, frame.yaw), right: rotY(smp.right, frame.yaw),
  }));
}

/** 위치들에서 누적 호 길이 s를 다시 센다. */
export function remeasure(samples) { return withLengths(samples); }

function withLengths(samples) {
  let s = 0;
  return samples.map((smp, i) => {
    if (i > 0) s += len(sub(smp.pos, samples[i - 1].pos));
    return { ...smp, s };
  });
}

/** 수평 방향 h와 (선택) 기울기 쪽 수평 단위벡터 inward, 기울기 각 b로 연직 단면 축을 만든다. */
function frameVectors(h, inward, b) {
  const up = inward ? add(scale(UP, Math.cos(b)), scale(inward, Math.sin(b))) : UP.slice();
  return { up, right: cross(h, up) };
}

/** 직선 내리막. length는 수평 길이. */
export function straightPath({ length, grade, n }) {
  const tg = Math.tan(grade * RAD);
  const fwd = norm([1, -tg, 0]), h = [1, 0, 0];
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = (length * i) / (n - 1);
    out.push({ pos: [x, -x * tg, 0], fwd: fwd.slice(), ...frameVectors(h, null, 0) });
  }
  return withLengths(out);
}

/** 기운 호. angle(°) 양수 = 왼쪽(−Z) 회전. 수평 호 길이 R·|angle|에 따라 tan(grade)만큼 내려간다.
 *  기울기는 bank·sin(πt) — 양끝 0이라 표준 단면과 이어진다. */
export function arcPath({ radius: R, angle, grade, bank, n, halfWidth = 0 }) {
  const sg = Math.sign(angle) || 1, A = Math.abs(angle) * RAD, tg = Math.tan(grade * RAD);
  // halfWidth > 0: 가운데 선 높이를 바꿔 단면 안 모든 옆 위치가 내리막이게 한다. 기울기가 생기는 앞 절반은 바깥
  // 가장자리가, 풀리는 뒤 절반은 안쪽 가장자리가 halfWidth·sin(기울기)만큼 오르려 하는데, 그만큼 더 내려 준다.
  // 남는 기울기 m = tg − 2·halfWidth·sin(bank)/L이 모든 옆 줄의 최소 내리막(부르는 쪽이 m > 0을 맞춘다).
  const L = R * A, bm = Math.sin(bank * RAD), m = tg - (2 * halfWidth * bm) / L;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), th = A * t;
    const b = bank * RAD * Math.sin(Math.PI * t);
    const V = t <= 0.5 ? Math.sin(b) : 2 * bm - Math.sin(b);       // sin(기울기)가 지금까지 오르내린 양
    const y = halfWidth > 0 ? -halfWidth * V - m * R * th : -(R * th) * tg;
    const pos = [R * Math.sin(th), y, sg * (R * Math.cos(th) - R)];
    const h = [Math.cos(th), 0, -sg * Math.sin(th)];
    const inward = [-Math.sin(th), 0, -sg * Math.cos(th)];
    out.push({ pos, fwd: norm([h[0], -tg, h[2]]), ...frameVectors(h, inward, b) });
  }
  return withLengths(out);
}

/** b를 a의 끝 위치·수평 방향에 이어 붙인다(겹치는 첫 표본은 뺀다). */
export function joinPaths(a, b) {
  const end = a.at(-1);
  const frame = { pos: end.pos, yaw: yawOf(norm([end.fwd[0], 0, end.fwd[2]])) };
  return withLengths([...a, ...placePath(b.slice(1), frame)]);
}
