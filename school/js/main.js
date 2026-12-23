/* 전체를 묶는 곳 — 화면 크기, 게임 루프, 로비와 전투 사이의 오감. */

import { clamp, dist2, compact } from './core.js';
import { load, save, data } from './save.js';
import { attach, readMove, takePause, clearInput } from './input.js';
import { createWorld, ARENA, WAVE_LEN, placeOf, PLACES, isBossWave, bossesAlive, xpFor } from './world.js';
import { recompute } from './stats.js';
import { drawCards, mainCard, awakeCard, AWAKE_CHANCE, WEAPON_BY_ID } from './skills.js';
import { makeCrew, updateCrew } from './friends.js';
import { updateSpawner, updateEnemies, updateEnemyProjectiles, spawnBoss } from './enemies.js';
import { updateWeapons, updateProjectiles, updateProjHitMemory, updateHazards, updateSwings } from './weapons.js';
import { updateFx, burst, ring, shake, hitStop } from './fx.js';
import { draw } from './render.js';
import { initHud, updateHud, showHud, showCards, hideCards, showResult, hideResult, resetHudCache, showBanner } from './hud.js';
import { initLobby, showLobby, hideLobby } from './lobby.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };

let g = null;
let paused = false;

/* ── 화면 ── */

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  view.w = innerWidth; view.h = innerHeight; view.dpr = dpr;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
}
addEventListener('resize', resize);
resize();

/* ── 판 시작 ── */

function startRun() {
  g = createWorld();

  // 오늘 손에 쥐고 나가는 주무기. 학용품과는 아예 다른 갈래로 굴러간다.
  const carry = data.weapons[data.startWeapon] ? data.startWeapon : 'sharp';
  const carryLv = Math.min(WEAPON_BY_ID[carry].max, data.weapons[carry]?.lv || 1);
  g.mainWeapon = carry;
  g.skills = { [carry]: carryLv };

  makeCrew(g, data.team, data.friends);
  recompute(g);
  g.player.hp = g.player.maxHp;
  g.place = PLACES[0];
  g.placeSeed = 1;

  // 주소 끝에 #dev 를 붙여 두면 콘솔에서 판을 들여다볼 수 있다
  if (location.hash === '#dev') window.g = g;

  resetHudCache();
  disarmRestart();
  hideResult(); hideCards(); hideLobby();
  showHud(true);
  paused = false;
  clearInput();
}

/* ── 교시 사이 ──
 * 교시는 이제 난이도·장소·보스의 박자만 맡는다. 강해지는 건 연필을 주워 레벨이 오를 때다. */

const josa = (word, withB, withoutB) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  if (c < 0 || c > 11171) return withoutB;
  const b = c % 28;
  if (withB === '으로') return b === 0 || b === 8 ? '로' : '으로';   // ㄹ 받침은 '로'
  return b === 0 ? withoutB : withB;
};

function endWave() {
  gainPencils(Math.round(10 * g.stats.pencil));     // 교시 보너스도 경험치가 된다
  // 바닥 연필은 종이 쳐도 그대로 둔다 — 직접 주워야 한다
  // 편의점 가는 애 — 3교시마다 봉지를 들고 와서 카드 한 장을 공짜로 준다
  if (g.stats.extraPick && g.wave % 3 === 0) { g.giftPicks++; g.pendingPicks++; }
  // 각성은 교시마다 한 번 굴린다. 붙으면 다음 레벨업부터 각성 카드가 뜨고, 먹을 때까지 남는다.
  if (Math.random() < AWAKE_CHANCE) g.awakeReady = true;
  ring(g, g.player.x, g.player.y, 'rgba(255,210,63,.8)', 10, 240, 0.6);
  startNextWave();
}

function gainPencils(v) {
  g.pencils += v;
  g.xp += v;
}

/** 경험치가 찼거나 받을 선물이 있으면 판을 멈추고 카드를 띄운다. */
function checkLevelUp() {
  if (g.mode !== 'play') return;
  let n = 0;
  while (g.xp >= g.xpNeed) {
    g.xp -= g.xpNeed;
    g.level++;
    g.xpNeed = xpFor(g.level);
    n++;
  }
  g.pendingPicks += n;
  if (g.pendingPicks <= 0) return;
  g.mode = 'levelup';
  if (n) {
    ring(g, g.player.x, g.player.y, 'rgba(255,210,63,.9)', 8, 120, 0.5);
    burst(g, g.player.x, g.player.y, '#ffd23f', 16, 220, 0.5);
  }
  nextCard();
}

function nextCard() {
  if (g.pendingPicks <= 0) { resumePlay(); return; }
  // 각성이 살아 있으면 맨 앞자리, 그다음 주무기 강화, 나머지 세 장이 그때의 운이다
  const awake = g.awakeReady ? awakeCard(g.skills) : null;
  const main = mainCard(g.skills, g.mainWeapon);
  const cards = drawCards(g.skills, g.mainWeapon, 3);
  const all = [awake, main, ...cards].filter(Boolean);
  if (!all.length) { g.pendingPicks = 0; g.giftPicks = 0; resumePlay(); return; }
  showCards(g, all, { remaining: g.pendingPicks, gift: g.giftPicks > 0 }, pickCard);
}

