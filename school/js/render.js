/* 그리는 쪽. 도형만으로 학교를 만든다 — 이미지 파일은 한 장도 안 쓴다. */

import { TAU, seeded, clamp } from './core.js';
import { ARENA } from './world.js';
import { KIT_BY_ID } from './skills.js';
import { CHARGE } from './enemies.js';

const FONT = '900 13px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';

let bg = null;        // 바닥+소품을 미리 그려 둔 캔버스
let bgKey = '';

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* ── 배경: 장소가 바뀔 때 한 번만 그린다 ── */

function buildBackground(place, seed) {
  const cv = document.createElement('canvas');
  cv.width = ARENA.w; cv.height = ARENA.h;
  const c = cv.getContext('2d');
  const rnd = seeded(seed * 7919 + 13);

  c.fillStyle = place.floor;
  c.fillRect(0, 0, ARENA.w, ARENA.h);

  // 바닥 타일 선
  c.strokeStyle = place.line;
  c.lineWidth = 2;
  const step = 100;
  c.beginPath();
  for (let x = step; x < ARENA.w; x += step) { c.moveTo(x, 0); c.lineTo(x, ARENA.h); }
  for (let y = step; y < ARENA.h; y += step) { c.moveTo(0, y); c.lineTo(ARENA.w, y); }
  c.stroke();

  c.lineWidth = 3;
  c.strokeStyle = 'rgba(37,36,43,.30)';

  if (place.prop === 'desk') {
    for (let i = 0; i < 34; i++) {
      const x = 150 + Math.floor(rnd() * 8) * 250 + rnd() * 20;
      const y = 170 + Math.floor(rnd() * 6) * 210 + rnd() * 20;
      c.fillStyle = '#c89a63';
      roundRect(c, x, y, 78, 52, 7); c.fill(); c.stroke();
      c.fillStyle = 'rgba(37,36,43,.16)';
      roundRect(c, x + 10, y + 54, 58, 10, 5); c.fill();
    }
    // 칠판
    c.fillStyle = '#2f4a3c';
    roundRect(c, ARENA.w / 2 - 260, 40, 520, 96, 8); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.28)';
    c.fillRect(ARENA.w / 2 - 210, 78, 180, 5);
    c.fillRect(ARENA.w / 2 - 210, 96, 300, 5);
  }

  if (place.prop === 'locker') {
    for (const y of [70, ARENA.h - 148]) {
      for (let x = 90; x < ARENA.w - 90; x += 62) {
        c.fillStyle = rnd() > 0.5 ? '#8fa4b3' : '#7f97a8';
        roundRect(c, x, y, 54, 78, 5); c.fill(); c.stroke();
        c.fillStyle = 'rgba(37,36,43,.4)';
        c.fillRect(x + 42, y + 34, 6, 12);
      }
    }
  }

  if (place.prop === 'track') {
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineWidth = 8;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(ARENA.w / 2, ARENA.h / 2, 780 - i * 90, 500 - i * 70, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#b9d3a8';
    c.beginPath(); c.ellipse(ARENA.w / 2, ARENA.h / 2, 520, 300, 0, 0, TAU); c.fill();
  }

  if (place.prop === 'table') {
    for (let i = 0; i < 8; i++) {
      const x = 190 + (i % 2) * 1100;
      const y = 180 + Math.floor(i / 2) * 300;
      c.fillStyle = '#cbb79a';
      roundRect(c, x, y, 620, 74, 12); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.5)';
      for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + 80 + k * 120, y + 37, 17, 0, TAU); c.fill(); }
    }
  }

  if (place.prop === 'stage') {
    c.fillStyle = '#8d6a4f';
    roundRect(c, ARENA.w / 2 - 500, 60, 1000, 200, 12); c.fill(); c.stroke();
    c.fillStyle = '#a8203a';
    c.fillRect(ARENA.w / 2 - 500, 60, 1000, 26);
    c.fillStyle = '#5c5a66';
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 22; i++) {
        roundRect(c, 190 + i * 82, 520 + r * 180, 54, 46, 6); c.fill();
      }
    }
  }

  // 벽
  c.strokeStyle = '#25242b';
  c.lineWidth = 14;
  c.strokeRect(7, 7, ARENA.w - 14, ARENA.h - 14);

  return cv;
}

