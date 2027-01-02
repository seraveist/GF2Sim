"use strict";
// Gunsmoke stage 80023 and its variants end on the seventh enemy turn.
// The action samples are weights. Replay their trigger order separately so
// each sample keeps the same total weight, including rows with repeated hits.
function createWeaponModel(catalog, R, enabled) {
  const turns = 7;
  const mark = {
    // [camp, conditional 2.5% requirement, also requires matching camp]
    // The rule comes from both the buff AND the triggered skill's conditions.
    10233: [1005, "coagulation", true],
    10333: [1003, "stun", true],
    10343: [1004, "coagulation", true],
    10373: [1005, "hurt", true],
    10393: [1005, "immobilized", true],
    10403: [1003, "large", true],
    10423: [1006, "volt", true],
    10433: [1009, "armor"],
    10443: [1006, "burn", true],
    10473: [1009, "hydro"],
    10483: [1009, "burn", true],
    10493: [1016, "acid"],
    10513: [1008, "acid", true],
    10523: [1006, "acid", true],
    10543: [1009, "armor"],
    10603: [1003, "acid"],
    10613: [1010, "armor"],
    10623: [1012, "burn"],
    10643: [1003, "hydro"],
    10653: [1010, "freeze"],
    10663: [1010, "armor"],
    10693: [1002, "burn"],
    10733: [1002, "volt"],
    10743: [1011, "debuff"],
    10753: [1004, "acid"],
    10783: [1004, "acid"],
    10793: [1004, "hydro"],
    11016: [1004, "noEnemyBuff", true],
    11020: [1001, "freeSkill", true],
    11038: [1002, "fullStability", true],
    11044: [1002, "open", true],
    11047: [1001, "costSkill", true],
    11053: [1003, "always", true],
  };
  function imprint(w, b, camp = 1018) {
    const t = w.template_id,
      row = mark[t];
    if (!row || catalog.weps[t]?.d !== b.id)
      return { effects: [], reason: row ? "전용 인형이 달라 각인 제외" : "각인 없음" };
    if (b.imprint) return { effects: [R.eff("dmg", 2.5 * b.imprint)], reason: "수동 각인" };
    if (!b.autoBuild) return { effects: [], reason: "자동 판정 꺼짐" };
    const [required, condition, gated] = row,
      match = camp === required;
    const effects = match ? [R.eff("dmg", 2.5)] : [];
    if (match || !gated) effects.push(t === 11053 ? R.eff("cd", 5) : R.eff("dmg", 2.5, condition));
    return {
      effects,
      reason:
        !match && gated
          ? "세력 불일치로 각인 제외"
          : (match ? "세력 일치 +2.5% · " : "") +
            (t === 11053 ? "치명피해 +5%" : R.flags[condition] + " 조건에서 피해 +2.5%"),
    };
  }
  // GunData -> PropertyData stability and BattleSkillData fixed costs
  // [native stability, first skill, second skill, ultimate]. Variable costs
  // and passive resource sinks are handled separately.
  const resources = {
    1001: [8, 0, 0, 4],
    1008: [9, 0, 0, 3],
    1009: [10, 0, 0, 2],
    1013: [10, 0, 0, 0],
    1015: [8, 0, 1, 4],
    1017: [12, 1, 0, 4],
    1021: [9, 0, 0, 6],
    1022: [9, 0, 0, 3],
    1023: [10, 0, 3, 0],
    1024: [10, 2, 3, 0],
    1025: [9, 0, 0, 0],
    1026: [10, 0, 0, 3],
    1027: [9, 0, 0, 3],
    1028: [10, 0, 0, 6],
    1029: [12, 2, 0, 5],
    1032: [8, 1, 4, 0],
    1033: [9, 1, 1, 4],
    1034: [9, 2, 0, 0],
    1035: [10, 0, 0, 0],
    1036: [10, 2, 2, 0],
    1037: [8, 0, 3, 0],
    1038: [9, 0, 0, 4],
    1039: [10, 0, 1, 5],
    1040: [9, 2, 4, 0],
    1041: [9, 2, 0, 4],
    1042: [12, 3, 0, 0],
    1043: [8, 1, 0, 0],
    1044: [10, 0, 0, 0],
    1045: [8, 1, 0, 4],
    1047: [10, 0, 0, 0],
    1048: [8, 2, 0, 0],
    1049: [8, 2, 0, 3],
    1050: [8, 0, 0, 6],
    1051: [10, 0, 3, 0],
    1052: [10, 3, 3, 0],
    1053: [12, 0, 0, 6],
    1054: [10, 1, 0, 0],
    1055: [9, 0, 0, 3],
    1056: [9, 0, 0, 6],
    1057: [9, 0, 0, 4],
    1058: [9, 0, 0, 0],
    1059: [9, 0, 4, 0],
    1060: [9, 0, 6, 0],
    1061: [10, 0, 0, 6],
    1062: [9, 0, 0, 6],
    1063: [12, 0, 4, 0],
    1064: [10, 0, 0, 0],
    1065: [10, 0, 1, 1],
    1066: [12, 0, 0, 0],
    1067: [12, 0, 4, 0],
    1068: [8, 3, 2, 0],
    1069: [10, 0, 0, 6],
    1070: [9, 0, 0, 4],
    1071: [10, 3, 0, 0],
    1072: [9, 0, 0, 0],
    1073: [9, 0, 0, 0],
    1074: [9, 0, 0, 0],
    1075: [9, 0, 0, 1],
    1076: [9, 0, 0, 4],
    1077: [9, 0, 2, 0],
    1078: [9, 0, 0, 3],
    1079: [8, 0, 3, 0],
    1080: [10, 4, 4, 0],
  };
  function cost(b, a) {
    if (a.summon || a.fixed || !a.skillIndex) return 0;
    if (a.cost != null) return a.cost;
    if (b.id === 1048 && a.skillIndex === 3)
      return Math.min(
        6,
        b.actions.filter((x) => enabled(b, x) && x.mode === "support").reduce((n, x) => n + x.count, 0),
      );
    return resources[b.id]?.[a.skillIndex] || 0;
  }
  const direct = (a) => !a.summon && !a.fixed;
  const active = (a) => direct(a) && ["basic", "active", "ult"].includes(a.mode);
  const skill = (a) => active(a) && a.mode !== "basic";
  // End of an extra action, skill or move, never a kill. The move may be
  // skipped in stationary play; only count an explicit follow-up in that case.
  function again(b, a) {
    if (!active(a)) return false;
    if (a.extraAction || a.reactionEnd) return true;
    if (!b.move && a.extraMoveOnly) return false;
    return (
      (b.id === 1076 && a.skillIndex === 1 && a.el === 2) ||
      (b.id === 1076 && a.skillIndex === 2) ||
      (b.id === 1032 && a.skillIndex === 2) ||
      (b.id === 1065 && a.skillIndex === 2 && b.flags.includes("repeat")) ||
      (b.id === 1048 && a.skillIndex === 2) ||
      (b.id === 1055 && a.skillIndex === 2) ||
      (b.move > 0 && [1052, 1066, 1078].includes(b.id) && a.skillIndex === 3)
    );
  }
  function cycle(b, actions) {
    // A cast with multiple hits still occupies one place in the rotation.
    // Extra casts and follow-ups share the round of their parent.
    const slots = [];
    let step = -1;
    for (const a of actions) {
      if (
        active(a) &&
        a.skillIndex != null &&
        !a.extraAction &&
        !a.chain &&
        !a.linked &&
        !(b.id === 1048 && a.skillIndex === 3) &&
        !(b.id === 1076 && a.skillIndex === 0)
      )
        step++;
      slots.push(Math.max(0, step));
    }
    return { slots, period: Math.max(b.id === 1025 ? 2 : 1, step + 1) };
  }
  const rankSteps = (w) => {
    const r = w.rank_display - 1;
    switch (w.template_id) {
      case 10523:
        return [5, 1, 2 + 0.4 * r];
      case 10483:
        return [5, 1, 2 + r];
      case 11038:
        return [[5, 5, 6, 7, 8, 8][r], [1, 1, 2, 2, 2, 3][r], r === 0 ? 4 : 5];
      case 10403:
        return [3, 1, 10];
      case 10452:
      case 10512:
        return [2, 1, 5 + r];
      case 10543:
        return [5 + r, 1, 4];
      case 10412:
        return [[5, 4, 4, 4, 2, 2][r], 1, [2, 3, 4, 5, 10, 10][r]];
      case 11044:
        return [[2, 2, 3, 3, 4, 4][r], r === 5 ? 2 : 1, [10, 15, 15, 15, 20, 20][r]];
    }
    return [0, 0, 0];
  };
  const procFlags = {
    10343: "trigger",
    10362: "granted+attackGranted",
    10603: "noHit",
    10623: "rapid",
    10743: "noHit",
    10513: "priorBasic",
    11020: "trigger",
    11023: "guardedProc",
    11026: "trigger",
    11031: "trigger",
    11037: "actAgain",
    11040: "granted",
    11043: "touched",
    11046: "healed",
    11049: "applied",
    11052: "extraMove",
  };
  function defenseTag(b, a, enemy) {
    return (
      a.down > 0 ||
      (b.id === 1043 && [1, 2].includes(a.skillIndex)) ||
      (b.id === 1026 &&
        ((a.skillIndex === 1 && enemy.broken) ||
          (a.skillIndex === 2 && a.count > 1) ||
          (a.skillIndex === 3 && enemy.flags.includes("armor"))))
    );
  }
  const cached = new WeakMap();
  function plan(w, b, enemy) {
    if (!w) return null;
    if (!b.autoBuild)
      return { effects: R.weaponEffects(w, b), rows: [], stack: null, im: imprint(w, b, enemy.camp) };
    const t = w.template_id,
      r = w.rank_display - 1;
    const actions = b.actions.filter((a) => enabled(b, a));
    const { slots, period } = cycle(b, actions);
    const [cap, gain, unit] = rankSteps(w);
    const tag = procFlags[t];
    const remove = new Set(tag?.split("+") || []);
    const effects = R.weaponEffects(w, { ...b, stacks: 0, previous: 0 }).filter(
      (e) =>
        !e.when.split("+").some((f) => remove.has(f)) &&
        !(
          enemy.longFight &&
          [10001, 10005, 10342, 10373, 10473, 10493, 11047].includes(t) &&
          /hpThreshold|lessHP|brand|allySkill|steady/.test(e.when)
        ),
    );
    const flags = new Set([...b.flags, ...enemy.flags]);
    const im = imprint(w, b, enemy.camp);
    const rows = actions.map(() => ({ effects: [], uses: 0, events: 0, load: 0, peak: 0 }));
    const length = enemy.rounds ?? turns;
    let stacks = Math.min(cap, b.stacks || 0),
      meter = 0,
      charged = false,
      rapid = false;
    let priorBasic = false,
      armorApplied = false,
      grant = false,
      extraMove = false;
    const selfSupports = actions.reduce((n, a) => n + (direct(a) && a.mode === "support" ? a.count : 0), 0);
    const allies = Math.max(0, (b.partySupports || 0) - selfSupports);
    for (let turn = 0; turn < length; turn++) {
      const s = turn % period;
      let fire = 0,
        grantedNow = false;
      const opener = s === 0 && flags.has("noHit");
      let extra = opener && [1054, 1066, 1074, 1078, 1079].includes(b.id);
      let extraFromOpener = extra;
      const received = s === 0 ? (flags.has("buffs") ? 2 : flags.has("touched") ? 1 : 0) : 0;
      const increase = (n) => {
        stacks = Math.min(cap, stacks + n * gain);
      };
      if (t === 11044) increase(received);
      if (t === 10403 && turn > 0 && s === 0) increase(allies);
      if (s === 0 && (b.allyBuffs > 0 || flags.has("granted"))) {
        grant = true;
        if (t === 10543) increase(b.allyBuffs || 1);
      }
      if (t === 10603 && opener) charged = true;
      if (t === 11046 && !enemy.longFight && flags.has("healed") && s === 0) charged = true;
      // OTs-14 checks grants by the wearer, not simply having the buff.
      if (t === 11023 && s === 0) meter += b.guardGrants || 0;
      if (t === 11052 && flags.has("extraMove") && s === 0 && turn > 0) extraMove = true;
      for (const [i, a] of actions.entries()) {
        if (slots[i] !== s || !direct(a) || (turn > 0 && a.openerOnly)) continue;
        const row = rows[i],
          cast = active(a),
          special = skill(a),
          spent = cost(b, a);
        // a.count on these rows represents multiple damage instances of one cast.
        const grouped =
          a.chain || (b.id === 1076 && a.skillIndex === 3) || (b.id === 1078 && a.skillIndex === 1);
        for (let h = 0; h < a.count; h++) {
          const first = !grouped || h === 0,
            end = !grouped || h === a.count - 1;
          row.uses++;
          function add(stat, value, why) {
            if (!value) return;
            let e = row.effects.find((e) => e.stat === stat && e.why === why);
            if (!e) row.effects.push((e = { stat, value: 0, why }));
            e.value += value;
          }
          const trigger = (stat, n, why) => {
            row.events++;
            add(stat, n, why);
          };
          const track = (stat) => {
            row.load += stacks;
            row.peak = Math.max(row.peak, stacks);
            row.samples = (row.samples || 0) + 1;
            if (stacks === cap) row.capped = (row.capped || 0) + 1;
            if (stacks > 0) trigger(stat, unit * stacks, "중첩");
          };

          switch (t) {
            case 10523:
              track("dmg");
              if (a.el === 3) increase(1);
              break;
            case 10483:
              if (a.el === 1) {
                track("dmg");
                increase(1);
              }
              break;
            case 11038:
              if (special) track("dmg");
              if (end && cast && (again(b, a) || extraFromOpener)) increase(1);
              break;
            case 10743:
              if (!a.openerOnly && (opener || a.flags.includes("noHit")))
                trigger("atk", 10 + 2 * r, "비피해 스킬과 같은 턴");
              break;
            case 10513:
              if (priorBasic && a.el === 3) trigger("dmg", 15 + 4 * r, "일반공격 후 산성");
              if (a.mode === "basic") priorBasic = true;
              break;
            case 10403:
              if (cast) {
                track("cr");
                if (end) stacks = 0;
              }
              if (a.mode === "support") increase(1);
              break;
            case 11044:
              if (a.mode === "support") {
                track("dmg");
                stacks = 0;
              }
              break;
            case 10452:
            case 10512:
              track("dmg");
              if (flags.has(t === 10452 ? "volt" : "acid")) increase(1);
              break;
            case 10543:
              if (cast && a.el === 6) track("ignore");
              break;
            case 10412: {
              track("dmg");
              if (first) meter += spent;
              const divisor = r === 5 ? 1 : 2;
              increase(Math.floor(meter / divisor));
              meter %= divisor;
              break;
            }
            case 10343:
              if (cast && charged) {
                trigger("dmg", 10 + 2 * r, "턴 외 피해 후");
                if (end) charged = false;
              }
              if (!cast && ++meter >= [4, 4, 3, 3, 2, 2][r]) {
                meter = 0;
                charged = true;
              }
              break;
            case 10623:
              if (a.el === 1) {
                if (rapid) trigger("dmg", 10 + r, "전 턴 연소 3회");
                fire++;
              }
              break;
            case 10603:
              if (charged) {
                trigger("cd", 15 + 3 * r, "비피해 스킬 후");
                if (end) charged = false;
              }
              break;
            case 11020:
            case 11026: {
              if (charged && special) {
                const v =
                  t === 11020
                    ? [10, 15, 20, 20, 20, 20][r] + (a.aoe ? [10, 10, 10, 15, 20, 20][r] : 0)
                    : 10 + 2 * r;
                trigger("dmg", v, "명중 후 다음 스킬");
                if (end) charged = false;
              }
              if (end) {
                if (t === 11020 && ++meter >= (r >= 4 ? 2 : 3)) {
                  meter = 0;
                  charged = true;
                }
                if (t === 11026 && r === 5) charged = true; // one target in this encounter
              }
              break;
            }
            case 11031:
              if (charged && special && !a.aoe) {
                trigger("dmg", 10 + 2 * r, "지수 3점 후");
                if (end) charged = false;
              }
              if (end) {
                meter += spent;
                if (meter >= 3) {
                  charged = true;
                  meter %= 3;
                }
              }
              break;
            case 11037:
              if ((extra || a.extraAction) && special && !a.aoe) trigger("dmg", 10 + 2 * r, "재행동");
              break;
            case 11023:
              if (special && meter >= [4, 3, 3, 3, 2, 1][r]) {
                trigger("dmg", [10, 12, 15, 18, 20, 20][r], "엄호 누적");
                if (end) meter = 0;
              }
              break;
            case 10362:
            case 11040:
              if (special && grant) {
                trigger(
                  "dmg",
                  t === 11040 ? 10 + 2 * r : 5 + 2 * r + (flags.has("attackGranted") ? 5 : 0),
                  "버프 부여 후",
                );
                if (end) grant = false;
              }
              break;
            case 11043:
              if (received > 0) trigger("dmg", 10 + 2 * r, "버프 수령 후 다음 행동 전");
              break;
            case 11046:
              if (special && charged) {
                const hp = b.hpPercent ?? (flags.has("healthy") ? 100 : null);
                const high = r === 0 ? hp === 100 : hp > 100 - 10 * r;
                trigger("dmg", (r === 5 ? 10 : 5) + (high ? 5 + r : 0), "치료 후");
                if (end) charged = false;
              }
              break;
            case 11049:
              if (special && charged) {
                trigger("dmg", (r < 3 ? 5 : 10) + (armorApplied ? 5 + r : 0), "직접 디버프 후");
                if (end) {
                  charged = false;
                  armorApplied = false;
                }
              }
              if (
                end &&
                !grantedNow &&
                (a.down > 0 ||
                  a.flags.includes("applied") ||
                  defenseTag(b, a, enemy) ||
                  catalog.data[b.id].actions[a.skillIndex]?.tags.includes("Debuff"))
              ) {
                charged = true;
                armorApplied = defenseTag(b, a, enemy);
                grantedNow = true;
              }
              break;
            case 11052:
              if (extraMove) {
                trigger("dmg", 10 + 2 * r, "추가 이동 보유");
                if (end) extraMove = false;
              }
              break;
          }
          if (t === 11016 && special && spent > 0) add("dmg", w.stats.confectance || 0, "리몰딩 지수 소모");
          if (end && cast) {
            extra = again(b, a);
            extraFromOpener = false;
          }
        }
      }
      rapid = fire >= 3;
    }
    for (const row of rows) for (const e of row.effects) e.value /= row.uses;
    const sum = (key) => rows.reduce((n, x) => n + (x[key] || 0), 0);
    const samples = sum("samples");
    const stack = cap
      ? {
          mean: samples ? sum("load") / samples : 0,
          cap,
          peak: Math.max(0, ...rows.map((x) => x.peak)),
          events: sum("events"),
          capped: sum("capped"),
          samples,
        }
      : null;
    return { effects, rows, stack, im };
  }
  // CompareEquipment changes only the equipped IDs in a scenario. Cache the
  // weapon-specific timeline separately from the repeatedly changing parts.
  function get(w, b, enemy, cache = false) {
    if (!cache) return plan(w, b, enemy);
    if (!cached.has(b)) cached.set(b, new Map());
    const byWeapon = cached.get(b);
    if (!byWeapon.has(w)) byWeapon.set(w, plan(w, b, enemy));
    return byWeapon.get(w);
  }
  function conditions(w, b, a, enemy, f) {
    const rank = w.rank_display,
      t = w.template_id;
    const hp = b.hpPercent ?? (f.healthy ? 100 : null);
    f.hpThreshold = hp !== null && (t === 10342 ? hp > 80 : rank === 1 ? hp === 100 : hp > 110 - rank * 10);
    f.targetThreshold =
      enemy.hpPercent != null ? enemy.hpPercent < 40 + 10 * rank : rank === 6 ? f.hurt : f.low;
    f.mobileReserve = b.mobility - b.move > 3;
    f.distanceProc = b.move > [6, 6, 6, 5, 4, 3][rank - 1];
    f.exposed = !!(f.exposed || enemy.broken || enemy.stabilityFull);
    f.steady = !!f.steady || b.stability > [10, 10, 10, 10, 8, 6][rank - 1];
    f.costSkill = skill(a) && cost(b, a) > 0;
    f.freeSkill = skill(a) && !f.costSkill;
  }
  function trait(w, a, f, enemy, add) {
    if (!w || a.fixed) return;
    const tr = w.trait;
    if (tr === 5107939) add("cd", f.e4 ? 10 : 5, w.name + " · 탁류 판정");
    if (a.summon) return;
    if (tr === 5101329) add("ignore", 5 * Math.min(4, enemy.debuffCount), w.name + " · 디버프당 방어 무시");
    if (tr === 5103439) add("ignore", f.freeze ? 20 : 10, w.name + " · 무기 특성");
    if ([5105939, 5106039, 5107839].includes(tr) && f.aoe) add("dmg", f.e3 ? 10 : 5, w.name + " · 범위");
    if (tr === 5105139 && f.basic) add("ignore", 20, w.name + " · 일반공격");
    if (tr === 5107539 && f.support) add("dmg", 10, w.name + " · 지원");
    if (tr === 5108039 && f.e6 && f.ammo) add("ignore", 10, w.name + " · 탄종 물리");
  }
  function weakPen(tr, el, weak, phaseWeak = el === 1 || el === 4) {
    if (!weak) return 0;
    if (tr === 5107439) return 20;
    const phase = { 5102339: 2, 5105239: 3, 5106239: 1 }[tr];
    if (phase) return phaseWeak && el === phase ? 20 : 10;
    return 0;
  }
  function report(w, b, enemy, actual = []) {
    const o = plan(w, b, enemy);
    const lines = [];
    const hitsOnly = actual.filter((row) => !row.action.fixed);
    if (o.im) {
      const hits = hitsOnly.filter((row) => row.lines.some((e) => e.name.includes("전용 각인"))).length;
      lines.push(
        o.im.reason +
          (o.im.effects.length && hitsOnly.length ? " · 적용 공격 항목 " + hits + "/" + hitsOnly.length : ""),
      );
    }
    if (o.stack) {
      const x = o.stack;
      if (x.samples) {
        lines.push(`적용 공격 평균 ${x.mean.toFixed(2)} / ${x.cap}중첩 · 최고 ${x.peak}중첩`);
        lines.push(
          `1중첩 이상 ${x.events}/${x.samples}회 · 최대 중첩 ${x.capped}/${x.samples}회 (${((100 * x.capped) / x.samples).toFixed(1)}%)`,
        );
      } else lines.push("중첩 적용 공격 없음");
    }
    if (procFlags[w.template_id] && w.template_id !== 11046) {
      const events = o.rows.reduce((n, x) => n + x.events, 0);
      const label =
        {
          10623: "전 턴 연소 3회 보너스",
          10743: "비피해 스킬 후 같은 턴 공격력",
          10513: "일반공격 후 산성 보너스",
        }[w.template_id] || "조건부 효과";
      lines.push(label + " · 7턴 표본에서 " + events + "회 적용");
    }
    const tr = w.trait;
    if (tr === 5101329)
      lines.push(
        "기본 디버프 " +
          enemy.debuffCount +
          "개 · 기본 방어 무시 " +
          5 * Math.min(4, enemy.debuffCount) +
          "% · 파티 추가분 포함 최대 20%",
      );
    if (tr === 5103439) lines.push("방어 무시 기본 10% · 빙결계 디버프 시 10% 추가");
    if ([5105239, 5102339].includes(tr)) lines.push("티폰의 위상 약점과 달라 추가 방어 무시 10% 제외");
    if (tr === 5107439) lines.push("약점 적중 시 방어 무시 20%");
    if ([5102339, 5105239, 5106239].includes(tr))
      lines.push("약점 적중 시 방어 무시 10%" + (tr === 5106239 ? " · 연소 약점이면 10% 추가" : ""));
    if (tr === 5107939) lines.push("본체와 소환물 치명피해 +5% · 탁류는 +10%");
    if (w.template_id === 10743) lines.push("액티브 공격 피해 +" + (18 + 2 * w.rank_display) + "%");
    if (w.template_id === 10523)
      lines.push(
        "범위 피해 +" +
          (13 + 2 * w.rank_display) +
          "% · 중첩당 피해 +" +
          Number(rankSteps(w)[2].toFixed(1)) +
          "%",
      );
    if (w.template_id === 10623) lines.push("연소 피해 +" + (12 + 3 * w.rank_display) + "%");
    if (w.template_id === 11038)
      lines.push("처치 없음 · 재행동 종료 후 중첩당 스킬 피해 +" + rankSteps(w)[2] + "%");
    if (w.template_id === 10403) lines.push("지원 후 다음 액티브 공격에만 중첩당 치명률 +10%");
    if (w.template_id === 10483)
      lines.push("연소 피해 +" + (9 + w.rank_display) + "% · 중첩당 연소 피해 +" + rankSteps(w)[2] + "%");
    if (w.template_id === 10003) lines.push("단일 보스 피해 +" + (12 + 3 * w.rank_display) + "%");
    if (w.template_id === 10007)
      lines.push(
        enemy.broken || enemy.stabilityFull
          ? "안정 조건 충족 · 직접 피해 증가"
          : "안정 일부 소모 · 직접 피해 증가 0%",
      );
    if (w.template_id === 11016) {
      const spent = b.actions
        .filter((a) => enabled(b, a) && skill(a) && cost(b, a) > 0)
        .map((a) => ["일반", "1스킬", "2스킬", "결전기"][a.skillIndex]);
      lines.push(
        "액티브 스킬 추가 고정 피해 · 공격력의 " + [10, 15, 15, 20, 20, 20][w.rank_display - 1] + "%",
      );
      lines.push(
        "지수 소모 시 피해 +" + w.stats.confectance + "% · " + (spent.join(", ") || "해당 공격 없음"),
      );
    }
    const actualRows = hitsOnly.filter((row) =>
      row.lines.some((e) => e.name.includes(" · " + w.name + " R") || e.name.startsWith(w.name + " · ")),
    );
    if (hitsOnly.length)
      lines.push(
        "본인 공격에 직접 적용 " +
          actualRows.length +
          "/" +
          hitsOnly.length +
          "항목 · 기본 스탯·각인·파티 간접 효과 별도",
      );
    return lines;
  }
  return {
    get,
    trait,
    weakPen,
    conditions,
    imprint,
    report,
    mark,
    turns,
    resources,
    cost,
    cycle,
    defenseTag,
  };
}
