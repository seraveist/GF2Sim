"use strict";
function createSimulator(db, growth = db.inventory.growth_data) {
  const keyed = (rows, key) => new Map(rows.map((r) => [r[key], r]));
  const parts = keyed(growth, "instance_id");
  const skills = keyed(db.inventory.growth_skill_definitions, "skill_group_id");
  const cores = keyed(db.remolding.cores, "doll_id");
  const dolls = keyed(db.inventory.dolls, "doll_id");
  const types = [1, 2, 3, 4];
  const blank = () => Array(6).fill(null);
  function evaluate(id, level, ids, blocked = new Set()) {
    const c = cores.get(id);
    if (!c || !Number.isInteger(level) || level < 1 || level > 60 || !Array.isArray(ids) || ids.length !== 6)
      throw Error("인형이나 코어 레벨, 슬롯 수를 확인하세요.");
    const seen = new Set(),
      sums = {},
      points = { 1: 0, 2: 0, 3: 0, 4: 0 };
    ids.forEach((uid, i) => {
      if (uid === null) return;
      const g = parts.get(uid);
      if (!g || g.slot_type !== c.allowed_slot_types[i]) throw Error("슬롯에 맞지 않는 성장 데이터입니다.");
      if (seen.has(uid) || blocked.has(uid)) throw Error("이미 배치한 성장 데이터입니다.");
      seen.add(uid);
      for (const o of g.options) {
        const k = o.skill_group_id;
        sums[k] = (sums[k] || 0) + o.level;
        points[skills.get(k).point_type] += o.level;
      }
    });
    const active = c.milestones.map(
      (m) => m.required_core_level <= level && types.every((t) => points[t] >= m.required_points[t]),
    );
    const effects = Object.entries(sums).map(([key, raw]) => {
      const s = skills.get(+key);
      const effective = Math.min(s.maximum_level, raw);
      return {
        id: +key,
        name: s.name,
        type: s.point_type,
        raw,
        effective,
        max: s.maximum_level,
        description: s.levels[effective - 1].description_plain,
      };
    });
    return { points, active, count: active.filter(Boolean).length, effects };
  }

  return { parts, skills, cores, dolls, types, blank, evaluate };
}
if (typeof module !== "undefined") module.exports = createSimulator;
