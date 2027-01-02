"use strict";
// No saved accounts. All fixtures use the published weapon and doll catalog.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const rules = require("./rules.json"),
  tables = require("./stats.json"),
  R = require("./rules.js")();
const make = new Function(
  fs.readFileSync(path.join(__dirname, "weapons.js"), "utf8") + "\nreturn createWeaponModel",
)();
const m = make(rules.catalog, R, (b, a) => a.count > 0);
const gun = (t, rank = 1) => ({
  ...rules.templates.weapons[t],
  rank_display: rank,
  trait: tables.templates[t].trait,
  stats: { confectance: 30 },
});
const hit = (el = 3, patch = {}) => ({ skillIndex: 1, el, mode: "active", count: 1, flags: [], ...patch });
const member = (id, actions = [hit()], extra = {}) => ({
  id,
  flags: [],
  move: 0,
  nearby: 0,
  actions,
  stacks: 0,
  previous: 0,
  autoBuild: true,
  ...extra,
});
const enemy = { flags: [], camp: 1018, rounds: 7, debuffCount: 4 };
const plan = (t, b, rank = 1, rounds = 7) => m.get(gun(t, rank), b, { ...enemy, rounds });
const rowStat = (row, stat) => row.effects.reduce((total, e) => total + (e.stat === stat ? e.value : 0), 0);
const cond = (w, b, foe = {}) => {
  const f = {};
  m.conditions(w, b, hit(), { ...enemy, ...foe }, f);
  return f;
};
function trait(tr, f, patches = {}, a = hit()) {
  const rows = [];
  m.trait({ trait: tr, name: "test" }, a, f, { ...enemy, ...patches }, (stat, n) => rows.push([stat, n]));
  return rows;
}
const all = Object.values(rules.templates.weapons);
assert.equal(all.length, 99);
assert.equal(Object.keys(m.mark).length, 33);
for (const w of all) {
  const t = w.template_id,
    id = rules.catalog.weps[t].d || 1052;
  for (let rank = 1; rank <= 6; rank++) {
    const x = plan(t, member(id), rank);
    for (const e of [...x.effects, ...x.im.effects, ...x.rows.flatMap((row) => row.effects)]) {
      assert(Number.isFinite(e.value), w.name);
      if (e.when)
        for (const flag of e.when.split(/[|+]/)) assert.ok(Object.hasOwn(R.flags, flag), w.name + " " + flag);
    }
    if (x.stack) assert(x.stack.mean >= 0 && x.stack.mean <= x.stack.peak && x.stack.peak <= x.stack.cap);
  }
  if (m.mark[t]) {
    const [camp, condition, requiresCamp] = m.mark[t];
    assert.ok(rules.catalog.weps[t].d);
    const correct = member(id),
      im = (b, c) => m.imprint(gun(t), b, c).effects;
    assert.equal(im(correct, camp).length, 2);
    assert.equal(im(member(-1), camp).length, 0);
    assert.equal(im(correct, 1018).length, requiresCamp ? 0 : 1);
    if (!requiresCamp) assert.equal(im(correct, 1018)[0].when, condition);
  }
}
assert.equal(plan(10523, member(1052, [hit()], { flags: ["acid"] })).im.effects.length, 0);
assert.equal(plan(10623, member(1062)).im.effects[0].when, "burn");
assert.equal(plan(10403, member(1040)).im.effects.length, 0);
// 0,1,2,3,4,5,5. Fixed and summon rows cannot charge the next hit.
const acid = member(1052, [hit(), hit(3, { fixed: true }), hit(3, { summon: true })]);
assert.deepEqual(plan(10523, acid).stack, {
  mean: 20 / 7,
  cap: 5,
  peak: 5,
  events: 6,
  capped: 2,
  samples: 7,
});
assert.equal(rowStat(plan(10523, acid, 1, 1).rows[0], "dmg"), 0);
assert.equal(rowStat(plan(10523, acid, 6).rows[0], "dmg"), 80 / 7);
assert.equal(plan(10483, member(1048, [hit(1)]), 6).stack.mean, 20 / 7);
assert.equal(plan(10483, acid).stack.samples, 0);
const tol = member(1025, [hit(4), hit(4, { skillIndex: 2, extraAction: true })]);
assert.equal(plan(11038, tol, 6, 1).stack.peak, 0);
assert.equal(plan(11038, tol, 6, 3).stack.mean, 1.5);
assert.equal(plan(11038, tol, 1).stack.peak, 3);
assert.equal(plan(11038, tol, 6).stack.peak, 8);
assert.equal(plan(11038, member(1052), 6).stack.peak, 0);
const support = hit(5, { mode: "support", count: 2 });
const svarog = plan(10403, member(1056, [hit(5), support, hit(5), hit(5)], { partySupports: 2 }), 6, 3);
assert.deepEqual(
  svarog.rows.map((x) => rowStat(x, "cr")),
  [0, 0, 20, 0],
);
assert.deepEqual(trait(5101329, {}, { debuffCount: 6 }), [["ignore", 20]]);
assert.deepEqual(trait(5101329, {}, { debuffCount: 1 }), [["ignore", 5]]);
assert.deepEqual(trait(5103439, {}), [["ignore", 10]]);
assert.deepEqual(trait(5103439, { freeze: true }), [["ignore", 20]]);
assert.deepEqual(trait(5107939, { e4: true }, {}, hit(4, { summon: true })), [["cd", 10]]);
assert.deepEqual(trait(5107939, { e4: true }, {}, hit(4, { fixed: true })), []);
assert.deepEqual(trait(5107839, { aoe: true, e3: true }), [["dmg", 10]]);
assert.equal(m.weakPen(5105239, 3, 1), 10);
assert.equal(m.weakPen(5105239, 3, 0), 0);
assert.equal(m.weakPen(5106239, 1, 2), 20);
assert.equal(m.weakPen(5107439, 1, 2), 20);
const opener = member(1066, [hit(6), hit(6), hit(6, { mode: "out", openerOnly: true })], {
  flags: ["noHit"],
});
assert.deepEqual(
  plan(10743, opener).rows.map((x) => rowStat(x, "atk")),
  [10, 0, 0],
);
const lewis = (count) => member(1062, [hit(1, { count }), hit(1), hit(1)]);
assert.deepEqual(
  plan(10623, lewis(3), 1, 3).rows.map((x) => rowStat(x, "dmg")),
  [0, 10, 0],
);
assert.deepEqual(
  plan(10623, lewis(1)).rows.map((x) => rowStat(x, "dmg")),
  [0, 0, 0],
);
const q = member(1048, [hit(1), hit(1, { skillIndex: 2 }), hit(1, { skillIndex: 3, mode: "ult" })]);
assert.deepEqual(
  plan(11016, q, 2).rows.map((x) => rowStat(x, "dmg")),
  [30, 0, 0],
);
q.actions[2].cost = 3;
assert.equal(rowStat(plan(11016, q, 2).rows[2], "dmg"), 30);
assert.equal(cond(gun(10007), q, { cover: false }).exposed, false);
assert.equal(cond(gun(10007), q, { stabilityFull: true }).exposed, true);
assert.equal(cond(gun(10007), q, { broken: true }).exposed, true);
assert.equal(cond(gun(11047, 5), { ...q, stability: 8 }).steady, false);
assert.equal(cond(gun(11047, 6), { ...q, stability: 8 }).steady, true);
assert.equal(cond(gun(10001, 2), { ...q, hpPercent: 90 }).hpThreshold, false);
assert.equal(cond(gun(10001, 2), { ...q, hpPercent: 91 }).hpThreshold, true);
assert.equal(cond(gun(11007, 6), q).distanceProc, false);
assert.equal(cond(gun(11007, 6), { ...q, move: 4 }).distanceProc, true);
console.log("PASS 99 weapon types x 6 ranks, 33 imprints, 7-turn triggers and conditions");

