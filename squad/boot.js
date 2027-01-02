"use strict";
// Generate a small, explicitly fictional inventory from the public rule catalogue.
function demoData() {
  const t = rules.templates,
    raw = structuredClone(rules.inventory);
  const demoIds = [1017, 1008, 1009, 1001, 1013, 1015, 1021, 1022, 1024, 1025, 1026, 1027];
  raw.captured_at = "2000-01-01T00:00:00Z";
  raw.dolls = demoIds.map((id, i) => ({
    ...t.dolls[id],
    fortification: i % 5,
    remolding_level: i % 3 ? 60 : 45,
  }));
  raw.weapons = Object.values(t.weapons).map((w, i) => ({
    ...w,
    instance_id: 100 + i,
    level: i % 4 ? 60 : 40,
    rank_display: 1,
    locked: false,
  }));
  raw.attachments = [];
  raw.growth_data = [];
  const stat = (property_code, value) => {
    const [label, unit] = t.stats[property_code];
    return { property_code, value, label, unit, raw_value: value * (unit === "%" ? 10 : 1) };
  };
  for (const c of Object.values(rules.tables.categories))
    for (const [j, s] of c.slots.entries()) {
      const a = Object.values(t.attachments).find((a) => a.slot_template_id === s);
      for (let k = 0; k < 7; k++) {
        const id = j ? [8, 10, 11, 12, 13, 15, 2][k] : 0;
        raw.attachments.push({
          ...a,
          instance_id: 1000 + raw.attachments.length,
          locked: false,
          specific_set_effect_id: id,
          set_effect: { id },
          options: [
            stat("Pow", 20 + ((k * 11 + j * 3) % 35)),
            stat("PowPercent", 4 + k),
            stat(k % 2 ? "CritMult" : "Crit", 6 + k),
          ],
        });
      }
    }
  const choices = [
    [11001, 11002, 11003, 11004],
    [12001, 12002, 12003, 12004],
    [13001, 13002, 13003, 13004],
    [14001, 14002, 14003, 14004],
  ];
  for (let k = 1; k <= 4; k++)
    for (let n = 0; n < 24; n++) {
      const base = t.growth_data[985001 + 100 * k],
        pts = { 1: 0, 2: 0, 3: 0, 4: 0 };
      const options = [choices[k - 1][n % 4], 21001 + 1000 * ((k + n) % 4) + (Math.floor(n / 4) % 8)].map(
        (skill_group_id) => {
          const d = raw.growth_skill_definitions.find((x) => x.skill_group_id === skill_group_id);
          pts[d.point_type] += 3;
          return {
            skill_group_id,
            level: 3,
            point_type: d.point_type,
            packed_skill_id: d.levels[2].packed_skill_id,
          };
        },
      );
      raw.growth_data.push({
        ...base,
        options,
        instance_id: String(5000 + raw.growth_data.length),
        locked: false,
        point_contributions: pts,
      });
    }
  raw.counts = {
    dolls: raw.dolls.length,
    weapons: raw.weapons.length,
    attachments: raw.attachments.length,
    growth_data: raw.growth_data.length,
    attachment_options: raw.attachments.length * 3,
    growth_options: raw.growth_data.length * 2,
  };
  return raw;
}
const local = JSON.parse($("owned").textContent);
$("demo").onclick = () => {
  try {
    ready(demoData(), "예시 데이터", [
      [1017, 1008, 1009, 1001],
      [1013, 1015, 1021, 1022, 1024, 1025],
    ]);
  } catch (e) {
    alertUser(e.message);
  }
};
$("start").hidden = false;
$("change").hidden = true;
if (local.inventory) {
  try {
    ready(local.inventory, "개인용", local.teams);
  } catch (e) {
    alertUser(e.message);
  }
}
