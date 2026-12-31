"use strict";
const fs=require("node:fs"),db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const names=["1_스프링필드","2_벡터","3_클루카이"];
const load=name=>require("./편성검증_v7.1/"+name+".json");
const asMap=a=>new Map(a.plans.map(p=>[p.id,p]));
const assert=require("node:assert/strict");
function checkMemo(s,keys,u){
  const engine=B.compile(s,keys);
  const totals=engine.score(u,true).results.map(r=>Math.max(1,r.subtotal));
  const mean=totals.reduce((x,y)=>x+y,0)/totals.length;
  const w=totals.map(x=>Math.min(2,Math.max(.5,Math.sqrt(mean/x))));
  const cached=B.compareEquipment(s,keys,u);
  const check=()=>assert.equal(cached(),B.compile(s,keys).score(u,false,w));
  check();
  for(const [i,b]of s.team.entries()){
    for(const field of ["common","fixed","attachments","weapon","partySupports"]){
      const original=b[field];
      b[field]=Array.isArray(original)?[]:field==="weapon"?0:1;
      const parts=b.attachments;
      if(field==="weapon")b.attachments=[];
      check();
      b.attachments=parts;
      if(original===undefined)delete b[field];else b[field]=original;
      check();
    }
    const orig=u[i];u[i]=engine.unit(i,B.empty(b.id));check();u[i]=orig;check();
  }
}
async function controlled(n,id,slot,winner){
  const saved=load(names[n]),map=asMap(saved);
  const older=asMap(require("./편성검증_v7/"+names[n]+".json"));
  const [win,lose]=winner==="v7"?[older,map]:[map,older];
  const expected=win.get(id).ids[slot],initial=lose.get(id).ids[slot];
  assert.notEqual(initial,expected);
  const plans=new Map(map).set(id,structuredClone(lose.get(id)));
  const stash=new Set([...plans.values()].flatMap(p=>p.ids).concat(expected));
  const local=require("./engine")(db,[...stash].map(k=>sim.parts.get(k)));
  const battle=require("./battle")(db,local,R),keys=battle.importKeys(saved.keys);
  const {main,other}=A.patternScenarios(saved.state);
  for(const s of [main,other])for(const b of s.team)b.locked=b.id!==id;
  const before=structuredClone(plans);
  const opt=await battle.optimize(main,keys,plans,id,undefined,other);
  assert.deepEqual(plans,before);
  for(const [k,p]of before)if(k!==id)assert.deepEqual(opt.next.get(k),p);
  const result=opt.next.get(id);
  assert(result.ids.includes(expected)&&!result.ids.includes(initial));
  assert.equal(local.evaluate(id,result.level,result.ids).count,6);
  assert(opt.search.final>opt.search.start);
  console.log(sim.dolls.get(id).name,sim.parts.get(expected).display_label);
}
(async()=>{
  await controlled(0,1047,4,"v7.1");
  await controlled(2,1075,2,"v7");
  let comparisons=0;
  for(const name of names){
    const saved=load(name),keys=B.importKeys(saved.keys),plans=asMap(saved);
    const {main,other}=A.patternScenarios(saved.state);
    for(const state of [main,other]){
      const e=B.compile(state,keys),u=e.units(plans);
      checkMemo(structuredClone(state),keys,u);
      for(const [i,b]of state.team.entries()){
        const current=plans.get(b.id),replacements=[...sim.parts.values()].filter(g=>!current.ids.includes(g.instance_id));
        for(let slot=0;slot<6;slot++){
          const type=sim.cores.get(b.id).allowed_slot_types[slot];
          for(const x of replacements.filter(g=>g.slot_type===type).slice(0,8)){
            const p=structuredClone(current);p.ids[slot]=x.instance_id;
            const trial=u.slice();trial[i]=e.unit(i,p);
            assert.equal(e.score(trial,false,null,true),e.score(trial));comparisons++;
          }
        }
      }
    }
  }
  const saved=load(names[0]),p=asMap(saved),keys=B.importKeys(saved.keys),snapshot=structuredClone(p);
  await assert.rejects(A.remoldOnly(saved.state,keys,p,async()=>{throw Error("취소")}),/취소/);
  assert.deepEqual(snapshot,p);
  const {main,other}=A.patternScenarios(saved.state);
  const limited=require("./engine")(db,[]);
  await assert.rejects(require("./battle")(db,limited,R).optimize(main,keys,new Map(),0,undefined,other),/부족/);
  // Cover low-level cores and every owned doll, including the short last party.
  const all=[...sim.dolls.keys()],book=B.initKeys();
  for(let start=0;start<all.length;start+=5){
    const group=all.slice(start,start+5);
    const input={team:group.map(A.preset),enemy:B.foe()};
    const res=await A.remoldOnly(input,book,new Map());
    const used=new Set();
    for(const id of group){
      const p=res.plans.get(id),g=sim.evaluate(id,p.level,p.ids,used);
      assert.equal(p.level,sim.dolls.get(id).remolding_level);
      for(const [j,on]of g.active.entries())if(on)assert(sim.cores.get(id).milestones[j].required_core_level<=p.level);
      for(const uid of p.ids){assert(uid);used.add(uid)}
    }
    assert.equal(used.size,6*group.length);
    assert(res.checks.every(r=>Number.isFinite(r.after)));
  }
  console.log("mixed parties",all.length,"dolls",Math.ceil(all.length/5),"groups");
  console.log("cache parity",comparisons,"gear changes, insufficient inventory and cancellation OK");
})().catch(e=>{console.error(e);process.exitCode=1});
