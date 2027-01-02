"use strict";
// GF2Sim v8 gear search. Fixed instances are reserved before evaluating ANY free slot.
function recommendGear({ db, sim, B, A, R }, team, progress = () => {}) {
  const ids = team.map((x) => x.id),
    pins = team.map((x) => x.weapon),
    inv = db.inventory;
  const W = B.weapons,
    M = B.mods,
    book = B.initKeys(),
    cat = (id) => db.catalog.data[id].type;
  const sets = inv.attachment_set_definitions.map((x) => x.id),
    mean = (a) => sum(a) / a.length;

  function validate(g) {
    const used = new Set(),
      parts = new Set();
    for (const [i, u] of g.entries()) {
      check(u.id === ids[i] && (!pins[i] || pins[i] === u.w), "지정한 무기가 변경되었습니다.");
      if (u.w) {
        check(!used.has(u.w) && W.get(u.w)?.weapon_category_id === cat(u.id), "무기 중복 또는 분류 오류");
        used.add(u.w);
      }
      for (const [k, p] of u.p.entries())
        if (p) {
          check(
            u.w && !parts.has(p) && M.get(p)?.slot_template_id === categories[cat(u.id)].slots[k],
            "파츠 중복 또는 부위 오류",
          );
          parts.add(p);
        }
    }
  }
  const scenarios = (ids) => {
    const input = ids.map((id) => ({ ...B.member(id), autoBuild: true, fixed: [] }));
    const enemy = { ...B.foe(), def: 4000, down: 0, aid: false, circle: 0, debuffCount: 4 };
    const pair = A.patternScenarios({ team: input, enemy });
    for (const s of Object.values(pair)) {
      const supports = s.team.reduce(
        (sum, b) =>
          sum +
          b.actions.filter((a) => a.mode === "support" && B.enabled(b, a)).reduce((q, a) => q + a.count, 0),
        0,
      );
      for (const b of s.team) {
        b.partySupports = supports;
        check(b.move === 0, "이동 조건 오류");
      }
    }
    return [pair.main, pair.other];
  };
  const categories = db.tables.categories;
  const pools = Object.fromEntries(
    Object.entries(categories).map(([k, c]) => [
      k,
      {
        w: inv.weapons.filter((x) => x.weapon_category_id === +k).map((w) => w.instance_id),
        p: c.slots.map((slot) =>
          inv.attachments.filter((x) => x.slot_template_id === slot).map((x) => x.instance_id),
        ),
      },
    ]),
  );
  const setId = (g) => {
    const s = M.get(g.p[1])?.specific_set_effect_id;
    return s && g.p.slice(2).every((uid) => M.get(uid)?.specific_set_effect_id === s) ? s : 0;
  };
  const seen = (g, i) => ({
    w: new Set(g.flatMap((x, j) => (j === i ? [] : [x.w]))),
    p: new Set(g.flatMap((x, j) => (j === i ? [] : x.p))),
  });
  function bind(s, g) {
    s.team.forEach((b, i) => {
      b.weapon = g[i].w;
      b.attachments = g[i].p.filter(Boolean);
    });
  }
  function detail(ids) {
    const S = scenarios(ids),
      plans = new Map();
    const base = S.map((s) => Math.max(1, B.compile(s, book).run(plans).total));
    const evals = S.map((s) => B.compareEquipment(s, book, B.compile(s, book).units(plans)));
    const f = (g) => {
      for (const s of S) bind(s, g);
      return (evals[0]() / base[0] + evals[1]() / base[1]) / 2;
    };
    f.verify = (g) => {
      const val = f(g),
        cold = mean(S.map((s, i) => B.compile(s, book).run(plans).total / base[i]));
      check(Math.abs(cold - val) < 1e-7, "장비 재검산에 실패했습니다.");
      return val;
    };
    return f;
  }
  const slots = [0, 1, 2, 3],
    sum = (a) => a.reduce((x, y) => x + y, 0);
  const mods = new Map([[0, [0, 0, 0, 0, 0, 0, 0]]]);
  for (const [uid, m] of M) {
    const v = mods.get(0).slice();
    for (const o of m.options) {
      const i = ["Pow", "PowPercent", "Crit", "CritMult", "MaxHp", "MaxHpPercent", "ShieldArmor"].indexOf(
        o.property_code,
      );
      check(i >= 0, "파츠 옵션을 인식할 수 없습니다.");
      v[i] += o.value;
    }
    mods.set(uid, v);
  }
  const model = (ids) => {
    const S = scenarios(ids);
    const funcs = S.map((scene, sceneIdx) => {
      const { team, enemy } = scene;
      const profiles = team.map((b) => {
        const rows = b.actions
          .filter((a) => B.enabled(b, a))
          .map((a, i) => {
            const v = a.ratio * a.count * (a.summon ? b.summonRate / 100 : 1);
            const flags = new Set([
              ...b.flags,
              ...a.flags,
              ...enemy.flags,
              "always",
              "one",
              "boss",
              "large",
              "alone",
              "open",
              "still",
              a.mode,
              a.summon ? "summon" : "self",
              a.aoe ? "aoe" : "single",
              "e" + a.el,
            ]);
            const add = (f, t) => {
              if (t) flags.add(f);
            };
            add("active", ["basic", "active", "ult"].includes(a.mode));
            add("out", !flags.has("active"));
            add("skill", ["active", "ult"].includes(a.mode));
            add("melee", a.melee);
            add("near", a.distance <= 3);
            add("phase", a.el <= 5);
            add("broken", enemy.broken);
            add("armor", enemy.down > 0 || a.down > 0);
            add(
              "phaseDebuff",
              ["acid", "freeze", "burn", "hydro", "volt"].some((k) => flags.has(k)),
            );
            add("debuff", flags.has("phaseDebuff") || flags.has("armor"));
            add("pierce", flags.has("active") || i > 0);
            const weak = a.el === 1 || a.el === 4 || a.rounds === "medium" || a.rounds === "light";
            return { a, v, flags, weak };
          });
        const total = sum(rows.map((x) => x.v * (x.a.scale === "hp" ? b.hp : b.pow))) || 1;
        for (const x of rows) x.share = (x.v * (x.a.scale === "hp" ? b.hp : b.pow)) / total;
        const share = (f) => sum(rows.filter(f).map((x) => x.share));
        const summon = share((x) => x.a.summon),
          hp = share((x) => x.a.scale === "hp"),
          fixed = share((x) => x.a.fixed),
          normal = 1 - fixed;
        const critFlat = b.buffCr + enemy.cr + (b.id === 1025 ? (sceneIdx ? 10 : 13) : 0);
        return { b, rows, total, share, summon, hp, fixed, normal, critFlat };
      });
      // Cache mechanism coverage per skill profile. Gear is scored from aggregate shares only.
      function buffs(p, eff, owner) {
        const sums = [0, 0, 0, 0, 0, 0, 0, 0];
        for (const e of eff) {
          if (!owner && e.scope !== "party" && e.scope !== "others") continue;
          if (owner && e.scope === "others") continue;
          const stat = ["atk", "hp", "cr", "cd", "dmg", "ignore", "bonus", "fixed"].indexOf(e.stat);
          if (stat < 0) continue;
          const tests = (e.when || "always").split("|").map((x) => x.split("+"));
          const weight = p.share(
            ({ a, flags }) =>
              !(a.fixed && [2, 3, 4, 5, 6].includes(stat)) &&
              (e.scope !== "self" || !a.summon) &&
              (e.scope !== "summon" || a.summon) &&
              tests.some((grp) => grp.every((f) => flags.has(f))),
          );
          sums[stat] += e.value * weight;
        }
        return sums;
      }
      const setEffects = profiles.map((p) =>
        Array.from({ length: 17 }, (_, s) => {
          const terms = R.sets(s, p.b);
          if (p.b.id === 1074 && s >= 8 && s <= 12) terms.push(R.eff("dmg", 20, "e7"));
          return buffs(p, terms, true)[4];
        }),
      );
      const pool = profiles.map((p, i) => {
        const byWeapon = new Map([[0, { stats: {}, rows: profiles.map(() => Array(8).fill(0)) }]]);
        for (const uid of pools[cat(p.b.id)].w) {
          const w = W.get(uid),
            t = w.template_id,
            tr = w.trait,
            b = p.b;
          const eff = B.weaponOptions(w, b).effects.slice();
          const imp = B.imprintCondition(w, b);
          if (imp) eff.push(R.eff("dmg", 2.5, imp));
          const items = profiles.map((target, j) => buffs(target, eff, i === j));
          const line = items[i];
          const share = (f) => p.share((x) => !x.a.fixed && !x.a.summon && f(x));
          if (tr === 5101329) line[5] += 5 * enemy.debuffCount * share(() => true);
          if (tr === 5103439) line[5] += share(() => true) * (enemy.flags.includes("freeze") ? 20 : 10);
          if (tr === 5107439) line[5] += 20 * share((x) => x.weak);
          if ([5102339, 5105239, 5106239].includes(tr))
            line[5] += 10 * (share((x) => x.weak) + (tr === 5106239 ? share((x) => x.a.el === 1) : 0));
          if (tr === 5105139) line[5] += 20 * share((x) => x.a.mode === "basic");
          if (tr === 5107539) line[4] += 10 * share((x) => x.a.mode === "support");
          if ([5106039, 5105939].includes(tr))
            line[4] += 5 * (share((x) => x.a.aoe) + share((x) => x.a.aoe && x.a.el === 3));
          if (tr === 5108039) line[5] += 10 * share((x) => x.a.el === 6 && x.a.rounds !== "none");
          if (t === 10783) line[4] += share((x) => x.a.chain) * 10 + 4 * share((x) => x.flags.has("skill"));
          if (t === 11016)
            line[4] +=
              share((x) => (b.id === 1048 ? x.a.skillIndex === 3 : b.id === 1059 && x.flags.has("skill"))) *
              (b.id === 1048 ? 30 : 15);
          if (t === 11044) {
            const stack = B.weaponOptions(w, b).stacks;
            const hit = p.rows.find((x) => x.a.mode === "support");
            if (hit) line[4] -= 20 * Math.min(stack, 4) * hit.share * (1 - 1 / hit.a.count);
          }
          byWeapon.set(uid, { stats: w.stats, rows: items });
        }
        return byWeapon;
      });
      const initialTotal = sum(profiles.map((p) => p.total));
      return (g) => {
        let total = 0;
        for (let i = 0; i < g.length; i++) {
          const { b, hp, fixed, critFlat, normal, total: power } = profiles[i];
          const row = g[i],
            w = pool[i].get(row.w),
            stats = w.stats;
          let atk = b.pow + (stats.Pow || 0),
            pct = stats.panelAtk || 0,
            cr = 20 + critFlat + (stats.panelCr || 0),
            cd = 120 + b.buffCd + (stats.panelCd || 0);
          let life = b.hp + (stats.MaxHp || 0),
            lifePct = 0,
            damage = b.buffDmg + setEffects[i][setId(row)],
            pen = 0,
            bonus = 0,
            shareAtk = b.buffAtk;
          for (const id of row.p) {
            const m = mods.get(id);
            atk += m[0];
            pct += m[1];
            cr += m[2];
            cd += m[3];
            life += m[4];
            lifePct += m[5];
          }
          const panelCd = cd - b.buffCd;
          for (let j = 0; j < g.length; j++) {
            const e = pool[j].get(g[j].w).rows[i];
            shareAtk += e[0];
            lifePct += e[1];
            cr += e[2];
            cd += e[3];
            damage += e[4];
            pen += e[5];
            bonus += e[6];
          }
          if (b.id === 1048 && sim.dolls.get(b.id).fortification >= 2) cd += Math.max(0, cr - 100);
          if (b.id === 1074 && sceneIdx) damage += 15 * Math.floor(panelCd / 15) * 0.6;
          const atkRatio = (atk / b.pow) * (1 + pct * 0.01) * (1 + shareAtk * 0.01);
          const hpRatio = (life / b.hp) * (1 + lifePct * 0.01);
          const crit = 1 + Math.min(100, cr) * (cd - 100) * 0.0001;
          // Representative panel, no actual defense or per-hit formula.
          const base = Math.sqrt(atkRatio) * ((1 - hp) * atkRatio + hp * hpRatio);
          const value =
            base * (normal + damage * 0.01) * (1 + pen * 0.007) * crit + atkRatio * (fixed + bonus * 0.009);
          total += value * power;
        }
        return total / initialTotal;
      };
    });
    const f = (g) => (funcs[0](g) + funcs[1](g)) * 0.5;
    f.verify = f;
    return f;
  };
  function search(ids, score, opt = {}) {
    const order = ids.map((_, i) => i);
    if (opt.reverse) order.reverse();
    const g = opt.seed
      ? structuredClone(opt.seed)
      : ids.map((id, i) => ({ id, w: pins[i], p: [0, 0, 0, 0] }));
    const joint = opt.joint ?? true,
      wide = !!opt.wide;
    let count = 0;
    const val = () => {
      count++;
      return score(g);
    };
    const start = performance.now();
    const group = (i) => pools[cat(ids[i])];
    const chooseW = (i) => {
      if (pins[i]) return;
      const u = g[i],
        ex = seen(g, i);
      let best = u.w,
        top = u.w ? val() : -Infinity;
      for (const w of group(i).w)
        if (!ex.w.has(w)) {
          u.w = w;
          const v = val();
          if (v > top + 1e-10) {
            best = w;
            top = v;
          }
        }
      u.w = best;
    };
    function chooseP(i) {
      if (!g[i].w) return;
      const u = g[i],
        ex = seen(g, i),
        avail = group(i).p.map((L) => L.filter((x) => !ex.p.has(x)));
      let ids = u.p,
        high = ids.some(Boolean) ? val() : -Infinity;
      const ranks = avail.map((L, k) =>
        L.map((x) => {
          u.p = [0, 0, 0, 0];
          u.p[k] = x;
          return { x, v: val(), s: M.get(x).specific_set_effect_id };
        }).sort((a, b) => b.v - a.v),
      );
      const options = [ranks.map((L) => L[0]?.x || 0)];
      for (const s of sets) {
        const kit = ranks.map((L, j) => (j ? L.find((x) => x.s === +s)?.x : L[0]?.x || 0));
        if (kit.slice(1).every(Boolean)) options.push(kit);
      }
      for (const kit of options) {
        u.p = kit;
        const v = val();
        if (v > high + 1e-10) {
          ids = kit;
          high = v;
        }
      }
      u.p = ids.slice();
      for (const k of slots) {
        let best = u.p[k];
        for (const x of avail[k]) {
          u.p[k] = x;
          const v = val();
          if (v > high + 1e-10) {
            best = x;
            high = v;
          }
        }
        u.p[k] = best;
      }
    }
    function relay() {
      for (let i = 0; i < ids.length; i++)
        for (let j = i + 1; j < ids.length; j++)
          if (cat(ids[i]) === cat(ids[j])) {
            const u = g[i],
              v = g[j];
            let high = val();
            const swap = (mask) => {
              if (mask & 16) [u.w, v.w] = [v.w, u.w];
              for (const k of slots) if (mask & (1 << k)) [u.p[k], v.p[k]] = [v.p[k], u.p[k]];
            };
            let best = 0;
            for (const mask of wide
              ? Array.from({ length: 31 }, (_, i) => i + 1)
              : [1, 2, 4, 8, 14, 15, 16, 30, 31]) {
              if (mask & 16 && (pins[i] || pins[j])) continue;
              if ((!u.w || !v.w) && mask !== 31) continue;
              swap(mask);
              const x = val();
              swap(mask);
              if (x > high + 1e-10) {
                high = x;
                best = mask;
              }
            }
            if (best) swap(best);
            if (wide && u.w && v.w) {
              for (const [a, b] of [
                [i, j],
                [j, i],
              ]) {
                const receiver = g[a],
                  donor = g[b],
                  bad = seen(g, b);
                for (const k of slots) {
                  const x = receiver.p[k],
                    y = donor.p[k];
                  if (!y) continue;
                  let best = 0;
                  receiver.p[k] = y;
                  for (const z of group(b).p[k])
                    if (!bad.p.has(z) && z !== y) {
                      donor.p[k] = z;
                      const v = val();
                      if (v > high + 1e-10) {
                        high = v;
                        best = z;
                      }
                    }
                  if (!best) {
                    receiver.p[k] = x;
                    donor.p[k] = y;
                  } else donor.p[k] = best;
                }
              }
            }
          }
    }
    if (!opt.seed) {
      for (const i of order) chooseW(i);
      for (const i of order) chooseP(i);
    }

    if (joint)
      for (let cycle = 0; cycle < (opt.cycles || 2); cycle++) {
        const prev = val();
        for (const i of cycle % 2 ? order : order.slice().reverse()) chooseW(i);
        for (const i of cycle % 2 ? order.slice().reverse() : order) chooseP(i);
        relay();
        if (val() <= prev + 1e-10) break;
      }
    validate(g);
    const best = score.verify(g);
    return { g, best, count, ms: Math.round(performance.now() - start) };
  }
  function select(ids, score, opt = {}) {
    const trials = [search(ids, score, opt), search(ids, score, { ...opt, reverse: true })];
    const pick = trials.sort((a, b) => b.best - a.best)[0];
    return { ...pick, ms: sum(trials.map((x) => x.ms)), count: sum(trials.map((x) => x.count)) };
  }

  progress({ phase: "무기와 세트 효과 비교", ratio: 0.08 });
  const contested = new Set(ids.map(cat)).size !== ids.length;
  const quick = contested ? select(ids, model(ids), { wide: true }) : search(ids, model(ids), { wide: true });
  const score = detail(ids);
  progress({ phase: "파티 효과와 파츠 조합 비교", ratio: 0.28 });
  const forward = search(ids, score, { wide: true });
  progress({ phase: "배분 순서와 장비 교환 검토", ratio: 0.55 });
  const reverse = contested ? search(ids, score, { wide: true, reverse: true }) : null;
  progress({ phase: "후보 재검산", ratio: 0.85 });
  const refined = search(ids, score, { wide: true, seed: quick.g, cycles: 1 });
  const best = [forward, reverse, refined, quick]
    .filter(Boolean)
    .map((x) => ({ g: x.g, value: score.verify(x.g) }))
    .sort((a, b) => b.value - a.value)[0];
  validate(best.g);
  const final = scenarios(ids);
  for (const s of final) bind(s, best.g);
  const common =
    db.includeCommon && book.records.some((k) => k.instances.length)
      ? allocateCommon(B, book, final, progress)
      : null;
  const metrics = final.map((s) => s.team.map((b) => B.mix(b)));
  return best.g.map((g, i) => ({
    ...g,
    ...(common ? { common: common[i] } : {}),
    set: setId(g),
    fixed: !!pins[i],
    profile: {
      single: mean(metrics.map((x) => x[i].single)),
      area: mean(metrics.map((x) => x[i].aoe)),
      out: mean(metrics.map((x) => x[i].out)),
      summon: mean(metrics.map((x) => x[i].sums[3])),
      hp: mean(metrics.map((x) => x[i].hp)),
    },
  }));
}
