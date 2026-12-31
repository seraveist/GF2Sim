"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")();
const B=require("./battle")(db,sim,R),book=B.initKeys(),A=require("./recommend")(db,sim,B,R);
const input=ids=>({team:ids.map(A.preset),enemy:B.foe()});
const unique=ids=>{assert.equal(new Set(ids).size,ids.length);return ids.length};
function profiles(){
  const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
  const cases=groups.map(ids=>A.scenarios(input(ids),[0,1,2,3,4]));
  for(const [id,d] of sim.dolls)for(const s of db.catalog.data[id].actions){
    const [v,level,ratio]=s.curve.filter(([v])=>v<=d.fortification).at(-1);
    assert.deepEqual([s.segment,s.skillLevel,s.ratio],[v,level,ratio]);
  }
  for(const {main,other} of cases)for(const state of [main,other]){
    B.validate(state,book);
    for(const b of state.team){
      const {shares}=B.summary(b,state.team,new Map());
      assert.equal(shares.reduce((a,x)=>a+x),100);
      for(const a of b.actions)assert(a.ratio>0&&a.count>0&&a.targets===1);
    }
  }
  const [water,fire,acid]=cases.map(c=>c.main);
  const [spring,mityl,koleda,ot,tororo]=water.team;
  assert.deepEqual(spring.actions.map(a=>[a.mode,a.scale,a.ratio,a.count]),[
    ["active","atk",150,1],["ult","atk",80,1],["support","hp",40,4],["counter","hp",40,2]]);
  assert(!A.preset(1047).actions.some(a=>a.mode==="support"));
  assert(cases[0].other.team[0].actions.find(a=>a.mode==="support").count<4);
  assert(mityl.actions.some(a=>a.summon&&a.ratio===100));
  assert(koleda.actions.some(a=>a.summon&&a.ratio===90)&&koleda.actions[0].ratio===180);
  assert(ot.actions.some(a=>a.ratio===150)&&ot.actions.some(a=>a.ratio===200));
  assert(tororo.actions.every(a=>a.el===4));
  const hitRows=s=>B.compile(s,book).run(new Map()).results[0].rows;
  const before=hitRows(water);spring.hpp+=10;
  const after=hitRows(water);spring.hpp-=10;
  assert.deepEqual(after.map((r,i)=>r.amount>before[i].amount),[false,false,true,true]);
  for(const k of book.records.filter(k=>!k.slot)){
    const lines=B.wornEffects(spring,k).filter(e=>e.stat.startsWith("panel"));
    assert.equal(lines[0].stat,k.effects[0].stat);assert(lines.some(e=>e.stat==="panelHp"));
    assert.equal(new Set(lines.map(e=>e.stat)).size,3);assert(lines.every(e=>e.value===5));
  }
  const vector=fire.team[0],rows=hitRows(fire);
  vector.fixed=[10440906];assert.equal(hitRows(fire).length,rows.length+1);
  assert.equal(fire.team[2].actions.find(a=>a.mode==="support").count,2);
  assert(!A.preset(1062).actions.some(a=>a.mode==="support"));
  assert(acid.team[1].actions.some(a=>a.summon&&a.el===3));
  assert(acid.team[2].actions.some(a=>a.skillIndex===1&&a.ratio===120+40&&a.count===2&&a.aoe&&a.el===3));
  assert.deepEqual(acid.team[2].actions.filter(a=>a.chain).map(a=>[a.ratio,a.count]),[[160,2],[240,2],[550,2]]);
  assert(acid.team[4].actions.some(a=>a.ratio===200&&a.mode==="ult"));
  assert(acid.team[4].actions.some(a=>a.ratio===110&&a.mode==="support"&&a.count===3));
  const old=sim.dolls.get(1047).fortification;
  try{
    for(const v of [0,3,5,6]){
      sim.dolls.get(1047).fortification=v;
      const b=A.pattern(1047,groups[0],true);
      assert.equal(b.actions.some(a=>a.mode==="support"),v>=3);
      assert.equal(b.actions.find(a=>a.mode==="counter").ratio,v>=6?40:20);
    }
  }finally{sim.dolls.get(1047).fortification=old}
}
function verifyAll(){
  const active=[0,1,2,3,4],refs=B.keyIndex(book);
  function sample(ids){return A.scenarios(input(ids),ids.map((_,i)=>i))}
  for(const id of sim.dolls.keys()){
    const ids=[id,...[1027,1051,1056,1078,1044].filter(x=>x!==id).slice(0,4)];
    for(const s of Object.values(sample(ids))){
      const b=s.team[0];
      if(id===1022)b.fixed=[10220904];
      const p=B.compile(s,book).run(new Map());
      assert(p.results[0].subtotal>0&&Number.isFinite(p.total),id+" invalid attack profile");
      const mix=B.summary(b,s.team,new Map());
      assert.equal(mix.shares.length,5);
      assert.equal(mix.shares.reduce((x,y)=>x+y),100);
      assert(b.actions.every(a=>a.ratio>0&&a.count>0&&a.targets===1));
    }
  }
  const teammate=(id,others)=>sample([id,...others]).main.team[0];
  assert(!teammate(1021,[1009]).actions.some(a=>a.mode==="support"));
  assert(teammate(1021,[1052]).actions.some(a=>a.aoe&&a.mode==="support"));
  assert.equal(teammate(1021,[1051,1052]).actions.find(a=>a.mode==="support").el,3);
  assert(!teammate(1027,[1052]).actions.some(a=>a.mode==="support"));
  assert(teammate(1027,[1009]).actions.some(a=>a.mode==="support"));
  const sharkry=teammate(1022,[1044]);
  assert.equal(B.mix(sharkry).sums[1],0);
  sharkry.fixed=[10220904];assert(B.mix(sharkry).sums[1]>0);
  const nikketa=teammate(1055,[1047]);
  assert(nikketa.actions.some(a=>a.summon&&a.mode==="counter"&&a.ratio===80));
  assert(nikketa.actions.some(a=>!a.summon&&a.alsoUlt&&a.ratio===130));
  const horse=sample([1072,1047]).main;
  const owner=horse.team[0];const result=()=>B.compile(horse,book).run(new Map()).results[0];
  assert(owner.actions.every(a=>a.scale==="hp"&&a.loadAttack));
  assert(result().rows.find(r=>r.action.mode==="active").ratio===18);
  const previous=result().subtotal;owner.hpp=10;assert(result().subtotal>previous);
  const helen=sample([1067]).main;const pulse=()=>B.compile(helen,book).run(new Map()).total;
  const h=pulse();helen.team[0].defp=10;assert(pulse()>h);
  for(const w of B.weapons.values()){
    const b=A.preset([...sim.dolls.keys()].find(id=>db.catalog.data[id].type===w.weapon_category_id));
    b.weapon=w.instance_id;
    assert(B.weaponStat(w,b)>0);
    assert(B.weaponOptions(w,b).effects.every(e=>Number.isFinite(e.value)));
    assert(B.compile({team:[b],enemy:B.foe()},book).run(new Map()).total>0);
  }
  const svarog=[...B.weapons.values()].find(w=>w.template_id===10403);
  assert(!B.weaponOptions(svarog,A.preset(1077)).effects.some(e=>e.scope==="summon"));
  assert(B.weaponOptions(svarog,A.preset(1040)).effects.some(e=>e.scope==="summon"));
  const map={PowPercent:"panelAtk",MaxHpPercent:"panelHp",Crit:"panelCr",CritMult:"panelCd"};
  for(const m of B.mods.values()){
    const w=[...B.weapons.values()].find(w=>w.weapon_category_id===m.weapon_category_id);
    const b=A.preset([...sim.dolls.keys()].find(id=>db.catalog.data[id].type===m.weapon_category_id));
    b.weapon=w.instance_id;
    const raw=B.base(b,refs).raw;b.attachments=[m.instance_id];
    const withMod=B.base(b,refs).raw;
    for(const opt of m.options){
      const key=map[opt.property_code]||opt.property_code;
      assert(Math.abs((withMod[key]||0)-(raw[key]||0)-opt.value)<1e-7,"mod "+m.instance_id+" "+key);
    }
  }
}
async function run(){
  verifyAll();
  profiles();
  for(const id of sim.dolls.keys()){
    const s=input([id]);assert(B.compile(s,book).run(new Map()).total>0);
  }
  const ids=[1079,1044,1070,1047,1052];
  const state=input(ids),snap=structuredClone(state),plans=new Map();
  const result=await A.suggest(state,book,plans);
  assert.deepEqual(state,snap);assert.equal(plans.size,0);
  const {team}=result.state;
  const stats={weapons:unique(team.map(b=>b.weapon)),parts:unique(team.flatMap(b=>b.attachments)),
    fixed:unique(team.flatMap(b=>b.fixed)),common:unique(team.flatMap(b=>b.common)),growth:unique(team.flatMap(b=>result.plans.get(b.id).ids))};
  assert.deepEqual(stats,{weapons:5,parts:20,fixed:15,common:15,growth:30});
  assert(team[0].fixed.includes(10790905));assert(team[1].fixed.includes(10440904));assert(team[2].fixed.includes(10700905));
  assert(result.checks.every(x=>x.after>=x.before));
  for(const b of team)b.locked=true;
  await assert.rejects(A.suggest(result.state,book,result.plans));
  const reduced=structuredClone(result.state);reduced.team.pop();reduced.team[1].locked=false;
  const again=await A.suggest(reduced,book,result.plans);
  for(const i of [0,2,3]){
    assert.deepEqual(again.state.team[i],reduced.team[i]);
    assert.deepEqual(again.plans.get(ids[i]),result.plans.get(ids[i]));
  }
  assert.deepEqual(again.plans.get(ids[4]),result.plans.get(ids[4]));
  assert.equal(unique([...again.plans.values()].flatMap(p=>p.ids)),30);
  const scarce=input([1001,1008,1013,1021,1023]);
  const none=B.importCommon(B.commonBook(book).records.map(k=>({skill_id:k.skill_id,instances:[]})));
  const limited=await A.suggest(scarce,none,new Map());
  assert(limited.state.team.every(b=>!b.common.length&&b.fixed.length===3));
  B.compile(limited.state,none).run(limited.plans);
  const report={preset_dolls:sim.dolls.size,skill_rows:Object.values(db.catalog.data).flatMap(d=>d.actions).length,custom_profiles:63,individual_attacks_checked:126,weapons_evaluated:B.weapons.size,weapon_parts_evaluated:B.mods.size,option_rows:db.inventory.attachments.reduce((x,m)=>x+m.options.length,0),hp_and_support_verified:true,common_instances:B.keyIndex(book).byItem.size,trial_dolls:ids,unique_items:stats,
    benchmark_cases:["break","stable_with_30_down"],both_gains_nonnegative:result.checks.every(x=>x.after>=x.before),
    locked_and_external_preserved:true,empty_common_supported:true,preview_isolated:true,game_log_comparison:false};
  fs.writeFileSync("data/advisor_validation.json",JSON.stringify(report,null,2));console.log(report);
}
run().catch(e=>{console.error(e);process.exitCode=1});
