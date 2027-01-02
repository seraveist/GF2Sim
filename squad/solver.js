"use strict";
function check(ok, message) {
  if (!ok) throw Error(message);
}
function verifyTeam(db, team) {
  check(Array.isArray(team) && team.length >= 1 && team.length <= 6, "인형을 1~6기 선택하세요.");
  const dolls = new Set(),
    weapons = new Set();
  for (const { id, weapon } of team) {
    check(
      db.inventory.dolls.some((d) => d.doll_id === id),
      "보유 목록에 없는 인형입니다.",
    );
    check(!dolls.has(id), "같은 인형을 두 번 편성할 수 없습니다.");
    dolls.add(id);
    if (weapon === 0) continue;
    const w = db.inventory.weapons.find((w) => w.instance_id === weapon);
    check(
      w && w.weapon_category_id === db.catalog.data[id].type,
      "보유 무기와 장착 가능한 종류를 확인하세요.",
    );
    check(!weapons.has(weapon), "같은 무기를 두 번 지정할 수 없습니다.");
    weapons.add(weapon);
  }
}
function bossSettings(input = {}) {
  check(input && typeof input === "object" && !Array.isArray(input), "보스 설정을 확인하세요.");
  // Earlier saves may include incoming, cleanse and breakValue. Ignore those
  // fields when loading or exporting a party so they cannot affect scores.
  const {
    def = 4000,
    broken = 50,
    debuffCount = 4,
    full = false,
    hpPercent = 99,
    groupHeal = true,
    focusBuff = false,
  } = input;
  check(
    [4000, 5000].includes(def) &&
      Number.isInteger(broken) &&
      broken >= 0 &&
      broken <= 100 &&
      Number.isInteger(debuffCount) &&
      debuffCount >= 0 &&
      debuffCount <= 4 &&
      typeof full === "boolean" &&
      typeof groupHeal === "boolean" &&
      typeof focusBuff === "boolean" &&
      [100, 99, 75, 49, 25].includes(hpPercent),
    "보스 조건이 올바르지 않습니다.",
  );
  return { def, broken, debuffCount, full, hpPercent, groupHeal, focusBuff };
}
function setup(db) {
  const sim = createSimulator(db),
    R = battleRules(),
    B = createBattle(db, sim, R),
    A = createAdvisor(db, sim, B, R);
  return { db, sim, R, B, A };
}
async function solveTask(kind, db, team, progress) {
  verifyTeam(db, team);
  const ctx = setup(db);
  if (kind === "gear") return recommendGear(ctx, team, progress);
  check(kind === "patterns", "계산 종류 오류");
  const ids = team.map((x) => x.id);
  const plans = await recommendPatterns(ctx, ids, progress);
  const used = new Set();
  return plans.map((p, i) => {
    check(p.id === ids[i] && p.level === ctx.sim.dolls.get(p.id).remolding_level, "리몰딩 레벨 오류");
    const result = ctx.sim.evaluate(p.id, p.level, p.ids, used);
    p.ids.forEach((x) => {
      if (x !== null) used.add(x);
    });
    return {
      ...p,
      ...result,
      shared: result.effects.filter((e) => ctx.R.gr[e.id]?.[2] === "party").map((e) => e.id),
    };
  });
}
