/* 능력 카드와 반 친구들의 버프를 한 덩어리로 합친다.
 * 매 프레임 다시 계산할 이유가 없어서, 뭔가 바뀔 때만 부른다. */

export function recompute(g) {
  const s = g.skills;
  const st = {
    power: 1 + 0.15 * (s.power || 0),
    haste: 1 + 0.12 * (s.haste || 0),
    size: 1 + 0.12 * (s.size || 0),
    move: 1 + 0.08 * (s.move || 0),
    magnet: 1 + 0.25 * (s.magnet || 0),
    maxHp: 100 + 20 * (s.vit || 0),
    pencil: 1,
    extraPick: false,
  };

  for (const f of g.crew) {
    const b = f.def.buff;
    if (b.key === 'extraPick') { st.extraPick = true; continue; }
    const amt = b.per * (1 + 0.15 * (f.lv - 1));   // 친구 레벨이 오르면 버프도 같이 큰다
    if (b.key === 'maxHp') st.maxHp += amt;
    else st[b.key] += amt;
  }

  st.maxHp = Math.round(st.maxHp);
  g.stats = st;

  const p = g.player;
  p.maxHp = st.maxHp;
  if (p.hp > p.maxHp) p.hp = p.maxHp;
}

/** 학용품 쿨타임에 속기 훈련과 에너지드링크를 반영한다. */
export function cooldown(g, base) {
  const drink = g.drinkT > 0 ? 1.5 : 1;
  return base / (g.stats.haste * drink);
}
