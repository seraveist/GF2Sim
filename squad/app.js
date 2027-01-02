"use strict";
const $ = (id) => document.getElementById(id),
  rules = JSON.parse($("catalog").textContent);
const art = (id) => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const option = (x, t, sel = false) => `<option value="${x}" ${sel ? "selected" : ""}>${esc(t)}</option>`;
const blank = () => Array.from({ length: 6 }, () => ({ id: 0, weapon: 0 }));
const pad = (n) => String(n).padStart(2, "0");
const normalize = (s) => s.toLowerCase().replace(/[ ·()\-]/g, "");
const roles = Object.fromEntries(rules.remolding.roles.map((r) => [r.id, r.name]));
const cores = new Map(rules.remolding.cores.map((c) => [c.doll_id, c]));
const cat = (id) => rules.catalog.data[id].type,
  group = (id) => rules.tables.categories[cat(id)];
const elements = ["", "연소", "빙결", "산성", "탁류", "전도", "물리", "공명"];
const iconRole = (role, text) => `<span class="role r${role}">${text || roles[role]}</span>`;
let db,
  inv,
  dolls,
  weapons,
  parts,
  growth,
  presets = [],
  rows = blank(),
  current = null,
  active = null,
  source = "";
const filled = () => rows.filter((x) => x.id);
const name = (id) => dolls.get(id).name;
const weaponName = (w) => (w ? w.name + " · Lv." + w.level + " R" + w.rank_display : "무기 부족");
const idText = (w) => (inv.weapons.filter((x) => x.name === w.name).length > 1 ? " #" + w.instance_id : "");
const weaponLabel = (w) => weaponName(w) + (w ? idText(w) : "");
function alertUser(msg = "") {
  $("error").textContent = msg;
  $("error").hidden = !msg;
  if (msg) $("error").scrollIntoView({ block: "nearest" });
}
function indexInventory(next, label, teams) {
  db = next;
  inv = next.inventory;
  source = label;
  dolls = new Map(inv.dolls.map((d) => [d.doll_id, d]));
  const byId = (a) => new Map(a.map((x) => [x.instance_id, x]));
  weapons = byId(inv.weapons);
  parts = byId(inv.attachments);
  growth = byId(inv.growth_data);
  presets = teams
    .map((t, i) => ({ ids: t, num: i + 1 }))
    .filter(
      ({ ids: t }) =>
        Array.isArray(t) &&
        t.length &&
        t.length <= 6 &&
        new Set(t).size === t.length &&
        t.every((id) => dolls.has(id)),
    );
  $("presets").hidden = !presets.length;
  $("presets").innerHTML =
    "<b>빠른 편성</b>" +
    presets
      .map(
        ({ ids: t, num }, i) =>
          `<button data-preset="${i}" title="${t.map(name).join(" · ")}">${num}조 · ${name(t[0])}</button>`,
      )
      .join("");
  $("origin").textContent = label;
  $("origin").className = label === "예시 데이터" ? "sample" : "";
  for (const id of ["change", "backup", "tabs", "workspace"]) $(id).hidden = false;
  $("start").hidden = true;
  $("inventoryLine").innerHTML =
    `<span>${label === "예시 데이터" ? "가상 보유 목록" : label === "직접 입력" ? "직접 입력" : inv.captured_at.slice(0, 10).replaceAll("-", ".") + " 기준"}<span id="dirty"></span></span><span>흙먼지 전선 · 단일 보스 · 제자리</span>`;
  const previousType = $("type").value;
  $("type").innerHTML =
    option(0, "전체 무기군") +
    Object.entries(db.weapon_categories)
      .map(([k, v]) => option(k, v))
      .join("");
  if (previousType) $("type").value = previousType;
  const registered = db.book.records.reduce((s, k) => s + k.instances.length, 0);
  $("includeKeys").disabled = !registered;
  if (!registered) $("includeKeys").checked = false;
  $("keyHint").textContent = registered
    ? `등록 ${registered}개 · 인형당 최대 3개`
    : "보유 수량을 등록하면 사용할 수 있습니다.";
}
function edit() {
  current = null;
  $("library").hidden = true;
  $("results").hidden = true;
  $("editor").hidden = false;
  window.scrollTo(0, 0);
}
function render() {
  if (db) renderNavigation();
  current = null;
  alertUser();
  const team = filled(),
    fixed = team.filter((x) => x.weapon).length,
    n = team.length;
  const choices = inv.dolls.slice().sort((a, b) => a.name.localeCompare(b.name, "ko"));
  $("size").textContent = n + " / 6";
  $("clear").disabled = $("calculate").disabled = $("saveTeam").disabled = n === 0;
  $("summary").innerHTML = n
    ? `<b>리몰딩 ${n}기</b> ${n > fixed ? " · 무기와 파츠 " + (n - fixed) + "기" : ""}${fixed ? " · 파츠만 " + fixed + "기" : ""}`
    : "인형을 선택하면 무기·파츠와 리몰딩을 추천합니다.";
  $("lineup").innerHTML = rows
    .map(({ id, weapon }, i) => {
      const owned = id
        ? inv.weapons
            .filter(
              (w) =>
                w.weapon_category_id === cat(id) &&
                (!team.some((x) => x.weapon === w.instance_id) || w.instance_id === weapon),
            )
            .sort(
              (a, b) =>
                b.level - a.level || b.rank_display - a.rank_display || a.name.localeCompare(b.name, "ko"),
            )
        : [];
      const d = dolls.get(id),
        c = cores.get(id);
      return `<div class="fields row ${id ? "has" : "empty"}">
      <span class="place">${pad(i + 1)}</span>
      <div class="field doll"><select id="d${i}" data-doll="${i}" aria-label="${i + 1}번 인형">
      ${option(0, "인형 선택", !id)}${choices
        .filter((x) => x.doll_id === id || !team.some((t) => t.id === x.doll_id))
        .map((x) => option(x.doll_id, x.name, x.doll_id === id))
        .join("")}</select>
      ${d ? `<small>${group(id).name} · ${d.fortification}돌파 · 리몰딩 ${d.remolding_level}</small>` : ""}</div>
      <div class="field arm"><select id="w${i}" data-weapon="${i}" aria-label="${i + 1}번 장착 무기" ${d ? "" : "disabled"}>
       ${option(0, d ? "자동 추천" : "인형을 먼저 선택", !weapon)}${owned.map((w) => option(w.instance_id, weaponLabel(w), w.instance_id === weapon)).join("")}</select>
       ${d ? `<small>${weapon ? art("pin") + "지정 무기 유지" : owned.length ? "보유 " + group(id).name + " " + owned.length + "개 중 추천" : "남은 무기가 없습니다"}</small>` : ""}
      </div>
      <div class="mode">${d ? `<span class="${weapon ? "fixed" : ""}">${weapon ? "파츠만" : "무기 + 파츠"}</span><small>${iconRole(c.role, "리몰딩")}</small>${weapon ? `<small class="mobilepin">${art("pin")}${weaponLabel(weapons.get(weapon))}</small>` : ""}` : ""}</div>
      ${d ? `<button data-del="${i}" class="x plain" aria-label="${name(id)} 제외">${art("remove")}</button>` : ""}
    </div>`;
    })
    .join("");
  for (const btn of $("presets").querySelectorAll("button")) {
    const p = presets[+btn.dataset.preset].ids;
    btn.setAttribute("aria-pressed", p.length === n && p.every((id, i) => team[i].id === id));
  }
  roster();
}
function roster() {
  const q = normalize($("query").value),
    type = +$("type").value,
    team = filled();
  const list = inv.dolls
    .filter(({ doll_id: id, name }) => (!type || cat(id) === type) && normalize(name).includes(q))
    .sort(
      (a, b) =>
        b.remolding_level - a.remolding_level ||
        b.fortification - a.fortification ||
        a.name.localeCompare(b.name, "ko"),
    );
  $("avail").textContent = list.length + "기";
  $("roster").innerHTML =
    list
      .map((d) => {
        const id = d.doll_id,
          idx = rows.findIndex((x) => x.id === id),
          used = idx >= 0,
          role = cores.get(id).role;
        return `<button data-join="${id}" aria-pressed="${used}" ${!used && team.length === 6 ? "disabled" : ""} aria-label="${d.name} ${used ? "제외" : "추가"}">
     <span class="weaponCode">${group(id).name}</span>
     <span class="dname"><b>${d.name}</b><small>${elements[rules.catalog.data[id].el]} · ${roles[role]} · ${d.fortification}돌파</small></span>
     <span class="level"><small>리몰딩</small>${d.remolding_level}</span>${art(used ? "tick" : "add")}</button>`;
      })
      .join("") || '<p class="noitems">검색 결과가 없습니다. 다른 이름이나 무기군을 선택하세요.</p>';
}
$("lineup").onchange = (e) => {
  const el = e.target;
  if (el.dataset.doll != null) rows[+el.dataset.doll] = { id: +el.value, weapon: 0 };
  else if (el.dataset.weapon != null) rows[+el.dataset.weapon].weapon = +el.value;
  render();
  $(el.id)?.focus({ preventScroll: true });
};
$("lineup").onclick = (e) => {
  const b = e.target.closest("[data-del]");
  if (!b) return;
  rows[+b.dataset.del] = { id: 0, weapon: 0 };
  render();
  $("d" + b.dataset.del).focus({ preventScroll: true });
};
$("roster").onclick = (e) => {
  const b = e.target.closest("[data-join]");
  if (!b) return;
  const id = +b.dataset.join,
    i = rows.findIndex((x) => x.id === id),
    j = rows.findIndex((x) => !x.id);
  if (i !== -1) rows[i] = { id: 0, weapon: 0 };
  else if (j !== -1) rows[j] = { id, weapon: 0 };
  render();
  $("roster")
    .querySelector('[data-join="' + id + '"]')
    ?.focus({ preventScroll: true });
};
$("query").oninput = roster;
$("type").onchange = roster;
$("clear").onclick = () => {
  rows = blank();
  $("query").value = "";
  $("type").value = "0";
  render();
  $("d0").focus();
};
$("presets").onclick = (e) => {
  const p = presets[e.target.dataset.preset]?.ids;
  if (!p) return;
  rows = blank();
  p.forEach((id, i) => (rows[i].id = id));
  render();
};
function download(file, text, type = "application/json") {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function bossInputs() {
  return bossSettings({
    def: +$("bossDef").value,
    broken: +$("brokenWeight").value,
    debuffCount: +$("debuffCount").value,
    full: $("stableFull").value === "full",
    hpPercent: +$("hpPercent").value,
    groupHeal: $("groupHeal").value === "yes",
    focusBuff: $("focusBuff").value === "yes",
  });
}
function previewBoss() {
  const v = bossInputs();
  $("brokenPercent").textContent = v.broken + "%";
  $("bossSummary").textContent =
    "방어 " +
    v.def.toLocaleString("ko-KR") +
    " · 붕괴 " +
    v.broken +
    "% · 디버프 " +
    v.debuffCount +
    "개" +
    (v.full ? " · 안정 최대" : "") +
    (v.hpPercent !== 99 || !v.groupHeal || v.focusBuff ? " · 조건 변경" : "");
}
function setBoss(v) {
  $("bossDef").value = v.def;
  $("brokenWeight").value = v.broken;
  $("debuffCount").value = v.debuffCount;
  $("stableFull").value = v.full ? "full" : "partial";
  $("hpPercent").value = v.hpPercent;
  $("focusBuff").value = v.focusBuff ? "yes" : "no";
  $("groupHeal").value = v.groupHeal ? "yes" : "no";
  previewBoss();
}
for (const id of [
  "bossDef",
  "brokenWeight",
  "debuffCount",
  "stableFull",
  "hpPercent",
  "groupHeal",
  "focusBuff",
])
  $(id).oninput = previewBoss;
$("resetBoss").onclick = () => setBoss(bossSettings());
previewBoss();
const pack = () => ({
  boss: bossInputs(),
  version: "gf2sim.squad.1",
  snapshot: inv.captured_at,
  source,
  includeCommon: $("includeKeys").checked,
  team: filled().map((x) => ({
    ...x,
    name: name(x.id),
    weaponTemplate: weapons.get(x.weapon)?.template_id || 0,
  })),
});
const fileName = () =>
  filled()
    .map((x) => name(x.id))
    .join("_");
$("saveTeam").onclick = () => download(fileName() + "_편성.json", JSON.stringify(pack(), null, 2));
$("openTeam").onclick = () => $("partyFile").click();
function openTeam(obj) {
  check(
    obj?.version === "gf2sim.squad.1" && Array.isArray(obj.team),
    "이 화면에서 저장한 편성 또는 결과 JSON을 선택하세요.",
  );
  check(
    obj.team.every((t) => t && Number.isSafeInteger(t.id) && Number.isSafeInteger(t.weapon)),
    "편성 파일의 인형 또는 무기 번호가 잘못되었습니다.",
  );
  const boss = bossSettings(obj.boss);
  const team = obj.team.map(({ id, weapon }) => ({ id, weapon }));
  verifyTeam(db, team);
  check(
    team.every((x, i) => !x.weapon || weapons.get(x.weapon).template_id === obj.team[i].weaponTemplate),
    "저장한 무기와 보유 목록이 다릅니다.",
  );
  rows = blank();
  team.forEach((t, i) => (rows[i] = t));
  setBoss(boss);
  $("includeKeys").checked = !!obj.includeCommon && !$("includeKeys").disabled;
  render();
  if (obj.snapshot !== inv.captured_at) alertUser("보유 시점이 달라 현재 보유품 기준으로 편성을 열었습니다.");
}
async function loadFile(file, party = false) {
  if (!file) return;
  try {
    check(file.size <= 32 * 1024 * 1024, "32MB 이하의 JSON 파일을 선택하세요.");
    const raw = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    if (party) openTeam(raw);
    else if (raw.schema_version === "gf2.common.1" || raw.schema_version === "gf2.keys.1") {
      check(db, "보유 목록을 먼저 열고 공용키 파일을 불러오세요.");
      mergeKeys(raw);
    } else if (allowReplace()) ready(raw, "내 보유 목록", local.teams || []);
  } catch (e) {
    alertUser(e instanceof SyntaxError ? "올바른 JSON 파일을 선택하세요." : e.message);
  }
}
for (const id of ["partyFile", "inventoryFile"])
  $(id).onchange = (e) => {
    loadFile(e.target.files[0], id === "partyFile");
    e.target.value = "";
  };
$("change").onclick = $("choose").onclick = () => $("inventoryFile").click();
$("drop").ondragover = (e) => {
  e.preventDefault();
  $("drop").classList.add("hover");
};
$("drop").ondragleave = () => $("drop").classList.remove("hover");
$("drop").ondrop = (e) => {
  e.preventDefault();
  $("drop").ondragleave();
  loadFile(e.dataTransfer.files[0]);
};
