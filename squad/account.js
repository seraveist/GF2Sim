"use strict";
// Account data and UI state have separate lifecycles. Game option text, slot restrictions
// and numerical curves always come from our catalogue, never from an uploaded profile.
const sections = {
  dolls: "인형",
  weapons: "무기",
  attachments: "무기 파츠",
  growth_data: "성장 데이터",
  keys: "공용키",
};
const ownedTypes = Object.keys(sections).slice(0, 4);
const rowKey = (type, x) => (type === "dolls" || type === "keys" ? x.doll_id : x.instance_id);
const countRows = (items) => ({
  ...Object.fromEntries(ownedTypes.map((k) => [k, items[k].length])),
  attachment_options: items.attachments.reduce((s, x) => s + x.options.length, 0),
  growth_options: items.growth_data.reduce((s, x) => s + x.options.length, 0),
});
function emptyInventory(rules) {
  const inv = {
    ...rules.inventory,
    captured_at: new Date().toISOString(),
    dolls: [],
    weapons: [],
    attachments: [],
    growth_data: [],
  };
  return { ...inv, counts: countRows(inv) };
}
function defaultBook(rules) {
  return {
    schema_version: "gf2.common.1",
    evolution: "max",
    records: rules.reference.keys.map((k) => ({ ...k, instances: [], unlocked: false })),
  };
}
function keyQuantity(k, n) {
  check(Number.isInteger(n) && n >= 0 && n <= 4, "공용키는 원본 1개와 탁본 3개까지 등록할 수 있습니다.");
  return {
    ...k,
    unlocked: n > 0,
    instances: Array.from({ length: n }, (_, i) => k.instances[i] || { id: "K" + k.doll_id + "-" + i }),
  };
}
function checkBook(book) {
  const all = book.records.flatMap((k) => k.instances.map((x) => x.id));
  check(new Set(all).size === all.length, "공용키 개체 번호가 중복됩니다.");
  return book;
}
function readBook(raw, rules, previous = defaultBook(rules)) {
  const data = raw?.version?.startsWith?.("gf2.party.") ? raw.keys : raw;
  const rows = Array.isArray(data) ? data : (data?.records ?? data?.common_keys ?? data?.keys);
  check(
    Array.isArray(rows) && rows.length > 0 && rows.length <= 500,
    "공용키 JSON의 records 배열을 확인하세요.",
  );
  const known = rules.reference.keys,
    seen = new Set(),
    next = { ...previous, records: previous.records.slice() };
  const effects = battleRules();
  for (const x of rows) {
    check(x && typeof x === "object", "공용키 행이 올바르지 않습니다.");
    if (
      (data.schema_version === "gf2.keys.1" || raw?.version?.startsWith?.("gf2.party.")) &&
      x.kind === "fixed"
    )
      continue;
    const i = known.findIndex((k) =>
      x.skill_id != null ? [k.skill_id, k.game_id].includes(+x.skill_id) : k.doll_id === +x.doll_id,
    );
    const base = known[i];
    check(
      base &&
        (!x.kind || x.kind === "common") &&
        (!x.slot || +x.slot === 0) &&
        (x.doll_id == null || +x.doll_id === base.doll_id) &&
        !seen.has(i),
      "공용키 종류 또는 중복 ID를 확인하세요.",
    );
    seen.add(i);
    let k = { ...next.records[i] };
    check(x.unlocked === undefined || typeof x.unlocked === "boolean", "공용키의 해금 여부를 확인하세요.");
    if (data.schema_version === "gf2.keys.1" && x.unlocked === false && !x.instances?.length) {
      // Old v8 "unknown" rows should not erase an existing count.
    } else if (x.instances !== undefined) {
      check(
        Array.isArray(x.instances) &&
          x.copies === undefined &&
          x.instances.length <= 4 &&
          x.instances.every((it) => typeof it?.id === "string" && it.id.trim() && it.id.length <= 120),
        "공용키 원본과 탁본 개체를 확인하세요.",
      );
      k = { ...k, unlocked: !!x.instances.length, instances: x.instances.map(({ id }) => ({ id })) };
    } else if (x.copies !== undefined) {
      check(
        Number.isInteger(x.copies) && x.copies >= 0 && x.copies <= 3 && x.unlocked !== false,
        "탁본 수는 0~3개입니다.",
      );
      k = keyQuantity(k, x.copies + 1);
    } else if (x.unlocked !== undefined) {
      k = keyQuantity(k, x.unlocked ? Math.max(1, k.instances.length) : 0);
    } else check(x.effects !== undefined, "공용키 수량이 없습니다.");
    if (x.effects !== undefined) {
      check(Array.isArray(x.effects) && x.effects.length <= 27, "공용키 효과 수를 확인하세요.");
      check(
        x.effects.every((e) => e && typeof e.stat === "string" && Object.hasOwn(effects.stats, e.stat)),
        "공용키 능력치를 확인하세요.",
      );
      const custom = x.effects
        .filter((e) => !e.stat.startsWith("panel"))
        .map((e) => {
          const { stat, value, scope = "self", when = "always", group = "" } = e;
          check(
            Object.hasOwn(effects.stats, stat) &&
              Number.isFinite(value) &&
              Math.abs(value) <= 1000 &&
              ["self", "others", "party", "both", "summon"].includes(scope) &&
              typeof when === "string" &&
              when.length <= 150 &&
              when.split(/[|+]/).every((flag) => Object.hasOwn(effects.flags, flag)) &&
              typeof group === "string" &&
              /^[\w-]{0,48}$/.test(group),
            "지원하지 않는 공용키 효과입니다.",
          );
          return { stat, value, when, scope, group };
        });
      check(custom.length <= 24, "능력치 외 효과는 최대 24개입니다.");
      const old = k.doll_id === 1035 && x.source === "reference" && x.name === "Echoes of the Stage";
      k.effects = old ? base.effects : [...base.effects.filter((e) => e.stat.startsWith("panel")), ...custom];
      k.source = JSON.stringify(k.effects) === JSON.stringify(base.effects) ? "reference" : "edited";
    }
    next.records[i] = k;
  }
  check(seen.size, "공용키 항목이 없습니다.");
  return checkBook(next);
}
function writeBook(book) {
  return {
    schema_version: "gf2.common.1",
    evolution: "max",
    records: book.records.map(({ game_id, alias, ...k }) => k),
  };
}
function inventoryJSON(inv) {
  const row = ({ ...x }) => {
    delete x.stats;
    delete x.trait;
    delete x.display_label;
    if (x.set_effect) x.set_effect = { id: x.specific_set_effect_id };
    if (x.options)
      x.options = x.options.map((o) =>
        o.property_code ? { ...o, raw_value: Math.round(o.value * (o.unit === "%" ? 10 : 1)) } : o,
      );
    return x;
  };
  return {
    ...inv,
    counts: countRows(inv),
    ...Object.fromEntries(ownedTypes.map((k) => [k, inv[k].map(row)])),
  };
}
function backup(db) {
  return { version: "gf2sim.owned.1", inventory: inventoryJSON(db.inventory), common: writeBook(db.book) };
}
function parseProfile(raw, rules) {
  const saved = raw?.version === "gf2sim.owned.1";
  const data = saved || raw?.schema_version === "8.0" ? raw.inventory : raw;
  const db = importSnapshot(data, rules, { allowEmpty: saved });
  db.book = saved ? readBook(raw.common, rules) : defaultBook(rules);
  return db;
}
function localId(list, type, count = 1) {
  // Keep the identifier of each separate copy stable, including 19-digit growth IDs.
  const used = new Set(list.map((x) => String(x.instance_id)));
  let n = type === "growth_data" ? 8000000000000000000n : 800000000n;
  const ids = [];
  while (ids.length < count) {
    const id = String(n++);
    if (!used.has(id)) ids.push(type === "growth_data" ? id : Number(id));
  }
  return ids;
}
function changeOwned(db, rules, type, oldId, newItem, quantity = 1) {
  check(
    ownedTypes.includes(type) && Number.isInteger(quantity) && quantity > 0 && quantity <= 99,
    "등록 수량을 확인하세요.",
  );
  const before = db.inventory[type],
    idx = before.findIndex((x) => rowKey(type, x) === oldId);
  check(oldId == null || idx >= 0, "수정 대상을 찾을 수 없습니다.");
  const rows = before.slice();
  if (!newItem) {
    check(idx >= 0, "삭제할 항목을 선택하세요.");
    rows.splice(idx, 1);
  } else if (idx >= 0) {
    check(rowKey(type, newItem) === oldId, "수정 중 개체 번호가 변경되었습니다.");
    rows[idx] = newItem;
  } else if (type === "dolls") rows.push(newItem);
  else for (const instance_id of localId(before, type, quantity)) rows.push({ ...newItem, instance_id });
  check(rows.length <= 6000, "한 종류에 최대 6,000개까지 등록할 수 있습니다.");
  const inv = { ...db.inventory, [type]: rows };
  // One model validates imported records and editor changes. Only changed rows are
  // normalized again. A failed transaction leaves all previous records untouched.
  const edit = idx >= 0 ? rows.slice(idx, idx + 1) : rows.slice(before.length);
  if (newItem) {
    const temp = emptyInventory(rules);
    temp[type] = edit;
    temp.counts = countRows(temp);
    const parsed = importSnapshot(temp, rules, { allowEmpty: true });
    if (type === "dolls") {
      check(idx >= 0 || !before.some((x) => x.doll_id === newItem.doll_id), "이미 보유한 인형입니다.");
      const id = newItem.doll_id;
      db = { ...db, catalog: { ...db.catalog, data: { ...db.catalog.data, [id]: parsed.catalog.data[id] } } };
    }
    rows.splice(idx < 0 ? before.length : idx, edit.length, ...parsed.inventory[type]);
  }
  inv.counts = countRows(inv);
  return { ...db, inventory: inv };
}
function reconcile(db, team) {
  const owned = new Set(db.inventory.dolls.map((x) => x.doll_id)),
    weapons = new Map(db.inventory.weapons.map((x) => [x.instance_id, x]));
  return team.map(({ id, weapon }) => {
    if (!owned.has(id)) return { id: 0, weapon: 0 };
    return { id, weapon: weapons.get(weapon)?.weapon_category_id === db.catalog.data[id].type ? weapon : 0 };
  });
}
