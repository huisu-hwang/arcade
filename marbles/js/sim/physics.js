/* Rapier(결정적 빌드) 래퍼. 이 파일만 Rapier를 import한다.
 * 같은 입력이면 Node와 브라우저에서 같은 결과가 나와서, 경주를 Node에서 미리 돌려 시험할 수 있다. */
import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import { TUNING } from './tuning.js';

let ready = null;
let inited = false;

/** 여러 번 불러도 초기화는 한 번. */
export function initPhysics() {
  if (!ready) ready = RAPIER.init().then(() => { inited = true; });
  return ready;
}

export function getRapier() {
  if (!inited) throw new Error('initPhysics()를 먼저 부른다');
  return RAPIER;
}

const round3 = (v) => Math.round(v * 1000) / 1000;

/** 여러 메시를 삼각형 메시 하나로(Float32). 꼭짓점을 1e-3에 맞춰 이음매의 같은 점이 합쳐지게 한다. */
function mergeMeshes(meshes) {
  let nv = 0, ni = 0;
  for (const m of meshes) { nv += m.vertices.length; ni += m.indices.length; }
  const vertices = new Float32Array(nv), indices = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const m of meshes) {
    const base = ov / 3;
    for (let k = 0; k < m.vertices.length; k++) vertices[ov + k] = round3(m.vertices[k]);
    for (let k = 0; k < m.indices.length; k++) indices[oi + k] = m.indices[k] + base;
    ov += m.vertices.length; oi += m.indices.length;
  }
  return { vertices, indices };
}

/** 코스 하나의 물리 세계. 구슬은 id로 다룬다. */
export function createRaceWorld(course) {
  const R = getRapier();
  const T = TUNING;
  const world = new R.World({ x: 0, y: -T.gravity, z: 0 });
  world.timestep = T.step;
  world.lengthUnit = T.lengthUnit;
  const flags = R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED;
  const ground = world.createRigidBody(R.RigidBodyDesc.fixed());

  const track = mergeMeshes(course.meshes);
  world.createCollider(R.ColliderDesc.trimesh(track.vertices, track.indices, flags)
    .setFriction(T.trackFriction).setRestitution(T.trackRestitution), ground);
  const g = mergeMeshes([course.gate]);
  let gate = world.createCollider(R.ColliderDesc.trimesh(g.vertices, g.indices, flags)
    .setFriction(T.trackFriction).setRestitution(T.trackRestitution), ground);

  const bodies = new Map();
  let alive = true;

  return {
    addMarble(id, pos) {
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(pos[0], pos[1], pos[2])
        .setCcdEnabled(true).setCanSleep(false)
        .setLinearDamping(T.linearDamping).setAngularDamping(T.angularDamping));
      world.createCollider(R.ColliderDesc.ball(T.radius).setDensity(T.density)
        .setFriction(T.marbleFriction).setRestitution(T.marbleRestitution), body);
      bodies.set(id, body);
    },
    removeMarble(id) {
      const body = bodies.get(id);
      if (!body) return;
      world.removeRigidBody(body);
      bodies.delete(id);
    },
    openGate() {
      if (!gate) return;
      world.removeCollider(gate, true);
      gate = null;
    },
    step() { world.step(); },
    position(id) {
      const b = bodies.get(id);
      if (!b) return null;
      const p = b.translation();
      return [p.x, p.y, p.z];
    },
    rotation(id) {
      const b = bodies.get(id);
      if (!b) return null;
      const q = b.rotation();
      return [q.x, q.y, q.z, q.w];
    },
    nudge(id, dv) {
      const b = bodies.get(id);
      if (!b) return;
      const m = b.mass();
      b.applyImpulse({ x: dv[0] * m, y: dv[1] * m, z: dv[2] * m }, true);
    },
    dispose() {
      if (!alive) return;
      alive = false;
      bodies.clear();
      world.free();
    },
  };
}
