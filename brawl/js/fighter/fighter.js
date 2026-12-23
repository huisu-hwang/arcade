/* 파이터: 래그돌 몸 + 상태 기계. 입력(가상 컨트롤러)만 받고, 물리는 세계가 푼다.
 * 상태: idle · walk · air · move · stun · recover */
import { TUNING } from '../tuning.js';
import { CAT } from '../physics/body.js';
import { aabbOf } from '../physics/shapes.js';
import { buildRig, applyFacingLimits, PART_NAMES } from './rig.js';
import { POSES, resolvePose, walkPose } from './poses.js';
import { setMotors, applyAssists } from './controller.js';
import { startMove, advanceMove, movePose, activeForces } from './moves.js';
import { consume, stickX, moveDirection, specialDirection } from '../vpad.js';
import { moveFrame, endMove } from './skills.js';

const FREE = new Set(['idle', 'walk', 'air']);

export class Fighter {
  /**
   * @param world  World
   * @param char   캐릭터 데이터 (chars/*.js)
   * @param opts   { x, groundY, facing, id }  id는 충돌 그룹으로도 쓴다(양의 정수)
   */
  constructor(world, char, { x, groundY, facing = 1, id }) {
    this.world = world;
    this.char = char;
    this.id = id;
    this.rig = buildRig(world, char.build, x, groundY, id, TUNING.standRatio);
    this.parts = this.rig.parts;
    this.partList = PART_NAMES.map((n) => this.parts[n]);
    for (const b of this.partList) b.data.fighter = this;
    this.rest = this.partList.map((b) => ({ x: b.x - x, y: b.y - groundY }));
    this.spawn = { x, groundY, facing };
    this.walkSpeed = char.walk;
    this.percent = 0;
    this.stocks = Infinity;       // 대전 규칙(combat/rules.js)이 정한다
    this.koT = 0;                 // KO 뒤 부활까지 남은 시간
    this.out = false;             // 스톡을 다 잃었다
    this.resetState(facing);
  }

  resetState(facing) {
    if (this.move) endMove(this);          // 기술(갈고리 관절·늘인 팔·중력)을 먼저 정리한다
    this.facing = facing;
    applyFacingLimits(this.rig, facing);
    this.state = 'idle';
    this.c = 1;
    this.stunT = 0;
    this.grounded = false;
    this.groundDist = Infinity;
    this.groundBody = null;
    this.airJumpsLeft = this.char.airJumps;
    this.jumpLockT = 0;
    this.coyoteT = 0;
    this.dropT = 0;
    this.dropFrom = null;
    this.airStillT = 0;
    this.turnT = 0;
    this.landSoftT = 0;
    this.invulnT = 0;
    this.lastDownT = -1;
    this.clock = 0;
    this.move = null;
    this.moveForces = [];
    this.intentX = 0;
    this.fastFall = false;
    this.walkPhase = 0;
    this.walkAmt = 0;
    this.lean = POSES.idle.lean;
    this.heightScale = 1;
    this.specialFall = false;     // 위 필살기 뒤: 착지·피격 전까지 공중 점프·위 필살기 금지
    this.usedAirSide = false;     // 공중에서 한 번만 쓰는 옆 필살기
    this.noLocomotion = false;
    this.stick = 0;
    this.setDropThrough(false);
    endMove(this);
  }

  /** 차렷 자세로 (x, groundY)에 다시 세운다. */
  teleport(x, groundY, facing = this.spawn.facing) {
    this.partList.forEach((b, i) => {
      b.x = b.px = b.rx = x + this.rest[i].x;
      b.y = b.py = b.ry = groundY + this.rest[i].y;
      b.angle = b.pa = b.ra = 0;
      b.vx = b.vy = b.w = 0;
    });
    this.resetState(facing);
  }

  get center() { return { x: this.parts.chest.x, y: this.parts.chest.y }; }

  /** 경기에 나와 있나 (KO되어 부활을 기다리거나 탈락하면 거짓). */
  get active() { return !this.out && !(this.koT > 0); }

