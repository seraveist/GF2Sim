"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),db=require("./data/simulator.json");
const sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const prevDir="편성검증_v7/",dir="편성검증_v7.1/",names=["1_스프링필드","2_벡터","3_클루카이"];
const teams=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const load=file=>JSON.parse(fs.readFileSync(file,"utf8")),planMap=p=>new Map(p.plans.map(x=>[x.id,x]));
const grade=p=>sim.evaluate(p.id,p.level,p.ids);
const levels=g=>new Map(g.effects.map(x=>[x.id,x.raw]));
const quality=q=>[q.main,q.sub,q.duplicate,q.excess,q.mainUse.toFixed(3),q.subUse.toFixed(3),q.stableDamage,q.points.toFixed(3)];
async function run(){
 fs.mkdirSync(dir,{recursive:true});
 const tests=[];
 for(const [index,name]of names.entries()){
   const file=name+".json",prev=load(prevDir+file),old=planMap(prev),keys=B.importKeys(prev.keys);
   const result=await A.remoldOnly(prev.state,keys,old);
   const next={...prev,state:result.state,plans:[...result.plans.values()]};
   assert.deepEqual(prev,load(prevDir+file));
   assert.deepEqual(next.state,prev.state);
   const test={name,trials:result.trials,search:result.search,checks:result.checks};
   check(test,index,prev,next);
   fs.writeFileSync(dir+file,JSON.stringify(next));tests.push(test);
   console.log(name,quality(result.search.before),quality(result.search.after),result.search.final-result.search.start);
 }
 fs.writeFileSync(dir+"탐색검증.json",JSON.stringify(tests,null,2));
}
function check(test,index,prev,next){
 const old=planMap(prev),current=planMap(next),keys=B.importKeys(next.keys);
 const {main,other}=A.patternScenarios(next.state),s=test.search;
 assert.deepEqual(prev.state,next.state);assert.deepEqual(prev.keys,next.keys);
 assert.deepEqual(main.team.map(b=>b.id),teams[index]);
 assert(main.enemy.broken&&!other.enemy.broken&&main.enemy.circle===5&&other.enemy.circle===5);
 assert.equal(prev.captured_at,next.captured_at);
 for(const [plans,q]of [[old,s.before],[current,s.after]]){
   assert.deepEqual(B.patternQuality(main,keys,plans,other),q);
   const used=new Set(),party=new Map();
   let excess=0,dupes=0;
   for(const p of plans.values()){
     assert.equal(p.level,sim.dolls.get(p.id).remolding_level);
     const g=sim.evaluate(p.id,p.level,p.ids,used);
     for(const uid of p.ids){assert(sim.parts.has(uid));used.add(uid)}
     for(const e of g.effects){
       excess+=Math.max(0,e.raw-e.max);
       if(R.gr[e.id]?.[2]==="party"){
         const max=party.get(e.id)||0;dupes+=Math.min(e.effective,max);party.set(e.id,Math.max(e.effective,max));
       }
     }
   }
   assert.equal(used.size,30);assert.equal(q.duplicate,dupes);assert.equal(q.excess,excess);
   const sum=k=>q.details.reduce((a,d)=>a+d[k],0);
   for(const k of ["main","sub","duplicate","excess","mainUse","subUse"])assert(Math.abs(sum(k)-q[k])<1e-8);
   for(const d of q.details)for(const l of d.lines){
     assert(l.exposure>=0&&l.exposure<=1+1e-10);
     assert(Math.abs(l.use-l.level*l.exposure)<1e-8);
   }
   assert.equal(q.points,q.mainUse*2.5+q.subUse*2+q.stableDamage*1.25);
 }
 assert.equal(s.finalWaste,s.after.duplicate+s.after.excess);
 const final={v:s.final,waste:s.finalWaste};
 assert(B.comparePatterns(final,{v:s.initial,waste:s.initialWaste})>=0);
 assert(B.comparePatterns(final,{v:s.start,waste:s.before.duplicate+s.before.excess})>=0);
 for(const [j,scene]of [main,other].entries()){
   const c=B.compile(scene,keys);
   assert.equal(c.run(current).total,test.checks[j].after);
   assert.equal(c.run(old).total,test.checks[j].before);
 }
}
function report(){
 const tests=load(dir+"탐색검증.json"),summary=[],output=[
 "흙먼지 전선 · 티폰 단일 보스 · 서클 9-1 이상    |    v7 → v7.1",
 "변경된 옵션과 단계만 표시합니다. 무기, 무기 파츠, 고유키, 공용키와 행동 표본은 고정했습니다.",
 "주·부옵션은 실제 장착 레벨입니다. 0은 미장착입니다. 괄호 안은 해당 옵션이 적용되는 피해 비중입니다.",
 "환산 레벨은 유효 레벨에 두 표본의 평균 적용 비중을 곱한 합계입니다. 피해 증가율을 뜻하지 않습니다.",
 "협동은 최고 레벨 하나만 반영하고, 중복과 상한 초과는 종합 점수가 같을 때만 비교했습니다.",
 "슬롯과 개체 번호는 v7_대비_파츠_교체표.txt에 정리했습니다.",""
 ],items=["v7 → v7.1    |    인형별 리몰딩 교체표","같은 인형 안에서 같은 파츠의 슬롯 순서가 바뀐 경우는 제외했습니다.",""];
 const fmt=x=>Number.isInteger(x)?String(x):x.toFixed(2),delta=(a,b)=>fmt(a)+"→"+fmt(b);
 const labels={main:"유효 주옵션",sub:"유효 부옵션",mainUse:"주옵션 환산",subUse:"부옵션 환산",duplicate:"협동 중복",excess:"상한 초과",offType:"미적용 속성",untriggered:"미발동 공격 옵션",critWaste:"치명 강화 낭비",stableDamage:"추가 안정 피해"};
 const changes=(a,b)=>Object.keys(labels).filter(k=>Math.abs(a[k]-b[k])>1e-8).map(k=>labels[k]+" "+delta(a[k],b[k]));
 const pct=c=>{const x=(c.after/c.before-1)*100;return (x>0?"+":"")+x.toFixed(3)+"%"};
 const idText=(uid,p)=>(p.ids.indexOf(uid)+1)+"번   "+sim.parts.get(uid).display_label+"   #"+uid;
 assert.equal(tests.length,3);
 for(const [i,t]of tests.entries()){
   const prev=load(prevDir+t.name+".json"),next=load(dir+t.name+".json"),old=planMap(prev),current=planMap(next);
   check(t,i,prev,next);
   const a=t.search.before,b=t.search.after,head=(i+1)+"조 · "+["탁류","연소","산성"][i];
   const group=[],details=[],pieces=[];
   let remold=0;
   for(const [j,id]of teams[i].entries()){
     const p=old.get(id),q=current.get(id),from=p.ids.filter(x=>!q.ids.includes(x)),to=q.ids.filter(x=>!p.ids.includes(x));
     assert.equal(from.length,to.length);
     if(!from.length)continue;
     remold+=from.length;
     const x=grade(p),y=grade(q),r=levels(x),s=levels(y),name=sim.dolls.get(id).name;
     const before=a.details[j],after=b.details[j];
     const diff=[...new Set([...r.keys(),...s.keys()])].filter(k=>r.get(k)!==s.get(k)).sort((u,v)=>u-v);
     const line=k=>{
       const u=before.lines.find(l=>l.id===k)?.exposure,v=after.lines.find(l=>l.id===k)?.exposure;
       const percent=f=>(100*f).toFixed(1)+"%";
       const scope=u!=null&&v!=null&&Math.abs(u-v)>1e-5?percent(u)+"→"+percent(v):percent(v??u??0);
       return sim.skills.get(k).name+" "+delta(r.get(k)||0,s.get(k)||0)+" ("+scope+")";
     };
     const main=diff.filter(k=>k<20000).map(line),sub=diff.filter(k=>k>=20000).map(line);
     const gates=x.active.flatMap((on,k)=>on===y.active[k]?[]:[(k+1)+"단계 "+(on?"해제":"활성")]);
     pieces.push(name+"   "+from.length+"개"+(!diff.length&&!gates.length?"   (동일 옵션 개체 변경)":""),
       ...from.map(uid=>"  해제  "+idText(uid,p)),...to.map(uid=>"  배치  "+idText(uid,q)),"");
     group.push({name,from,to,main,sub,gates});
     if(!diff.length&&!gates.length)continue;
     details.push(name+"   "+changes(before,after).join("  ·  "));
     if(main.length)details.push("  주옵션    "+main.join("  ·  "));
     if(sub.length)details.push("  부옵션    "+sub.join("  ·  "));
     if(gates.length)details.push("  "+gates.join("  ·  "));
     details.push("");
   }
   const shifts=changes(a,b);
   summary.push({title:head,stats:{remold},changes:shifts,group});
   output.push("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",head+"   |   "+remold+"개 교체",shifts.join("  ·  "),
     "비교용 피해 지표 변화    안정 붕괴 "+pct(t.checks[0])+"    안정 유지 "+pct(t.checks[1]),"",...details);
   items.push("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",head+"   |   "+remold+"개 교체","",...pieces);
   console.log(head,remold,shifts);
 }
 fs.writeFileSync(dir+"변경요약.json",JSON.stringify(summary,null,2));
 fs.writeFileSync(dir+"리몰딩_달라진_부분.txt","\uFEFF"+output.join("\r\n"));
 fs.writeFileSync(dir+"v7_대비_파츠_교체표.txt","\uFEFF"+items.join("\r\n"));
}
if(process.argv.includes("--report"))report();
else run().then(report).catch(e=>{console.error(e);process.exitCode=1});