// Exercise the actual scoring path with generated catalog records. No player
// save or copied inventory is required for CI.
const worker = new Function(
  "module",
  [
    "engine",
    "molding",
    "rules",
    "recommend",
    "weapons",
    "effects",
    "battle",
    "solver",
    "inventory",
    "account",
  ]
    .map((n) => fs.readFileSync(path.join(__dirname, n + ".js"), "utf8"))
    .join("\n") + "\nreturn {setup,importSnapshot,emptyInventory,countRows,bossSettings}",
)(undefined);
const spec = { ...rules, reference: require("./reference.json"), tables };
const inventory = worker.emptyInventory(spec);
inventory.dolls = Object.values(rules.templates.dolls).map((d) => ({
  ...d,
  fortification: 6,
  remolding_level: 60,
}));
inventory.weapons = all.flatMap((w) =>
  Array.from({ length: 6 }, (_, i) => ({
    ...w,
    level: w.max_level,
    rank_display: i + 1,
    locked: false,
    instance_id: 10 * w.template_id + i + 1,
  })),
);
inventory.counts = worker.countRows(inventory);
const ctx = worker.setup(worker.importSnapshot(inventory, spec));
const { B, A } = ctx,
  book = B.initKeys();
function scene(ids, opt = {}, broken = false) {
  const states = A.patternScenarios({
    team: ids.map((id) => ({ ...B.member(id), autoBuild: true })),
    enemy: { ...B.foe(), def: 4000, ...opt },
  });
  const state = broken ? states.main : states.other;
  const supports = state.team.reduce(
    (s, b) => s + b.actions.filter((a) => a.mode === "support").reduce((n, a) => n + a.count, 0),
    0,
  );
  for (const b of state.team) b.partySupports = supports;
  return state;
}
function equip(state, templateIds, rank = 6) {
  state.team.forEach((b, i) => (b.weapon = templateIds[i] ? 10 * templateIds[i] + rank : 0));
  return B.compile(state, book).run(new Map());
}
const validTraits = new Set();
let evaluations = 0;
for (const doll of inventory.dolls) {
  const id = doll.doll_id;
  assert(m.resources[id]?.[0] > 0);
  for (const active of [true, false]) {
    const state = scene([id], {}, active);
    for (const w of all) {
      if (w.weapon_category_id !== rules.catalog.data[id].type) continue;
      for (let rank = 1; rank <= 6; rank++) {
        const result = equip(state, [w.template_id], rank);
        const e = result.results[0];
        assert(Number.isFinite(result.total) && result.total > 0, w.name + " / " + doll.name);
        assert.equal(
          e.subtotal,
          e.rows.reduce((s, row) => s + row.amount, 0),
        );
        for (const x of e.rows) {
          assert.equal(x.amount, (x.expected + x.bonus) * x.action.count);
          assert.notEqual(x.action.mode, "counter");
          assert(!x.action.name.includes("반격"));
        }
        assert(!e.long.notes.some((n) => /피격|회복|정화|추가 안정|붕괴 전환|보호막량|대체 공격/.test(n)));
        if (e.plan.stack) assert(e.plan.stack.peak <= e.plan.stack.cap);
        if (B.weapons.get(state.team[0].weapon).trait)
          validTraits.add(B.weapons.get(state.team[0].weapon).trait);
        evaluations++;
      }
    }
  }
}
assert.equal(validTraits.size, 36);
const run = (ids, guns, opt = {}, active = false, rank = 6) =>
  equip(scene(ids, opt, active), guns, rank).results;
