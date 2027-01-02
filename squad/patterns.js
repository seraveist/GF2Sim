"use strict";
async function recommendPatterns({ db, sim, B, R, A }, ids, progress = async () => {}) {
  const shared = (id) => R.gr[id]?.[2] === "party";
  const vals = new Map(
    [...sim.skills].map(([id, s]) => [
      id,
      [0, ...s.levels.map((x) => +(x.description_plain.match(/([0-9.]+)%/)?.[1] || 0))],
    ]),
  );
  const sum = (xs) => xs.reduce((a, b) => a + b, 0),
    mean = (xs) => sum(xs) / xs.length;
  const flower = [0, 4, 7, 9],
    phase = { 10170: 2, 10180: 1, 10190: 3, 10200: 5, 10210: 4 };
  // Lightweight evaluation only uses action tags, coefficients, own base ratios and core rules.
  // No full damage formula, weapons, attachments, boss defense, crit rolls or key configuration.
  const wide = true,
    atkValue = 1.5;
  const clean = (p) => p.ids.map((x) => (sim.parts.has(x) ? x : null));
  const pats = [true, false].map((rich) => {
    const first = ids.map((id) => A.pattern(id, ids, rich));
    const team = ids.map((id) => A.pattern(id, ids, rich, first));
    if (ids.includes(1051))
      for (const b of team) for (const a of b.actions) if (a.aoe && a.mode === "support") a.el = 3;
    return team;
  });
  const profiles = ids.map((id, i) => {
    const b = pats[0][i],
      actions = pats.flatMap((set, k) =>
        set[i].actions
          .filter((a) => !a.requiresKey)
          .map((a) => {
            const v =
              a.ratio *
              a.count *
              (a.scale === "hp" ? b.hp / b.pow : a.scale === "def" ? b.def / b.pow : 1) *
              (a.summon ? set[i].summonRate / 100 : 1);
            return { ...a, v, broken: k === 0, out: !["basic", "active", "ult"].includes(a.mode) };
          }),
      );
    const total = sum(actions.map((a) => a.v)) || 1;
    const fraction = (filter) => sum(actions.filter(filter).map((a) => a.v)) / total;
    const share = (f) => fraction((a) => !a.fixed && !a.summon && f(a));
    const atk = fraction((a) => !a.summon && a.scale === "atk") * atkValue,
      hp = fraction((a) => !a.summon && a.scale === "hp");
    const own = share(() => true),
      single = share((a) => !a.aoe),
      area = share((a) => a.aoe),
      out = share((a) => a.out),
      active = own - out;
    const el = [0, ...Array.from({ length: 7 }, (_, j) => share((a) => a.el === j + 1))];
    const partyEl = [0, ...Array.from({ length: 7 }, (_, j) => fraction((a) => !a.fixed && a.el === j + 1))];
    const stat = {
      11001: hp,
      11002: fraction((a) => a.scale === "def"),
      12001: own * 0.5,
      12002: own * 0.5,
      12003: single * 0.5,
      12004: area * 0.5,
      13004: atk + hp,
      14001: atk,
      14002: own,
      14003: single,
      14004: area,
      22007: active * 0.5,
      22008: out * 0.5,
      22010: share((a) => a.distance <= 3),
      23007: (atk * b.hp) / b.pow,
      23008: (hp * b.pow) / b.hp,
      24007: active,
      24008: out,
      24009: share((a) => a.broken),
      24010: share((a) => a.distance > 6),
      24011: own * 0.5,
    };
    for (let j = 1; j <= 6; j++) {
      const w = el[j] + (id === 1074 && j < 6 ? el[7] : 0);
      stat[22000 + j] = w * 0.5;
      stat[24000 + j] = w;
    }
    const stage = {
      10: stat[24009] * 10,
      20: own * 12,
      30: share((a) => a.distance > 5) * 12,
      40: 0,
      50: own * 5,
      60: stat[22010] * 12,
      130: hp * 6,
      150: own * 6,
      10010: fraction((a) => a.summon && !a.fixed) * 8,
      10020: share((a) => a.mode === "support") * 5,
      10030: own * 2.5,
      10090: share((a) => a.mode === "ambush") * 8,
      10110: own * 2.5,
      10120: own * 1.25,
      10130: own * 2.5,
      10340: share((a) => a.melee) * 8,
      10350: own * 5,
      10360: active * 8,
      10370: own * 4,
      20010: atk * 8,
      20020: hp * 8,
      20030: (atk + hp) * 4,
      20110: stat[11002] * 8,
      20120: (sum(el) - el[6]) * 5,
    };
    for (const [j, e] of [2, 1, 3, 5, 4, 6].entries()) {
      if (e !== 6) stage[10040 + 10 * j] = ids.some((d) => db.catalog.data[d].el === e) ? own * 2.5 : 0;
      stage[20050 + 10 * j] = el[e] * 5;
    }
    return {
      id,
      stat,
      stage,
      atk,
      hp,
      el: partyEl,
      summon: fraction((a) => a.summon && !a.fixed),
      normal: fraction((a) => !a.fixed),
      power: Math.sqrt(total) * b.pow,
      attack: b.pow,
      stages: sim.cores.get(id).milestones.map((x) => x.battle_skill_id - 40000000),
    };
  });
  const scale = mean(profiles.map((p) => p.power));
  profiles.forEach((p) => (p.w = p.power / scale));
  const weighted = (f) => sum(profiles.map((p) => p.w * f(p)));
  const aura = { 13001: weighted((p) => p.atk), 13002: weighted((p) => p.hp) };
  for (let j = 1; j <= 6; j++) aura[23000 + j] = weighted((p) => p.el[j]);
  const top = profiles
    .slice()
    .sort((a, b) => b.attack - a.attack)
    .slice(0, 2);
  const sharedStage = {
    110: sum(top.map((p) => 3 * p.atk * p.w)),
    10320: weighted((p) => p.summon * 4),
    10220: weighted((p) => p.el[6] * 3),
    10380: weighted((p) => p.el[6] * 5),
  };
  for (const [k, el] of Object.entries(phase)) sharedStage[k] = weighted((p) => p.el[el] * 2);
  const normal = weighted((p) => p.normal);
  function unit(id, g) {
    const p = profiles[ids.indexOf(id)];
    let score = 0,
      rcd = 0,
      rdmg = 0,
      waste = 0;
    const share = [],
      stages = [];
    for (const e of g.effects) {
      const n = e.id,
        v = vals.get(n)[e.effective];
      // A non-damaging line must not break a tie between equal damage builds.
      // Its points still count toward any offensive core milestones.
      if (!(shared(n) ? aura[n] : p.stat[n])) continue;
      waste += (e.raw ?? e.effective) - e.effective;
      if (shared(n)) {
        share.push([n, e.effective]);
        continue;
      }
      const add = v * (p.stat[n] || 0);
      if (id === 1074 && n > 22000 && n <= 22005) rcd = Math.max(rcd, add);
      else if (id === 1074 && n > 24000 && n <= 24005) rdmg = Math.max(rdmg, add);
      else score += add;
    }
    g.active.forEach((v, i) => {
      if (!v) return;
      const k = p.stages[i];
      if (k === 80 || sharedStage[k]) stages.push(k);
      else score += p.stage[k] || 0;
    });
    return { g, personal: (score + rcd + rdmg) * p.w, share, stages, waste };
  }
  function scoreAll(units) {
    const max = {},
      stages = new Set();
    let v = 0,
      waste = 0,
      flowers = 0;
    for (const u of units) {
      v += u.personal;
      waste += u.waste;
      for (const [n, l] of u.share) {
        waste += Math.min(max[n] || 0, l);
        max[n] = Math.max(max[n] || 0, l);
      }
      for (const k of u.stages) {
        if (k === 80) flowers++;
        else stages.add(k);
      }
    }
    for (const n in max) v += vals.get(+n)[max[n]] * aura[n];
    for (const k of stages) v += sharedStage[k];
    v += normal * flower[Math.min(3, flowers)];
    return { v: Math.round(v * 1e8) / 1e8, waste };
  }
  const original = ids.map((id) => B.empty(id));
  const output = await improvePatterns({
    sim,
    original,
    open: ids.map((_, i) => i),
    reserved: new Set(),
    c: { unit: (i, p) => unit(p.id, sim.evaluate(p.id, p.level, clean(p))) },
    scoreAll,
    growthEffects: unit,
    progress,
    refineOnly: false,
    compare: B.comparePatterns,
    shared,
    vals,
    wide,
  });
  return output.plans.map((p) => ({ ...p, ids: clean(p) }));
}
