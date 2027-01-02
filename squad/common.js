"use strict";
// Allocate common keys after equipment. Both stability states use the same real copies.
// Collapse equivalent effects during candidate scoring, keeping every copy for assignment.
function allocateCommon(B, book, states, progress,blend) {
  const refs = B.keyIndex(book),
    size = states[0].team.length;
  const slots = Array.from({ length: size }, () => []);
  const empty = new Map(),
    evaluators = states.map((s) => {
      const engine = B.compile(s, book);
      const base = Math.max(1, engine.run(empty).total);
      const measure = B.compareEquipment(s, book, engine.units(empty));
      s.team.forEach((b, i) => (b.common = slots[i]));
      return () => measure() / base;
    });
  const score = () => blend([evaluators[0](),evaluators[1]()]);
  const option = (uid) => refs.byItem.get(uid).k;
  const has = (i, uid) => slots[i].some((x) => option(x).skill_id === option(uid).skill_id);
  const pool = [...refs.byItem.keys()];
  const classes = slots.map(
    (_, i) =>
      new Map(pool.map((uid) => [uid, JSON.stringify(B.wornEffects(states[0].team[i], option(uid)))])),
  );
  const allocated = new Set();
  function candidates(i) {
    const seen = new Set();
    return pool.filter((uid) => {
      const signature = classes[i].get(uid);
      if (allocated.has(uid) || has(i, uid) || seen.has(signature)) return false;
      seen.add(signature);
      return true;
    });
  }
  let best = score();
  for (let n = 0; n < size * 3; n++) {
    let winner = null;
    for (const [i, row] of slots.entries()) {
      if (row.length >= 3) continue;
      for (const uid of candidates(i)) {
        row.push(uid);
        const value = score();
        row.pop();
        if (value > best + 1e-10) {
          best = value;
          winner = { i, uid };
        }
      }
    }
    if (!winner) break;
    allocated.add(winner.uid);
    slots[winner.i].push(winner.uid);
    progress({ phase: "공용키 배분", ratio: 0.86 + (0.09 * (n + 1)) / (size * 3) });
  }
  // Revisit spare items and direct swaps after the first fill.
  for (let pass = 0; pass < 2; pass++) {
    const start = best;
    for (const [i, row] of slots.entries())
      for (let j = 0; j < row.length; j++) {
        const old = row.splice(j, 1)[0];
        let pick = old;
        for (const uid of candidates(i)) {
          row.push(uid);
          const value = score();
          row.pop();
          if (value > best + 1e-10) {
            best = value;
            pick = uid;
          }
        }
        allocated.delete(old);
        allocated.add(pick);
        row.splice(j, 0, pick);
      }
    for (let i = 0; i < size; i++)
      for (let j = i + 1; j < size; j++) {
        const a = slots[i],
          b = slots[j];
        for (let x = 0; x < a.length; x++)
          for (let y = 0; y < b.length; y++) {
            if (has(i, b[y]) || has(j, a[x])) continue;
            [a[x], b[y]] = [b[y], a[x]];
            const v = score();
            if (v > best + 1e-10) best = v;
            else [a[x], b[y]] = [b[y], a[x]];
          }
      }
    if (best <= start + 1e-10) break;
  }
  states.forEach((s) => B.validate(s, book));
  return slots.map((row, i) =>
    row.map((uid) => {
      const { k, i: copy } = refs.byItem.get(uid);
      return {
        uid,
        copy,
        name: k.name,
        doll_id: k.doll_id,
        skill_id: k.skill_id,
        effects: B.wornEffects(states[0].team[i], k),
      };
    }),
  );
}
