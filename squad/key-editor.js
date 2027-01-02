"use strict";
// Keep v8's maximum panel values fixed. Only additional effects are editable.
function conditionLabel(expr) {
  return expr
    .split("|")
    .map((group) =>
      group
        .split("+")
        .map((k) => keyRules.flags[k])
        .join(" 및 "),
    )
    .join(" 또는 ");
}
function effectEditor(k) {
  const form = $("effectEditor");
  const options = (map, value) =>
    Object.entries(map)
      .map(([id, name]) => option(id, name, id === value))
      .join("");
  const stats = Object.fromEntries(Object.entries(keyRules.stats).filter(([s]) => !s.startsWith("panel")));
  function add(e = keyRules.eff("dmg", 0)) {
    const row = document.createElement("div");
    row.className = "effectRow";
    row.dataset.group = e.group;
    const flags = Object.hasOwn(keyRules.flags, e.when)
      ? keyRules.flags
      : { [e.when]: conditionLabel(e.when), ...keyRules.flags };
    row.innerHTML = `<div class="optionRow"><label>능력치<select>${options(stats, e.stat)}</select></label>
      <label>수치 (%)<input type="number" step="any" min="-1000" max="1000" value="${e.value}" required></label></div>
      <label>적용 대상<select>${options(scopeNames, e.scope)}</select></label>
      <label>발동 조건<select>${options(flags, e.when)}</select></label>
      <button type="button" class="plain">이 효과 삭제</button>`;
    row.querySelector("button").onclick = () => {
      row.remove();
      lib.draft = true;
    };
    form.append(row);
  }
  const load = (key) => {
    form.replaceChildren();
    key.effects.filter((e) => !e.stat.startsWith("panel")).forEach(add);
  };
  load(k);
  $("effectAdd").onclick = () => {
    if (form.children.length >= 24) {
      inform("추가 효과는 최대 24개입니다.");
      return;
    }
    add();
    lib.draft = true;
  };
  $("effectReset").onclick = () => {
    load(rules.reference.keys.find((d) => d.skill_id === k.skill_id));
    lib.draft = true;
  };
}
function readKeyForm(k) {
  const effects = Array.from($("effectEditor").children, (row) => {
    const [stat, scope, when] = row.querySelectorAll("select");
    return keyRules.eff(
      stat.value,
      row.querySelector("input").valueAsNumber,
      when.value,
      scope.value,
      row.dataset.group,
    );
  });
  const { skill_id, instances } = keyQuantity(k, +$("copies").value);
  return readBook([{ skill_id, instances, effects }], rules, db.book);
}
