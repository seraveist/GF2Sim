"use strict";
// The form is a draft. The only write paths are validated inventory edits and key counts.
const inputNum = (id, label, value, min, max, step = 1) =>
  `<label>${label}<input id="${id}" type="number" required min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const pick = (id, label, opts, locked = false) =>
  `<label>${label}<select id="${id}" ${locked ? "disabled" : ""}>${opts}</select></label>`;
const pickList = (o, key) =>
  Object.entries(o)
    .map(([v, l]) => option(v, l, +v === key))
    .join("");
const pair = (a, b) => `<div class="formPair">${a}${b}</div>`;
const note = (s) => `<p class="help">${s}</p>`;
const keyRules = battleRules();
const scopeNames = {
  self: "본체",
  both: "본체와 소환물",
  others: "다른 아군",
  party: "파티",
  summon: "소환물",
};
function keyLines(k) {
  return k.effects
    .filter((e) => e.stat.startsWith("panel"))
    .map((e) => `<span>${keyRules.stats[e.stat].replace("패널 ", "")} +${e.value}%</span>`)
    .join("");
}
function keyFields(k) {
  const choices = ["미등록", "원본 1개", "원본 + 탁본 1개", "원본 + 탁본 2개", "원본 + 탁본 3개"];
  return (
    `<div class="recordInfo"><b>${esc(k.name)}</b><p>${esc(k.description)}</p>
    <div class="opts">${keyLines(k)}</div></div>` +
    pick("copies", "보유 수량", pickList(choices, k.instances.length)) +
    note(
      "최대 진화 기준입니다. 탁본은 다른 인형에게 나눠 줄 수 있습니다. 같은 종류는 인형당 1개까지 적용합니다.",
    ) +
    (k.source === "edited" ? note("추가 효과를 수정했습니다. 위 설명은 게임의 기본 설명입니다.") : "") +
    `<details class="effectBox"><summary>계산 효과 확인·편집</summary>
    ${note("기본 능력치 3줄은 고정됩니다. 아래에 추가한 효과만 별도로 계산합니다.")}
    <div id="effectEditor"></div><div class="between"><button type="button" id="effectAdd">효과 추가</button>
    <button type="button" class="plain" id="effectReset">기본 효과 복원</button></div></details>`
  );
}
function dollFields(x) {
  const c = cores.get(x.doll_id);
  return (
    `<div class="recordInfo">${group(x.doll_id).name} · ${elements[rules.catalog.data[x.doll_id].el]} · ${roles[c.role]}</div>` +
    pair(
      inputNum("fort", "돌파", x.fortification ?? 0, 0, 6),
      inputNum("remold", "리몰딩 레벨", x.remolding_level ?? 1, 1, 60),
    ) +
    `<div class="slotPreview">리몰딩 슬롯<div>${c.allowed_slot_types.map((k, i) => iconRole(k, i + 1 + " · " + roles[k])).join("")}</div></div>` +
    note("일반 레벨은 60으로 계산합니다. 장착 무기는 편성에서 지정할 수 있습니다.")
  );
}
function weaponFields(base, x) {
  return (
    pair(
      inputNum("weaponLevel", "무기 레벨", x?.level ?? 1, 1, base.max_level),
      inputNum("rank", "재련 단계", x?.rank_display ?? 1, 1, base.max_rank),
    ) + note("레벨과 재련에 맞춰 기본 능력치와 무기 특성을 적용합니다.")
  );
}
function partFields(base, x) {
  const special = base.set_type_raw === 4;
  const set = special
    ? option(0, "특화 파츠 · 세트 없음")
    : inv.attachment_set_definitions
        .map((s) => option(s.id, s.name, x?.specific_set_effect_id === s.id))
        .join("");
  const opts = Array.from({ length: special ? 4 : 3 }, (_, i) => {
    const prev = x?.options[i];
    return `<div class="optionRow">${pick(
      "prop" + i,
      "옵션 " + (i + 1),
      option("", "선택 안 함") +
        Object.entries(rules.templates.stats)
          .map(([k, [l, u]]) => option(k, l + (u === "%" ? " (%)" : ""), prev?.property_code === k))
          .join(""),
    )}
      ${inputNum("value" + i, "수치", prev?.value ?? "", 0, 1000000, 0.1)}</div>`;
  });
  return (
    pick("partSet", "세트 효과", set, special) +
    (special ? "" : '<p id="setText" class="help"></p>') +
    opts.join("") +
    note("옵션을 하나 이상 선택하세요. 8.5%는 8.5로 입력하세요.")
  );
}
function updatePartValues() {
  if ($("setText"))
    $("setText").textContent = inv.attachment_set_definitions
      .find((x) => x.id === +$("partSet").value)
      .description.replace(/<[^>]*>/g, "");
  for (const el of $("record").querySelectorAll(".optionRow")) {
    const code = el.querySelector("select").value,
      input = el.querySelector("input");
    input.disabled = !code;
    input.step = rules.templates.stats[code]?.[1] === "%" ? ".1" : "1";
  }
}
function partValues() {
  const id = +$("partSet").value,
    options = [];
  for (const el of $("record").querySelectorAll(".optionRow")) {
    const property_code = el.querySelector("select").value;
    if (!property_code) continue;
    const [label, unit] = rules.templates.stats[property_code],
      value = +el.querySelector("input").value;
    options.push({
      property_code,
      label,
      unit,
      value,
      raw_value: Math.round(value * (unit === "%" ? 10 : 1)),
    });
  }
  check(options.length, "파츠 옵션을 하나 이상 선택하세요.");
  return { specific_set_effect_id: id, set_effect: { id }, options };
}
const growthSkills = new Map(rules.inventory.growth_skill_definitions.map((d) => [d.skill_group_id, d]));
function growthFields(base, x) {
  const fixed = rules.reference.fixed[base.template_id],
    main = base.rarity - 2,
    left = base.point_cost - main;
  const selected = (i) => (fixed?.[i] ? Math.floor(fixed[i] / 100) : x?.options[i]?.skill_group_id);
  const skillOptions = (i, allowed) =>
    [...growthSkills.values()]
      .filter((d) => allowed(d.skill_group_id, d.point_type))
      .map((d) =>
        option(d.skill_group_id, roles[d.point_type] + " · " + d.name, selected(i) === d.skill_group_id),
      )
      .join("");
  const withThird = fixed ? fixed[1] % 100 < left : left > 1;
  return (
    pick(
      "first",
      "주옵션 · Lv." + main,
      skillOptions(0, (k, t) => k < 20000 && t === base.slot_type),
      !!fixed,
    ) +
    pick(
      "second",
      '부옵션 · <span id="secondLv"></span>',
      skillOptions(1, (k) => k >= 20000 && k % 100 <= 8),
      !!fixed,
    ) +
    (withThird
      ? pick(
          "third",
          "추가 옵션 · Lv.1",
          (fixed ? "" : option(0, "없음")) + skillOptions(2, (k) => k >= 20000 && k % 100 > 8),
        )
      : "") +
    '<div class="pointBreakdown"></div><details class="help"><summary>현재 레벨의 효과</summary><div id="effectText"></div></details>' +
    note(
      fixed
        ? "이 성장 데이터의 주옵션과 부옵션은 고정됩니다."
        : "총 인자에 맞춰 부옵션 레벨을 자동으로 계산합니다.",
    )
  );
}
function growthValues(base) {
  const point_contributions = { 1: 0, 2: 0, 3: 0, 4: 0 },
    main = base.rarity - 2,
    extra = +$("third")?.value || 0;
  const levels = [main, base.point_cost - main - Number(!!extra), 1];
  const options = [+$("first").value, +$("second").value, extra].filter(Boolean).map((skill_group_id, i) => {
    const d = growthSkills.get(skill_group_id),
      level = levels[i];
    point_contributions[d.point_type] += level;
    return {
      skill_group_id,
      level,
      point_type: d.point_type,
      packed_skill_id: d.levels[level - 1].packed_skill_id,
    };
  });
  return { options, point_contributions };
}
function updatePoints(base) {
  const v = growthValues(base);
  $("effectText").innerHTML = v.options
    .map((o) => {
      const sk = growthSkills.get(o.skill_group_id);
      return `<p><b>${sk.name}</b> ${esc(sk.levels[o.level - 1].description_plain)}</p>`;
    })
    .join("");
  $("secondLv").textContent = "Lv." + v.options[1].level;
  $("record").querySelector(".pointBreakdown").innerHTML =
    Object.entries(v.point_contributions)
      .filter(([, n]) => n)
      .map(([k, n]) => iconRole(k, roles[k] + " " + n))
      .join("") +
    " 총 " +
    base.point_cost +
    "pt";
}
function templateLabel(a) {
  const fixed = rules.reference.fixed[a.template_id];
  if (a.point_cost)
    return (
      a.name +
      " · " +
      a.point_cost +
      "pt" +
      (fixed
        ? " · " +
          growthSkills.get(Math.floor(fixed[0] / 100)).name +
          " · " +
          growthSkills.get(Math.floor(fixed[1] / 100)).name +
          " " +
          (fixed[1] % 100)
        : "")
    );
  return a.name + " · ★" + a.rarity_raw;
}
function stockFields(type, x) {
  const bases = Object.values(rules.templates[type]),
    isPart = type === "attachments",
    isGrowth = type === "growth_data";
  const kind = x?.slot_type || x?.weapon_category_id || +$("filter").value || 4;
  $("fields").innerHTML =
    `<div class="formPair">${pick("kind", isGrowth ? "슬롯 유형" : "무기군", pickList(isGrowth ? roles : rules.weapon_categories, kind), !!x)}<div id="mount"></div></div>
    <div id="templateBox"></div><div id="properties"></div>` +
    (x ? "" : inputNum("qty", "등록 수량", 1, 1, 99)) +
    `<label class="locked"><input type="checkbox" id="locked" ${x?.locked ? "checked" : ""}>잠금 표시</label>`;
  const properties = () => {
    const base = rules.templates[type][$("tpl").value];
    $("properties").innerHTML = isPart
      ? partFields(base, x)
      : isGrowth
        ? growthFields(base, x)
        : weaponFields(base, x);
    const refresh = () => {
      if (isPart) updatePartValues();
      if (isGrowth) updatePoints(base);
    };
    $("properties").onchange = refresh;
    refresh();
  };
  const populate = () => {
    const kind = +$("kind").value;
    const items = bases
      .filter(
        (b) =>
          (isGrowth ? b.slot_type : b.weapon_category_id) === kind &&
          (!isPart || b.slot_template_id === +$("subtype").value),
      )
      .sort(
        (a, b) =>
          Number(!!rules.reference.fixed[a.template_id]) - Number(!!rules.reference.fixed[b.template_id]) ||
          (b.point_cost || b.rarity_raw) - (a.point_cost || a.rarity_raw) ||
          a.name.localeCompare(b.name, "ko"),
      );
    // Variant IDs with identical labels and effects are interchangeable at registration.
    // Opening an imported item retains its original, possibly non-default template ID.
    const choices = x ? [x] : [...new Map(items.map((b) => [templateLabel(b), b])).values()];
    $("templateBox").innerHTML = pick(
      "tpl",
      sections[type] + " 이름",
      choices.map((b) => option(b.template_id, templateLabel(b), x?.template_id === b.template_id)).join(""),
      !!x,
    );
    $("tpl").onchange = properties;
    properties();
  };
  const mounts = () => {
    if (isPart) {
      const c = rules.tables.categories[$("kind").value];
      $("mount").innerHTML = pick(
        "subtype",
        "장착 부위",
        c.slots.map((k, i) => option(k, c.labels[i], x?.slot_template_id === k)).join(""),
        !!x,
      );
      $("subtype").onchange = populate;
    }
    populate();
  };
  $("kind").onchange = mounts;
  mounts();
}
function stockValues(type, x) {
  const base = rules.templates[type][$("tpl").value];
  const fields =
    type === "weapons"
      ? { level: +$("weaponLevel").value, rank_display: +$("rank").value }
      : type === "attachments"
        ? partValues()
        : growthValues(base);
  return { ...base, instance_id: x?.instance_id, locked: $("locked").checked, ...fields };
}
function showForm(create = false) {
  lib.draft = false;
  const type = lib.type,
    isKey = type === "keys",
    isDoll = type === "dolls";
  const item = lib.rows.find((r) => r.id === lib.selected),
    x = item?.x,
    owned = isDoll ? dolls.has(lib.selected) : !!x;
  if (!item && !create) {
    $("record").innerHTML = note("목록에서 항목을 선택하거나 새로 등록하세요.");
    return;
  }
  const label = item?.title || sections[type] + " 추가";
  $("record").innerHTML =
    `<div class="recordHead"><small>${isKey ? "공용키 수량" : owned ? "보유 정보 수정" : "새로 등록"}</small><h3>${esc(label)}</h3>
    ${item ? `<small>#${isKey ? x.game_id : item.id}</small>` : ""}</div>
    <form id="editRecord"><div id="fields"></div><p id="formError" role="alert" hidden></p>
    <div class="actions formActions">
     ${owned && !isKey ? '<button type="button" id="deleteItem">삭제</button>' : ""}
     ${create ? '<button type="button" id="discard">취소</button>' : ""}
     <button type="submit" id="apply" class="primary">${art("tick")}${owned ? "변경 적용" : "보유 등록"}</button>
     ${owned && !isKey && !isDoll ? '<button type="submit" id="duplicate">복제</button>' : ""}
    </div></form>`;
  if (isDoll || isKey) $("fields").innerHTML = isDoll ? dollFields(x) : keyFields(x);
  else stockFields(type, x);
  if (isKey) effectEditor(x);
  if ($("discard")) $("discard").onclick = () => drawList();
  if ($("deleteItem"))
    $("deleteItem").onclick = () => {
      if (!confirm("보유 목록에서 ‘" + label + "’ 항목을 삭제할까요?")) return;
      setAccount(changeOwned(db, rules, type, item.id, null), null, "보유 목록에서 삭제했습니다.");
    };
  $("editRecord").addEventListener(
    "invalid",
    (e) => {
      if (e.target.closest("details")) e.target.closest("details").open = true;
    },
    true,
  );
  $("editRecord").oninput = () => {
    $("formError").hidden = true;
    lib.draft = true;
  };
  $("editRecord").onsubmit = (e) => {
    e.preventDefault();
    try {
      if (isKey) {
        setAccount({ ...db, book: readKeyForm(x) }, item.id, "공용키 수량과 효과를 반영했습니다.");
        return;
      }
      const data = isDoll
        ? { ...x, fortification: +$("fort").value, remolding_level: +$("remold").value }
        : stockValues(type, x);
      const old = owned && e.submitter?.id !== "duplicate" ? item.id : null;
      const next = changeOwned(db, rules, type, old, data, Number($("qty")?.value || 1));
      const selected = old ?? rowKey(type, next.inventory[type].at(-1));
      setAccount(next, selected, old ? "변경을 적용했습니다." : "보유 목록에 등록했습니다.");
    } catch (err) {
      $("formError").hidden = false;
      $("formError").textContent = err.message;
    }
  };
}
