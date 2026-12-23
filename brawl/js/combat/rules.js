/* 대전 규칙: 블래스트 존을 넘으면 KO(스톡 −1), 잠시 뒤 위에서 부활(무적), 스톡이 0이면 탈락,
 * 한 명만 남으면 경기 끝. KO·탈락한 파이터는 경기 바깥(주차 자리)에 멈춰 둔다. */
import { CAT, ALL } from '../physics/body.js';
import { endMove } from '../fighter/skills.js';

export const RULES = {
  respawnDelay: 1.5,     // KO 뒤 부활까지 (s)
  invuln: 2,             // 부활 무적 (s)
  parkY: 200,            // 경기 바깥 주차 높이 (m)
};

/** 파이터를 경기 바깥에 세워 둔다: 멀리 옮기고 중력·속도를 끈다. */
function park(f) {
  f.partList.forEach((b, i) => {
    b.x = b.px = b.rx = f.id * 5 + f.rest[i].x;
    b.y = b.py = b.ry = RULES.parkY + f.rest[i].y;
    b.angle = b.pa = b.ra = 0;
    b.vx = b.vy = b.w = 0;
    b.gravityScale = 0;
  });
}

function setFighterCollision(f, on) {
  const mask = on ? ALL : ALL & ~CAT.FIGHTER;
  for (const b of f.partList) b.mask = mask;
}

function ko(m, f, events) {
  const z = m.stage.blast, c = f.center;
  f.stocks--;
  if (f.move) endMove(f);
  f.percent = 0;
  events.push({
    type: 'ko', fighter: f.id, stocks: f.stocks,
    x: Math.max(z.left, Math.min(z.right, c.x)), y: Math.max(z.bottom, Math.min(z.top, c.y)),
  });
  if (f.stocks <= 0) f.out = true;
  else f.koT = RULES.respawnDelay;
  park(f);
}

function respawn(m, f, events) {
  const r = m.stage.respawn;
  f.teleport(r.x, r.y, r.x <= 0 ? 1 : -1);
  for (const b of f.partList) b.gravityScale = 1;
  f.invulnT = RULES.invuln;
  setFighterCollision(f, false);
  events.push({ type: 'respawn', fighter: f.id, x: r.x, y: r.y });
}

/** 물리 스텝과 타격 처리 뒤, 프레임마다 부른다. */
export function applyRules(m, events, dt) {
  const z = m.stage.blast;
  for (const f of m.fighters) {
    if (f.out) { park(f); continue; }
    if (f.koT > 0) {
      park(f);
      f.koT -= dt;
      if (f.koT <= 0) { f.koT = 0; respawn(m, f, events); }
      continue;
    }
    const c = f.center;
    if (c.x < z.left || c.x > z.right || c.y > z.top || c.y < z.bottom) { ko(m, f, events); continue; }
    if (f.invulnT <= 0 && f.partList[0].mask !== ALL) setFighterCollision(f, true);
  }
  if (m.state === 'playing') {
    const alive = m.fighters.filter((f) => !f.out);
    const playerOut = m.playerId !== null && m.fighters.some((f) => f.id === m.playerId && f.out);
    if (alive.length <= 1 || playerOut) {
      m.state = 'ended';
      m.winner = playerOut ? null : alive.length ? alive[0].id : null;     // 사람이 탈락하면 그 순간 패배
      events.push({ type: 'end', winner: m.winner });
    }
  }
}
