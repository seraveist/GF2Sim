"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8").replace(/^\uFEFF/, "");
const rules = {
  ...JSON.parse(read("rules.json")),
  reference: JSON.parse(read("reference.json")),
  tables: JSON.parse(read("stats.json")),
};
const api = new Function(
  "module",
  ["rules", "solver", "inventory", "account"].map((n) => read(n + ".js")).join("\n") +
    "\nreturn {defaultBook,emptyInventory,parseProfile,readBook,writeBook,changeOwned,backup,countRows,reconcile};",
)(undefined);
const initial = {
  version: "gf2sim.owned.1",
  inventory: api.emptyInventory(rules),
  common: api.writeBook(api.defaultBook(rules)),
};
const db = api.parseProfile(initial, rules),
  t = rules.templates;
let owned = api.changeOwned(db, rules, "dolls", null, {
  ...t.dolls[1052],
  fortification: 6,
  remolding_level: 60,
});
assert.equal(db.inventory.dolls.length, 0);
assert.throws(() => api.changeOwned(owned, rules, "dolls", null, owned.inventory.dolls[0]), /이미/);
const gun = Object.values(t.weapons).find((w) => w.name === "스킬라");
owned = api.changeOwned(
  owned,
  rules,
  "weapons",
  null,
  { ...gun, locked: false, rank_display: 6, level: 60 },
  2,
);
const [a, b] = owned.inventory.weapons;
assert.notEqual(a.instance_id, b.instance_id);
assert(a.stats.Pow > 0);
assert.equal(api.reconcile(owned, [{ id: 1052, weapon: a.instance_id }])[0].weapon, a.instance_id);
const removed = api.changeOwned(owned, rules, "weapons", a.instance_id, null);
assert.equal(api.reconcile(removed, [{ id: 1052, weapon: a.instance_id }])[0].weapon, 0);
const update = api.changeOwned(owned, rules, "weapons", a.instance_id, { ...a, level: 1 });
assert(a.stats.Pow > update.inventory.weapons[0].stats.Pow);
assert.throws(() => api.changeOwned(owned, rules, "weapons", a.instance_id, { ...a, rank_display: 7 }));
const part = Object.values(t.attachments).find((p) => p.set_type_raw === 3),
  option = { property_code: "Crit", raw_value: 35, unit: "%", value: 3.5, label: "치명타" };
assert.throws(
  () =>
    api.changeOwned(owned, rules, "attachments", null, {
      ...part,
      specific_set_effect_id: 1,
      set_effect: { id: 1 },
      locked: true,
      options: [option, option],
    }),
  /중복/,
);
const k = api.readBook([{ skill_id: 10050907, copies: 3 }], rules);
assert.equal(k.records.find((x) => x.doll_id === 1035).instances.length, 4);
assert.throws(() => api.readBook([{ doll_id: 1001, copies: 4 }], rules));
assert.throws(
  () =>
    api.readBook(
      [
        { doll_id: 1001, instances: [{ id: "same" }] },
        { doll_id: 1008, instances: [{ id: "same" }] },
      ],
      rules,
    ),
  /중복/,
);
assert.throws(() =>
  api.readBook([{ doll_id: 1001, effects: [{ stat: "cr", value: 20, when: "not_supported" }] }], rules),
);
const legacy = {
  version: "gf2.party.2",
  keys: { schema_version: "gf2.keys.1", records: [{ kind: "fixed" }, { doll_id: 1001, copies: 0 }] },
};
assert.equal(api.readBook(legacy, rules, k).records[0].instances.length, 1);
assert.equal(k.records[0].instances.length, 0);
const data = api.emptyInventory(rules);
data.dolls = Object.values(t.dolls).map((d, i) => ({
  ...d,
  fortification: i % 7,
  remolding_level: (i % 60) + 1,
}));
data.weapons = Object.values(t.weapons).map((w, i) => ({
  ...w,
  level: w.max_level,
  rank_display: w.max_rank,
  instance_id: 1 + i,
  locked: true,
}));
data.attachments = Object.values(t.attachments).map((p, i) => {
  const id = p.set_type_raw === 4 ? 0 : 1;
  return {
    ...p,
    instance_id: i + 1,
    locked: false,
    specific_set_effect_id: id,
    set_effect: { id },
    options: [option],
  };
});
data.growth_data = Object.values(t.growth_data).map((g, i) => {
  const lvl = g.rarity - 2;
  const codes = [
    ...(rules.reference.fixed[g.template_id] || [
      (10001 + 1000 * g.slot_type) * 100 + lvl,
      2100100 + g.point_cost - lvl,
    ]),
  ];
  if ((codes[1] % 100) + lvl < g.point_cost) codes.push(2401101);
  const pts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const options = codes.map((code) => {
    const skill_group_id = Math.floor(code / 100),
      level = code % 100;
    const { point_type } = data.growth_skill_definitions.find((s) => s.skill_group_id === skill_group_id);
    pts[point_type] += level;
    return { skill_group_id, point_type, level, packed_skill_id: code };
  });
  return {
    ...g,
    instance_id: String(9000000000000000000n + BigInt(i)),
    locked: false,
    options,
    point_contributions: pts,
  };
});
data.counts = api.countRows(data);
const all = api.parseProfile({ ...initial, inventory: data, common: api.writeBook(k) }, rules);
const exported = api.backup(all);
assert.deepEqual(api.backup(api.parseProfile(JSON.parse(JSON.stringify(exported)), rules)), exported);
if (fs.existsSync(path.join(__dirname, "../data/simulator.json"))) {
  const v8 = api.parseProfile(JSON.parse(read("../data/simulator.json")), rules);
  assert.equal(v8.inventory.dolls.length, 63);
  const book = api.readBook(JSON.parse(read("../data/keys.json")), rules);
  assert.equal(book.records.flatMap((x) => x.instances).length, 66);
  console.log("v8 simulator + common keys OK");
}
console.log("Inventory round trip OK", data.counts, all.book.records.length);