  setDropThrough(on) { for (const b of this.partList) b.dropThrough = on; }

  /** 두 발(정강이) 바닥 높이 [낮은 쪽, 높은 쪽]. */
  feetBottoms() {
    const a = aabbOf(this.parts.shinF.shape, this.parts.shinF.x, this.parts.shinF.y, this.parts.shinF.angle).minY;
    const b = aabbOf(this.parts.shinB.shape, this.parts.shinB.x, this.parts.shinB.y, this.parts.shinB.angle).minY;
    return a < b ? [a, b] : [b, a];
  }

  /** 두 발(정강이) 중 낮은 쪽의 바닥 높이. */
  feetBottom() { return this.feetBottoms()[0]; }

  /**
   * 골반에서 아래로 레이를 쏴 발밑을 잰다.
   * 한쪽 통과 발판은 한 발이라도 그 위에 올라섰을 때만 땅이다
   * (골반만 지나간 상태에서 받치면 다리를 발판 아래에 둔 채 몸을 쏘아 올린다).
   * 두 발이 다 아래로 꿰였으면 걸터앉음으로 보고 update에서 통과시킨다.
   */
  sense() {
    const p = this.parts.pelvis;
    const maxD = this.rig.standHeight + TUNING.support.probe + 0.5;
    const feetHigh = this.feetBottoms()[1];
    this.straddle = null;
    const hit = this.world.raycast(p.x, p.y, 0, -1, maxD, CAT.WORLD, (b, h) => {
      if (!b.oneWay) return true;
      if (this.dropT > 0) return false;
      if (h.dist <= 0 || h.ny < 0.7) return false;          // 안에서 시작했거나 옆면
      if (feetHigh >= h.y - 0.05) return true;              // 한 발이라도 발판 위를 딛고 있으면 땅이다
      // 골반은 발판 위인데 두 발이 다 아래로 꿰였다(짧게 뛰어 몸통만 걸침): 걸터앉음 → update에서 통과시킨다
      if (feetHigh < h.y - 0.1 && p.vy <= 0.5) this.straddle = b;
      return false;
    });
    this.groundDist = hit ? hit.dist : Infinity;
    this.groundBody = hit ? hit.body : null;
    const was = this.grounded;
    this.grounded = this.jumpLockT <= 0 && this.c > 0.3
      && this.groundDist <= this.rig.standHeight + TUNING.support.probe;
    return was;
  }

  /** 한쪽 통과 발판 하나를 통과하기 시작한다 (머리가 빠지면 끝, 상한 TUNING.dropThrough). */
  startDrop(platform) {
    this.dropT = TUNING.dropThrough;
    this.dropFrom = platform;
    this.setDropThrough(true);
    this.grounded = false;
  }

  /** 몸 어딘가가 지금 닿아 있는 한쪽 통과 발판 (마지막 서브스텝 접촉), 없으면 null. */
  touchingOneWay() {
    for (const m of this.world.contacts) {
      const other = this.partList.includes(m.a) ? m.b : this.partList.includes(m.b) ? m.a : null;
      if (other?.oneWay) return other;
    }
    return null;
  }

  /** 맞았을 때: 경직 시작. */
  stun(seconds) {
    if (this.move) endMove(this);
    this.state = 'stun';
    this.stunT = Math.max(this.stunT, seconds);
    this.c = 0;
    this.move = null;
    this.moveForces = [];
    this.specialFall = false;
  }

