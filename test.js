"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs");
const db=JSON.parse(fs.readFileSync("data/simulator.json","utf8"));
const old=JSON.parse(fs.readFileSync(0,"utf8"));
const sim=require("./engine.js");
const past=sim(db,old.growth), now=sim(db);
let n=0;
for(const c of old.cases) {
  const result=past.evaluate(c.doll_id,c.level,c.ids);
  assert.deepEqual(result.points,c.points);
  assert.deepEqual(result.active,c.active);
  assert.deepEqual(Object.fromEntries(result.effects.map(s=>[s.id,s.effective])),c.skills);
  n+=result.active.length;
}
assert.equal(n,360);
const used=new Set(), examples=[];
for(const p of now.examples()) {
  const x=now.evaluate(p.id,p.level,p.ids,used);
  p.ids.forEach(uid=>used.add(uid));
  examples.push({name:now.dolls.get(p.id).name,...p,...x});
}
assert.equal(used.size,18);
assert.deepEqual(examples.map(x=>x.count),[6,6,4]);
const test=examples[0];
assert.throws(()=>now.evaluate(test.id,60,Array(6).fill(test.ids[0])));
assert.throws(()=>now.evaluate(test.id,60,test.ids,used));
assert.throws(()=>now.evaluate(test.id,60,test.ids.slice().reverse()));
assert.throws(()=>now.evaluate(test.id,60,test.ids.map(Number)));
assert.equal(now.evaluate(test.id,1,test.ids).count,1);
assert.equal(now.evaluate(test.id,60,now.blank()).count,0);
const seen=new Set();
let all=0;
for (const d of now.dolls.values()){
  const id=d.doll_id,c=now.cores.get(id);
  const uid=now.solve(id,d.remolding_level);
  const x=now.evaluate(id,d.remolding_level,uid);
  assert.equal(x.count,c.milestones.filter(m=>m.required_core_level<=d.remolding_level).length);
  const k=c.allowed_slot_types.toString();
  if(!seen.has(k)){
    const max=now.solve(id,60);
    assert.equal(now.evaluate(id,60,max).count,6);
    seen.add(k);
  }
  all++;
}
// Compare the solver with exhaustive selection on two free slots.
const fixed=[null,null,...test.ids.slice(2)];
const priority=12004, available=[...now.parts.values()].filter(g=>g.slot_type===2&&!fixed.includes(g.instance_id));
const score=ids=>{
  const e=now.evaluate(test.id,60,ids);
  return 1000*e.count+100*(e.effects.find(s=>s.id===priority)?.effective||0)+Object.values(e.points).reduce((a,b)=>a+b,0);
};
let best=0;
for(let i=0;i<available.length;i++)for(let j=i+1;j<available.length;j++){
  best=Math.max(best,score([available[i].instance_id,available[j].instance_id,...fixed.slice(2)]));
}
const sol=now.solve(test.id,60,priority,new Set(),fixed);
assert.equal(score(sol),best);
assert.deepEqual(sol.slice(2),fixed.slice(2));
console.log(JSON.stringify({historical_dolls:old.cases.length,historical_milestones_verified:n,
  historical_points_and_skills_match:true, single_doll_full_eligible_stages:all,
  slot_patterns_tested_at_60:seen.size, sample_distinct_ids:used.size,
  sample_active_counts:examples.map(s=>s.count),two_slot_exhaustive_match:true,
  examples:{scope:"hypothetical",inventory_date:db.inventory.captured_at,plans:examples}}));