const one = (d, w, opt = {}, active = false, rank = 6) => run([d], [w], opt, active, rank)[0];
const lines = (u, txt) => u.rows.flatMap((x) => x.lines).filter((e) => e.name.includes(txt));
assert.equal(one(1048, 10483).long.draws, 0);
const legacy = { incoming: 25, cleanse: 100, breakValue: 100 };
assert.equal(one(1048, 10483, legacy).long.draws, 0);
assert.equal(one(1064, 10643, legacy).long.draws, 0);
assert.equal(one(1025, 11038).long.draws, 7);
assert.equal(one(1025, 11044).long.draws, 6);
for (const pair of [
  [1048, 10007],
  [1048, 10483],
  [1062, 10006],
  [1064, 10643],
  [1066, 10663],
  [1047, 10003],
  [1048, 11045],
]) {
  assert.deepEqual(one(...pair, legacy), one(...pair));
}
for (const broken of [true, false]) {
  const state = scene([1047, 1025, 1064, 1055], legacy, broken);
  assert(state.team.every((b) => !b.actions.some((a) => a.mode === "counter" || a.alsoUlt)));
  assert(state.team[0].actions.some((a) => a.mode === "support" && a.scale === "hp"));
  assert(state.team[2].actions.some((a) => a.summon));
  assert(state.team[3].flags.includes("summoned"));
  const g = [10473, 10743, 10643, 10003];
  const equipped = equip(state, g);
  assert.equal(equipped.total, equip(scene([1047, 1025, 1064, 1055], {}, broken), g).total);
}
// Keep the panel identical while disabling a pure utility weapon. Neither
// mitigation nor index income may change the attack total.
for (const [doll, tpl] of [[1048, 11045], [1064, 11015]]) {
  const state = scene([doll], legacy);
  const weapon = B.weapons.get(10 * tpl + 6);
  const stats = weapon.stats;
  const on = equip(state, [tpl]);
  const original = weapon.trait;
  try {
    weapon.trait = 0;
    assert.equal(equip(state, [tpl]).total, on.total);
    weapon.stats = { ...stats, MaxHp: 9000, ShieldArmor: 9000 };
    assert.equal(equip(state, [tpl]).total, on.total);
  } finally {
    weapon.stats = stats;
    weapon.trait = original;
  }
}
assert.equal(one(1048, 11045).long.rows.flat().length, 0);
assert(one(1048, 10007, { stabilityFull: true }).subtotal > one(1048, 10007).subtotal);
assert(lines(one(1029, 11047), "안정 지수 조건").length > 0);
assert(lines(one(1062, 10006), "묠니르").length > 0);
assert(one(1062, 11020).long.proc.every((v) => v === 0)); // No subsequent allied hit in the same round.
assert(run([1062, 1048], [11020, 10483])[0].long.proc.some((v) => v > 0));
assert(
  one(1001, 10005, { hpPercent: 100 }).rows[0].agg.dmg ===
    one(1001, 10005, { hpPercent: 99 }).rows[0].agg.dmg,
);
assert(lines(one(1048, 11021), "추첨").length > 0);
assert.equal(lines(one(1048, 11046), "치료 후 첫").length, 0);
assert(lines(run([1048, 1047], [11046, 10473])[0], "치료 후 첫").length > 0);
assert.equal(one(1064, 11015).long.rows.flat().length, 0); // Healing and index gain only.
assert(
  one(1025, 11055, { hpPercent: 25 }, false, 1).subtotal >
    one(1025, 11055, { hpPercent: 99 }, false, 1).subtotal,
);
const heal = run([1047, 1025, 1064, 1074], [10473, 0, 0, 0]);
const soloHeal = run([1047, 1025, 1064, 1074], [10473, 0, 0, 0], { groupHeal: false });
assert.deepEqual(heal.map((x) => x.long.attack.filter(Boolean).length).sort(), [4, 4, 4, 6]);
assert.deepEqual(soloHeal.map((x) => x.long.attack.filter(Boolean).length).sort(), [0, 0, 0, 4]);
assert(heal.reduce((s, x) => s + x.subtotal, 0) > soloHeal.reduce((s, x) => s + x.subtotal, 0));
const buffs = run([1078, 1049, 1071, 1060], [0, 0, 10362, 0], {}, true);
assert(Math.abs(buffs.reduce((n, x) => n + x.long.draws, 0) - 7) < 1e-8);
assert.equal(buffs[2].long.draws, 0);
const cap = run([1056, 1048], [10403, 10007], { debuffCount: 4 });
assert.equal(lines(cap[0], "추가 디버프").length, 0);
assert(lines(run([1056, 1048], [10403, 10007], { debuffCount: 0 })[0], "추가 디버프").length > 0);
const trial = scene([1048, 1062, 1044, 1069]);
const compare = B.compareEquipment(trial, book, B.compile(trial, book).units(new Map()));
for (const group of [
  [10483, 10623, 10443, 10693],
  [10007, 10623, 10443, 10693],
  [10007, 10006, 10443, 10693],
  [10483, 10623, 10443, 10693],
]) {
  const cold = equip(trial, group);
  assert(Math.abs(cold.total - compare()) < 1e-8);
}
assert.deepEqual(worker.bossSettings(legacy), worker.bossSettings());
for (const key of Object.keys(legacy)) assert(!Object.hasOwn(worker.bossSettings(legacy), key));
for (const opt of [{ groupHeal: 1 }, { hpPercent: 0 }, { focusBuff: 1 }])
  assert.throws(() => worker.bossSettings(opt));
console.log(
  "PASS",
  evaluations,
  "equipped evaluations, 36 traits, damage-only scoring, legacy settings, random effects and party cache",
);