/* ── 인물 ── */

function shadow(c, x, y, r) {
  c.fillStyle = 'rgba(37,36,43,.18)';
  c.beginPath(); c.ellipse(x, y + r * 0.82, r * 0.95, r * 0.36, 0, 0, TAU); c.fill();
}

function book(c, e, t) {
  const { def } = e;
  const s = e.r / 15;
  const bob = Math.sin(t * 7 + e.phase) * 1.6;
  const tilt = Math.sin(t * 5 + e.phase) * 0.09;
  const flash = e.flash > 0;
  shadow(c, e.x, e.y, e.r);

  c.save();
  c.translate(e.x, e.y + bob);
  c.rotate(tilt);

  const w = 21 * s, h = 25 * s;
  const cover = flash ? '#ffffff' : def.col;
  c.strokeStyle = '#25242b'; c.lineWidth = 2.4 * s;

  if (def.id === 'problembook') {               // 두꺼운 문제집 — 책배가 한 겹 더 두껍다
    c.fillStyle = flash ? '#ffffff' : def.page;
    roundRect(c, -w / 2 + 8 * s, -h / 2 + 3 * s, w, h, 2 * s); c.fill(); c.stroke();
  }

  // 책배 — 표지 뒤로 삐져나온 종이 뭉치
  c.fillStyle = flash ? '#ffffff' : def.page;
  roundRect(c, -w / 2 + 4 * s, -h / 2 + 1.5 * s, w, h, 2 * s); c.fill(); c.stroke();

  // 표지
  c.fillStyle = cover;
  roundRect(c, -w / 2, -h / 2, w, h, 2.5 * s); c.fill(); c.stroke();

  // 책등
  c.fillStyle = 'rgba(0,0,0,.24)';
  roundRect(c, -w / 2, -h / 2, 5 * s, h, 2.5 * s); c.fill();

  // 제목 띠
  c.fillStyle = 'rgba(255,255,255,.45)';
  roundRect(c, -w / 2 + 8 * s, -h / 2 + 3.5 * s, w - 12 * s, 2.8 * s, 1.4 * s); c.fill();

  // 눈
  c.fillStyle = '#fffdf6'; c.lineWidth = 1.7 * s;
  c.beginPath();
  c.arc(-1.5 * s, 2 * s, 4.3 * s, 0, TAU);
  c.arc(7.5 * s, 2 * s, 4.3 * s, 0, TAU);
  c.fill(); c.stroke();
  c.fillStyle = '#25242b';
  const look = Math.sin(t * 2 + e.phase) * 0.9 * s;
  c.beginPath();
  c.arc(-1.5 * s + look, 2.4 * s, 2 * s, 0, TAU);
  c.arc(7.5 * s + look, 2.4 * s, 2 * s, 0, TAU);
  c.fill();

  if (def.id === 'gym') {                       // 체육복 줄무늬
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.8 * s;
    c.beginPath();
    c.moveTo(-w / 2 + 7 * s, h / 2 - 2 * s); c.lineTo(w / 2 - 2 * s, h / 2 - 8 * s);
    c.moveTo(-w / 2 + 7 * s, h / 2 - 6 * s); c.lineTo(w / 2 - 2 * s, h / 2 - 12 * s);
    c.stroke();
  }
  if (def.id === 'music') {                     // 음표
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.beginPath(); c.ellipse(-1 * s, h / 2 - 3 * s, 2.6 * s, 2 * s, -0.4, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.4 * s;
    c.beginPath();
    c.moveTo(1.4 * s, h / 2 - 3.6 * s); c.lineTo(1.4 * s, h / 2 - 10 * s);
    c.lineTo(4.6 * s, h / 2 - 8.4 * s);
    c.stroke();
  }
  if (def.id === 'sci') {                       // 플라스크
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5 * s;
    c.beginPath();
    c.moveTo(1 * s, h / 2 - 9 * s); c.lineTo(1 * s, h / 2 - 5.5 * s);
    c.lineTo(-2 * s, h / 2 - 1 * s); c.lineTo(6 * s, h / 2 - 1 * s);
    c.lineTo(3 * s, h / 2 - 5.5 * s); c.lineTo(3 * s, h / 2 - 9 * s);
    c.closePath(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath();
    c.moveTo(-1 * s, h / 2 - 2.4 * s); c.lineTo(5 * s, h / 2 - 2.4 * s);
    c.lineTo(4.2 * s, h / 2 - 1.2 * s); c.lineTo(-0.2 * s, h / 2 - 1.2 * s);
    c.closePath(); c.fill();
  }
  if (def.id === 'math') {                      // 표지에 찍힌 기호
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.8 * s;
    c.beginPath();
    c.moveTo(0, h / 2 - 7 * s); c.lineTo(0, h / 2 - 1 * s);
    c.moveTo(-3 * s, h / 2 - 4 * s); c.lineTo(3 * s, h / 2 - 4 * s);
    c.stroke();
  }
  if (def.id === 'workbook') {                  // 모눈 — 수학 익힘책
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1 * s;
    c.beginPath();
    for (let i = 1; i < 4; i++) {
      const gx = -w / 2 + 5 * s + ((w - 5 * s) / 4) * i;
      c.moveTo(gx, h / 2 - 9 * s); c.lineTo(gx, h / 2 - 1.5 * s);
    }
    for (let i = 0; i < 3; i++) {
      const gy = h / 2 - 9 * s + i * 3.5 * s;
      c.moveTo(-w / 2 + 5 * s, gy); c.lineTo(w / 2 - 1.5 * s, gy);
    }
    c.stroke();
  }
  if (def.id === 'problembook') {               // 빨간 정답 도장
    c.fillStyle = '#dd4736'; c.strokeStyle = '#fffdf6'; c.lineWidth = 1.3 * s;
    c.beginPath(); c.arc(w / 2 - 6 * s, h / 2 - 6 * s, 4.2 * s, 0, TAU); c.fill(); c.stroke();
  }
  if (def.id === 'yearbookHalf') {              // 찢어진 쪽 — 오른쪽 가장자리가 들쭉날쭉
    c.fillStyle = '#25242b';
    c.beginPath();
    c.moveTo(w / 2 + 6 * s, -h / 2 - 2 * s);
    for (let i = 0; i <= 6; i++) c.lineTo(w / 2 - (i % 2 ? 4 : 0) * s, -h / 2 + (h / 6) * i);
    c.lineTo(w / 2 + 6 * s, h / 2 + 2 * s);
    c.closePath(); c.fill();
  }
  if (def.id === 'dict' || def.id === 'encyclo' || def.id === 'yearbook' || def.id === 'yearbookHalf') {   // 금박 테두리
    c.strokeStyle = '#e0b23c'; c.lineWidth = 1.6 * s;
    roundRect(c, -w / 2 + 7 * s, -h / 2 + 2.5 * s, w - 10 * s, h - 5 * s, 2 * s); c.stroke();
  }
  if (def.id === 'encyclo') {                   // 책갈피 리본
    c.fillStyle = '#dd4736'; c.strokeStyle = '#25242b'; c.lineWidth = 1.6 * s;
    c.beginPath();
    c.moveTo(w / 2 - 8 * s, -h / 2);
    c.lineTo(w / 2 - 3 * s, -h / 2);
    c.lineTo(w / 2 - 3 * s, h / 2 + 9 * s);
    c.lineTo(w / 2 - 5.5 * s, h / 2 + 5 * s);
    c.lineTo(w / 2 - 8 * s, h / 2 + 9 * s);
    c.closePath(); c.fill(); c.stroke();
  }

  if (e.stun > 0) {
    c.fillStyle = '#5ad4ff';
    c.font = `900 ${13 * s}px sans-serif`;
    c.textAlign = 'center';
    c.fillText('?', 0, -h / 2 - 8 * s);
  }
  c.restore();

  // 보스 체력
  if (def.boss) {
    const w = 76, h = 7;
    c.fillStyle = '#25242b';
    roundRect(c, e.x - w / 2 - 2, e.y - e.r - 22, w + 4, h + 4, 4); c.fill();
    c.fillStyle = '#dd4736';
    roundRect(c, e.x - w / 2, e.y - e.r - 20, w * clamp(e.hp / e.maxHp, 0, 1), h, 3); c.fill();
  }
}

function student(c, p, t) {
  shadow(c, p.x, p.y, p.r);
  const bob = Math.sin(p.walk * 12) * 1.8;
  c.save();
  c.translate(p.x, p.y + bob);

  if (p.inv > 0 && Math.floor(t * 22) % 2 === 0) c.globalAlpha = 0.4;

  // 가방
  c.fillStyle = '#8a5a3c'; c.strokeStyle = '#25242b'; c.lineWidth = 2.4;
  roundRect(c, -10, -2, 20, 17, 5); c.fill(); c.stroke();

  // 교복
  c.fillStyle = p.hurt > 0 ? '#ffffff' : '#33456b';
  roundRect(c, -8, -3, 16, 19, 5); c.fill(); c.stroke();
  c.fillStyle = '#ffd23f';
  roundRect(c, -2.4, -3, 4.8, 8, 2); c.fill();

  // 팔다리
  c.strokeStyle = '#25242b'; c.lineWidth = 2.8;
  c.beginPath();
  c.moveTo(-8, 2); c.lineTo(-12.5, 8.5);
  c.moveTo(8, 2); c.lineTo(12.5, 8.5);
  c.stroke();

  // 머리
  c.fillStyle = p.hurt > 0 ? '#ffffff' : '#f5d7b6';
  c.lineWidth = 2.4;
  c.beginPath(); c.arc(0, -11, 8, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#2b2119';
  c.beginPath(); c.arc(0, -12, 8.2, Math.PI * 1.02, Math.PI * 1.98); c.fill();
  c.fillStyle = '#25242b';
  c.beginPath();
  c.arc(-2.9 * p.face, -10.4, 1.35, 0, TAU);
  c.arc(2.9 * p.face, -10.4, 1.35, 0, TAU);
  c.fill();

  c.restore();
}

function friendDot(c, f, t) {
  shadow(c, f.x, f.y, 12);
  const bob = Math.sin(f.bob) * 2;
  c.save();
  c.translate(f.x, f.y + bob);
  c.fillStyle = f.def.col;
  c.strokeStyle = '#25242b'; c.lineWidth = 2.2;
  roundRect(c, -7, -3, 14, 16, 4.5); c.fill(); c.stroke();
  c.fillStyle = '#f5d7b6';
  c.beginPath(); c.arc(0, -9, 6.6, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#25242b';
  c.beginPath();
  c.arc(-2.3, -8.6, 1.1, 0, TAU);
  c.arc(2.3, -8.6, 1.1, 0, TAU);
  c.fill();
  c.font = '13px sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(f.def.ico, 0, -22);
  c.restore();
}

/* ── 줍는 것들 ── */

function pickup(c, k, t) {
  const bob = Math.sin(t * 5 + k.t * 3) * 2;
  c.save();
  c.translate(k.x, k.y + bob);
  c.strokeStyle = '#25242b'; c.lineWidth = 2;

  if (k.kind === 'pencil') {
    c.fillStyle = '#ffd23f';
    roundRect(c, -7, -2.6, 11, 5.2, 1.6); c.fill(); c.stroke();
    c.fillStyle = '#f0cfae';
    c.beginPath(); c.moveTo(4, -2.6); c.lineTo(9, 0); c.lineTo(4, 2.6); c.closePath(); c.fill(); c.stroke();
  } else if (k.kind === 'milk') {
    c.fillStyle = '#fffdf6';
    roundRect(c, -6, -8, 12, 16, 2); c.fill(); c.stroke();
    c.fillStyle = '#3d6ea8'; c.fillRect(-6, -2, 12, 4);
  } else if (k.kind === 'magnet') {
    c.fillStyle = '#dd4736';
    c.beginPath(); c.arc(0, 0, 8, Math.PI, 0); c.lineTo(8, 5); c.lineTo(3, 5); c.lineTo(3, 0);
    c.arc(0, 0, 3, 0, Math.PI, true); c.lineTo(-3, 5); c.lineTo(-8, 5); c.closePath();
    c.fill(); c.stroke();
  } else {
    c.fillStyle = '#3f9d6a';
    roundRect(c, -5.5, -8, 11, 16, 3); c.fill(); c.stroke();
    c.fillStyle = '#ffd23f'; c.fillRect(-5.5, -3, 11, 3);
  }
  c.restore();
}

/* ── 한 프레임 ── */

export function draw(ctx, g, view, t) {
  const c = ctx;
  c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  c.clearRect(0, 0, view.w, view.h);

  // 카메라
  const halfW = view.w / 2, halfH = view.h / 2;
  let camX = clamp(g.player.x, halfW, Math.max(halfW, ARENA.w - halfW));
  let camY = clamp(g.player.y, halfH, Math.max(halfH, ARENA.h - halfH));
  if (ARENA.w < view.w) camX = ARENA.w / 2;
  if (ARENA.h < view.h) camY = ARENA.h / 2;
  const sh = g.shakeAmt;
  camX += (Math.random() - 0.5) * sh;
  camY += (Math.random() - 0.5) * sh;
  g.cam.x = camX; g.cam.y = camY;

  c.save();
  c.translate(Math.round(halfW - camX), Math.round(halfH - camY));

  const key = g.place.name + ':' + g.placeSeed;
  if (bgKey !== key) { bg = buildBackground(g.place, g.placeSeed); bgKey = key; }
  c.drawImage(bg, 0, 0);

  // 바닥에 깔린 것
  for (const h of g.hazards) {
    if (h.kind === 'mine') {
      const armed = h.t >= h.arm;
      c.fillStyle = armed ? '#c9711f' : 'rgba(201,113,31,.4)';
      c.strokeStyle = '#25242b'; c.lineWidth = 2;
      c.beginPath(); c.arc(h.x, h.y, 6, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(201,113,31,.18)';
      c.lineWidth = 1.5;
      c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.stroke();
    } else if (h.kind === 'drop') {
      const k = h.t / h.life;
      c.strokeStyle = 'rgba(122,90,196,.7)'; c.lineWidth = 3;
      c.beginPath(); c.arc(h.x, h.y, h.r * (0.35 + k * 0.65), 0, TAU); c.stroke();
      // 떨어지는 지우개
      c.save();
      c.translate(h.x, h.y - (1 - k) * 220);
      c.fillStyle = '#7a5ac4'; c.strokeStyle = '#25242b'; c.lineWidth = 2.4;
      roundRect(c, -15, -8, 30, 16, 4); c.fill(); c.stroke();
      c.fillStyle = '#e8e2f5'; c.fillRect(-15, 2, 30, 6);
      c.restore();
    } else {
      c.fillStyle = h.col;
      c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.fill();
    }
  }

  for (const k of g.pickups) pickup(c, k, t);

  // 사람이 서른 명쯤 되면 자기가 어디 있는지 놓친다. 발밑에 형광펜 자국을 남긴다.
  {
    const p = g.player;
    const pulse = 1 + Math.sin(t * 4) * 0.06;
    c.strokeStyle = 'rgba(255,210,63,.85)';
    c.lineWidth = 3.5;
    c.beginPath(); c.ellipse(p.x, p.y + 10, 19 * pulse, 8 * pulse, 0, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(37,36,43,.35)';
    c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(p.x, p.y + 10, 19 * pulse, 8 * pulse, 0, 0, TAU); c.stroke();
  }

  // 두꺼운 문제집 예고선 — 노려보는 동안 빨간 띠가 차오른다. 길이는 실제 돌진 거리 그대로.
  for (const e of g.enemies) {
    if (e.dead || (e.mode !== 'aim' && e.mode !== 'charge')) continue;
    const len = e.spd * CHARGE.mul * CHARGE.time + e.r;
    const k = e.mode === 'aim' ? 1 - Math.max(0, e.aimT) / CHARGE.aim : 1;   // 0 → 1
    c.save();
    c.translate(e.x, e.y);
    c.rotate(e.aimAng);
    c.fillStyle = `rgba(221,71,54,${0.12 + 0.16 * k})`;
    roundRect(c, 0, -e.r, len, e.r * 2, e.r); c.fill();
    c.fillStyle = `rgba(221,71,54,${0.35 + 0.4 * k})`;           // 곧 들이받는다는 게 보이게 안쪽부터 찬다
    roundRect(c, 0, -e.r * 0.35, len * k, e.r * 0.7, e.r * 0.35); c.fill();
    c.strokeStyle = 'rgba(221,71,54,.85)'; c.lineWidth = 2.5; c.setLineDash([10, 7]);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke();
    c.restore();
  }

  // 인물은 아래쪽에 있는 걸 나중에 그려야 겹침이 자연스럽다
  const cast = [];
  for (const e of g.enemies) if (!e.dead) cast.push(e);
  for (const f of g.crew) cast.push(f);
  cast.push(g.player);
  cast.sort((a, b) => a.y - b.y);
  for (const o of cast) {
    if (o === g.player) student(c, o, t);
    else if (o.def && o.def.hp !== undefined) book(c, o, t);
    else friendDot(c, o, t);
  }

  // 고무줄 자국 — 맞은 책끼리 이어지는 살짝 휜 선
  for (const z of g.zaps) {
    const k = z.t / z.life;
    const mx = (z.x1 + z.x2) / 2, my = (z.y1 + z.y2) / 2;
    const dx = z.x2 - z.x1, dy = z.y2 - z.y1;
    const len = Math.hypot(dx, dy) || 1;
    const bow = Math.min(18, len * 0.12) * (1 - k);          // 튕기는 순간엔 휘었다가 펴진다
    const cx = mx - (dy / len) * bow, cy = my + (dx / len) * bow;
    c.globalAlpha = 1 - k;
    c.lineCap = 'round';
    c.strokeStyle = '#25242b'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(z.x1, z.y1); c.quadraticCurveTo(cx, cy, z.x2, z.y2); c.stroke();
    c.strokeStyle = z.col; c.lineWidth = 3.5;
    c.stroke();
    c.lineCap = 'butt';
  }
  c.globalAlpha = 1;

  // 휘두른 자국
  for (const s of g.swings) {
    const k = s.t / s.life;
    c.globalAlpha = (1 - k) * 0.6;
    c.strokeStyle = s.col || '#1d4ed8';
    c.lineWidth = 5.5 * (1 - k * 0.5);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(s.x, s.y, s.range * (0.78 + k * 0.22), s.ang - s.arc / 2, s.ang + s.arc / 2);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.lineWidth = 1.6;
    c.stroke();
    c.lineCap = 'butt';
  }
  c.globalAlpha = 1;

  // 컴퍼스
  const compassLv = g.skills.compass || 0;
  if (compassLv) {
    const k = KIT_BY_ID.compass.lv[compassLv - 1];
    const rad = k.rad * g.stats.size;
    for (let i = 0; i < k.n; i++) {
      const a = (g.orbitAng || 0) + (TAU / k.n) * i;
      const x = g.player.x + Math.cos(a) * rad, y = g.player.y + Math.sin(a) * rad;
      c.save(); c.translate(x, y); c.rotate(a * 2);
      c.strokeStyle = '#25242b'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-9, -9); c.lineTo(0, 9); c.lineTo(9, -9); c.stroke();
      c.fillStyle = '#3d6ea8';
      c.beginPath(); c.arc(0, -9, 3.6, 0, TAU); c.fill();
      c.restore();
    }
  }

  // 이어폰 범위
  const epLv = g.skills.earphone || 0;
  if (epLv) {
    const r = KIT_BY_ID.earphone.lv[epLv - 1].rad * g.stats.size;
    c.strokeStyle = 'rgba(63,157,106,.35)'; c.lineWidth = 2;
    c.setLineDash([9, 8]);
    c.beginPath(); c.arc(g.player.x, g.player.y, r, 0, TAU); c.stroke();
    c.setLineDash([]);
  }

  // 날아다니는 것
  for (const p of g.proj) {
    c.save(); c.translate(p.x, p.y);
    c.strokeStyle = '#25242b'; c.lineWidth = 2;
    if (p.kind === 'sharp') {
      const a = Math.atan2(p.vy, p.vx);
      c.rotate(a);
      c.fillStyle = '#25242b';
      roundRect(c, -p.r * 2.4, -p.r * 0.42, p.r * 4.8, p.r * 0.84, p.r * 0.4); c.fill();
    } else if (p.kind === 'book') {
      c.rotate(p.spin);
      c.fillStyle = '#3d6ea8';
      roundRect(c, -p.r, -p.r * 1.2, p.r * 2, p.r * 2.4, 2); c.fill(); c.stroke();
      c.fillStyle = '#fffdf6'; c.fillRect(p.r * 0.35, -p.r * 1.2, p.r * 0.5, p.r * 2.4);
    } else {
      c.rotate(p.spin * 0.5);
      c.fillStyle = p.col;
      roundRect(c, -p.r, -p.r * 0.7, p.r * 2, p.r * 1.4, p.r * 0.35); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.fillRect(-p.r, -p.r * 0.7, p.r * 0.7, p.r * 1.4);
    }
    c.restore();
  }

  // 뜯겨 날아오는 낱장
  for (const q of g.eproj) {
    c.save(); c.translate(q.x, q.y); c.rotate(q.spin);
    c.fillStyle = '#fffdf6'; c.strokeStyle = '#25242b'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-7, -5); c.lineTo(7, -6); c.lineTo(6, 5); c.lineTo(-6, 6);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(37,36,43,.4)'; c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-4, -1.5); c.lineTo(4, -2);
    c.moveTo(-4, 1.5); c.lineTo(3, 1);
    c.stroke();
    c.restore();
  }

  // 가루
  for (const p of g.parts) {
    c.globalAlpha = Math.max(0, p.life / p.max);
    c.fillStyle = p.col;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;

  for (const r of g.rings) {
    const k = r.t / r.life;
    c.globalAlpha = 1 - k;
    c.strokeStyle = r.col; c.lineWidth = 4 * (1 - k) + 1;
    c.beginPath(); c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, TAU); c.stroke();
  }
  c.globalAlpha = 1;

  // 숫자
  c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const n of g.nums) {
    const k = n.t / n.life;
    c.globalAlpha = 1 - k * k;
    c.lineWidth = 3.5; c.strokeStyle = '#25242b';
    c.strokeText(n.v, n.x, n.y);
    c.fillStyle = n.crit ? '#ffd23f' : '#fffdf6';
    c.fillText(n.v, n.x, n.y);
  }
  c.globalAlpha = 1;

  c.restore();

  // 화면 밖 백과사전 방향 표시 — 보스를 눕혀야 교시가 끝나니, 어디 있는지는 알려 준다
  for (const e of g.enemies) {
    if (e.dead || !e.def.boss) continue;
    const sx = e.x - camX + halfW, sy = e.y - camY + halfH;
    if (sx > -e.r && sx < view.w + e.r && sy > -e.r && sy < view.h + e.r) continue;
    // 화면 가운데에서 보스 쪽으로 쏜 선이 안쪽 테두리와 만나는 곳. 위쪽은 HUD를 피해 넉넉히.
    const L = 34, R = view.w - 34, T = 104, B = view.h - 34;
    const dx = sx - halfW, dy = sy - halfH;
    const tx = dx > 0 ? (R - halfW) / dx : dx < 0 ? (L - halfW) / dx : Infinity;
    const ty = dy > 0 ? (B - halfH) / dy : dy < 0 ? (T - halfH) / dy : Infinity;
    const k = Math.min(tx, ty);
    const ax = halfW + dx * k, ay = halfH + dy * k;
    const pulse = 1 + Math.sin(t * 6) * 0.08;
    c.save();
    c.translate(ax, ay);
    c.save();
    c.rotate(Math.atan2(dy, dx));
    c.fillStyle = '#8a1f2e'; c.strokeStyle = '#25242b'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(30 * pulse, 0); c.lineTo(14, -10); c.lineTo(14, 10); c.closePath();
    c.fill(); c.stroke();
    c.restore();
    c.fillStyle = '#8a1f2e'; c.strokeStyle = '#25242b'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(0, 0, 17 * pulse, 0, TAU); c.fill(); c.stroke();
    c.font = '17px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(e.def.ico || '📕', 0, 1);
    c.restore();
  }

  // 드링크가 도는 동안은 화면 가장자리에 노란 기운
  if (g.drinkT > 0) {
    const grd = c.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.32,
      view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.62);
    grd.addColorStop(0, 'rgba(255,210,63,0)');
    grd.addColorStop(1, 'rgba(255,210,63,.28)');
    c.fillStyle = grd; c.fillRect(0, 0, view.w, view.h);
  }
  if (g.player.hurt > 0) {
    c.fillStyle = `rgba(221,71,54,${g.player.hurt * 0.5})`;
    c.fillRect(0, 0, view.w, view.h);
  }
}
