"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),db=require("./data/simulator.json");
const sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const folder="편성검증_v7/",load=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const records=load(folder+"탐색검증.json"),sums=load(folder+"변경요약.json");
const out=["흙먼지 전선   |   티폰 단일 보스   |   서클 9-1 이상   |   v6 → v7",
  "리몰딩에서 달라진 부분만 정리했습니다. 교체 수는 선택 기준에서 제외했습니다.","",
  "유효 레벨은 안정 붕괴·유지 중 적어도 한 표본에서 공격에 기여하는 레벨입니다.",
  "협동은 파티 최고치만 한 번 셉니다. 치명타 시 고정 안정 피해와 진동 충격은 별도로 평가합니다.",
  "인형별 주·부옵션은 상한 적용 전 장착 레벨입니다. 0은 해당 옵션이 없다는 뜻입니다.",
  "장착 레벨에는 생존용이나 발동하지 않는 옵션도 포함됩니다. 효과가 같고 파츠 번호만 바뀐 경우에는 교체 수만 셉니다.",
  "피해 지표는 두 표본의 추정치입니다. 같은 편성에서 무기·무기 파츠·고유키·공용키를 유지했습니다.",""];
const percent=({before,after})=>{const x=100*(after/before-1);return (x>0?"+":"")+x.toFixed(3)+"%"};
const evalPlan=p=>sim.evaluate(p.id,p.level,p.ids);
const planMap=x=>new Map(x.plans.map(p=>[p.id,p]));
const level=(g,id)=>g.effects.find(e=>e.id===id)?.raw||0;
const effect=(g,id)=>g.effects.find(e=>e.id===id)?.effective||0;
const coopIds=[13001,13002,23001,23002,23003,23004,23005,23006];
const sum=list=>list.reduce((s,x)=>s+x,0);
// A relaxation for main levels only. Permit unlimited copies, ignore substats and
// milestones, and allow any mix of personal and party stats for each slot type.
function mainBound(main,other,keys){
  const items=new Map(),max=[0,0,0,0,0];
  for(const [uid,p]of sim.parts){
    const opts=p.options.filter(o=>o.skill_group_id<20000);
    assert.equal(opts.length,1);
    const o=opts[0],t=p.slot_type;
    assert.equal(o.point_type,t);
    max[t]=Math.max(max[t],o.level);
    items.set(o.skill_group_id,{uid,t});
  }
  let bound=0;
  for(const t of sim.types){
    const shared=new Map();
    let capacity=0,possible=0;
    for(const [j,{id}]of main.team.entries()){
      const slots=sim.cores.get(id).allowed_slot_types,room=max[t]*slots.filter(x=>x===t).length;
      if(!room)continue;
      capacity+=room;
      let self=0;
      for(const [k,item]of items)if(item.t===t){
        const p=B.empty(id);
        p.ids[slots.indexOf(t)]=item.uid;
        const probe=B.patternQuality(main,keys,new Map([[id,p]]),other);
        if(!probe.details[j].lines.some(l=>l.id===k&&l.level))continue;
        const cap=sim.skills.get(k).maximum_level;
        if(coopIds.includes(k))shared.set(k,cap);
        else self+=cap;
      }
      possible+=Math.min(room,self);
    }
    bound+=Math.min(capacity,possible+sum([...shared.values()]));
  }
  return bound;
}
function verify(data,expected,main,other,keys){
  const plans=planMap(data),all=data.plans.map(evalPlan),q=B.patternQuality(main,keys,plans,other);
  // This snapshot records the v7 scoring scale. v7.1 changes utilization,
  // but the active levels, caps and ownership of this fixture must still match.
  const counts=d=>[d.main,d.sub,d.excess,d.duplicate,d.offType,d.critWaste,d.stableDamage];
  assert.deepEqual(counts(q),counts(expected));
  const byId=d=>d.lines.map(l=>[l.id,l.level]).sort((a,b)=>a[0]-b[0]);
  for(const [i,d]of q.details.entries()){
    assert.equal(d.id,expected.details[i].id);
    assert.deepEqual(counts(d),counts(expected.details[i]));
    assert.deepEqual(byId(d),byId(expected.details[i]));
  }
  const weighted=sum(expected.details.flatMap(d=>d.lines.map(l=>l.level*(l.id<20000?2.5:2)*(.5+.5*l.exposure))));
  const oldPoints=weighted-3*(expected.duplicate+expected.excess)-.6*(expected.offType+expected.critWaste+expected.untriggered)+1.25*expected.stableDamage;
  assert(Math.abs(expected.points-oldPoints)<1e-8);
  assert.equal(plans.size,5);
  const used=new Set();
  for(const p of plans.values()){
    assert.equal(p.level,sim.dolls.get(p.id).remolding_level);
    sim.evaluate(p.id,p.level,p.ids,used);
    assert.equal(p.ids.length,6);
    for(const uid of p.ids){assert(sim.parts.has(uid));used.add(uid)}
  }
  assert.equal(used.size,30);
  const waste=sum(all.flatMap(g=>g.effects.map(e=>Math.max(0,e.raw-e.max))));
  assert.equal(q.excess,waste);
  let repeated=0;
  for(const id of coopIds){
    const vals=all.map(g=>effect(g,id));
    repeated+=sum(vals)-Math.max(...vals);
    const lines=q.details.flatMap(d=>d.lines.filter(l=>l.id===id));
    assert(lines.length<=1);
    assert(sum(lines.map(l=>l.level))<=Math.max(...vals));
  }
  assert.equal(q.duplicate,repeated);
  for(const k of ["main","sub","duplicate","excess","offType","critWaste","stableDamage"])assert.equal(q[k],sum(q.details.map(d=>d[k])));
  for(const d of q.details){
    assert.equal(d.main,sum(d.lines.filter(l=>l.id<20000).map(l=>l.level)));
    assert.equal(d.sub,sum(d.lines.filter(l=>l.id>=20000).map(l=>l.level)));
    for(const l of d.lines){
      assert(l.exposure>=0&&l.exposure<=1);
      assert(l.level>=0&&l.level<=effect(evalPlan(plans.get(d.id)),l.id));
      if(l.level)assert(l.exposure>0);
    }
    if(d.id===1074)for(const base of [22000,24000])assert(d.lines.filter(l=>l.id>base&&l.id<=base+5).length<=1);
  }
  return expected;
}
assert.equal(records.length,3);
for(const [i,t] of records.entries()){
  const prev=load("편성검증_v6/"+t.name+".json"),next=load(folder+t.name+".json");
  assert.deepEqual(next.state,prev.state);
  assert.deepEqual(next.keys,prev.keys);
  assert.equal(next.captured_at,prev.captured_at);
  const {main,other}=A.patternScenarios(next.state),keys=B.importKeys(next.keys);
  assert(main.enemy.broken&&!other.enemy.broken);
  const old=planMap(prev),current=planMap(next),s=t.search;
  const a=verify(prev,s.before,main,other,keys),b=verify(next,s.after,main,other,keys);
  assert.equal(b.duplicate+b.excess+b.offType+b.critWaste,0);
  assert(b.main>=a.main&&b.sub>a.sub&&b.points>a.points);
  const limit=mainBound(main,other,keys);
  console.log(t.name,"main",b.main,"upper bound",limit);
  assert.equal(b.main,limit);
  assert(!("practical" in s)&&s.final>=s.initial);
  for(const [j,scene]of [main,other].entries()){
    const engine=B.compile(scene,keys);
    assert.equal(t.checks[j].before,engine.run(old).total);
    assert.equal(t.checks[j].after,engine.run(current).total);
  }

  const brief=[["main","유효 주옵션"],["sub","유효 부옵션"],["duplicate","협동 중복"],["excess","상한 초과"],["offType","미적용 속성"],["critWaste","치명 강화 낭비"],["untriggered","공격 조건 미충족"]]
    .filter(([k])=>a[k]!==b[k]).map(([k,label])=>label+" "+a[k]+"→"+b[k]);
  out.push("━".repeat(44),sums[i].title+"   |   리몰딩 "+sums[i].stats.remold+"개 교체",brief.join("  ·  "));
  if(a.stableDamage!==b.stableDamage)out.push("별도 평가한 추가 안정 피해  "+a.stableDamage+"→"+b.stableDamage+"점");
  out.push("일반 피해 지표 변화   안정 붕괴 "+percent(t.checks[0])+"   안정 유지 "+percent(t.checks[1]),"");
  if(i===1){
    assert.equal(effect(evalPlan(current.get(1044)),13001),0);
    assert.equal(effect(evalPlan(current.get(1069)),13001),6);
    assert.equal(b.details.find(d=>d.id===1048).stableDamage,6);
    out.push("공격 협동은 벡터와 로렐라이가 각각 6레벨을 들던 배치에서 로렐라이만 6레벨을 담당하도록 변경했습니다.",
      "벡터의 생명 협동과 치료 강화는 이 편성의 공격 유효 레벨에 포함하지 않았습니다.","");
  }
  let n=0;
  for(const [j,m]of main.team.entries()){
    const id=m.id,p=old.get(id),q=current.get(id),v=evalPlan(p),w=evalPlan(q);
    const parts=q.ids.filter(x=>!p.ids.includes(x)).length;
    if(!parts)continue;
    n+=parts;
    const names=[...new Set([...v.effects,...w.effects].map(e=>e.id))].sort((a,b)=>a-b);
    const diff=names.filter(k=>level(v,k)!==level(w,k));
    const render=k=>sim.skills.get(k).name+" "+level(v,k)+"→"+level(w,k);
    const lines=["주옵션","부옵션"].map((l,index)=>[l,diff.filter(k=>Number(k>=20000)===index).map(render)]);
    const before=a.details[j],after=b.details[j];assert.equal(before.id,id);assert.equal(after.id,id);
    const title=[sim.dolls.get(id).name,parts+"개 교체"];
    if(before.sub!==after.sub)title.push("유효 부옵션 "+before.sub+"→"+after.sub);
    if(v.count!==w.count)title.push("활성 단계 "+v.count+"→"+w.count);
    out.push(title.join("  ·  "));
    for(const [l,items]of lines)if(items.length)out.push("  "+l+"    "+items.join(" · "));
    for(const e of v.effects.filter(e=>e.raw>e.max)){
      out.push("  상한 해소    "+e.name+"의 장착 레벨은 "+e.raw+"→"+level(w,e.id)+", 상한 적용 후에는 "+e.effective+"→"+effect(w,e.id));
    }
    const gate=sim.cores.get(id).milestones[5];
    if(v.active[5]!==w.active[5]){
      out.push("  6단계 "+(w.active[5]?"활성":"해제")+"    "+gate.description_plain);
      if(id===1052)out.push("  보스 한 기만 맞혀서는 발동하지 않아 산성 강타 5레벨과 진동 충격 1레벨을 선택했습니다.");
    }
    if(id===1074&&diff.some(k=>k>=22001&&k<=22005||k>=24001&&k<=24005))
      out.push("  공진    비물리 개인 강타와 강화에서 각각 최고 레벨 하나를 반영했습니다.");
    out.push("");
  }
  assert.equal(n,sums[i].stats.remold);
  console.log(sums[i].title,brief.join(", "),n+" swaps",s.joint+" joint");
}
if(db.schema_version==="7.0")fs.writeFileSync(folder+"리몰딩_달라진_부분.txt","\ufeff"+out.join("\r\n"),"utf8");
