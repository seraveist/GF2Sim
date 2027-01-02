"use strict";
// The proxy ranks alternatives only. Every accepted layout is compared with
// the complete party evaluator. Nothing is cached across user requests.
async function improvePatterns({
  sim,
  open,
  reserved,
  original,
  c,
  scoreAll,
  growthEffects,
  progress,
  refineOnly,
  compare,
  shared,
  vals,
  profiles,
  wide = false,
}) {
  const plans = structuredClone(original),
    units = plans.map((p, i) => c.unit(i, p));
  const stats = { screened: 0, beam: 0, pair: 0, transfer: 0, single: 0, probes: 0, wide };
  const scoring = () => {
    tested++;
    return scoreAll(units);
  };
  let tested = 0,
    score = scoring();
  stats.start = score.v;
  const openSet = new Set(open),
    locked = new Set(reserved);
  for (const [i, p] of plans.entries()) if (!openSet.has(i)) for (const id of p.ids) if (id) locked.add(id);
  const skills = [...sim.skills.values()],
    index = new Map(skills.map((s, k) => [s.skill_group_id, k]));
  const ids = skills.map((s) => s.skill_group_id),
    caps = skills.map((s) => s.maximum_level);
  const party = ids.map(shared),
    byType = [[], [], [], [], []],
    lookup = new Map();
  for (const g of sim.parts.values()) {
    if (locked.has(g.instance_id)) continue;
    const it = {
      id: g.instance_id,
      t: g.slot_type,
      opts: g.options.map((o) => [index.get(o.skill_group_id), o.level, o.point_type]),
    };
    lookup.set(it.id, it);
    byType[it.t].push(it);
  }
  const slots = plans.map((p) => sim.cores.get(p.id).allowed_slot_types);
  const report = (i, phase, ratio) => progress({ i, phase, ratio, tested, bestScore: score.v });
  const room = sim.types.map((t) => open.reduce((n, i) => n + slots[i].filter((x) => x === t).length, 0));
  // Non-inventory placeholders allow the remaining real items to compete for every slot.
  // They never contribute points or option levels and become null before output.
  for (const [k, n] of room.entries()) {
    const list = byType[k + 1];
    while (list.length < n) {
      const it = { id: "empty-" + k + "-" + list.length, t: k + 1, opts: [] };
      list.push(it);
      lookup.set(it.id, it);
    }
  }

  // Measure each option once per wearer. Lookup by actual capped level,
  // including non-linear 0→3 and 3→6 gains. Probe crit levels separately.
  const clean = plans.map((p) => growthEffects(p.id, { effects: [], active: [] }));
  const zero = scoreAll(clean).v;
  function model(i) {
    const p = plans[i],
      gates = sim.cores.get(p.id).milestones;
    const probe = (effects, active) => {
      const saved = clean[i];
      clean[i] = growthEffects(p.id, { effects, active });
      const value = scoreAll(clean).v - zero;
      clean[i] = saved;
      stats.probes++;
      return value;
    };
    const curves = ids.map((id, k) => {
      const point = (effective) => probe([{ id, name: skills[k].name, effective }], []);
      const value = profiles ? profiles[i].peak[id] || 0 : point(caps[k]);
      const levels = vals.get(id),
        end = levels[caps[k]];
      return levels.map((v, j) =>
        !j
          ? 0
          : j === caps[k]
            ? value
            : id === 24011 || (!end && value)
              ? point(j)
              : end
                ? (value * v) / end
                : 0,
      );
    });
    const goals = [],
      cap = [0, 0, 0, 0, 0];
    gates.forEach((m, j) => {
      if (m.required_core_level > p.level) return;
      const value = probe(
        [],
        gates.map((_, k) => k === j),
      );
      const req = [0, ...sim.types.map((t) => m.required_points[t])];
      for (let t = 1; t <= 4; t++) cap[t] = Math.max(cap[t], req[t]);
      if (value) goals.push({ value, req, total: Math.max(1, req[1] + req[2] + req[3] + req[4]) });
    });
    const external = new Uint8Array(ids.length),
      levels = new Uint8Array(ids.length);
    const touched = [],
      points = [0, 0, 0, 0, 0],
      res = p.id === 1074;
    function refresh() {
      external.fill(0);
      units.forEach((u, j) => {
        if (j === i) return;
        for (const e of u.g.effects)
          if (shared(e.id)) {
            const k = index.get(e.id);
            external[k] = Math.max(external[k], e.effective);
          }
      });
    }
    function estimate(items, partial = false) {
      stats.screened++;
      for (const x of items)
        if (x)
          for (const [k, n, t] of x.opts) {
            if (!levels[k]) touched.push(k);
            levels[k] += n;
            points[t] += n;
          }
      let v = 0,
        cd = 0,
        dmg = 0,
        waste = 0;
      for (const k of touched) {
        const n = Math.min(levels[k], caps[k]),
          prev = party[k] ? external[k] : 0;
        const delta = n > prev ? curves[k][n] - curves[k][prev] : 0;
        if (profiles) waste += levels[k] - n + Math.min(n, prev);
        if (res && ids[k] >= 22001 && ids[k] <= 22005) cd = Math.max(cd, delta);
        else if (res && ids[k] >= 24001 && ids[k] <= 24005) dmg = Math.max(dmg, delta);
        else v += delta;
        levels[k] = 0;
      }
      touched.length = 0;
      let key = 0;
      if (partial) for (let t = 1; t <= 4; t++) key = key * 64 + Math.min(points[t], cap[t]);
      for (const { req, total, value } of goals) {
        let missing = 0;
        for (let t = 1; t <= 4; t++) missing += Math.max(0, req[t] - points[t]);
        if (!missing) v += value;
        else if (partial) v += value * 0.8 * (1 - missing / total);
      }
      points.fill(0);
      return { v: v + cd + dmg, waste, key };
    }
    return { estimate, refresh };
  }
  const models = [];
  for (const i of open) models[i] = model(i);
  const used = () => new Set(plans.flatMap((p) => p.ids).filter(Boolean));
  const own = (i) => plans[i].ids.map((id) => lookup.get(id));
  function keep(rows, x, limit) {
    if (rows.length === limit && compare(rows[limit - 1], x) >= 0) return;
    let pos = rows.length;
    while (pos > 0 && compare(x, rows[pos - 1]) > 0) pos--;
    rows.splice(pos, 0, x);
    if (rows.length > limit) rows.pop();
  }

  // Canonical order within interchangeable slots avoids enumerating permutations.
  // Keep high-value partial builds and representatives of different point totals.
  function construct(i, busy, width) {
    const { estimate, refresh } = models[i];
    refresh();
    const pool = byType.map((list) => list.filter((x) => !busy.has(x.id)));
    const order = [0, 1, 2, 3, 4, 5].sort(
      (a, b) => pool[slots[i][a]].length - pool[slots[i][b]].length || slots[i][a] - slots[i][b],
    );
    let states = [{ row: sim.blank(), next: 0 }];
    for (const [d, k] of order.entries()) {
      const type = slots[i][k],
        list = pool[type],
        partial = d < 5;
      const left = order.slice(d + 1).filter((l) => slots[i][l] === type).length;
      const groups = new Map(),
        top = [];
      for (const state of states) {
        const row = state.row;
        for (let n = state.next; n < list.length - left; n++) {
          row[k] = list[n];
          const rank = estimate(row, partial);
          const group = partial && groups.get(rank.key);
          const diverse = partial && (!group || compare(rank, group) > 0);
          if (diverse || top.length < width || compare(rank, top[width - 1]) > 0) {
            const node = { ...rank, row: row.slice(), next: left ? n + 1 : 0 };
            if (diverse) groups.set(rank.key, node);
            keep(top, node, width);
          }
        }
        row[k] = null;
      }
      states = top;
      if (partial) {
        const distinct = [...groups.values()].sort((a, b) => compare(b, a)).slice(0, Math.ceil(width / 2));
        for (const node of distinct) if (!states.includes(node)) states.push(node);
      }
    }
    return states;
  }

  // Benefit-based fill. Keep a complete user build as a challenger, without a
  // change-cost bonus. Locked and out-of-party items never enter the pool.
  const complete = open.every((i) => plans[i].ids.every(Boolean));
  let best = complete ? { plans: structuredClone(plans), score } : null;
  const orders = refineOnly && complete ? [] : wide ? [open, [...open].reverse()] : [open];
  for (const order of orders) {
    const busy = new Set();
    for (const i of open) units[i] = clean[i];
    for (const [n, i] of order.entries()) {
      await report(i, "코어 단계와 조합 비교", 0.06 + (0.38 * n) / order.length);
      const ranked = construct(i, busy, wide ? 72 : 16);
      let winner = null;
      for (const x of ranked.slice(0, wide ? 18 : 4)) {
        const ids = x.row.map((z) => z.id);
        units[i] = c.unit(i, { ...plans[i], ids });
        const value = scoring();
        if (!winner || compare(value, winner.value) > 0) winner = { ids, value, unit: units[i] };
      }
      plans[i].ids = winner.ids;
      units[i] = winner.unit;
      score = winner.value;
      for (const id of winner.ids) busy.add(id);
    }
    if (!best || compare(score, best.score) > 0) best = { plans: structuredClone(plans), score };
  }
  for (const i of open) {
    plans[i] = best.plans[i];
    units[i] = c.unit(i, plans[i]);
  }
  score = best.score;
  stats.initial = score.v;
  stats.initialWaste = score.waste;

  // All proposals in a batch start from the same layout. Accept just the
  // strongest one so a second proposal cannot spend an already-used part.
  function evaluate(batch) {
    let winner = null,
      high = score;
    for (const row of batch) {
      const { i, a, j, b } = row,
        u = units[i],
        v = units[j];
      units[i] = c.unit(i, { ...plans[i], ids: a });
      if (b) units[j] = c.unit(j, { ...plans[j], ids: b });
      const next = scoring();
      if (compare(next, high) > 0) {
        high = next;
        winner = row;
      }
      units[i] = u;
      if (b) units[j] = v;
    }
    if (winner) {
      const { i, j, a, b, kind } = winner;
      plans[i].ids = a;
      units[i] = c.unit(i, plans[i]);
      if (b) {
        plans[j].ids = b;
        units[j] = c.unit(j, plans[j]);
      }
      stats[kind]++;
      score = high;
    }
    return winner;
  }

  // Rank one-slot substitutions in their actual context. For pairs, also
  // retain candidates supplying a different point type to cross a threshold.
  function replacements(i, row, pool) {
    const { estimate } = models[i];
    return slots[i].map((t, k) => {
      const prev = row[k],
        ranked = [],
        types = new Map();
      for (const part of pool[t]) {
        row[k] = part;
        const r = estimate(row);
        r.part = part;
        keep(ranked, r, wide ? 16 : 6);
        for (const [, lv, type] of part.opts) {
          const old = types.get(type);
          if (!old || lv > old.lv || (lv === old.lv && compare(r, old.r) > 0)) types.set(type, { lv, r });
        }
      }
      row[k] = prev;
      const list = ranked.map((r) => r.part);
      for (const { r } of types.values()) if (!list.includes(r.part)) list.push(r.part);
      return list;
    });
  }
  function local(i, full) {
    const { refresh, estimate } = models[i];
    refresh();
    const busy = used(),
      pool = byType.map((list) => list.filter((x) => !busy.has(x.id)));
    const row = own(i),
      choices = replacements(i, row, pool),
      batch = [];
    if (full) {
      for (const id of plans[i].ids) busy.delete(id);
      for (const x of construct(i, busy, wide ? 88 : 14).slice(0, wide ? 16 : 4))
        batch.push({ i, a: x.row.map((z) => z.id), kind: "beam" });
    }
    for (let k = 0; k < 6; k++) {
      const old = row[k];
      for (const x of choices[k].slice(0, wide ? 10 : 3)) {
        row[k] = x;
        batch.push({ i, a: row.map((z) => z.id), kind: "single" });
      }
      for (let l = k + 1; l < 6; l++) {
        const other = row[l],
          top = [];
        for (const x of choices[k])
          for (const y of choices[l]) {
            if (x === y) continue;
            row[k] = x;
            row[l] = y;
            const r = estimate(row);
            if (top.length < (wide ? 6 : 2) || compare(r, top.at(-1)) > 0) {
              r.a = row.map((z) => z.id);
              r.i = i;
              r.kind = "pair";
              keep(top, r, wide ? 6 : 2);
            }
          }
        row[l] = other;
        batch.push(...top);
      }
      row[k] = old;
    }
    evaluate(batch);
  }

  // Test direct swaps and donor refills. Shortlist separately for each
  // donor/recipient pair so a single contested item cannot crowd out the rest.
  function trade() {
    const busy = used(),
      pool = byType.map((list) => list.filter((x) => !busy.has(x.id)));
    const rows = plans.map((_, i) => own(i)),
      base = [],
      spares = [],
      batch = [];
    for (const i of open) {
      models[i].refresh();
      base[i] = models[i].estimate(rows[i]);
      spares[i] = replacements(i, rows[i], pool);
    }
    for (const i of open)
      for (const j of open)
        if (i !== j) {
          const offers = [],
            a = rows[i],
            b = rows[j];
          for (let k = 0; k < 6; k++)
            for (let l = 0; l < 6; l++)
              if (slots[i][k] === slots[j][l]) {
                const old = a[k],
                  returned = b[l];
                b[l] = old;
                const dst = models[j].estimate(b);
                for (const x of [returned, ...spares[i][k].slice(0, wide ? 6 : 2)]) {
                  if (x === returned && i > j) continue;
                  a[k] = x;
                  const src = models[i].estimate(a);
                  const offer = {
                    i,
                    j,
                    kind: "transfer",
                    v: src.v + dst.v - base[i].v - base[j].v,
                    waste: src.waste + dst.waste,
                    a: a.map((z) => z.id),
                    b: b.map((z) => z.id),
                  };
                  if (wide && x === returned) batch.push(offer);
                  else keep(offers, offer, wide ? 12 : 3);
                }
                a[k] = old;
                b[l] = returned;
              }
          batch.push(...offers);
        }
    return evaluate(batch);
  }

  const passes = wide ? 5 : refineOnly ? 1 : 2;
  for (let pass = 0; pass < passes; pass++) {
    const start = score,
      order = pass % 2 ? [...open].reverse() : open;
    for (const [n, i] of order.entries()) {
      await report(i, "슬롯 조합과 단계 재검토", 0.45 + (0.43 * (pass + n / order.length)) / passes);
      local(i, (!pass && !refineOnly) || wide);
    }
    if (open.length > 1) {
      await report(order[0], "파티 내 파츠 교환", 0.45 + (0.43 * (pass + 1)) / passes);
      for (let n = 0; n < (wide ? 5 : 2); n++) if (!trade()) break;
    }
    if (compare(score, start) <= 0) break;
  }

  // One final sweep after transfers. Broad validation mode tests every spare
  // for every slot, while normal use evaluates only the best marginal values.
  for (const [n, i] of open.entries()) {
    await report(i, "최종 파츠 확인", 0.89 + (0.1 * n) / open.length);
    const { refresh, estimate } = models[i];
    refresh();
    const busy = used(),
      row = own(i);
    for (let k = 0; k < 6; k++) {
      const original = row[k],
        batch = [];
      for (const x of byType[slots[i][k]])
        if (!busy.has(x.id)) {
          row[k] = x;
          const r = estimate(row);
          if (wide || batch.length < 3 || compare(r, batch[2]) > 0) {
            r.i = i;
            r.a = row.map((z) => z.id);
            r.kind = "single";
            if (wide) batch.push(r);
            else keep(batch, r, 3);
          }
        }
      row[k] = original;
      if (evaluate(batch)) {
        busy.delete(original.id);
        row[k] = lookup.get(plans[i].ids[k]);
        busy.add(row[k].id);
      }
    }
  }
  stats.final = score.v;
  stats.finalWaste = score.waste;
  return { plans, stats, tested: tested + stats.probes };
}

if (typeof module !== "undefined") module.exports = improvePatterns;
