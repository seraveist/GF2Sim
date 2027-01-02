"use strict";
const lib = { type: "dolls", page: 0, selected: null, rows: [], draft: false };
const PAGE_SIZE = 12;
const KeyName = (k) => rules.templates.dolls[k.doll_id].name;
const titleOf = (type, x) => (type === "keys" ? KeyName(x) : x.name);
const countKey = (k) =>
  k.instances.length > 1
    ? "원본 + 탁본 " + (k.instances.length - 1)
    : k.instances.length
      ? "원본 1개"
      : "미등록";
const entries = (obj) =>
  Object.entries(obj)
    .map(([k, v]) => option(k, v))
    .join("");
const resetSearch = () => {
  for (const id of ["find", "filter", "extra", "statusFilter"]) $(id).value = "";
};
function catalogView(type) {
  const isDoll = type === "dolls",
    isKey = type === "keys",
    isGrowth = type === "growth_data";
  const source = isKey
    ? db.book.records
    : isDoll
      ? Object.values(rules.templates.dolls).map((x) => dolls.get(x.doll_id) || x)
      : inv[type];
  const list = source.map((x) => {
    const id = rowKey(type, x),
      title = titleOf(type, x);
    let kind,
      extra,
      summary,
      meta,
      code,
      tags = "",
      sort = 0;
    if (isDoll) {
      const c = cores.get(id),
        owned = dolls.has(id);
      kind = c.role;
      extra = owned ? "have" : "miss";
      code = group(id).name;
      summary = elements[rules.catalog.data[id].el] + " · " + roles[kind];
      meta = owned ? x.fortification + "돌파 · 리몰딩 " + x.remolding_level : "미보유";
      tags = code + " " + c.allowed_slot_types.map((t) => roles[t]).join(" ");
      sort = owned ? 100 + x.remolding_level : 0;
    } else if (isKey) {
      kind = x.instances.length > 1 ? "copy" : x.instances.length ? "have" : "miss";
      code = group(id).name;
      summary = x.name;
      extra = String(+!!x.instances.length);
      tags = [x.alias, x.description, x.game_id, x.skill_id].join(" ");
      meta = countKey(x);
      sort = x.instances.length;
    } else if (isGrowth) {
      kind = x.slot_type;
      extra = x.point_cost;
      code = roles[kind];
      summary = formatOptions(x);
      meta = extra + "pt";
      sort = extra;
      tags = code;
    } else if (type === "attachments") {
      kind = x.weapon_category_id;
      extra = x.specific_set_effect_id;
      code = rules.weapon_categories[kind];
      summary = formatOptions(x);
      meta = x.set_effect.name;
      tags = x.category.name;
      sort = kind;
    } else {
      kind = x.weapon_category_id;
      code = rules.weapon_categories[kind];
      extra = x.rank_display;
      summary = "★" + x.rarity_raw + " · " + (x.locked ? "잠금" : "해제");
      meta = "Lv." + x.level + " · R" + x.rank_display;
      sort = x.level * 10 + x.rank_display;
    }
    const status = isDoll ? x.remolding_level || 0 : +!!x.locked;
    return {
      x,
      id,
      title,
      code,
      meta,
      summary,
      status: String(status),
      kind: String(kind),
      extra: String(extra),
      sort,
      search: normalize(
        [id, x.template_id, title, summary, meta, tags, code, x.locked ? "잠금" : ""].join(" "),
      ),
    };
  });
  return list.sort(
    (a, b) =>
      b.sort - a.sort || a.title.localeCompare(b.title, "ko") || String(a.id).localeCompare(String(b.id)),
  );
}
function canLeaveDraft() {
  return !lib.draft || confirm("아직 적용하지 않은 입력을 버리고 이동할까요?");
}
function startLibrary(type) {
  lib.type = type;
  lib.selected = null;
  lib.page = 0;
  const key = type === "keys",
    doll = type === "dolls";
  $("keyPreset").hidden = $("keyOpen").hidden = $("keySave").hidden = !key;
  $("newItem").hidden = key;
  $("find").value = "";
  $("find").placeholder = key
    ? "인형 이름, 키 이름, 효과"
    : doll
      ? "인형 이름, 속성, 무기군"
      : "이름, 옵션, ID";
  $("filter").innerHTML = key
    ? option("", "수량 전체") + entries({ have: "원본만", copy: "탁본 보유", miss: "미등록" })
    : doll || type === "growth_data"
      ? option("", "유형 전체") + entries(roles)
      : option("", "무기군 전체") + entries(rules.weapon_categories);
  $("statusFilter").hidden = $("extra").hidden = key;
  $("statusFilter").innerHTML = doll ? "" : option("", "잠금 전체") + option(1, "잠금") + option(0, "해제");
  $("extra").innerHTML = doll
    ? option("", "보유 전체") + entries({ have: "보유", miss: "미보유" })
    : type === "growth_data"
      ? option("", "인자 전체") + [6, 5, 4, 3, 2].map((n) => option(n, n + "pt")).join("")
      : type === "weapons"
        ? option("", "재련 전체") + [6, 5, 4, 3, 2, 1].map((n) => option(n, "R" + n)).join("")
        : option("", "세트 전체") +
          option(0, "특화 파츠") +
          inv.attachment_set_definitions.map((s) => option(s.id, s.name)).join("");
  refreshLibrary(null);
}
function refreshLibrary(selected) {
  const type = lib.type,
    key = type === "keys",
    s = keyTotals(db.book);
  if (type === "dolls") {
    const prior = $("statusFilter").value;
    const levels = [...new Set(inv.dolls.map((x) => x.remolding_level))].sort((a, b) => b - a);
    $("statusFilter").innerHTML =
      option("", "리몰딩 전체") + levels.map((n) => option(n, "Lv." + n, String(n) === prior)).join("");
  }
  lib.rows = catalogView(type);
  lib.selected = selected;
  if (selected !== null && !matchesList().some((r) => r.id === selected)) resetSearch();
  $("listHeading").innerHTML =
    sections[type] +
    ` <span>${key ? s.original + " / " + lib.rows.length : inv[type].length + (type === "dolls" ? " / " + lib.rows.length : "")}</span>`;
  $("listHint").textContent = {
    dolls: "돌파와 리몰딩 레벨을 입력하면 추천에 바로 반영됩니다.",
    weapons: "같은 무기도 한 자루씩 구분합니다. 장착할 무기는 편성에서 지정하세요.",
    attachments: "현재 보유한 옵션 수치를 입력하세요. 잠금 상태와 관계없이 추천합니다.",
    growth_data: "슬롯 유형과 인자 합계를 확인하고 성장 데이터를 등록하세요.",
    keys: `원본 ${s.original}개 · 탁본 ${s.copies}개　수량을 등록한 뒤 편성에서 공용키 배분을 켜세요.`,
  }[type];
  $("newItem").disabled = type === "dolls" && inv.dolls.length === lib.rows.length;
  $("newItem").innerHTML =
    art("add") +
    (type === "dolls"
      ? "인형 등록"
      : type === "growth_data"
        ? "성장 데이터 추가"
        : type === "weapons"
          ? "무기 추가"
          : "파츠 추가");
  drawList(true);
}
function matchesList() {
  const q = $("find").value.trim().split(/\s+/).map(normalize),
    a = $("filter").value,
    b = $("extra").value,
    c = $("statusFilter").value;
  return lib.rows.filter(
    (r) =>
      (!a || a === r.kind) &&
      (!b || b === r.extra) &&
      (!c || c === r.status) &&
      q.every((t) => r.search.includes(t)),
  );
}
function drawList(locate = false) {
  lib.filters = Object.fromEntries(["find", "filter", "extra", "statusFilter"].map((k) => [k, $(k).value]));
  const filtered = matchesList(),
    pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const where = filtered.findIndex((r) => r.id === lib.selected);
  if (locate && where >= 0) lib.page = Math.floor(where / PAGE_SIZE);
  lib.page = Math.min(pages - 1, Math.max(0, lib.page));
  const page = filtered.slice(lib.page * PAGE_SIZE, (lib.page + 1) * PAGE_SIZE);
  if (!page.some((r) => r.id === lib.selected)) lib.selected = page[0]?.id ?? null;
  $("found").textContent = filtered.length + " / " + lib.rows.length + "개";
  $("pageNo").textContent = lib.page + 1 + " / " + pages;
  $("prevPage").disabled = !lib.page;
  $("nextPage").disabled = lib.page >= pages - 1;
  $("inventoryRows").innerHTML =
    page
      .map(
        (r) => `<button class="entry" data-id="${r.id}" aria-pressed="${r.id === lib.selected}">
    <span class="weaponCode">${r.code}</span><span class="entryName"><b>${esc(r.title)}</b><small>${esc(r.summary)}</small></span>
    <span class="entryMeta">${esc(r.meta)}<small>${lib.type === "keys" ? "#" + r.x.game_id : "#" + r.id}</small></span>
  </button>`,
      )
      .join("") || '<p class="emptyList">표시할 항목이 없습니다. 필터를 초기화하거나 새로 등록하세요.</p>';
  showForm();
  if (locate && innerWidth < 921) {
    const box = $("inventoryRows"),
      sel = box.querySelector("[aria-pressed=true]");
    if (sel) box.scrollTop += sel.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }
}
function chooseRow(id) {
  lib.selected = id;
  for (const b of $("inventoryRows").querySelectorAll("button"))
    b.setAttribute("aria-pressed", b.dataset.id === String(id));
  showForm();
  if (innerWidth < 921) $("inspector").scrollIntoView({ block: "start" });
}
function refilter() {
  if (!canLeaveDraft()) {
    Object.entries(lib.filters).forEach(([k, v]) => ($(k).value = v));
    return;
  }
  $("inventoryRows").scrollTop = 0;
  lib.page = 0;
  lib.selected = null;
  drawList();
}
$("find").oninput = refilter;
$("filter").onchange = $("statusFilter").onchange = refilter;
$("extra").onchange = refilter;
$("clearFilters").onclick = () => {
  resetSearch();
  refilter();
};
$("prevPage").onclick = () => {
  if (!canLeaveDraft()) return;
  lib.page--;
  $("inventoryRows").scrollTop = 0;
  drawList();
  $("library").scrollIntoView();
};
$("nextPage").onclick = () => {
  if (!canLeaveDraft()) return;
  lib.page++;
  $("inventoryRows").scrollTop = 0;
  drawList();
  $("library").scrollIntoView();
};
$("inventoryRows").onclick = (e) => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  if (!canLeaveDraft()) return;
  chooseRow(lib.type === "growth_data" ? b.dataset.id : +b.dataset.id);
};
$("newItem").onclick = () => {
  if (!canLeaveDraft()) return;
  if (lib.type === "dolls") {
    const target = matchesList().find((r) => !dolls.has(r.id)) || lib.rows.find((r) => !dolls.has(r.id));
    if (!target) return;
    resetSearch();
    $("extra").value = "miss";
    lib.selected = target.id;
    drawList(true);
  } else {
    lib.selected = null;
    for (const b of $("inventoryRows").querySelectorAll("button")) b.setAttribute("aria-pressed", "false");
    showForm(true);
  }
  $("inspector").scrollIntoView({ block: "nearest" });
};