  /** 한 프레임: 입력 해석, 상태 전이, 모터 목표. 이벤트 배열에 일어난 일을 넣는다. */
  update(pad, dt, events) {
    const T = TUNING;
    this.clock += dt;
    for (const k of ['jumpLockT', 'coyoteT', 'dropT', 'turnT', 'invulnT', 'landSoftT']) this[k] = Math.max(0, this[k] - dt);
    // 발판 통과는 머리까지 발판 아래로 빠지면 끝난다 (일찍 끝나면 걸린 윗몸이 위로 밀려 튕긴다)
    if (this.dropT > 0 && this.dropFrom) {
      const top = this.dropFrom.y + this.dropFrom.shape.hh;
      if (this.parts.head.y + this.parts.head.shape.r < top - 0.05) this.dropT = 0;
    }
    if (this.dropT <= 0) { this.setDropThrough(false); this.dropFrom = null; }

    const wasGrounded = this.sense();
    if (wasGrounded && !this.grounded && this.jumpLockT <= 0) this.coyoteT = T.coyote;
    // 발판에 몸통만 걸터앉았으면 그 발판을 통과해 떨어진다 (공중에 걸린 채 굳지 않게)
    if (this.straddle && !this.grounded && this.dropT <= 0) this.startDrop(this.straddle);
    // 골반이 통과 발판 윗면보다 아래인데 그 발판에 닿아 있다 = 몸통만 얹혀 걸렸다 → 통과시킨다
    // (발밑 레이는 발판 안에서 시작해 이 경우를 못 본다)
    if (!this.grounded && this.dropT <= 0) {
      const plat = this.touchingOneWay();
      if (plat && this.parts.pelvis.y < plat.y + plat.shape.hh) this.startDrop(plat);
    }
    // 안전망: 공중인데 0.5초 넘게 거의 멈춰 있고 한쪽 통과 발판에 걸쳐 있으면 그 발판을 통과시킨다
    const still = this.state === 'air' && Math.hypot(this.parts.pelvis.vx, this.parts.pelvis.vy) < 0.3;
    this.airStillT = still ? this.airStillT + dt : 0;
    if (this.airStillT > 0.5 && this.dropT <= 0) {
      const plat = this.touchingOneWay();
      if (plat) this.startDrop(plat);
      this.airStillT = 0;
    }

    // 경직과 회복
    if (this.state === 'stun') {
      this.c = 0;
      this.stunT -= dt;
      if (this.stunT <= 0) this.state = 'recover';
    } else if (this.state === 'recover') {
      this.c = Math.min(1, this.c + dt / T.recover);
      if (this.c >= 1) this.state = this.grounded ? 'idle' : 'air';
    }

    // 착지·이륙
    if (FREE.has(this.state)) {
      if (this.grounded && this.state === 'air') {
        events.push({ type: 'land', fighter: this.id, x: this.parts.pelvis.x, y: this.parts.pelvis.y - this.groundDist });
        this.landSoftT = T.landSoftTime;
      }
      this.state = this.grounded ? (this.state === 'air' ? 'idle' : this.state) : 'air';
    }
    if (this.grounded) { this.airJumpsLeft = this.char.airJumps; this.specialFall = false; this.usedAirSide = false; }

    this.intentX = 0;
    this.fastFall = false;
    const sx = stickX(pad);
    this.stick = sx;

    if (FREE.has(this.state)) {
      // 돌아서기 (땅에서만)
      if (this.grounded && sx !== 0 && sx !== this.facing) this.turn(sx);
      this.intentX = sx;

      if (consume(pad, 'jump')) this.tryJump(events);

      // 발판 통과: ↓ 두 번
      if (pad.pressed.down && this.grounded && this.groundBody?.oneWay) {
        if (this.clock - this.lastDownT <= T.doubleTap) this.startDrop(this.groundBody);
        this.lastDownT = this.clock;
      }

      if (consume(pad, 'attack')) this.startAttack(pad);
      else if (consume(pad, 'special')) this.startSpecial(pad);
    } else if (this.state === 'move') {
      const def = this.move.def;
      if (!this.grounded) this.intentX = sx;      // 공중 기술 중엔 좌우로 흘러간다
      else if (def.walkable) this.intentX = sx * def.walkable;
    }
    // 돌진하는 동안(slide 구간)만 이동 보조의 제동을 끈다. 기술이 끝날 때까지 끄면 무대 밖까지 미끄러진다
    const sl = this.state === 'move' && this.move.def.slide;
    this.noLocomotion = !!sl && (sl === true || (this.move.frame >= sl[0] && this.move.frame < sl[1]));

    if (!this.grounded && pad.held.down && this.parts.pelvis.vy < 0 && this.c >= 1) this.fastFall = true;
    if (FREE.has(this.state)) this.state = this.grounded ? (sx !== 0 ? 'walk' : 'idle') : 'air';

    // 기술 진행
    let pose, stiff = 1;
    this.moveForces = [];
    if (this.state === 'move') {
      moveFrame(this, events);
      const mp = movePose(this.move);
      pose = mp.pose; stiff = mp.stiff;
      this.moveForces = activeForces(this.move);
    } else if (this.state === 'air') {
      pose = resolvePose('air');
    } else {
      const target = this.state === 'walk' ? 1 : 0;
      this.walkAmt += Math.sign(target - this.walkAmt) * Math.min(Math.abs(target - this.walkAmt), dt / 0.15);
      const speed = Math.abs(this.parts.pelvis.vx);
      this.walkPhase += (speed * dt / (T.walk.stride * this.char.build.size)) * Math.PI;
      pose = walkPose(this.walkPhase, this.walkAmt, this.clock);
    }
    this.lean = pose.lean;
    this.heightScale = pose.height;
    setMotors(this, pose, stiff);
  }

