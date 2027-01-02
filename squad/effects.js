"use strict";
// Seven-turn expectation model. All times below are zero based. No game or
// inventory state is written. Only the enabled auto rotations are estimated.
function createLongFight(catalog, weapons, model, enabled, sim) {
  const sum = (values) => values.reduce((s, v) => s + v, 0);
  const cap = (v) => Math.max(0, Math.min(1, v));
  const fmt = (n) => Number(n.toFixed(2));
  const pct = (n) => fmt(n * 100) + "%";
  const direct = (a) => !a.summon && !a.fixed;
  const active = (a) => direct(a) && ["active", "ult", "basic"].includes(a.mode);
  const skill = (a) => active(a) && a.mode !== "basic";
  const impactHit = (a) => direct(a) && (active(a) || ["support", "ambush"].includes(a.mode));
  // Keep the original draw denominators. A non-damaging outcome earns zero
  // without making the offensive outcomes more likely.
  const pools = {
    general: [
      "atk",
      "move",
      "cr",
      "def",
      "heal",
      "phase",
      "stability",
      "area",
      "single",
      "singlePen",
      "areaPen",
      "areaGuard",
      "singleGuard",
      "recover",
    ],
    offense: ["atk", "move", "cr", "phase", "stability", "area", "single", "singlePen", "areaPen"],
    debuff: ["down", "atkDown", "damageDown", "critDown", "slow", "unstable", "singleVuln", "areaVuln"],
  };
  const directTraits = new Set([
    5101329, 5103439, 5105939, 5106039, 5107839, 5105139, 5107539, 5108039, 5107939, 5107439, 5102339,
    5105239, 5106239,
  ]);
  // Only the trigger is relevant. No HP, durability or survival multiplier.
  function markHealingEvents(units, target, t, enemy) {
    const every = (period, start = 0) => t >= start && (t - start) % period === 0;
    for (const u of units) {
      const { id, flags, casts } = u;
      function mark(v, activeCast = false) {
        v.healed[t] = true;
        if (!activeCast || u.code !== 10473) return;
        if (enemy.groupHeal === false && id === 1047 && every(3, 1)) return;
        u.attackCasts[t] = 1;
        v.attack.fill(15, t, t + 2);
      }
      const group = (activeCast) => units.forEach((v) => mark(v, activeCast));
      const recipient = target(u);
      if (id === 1067 || (id === 1042 && flags.has("negative") && casts[t]) || (id === 1043 && casts[t]))
        mark(u);
      if (id === 1047) {
        if (every(3, 1)) group(true);
        else if (every(3, 2)) mark(recipient, true);
        if (t > 0 && enemy.broken) mark(u);
      } else if (id === 1064 && every(3, 1)) group(true);
      else if (id === 1061 && u.a.some((x) => x.summon)) {
        if (t === 0 || t === 4) group(false);
        if (every(3, 2) && sim.dolls.get(id).fortification >= 3) group(false);
      } else if (id === 1063 && every(2, 1)) mark(u);
      else if (id === 1073 && every(2)) group(true);
      else if (id === 1071 && sim.dolls.get(id).fortification >= 4 && every(2)) group(true);
      else if (id === 1009 || (id === 1036 && every(3, 1))) mark(recipient, true);
      else if (every(3, 1) && catalog.data[id].actions.some((a) => a.tags.includes("Healing"))) {
        if (id === 1028) group(true);
        else mark(recipient, true);
      }
      if (id === 1024 && flags.has("touched")) mark(recipient);
      if (id === 1039) {
        for (const v of units) if (v !== u) mark(v);
        if (every(3) && catalog.data[id].actions[3].skillLevel >= 2) group(true);
      }
    }
  }
  const cache = new WeakMap();
  function evaluate(state, memo) {
    const { team, enemy } = state;
    const key = team.map((b) => [b.weapon, ...b.fixed].join("/")).join("|");
    if (memo) {
      if (!cache.has(memo)) cache.set(memo, new Map());
      const hit = cache.get(memo).get(key);
      if (hit) return hit;
    }
    const N = enemy.rounds || 7;
    const times = Array.from({ length: N }, (_, t) => t);
    const zero = () => times.map(() => 0);
    const end = (t) => Math.min(N, t);
    const targetHp = enemy.hpPercent ?? 99;

    const only = (a, i, period, slots, t) => t % period === slots[i] && !(t && a.openerOnly);
    const units = team.map((b, i) => {
      const w = b.autoBuild ? weapons.get(b.weapon) : null;
      const id = b.id,
        tr = w?.trait,
        code = w?.template_id,
        rank = w?.rank_display || 1,
        r = rank - 1;
      const a = b.actions.filter((x) => enabled(b, x));
      const { slots, period } = model.cycle(b, a);
      const ticks = times.map((t) => a.flatMap((x, j) => (only(x, j, period, slots, t) ? [j] : [])));
      const tally = (fn) => ticks.map((js) => sum(js.map((j) => (fn(a[j]) ? a[j].count : 0))));
      const rows = a.map(() => []);
      const notes = [];
      const hits = tally(direct),
        casts = tally(active),
        impact = tally(impactHit);
      const flags = new Set([...b.flags, ...enemy.flags]);
      const native =
        id === 1067 && sim.dolls.get(id).fortification >= 2
          ? 16
          : id === 1042 && sim.dolls.get(id).fortification >= 4
            ? 18
            : (model.resources[id]?.[0] ?? 9);
      return {
        b,
        w,
        id,
        i,
        tr,
        code,
        r,
        step: 10 + 2 * r,
        a,
        period,
        ticks,
        tally,
        rows,
        notes,
        hits,
        casts,
        impact,
        flags,
        native,
        hpPercent: b.hpPercent ?? 100,
        healed: zero(),
        attackCasts: zero(),
        attack: zero(),
        general: zero(),
        offense: zero(),
      };
    });
    // Resolve single-target casts against one ally only, independent of equipment
    // iteration order. Highest native attack is the proxy for the carry.
    const target = (u) =>
      units.filter((x) => x !== u).sort((x, y) => y.b.pow - x.b.pow || x.id - y.id)[0] || u;
    const allImpact = times.map((t) => sum(units.map((u) => u.impact[t])));
    const defenseProc = zero(),
      proc = zero(),
      shareDebuff = zero(),
      prior = zero();
    const isFull = (h) => h >= 100 - 1e-8;
    function add(u, j, stat, value, reason, group = "") {
      if (value > 1e-10) u.rows[j].push({ stat, value, name: reason, group });
    }
    function note(u, s) {
      u.notes.push(s);
    }
    // Expected debuff uptime. A post-hit roll cannot affect the opening hit.
    const draws = times.map(() => []);
    for (const u of units) {
      const { b, tr, code, r, flags, hits, tally, ticks, a, id, period } = u;
      const activeAoe = tally((x) => direct(x) && x.aoe);
      const hasAttackBuff = flags.has("attackGranted") && team.length > 1;
      let next = 0;
      // 여행비둘기 can supply a debuff for another weapon's damage trigger.
      // Its extra stability damage never changes the boss sample weights.
      for (const t of times) {
        if (code === 10007 && hits[t] && t >= next) {
          const duration = [1, 2, 2, 2, 2, 3][r];
          next = t + (r >= 4 ? 2 : 3);
          for (let k = t; k < end(t + duration); k++) {
            const valid = k === t && !defenseProc[k] ? cap(1 - 1 / Math.max(1, allImpact[k])) : 1;
            defenseProc[k] = Math.max(defenseProc[k], valid);
          }
        }
        if (isFull(u.hpPercent)) {
          if (tr === 5110379 || tr === 5104529) u.general[t]++;
          if (tr === 5110389) u.offense[t]++;
          if (tr === 5110449 && t + 1 < N) u.general[t + 1]++;
        }
        if (code === 11020 && hits[t]) {
          const chance = [0.2, 0.36, 0.54, 0.68, 0.84, 1][r];
          draws[t].push({ n: hits[t], p: chance, qty: r === 5 ? 2 : 1, owner: u.i });
        }
        if ([5100069, 5110209].includes(tr) && activeAoe[t])
          draws[t].push({ n: activeAoe[t], p: 1, qty: 1, owner: u.i });
        if (code === 11049 && ticks[t].some((j) => model.defenseTag(b, a[j], enemy)))
          draws[t].push({ n: 1, p: 1, qty: 1, owner: u.i });
        if (code === 10362 && hasAttackBuff && t % period === 0) {
          // One proc per turn. A tile grants to multiple dolls, so its first
          // recipient is unknown. Spread probability, never grant everyone.
          const recipients =
            id === 1071 && enemy.focusBuff !== true ? units.filter((v) => v !== u) : [target(u)];
          for (const v of recipients) v.general[t] += (0.5 + 0.1 * r) / recipients.length;
        }
      }
      if (code === 10522) note(u, "단일 대상 · 2기 이상 명중 0회");
      if (code === 11021) note(u, "단일/범위와 지수 소모/비소모 중 하나씩 · 각 50%로 평균");
      if (
        !directTraits.has(tr) &&
        tr &&
        ![
          5100019, 5103729, 5107339, 5110499, 5104329, 5105639, 5105839, 5110149, 5110569, 5110239, 5104229,
          5100069, 5110209, 5100029, 5110079, 5110479, 5110379, 5104529, 5110389, 5110449, 5106939, 5104839,
          5106439,
        ].includes(tr)
      )
        throw Error("무기 특성 미등록 " + tr);
    }
    for (const t of times) {
      const roll = draws[t];
      const valid = cap(1 - 1 / Math.max(1, allImpact[t]));
      // Post-hit defense debuffs have only subsequent attacks as targets.
      const any = (n) =>
        valid *
        (1 -
          roll.reduce(
            (q, x) => q * (1 - x.p * (x.qty === 1 ? n / 8 : 1 - ((8 - n) * (7 - n)) / 56)) ** x.n,
            1,
          ));
      proc[t] = any(1);
      prior[t] = any(8);
      shareDebuff[t] = Math.min(4, enemy.debuffCount + defenseProc[t] + pools.debuff.length * proc[t]);
      defenseProc[t] = 1 - (1 - defenseProc[t]) * (1 - any(4));
    }

    // Only the attack buff roll depends on unspent index. Gaining index
    // does not add actions or multiply the damage of the entire rotation.
    for (const u of units) {
      if (u.tr !== 5106939) continue;
      let index = 3;
      for (const t of times) {
        if (u.id === 1069) index = Math.min(6, index + 2);
        for (const j of u.ticks[t]) {
          const x = u.a[j];
          if (direct(x)) index = Math.max(0, index - model.cost(u.b, x));
        }
        if (index < 6 && t + 1 < N) u.general[t + 1]++;
      }
    }
    if (units.some((u) => u.code === 10473 || u.code === 11046)) {
      for (const t of times) markHealingEvents(units, target, t, enemy);
    }
    for (const u of units) {
      const { b, w, tr, code, step, r, id, a, ticks, flags, hpPercent, native } = u;
      const high = r ? hpPercent > 100 - 10 * r : isFull(hpPercent);
      const steady = native > [10, 10, 10, 10, 8, 6][r];
      const counts = a.map(() => 0),
        timesHit = a.map(() => []);
      let charged = false;
      const procHeal = zero();
      for (const t of times) {
        if (u.healed[t]) charged = true;
        for (const j of ticks[t]) {
          counts[j]++;
          timesHit[j].push(t);
          if (code === 11046 && charged && skill(a[j])) {
            procHeal[t] = j + 1 + (high ? 100 : 0);
            charged = false;
          }
        }
      }
      for (const [j, x] of a.entries()) {
        const activeTimes = timesHit[j];
        const avg = (fn) => sum(activeTimes.map(fn)) / Math.max(1, counts[j]);
        const extra = (stat, value, why, group = "") =>
          add(u, j, stat, value, (w?.name || "장비") + " · " + why, group);
        // Heal targets keep the label of the exporting weapon.
        add(
          u,
          j,
          "atk",
          avg((t) => u.attack[t]),
          "신앙의 빛줄기 · 치료 대상 2턴",
          "attackUpII",
        );
        if (!x.fixed) {
          add(u, j, "down", 20 * avg((t) => proc[t]), "무작위 디버프 · 방어 감소", "defdown");
          add(
            u,
            j,
            "dmg",
            10 * avg((t) => proc[t]),
            "무작위 디버프 · " + (x.aoe ? "범위" : "단일") + " 취약",
          );
        }
        if (!direct(x)) continue;
        const gp = avg((t) => cap(u.general[t] / pools.general.length));
        const p = avg((t) => cap(u.general[t] / pools.general.length + u.offense[t] / pools.offense.length));
        extra("atk", 10 * p, "무작위 공격 상승", "attackUpII");
        extra("cr", 10 * p, "무작위 치명률", "critII");
        if (x.scale === "def" || (id === 1067 && x.mode === "basic") || (id === 1029 && flags.has("repeat")))
          extra("def", 20 * gp, "무작위 방어 상승 · 피해 계수");
        if (x.el <= 5) extra("dmg", 10 * p, "무작위 위상 피해", "phaseII");
        extra("dmg", 10 * p, "무작위 공격 유형", x.aoe ? "areaII" : "targetedII");
        extra("ignore", 20 * p, "무작위 관통", "piercing");
        if (code === 11021) {
          extra("dmg", (5 + r) / 2, "단일·범위 추첨");
          if (skill(x)) extra("dmg", (5 + r) / 2, model.cost(b, x) ? "리몰딩 추첨" : "기초 추첨");
        }
        if (code === 10001 && high) extra("dmg", 15 + 3 * r, "체력 조건");
        if (code === 10005 && (targetHp === 100 || targetHp < hpPercent))
          extra("dmg", 15 + 3 * r, "대상 체력 비교");
        if (code === 10342 && !active(x) && hpPercent > 80) extra("dmg", step, "체력 80% 초과");
        if (code === 10373 && targetHp < hpPercent) extra("cd", 20, "대상 체력 비율");
        if (code === 10493 && flags.has("allySkill"))
          extra("cd", (5 + 2 * r) * avg((t) => Number(t % u.period === 0)), "아군 스킬 1턴");
        if (code === 11046)
          extra(
            "dmg",
            avg((t) =>
              procHeal[t] % 100 === j + 1
                ? ((r === 5 ? 10 : 5) + (procHeal[t] > 100 ? 5 + r : 0)) / x.count
                : 0,
            ),
            "치료 후 첫 액티브",
          );
        if (code === 11047 && steady) extra("dmg", Math.min(40, 20 + 5 * r), "안정 지수 조건");
        if (tr === 5101329)
          extra(
            "ignore",
            5 * avg((t) => Math.max(0, shareDebuff[t] - enemy.debuffCount)),
            "추가 디버프 · 20% 상한",
          );
        if (code === 11016 && !flags.has("slow") && !x.flags.includes("slow"))
          extra("dmg", [10, 10, 15, 15, 20, 20][r] * avg((t) => proc[t]), "무작위 이동 감소");
        if (code === 10432) u.rows[j].armor = step * avg((t) => defenseProc[t]);
        if (catalog.weps[code]?.d === id) {
          const condition = model.mark[code]?.[1];
          if (condition === "armor") u.rows[j].imArmor = 2.5 * avg((t) => defenseProc[t]);
          if (condition === "debuff")
            u.rows[j].imDebuff = 2.5 * avg((t) => Math.max(prior[t], defenseProc[t]));
        }
        if (code === 10442 || (code === 10382 && active(x) && b.mobility - b.move > 3))
          u.rows[j].debuff = (code === 10442 ? 5 + r : 5) * avg((t) => Math.max(prior[t], defenseProc[t]));
      }
      if ([10001, 10005, 10342, 10373, 11055].includes(code))
        note(u, "보스 체력 " + targetHp + "% · 본인 체력 " + hpPercent + "% 기준");
      const ownDraw = sum(
        draws
          .flat()
          .filter((x) => x.owner === u.i)
          .map((x) => x.n * x.p * x.qty),
      );
      const random = sum(u.general) + sum(u.offense);
      if (random || [5110379, 5110389, 5104529, 5110449, 5106939].includes(tr)) {
        note(
          u,
          "무작위 버프 유효 턴 · 일반 " +
            fmt(sum(u.general)) +
            " / 공격 " +
            fmt(sum(u.offense)) +
            " · 후보 14 / 9종 균등",
        );
      }
      if (ownDraw || [5100069, 5110209].includes(tr) || [11020, 11049].includes(code))
        note(u, "추가 디버프 기대 " + fmt(ownDraw) + "개 · 8종 균등, 동일 효과 중복 제한");
      if (code === 10473) {
        note(
          u,
          "공격 상승 발동 " +
            sum(u.attackCasts) +
            "턴 · 공격 상승Ⅱ 15% · " +
            units
              .map((v) => sim.dolls.get(v.id).name + " " + v.attack.filter(Boolean).length + "/" + N + "턴")
              .join(", "),
        );
      }
      if (code === 11047)
        note(u, "본인 안정 " + native + " · 피해 증가 조건 " + (steady ? "충족" : "미충족"));
      if (code === 10362)
        note(
          u,
          "공격 버프 부여 후 추가 부여 " +
            (flags.has("attackGranted") ? pct(0.5 + 0.1 * r) : "0%") +
            (id === 1071 && team.length > 1
              ? " · 턴당 한 명, " + (enemy.focusBuff ? "기본 공격력 1위" : "다른 아군 균등")
              : ""),
        );
      if (code === 11046) note(u, "치료 후 다음 액티브 " + procHeal.filter(Boolean).length + "회");
    }
    const result = units.map((u) => ({
      rows: u.rows,
      notes: u.notes,
      attack: u.attack,
      draws: sum(u.general) + sum(u.offense),
      defenseProc,
      proc,
    }));
    if (memo) {
      const map = cache.get(memo);
      if (map.size >= 192) map.clear();
      map.set(key, result);
    }
    return result;
  }
  return { evaluate, pools };
}
