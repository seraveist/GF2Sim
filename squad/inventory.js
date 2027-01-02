"use strict";
function importSnapshot(raw, rules, { allowEmpty = false } = {}) {
  const ensure = (cond, detail = "파일 형식이나 값이 맞지 않습니다.") => {
    if (!cond) throw Error(detail);
  };
  const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const db = {
    catalog: { ...rules.catalog, data: { ...rules.catalog.data } },
    remolding: rules.remolding,
    weapon_categories: rules.weapon_categories,
    inventory: { ...rules.inventory },
    tables: { categories: rules.tables.categories },
  };
  const { inventory: inv, catalog } = db,
    t = rules.templates;
  ensure(
    raw?.schema_version === "1.2.0" &&
      typeof raw.captured_at === "string" &&
      /^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(raw.captured_at) &&
      Number.isFinite(Date.parse(raw.captured_at)),
    "추출본의 inventory_import.json 파일을 선택하세요. 지원 형식은 1.2.0입니다.",
  );
  inv.captured_at = raw.captured_at;

  const defs = new Map(inv.growth_skill_definitions.map((d) => [d.skill_group_id, d]));
  const sets = new Map(inv.attachment_set_definitions.map((s) => [s.id, s]));
  sets.set(0, t.special);
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b))
      return false;
    return (
      Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k])) &&
      Object.keys(a).length === Object.keys(b).length
    );
  }
  for (const k of ["growth_skill_definitions", "attachment_set_definitions"]) {
    ensure(same(inv[k], raw[k]), "성장 효과 또는 세트 정의가 변경되었습니다. 규칙표 갱신이 필요합니다.");
  }
  for (const k of ["dolls", "weapons", "attachments", "growth_data"]) {
    const list = raw[k],
      seen = new Set();
    ensure(
      Array.isArray(list) &&
        (allowEmpty || k !== "dolls" || list.length > 0) &&
        list.length <= 6000 &&
        raw.counts?.[k] === list.length,
      "보유 목록과 기록된 개수가 일치하지 않습니다.",
    );
    inv[k] = list.map((x) => {
      const key = k === "dolls" ? x.doll_id : x.template_id;
      ensure(
        int(key, 1, 1e10) && Object.hasOwn(t[k], key),
        "등록되지 않은 " +
          { dolls: "인형", weapons: "무기", attachments: "파츠", growth_data: "성장 데이터" }[k] +
          "입니다. 규칙표를 갱신하세요. (ID " +
          (int(key, 1, 1e10) ? key : "오류") +
          ")",
      );
      const base = t[k][key];
      ensure(
        Object.entries(base).every(([p, val]) => same(val, x[p])),
        "항목 이름이나 분류가 규칙표와 일치하지 않습니다.",
      );
      const id = k === "dolls" ? key : x.instance_id;
      ensure(
        k === "growth_data"
          ? typeof id === "string" && /^[1-9]\d{0,20}$/.test(id)
          : int(id, 1, Number.MAX_SAFE_INTEGER),
        "개체 ID 형식이 다릅니다. 성장 데이터 ID는 문자열로 보관해야 합니다.",
      );
      ensure(!seen.has(id), "중복된 개체 ID가 있어 불러오기를 중단했습니다.");
      seen.add(id);
      if (k === "dolls") {
        ensure(int(x.fortification, 0, 6) && int(x.remolding_level, 1, 60));
        catalog.data[key] = structuredClone(catalog.data[key]);
        for (const a of catalog.data[key].actions)
          [a.segment, a.skillLevel, a.ratio] = a.curve.filter((c) => c[0] <= x.fortification).at(-1);
        return { ...base, fortification: x.fortification, remolding_level: x.remolding_level };
      }
      ensure(typeof x.locked === "boolean");
      const row = { ...base, instance_id: id, locked: x.locked };
      if (k === "weapons") {
        ensure(int(x.level, 1, base.max_level) && int(x.rank_display, 1, base.max_rank));
        const spec = rules.tables.templates[key],
          stats = {};
        const mult = rules.tables.factors[base.rarity_raw][x.level - 1],
          rank = spec.ranks[x.rank_display - 1];
        for (const k of new Set([...Object.keys(spec.base), ...Object.keys(rank)])) {
          const v = Math.ceil(((spec.base[k] || 0) * (mult[k] ?? 1000)) / 1000) + (rank[k] || 0);
          if (v) stats[k] = rules.tables.flat.includes(k) ? v : v / 10;
        }
        return { ...row, level: x.level, rank_display: x.rank_display, trait: spec.trait, stats };
      }
      ensure(Array.isArray(x.options) && int(x.options.length, 1, 4));
      if (k === "attachments") {
        ensure(
          x.set_effect?.id === x.specific_set_effect_id &&
            sets.has(x.specific_set_effect_id) &&
            (base.set_type_raw === 4) === (x.specific_set_effect_id === 0),
        );
        ensure(x.options.length <= (base.set_type_raw === 4 ? 4 : 3), "파츠 옵션 개수를 확인하세요.");
        ensure(
          new Set(x.options.map((o) => o.property_code)).size === x.options.length,
          "같은 파츠에 중복된 옵션이 있습니다.",
        );
        row.specific_set_effect_id = x.specific_set_effect_id;
        row.set_effect = sets.get(x.specific_set_effect_id);
        row.options = x.options.map((o) => {
          ensure(
            typeof o.property_code === "string" &&
              Object.hasOwn(t.stats, o.property_code) &&
              Number.isFinite(o.value) &&
              o.value >= 0 &&
              o.value <= 1e6,
          );
          const [label, unit] = t.stats[o.property_code];
          ensure(
            Number.isSafeInteger(o.raw_value) &&
              label === o.label &&
              unit === o.unit &&
              Math.abs(o.raw_value / (unit === "%" ? 10 : 1) - o.value) < 1e-6,
            "파츠 옵션 또는 단위를 확인하세요.",
          );
          return { label, unit, value: o.value, raw_value: o.raw_value, property_code: o.property_code };
        });
      } else {
        const pts = { 1: 0, 2: 0, 3: 0, 4: 0 };
        row.options = x.options.map((o) => {
          const sk = defs.get(o.skill_group_id);
          ensure(
            sk &&
              int(o.level, 1, sk.maximum_level) &&
              sk.point_type === o.point_type &&
              sk.levels[o.level - 1].packed_skill_id === o.packed_skill_id,
          );
          pts[sk.point_type] += o.level;
          return {
            skill_group_id: sk.skill_group_id,
            point_type: sk.point_type,
            name: sk.name,
            level: o.level,
            maximum_effective_level: sk.maximum_level,
            packed_skill_id: o.packed_skill_id,
          };
        });
        ensure(
          same(pts, x.point_contributions) &&
            Object.values(pts).reduce((a, b) => a + b, 0) === base.point_cost,
          "성장 데이터 포인트 합계가 맞지 않습니다.",
        );
        const fixed = rules.reference?.fixed[key];
        const [main, aux, extra] = row.options;
        ensure(
          main.skill_group_id < 20000 &&
            main.point_type === base.slot_type &&
            main.level === base.rarity - 2 &&
            aux?.skill_group_id >= 20000 &&
            aux.skill_group_id % 100 <= 8 &&
            aux.level <= 3 &&
            row.options.length <= 3 &&
            (!extra ||
              (extra.skill_group_id >= 20000 && extra.skill_group_id % 100 > 8 && extra.level === 1)) &&
            (!fixed || fixed.every((code, j) => code === row.options[j].packed_skill_id)),
          "성장 데이터의 주옵션, 부옵션, 추가 옵션과 레벨을 확인하세요.",
        );
        row.point_contributions = pts;
        row.display_label =
          row.name + " [" + row.options.map((o) => o.name + " Lv." + o.level).join(" / ") + "]";
      }
      return row;
    });
  }

  for (const [k, n] of [
    ["attachments", "attachment_options"],
    ["growth_data", "growth_options"],
  ])
    ensure(
      raw.counts[n] === inv[k].reduce((a, b) => a + b.options.length, 0),
      "옵션 수가 일치하지 않습니다.",
    );

  inv.counts = {
    ...Object.fromEntries(
      ["dolls", "weapons", "attachments", "growth_data", "attachment_options", "growth_options"].map((k) => [
        k,
        raw.counts[k],
      ]),
    ),
  };
  return db;
}
