"use strict";
const setName = (id) => inv.attachment_set_definitions.find((x) => x.id === id)?.name || "혼합";
const sub = (o) => o.label + " +" + o.value + (o.unit === "%" ? "%" : "");
const ability = (o) => o.name + " Lv." + o.level;
const formatOptions = (x) => x.options.map((o) => (o.skill_group_id ? ability(o) : sub(o))).join("  ·  ");
const wrapOptions = (x) =>
  x.options.map((o) => `<span>${o.skill_group_id ? ability(o) : sub(o)}</span>`).join("");
function showResults({ team, gear, patterns }) {
  const n = team.length,
    w = gear.filter((x) => x.w).length,
    p = gear.flatMap((x) => x.p).filter(Boolean).length,
    g = patterns.flatMap((x) => x.ids).filter(Boolean).length;
  const warnings = [],
    party = new Map();
  for (const plan of patterns)
    for (const e of plan.effects)
      if (plan.shared.includes(e.id)) {
        if (!party.has(e.id) || party.get(e.id).effective < e.effective)
          party.set(e.id, { ...e, owner: plan.id });
      }
  current = { team, gear, patterns, party };
  const shortages = {};
  gear.forEach((r, i) => {
    const c = group(r.id);
    const miss = (key) => (shortages[key] = (shortages[key] || 0) + 1);
    if (!r.w) miss(c.name + " 무기");
    else
      r.p.forEach((id, k) => {
        if (!id) miss(c.name + " " + c.labels[k]);
      });
    patterns[i].ids.forEach((x, j) => {
      if (!x) miss(roles[cores.get(r.id).allowed_slot_types[j]] + " 성장 데이터");
    });
  });
  for (const [type, count] of Object.entries(shortages)) warnings.push(type + " " + count + "개");
  $("totals").innerHTML =
    `<b>${n}인 편성</b> <span>무기 ${w}/${n} · 파츠 ${p}/${4 * n} · 성장 데이터 ${g}/${6 * n}${gear[0].common ? " · 공용키 " + gear.flatMap((r) => r.common).length : ""}</span><small>인형을 누르면 장착할 옵션이 표시됩니다.</small>`;
  $("warnings").hidden = !warnings.length;
  $("warnings").textContent = "보유 수량이 부족해 해당 칸을 비웠습니다. " + warnings.join(", ");
  $("overview").innerHTML =
    `<div class="ov labels"><span>인형</span><span>장착 무기</span><span>파츠 세트</span><span>코어 활성</span></div>` +
    gear
      .map((r, i) => {
        const pat = patterns[i],
          num = r.p.filter(Boolean).length;
        return `<button class="ov" data-detail="${i}" aria-pressed="false">
      <b>${name(r.id)}</b><span class="ow"><span>${weapons.get(r.w)?.name || "보유 무기 없음"}</span>
      <small class="${r.fixed ? "fixed" : "auto"}">${r.fixed ? art("pin") + "지정" : r.w ? "추천" : ""}</small></span>
      <span>${r.w ? setName(r.set) : "장착 불가"}${num < 4 ? ` <small class="warn">${num}/4</small>` : ""}</span>
      <span class="gatecount"><span class="bars" aria-hidden="true">${pat.active.map((v) => `<i class="${v ? "on" : ""}"></i>`).join("")}</span>${pat.count}/6</span></button>`;
      })
      .join("");
  if (party.size)
    $("overview").insertAdjacentHTML(
      "beforeend",
      `<div class="coops"><b>파티 협동</b> ${[...party.values()].map((e) => `<span>${e.name} Lv.${e.effective} · ${name(e.owner)}</span>`).join("")}</div>`,
    );
  $("editor").hidden = true;
  $("results").hidden = false;
  focusMember(0);
  $("resTitle").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const keyTitle = (k) => KeyName(k) + " · " + k.name + " (" + (k.copy ? "탁본 " + k.copy : "원본") + ")";
function commonDescription(k) {
  const ref = db.book.records.find((p) => p.skill_id === k.skill_id);
  if (ref.source !== "edited") return ref.description;
  return (
    "직접 수정 · " +
    (k.effects
      .filter((e) => !e.stat.startsWith("panel"))
      .map(
        (e) =>
          scopeNames[e.scope] +
          " " +
          keyRules.stats[e.stat] +
          " " +
          e.value +
          "% (" +
          conditionLabel(e.when) +
          ")",
      )
      .join(", ") || "기본 능력치만 적용")
  );
}
function commonSheet(row) {
  if (!row.common) return "";
  return `<section class="panel sheet keyResults"><h4>공용키 <small>${row.common.length} / 3 · 최대 진화 가정</small></h4>
    <ol>${
      row.common
        .map(
          (k) => `<li class="piece"><b>${esc(keyTitle(k))}</b>
      <div class="opts">${keyLines(k)}</div><small>${esc(commonDescription(k))}</small>
      <small class="uid">ID ${esc(k.uid)}</small></li>`,
        )
        .join("") || "<li>배분된 공용키가 없습니다.</li>"
    }</ol></section>`;
}
function focusMember(i) {
  const { gear, patterns, party } = current,
    r = gear[i],
    id = r.id,
    c = cores.get(id),
    groupInfo = group(id),
    plan = patterns[i],
    w = weapons.get(r.w);
  document
    .querySelectorAll("[data-detail]")
    .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.detail === i));
  const pct = (x) => Math.round(x * 100) + "%",
    m = r.profile;
  const summary = [
    m.area || m.single ? "본체 단일 " + pct(m.single) + " · 범위 " + pct(m.area) : "",
    m.out ? "턴 외 " + pct(m.out) : "",
    m.summon ? "소환 " + pct(m.summon) : "",
    m.hp ? "체력 계수 " + pct(m.hp) : "",
  ].filter(Boolean);
  const set = inv.attachment_set_definitions.find((x) => x.id === r.set);
  const showPiece = (item, slot, meta, isPart = false) => `<li class="piece">
   <div class="pieceLine">${slot}<b>${item ? item.name.replace(/^【[^】]+】/, "") : "빈칸"}</b><small>${meta}</small></div>
   ${item ? `<div class="opts">${wrapOptions(item)}</div><small class="uid">ID ${item.instance_id}</small>` : `<span class="warn">${!w && isPart ? "장착할 무기가 없습니다" : "남은 보유품이 없습니다"}</span>`}</li>`;
  const gates = c.milestones
    .map((a, j) => {
      const on = plan.active[j],
        locked = a.required_core_level > plan.level;
      const gap = Object.entries(a.required_points)
        .filter(([k, num]) => num > plan.points[k])
        .map(([k, num]) => roles[k] + " " + (num - plan.points[k]));
      return `<li><b>${a.name}</b> <small class="${on ? "auto" : ""}">${on ? "활성" : locked ? "Lv." + a.required_core_level + " 필요" : gap.join(" · ") + " 부족"}</small><div>${esc(a.description_plain)}</div></li>`;
    })
    .join("");
  const effects = plan.effects
    .slice()
    .sort((a, b) => b.effective - a.effective)
    .map((e) => {
      const extra = e.raw > e.effective ? " · 상한 초과 " + (e.raw - e.effective) : "";
      const other =
        party.has(e.id) && party.get(e.id).owner !== id
          ? " · " + name(party.get(e.id).owner) + " 효과 적용"
          : "";
      return `<li><b>${e.name} Lv.${e.effective}</b><small>${extra}${other}</small><div>${esc(e.description)}</div></li>`;
    })
    .join("");
  $("focus").innerHTML = `<div class="between focushead">
    <h3>${name(id)} <small>${groupInfo.name} · ${dolls.get(id).fortification}돌파</small></h3>
    <div class="actions"><label class="ids"><input type="checkbox" id="showIds" ${document.body.classList.contains("idsOn") ? "checked" : ""}>개체 ID 보기</label>
    ${gear.length > 1 ? `<button class="next" id="next" aria-label="다음 인형 ${name(gear[(i + 1) % gear.length].id)}">다음 인형 ${art("go")}</button>` : ""}</div>
   </div>
   <p class="profile">공격 표본 비중　${summary.join(" · ") || "본체 공격 표본 없음"}</p>
   <div class="pair">
    <section class="panel sheet"><h4>무기와 파츠 <small>${r.fixed ? "직접 지정" : "자동 추천"}</small></h4>
     <div class="choice"><b>${weaponLabel(w)}</b> <span>${w ? setName(r.set) : ""}</span>${w ? `<small class="uid">ID ${r.w}</small>` : ""}</div>
     ${w ? `<details class="weaponNotes"><summary>무기 발동 조건 · 7턴</summary><ul>${r.weaponNotes.map((lines, k) => `<li><b>${k ? "안정 유지" : "안정 붕괴"}</b>${lines.map((line) => `<div>${esc(line)}</div>`).join("")}</li>`).join("")}</ul></details>` : ""}
     <ol>${r.p.map((x, j) => showPiece(parts.get(x), `<span class="slot">${groupInfo.labels[j]}</span>`, parts.get(x)?.set_effect.name || "", true)).join("")}</ol>
     ${set ? `<div class="set"><b>${set.name} · 3세트</b><p>${esc(set.description.replace(/<[^>]*>/g, ""))}</p></div>` : w ? '<div class="set">같은 세트 3개가 모이지 않아 세트 효과 없이 개별 옵션만 적용합니다.</div>' : ""}
    </section>
    <section class="panel sheet"><h4>리몰딩 패턴 <small>Lv.${plan.level} · ${plan.count}/6 활성</small></h4>
     <div class="choice points">${Object.entries(plan.points)
       .map(([k, v]) => iconRole(+k, roles[k] + " " + v))
       .join("")}</div>
     <ol>${plan.ids.map((x, j) => showPiece(growth.get(x), iconRole(c.allowed_slot_types[j], j + 1 + " · " + roles[c.allowed_slot_types[j]]), growth.has(x) ? growth.get(x).point_cost + "pt" : "")).join("")}</ol>
     <details><summary>합산 옵션과 상한</summary><ul>${effects || "<li>적용할 옵션이 없습니다.</li>"}</ul></details>
     <details><summary>코어 단계와 부족한 포인트</summary><ul>${gates}</ul></details>
    </section>
   </div>${commonSheet(r)}`;
  if ($("next"))
    $("next").onclick = () => {
      focusMember((i + 1) % gear.length);
      $("next").focus({ preventScroll: true });
      $("focus").scrollIntoView({ block: "start" });
    };
  $("showIds").onchange = (e) => document.body.classList.toggle("idsOn", e.target.checked);
}
$("overview").onclick = (e) => {
  const b = e.target.closest("[data-detail]");
  if (!b) return;
  focusMember(+b.dataset.detail);
  if (innerWidth < 760) $("focus").scrollIntoView({ block: "start" });
};
function sheet() {
  const { team, gear, patterns, party } = current;
  return {
    ...pack(),
    conditions: `흙먼지 · 파티 피해만 비교 · 티폰 7턴 · 제자리 · 방어 ${bossInputs().def} · 서클과 추가 지원 없음 · 디버프 ${bossInputs().debuffCount}개 · 붕괴 ${bossInputs().broken}% · 유지 시 안정 ${bossInputs().full ? "최대" : "일부 소모"} · 보스 체력 ${bossInputs().hpPercent}% · 신앙의 빛줄기 공격 상승Ⅱ ${bossInputs().groupHeal ? "결전기 포함" : "단일 치료만"} · 스테츠킨 ${bossInputs().focusBuff ? "기본 공격력 1위" : "균등"}`,
    cooperation: [...party.values()],
    results: team.map(({ id }, i) => {
      const w = weapons.get(gear[i].w),
        pat = patterns[i];
      return {
        id,
        name: name(id),
        fixed: gear[i].fixed,
        weaponNotes: gear[i].weaponNotes,
        common: gear[i].common,
        weapon: w || null,
        parts: gear[i].p.map((x) => parts.get(x) || null),
        set: gear[i].w ? setName(gear[i].set) : null,
        remolding: {
          ...pat,
          items: pat.ids.map((x) => growth.get(x) || null),
          milestones: cores
            .get(id)
            .milestones.filter((_, k) => pat.active[k])
            .map((m) => m.name),
        },
      };
    }),
  };
}
$("exportJson").onclick = () => download(fileName() + "_추천.json", JSON.stringify(sheet(), null, 2));
$("export").onclick = () => {
  const d = sheet(),
    lines = [
      "GF2Sim  /  " +
        d.source +
        "  /  " +
        (d.source === "예시 데이터" ? "가상 재고" : d.snapshot.slice(0, 10)),
      d.conditions,
      (d.includeCommon ? "공용키 최대 진화 가정. " : "공용키 제외. ") +
        "고유키·도약키·호감도 제외. 실제 장착은 게임에서 진행하세요.",
      "협동  " +
        d.cooperation.map((e) => e.name + " Lv." + e.effective + " (" + name(e.owner) + ")").join(", "),
    ];
  for (const [i, r] of d.results.entries()) {
    const g = r.remolding,
      c = cores.get(r.id);
    lines.push(
      "",
      "[" + pad(i + 1) + "] " + r.name + "  " + dolls.get(r.id).fortification + "돌파",
      (r.fixed ? "지정 무기  " : "추천 무기  ") + weaponLabel(r.weapon) + "  " + (r.set || ""),
    );
    for (const [k, notes] of r.weaponNotes.entries())
      lines.push("  " + (k ? "안정 유지" : "안정 붕괴") + "  " + notes.join(" · "));
    const info = (x) => (x ? x.name + "  " + formatOptions(x) + "  #" + x.instance_id : "빈칸");
    r.parts.forEach((x, k) =>
      lines.push("  " + group(r.id).labels[k] + "  " + (x ? x.set_effect.name + "  " : "") + info(x)),
    );
    if (r.common)
      lines.push("공용키  " + (r.common.map((k) => keyTitle(k) + " #" + k.uid).join(", ") || "배분 없음"));
    lines.push("리몰딩 Lv." + g.level + "   코어 " + g.count + "/6  " + g.milestones.join(" · "));
    g.items.forEach((x, k) =>
      lines.push("  " + (k + 1) + " " + roles[c.allowed_slot_types[k]] + "  " + info(x)),
    );
    lines.push(
      "  합산  " +
        g.effects
          .map(
            (e) =>
              e.name +
              " Lv." +
              e.effective +
              (e.raw > e.effective ? " (상한 초과 " + (e.raw - e.effective) + ")" : ""),
          )
          .join(", "),
    );
  }
  download(fileName() + "_장착표.txt", "\uFEFF" + lines.join("\r\n"), "text/plain;charset=UTF-8");
};