function pickCard(c) {
  // 한 장을 두 번 세지 않게. 여기가 새면 남은 선택 수가 음수로 내려간다.
  if (!g || g.mode !== 'levelup' || g.pendingPicks <= 0) return;
  const id = c.def.id;
  g.skills[id] = c.lv;
  if (c.type === 'awake') g.awakeReady = false;     // 각성 기회는 한 번 쓰면 끝
  recompute(g);                                    // 급식 만렙이면 최대 체력이 먼저 올라간다
  if (id === 'vit') g.player.hp = Math.min(g.player.maxHp, g.player.hp + 20);

  if (g.giftPicks > 0) g.giftPicks--;
  g.pendingPicks--;
  hideCards();
  if (g.pendingPicks > 0) {
    // 80ms 사이에 새로 시작하거나 로비로 나가면, 엉뚱한 판에서 카드가 넘어가지 않게
    const run = g;
    setTimeout(() => { if (g === run && g.mode === 'levelup') nextCard(); }, 80);
  } else resumePlay();
}

function resumePlay() {
  hideCards();
  g.mode = 'play';
  acc = 0;
  clearInput();
}

function startNextWave() {
  g.wave++;
  g.waveT = 0;
  const pl = placeOf(g.wave);
  let note = '';
  if (pl !== g.place) {
    g.place = pl;
    g.placeSeed = Math.floor((g.wave - 1) / 5) + 1;
    // 장소가 바뀌면 한가운데에서 다시 시작한다
    g.player.x = ARENA.w / 2; g.player.y = ARENA.h / 2;
    g.enemies.length = 0; g.eproj.length = 0; g.hazards.length = 0;
    g.swings.length = 0; g.swingQueue.length = 0; g.zaps.length = 0;
    for (const f of g.crew) { f.x = g.player.x; f.y = g.player.y; }
    note = `${pl.name}${josa(pl.name, '으로', '로')} 옮겼다`;
  }
  let hint = '';
  if (g.wave % 5 === 0) {
    const { def, n } = spawnBoss(g, view);
    note = `${def.name}${josa(def.name, '이', '가')} 나타났다${n > 1 ? ` · ${n}권` : ''}`;
    hint = def.hint || '';                              // 보스마다 한 줄 공략
  }
  showBanner(`${g.wave}교시`, note, g.wave % 5 === 0, hint);
  g.mode = 'play';
  clearInput();
}

/* ── 끝 ── */

function endRun() {
  if (!g || g.mode === 'over') return;            // 이미 정산한 판 — 연필이 두 번 들어가면 안 된다
  hideCards();
  g.mode = 'over';
  showHud(false);
  const gained = g.pencils;
  data.pencils += gained;
  data.runs++;
  const prevBest = data.best;
  const isBest = g.wave > prevBest;
  if (isBest) data.best = g.wave;
  save();
  showResult(g, gained, isBest ? prevBest || 0 : data.best, isBest);
}

/* ── 한 걸음 ── */

function update(dt) {
  if (g.hitStop > 0) { g.hitStop -= dt; updateFx(g, dt); return; }

  g.elapsed += dt;
  g.waveT += dt;
  if (g.drinkT > 0) g.drinkT -= dt;

  const p = g.player;
  const mv = readMove(view.w / 2 + (p.x - g.cam.x), view.h / 2 + (p.y - g.cam.y));
  const spd = 200 * g.stats.move;
  p.x = clamp(p.x + mv.dx * spd * dt, p.r, ARENA.w - p.r);
  p.y = clamp(p.y + mv.dy * spd * dt, p.r, ARENA.h - p.r);
  if (mv.dx) p.face = mv.dx > 0 ? 1 : -1;
  if (mv.dx || mv.dy) p.walk += dt;
  if (p.inv > 0) p.inv -= dt;
  if (p.hurt > 0) p.hurt -= dt * 3;

  updateSpawner(g, dt, view);
  updateEnemies(g, dt);          // 격자는 여기서 다시 채워진다
  updateWeapons(g, dt);
  updateProjectiles(g, dt);
  updateProjHitMemory(g, dt);
  updateSwings(g, dt);
  updateHazards(g, dt);
  updateEnemyProjectiles(g, dt);
  updateCrew(g, dt);
  updatePickups(g, dt);

  // 맞은 것 정산 — 한 프레임에 여러 명에게 둘러싸여도 한 번만 아프다
  if (g.hurtQueue.length) {
    if (p.inv <= 0) {
      let dmg = 0;
      for (const d of g.hurtQueue) if (d > dmg) dmg = d;
      p.hp -= dmg;
      p.inv = 0.7; p.hurt = 0.34;
      shake(g, 6); hitStop(g, 0.045);
      burst(g, p.x, p.y, '#dd4736', 10, 180, 0.4);
    }
    g.hurtQueue.length = 0;
  }

  updateFx(g, dt);

  if (p.hp <= 0) { p.hp = 0; endRun(); return; }

  // 보스 교시는 시계가 아니라 백과사전이 끝낸다. 눕히기 전까지는 종이 안 친다.
  if (isBossWave(g.wave)) {
    if (bossesAlive(g) === 0) endWave();
  } else if (g.waveT >= WAVE_LEN) {
    endWave();
  }

  checkLevelUp();
}

