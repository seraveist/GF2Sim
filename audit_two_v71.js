"use strict";
// Replay the two disputed slots without modifying the shipped optimizer or its saved teams.
const fs=require("node:fs"),assert=require("node:assert/strict");
const db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")();
const B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const src="편성검증_v7.1/",dir="리몰딩_검증_스프링필드_연광/";
const read=file=>JSON.parse(fs.readFileSync(file,"utf8"));
function savedTeam(file){
 const saved=read(src+file),plans=new Map(saved.plans.map(p=>[p.id,p])),keys=B.importKeys(saved.keys);
 const {main,other}=A.patternScenarios(saved.state);
 return {saved,plans,keys,main,other,cs:[main,other].map(x=>B.compile(x,keys))};
}
const sp=savedTeam("1_스프링필드.json"),ne=savedTeam("3_클루카이.json");
const desc=uid=>sim.parts.get(uid).display_label+" #"+uid;
const eff=p=>sim.evaluate(p.id,p.level,p.ids);
const oldPlan=(file,id)=>read("편성검증_v7/"+file).plans.find(p=>p.id===id);
const split=new Map(ne.plans).set(1075,oldPlan("3_클루카이.json",1075));
const raid=new Map(sp.plans).set(1047,oldPlan("1_스프링필드.json",1047));
const d=(c,p)=>c.run(p).results[4];
const sum=rs=>rs.reduce((s,r)=>s+r.amount,0);
const single=r=>100*sum(r.rows.filter(x=>!x.action.aoe))/r.subtotal;
const sign=(x,d=3)=>(x>=0?"+":"")+x.toFixed(d);
const pct=(a,b)=>sign((b/a-1)*100)+"%";
const check=(a,b)=>assert(Math.abs(a-b)<1e-7);
const scenes=["안정 붕괴","안정 유지"];
const lines=["흙먼지 전선 · 서클 9-1 이상 · 티폰 한 기    |    v7.1 추천 검증",
 "인형 본인의 두 표본을 비교했습니다. 전투 로그를 측정한 값이 아닙니다.",
 "각 비교에서는 대상 파츠 1개만 교체했습니다. 파티원, 무기, 무기 파츠, 키, 나머지 리몰딩과 6단계 활성 여부가 같습니다.",""];
function evaluateSlot(team,id,slot,otherPlan,chosen){
 const {plans,main,other,keys,cs}=team,p=plans.get(id),alt=otherPlan.get(id);
 const i=main.team.findIndex(x=>x.id===id),at=(c,m)=>c.run(m).results[i];
 assert.deepEqual(p.ids.filter((x,k)=>k!==slot),alt.ids.filter((x,k)=>k!==slot));
 assert.equal(eff(p).count,6);assert.equal(eff(alt).count,6);
 const occupied=new Set([...plans.values()].flatMap(x=>x.ids));
 assert(!occupied.has(alt.ids[slot]));
 const pool=[...sim.parts.values()].filter(x=>x.slot_type===sim.parts.get(p.ids[slot]).slot_type&&(!occupied.has(x.instance_id)||x.instance_id===p.ids[slot]));
 const eligible=pool.map(x=>{
   const q=structuredClone(p);q.ids[slot]=x.instance_id;return q;
 }).filter(q=>eff(q).count===6);
 const winners=cs.map(c=>eligible.filter(q=>at(c,new Map(plans).set(id,q)).subtotal===at(c,chosen).subtotal));
 cs.forEach(c=>{for(const q of eligible)assert(at(c,new Map(plans).set(id,q)).subtotal<=at(c,chosen).subtotal+1e-7)});
 lines.push(sim.dolls.get(id).name+" ("+sim.dolls.get(id).fortification+"돌) · "+(slot+1)+"번 슬롯",
 "v7       "+desc(alt.ids[slot]),"v7.1    "+desc(p.ids[slot]),"권장    "+desc(chosen.get(id).ids[slot]),
 "사용 가능한 파츠 "+pool.length+"개 중 6단계를 유지하는 "+eligible.length+"개를 비교했습니다. 최고점 파츠 수는 붕괴 "+winners[0].length+"개, 유지 "+winners[1].length+"개입니다.");
 for(const [j,c]of cs.entries()){
   const a=at(c,otherPlan),b=at(c,plans);
   lines.push(scenes[j]+"    v7 "+a.subtotal.toFixed(3)+"    v7.1 "+b.subtotal.toFixed(3)+"    권장안의 차이 "+(chosen===plans?pct(a.subtotal,b.subtotal):pct(b.subtotal,a.subtotal)));
 }
 function model(m){
   const val=cs.map(c=>{
     const base=c.units(new Map()),rows=c.score(base,true).results.map(r=>Math.max(1,r.subtotal));
     const avg=rows.reduce((a,b)=>a+b)/rows.length,weights=rows.map(x=>Math.max(.5,Math.min(2,Math.sqrt(avg/x))));
     return c.score(c.units(m),false,weights)/c.score(base,false,weights);
   });
   const raw=(.4*(val[0]+val[1])+.2*Math.min(...val))*main.team.length*1000;
   // Reconstruct the archived v7.1 additive term for this historical report.
   const q=B.patternQuality(main,keys,m,other);
   return [raw,2.5*q.mainUse+2*q.subUse+1.25*q.stableDamage];
 }
 const original=model(otherPlan),current=model(plans);
 const diff=current.map((x,i)=>x-original[i]);
 lines.push("v7.1이 v7 파츠 대신 현 파츠를 선택한 점수 차이    상대 피해 "+sign(diff[0])+"    옵션 "+sign(diff[1])+"    합계 "+sign(diff[0]+diff[1]));
 assert(diff[0]+diff[1]>0);
}

