/* 추격 카메라: 선두 무리의 초점을 따라, 진행 방향 뒤·위·옆에서 앞을 본다(순수 계산).
 * 카메라 상태는 (초점 위치, 수평 방향 yaw) 둘이다. 위치는 반감기로, 방향은 그에 더해 초당 maxTurn까지만 따라간다.
 * 그래서 카메라와 시선은 늘 수평으로 back+ahead만큼 떨어져 있고(시선이 수직으로 꺾이지 않는다), 휙 돌지 않는다. */
import { add, scale, cross, lerp, forward, yawOf, toWorld } from '../sim/geom.js';

export const CAM = { back: 45, up: 28, side: 12, ahead: 10, halfLife: 0.6, maxTurn: 45 };

const RAD = Math.PI / 180;
const ease = (dt, halfLife) => 1 - Math.pow(2, -dt / halfLife);
const wrapAngle = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

/** 대기: 칸 평균. 달리는 중: 달리는 앞 4개를 4·3·2·1로 가중 평균. 달리는 구슬이 없으면 결승선. */
export function focusOf(race) {
  const { course } = race;
  if (race.phase === 'ready') {
    const sum = course.slots.reduce((a, p) => add(a, p), [0, 0, 0]);
    return { pos: scale(sum, 1 / course.slots.length), s: 0 };
  }
  const lead = race.order().map((id) => race.marbles[id]).filter((m) => m && m.status === 'racing').slice(0, 4);
  if (!lead.length) return { pos: course.finish.pos.slice(), s: course.finish.s };
  let w = 0, pos = [0, 0, 0], s = 0;
  lead.forEach((m, i) => { const k = 4 - i; w += k; pos = add(pos, scale(m.pos, k)); s += m.progress * k; });
  return { pos: scale(pos, 1 / w), s: s / w };
}

function moduleAt(course, s) {
  const mods = course.modules;
  if (!mods?.length) return null;
  let i = 0;
  while (i < mods.length - 1 && mods[i + 1].s0 <= s) i++;
  return mods[i];
}

/** 카메라가 따라갈 목표 { focus, yaw }. 깔때기에서는 나선 진행 방향이 초마다 한 바퀴씩 돌아서,
 *  구슬이 원뿔 위에 있는 동안(나선 구간이거나 테두리 안)은 깔때기 가운데를 입구 방향에서 본다. */
export function rigTarget(course, focus) {
  const m = moduleAt(course, focus.s);
  if (m && m.type === 'funnel') {
    const spiralEnd = m.path.filter((p) => p.part === 'spiral').at(-1).s;
    const center = toWorld(m.frame, m.center);
    const overCone = Math.hypot(focus.pos[0] - center[0], focus.pos[2] - center[2]) < m.params.rim + 2;
    if (focus.s - m.s0 < spiralEnd || overCone) return { focus: center, yaw: m.frame.yaw };
  }
  const fwd = course.frameAt(focus.s).fwd;
  const flat = Math.hypot(fwd[0], fwd[2]) > 1e-9;
  return { focus: focus.pos.slice(), yaw: flat ? yawOf([fwd[0], 0, fwd[2]]) : 0 };
}

/** 위치는 반감기 지수 감쇠, 방향은 같은 감쇠에 초당 maxTurn 상한. */
export function stepRig(state, target, dt) {
  const k = ease(dt, CAM.halfLife);
  const maxD = CAM.maxTurn * RAD * dt;
  const turn = Math.max(-maxD, Math.min(maxD, wrapAngle(target.yaw - state.yaw) * k));
  return { focus: lerp(state.focus, target.focus, k), yaw: wrapAngle(state.yaw + turn) };
}

export function rigView({ focus, yaw }) {
  const f = forward(yaw), r = cross(f, [0, 1, 0]);
  const pos = add(add(add(focus, scale(f, -CAM.back)), [0, CAM.up, 0]), scale(r, CAM.side));
  return { pos, look: add(focus, scale(f, CAM.ahead)) };
}

export function chaseView(course, focus) {
  return rigView(rigTarget(course, focus));
}

/** 지수 감쇠: halfLife마다 남은 거리가 절반. */
export function smoothView(cur, target, dt, halfLife = CAM.halfLife) {
  const k = ease(dt, halfLife);
  return { pos: lerp(cur.pos, target.pos, k), look: lerp(cur.look, target.look, k) };
}
