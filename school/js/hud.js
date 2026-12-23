/* 화면 위에 얹히는 글자들. 캔버스가 아니라 그냥 DOM이다 — 읽기 좋고 손대기 쉽다. */

import { KIT_BY_ID, ALL_BY_ID, AWAKE_BY_ID, cardText, cardTag } from './skills.js';
import { WAVE_LEN, isBossWave } from './world.js';

const $ = (id) => document.getElementById(id);

const el = {};
export function initHud() {
  for (const id of [
    'hud', 'hudWave', 'hudBell', 'hudBellTxt', 'hudPencil', 'hudHp', 'hudHpTxt',
    'hudKit', 'hudCrew', 'hudPlace', 'hudXp', 'hudLv', 'banner', 'bannerT', 'bannerS', 'bannerH',
    'cards', 'cardRow', 'cardTitle', 'cardSub', 'cardEyebrow',
    'result', 'resWave', 'resKill', 'resPencil', 'resBest', 'resTitle',
  ]) el[id] = $(id);
}

let kitSig = '';
let crewSig = '';

export function updateHud(g) {
  el.hudWave.textContent = g.wave;

  // 보스 교시에는 남은 시간 대신 백과사전의 남은 체력이 뜬다 — 그게 끝나야 종이 치니까
  const bar = el.hudBell.parentElement;
  if (isBossWave(g.wave)) {
    let hp = 0, max = 0, name = '';
    for (const e of g.enemies) {
      if (e.dead || !e.def.boss) continue;
      hp += e.hp; max += e.maxHp; name = e.def.name;
    }
    bar.classList.add('bell--boss');
    el.hudBell.style.transform = `scaleX(${max ? Math.max(0, hp / max) : 0})`;
    el.hudBellTxt.textContent = max ? name : '종이 친다';
  } else {
    const left = Math.max(0, WAVE_LEN - g.waveT);
    bar.classList.remove('bell--boss');
    el.hudBell.style.transform = `scaleX(${left / WAVE_LEN})`;
    el.hudBellTxt.textContent = Math.ceil(left);
  }

  el.hudPencil.textContent = g.pencils;
  el.hudLv.textContent = g.level;
  el.hudXp.style.transform = `scaleX(${Math.min(1, g.xp / g.xpNeed)})`;
  el.hudPlace.textContent = g.place.name;

  const p = g.player;
  el.hudHp.style.transform = `scaleX(${Math.max(0, p.hp / p.maxHp)})`;
  el.hudHpTxt.textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`;

  // 목록이 실제로 바뀔 때만 다시 그린다
  const sig = Object.entries(g.skills).map(([k, v]) => k + v).join('|');
  if (sig !== kitSig) {
    kitSig = sig;
    el.hudKit.innerHTML = Object.entries(g.skills).map(([id, lv]) => {
      const d = ALL_BY_ID[id];
      if (!d) return '';
      const cls = AWAKE_BY_ID[id] ? ' kit__i--awake'
        : id === g.mainWeapon ? ' kit__i--main'
        : KIT_BY_ID[id] ? '' : ' kit__i--stat';
      const tail = AWAKE_BY_ID[id] ? '각성' : `Lv.${lv}`;
      return `<span class="kit__i${cls}" title="${d.name}"><em>${d.ico}</em><span class="kit__n">${d.name}</span><b>${tail}</b></span>`;
    }).join('');
  }

  const csig = g.crew.map((f) => f.id + f.lv).join('|');
  if (csig !== crewSig) {
    crewSig = csig;
    el.hudCrew.innerHTML = g.crew.map((f) =>
      `<span class="crew__i"><span class="crew__d" style="background:${f.def.col}"></span>${f.def.name} <b>Lv.${f.lv}</b></span>`
    ).join('');
  }
}

export function resetHudCache() { kitSig = ''; crewSig = ''; }

export function showHud(on) { el.hud.hidden = !on; }

/* ── 쉬는 시간 카드 ── */

export function showCards(g, cards, { remaining = 1, gift = false } = {}, onPick) {
  el.cards.hidden = false;
  el.cardEyebrow.textContent = `${g.wave}교시 · Lv.${g.level}`;

  if (gift) {
    el.cardTitle.textContent = '편의점 다녀왔어';
    el.cardSub.textContent = '봉지에서 하나 꺼내 준다.';
  } else {
    el.cardTitle.textContent = '레벨 업!';
    el.cardSub.textContent = '하나만 고를 수 있어.';
  }
  if (remaining > 1) el.cardSub.textContent += ` 앞으로 ${remaining}장.`;

  el.cardRow.innerHTML = '';
  for (const c of cards) {
    const b = document.createElement('button');
    b.type = 'button';
    const kind = { stat: ' card--stat', up: ' card--up', main: ' card--main', awake: ' card--awake' };
    b.className = 'card' + (kind[c.type] || '');
    const isNew = c.lv === 1;
    b.innerHTML = `
      <span class="card__tag">${cardTag(c)}</span>
      <span class="card__ico">${c.def.ico}</span>
      <span class="card__name">${c.def.name}</span>
      <span class="card__lv ${isNew ? 'card__lv--new' : 'card__lv--up'}">${
        c.type === 'awake' ? 'Lv.5 → 각성' : isNew ? '새로 얻음' : `Lv.${c.lv - 1} → ${c.lv}`}</span>
      <span class="card__desc">${cardText(c)}</span>`;
    b.addEventListener('click', () => onPick(c));
    el.cardRow.appendChild(b);
  }
}

/** 숨기기만 하면 버튼이 DOM에 그대로 남아 다시 눌릴 수 있다. 아예 비운다. */
export function hideCards() {
  el.cards.hidden = true;
  el.cardRow.innerHTML = '';
}

/* ── 결과 ── */

export function showResult(g, gained, best, isBest) {
  el.result.hidden = false;
  el.resTitle.textContent = isBest ? '그래도 최고 기록' : '깔려 버렸다';
  el.resWave.textContent = g.wave;
  el.resKill.textContent = g.kills;
  el.resPencil.textContent = gained;
  el.resBest.textContent = isBest
    ? (best ? `새 기록이야. 이전 최고는 ${best}교시.` : '첫 등교치고는 나쁘지 않아.')
    : `최고 기록은 ${best}교시.`;
}

export function hideResult() { el.result.hidden = true; }

/* ── 교시 안내 띠 ──
 * 쉬는 시간이 없어져서, 종이 쳤는지 모르고 지나가지 않게 잠깐 띄운다. */
let bannerTimer = 0;
export function showBanner(title, sub = '', boss = false, hint = '') {
  el.bannerT.textContent = title;
  el.bannerS.textContent = sub;
  el.bannerS.hidden = !sub;
  el.bannerH.textContent = hint;
  el.bannerH.hidden = !hint;
  el.banner.classList.toggle('banner--boss', boss);
  el.banner.hidden = false;
  el.banner.classList.remove('banner--on');
  void el.banner.offsetWidth;                 // 같은 띠가 연달아 떠도 애니메이션이 다시 돌게
  el.banner.classList.add('banner--on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.banner.hidden = true; }, boss ? 3400 : 1600);
}
