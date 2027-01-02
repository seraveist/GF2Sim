"use strict";
const historyStack = [];
let menu = "team",
  teamGroups = [],
  savedDB = null,
  noticeTimer;
const keyTotals = (book) =>
  book.records.reduce(
    (s, k) => {
      const n = k.instances.length;
      return { original: s.original + Number(n > 0), copies: s.copies + Math.max(0, n - 1) };
    },
    { original: 0, copies: 0 },
  );
function inform(message) {
  const n = $("notice");
  n.textContent = message;
  n.hidden = !message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (n.hidden = true), 3900);
}
function renderNavigation() {
  const keys = keyTotals(db.book);
  const counts = { team: filled().length + "/6", keys: keys.original + keys.copies, ...countRows(inv) };
  $("navList").innerHTML = Object.entries({ team: "편성", ...sections })
    .map(
      ([key, label]) =>
        `<button data-tab="${key}" aria-current="${menu === key ? "page" : "false"}">${key === "team" ? art("team") : ""}${label}<span>${counts[key]}</span></button>`,
    )
    .join("");
  $("dirty").textContent = db !== savedDB ? " · 보유 목록 변경됨" : "";
  $("undo").disabled = !historyStack.length;
  $("backup").classList.toggle("primary", db !== savedDB);
}
function allowReplace() {
  return (
    !db || (!lib.draft && db === savedDB) || confirm("저장하지 않은 보유 목록 변경을 버리고 파일을 열까요?")
  );
}
function ready(raw, label, teams = []) {
  const next = parseProfile(raw, rules);
  stop();
  completedJobs.clear();
  lib.draft = false;
  menu = "team";
  teamGroups = teams;
  historyStack.length = 0;
  savedDB = next;
  $("includeKeys").checked = false;
  $("type").value = "0";
  $("query").value = "";
  rows = blank();
  indexInventory(next, label, teams);
  if (presets.length) presets[0].ids.forEach((id, i) => (rows[i].id = id));
  edit();
  render();
  inform("");
  if (!dolls.size) navigate("dolls");
}
function navigate(page) {
  if (active || !canLeaveDraft()) return;
  inform("");
  alertUser();
  menu = page;
  $("library").hidden = page === "team";
  $("editor").hidden = page !== "team" || !!current;
  $("results").hidden = page !== "team" || !current;
  if (page !== "team") startLibrary(page);
  renderNavigation();
  window.scrollTo(0, 0);
}
function setAccount(next, selection, msg, undo = false) {
  const reconciled = reconcile(next, rows);
  if (!undo) {
    historyStack.push({
      db,
      rows: structuredClone(rows),
      after: reconciled,
      keys: $("includeKeys").checked,
      menu,
      selected: lib.selected,
    });
    if (historyStack.length > 30) historyStack.shift();
  }
  const old = filled(),
    prior = old.filter((x) => x.weapon).length;
  rows = reconciled;
  const changed = old.length !== filled().length || prior !== filled().filter((x) => x.weapon).length;
  indexInventory(next, source, teamGroups);
  render();
  if (menu !== "team") {
    refreshLibrary(selection);
  } else edit();
  inform(msg + (changed && !undo ? " 편성에서 사용할 수 없는 항목을 해제했습니다." : ""));
}
function mergeKeys(raw) {
  if (!canLeaveDraft()) return;
  const book = readBook(raw, rules, db.book);
  setAccount({ ...db, book }, null, "공용키 수량을 불러왔습니다.");
  if (menu !== "keys") {
    navigate("keys");
    inform("공용키 수량을 불러왔습니다.");
  }
}
$("navList").onclick = (e) => {
  const b = e.target.closest("[data-tab]");
  if (b && b.dataset.tab !== menu) navigate(b.dataset.tab);
};
$("manageKeys").onclick = () => navigate("keys");
$("includeKeys").onchange = () => {
  current = null;
};
$("manual").onclick = () => {
  ready(
    { version: "gf2sim.owned.1", inventory: emptyInventory(rules), common: writeBook(defaultBook(rules)) },
    "직접 입력",
  );
};
$("backup").onclick = () => {
  if (lib.draft) {
    inform("먼저 편집창에서 변경을 적용하거나 보유 등록을 눌러 주세요.");
    return;
  }
  download("GF2Sim_보유목록_" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(backup(db)));
  savedDB = db;
  renderNavigation();
  inform("보유 파일을 내보냈습니다. 다음에는 불러오기로 이 파일을 선택하세요.");
};
$("undo").onclick = () => {
  if (!canLeaveDraft()) return;
  const last = historyStack.pop();
  if (!last) return;
  // Undo inventory effects without overwriting later lineup edits.
  const taken = new Set(rows.map((r) => r.weapon).filter(Boolean));
  rows = rows.map((r, i) => {
    const old = last.rows[i],
      after = last.after[i];
    if (
      r.id !== after.id ||
      r.weapon !== after.weapon ||
      !old.id ||
      (old.id === after.id && old.weapon === after.weapon)
    )
      return r;
    if (rows.some((v, j) => j !== i && v.id === old.id)) return r;
    return { ...old, weapon: taken.has(old.weapon) ? 0 : old.weapon };
  });
  if ($("includeKeys").disabled) $("includeKeys").checked = last.keys;

  setAccount(last.db, last.menu === menu ? last.selected : null, "직전 변경을 되돌렸습니다.", true);
};
$("keyPreset").onclick = () => {
  if (
    !canLeaveDraft() ||
    !confirm(
      "v8의 공개 예시 수량을 적용할까요? 원본 63개와 콜레다·벡터·샤이엔 탁본 각 1개로 현재 수량을 바꿉니다. 실보유 기록은 보유 저장으로 먼저 보관하세요.",
    )
  )
    return;
  try {
    const records = db.book.records.map((k) =>
      keyQuantity(k, [1079, 1044, 1070].includes(k.doll_id) ? 2 : 1),
    );
    setAccount(
      { ...db, book: checkBook({ ...db.book, records }) },
      lib.selected,
      "v8 예시 수량을 적용했습니다. 실제 수량과 대조하세요.",
    );
  } catch (e) {
    alertUser(e.message);
  }
};
$("keySave").onclick = () => {
  if (lib.draft) {
    inform("변경 적용 후 키 파일을 저장하세요.");
    return;
  }
  download("GF2Sim_공용키.json", JSON.stringify(writeBook(db.book), null, 2));
};
$("keyOpen").onclick = () => $("commonFile").click();
$("commonFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    check(file.size <= 16 * 1024 * 1024, "16MB 이하의 JSON을 선택하세요.");
    mergeKeys(JSON.parse((await file.text()).replace(/^\uFEFF/, "")));
  } catch (e) {
    alertUser(e instanceof SyntaxError ? "JSON 형식을 확인하세요." : e.message);
  }
};
window.addEventListener("beforeunload", (e) => {
  if (db && (lib.draft || db !== savedDB)) {
    e.preventDefault();
    e.returnValue = "";
  }
});
