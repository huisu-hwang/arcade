/* 반 배정 — 판과 판 사이에 들르는 곳.
 * 여기서 연필을 써서 친구를 뽑고, 주무기를 모으고, 오늘 손에 쥘 하나를 고른다.
 * 학용품은 여기서 다루지 않는다. 그건 판 안에서만 줍는다. */

import { data, save } from './save.js';
import {
  FRIENDS, FRIEND_BY_ID, RANKS, DRAW_COST, MAX_FRIEND_LV,
  rollFriend, shardsNeeded, buffLabel,
} from './friends.js';
import {
  WEAPONS, WEAPON_BY_ID, WEAPON_RANKS, WEAPON_COST, MAX_CASE_LV, rollWeapon,
} from './skills.js';

const $ = (id) => document.getElementById(id);
const el = {};
let onStart = null;
let tab = 'friend';

export function initLobby(startFn) {
  onStart = startFn;
  for (const id of [
    'lobby', 'lbPencil', 'teamSlots', 'kitSlots', 'teamBuffs', 'btnStart', 'btnStartSub',
    'rosterList', 'rosterCount', 'kitCount', 'btnDraw', 'drawLabel', 'drawCost',
    'tabFriend', 'tabKit', 'draw', 'drawCard', 'drawAgain', 'drawAgainCost', 'drawClose',
    'btnSave',
  ]) el[id] = $(id);

  el.btnStart.addEventListener('click', () => { hideLobby(); onStart(); });
  el.btnDraw.addEventListener('click', doDraw);
  el.drawAgain.addEventListener('click', doDraw);
  el.drawClose.addEventListener('click', () => { el.draw.hidden = true; });
  el.tabFriend.addEventListener('click', () => setTab('friend'));
  el.tabKit.addEventListener('click', () => setTab('weapon'));
  el.btnSave.addEventListener('click', saveNow);
}

/* ── 저장 ──
 * 뭘 할 때마다 어차피 저장되지만, 눌러서 확인하고 싶을 때가 있다.
 * 시크릿 모드처럼 저장이 막힌 곳이면 그 사실을 알려 준다. */
let saveTimer = 0;
function saveNow() {
  const ok = save();
  clearTimeout(saveTimer);
  el.btnSave.classList.toggle('savebtn--done', ok);
  el.btnSave.classList.toggle('savebtn--fail', !ok);
  el.btnSave.textContent = ok ? '저장했어' : '저장 못 했어';
  saveTimer = setTimeout(() => {
    el.btnSave.classList.remove('savebtn--done', 'savebtn--fail');
    el.btnSave.textContent = '💾 저장';
  }, 1600);
}

export function showLobby() { el.lobby.hidden = false; render(); }
export function hideLobby() { el.lobby.hidden = true; el.draw.hidden = true; }

function setTab(t) {
  tab = t;
  el.draw.hidden = true;
  render();
}

const cost = () => (tab === 'weapon' ? WEAPON_COST : DRAW_COST);

/* ── 편성 ── */

function toggleFriend(id) {
  if (!data.friends[id]) return;
  const i = data.team.indexOf(id);
  if (i >= 0) data.team[i] = null;
  else {
    const slot = data.team.indexOf(null);
    if (slot < 0) return;              // 세 자리가 꽉 찼으면 먼저 한 명 빼야 한다
    data.team[slot] = id;
  }
  save(); render();
}

function carryWeapon(id) {
  if (!data.weapons[id]) return;
  data.startWeapon = id;
  save(); render();
}

/* ── 뽑기 ── */

function doDraw() {
  if (data.pencils < cost()) return;
  data.pencils -= cost();
  const card = tab === 'weapon' ? drawWeapon() : drawFriend();

  save();
  el.draw.hidden = false;
  el.drawCard.innerHTML = card;
  // 뽑기 기계를 한 번 덜컹이게. 클래스를 뺐다 끼워야 애니메이션이 다시 돈다.
  const machine = el.draw.querySelector('.drawmachine');
  if (machine) {
    machine.classList.remove('drawmachine--spin');
    void machine.offsetWidth;
    machine.classList.add('drawmachine--spin');
  }
  el.drawAgain.disabled = data.pencils < cost();
  el.drawAgainCost.textContent = `✏️ ${cost()}`;
  render();
}

