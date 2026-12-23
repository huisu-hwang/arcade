/* n중 진자. 각도 θ_i는 연직 기준(매달린 방향이 0), 화면 y는 아래가 양수.
 * θ는 감지 않고 누적한다 — 플립 판정이 이 성질을 쓴다. (스펙 §4.1~4.2)
 *
 *   M(θ)·θ̈ = b(θ, θ̇)
 *   M_ij = μ_max(i,j) · l_i · l_j · cos(θ_i − θ_j)
 *   b_i  = −Σ_j μ_max(i,j) · l_i · l_j · sin(θ_i − θ_j) · θ̇_j²  −  g·μ_i·l_i·sin θ_i  +  Q_i
 *
 * 적분은 서브스텝마다 진자 수 × 2(쌍둥이)번 돈다. 그래서 배열을 새로 만들지 않고 관절 수별 작업 공간을 재사용한다.
 * 계산 순서는 배열을 새로 만들던 예전 판과 같아서 결과가 비트 단위로 같다.
 */

import { STIFF_REF, STIFF_POW } from './constants.js';


export function createPendulum(n = 2) {
  return { theta: new Array(n).fill(0), omega: new Array(n).fill(0) };
}

/** 관절 하나 추가. 새 막대는 마지막 막대와 같은 각도, 각속도 0. */
export function withJoint(p) {
  const last = p.theta[p.theta.length - 1];
  return { theta: [...p.theta, last], omega: [...p.omega, 0] };
}

/** 물리 파라미터 묶음. 막대는 총길이 L을, 추는 총질량 n·m을 나눠 갖는다.
 * massRatio·lenRatio는 맨 아래/맨 위의 비. 그 사이는 기하급수로 잇는다(k=0이 맨 위).
 * 둘 다 1이면 예전처럼 똑같이 나눈다 — 비트 단위로 같은 결과를 내도록 그 경우는 따로 계산한다.
 * 비율은 0보다 큰 유한한 값이어야 한다(다이얼이 보장한다). */
export function makePhys(n, L, m, g, massRatio = 1, lenRatio = 1) {
  if (massRatio === 1 && lenRatio === 1) {
    const l = new Array(n).fill(L / n);
    const masses = new Array(n).fill(m);
    const mu = new Array(n);
    for (let i = 0; i < n; i++) mu[i] = m * (n - i);
    return { n, L, l, masses, mu, g, M: n * m };
  }
  const shares = (r) => {
    const w = [];
    for (let k = 0; k < n; k++) w.push(n > 1 ? r ** (k / (n - 1)) : 1);
    const s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
  };
  const l = shares(lenRatio).map((x) => x * L);
  const masses = shares(massRatio).map((x) => x * n * m);
  const mu = new Array(n);
  let acc = 0;
  for (let i = n - 1; i >= 0; i--) { acc += masses[i]; mu[i] = acc; }
  return { n, L, l, masses, mu, g, M: n * m };
}

/** 뻣뻣함 추정치 ω_s(rad/s) = √(g · max_i (μ_i / m_i)(1/l_i + 1/l_{i+1})). 위치·속도와 무관한 정적 값이다.
 * 추 i는 위아래 막대의 장력(대략 μ_i·g)에 묶인 구슬처럼 떤다. 아래가 무겁고(μ_i/m_i가 크다) 위가 짧은 비율이면
 * 이 떨림이 아주 빨라지고, ω·dt가 RK4의 안정 한계에 가까워지면 적분이 발산한다. */
export function stiffOmega(phys) {
  const { l, masses, mu, g } = phys;
  const n = l.length;
  let F = 0;
  for (let i = 0; i < n; i++) F = Math.max(F, (mu[i] / masses[i]) * (1 / l[i] + (i + 1 < n ? 1 / l[i + 1] : 0)));
  return Math.sqrt(g * F);
}

/** dt 한 번을 몇 개의 RK4 스텝으로 나눌지. ω_s·dt가 STIFF_REF 이하면 1(나누지 않는다 — 예전과 비트 단위로 같다).
 * 넘는 것은 주로 극단 비율이지만, 중립 비율이라도 팔이 짧고 중력이 크고 관절이 많으면 넘을 수 있다(그때는 2). */