function adjusted(s,near,ci,hits){
 const state=structuredClone(s),b=state.team.find(x=>x.id===1075);
 const out=[];
 let focus=0;
 for(const o of b.actions){
  const a=structuredClone(o);
  // One possible sample at seven tiles, no normal enemies. There are four acid allies.
  a.ignore+=30;a.cd+=35;a.dmg+=Math.min(a.distance*5,30);
  if(a.skillIndex===2){
    a.ratio=near?160:120;
    if(near)focus++;
    else a.dmg+=40;
  }
  if(a.mode==="ult")a.ratio=200+ci*10;
  if(!near&&a.skillIndex!==1)a.dmg+=60;
  if(a.mode==="support"){
    for(let n=0;n<hits;n++){
      if(near)focus++;
      out.push({...a,ratio:140,count:1,cd:a.cd+focus*5,dmg:a.dmg+(near?50:0)});
    }
  }else out.push({...a,cd:a.cd+focus*5});
 }
 b.actions=out;
 return B.compile(state,ne.keys);
}

evaluateSlot(sp,1047,4,raid,sp.plans);
lines.push("치명 강화 1→2는 치명률 +1%p로 본체와 타리스 모두에 적용됩니다. 급습 태세 3은 지원·반격에만 피해 +1%입니다.",
 "빙결 강화는 탁류 공격에 적용되지 않습니다. 이 파츠에서 빙결 강화만 제외해도 동일한 점수입니다.");
for(const [j,c]of sp.cs.entries()){
 const a=c.run(raid).results[0],b=c.run(sp.plans).results[0],u=c.units(sp.plans);
 const shouldMatch=c.score(u);
 u[0].list=u[0].list.filter(e=>e.name!=="빙결 강화");
 check(shouldMatch,c.score(u));
 const off=r=>sum(r.rows.filter(x=>["support","counter"].includes(x.action.mode)));
 lines.push(scenes[j]+"    치명률 "+a.rows[0].cr+"→"+b.rows[0].cr+"%    본체 변화 "+sign(b.subtotal-off(b)-a.subtotal+off(a))+"    지원·반격 변화 "+sign(off(b)-off(a)));
}
lines.push("","단일 특화 적용 비중 재현 · 네메시스·연광 4돌",
 "분모는 각 표본에서 전원의 리몰딩을 비운 상태로 계산한 본인 총피해입니다. 공격 횟수나 편성 전체의 합계가 아닙니다.",
 "두 표본은 각각 50%의 가중치를 받습니다. 별의 추락은 단일 일반 공격이지만 이 표본은 0회입니다.");
const names=["재액 공명","프리즘 굴절","운명 순환","불운의 표식 행동 지원"];
const baseline=ne.cs.map(c=>d(c,new Map()));
for(const [k,label]of names.entries()){
 const info=baseline.map(r=>{
   const row=r.rows[k];assert.equal(row.action.aoe,k===2);
   return row.ratio+"% × "+row.action.count+"회 ("+(row.amount/r.subtotal*100).toFixed(3)+"%)";
 });
 lines.push(label+" · "+(k===2?"범위":"단일")+"    붕괴 "+info[0]+"    유지 "+info[1]);
}
const coverage=baseline.map(single),avg=(coverage[0]+coverage[1])/2;
const q=B.patternQuality(ne.main,ne.keys,split,ne.other);
check(q.details[4].lines.find(l=>l.id===14003).exposure*100,avg);
assert.equal(avg.toFixed(1),"63.2");
lines.push("단일 합계    "+coverage[0].toFixed(4)+"%와 "+coverage[1].toFixed(4)+"%의 평균 "+avg.toFixed(4)+"%",
 "v7.1의 리몰딩까지 장착한 후의 단일 비중은 "+ne.cs.map(c=>single(d(c,ne.plans)).toFixed(3)+"%").join(" / ")+"입니다.","");