function updatePickups(g, dt) {
  const p = g.player;
  const pullR = 58 * g.stats.magnet;
  for (const k of g.pickups) {
    k.t += dt;
    k.x += k.vx * dt; k.y += k.vy * dt;
    k.vx *= 0.88; k.vy *= 0.88;

    const d2 = dist2(k.x, k.y, p.x, p.y);
    if (k.pull || d2 < pullR * pullR) {
      k.pull = true;
      const d = Math.sqrt(d2) || 1;
      const s = Math.min(760, 240 + 2400 / d);
      k.x += ((p.x - k.x) / d) * s * dt;
      k.y += ((p.y - k.y) / d) * s * dt;
    }

    if (d2 < (p.r + 12) * (p.r + 12)) {
      k.dead = true;
      collect(g, k);
    }
  }
  compact(g.pickups);
}

function collect(g, k) {
  const p = g.player;
  if (k.kind === 'pencil') {
    gainPencils(Math.max(1, Math.round(k.val * g.stats.pencil)));
  } else if (k.kind === 'milk') {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
    burst(g, p.x, p.y, '#fffdf6', 10, 140, 0.4);
  } else if (k.kind === 'magnet') {
    for (const o of g.pickups) o.pull = true;
    ring(g, p.x, p.y, 'rgba(221,71,54,.6)', 12, 420, 0.45);
  } else if (k.kind === 'drink') {
    g.drinkT = 10;
    ring(g, p.x, p.y, 'rgba(255,210,63,.8)', 10, 180, 0.4);
    burst(g, p.x, p.y, '#ffd23f', 12, 160, 0.5);
  }
}

/* ── 루프 ── */

const STEP = 1 / 60;
let acc = 0, last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dtReal = (now - last) / 1000;
  last = now;
  if (dtReal > 0.25) dtReal = 0.25;      // 탭을 다시 켰을 때 한꺼번에 밀려오는 걸 막는다

  if (g && g.mode === 'play' && !paused) {
    // 멈춘 그 프레임에 시뮬레이션을 더 돌리면, 그사이 죽었을 때 결과창 위에 멈춤창이 덮인다
    if (takePause()) { setPaused(true); updateHud(g); draw(ctx, g, view, now / 1000); return; }
    acc += dtReal;
    let steps = 0;
    while (acc >= STEP && steps++ < 5) { acc -= STEP; if (g.mode === 'play') update(STEP); }
    updateHud(g);
  } else if (g && paused) {
    if (takePause()) setPaused(false);
  } else {
    takePause();
    acc = 0;
  }

  if (g) draw(ctx, g, view, now / 1000);
}

/* ── 일시정지 ── */

const pauseEl = document.getElementById('pause');
function setPaused(v) {
  paused = v;
  pauseEl.hidden = !v;
  if (!v) { last = performance.now(); acc = 0; clearInput(); }
}

// 다른 창을 누르거나 탭을 넘기면 알아서 멈춘다. 손이 떠난 사이에 깔려 죽지 않게.
function autoPause() {
  if (g && g.mode === 'play' && !paused) setPaused(true);
}
addEventListener('blur', autoPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

/* ── 새로 시작 ──
 * 여태 주운 연필은 챙겨 간다. 다만 이건 완주가 아니니 최고 기록에는 넣지 않는다. */

function restartRun() {
  if (g && g.mode !== 'over') { data.pencils += g.pencils; save(); }   // 끝난 판은 이미 정산됐다
  setPaused(false);
  disarmRestart();
  startRun();
}

const btnRestart = document.getElementById('btnRestart');
let armTimer = 0;
let armed = false;

function disarmRestart() {
  armed = false;
  clearTimeout(armTimer);
  btnRestart.classList.remove('chipbtn--armed');
  btnRestart.textContent = '↺ 새로 시작';
}

// 한 번 눌러서는 안 날아가게. 실수로 스치면 판이 통째로 사라지니까.
btnRestart.addEventListener('click', () => {
  if (armed) { restartRun(); return; }
  armed = true;
  btnRestart.classList.add('chipbtn--armed');
  btnRestart.textContent = '정말 새로 시작?';
  clearTimeout(armTimer);
  armTimer = setTimeout(disarmRestart, 3000);
});

/* ── 배선 ── */

load();
initHud();
initLobby(startRun);
attach(canvas);

document.getElementById('resAgain').addEventListener('click', startRun);
document.getElementById('resLobby').addEventListener('click', () => {
  hideResult();
  hideCards();
  setPaused(false);
  g = null;
  showHud(false);
  showLobby();
});
document.getElementById('btnPause').addEventListener('click', () => setPaused(true));
document.getElementById('pauseRestart').addEventListener('click', restartRun);
document.getElementById('pauseResume').addEventListener('click', () => setPaused(false));
document.getElementById('pauseQuit').addEventListener('click', () => {
  setPaused(false);
  endRun();
});

showLobby();
requestAnimationFrame(frame);