function drawFriend() {
  const id = rollFriend();
  const def = FRIEND_BY_ID[id];
  let msg, note = '';

  if (!data.friends[id]) {
    data.friends[id] = { lv: 1, shards: 0 };
    const slot = data.team.indexOf(null);
    if (slot >= 0) data.team[slot] = id;      // 자리가 비어 있으면 알아서 앉힌다
    msg = `<b>우리 반에 왔다.</b><br>${def.act}`;
  } else {
    const f = data.friends[id];
    if (f.lv >= MAX_FRIEND_LV) {
      data.pencils += 12;
      msg = `이미 Lv.${MAX_FRIEND_LV}야. 연필 <b>12자루</b>를 돌려받았다.`;
    } else {
      f.shards++;
      const need = shardsNeeded(f.lv);
      if (f.shards >= need) {
        f.shards -= need; f.lv++;
        note = ' · 레벨 업';
        msg = `더 친해졌다. <b>Lv.${f.lv}</b><br>${buffLabel(def, f.lv)}`;
      } else {
        msg = `우정 조각 <b>${f.shards} / ${need}</b><br>조금 더 모으면 Lv.${f.lv + 1}.`;
      }
    }
  }
  return cardHtml(def.col, def.ico, RANKS[def.rank] + note, def.name, msg);
}

function drawWeapon() {
  const id = rollWeapon();
  const def = WEAPON_BY_ID[id];
  let msg, note = '';

  if (!data.weapons[id]) {
    data.weapons[id] = { lv: 1 };
    msg = `<b>새 주무기다.</b><br>${def.short}`;
  } else {
    const w = data.weapons[id];
    if (w.lv >= MAX_CASE_LV) {
      data.pencils += 10;
      msg = `이미 시작 Lv.${MAX_CASE_LV}야. 연필 <b>10자루</b>를 돌려받았다.`;
    } else {
      w.lv++;
      note = ' · 손에 익었다';
      msg = `들고 가면 <b>Lv.${w.lv}</b>부터 시작한다.<br>${def.lv[w.lv - 1].t}`;
    }
  }
  return cardHtml(def.col, def.ico, WEAPON_RANKS[def.rank] + note, def.name, msg);
}

const cardHtml = (col, ico, rank, name, msg) => `
  <div class="drawcard__d" style="background:${col}22">${ico}</div>
  <p class="drawcard__rank">${rank}</p>
  <h3 class="drawcard__n">${name}</h3>
  <p class="drawcard__m">${msg}</p>`;

/* ── 그리기 ── */

function render() {
  el.lbPencil.textContent = data.pencils;
  el.btnDraw.disabled = data.pencils < cost();
  el.btnStartSub.textContent = data.best ? `최고 기록 ${data.best}교시` : '아직 한 판도 안 했어';

  el.tabFriend.classList.toggle('tab--on', tab === 'friend');
  el.tabKit.classList.toggle('tab--on', tab === 'weapon');
  el.tabFriend.setAttribute('aria-selected', String(tab === 'friend'));
  el.tabKit.setAttribute('aria-selected', String(tab === 'weapon'));
  el.drawLabel.textContent = tab === 'weapon' ? '주무기 뽑기' : '친구 뽑기';
  el.drawCost.textContent = `✏️ ${cost()}`;

  renderTeam();
  renderCarry();
  renderBuffs();
  el.rosterCount.textContent = `${Object.keys(data.friends).length} / ${FRIENDS.length}`;
  el.kitCount.textContent = `${Object.keys(data.weapons).length} / ${WEAPONS.length}`;
  if (tab === 'weapon') renderWeaponList(); else renderFriendList();
}

function renderTeam() {
  el.teamSlots.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const id = data.team[i];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'slot' + (id ? ' slot--on' : '');
    if (id) {
      const def = FRIEND_BY_ID[id];
      const lv = data.friends[id].lv;
      b.innerHTML = `
        <span class="slot__d" style="background:${def.col}33">${def.ico}</span>
        <span class="slot__t">
          <b class="slot__n">${def.name} <span class="fr__lv">Lv.${lv}</span></b>
          <span class="slot__b">${buffLabel(def, lv)}</span>
        </span>
        <span class="slot__x">빼기</span>`;
      b.addEventListener('click', () => toggleFriend(id));
    } else {
      b.innerHTML = `<span class="slot__d">＋</span><span class="slot__t"><b class="slot__n">빈자리</b>
        <span class="slot__x">오른쪽 친구 탭에서 고르면 앉는다</span></span>`;
      b.addEventListener('click', () => setTab('friend'));
    }
    el.teamSlots.appendChild(b);
  }
}

