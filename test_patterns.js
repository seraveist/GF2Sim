"use strict";
const fs=require('fs'),db=require('./data/simulator.json'),sim=require('./engine')(db),R=require('./rules')(),B=require('./battle')(db,sim,R),A=require('./recommend')(db,sim,B,R),book=B.initKeys();const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const assert=require("node:assert/strict"),dir="편성검증_v7.1/",load=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const tests=load(dir+"탐색검증.json"),stats=load(dir+"변경요약.json");
const all=["흙먼지 전선 · 티폰 단일 보스 · 서클 9-1 이상  |  리몰딩 배치 검증","",
"v7의 무기, 무기 파츠, 고유키, 공용키를 고정하고 리몰딩만 재탐색했습니다.",
"단일·범위 비중은 현재 장비에서 그 옵션이 적용되는 본체 공격을 기준으로 반올림했습니다.",
"본체 지원·반격·턴 외 공격을 포함하고, 소환물과 고정 피해는 분모에서 제외합니다.",
"활성 단계와 보스 조건을 구분합니다. 각 효과의 기여는 다른 조건을 유지하고 한 효과씩 제외해 확인했습니다.",
"이 수치는 두 표본의 비교용 추정치입니다. 실제 전투 로그나 전수 탐색 결과가 아닙니다.",""];
let checked=0,casts=0;
for(const [id,d] of sim.dolls){
  const ids=[id,...[1044,1078,1047,1052,1074].filter(x=>x!==id).slice(0,4)];
  for(const high of [true,false]){
    const b=A.pattern(id,ids,high);
    assert(b.actions.every(x=>typeof x.aoe==="boolean"));
    for(const a of b.actions)if(a.skillIndex!=null){
      const tags=db.catalog.data[id].actions[a.skillIndex].tags;
      if(tags.some(t=>/^aoe$/i.test(t)))assert(a.aoe,d.name+" "+a.name);
      else if(tags.includes("Targeted"))assert(!a.aoe,d.name+" "+a.name);
      casts++;
    }
    checked++;
  }
}
assert.equal(checked,126);
for(const [ix,test] of tests.entries()){
 const prev=load("편성검증_v7/"+test.name+".json"),next=load(dir+test.name+".json");
 const plans=new Map(next.plans.map(p=>[p.id,p])),old=new Map(prev.plans.map(p=>[p.id,p]));
 const keys=B.importKeys(next.keys),{main,other}=A.patternScenarios(next.state);
 assert.deepEqual(next.keys,prev.keys);
 assert.deepEqual(next.state.team.map(x=>x.id),groups[ix]);
 assert.equal(new Set([...plans.values()].flatMap(p=>p.ids)).size,30);
 assert(!Object.hasOwn(test.search,"practical"));
 assert(test.search.final>=test.search.start);
 assert(test.search.after.mainUse+test.search.after.subUse>test.search.before.mainUse+test.search.before.subUse);
 assert.equal(test.search.after.excess+test.search.after.duplicate,test.search.finalWaste);
 for(const [j,s]of [main,other].entries()){
   const c=B.compile(s,keys);
   assert.equal(c.run(plans).total,test.checks[j].after);
   assert.equal(c.run(old).total,test.checks[j].before);
   assert(test.checks[j].after>0);
 }
 const n=next.plans.reduce((n,p)=>n+p.ids.filter(x=>!old.get(p.id).ids.includes(x)).length,0);
 assert.equal(n,stats[ix].stats.remold);
 all.push(stats[ix].title+"    리몰딩 "+n+"개 교체    장비·키 변경 0건",
 "협동 중복과 옵션 상한 초과 "+test.search.finalWaste+"레벨 · 같은 성장 데이터 중복 0개",
 "한 번에 두 슬롯과 파티원 재배분을 포함해 "+test.trials.toLocaleString("ko-KR")+"회 비교",
 "보유 코어 레벨에서 열 수 있는 단계 기준입니다.","");
 for(const [j,b] of main.team.entries()){
   const id=b.id,d=sim.dolls.get(id),p=plans.get(id);
   for(const key of ["fixed","common","attachments","weapon"])assert.deepEqual(b[key],prev.state.team[j][key]);
   assert.equal(p.level,d.remolding_level);
   const g=sim.evaluate(id,p.level,p.ids),x=B.patternReport(main,keys,plans,id),y=B.patternReport(other,keys,plans,id);
   const slots=p.ids.flatMap((uid,k)=>old.get(id).ids.includes(uid)?[]:[k+1]);
   const active=x.gates.filter(h=>h.active).length,eligible=x.gates.filter(h=>!h.locked).length;
   assert.equal(active,g.count);assert(!x.gates.some(h=>h.locked&&h.active));
   assert.equal(x.singlePct+x.areaPct,100);assert.equal(y.singlePct+y.areaPct,100);
   if([1077,1025].includes(id))assert.equal(x.singlePct,100);
   if([1052,1078,1071].includes(id))assert.equal(x.areaPct,100);
   if(id===1079){assert(x.areaPct>0&&x.singlePct>0);assert(x.pet>0)}
   if(id===1048)assert(x.rows.some(r=>r.name.includes("그을음")&&r.action.mode==="out"&&!r.action.aoe));
   if(id===1074){
      assert.equal(x.areaPct,100);assert(y.areaPct<100&&y.areaPct>0);
      for(const r of x.rows)for(const stat of ["cd","dmg"])assert(r.lines.filter(e=>e.name.includes("· 공진")&&e.stat===stat&&!e.name.includes("꽃눈")).length<=1);
   }
   for(const h of x.gates){
     if(h.key===40)assert(h.value===0);
     if(h.key===20&&!h.locked)assert(h.value>0);
   }
   const top=x.effects.filter(e=>e.gain>1e-7).sort((a,b)=>b.gain-a.gain).slice(0,5).map(e=>e.name+" "+e.effective);
   const s=x.gates[5];
   const flower=sim.cores.get(id).milestones[5];
   const note=s.locked?"코어 레벨 미달":(s.active?"활성":"미활성")+" · "+(s.key===40?"보스 1기라 2기 명중 효과 미발동":s.key===70||s.key===160?"치명타 시 안정 피해":s.value>0?"보스전 기여 가능":"표본의 일반 피해 기여 없음");
   all.push(d.name+"  Lv."+p.level+"    "+active+"/"+eligible+"단계    "+(slots.length?"교체 슬롯 "+slots.join(", "):"파츠 유지"),
    "  단일 / 범위     안정 붕괴 "+x.singlePct+" / "+x.areaPct+"%     안정 유지 "+y.singlePct+" / "+y.areaPct+"%",
    "  기여 옵션      "+top.join(" · "),
    "  꽃 단계        "+note+"    "+flower.description_plain,
    "  공격 판정      "+x.rows.map(r=>r.name+" ("+(r.action.fixed?"고정":(r.action.summon?"소환물 ":"")+(r.action.aoe?"범위":"단일"))+")").join(" · "),"");
 }
}
all.push("참고한 프로젝트와 전투 가정은 전투계산.md에 있습니다. 교체할 파츠의 정확한 번호는 v7_대비_파츠_교체표.txt를 확인하세요.");
fs.writeFileSync(dir+"리몰딩_판정과_추천근거.txt","\uFEFF"+all.join("\r\n"));
console.log({profiles:checked,mainSkillSamples:casts,groups:tests.length,lockedGear:true,qualityImproved:true});