export function substepCount(omegaStiff, dt) {
  const r = (omegaStiff * dt) / STIFF_REF;
  return r > 1 ? Math.ceil(r ** STIFF_POW) : 1;
}

/** 추 위치(피벗 기준). */
export function bobPositions(theta, l) {
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < theta.length; i++) {
    x += l[i] * Math.sin(theta[i]);
    y += l[i] * Math.cos(theta[i]);
    out.push({ x, y });
  }
  return out;
}

export function bobVelocities(theta, omega, l) {
  const out = [];
  let vx = 0, vy = 0;
  for (let i = 0; i < theta.length; i++) {
    vx += l[i] * Math.cos(theta[i]) * omega[i];
    vy -= l[i] * Math.sin(theta[i]) * omega[i];
    out.push({ vx, vy });
  }
  return out;
}

export function kineticEnergy(theta, omega, phys) {
  const l = phys.l, masses = phys.masses;
  let vx = 0, vy = 0, T = 0;
  for (let i = 0; i < theta.length; i++) {
    vx += l[i] * Math.cos(theta[i]) * omega[i];
    vy -= l[i] * Math.sin(theta[i]) * omega[i];
    T += 0.5 * masses[i] * (vx * vx + vy * vy);
  }
  return T;
}

/** 매달려 정지한 상태를 0으로 잡는다. */
export function potentialEnergy(theta, phys) {
  let V = 0;
  for (let i = 0; i < theta.length; i++) V += phys.g * phys.mu[i] * phys.l[i] * (1 - Math.cos(theta[i]));
  return V;
}

/** 운동 + 위치 에너지. 모터가 RK4 단계마다 부르므로 한 바퀴에 둘 다 센다(값은 따로 부른 합과 같다). */
export function totalEnergy(theta, omega, phys) {
  const { l, masses, mu, g } = phys;
  let vx = 0, vy = 0, T = 0, V = 0;
  for (let i = 0; i < theta.length; i++) {
    const c = Math.cos(theta[i]);
    vx += l[i] * c * omega[i];
    vy -= l[i] * Math.sin(theta[i]) * omega[i];
    T += 0.5 * masses[i] * (vx * vx + vy * vy);
    V += g * mu[i] * l[i] * (1 - c);
  }
  return T + V;
}

/* ── 작업 공간: 관절 수 n별 한 벌. stepRK4·accelerations는 재진입하지 않으므로 하나로 충분하다 ── */
const workspaces = [];
function workspace(n) {
  let w = workspaces[n];
  if (!w) {
    const rows = [];
    for (let i = 0; i < n; i++) rows.push(new Float64Array(n));
    w = {
      M: rows, b: new Float64Array(n),
      th: new Float64Array(n), om: new Float64Array(n),
      k1: new Float64Array(2 * n), k2: new Float64Array(2 * n), k3: new Float64Array(2 * n), k4: new Float64Array(2 * n),
    };
    workspaces[n] = w;
  }
  return w;
}

/** 부분 피벗 가우스 소거로 M·x = b를 풀어 out[off .. off+n)에 쓴다. M(행 배열)과 b를 훼손한다. */
function solveInto(M, b, n, out, off) {
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (piv !== col) {
      const row = M[col]; M[col] = M[piv]; M[piv] = row;
      const t = b[col]; b[col] = b[piv]; b[piv] = t;
    }
    const d = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const f = M[r][col] / d;
      if (f === 0) continue;
      for (let c = col; c < n; c++) M[r][c] -= f * M[col][c];
      b[r] -= f * b[col];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let c = r + 1; c < n; c++) s -= M[r][c] * out[off + c];
    out[off + r] = s / M[r][r];
  }
}

/** 부분 피벗 가우스 소거. M(n×n 배열의 배열)과 b를 훼손한다. */
export function solveLinear(M, b) {
  const x = new Array(b.length);
  solveInto(M, b, b.length, x, 0);
  return x;
}

