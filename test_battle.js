"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R);
const keys=B.initKeys(), {bySkill,byItem}=B.keyIndex(keys);
const fixed=keys.records.filter(k=>k.slot);
const approx=(a,b)=>assert(Math.abs(a-b)<1e-7,String(a)+" != "+String(b));
assert.equal(fixed.length,378);assert.equal(bySkill.size,441);assert.equal(byItem.size,66);
assert.equal(fixed.filter(k=>!k.unlocked).length,0);
assert.deepEqual(B.importKeys(keys),keys);
const common=B.commonBook(keys);
assert.equal(common.records.length,63);
assert.equal(common.evolution,"max");
const panelLines=k=>k.effects.filter(e=>e.stat.startsWith("panel"));
for(const k of common.records){
  const lines=panelLines(k);
  assert.equal(lines.length,3);
  assert.equal(new Set(lines.map(e=>e.stat)).size,3);
  assert(lines.every(e=>e.value===5&&e.scope==="self"&&e.when==="always"));
  const native=db.catalog.data[k.doll_id].keys.find(x=>!x.s).base;
  const stat={"Attack Boost":"panelAtk","Health Boost":"panelHp","Defense Boost":"panelDef","Crit DMG":"panelCd","Crit Rate":"panelCr"}[native.name];
  assert.deepEqual(new Set(lines.map(e=>e.stat)),new Set(["panelAtk","panelCd",["panelDef","panelHp"].includes(stat)?stat:"panelCr"]));
  assert(k.instances.every(it=>!("bonus" in it)));
}
const oldKeys=B.importCommon([{doll_id:1001,effects:[{stat:"panelCr",value:3},{stat:"dmg",value:8}],instances:[{id:"old-original",bonus:{panelAtk:5}},{id:"old-copy",bonus:{panelCr:1}}]}]);
const restored=B.keyIndex(oldKeys).byItem.get("old-copy").k;
assert.deepEqual(panelLines(restored),panelLines(bySkill.get(10010907)));
assert.equal(restored.effects.at(-1).value,8);
const oldGang=B.importCommon([{doll_id:1035,name:"Echoes of the Stage",source:"reference",effects:[{stat:"dmg",value:5}]}]);
assert.deepEqual(B.keyIndex(oldGang).byItem.get("K1035-0").k,bySkill.get(10350907));
assert.equal(bySkill.get(10350907).effects.at(-1).when,"broken");
assert.equal(common.records.filter(k=>k.instances.length===1).length,60);
assert.deepEqual(common.records.filter(k=>k.instances.length===2).map(k=>k.doll_id),[1044,1070,1079]);
assert.deepEqual(B.importCommon(common),keys);
assert.throws(()=>B.importCommon([fixed[0]]));
assert.throws(()=>B.importCommon([{skill_id:fixed[0].skill_id,unlocked:false}]));
assert.equal(B.importKeys([{...fixed[0],unlocked:false}]).records.find(k=>k.skill_id===fixed[0].skill_id).unlocked,true);
assert.equal(B.keyIndex(B.importCommon([{doll_id:1044,copies:0}])).byItem.size,65);
assert.equal(B.keyIndex(B.importCommon([{doll_id:1001,copies:1}])).byItem.size,67);
for(const k of keys.records)for(const e of k.effects)assert(e.when.split(/[|+]/).every(v=>Object.hasOwn(R.flags,v)));
assert.throws(()=>B.importKeys([{skill_id:10790907,instances:[{id:9000000000000000001}]}]));
assert.throws(()=>B.importKeys([{skill_id:10790907,effects:[{stat:"dmg",value:22,when:"wrong"}]}]));
assert.throws(()=>B.importKeys([{doll_id:1079,slot:0,instances:Array(5).fill({id:"x"})}]));
assert.throws(()=>B.importKeys([fixed[1],fixed[1]]));
const gunsmoke=(...ids)=>({team:ids.map(i=>B.member(i)),enemy:B.foe()});
const input=(...ids)=>({team:ids.map(i=>B.member(i)),enemy:{...B.foe(),circle:0,aid:false,compareHP:false}});
const score=(s,k=keys,p=new Map())=>B.compile(s,k).run(p);
const first=(s,k,p)=>score(s,k,p).results[0].rows[0];
const ref=B.hit(3856,4150,3856,130,224,50,151,1);
assert.equal(ref.normal,8605);assert.equal(ref.critical,12994);approx(ref.expected,10799.5);
assert.equal(B.hit(1000,5000,1000,50,225,100,180,2,30,true).expected,500);
assert.equal(B.hit(1000,0,1000,100,0,140,160,0).expected,1600);
assert.equal(B.hit(1000,0,1000,100,0,100,160,0,100,false,0,false).expected,1000);
{
  const s=input(1079,1044),[p,q]=s.team;
  p.common=["K1079-0","K1079-1"];assert.throws(()=>score(s));
  p.common=["K1079-0"];q.common=["K1079-0"];assert.throws(()=>score(s));
  q.common=["K1079-1"];
  const k=B.importKeys([{skill_id:10790907,instances:[{id:"K1079-0",bonus:{panelCr:5}},{id:"K1079-1"}]}]);
  const x=score(s,k);
  for(const [i,r] of x.results.entries()){
    assert.equal(r.initial.cr,25);assert.equal(r.initial.cd,125);
    assert.equal(r.initial.atk,Math.ceil(s.team[i].pow*1.05));
  }
  const three=input(1079);
  three.team[0].common=["K1079-1","K1044-1","K1070-1"];
  const trio=score(three).results[0];
  assert.equal(trio.initial.cr,35);assert.equal(trio.initial.cd,135);
  assert.equal(trio.initial.atk,Math.ceil(three.team[0].pow*1.15-1e-9));
  const phase=20;assert.equal(first(s).agg.dmg,phase);p.flags.push("fast");assert.equal(first(s).agg.dmg,phase+10);
  s.enemy.compareMove=true;s.enemy.mobility=10;assert.equal(first(s).agg.dmg,phase);
  s.enemy.mobility=9;assert.equal(first(s).agg.dmg,phase+10);
  s.enemy.compareMove=false;
  const modified=B.importKeys([{doll_id:1079,slot:0,effects:[{stat:"dmg",value:14,when:"fast"}]}]);
  assert.equal(first(s,modified).agg.dmg,phase+14);
  p.fixed=[10440904];assert.throws(()=>score(s));
  p.fixed=[10790901,10790902,10790903,10790904];assert.throws(()=>score(s));
  p.fixed=[10790905];s.enemy.def=8300;s.enemy.down=20;p.weapon=10095;
  assert.equal(first(s).defense,4150);assert.equal(first(s).agg.down,30);
  p.fixed=[10790901,10790905];p.flags.push("creed");
  assert.equal(first(s).agg.atk,10);assert.equal(first(s).agg.cd,20);
  p.attachments=[20023,20056];assert.equal(score(s).results[0].set,undefined);
  p.attachments.push(20096);assert.equal(score(s).results[0].set.id,12);
  assert.equal(first(s).agg.dmg,phase+70);
  p.panel=true;assert.equal(first(s).cr,p.crit);assert.equal(first(s).atk,Math.ceil(p.pow*1.1));
  p.attachments.push(20069);assert.throws(()=>score(s));p.attachments=[];
  p.weapon=10012;assert.throws(()=>score(s));
}
{
  const s=input(1044,1070),[v,h]=s.team;
  v.fixed=[10440904];v.weapon=10012;s.enemy.large=true;
  v.actions[0].el=1;s.enemy.flags=["burn"];h.actions[0].el=1;
  const x=score(s);assert.equal(x.results[1].rows[0].agg.dmg,40);
  assert.equal(x.results[0].rows[0].bonus,Math.ceil(x.results[0].initial.atk*.15));
  v.actions[0].fixed=true;assert.equal(first(s).bonus,0);
  v.actions[0].fixed=false;v.common=["K1044-0","K1070-0"];assert.equal(first(s).agg.atk,0);
  s.enemy.flags.push("burnStart");assert.equal(first(s).agg.atk,8);
  v.flags.push("higher");assert.equal(first(s).agg.dmg,50);
  s.enemy.compareHP=true;s.enemy.currentHP=900;v.currentHP=900;
  assert.equal(first(s).agg.dmg,40);s.enemy.currentHP=901;assert.equal(first(s).agg.dmg,50);
  h.fixed=[10700905];h.flags=["mark"];h.actions[0].rounds="heavy";
  assert.equal(score(s).results[1].rows[0].weak,2);
  h.actions[0].rounds="light";assert.equal(score(s).results[1].rows[0].weak,2);
}
{
  const s=input(1070),b=s.team[0],g=db.inventory.growth_data.find(g=>g.options.some(o=>o.skill_group_id===21011)&&[2,4].includes(g.slot_type));
  const p=B.empty(1070);
  assert(g);p.ids[sim.cores.get(1070).allowed_slot_types.indexOf(g.slot_type)]=g.instance_id;
  const map=new Map([[1070,p]]);b.received=2;const x=score(s,keys,map).results[0];
  assert(x.reflection>0);approx(x.subtotal,x.rows[0].amount+x.reflection);
}
{
  const s=input(1070);const a=s.team[0].actions[0];a.count=3;a.targets=4;
  assert.throws(()=>score(s));assert.equal(B.upgradeParty(s).team[0].actions[0].targets,1);
  a.targets=1;a.aoe=true;approx(first(s).amount,first(s).expected*3);
  s.team[0].actions.push({...a,count:2,targets:1});approx(score(s).total,first(s).expected*5);
  s.team[0].weapon=10019;assert.equal(first(s).agg.dmg,30);
}
{
  const s=input(1079),p=B.empty(1079);p.ids=sim.solve(1079,60);
  const map=new Map([[p.id,p]]);
  const self=first(s,keys,map);
  s.team[0].actions[0].summon=true;const pet=first(s,keys,map);
  assert(self.atk>pet.atk);assert.equal(pet.agg.dmg,28);
}
{
  const s=input(1044,1047,1070);const c=B.compile(s,keys),u=c.units(new Map());
  const a=(n)=>({...R.eff("atk",n,"always","party","coop"),name:"coop"});
  u[0].list=[a(.2)];u[1].list=[a(.6)];u[0].party=[80,110];u[1].party=[80,110];
  const r=c.score(u,true);assert.equal(r.flowers,2);
  approx(r.results[2].rows[0].agg.atk,3.6);approx(r.results[1].rows[0].agg.atk,.6);
  assert.equal(r.results[2].rows[0].agg.dmg,7);
}
{
  const s=gunsmoke(1079,1044);
  const [a,b]=s.team;
  assert.equal(first(s).defense,5000);assert.equal(first(s).weak,2);
  assert.equal(first(s).agg.atk,40);assert.equal(first(s).agg.dmg,90);
  assert.equal(score(s).results[1].rows[0].cr,50);
  assert.equal(score(s).results[1].rows[0].agg.dmg,100);
  s.enemy.down=20;assert.equal(first(s).defense,4000);
  a.fixed=[10790905];assert.equal(first(s).defense,3500);
  a.weapon=10095;assert.equal(first(s).defense,2500);
  s.enemy.broken=false;assert.equal(first(s).agg.dmg,10);
  b.actions[0].fixed=true;assert.equal(score(s).results[1].rows[0].weak,0);
  b.actions[0].targets=2;assert.throws(()=>score(s));
}
for(const w of B.weapons.values()){
  const id=+Object.keys(db.catalog.data).find(k=>db.catalog.data[k].type===w.weapon_category_id);
  const s=input(id);s.team[0].weapon=w.instance_id;
  assert(Number.isFinite(score(s).total));
}
for(const id of sim.dolls.keys()){
  const s=input(id);
  const p=B.empty(id);p.ids=sim.solve(id,p.level);
  const map=new Map([[id,p]]);
  for(const slot of [1,4]){
    s.team[0].fixed=fixed.filter(k=>k.doll_id===id&&k.slot>=slot&&k.slot<=slot+2).map(k=>k.skill_id);
    assert(Number.isFinite(score(s,keys,map).total));
  }
}
async function test(){
  const s=gunsmoke(1079,1044,1070,1047,1052);
  const [a,b,c,d,e]=s.team;
  s.enemy.flags=["hydro","burn","burnStart","acid"];
  a.weapon=10095;a.fixed=[10790905];a.common=["K1079-0"];a.attachments=[20023,20056,20096];
  a.actions=[B.action(1079,1)];a.flags=["fast"];
  b.weapon=10012;b.actions[0].el=1;b.phaseHits=2;
  c.weapon=10019;c.flags=["alone","higher"];c.common=["K1070-0"];
  d.weapon=10054;e.weapon=10004;e.actions[0].aoe=true;e.actions[0].el=3;
  const p=B.empty(1052);p.ids=sim.solve(1052,60);e.locked=true;
  const outsider=B.empty(1001);outsider.ids=sim.solve(1001,1,0,new Set(p.ids));
  const plans=new Map([[1052,p],[1001,outsider]]);
  const opt=await B.optimize(s,keys,plans);
  assert(opt.after.total>opt.before.total);
  assert.deepEqual(opt.next.get(1052),p);assert.deepEqual(opt.next.get(1001),outsider);
  assert.equal(new Set([...opt.next.values()].flatMap(p=>p.ids)).size,36);
  assert.equal(opt.after.total,score(s,keys,opt.next).total);
  const solo=await B.optimize(s,keys,opt.next,1079);assert(solo.after.total>=opt.after.total);
  for(const id of [1044,1070,1047,1052,1001])assert.deepEqual(solo.next.get(id),opt.next.get(id));
  const stats={keys:fixed.length,common_templates:63,common_instances:byItem.size,max_evolution_instances:byItem.size,automatic_fixed:fixed.filter(k=>k.effects.length||R.fixedStack[k.doll_id*10+k.slot]).length,
   weapon_instances:B.weapons.size,formula_reference:ref,synthetic_test:{before:opt.before.total,after:opt.after.total,candidates:opt.tested,distinct_ids:36},live_replay_verified:false};
  fs.writeFileSync("data/keys.json",JSON.stringify(common,null,2));
  fs.writeFileSync("data/battle_validation.json",JSON.stringify(stats,null,2));
  console.log(JSON.stringify(stats));
}
test().catch(e=>{console.error(e);process.exitCode=1});
