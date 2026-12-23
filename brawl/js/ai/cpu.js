/* CPU: 사람과 똑같이 가상 컨트롤러 버튼만 누른다 (스펙 §10). 물리나 상태를 직접 바꾸지 않는다.
 * 상대는 반응 지연(난이도)만큼 지난 모습으로 보고, 자기 자신은 지금 모습으로 본다.
 * 판단 순서: 복귀(무대 밖) → 경직 중엔 손 놓기 → 공격(사거리표) → 접근·높이 맞추기.
 * think()를 프레임마다 한 번 부르면 이번 프레임에 누르고 있을 버튼 맵을 돌려준다. */
import { createRng } from '../rng.js';
import { DIFFICULTY } from './difficulty.js';

const HISTORY = 40;
const LEDGE_GAP = 0.9;            // 무대보다 낮을 때 모서리 밖에 두는 틈 (m). 캐릭터가 aiLedgeGap으로 바꿀 수 있다

/** 무대의 본 발판(한쪽 통과가 아닌 첫 상자): 양 끝과 윗면. */
export function mainPlatform(stage) {
  const b = stage.bodies.find((s) => !s.oneWay);
  return { left: b.x - b.box[0], right: b.x + b.box[0], top: b.y + b.box[1] };
}

export function createCpu({ match, fighter, difficulty = 3, seed = 1 }) {
  const D = DIFFICULTY[difficulty];
  const rng = createRng(seed * 7919 + fighter.id * 31 + difficulty);
  const plat = mainPlatform(match.stage);
  const me = fighter;
  const hist = [];
  let prev = {};
  let targetId = null, targetT = 0;
  let attackT = 20, jumpT = 0, noise = 0, noiseT = 0, dropSeq = 0, idleT = 0, idleDir = 0;
  let recovering = false, recoverWait = 0;
  let pending = null;

  const snap = () => match.fighters.map((f) => ({
    id: f.id, x: f.parts.pelvis.x, y: f.parts.pelvis.y, active: f.active, invuln: f.invulnT > 0, percent: f.percent,
  }));

  /** 눌림은 손을 뗐다 눌러야 생긴다: 지난 프레임에 누르고 있었으면 이번엔 떼고 거짓. */
  const tap = (h, b) => {
    if (prev[b]) return false;
    h[b] = true;
    return true;
  };
  const hold = (h, dir) => { if (dir > 0) h.right = true; else if (dir < 0) h.left = true; };
  const done = (h) => { prev = h; return h; };

  function pickTarget(seen) {
    const others = seen.filter((s) => s.id !== me.id && s.active);
    if (!others.length) return null;
    let t = targetT > 0 ? others.find((s) => s.id === targetId) : null;
    if (!t) {
      const mx = me.parts.pelvis.x, my = me.parts.pelvis.y;
      t = others.reduce((a, s) => (Math.abs(s.x - mx) + Math.abs(s.y - my) < Math.abs(a.x - mx) + Math.abs(a.y - my) ? s : a));
      targetId = t.id;
      targetT = 120;
    }
    return t;
  }

  /** 무대 밖: 떨어지기 시작하면 공중 점프, 다 쓰면 위 필살기.
   * 발이 무대 윗면보다 낮은 동안엔 모서리 밖에 틈(LEDGE_GAP)을 두고 기다린다: 무대 쪽으로 계속 밀면
   * 무대 옆벽·밑에 몸이 붙어 위 필살기가 걸릴 데가 없거나(갈고리) 밑면에 부딪힌다. 충분히 오르면 그때 들어간다. */
  function recover(h) {
    const mx = me.parts.pelvis.x, my = me.parts.pelvis.y, vy = me.parts.pelvis.vy;
    const toward = mx < (plat.left + plat.right) / 2 ? 1 : -1;
    const edge = toward > 0 ? plat.left : plat.right;
    const outside = (edge - mx) * toward;                    // 모서리 밖으로 떨어진 거리 (무대 밑이면 음수)
    const gap = me.char.aiLedgeGap ?? LEDGE_GAP;
    let dir = toward;
    const hooking = me.state === 'move' && me.move?.def.grapple;   // 갈고리는 무대 쪽으로 손을 뻗어야 걸린다
    if (!hooking && my < plat.top + me.rig.standHeight) {    // 이대로 들어가면 발이 옆벽에 걸린다
      if (outside < gap) dir = -toward;
      else if (outside < gap + 0.6) dir = 0;
    }
    hold(h, dir);
    if (recoverWait > 0) { recoverWait--; return; }
    if (me.state !== 'air') return;
    const far = Math.abs(mx - edge);
    if (vy < 1 && my < plat.top + 1.5 && jumpT <= 0 && me.airJumpsLeft > 0 && !me.specialFall) {
      if (tap(h, 'jump')) jumpT = 14;
      return;
    }
    if (me.specialFall || me.airJumpsLeft > 0) return;
    if (me.char.specials.side?.airOnce && !me.usedAirSide && far > 2.5 && my > plat.top - 1) {
      tap(h, 'special');                                   // 날쌘: 멀면 옆 필살기 대시로 먼저 붙는다
      return;
    }
    if (vy < 0.5 && my < plat.top + 0.8) {
      h.up = true;
      tap(h, 'special');
    }
  }

  function think() {
    hist.push(snap());
    if (hist.length > HISTORY) hist.shift();
    const h = {};
    attackT--; jumpT--; targetT--; noiseT--; idleT--;
    if (!me.active || match.state !== 'playing') { pending = null; return done(h); }

    // 무대 밖이면 복귀가 먼저
    const mx = me.parts.pelvis.x, my = me.parts.pelvis.y;
    const off = mx < plat.left - 0.05 || mx > plat.right + 0.05 || my < plat.top - 0.3;
    if (off && me.state !== 'stun') {
      if (!recovering) {
        recovering = true;
        recoverWait = rng.next() < D.recover ? 0 : 15 + rng.int(0, 30);     // 서툰 CPU는 늦게 반응한다
        pending = null;
      }
      recover(h);
      return done(h);
    }
    recovering = false;
    if (me.state === 'stun' || me.state === 'recover') return done(h);

    const seen = hist[Math.max(0, hist.length - 1 - D.reaction)];
    const t = pickTarget(seen);
    if (!t) return done(h);
    if (noiseT <= 0) { noise = rng.range(-D.aim, D.aim); noiseT = 30; }
    const tx = t.x + noise, ty = t.y;
    const s = Math.sign(tx - mx) || me.facing;
    const dxAbs = Math.abs(tx - mx), dy = ty - my;
    const targetOff = t.x < plat.left || t.x > plat.right || t.y < plat.top - 0.3;

    // 발판 내려가기 (↓ 두 번) 진행 중
    if (dropSeq > 0) {
      dropSeq--;
      if (dropSeq === 5 || dropSeq === 1) h.down = true;
      return done(h);
    }

    // 공격 고르기
    if (!pending && attackT <= 0 && !t.invuln && !targetOff && (me.state === 'idle' || me.state === 'walk' || me.state === 'air')) {
      const inside = (x) => x > plat.left + 0.6 && x < plat.right - 0.6;
      const cands = (me.char.ai || []).filter((e) => dxAbs >= e.dx[0] && dxAbs <= e.dx[1] && dy >= e.dy[0] && dy <= e.dy[1]
        && (!e.travel || inside(mx + s * e.travel)));       // 돌진은 끝나는 자리가 무대 안일 때만
      if (cands.length && rng.next() < D.aggression) {
        const w = cands.map((e) => (e.weight ?? 1) * (t.percent > 100 && e.role === 'kill' ? 3 : 1));
        let r = rng.next() * w.reduce((a, b) => a + b, 0);
        pending = cands.find((e, i) => (r -= w[i]) <= 0) || cands[0];
        attackT = D.attackGap + rng.int(0, 8);
      } else if (cands.length) attackT = 6;                 // 망설인다
    }
    if (pending) {
      const e = pending;
      if (e.dir === 'side') {
        hold(h, s);
        if (tap(h, e.key)) pending = null;
      } else if (me.facing !== s) {
        if (me.grounded) hold(h, s);                         // 돌아선 뒤 다음 프레임에 낸다
        else pending = null;
      } else {
        if (e.dir === 'up') h.up = true;
        if (e.dir === 'down') h.down = true;
        if (tap(h, e.key)) pending = null;
      }
      return done(h);
    }

    // 높이 맞추기
    if (me.grounded && dy > 1.4 && dxAbs < 4 && jumpT <= 0) { if (tap(h, 'jump')) jumpT = 30; }
    else if (me.grounded && dy < -1.4 && me.groundBody?.oneWay && dxAbs < 3) { dropSeq = 6; h.down = true; return done(h); }

    // 다가가기: 본 발판 끝에선 멈춘다 (상대가 무대 밖이면 끝에서 기다린다)
    const want = me.char.aiWant ?? 0.7;
    let dir = 0;
    if (dxAbs > want + 0.15) dir = s;
    else if (dxAbs < 0.3) dir = -s;
    if (dir === 0 && idleT <= 0) {
      idleDir = rng.next() < 0.5 * (1 - D.aggression) ? (rng.next() < 0.5 ? -1 : 1) : 0;
      idleT = 20 + rng.int(0, 30);
    }
    if (dir === 0) dir = idleDir;
    const nextX = mx + dir * 0.8;
    if (me.grounded && (nextX < plat.left + 0.4 || nextX > plat.right - 0.4)) dir = 0;
    hold(h, dir);
    return done(h);
  }

  return { think, get difficulty() { return difficulty; } };
}