/** θ̈를 out[off .. off+n)에 쓴다. M_ij는 대칭(cos는 짝함수), sin 항은 반대칭이라 위 삼각형만 삼각함수를 부른다.
 * 행 r의 합은 예전처럼 j = 0, 1, …, n−1 순서로 쌓인다: j < r 항은 바깥 반복 i = j에서, 나머지는 i = r에서 더한다. */
function accelInto(theta, omega, phys, Q, w, out, off) {
  const n = theta.length;
  const { l, mu, g } = phys;
  const { M, b } = w;
  for (let i = 0; i < n; i++) b[i] = 0;
  for (let i = 0; i < n; i++) {
    const Mi = M[i];
    const d0 = theta[i] - theta[i];                          // 유한하면 0 — cos 1, sin 0 (NaN이면 NaN을 그대로 퍼뜨린다)
    const lii = l[i] * l[i];
    Mi[i] = mu[i] * lii * (d0 === 0 ? 1 : Math.cos(d0));
    b[i] -= mu[i] * lii * (d0 === 0 ? 0 : Math.sin(d0)) * omega[i] * omega[i];
    for (let j = i + 1; j < n; j++) {
      const muij = mu[j];
      const ll = l[i] * l[j];
      const d = theta[i] - theta[j];
      const sn = Math.sin(d);
      const m = muij * ll * Math.cos(d);
      Mi[j] = m;
      M[j][i] = m;
      b[i] -= muij * ll * sn * omega[j] * omega[j];
      b[j] -= muij * ll * -sn * omega[i] * omega[i];
    }
    b[i] -= g * mu[i] * l[i] * Math.sin(theta[i]);
    if (Q) b[i] += Q[i];
  }
  solveInto(M, b, n, out, off);
}

/** θ̈ = M(θ)⁻¹·b(θ, θ̇). Q는 일반화힘 배열이거나 null. */
export function accelerations(theta, omega, phys, Q) {
  const n = theta.length;
  const out = new Array(n);
  accelInto(theta, omega, phys, Q, workspace(n), out, 0);
  return out;
}

/** 도함수 (θ̇, θ̈)를 k에 쓴다. */
function deriv(th, om, phys, forces, w, k) {
  const n = th.length;
  const Q = forces ? forces(th, om) : null;
  for (let i = 0; i < n; i++) k[i] = om[i];
  accelInto(th, om, phys, Q, w, k, n);
}

/** RK4 한 스텝(고전 RK4 — rk4.js와 같은 식을 작업 공간 위에 풀어 쓴 것). forces(theta, omega) → Q 배열 또는 null.
 * p를 제자리에서 갱신하고 돌려준다. forces에는 작업 공간의 배열이 넘어가므로 붙잡아 두면 안 된다. */
export function stepRK4(p, phys, forces, dt) {
  const n = p.theta.length;
  const w = workspace(n);
  const { th, om, k1, k2, k3, k4 } = w;
  const theta = p.theta, omega = p.omega;
  for (let i = 0; i < n; i++) { th[i] = theta[i]; om[i] = omega[i]; }
  deriv(th, om, phys, forces, w, k1);
  for (let i = 0; i < n; i++) { th[i] = theta[i] + 0.5 * dt * k1[i]; om[i] = omega[i] + 0.5 * dt * k1[n + i]; }
  deriv(th, om, phys, forces, w, k2);
  for (let i = 0; i < n; i++) { th[i] = theta[i] + 0.5 * dt * k2[i]; om[i] = omega[i] + 0.5 * dt * k2[n + i]; }
  deriv(th, om, phys, forces, w, k3);
  for (let i = 0; i < n; i++) { th[i] = theta[i] + dt * k3[i]; om[i] = omega[i] + dt * k3[n + i]; }
  deriv(th, om, phys, forces, w, k4);
  for (let i = 0; i < n; i++) {
    theta[i] = theta[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    omega[i] = omega[i] + (dt / 6) * (k1[n + i] + 2 * k2[n + i] + 2 * k3[n + i] + k4[n + i]);
  }
  return p;
}
