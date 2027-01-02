"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const read = (p) => fs.readFileSync(path.resolve(__dirname, p), "utf8").replace(/^\uFEFF/, "");
const files = [
  "engine",
  "molding",
  "rules",
  "recommend",
  "weapons",
  "effects",
  "battle",
  "patterns",
  "common",
  "gear",
  "solver",
  "inventory",
];
const { importSnapshot, verifyTeam, solveTask } = new Function(
  "module",
  files.map((k) => read(k + ".js")).join("\n") + "\nreturn {importSnapshot,verifyTeam,solveTask}",
)(undefined);
const raw = process.argv[2]
  ? JSON.parse(read(path.resolve(process.argv[2])))
  : JSON.parse(read("../data/simulator.json")).inventory;
const rules = JSON.parse(read("rules.json"));
rules.reference = JSON.parse(read("reference.json"));
rules.tables = JSON.parse(read("stats.json"));
const db = importSnapshot(raw, rules);
const W = db.inventory.weapons;
const ids = [1052, 1051, 1078, 1025, 1074, 1042],
  hg = [1009, 1026, 1036, 1043, 1063, 1064];
function make(ids, mask) {
  const seen = new Set();
  return ids.map((id, i) => {
    const w =
      mask & (1 << i)
        ? W.find((w) => w.weapon_category_id === db.catalog.data[id].type && !seen.has(w.instance_id))
        : null;
    if (w) seen.add(w.instance_id);
    return { id, weapon: w?.instance_id || 0 };
  });
}
function distinct(values, n) {
  const a = values.filter(Boolean);
  assert.equal(a.length, n);
  assert.equal(new Set(a).size, n);
}
async function test(team, p = team.length * 4, g = team.length * 6, d = db) {
  const gear = await solveTask("gear", d, team);
  const patterns = await solveTask("patterns", d, team);
  assert.deepEqual(
    team.map((x) => x.id),
    gear.map((g) => g.id),
  );
  assert.deepEqual(
    team.map((x) => x.id),
    patterns.map((g) => g.id),
  );
  for (const [i, x] of team.entries()) if (x.weapon) assert.equal(x.weapon, gear[i].w);
  distinct(
    gear.flatMap((x) => x.p),
    p,
  );
  distinct(
    patterns.flatMap((x) => x.ids),
    g,
  );
  distinct(
    gear.map((x) => x.w),
    Math.min(team.length, d.inventory.weapons.length),
  );
  console.log(
    "pass",
    team.map((t) => t.id).join(","),
    team.filter((x) => x.weapon).length,
    gear.map((x) => W.find((w) => w.instance_id === x.w)?.name || "-").join("/"),
    p,
    g,
  );
  return { gear, patterns };
}
(async () => {
  const common = make(ids, 0);
  const a = await test(common),
    b = await test(make(ids, 42)),
    c = await test(make(ids, 63));
  assert.deepEqual(a.patterns, b.patterns);
  assert.deepEqual(a.patterns, c.patterns);
  const zero = structuredClone(db);
  zero.inventory.growth_data = [];
  const z = await test(common, 24, 0, zero);
  assert.deepEqual(a.gear, z.gear);
  const little = structuredClone(db);
  little.inventory.weapons = W.filter((w) => w.weapon_category_id === 4).slice(0, 1);
  little.inventory.growth_data = little.inventory.growth_data.slice(0, 1);
  await test(common, 4, 1, little);
  await test(make(hg, 9), 21);
  // Public combinations with repeated categories and mixed squad sizes.
  for (const group of [
    [1017, 1008, 1009, 1001],
    [1015, 1029, 1013, 1039],
    [1027, 1022, 1024, 1044],
    [1033, 1034, 1023, 1036],
    [1025, 1013, 1041, 1021],
    [1013, 1015, 1021, 1022, 1024],
  ]) await test(make(group, 0));
  const doubled = structuredClone(raw);
  const twin = doubled.weapons.filter((w) => w.name === "구형 람누시아");
  assert.equal(twin.length, 2);
  twin[0].level = 1;
  twin[1].level = 60;
  twin[1].rank_display = 6;
  const changed = importSnapshot(doubled, rules);
  const twinData = changed.inventory.weapons.filter((w) => w.name === "구형 람누시아");
  assert(twinData[0].stats.Pow < twinData[1].stats.Pow);
  const two = await test(
    [
      { id: 1008, weapon: twin[0].instance_id },
      { id: 1075, weapon: twin[1].instance_id },
    ],
    8,
    12,
    changed,
  );
  assert.equal(two.gear[0].w, twin[0].instance_id);
  const bare = structuredClone(db);
  bare.inventory.weapons = [];
  bare.inventory.attachments = [];
  const only = await test(common, 0, 36, bare);
  assert.deepEqual(only.patterns, a.patterns);
  const bad = make(ids, 63);
  bad[0].weapon = bad[1].weapon;
  assert.throws(() => verifyTeam(db, bad), /같은 무기/);
  assert.throws(() => verifyTeam(db, [...common, ...common]), /1~6/);
  assert.throws(() => verifyTeam(db, [common[1], common[1]]), /같은 인형/);
  assert.throws(() => verifyTeam(db, [{ id: 1009, weapon: bad[1].weapon }]), /무기/);
  const dup = structuredClone(raw);
  dup.growth_data[1].instance_id = dup.growth_data[0].instance_id;
  assert.throws(() => importSnapshot(dup, rules), /중복/);
  for (const d of db.inventory.dolls) await test(make([d.doll_id], 0));
  if (process.argv.includes("--masks")) {
    const variants = structuredClone(db);
    variants.inventory.weapons = variants.inventory.weapons
      .filter((w) => w.weapon_category_id === 4)
      .slice(0, 8);
    variants.inventory.attachments = variants.inventory.attachments
      .filter((m) => m.weapon_category_id === 4)
      .slice(0, 15);
    for (let mask = 0; mask < 64; mask++) {
      const team = make(ids, mask);
      const result = await solveTask("gear", variants, team);
      for (const [i, r] of result.entries()) {
        if (team[i].weapon) assert.equal(r.w, team[i].weapon);
        assert.equal(r.fixed, !!team[i].weapon);
      }
      distinct(
        result.map((x) => x.w),
        6,
      );
      const uids = result.flatMap((x) => x.p).filter(Boolean);
      assert.equal(new Set(uids).size, uids.length);
    }
    console.log("ALL 64 LOCK MASKS PASS");
  }
  console.log("ALL PASS", db.inventory.dolls.length);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