  turn(dir) {
    this.facing = dir;
    applyFacingLimits(this.rig, dir);
    this.turnT = TUNING.turnSoft;
  }

  tryJump(events) {
    let v;
    if (this.grounded || this.coyoteT > 0) v = this.char.jump;
    else if (this.airJumpsLeft > 0 && !this.specialFall) { v = this.char.airJump; this.airJumpsLeft--; }
    else return;
    for (const b of this.partList) b.vy = v;
    this.grounded = false;
    this.coyoteT = 0;
    this.jumpLockT = TUNING.jumpLock;
    this.state = 'air';
    events.push({ type: 'jump', fighter: this.id, x: this.parts.pelvis.x, y: this.parts.pelvis.y });
  }

  startAttack(pad) {
    const dir = moveDirection(pad);
    const def = this.char.moves[dir];
    if (!def) return;
    if (dir === 'side' && this.grounded) {
      const sx = stickX(pad);
      if (sx !== 0 && sx !== this.facing) this.turn(sx);
    }
    this.move = startMove(def);
    this.state = 'move';
  }

  /** 필살기 (K + 방향). 위 필살기는 특수 낙하 중엔 못 쓰고, airOnce 기술은 공중에서 한 번만. */
  startSpecial(pad) {
    const dir = specialDirection(pad);
    const def = this.char.specials?.[dir];
    if (!def) return;
    if (dir === 'up' && this.specialFall) return;
    if (def.airOnce && !this.grounded) {
      if (this.usedAirSide) return;
      this.usedAirSide = true;
    }
    // 옆 필살기는 땅에서, 위 필살기(복귀기)는 공중에서도 누른 쪽으로 돌아선다
    if ((dir === 'side' && this.grounded) || dir === 'up') {
      const sx = stickX(pad);
      if (sx !== 0 && sx !== this.facing) this.turn(sx);
    }
    this.move = startMove(def);
    this.state = 'move';
  }

  /** 서브스텝마다 세계가 부른다. */
  preSubstep() { applyAssists(this); }

  /** 물리 스텝이 끝난 뒤: 기술을 한 프레임 넘긴다. (포즈·힘·타격 창이 같은 프레임 번호를 쓰도록) */
  postStep() {
    if (this.state !== 'move' || !this.move) return;
    advanceMove(this.move);
    if (this.move.done) {
      const def = this.move.def;
      endMove(this);
      this.move = null;
      this.state = this.grounded ? 'idle' : 'air';
      if (def.specialFall && !this.grounded) this.specialFall = true;
    }
  }
}
