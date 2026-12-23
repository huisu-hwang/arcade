/* 투사체(번쩍의 에너지 공 등): 무대와는 물리로 튕기고, 파이터는 겹침으로 맞힌다.
 * 주인당 동시에 하나만. 수명이 다하거나 너무 많이 튕기거나 블래스트 존을 넘으면 사라진다. */
import { createBody, CAT } from '../physics/body.js';
import { circle } from '../physics/shapes.js';
import { overlap } from '../physics/collide.js';

/** def: {speed, r, mass, restitution, gravityScale, life, bounces, hit}. 주인이 이미 하나 쏘아 뒀으면 null. */
export function spawnProjectile(m, owner, def, x, y) {
  if (m.projectiles.some((p) => p.owner === owner)) return null;
  const body = m.world.addBody(createBody({
    shape: circle(def.r), mass: def.mass, x, y,
    friction: 0.2, restitution: def.restitution, gravityScale: def.gravityScale,
    category: CAT.PROJECTILE, mask: CAT.WORLD, data: { projectile: true },
  }));
  body.vx = owner.facing * def.speed;
  body.vy = def.vy ?? 0;
  body.rx = x; body.ry = y;
  const p = { body, owner, def, age: 0, bounces: 0, lastVx: body.vx, lastVy: body.vy, dead: false };
  m.projectiles.push(p);
  return p;
}

/** 물리 스텝 뒤: 나이·튕김을 세고, 다 된 것은 지운다. */
export function updateProjectiles(m, dt, events) {
  const z = m.stage.blast;
  for (const p of m.projectiles) {
    const b = p.body;
    p.age += dt;
    // 튕김: 속도 성분의 부호가 뒤집혔다
    if ((p.lastVy < -1 && b.vy > 0) || (Math.abs(p.lastVx) > 1 && Math.sign(p.lastVx) !== Math.sign(b.vx))) p.bounces++;
    p.lastVx = b.vx; p.lastVy = b.vy;
    if (p.age >= p.def.life || p.bounces > p.def.bounces || b.x < z.left || b.x > z.right || b.y < z.bottom || b.y > z.top) p.dead = true;
  }
  for (const p of m.projectiles.filter((q) => q.dead)) {
    m.world.removeBody(p.body);
    events.push({ type: 'fizzle', x: p.body.x, y: p.body.y });
  }
  m.projectiles = m.projectiles.filter((q) => !q.dead);
}

/** 서브스텝마다: 투사체가 주인 아닌 파이터에 닿으면 타격으로 쌓고 사라질 표시를 한다. */
export function detectProjectileHits(m, pending) {
  for (const p of m.projectiles) {
    if (p.dead) continue;
    for (const tgt of m.fighters) {
      if (tgt === p.owner || tgt.invulnT > 0 || !tgt.active) continue;
      for (const tp of tgt.partList) {
        const k = overlap(p.body, tp);
        if (!k) continue;
        pending.push({
          attacker: p.owner, target: tgt, hit: p.def.hit, part: p.body, targetPart: tp,
          x: k.ax, y: k.ay, nx: k.nx, ny: k.ny,
          relSpeed: Math.hypot(p.body.vx - tp.vx, p.body.vy - tp.vy),
          dirSign: Math.sign(p.body.vx) || p.owner.facing,
        });
        p.dead = true;
        break;
      }
      if (p.dead) break;
    }
  }
}