function renderCarry() {
  const id = data.startWeapon;
  const def = WEAPON_BY_ID[id];
  const lv = data.weapons[id]?.lv || 1;
  el.kitSlots.innerHTML = '';
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'slot slot--on';
  b.innerHTML = `
    <span class="slot__d" style="background:${def.col}33">${def.ico}</span>
    <span class="slot__t">
      <b class="slot__n">${def.name} <span class="fr__lv">${def.tag} · Lv.${lv}부터</span></b>
      <span class="slot__b">${def.lv[lv - 1].t}</span>
    </span>
    <span class="slot__x">바꾸기</span>`;
  b.addEventListener('click', () => setTab('weapon'));
  el.kitSlots.appendChild(b);
}

function renderBuffs() {
  const lines = data.team.filter(Boolean).map((id) => {
    const def = FRIEND_BY_ID[id];
    return `${def.name} — ${buffLabel(def, data.friends[id].lv)}`;
  });
  el.teamBuffs.textContent = lines.length ? lines.join(' · ') : '아직 받는 게 없어. 친구를 앉혀 보자.';
}

function renderFriendList() {
  el.rosterList.innerHTML = '';
  for (const def of FRIENDS) {
    const has = !!data.friends[def.id];
    const on = data.team.includes(def.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fr' + (has ? (on ? ' fr--in' : '') : ' fr--locked');
    if (has) {
      const f = data.friends[def.id];
      const need = shardsNeeded(f.lv);
      b.innerHTML = `
        <span class="fr__rank fr__rank--r${def.rank}">${RANKS[def.rank]}</span>
        <span class="fr__top">
          <span class="fr__d" style="background:${def.col}33">${def.ico}</span>
          <span><b class="fr__n">${def.name}</b><br><span class="fr__lv">Lv.${f.lv}${on ? ' · 우리 반' : ''}</span></span>
        </span>
        <span class="fr__act">${def.act}</span>
        <div class="fr__buff">${buffLabel(def, f.lv)}</div>
        ${f.lv < MAX_FRIEND_LV ? `<div class="fr__shard">우정 조각 ${f.shards} / ${need}</div>` : '<div class="fr__shard">최고 레벨</div>'}`;
      b.addEventListener('click', () => toggleFriend(def.id));
    } else {
      b.innerHTML = lockedHtml(RANKS[def.rank], def.rank, '아직 모르는 애', '뽑기로 만날 수 있다.');
    }
    el.rosterList.appendChild(b);
  }
}

function renderWeaponList() {
  el.rosterList.innerHTML = '';
  for (const def of WEAPONS) {
    const w = data.weapons[def.id];
    const on = data.startWeapon === def.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fr' + (w ? (on ? ' fr--in' : '') : ' fr--locked');
    if (w) {
      b.innerHTML = `
        <span class="fr__rank fr__rank--r${def.rank}">${WEAPON_RANKS[def.rank]}</span>
        <span class="fr__top">
          <span class="fr__d" style="background:${def.col}33">${def.ico}</span>
          <span><b class="fr__n">${def.name}</b><br><span class="fr__lv">${def.tag}${on ? ' · 들고 감' : ''}</span></span>
        </span>
        <span class="fr__act">${def.short}</span>
        <div class="fr__buff">전용 강화 ${def.ups.map((u) => u.name).join(' · ')}</div>
        <div class="fr__shard">시작 Lv.${w.lv}${w.lv < MAX_CASE_LV ? ' · 또 뽑으면 오른다' : ' (최고)'}</div>`;
      b.addEventListener('click', () => carryWeapon(def.id));
    } else {
      b.innerHTML = lockedHtml(WEAPON_RANKS[def.rank], def.rank, '아직 없는 것', '뽑기로 손에 넣을 수 있다.');
    }
    el.rosterList.appendChild(b);
  }
}

const lockedHtml = (rank, r, name, note) => `
  <span class="fr__rank fr__rank--r${r}">${rank}</span>
  <span class="fr__top">
    <span class="fr__d">？</span>
    <span><b class="fr__n">${name}</b></span>
  </span>
  <span class="fr__act">${note}</span>`;

export { render as renderLobby };
