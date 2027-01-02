"use strict";
// A one-entry cache per solver uses immutable array identity. Only completed jobs
// can be reused. Changing weapons, keys or pins leaves the pattern result valid.
const completedJobs = new Map();
function identity(kind, team) {
  const ids = team.map((x) => x.id).join(",");
  if (kind === "patterns") return [inv.dolls, inv.growth_data, ids];
  return [
    inv.dolls,
    inv.weapons,
    inv.attachments,
    JSON.stringify(bossInputs()),
    ids,
    team.map((x) => x.weapon).join(","),
    $("includeKeys").checked ? db.book : null,
  ];
}
function lockEditor(locked) {
  for (const el of document.querySelectorAll(
    "#editor .sectionTop,#lineup,#presets,#rosterPanel,#change,#tabs,#backup,.keySetting,.battleSetting",
  ))
    el.inert = locked;
}
function stop() {
  if (active) {
    active.jobs.forEach((j) => j.terminate());
    URL.revokeObjectURL(active.url);
    active = null;
  }
  $("loading").hidden = true;
  $("summary").parentElement.hidden = false;
  lockEditor(false);
}
function calculate() {
  if (active) return;
  try {
    const team = filled();
    verifyTeam(db, team);
    alertUser();
    const url = URL.createObjectURL(new Blob([$("workers").textContent], { type: "text/javascript" }));
    const task = (active = { url, jobs: [], team, ratio: { gear: 0, patterns: 0 } });
    $("loading").hidden = false;
    $("summary").parentElement.hidden = true;
    lockEditor(true);
    $("phase").textContent = "장비와 리몰딩 계산 준비 중";
    $("progress").value = 0;
    const fail = (msg) => {
      if (task === active) {
        stop();
        alertUser(msg);
      }
    };
    const finish = () => {
      if (task !== active || !task.gear || !task.patterns) return;
      stop();
      try {
        showResults(task);
        renderNavigation();
      } catch (e) {
        edit();
        alertUser(e.message);
      }
    };
    for (const kind of ["gear", "patterns"]) {
      const keys = identity(kind, team),
        cached = completedJobs.get(kind);
      if (cached && keys.every((k, i) => k === cached.keys[i])) {
        task[kind] = cached.result;
        task.ratio[kind] = 1;
        continue;
      }
      const w = new Worker(url);
      task.jobs.push(w);
      w.onerror = (e) => fail(e.message || "브라우저에서 계산을 실행할 수 없습니다.");
      w.onmessage = ({ data: r }) => {
        if (active !== task) return;
        if (r.error) {
          fail(r.error);
          return;
        }
        task.ratio[kind] = r.result ? 1 : Math.max(task.ratio[kind], r.ratio || 0);
        $("progress").value = (task.ratio.gear + task.ratio.patterns) / 2;
        if (r.phase) $("phase").textContent = (kind === "gear" ? "장비" : "리몰딩") + " · " + r.phase;
        if (!r.result) return;
        task[kind] = r.result;
        w.terminate();
        completedJobs.set(kind, { keys, result: r.result });
        finish();
      };
      // Each worker only receives its own inventory. Pins never enter the pattern solver.
      const patterns = kind === "patterns";
      const inventory = patterns ? { ...inv, weapons: [], attachments: [] } : { ...inv, growth_data: [] };
      const includeCommon = !patterns && $("includeKeys").checked;
      w.postMessage({
        kind,
        db: {
          ...db,
          inventory,
          boss: patterns ? undefined : bossInputs(),
          includeCommon,
          book: includeCommon ? db.book : null,
        },
        team: patterns ? team.map(({ id }) => ({ id, weapon: 0 })) : team,
      });
    }
    finish();
  } catch (e) {
    stop();
    alertUser(e.message);
  }
}
$("cancel").onclick = () => {
  stop();
  $("calculate").focus();
};
$("calculate").onclick = calculate;
$("edit").onclick = edit;