evaluateSlot(ne,1075,2,split,split);
const step=(id,n)=>parseFloat(sim.skills.get(id).levels[n-1].description_plain.match(/([\d.]+)%/)[1]);
check(step(14002,6)-step(14002,3),2);check(step(14003,3),3.5);
lines.push("왕좌 분쇄 3→6은 전체 보스 피해 보너스 +2%p입니다. 단일 특화 0→3은 단일 피해 보너스 +3.5%p입니다.",
 "왕좌 분쇄 3과 단일 특화 3을 함께 쓰면 단일 공격에는 +7%, 범위 공격에는 +3.5%가 붙습니다. 왕좌 분쇄 6은 모두 +5.5%입니다.",
 "57.14%는 다른 보너스가 동일하다고 가정한 손익분기점입니다. 실제 비교는 각 공격의 피해 보너스가 달라 양쪽 파츠로 다시 계산했습니다.",
 "","누락 효과를 보완한 별도 비교 · 저장된 추천기와 구분",
 "4돌, 일반 적 없음, 아군 4칸 이내, 보스까지 7칸을 가정했습니다. 귀로의 닻에 해당하는 지수 3점을 소모하는 예시로 비교했습니다.",
 "예언Ⅰ의 지원 피해 +50%, 프리즘 굴절 160%, 정신 집중의 치명피해 증가를 적용했습니다. 시작 중첩 0에서 프리즘 사용 전과 지원 직전에 한 스택씩 추가했습니다.",
 "예언Ⅳ의 심판 특권으로 지원 계수를 110→140%, 방어 무시 +30%p, 치명피해 +35%p로 적용했습니다. 예언Ⅴ의 거리 보정 +30%와 기존 결전기 피해 +50%를 반영했습니다.",
 "운명 순환은 지수 3점 소모 시 계수를 200→230%로 뒀습니다. 다른 조건은 고정하고 지원 횟수만 바꿨습니다. 아래 값은 왕좌 분쇄 6에서 3+3으로 변경한 본인 피해 차이입니다.");
for(const hits of [0,1,2,3]){
 const diffs=[ne.main,ne.other].map(s=>{
   const c=adjusted(s,true,3,hits),a=d(c,ne.plans),b=d(c,split);
   assert.equal(b.subtotal>a.subtotal,hits>0);
   return pct(a.subtotal,b.subtotal);
 });
 lines.push("지원 "+hits+"회    안정 붕괴 "+diffs[0]+"    안정 유지 "+diffs[1]);
}
lines.push("기존 표본은 붕괴 3회, 유지 1회입니다. 실제 지원 횟수와 거리, 지수 소모 및 중첩에 따라 달라집니다.",
 "","참조 자료",
 "https://wiki.gfl.tsuncloud.com/dolls/springfield",
 "https://wiki.gfl.tsuncloud.com/dolls/nemesis-gnosis",
 "https://www.namu.moe/w/네메시스·연광",
 "https://iopwiki.com/wiki/Nemesis_Gnosis",
 "리몰딩 수치와 장착 내역은 기존 보유 자료와 v7, v7.1 편성 JSON에서 읽었습니다.");
fs.mkdirSync(dir,{recursive:true});
const result={...ne.saved,plans:[...split.values()]};
const file=dir+"3_클루카이_연광_왕좌3_단일3.json";
fs.writeFileSync(file,JSON.stringify(result));
const loaded=read(file);
assert.deepEqual(loaded.state,ne.saved.state);assert.deepEqual(loaded.keys,ne.saved.keys);
const restored=new Map(loaded.plans.map(p=>[p.id,p]));
assert.equal(new Set(loaded.plans.flatMap(p=>p.ids)).size,30);
for(const c of ne.cs)check(c.run(restored).total,c.run(split).total);
fs.writeFileSync(dir+"두_인형_파츠_검증.txt","\ufeff"+lines.join("\r\n"),"utf8");
console.log(lines.slice(3,26).join("\n"),lines.slice(-11,-7).join("\n"));
