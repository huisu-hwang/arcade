/* 경기 하나: 세계 + 무대 + 파이터 + 가상 컨트롤러. DOM을 건드리지 않아 노드에서도 돈다.
 * step(inputs): inputs[i]는 파이터 i가 지금 누르고 있는 버튼 {left: true, ...}.
 * 반환: 이번 프레임의 이벤트 배열 (hit, jump, land, reset). */
import { TUNING } from './tuning.js';
import { World } from './physics/world.js';
import { Fighter } from './fighter/fighter.js';
import { CHARS } from './chars/index.js';
import { STAGES, buildStage } from './stages/index.js';
import { createPad, padFrame } from './vpad.js';
import { detectHits, resolveHits } from './combat/hits.js';
import { spawnProjectile, updateProjectiles, detectProjectileHits } from './combat/projectiles.js';
import { applyRules } from './combat/rules.js';

export const DT = 1 / 60;

/**
 * @param fighters [{ char, color?, label? }]
 * @param mode     'arena'(시험장: 떨어지면 0%로 다시 세움) | 'vs'(대전: 스톡·KO·부활·승패)
 * @param stocks   대전 스톡 수
 * @param playerId 사람이 조종하는 파이터 id. 이 파이터가 탈락하면 CPU가 남아도 경기를 끝낸다(승자 없음)
 */
export function createMatch({ seed = 1, stage = 'rooftop', fighters = [{ char: 'beonjjeok' }], mode = 'arena', stocks = 3, playerId = null } = {}) {
  const world = new World({ gravity: TUNING.gravity, substeps: TUNING.substeps });
  const st = STAGES[stage];
  const stageBodies = buildStage(world, st);
  const fs = fighters.map((cfg, i) => {
    const sp = st.spawns[i];
    const f = new Fighter(world, CHARS[cfg.char], { x: sp.x, groundY: sp.y, facing: sp.facing, id: i + 1 });
    f.color = cfg.color || f.char.color;             // 시험장 샌드백처럼 색만 바꿔 쓸 수 있다
    f.label = cfg.label || f.char.name;
    return f;
  });
  const pads = fs.map(() => createPad());
  const env = { spawnProjectile: (f, def, x, y) => spawnProjectile(m, f, def, x, y) };
  for (const f of fs) { f.env = env; if (mode === 'vs') f.stocks = stocks; }

  const m = {
    seed, mode, world, stage: st, stageBodies, fighters: fs, pads, projectiles: [],
    frame: 0, hitstop: 0, lastHitstop: 0,
    state: 'playing', winner: null, playerId,

    step(inputs) {
      const events = [];
      const frozen = m.hitstop > 0;
      pads.forEach((pad, i) => padFrame(pad, inputs[i] || {}, frozen));
      if (frozen) { m.hitstop--; return events; }

      for (const b of world.bodies) { b.rx = b.x; b.ry = b.y; b.ra = b.angle; }   // 렌더 보간 시작점
      const live = fs.filter((f) => f.active);           // KO·탈락한 파이터는 경기 밖
      fs.forEach((f, i) => { if (f.active) f.update(pads[i], DT, events); });
      const pending = [];
      const bad = world.step(DT, {
        preSubstep: () => { for (const f of live) f.preSubstep(); },
        postSubstep: () => { detectHits(live, pending); detectProjectileHits(m, pending); },
      });
      for (const f of live) f.postStep();
      m.hitstop = resolveHits(pending, events);
      updateProjectiles(m, DT, events);
      m.lastHitstop = m.hitstop;

      // 비정상 값이 생긴 파이터는 다시 세운다 (스톡은 건드리지 않는다)
      for (const f of fs) {
        if (bad.some((b) => f.partList.includes(b))) {
          m.resetFighter(f);
          events.push({ type: 'reset', fighter: f.id, reason: 'nan' });
        }
      }
      if (mode === 'vs') applyRules(m, events, DT);
      // 시험장: 블래스트 존 밖으로 나가면 0%로 다시 세운다
      if (mode === 'arena') {
        const z = st.blast;
        for (const f of fs) {
          const c = f.center;
          if (c.x < z.left || c.x > z.right || c.y > z.top || c.y < z.bottom) {
            m.resetFighter(f);
            f.percent = 0;
            events.push({ type: 'reset', fighter: f.id, reason: 'out' });
          }
        }
      }
      m.frame++;
      return events;
    },

    resetFighter(f) {
      const i = fs.indexOf(f);
      const sp = st.spawns[i];
      f.teleport(sp.x, sp.y, sp.facing);
    },
  };
  return m;
}
