/* 판을 넘어 남는 것들 — 연필, 뽑은 친구, 반 편성, 주무기, 최고 기록. */

import { FRIEND_BY_ID, MAX_FRIEND_LV } from './friends.js';
import { WEAPON_BY_ID, MAX_CASE_LV } from './skills.js';

const KEY = 'school-survivor.v1';

const clampLv = (v, max) => Math.max(1, Math.min(max, Math.floor(Number(v)) || 1));

const fresh = () => ({
  pencils: 0,
  friends: { deskmate: { lv: 1, shards: 0 } }, // 짝꿍은 처음부터 옆자리에 앉아 있다
  team: ['deskmate', null, null],
  weapons: { sharp: { lv: 1 } },               // 샤프 하나는 원래 필통에 있다
  startWeapon: 'sharp',
  best: 0,
  runs: 0,
});

export let data = fresh();

/** 학용품을 로비에서 뽑던 시절의 저장을 주무기 체계로 옮긴다. */
function migrate(d) {
  if (!d.kits || d.weapons) return d;
  const WEAPON_IDS = ['sharp', 'pen', 'ruler'];
  d.weapons = {};
  for (const id of WEAPON_IDS) {
    if (d.kits[id]) d.weapons[id] = { lv: d.kits[id].lv || 1 };
  }
  if (!d.weapons.sharp) d.weapons.sharp = { lv: 1 };
  d.startWeapon = d.weapons[d.startKit] ? d.startKit : 'sharp';

  // 학용품은 이제 판 안에서만 나온다. 뽑느라 쓴 연필은 돌려준다.
  const spent = Object.keys(d.kits).filter((id) => !WEAPON_IDS.includes(id)).length;
  d.pencils = (d.pencils || 0) + spent * 25;

  delete d.kits;
  delete d.startKit;
  return d;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = migrate(JSON.parse(raw));
      data = Object.assign(fresh(), d);

      if (!data.friends || typeof data.friends !== 'object') data.friends = fresh().friends;
      if (!Array.isArray(data.team)) data.team = fresh().team;
      // 코드에서 없어진 친구·주무기는 저장에서도 걷어 낸다.
      // 저장 명단만 보고 판단하면 이름이 바뀐 친구가 계속 남아 로비가 매번 터진다.
      for (const id of Object.keys(data.friends)) {
        if (!FRIEND_BY_ID[id]) { delete data.friends[id]; continue; }
        const f = data.friends[id];
        f.lv = clampLv(f.lv, MAX_FRIEND_LV);
        f.shards = Math.max(0, Math.floor(Number(f.shards)) || 0);
      }
      data.team.length = 3;
      for (let i = 0; i < 3; i++) {
        const id = data.team[i];
        if (id === undefined || (id && !data.friends[id])) data.team[i] = null;
      }

      if (!data.weapons || typeof data.weapons !== 'object') data.weapons = fresh().weapons;
      for (const id of Object.keys(data.weapons)) {
        if (!WEAPON_BY_ID[id]) { delete data.weapons[id]; continue; }
        // 로비에서 올릴 수 있는 시작 레벨은 3까지. 옛 저장에서 넘어온 값도 거기에 맞춘다.
        data.weapons[id] = { lv: clampLv(data.weapons[id]?.lv, MAX_CASE_LV) };
      }
      if (!data.weapons.sharp) data.weapons.sharp = { lv: 1 };
      if (!data.weapons[data.startWeapon]) data.startWeapon = 'sharp';
      data.pencils = Math.max(0, Math.floor(Number(data.pencils)) || 0);
      save();
    }
  } catch { data = fresh(); }
  return data;
}

/** 남겼으면 true. 시크릿 모드처럼 저장이 막힌 곳에서는 false — 버튼이 그걸 알려 준다. */
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function reset() { data = fresh(); save(); }
