"use strict";
const fs=require("node:fs"),db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const names=["1_스프링필드","2_벡터","3_클루카이"];
const load=name=>require("./편성검증_v7.1/"+name+".json");
const asMap=a=>new Map(a.plans.map(p=>[p.id,p]));
const assert=require("node:assert/strict");
const dir="편성검증_v8/",base=require("./"+dir+"기존_속도.json");
const save=(file,data)=>fs.writeFileSync(dir+file,typeof data==="string"?"\ufeff"+data:JSON.stringify(data,null,2));
const delta=(x,y)=>100*(x/Math.max(1,y)-1), seconds=ms=>(ms/1000).toFixed(3);
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
async function measure(run,n=3){
  const times=[];
  let result;
  for(let k=0;k<n;k++){
    const t=performance.now(),r=await run();
    times.push(performance.now()-t);
    if(result)assert.deepEqual(r.plans,result.plans);
    result=r;
  }
  return {ms:median(times),times,result};
}
const trace=[];
const summary=["리몰딩 v8 · 흙먼지 전선 9-1 이상 단일 보스","",
 "편성별로 v7.1 장비와 키를 그대로 두고 리몰딩만 다시 추천했습니다. 단계 수는 활성화된 단계입니다.",
 "성장 데이터 번호 앞에 #을 붙였습니다. 각 조는 독립적으로 불러올 수 있습니다.",""];
function valid(plans){
  const used=new Set();
  for(const [id,p] of plans){
    const g=sim.evaluate(id,p.level,p.ids,used);assert.equal(p.level,sim.dolls.get(id).remolding_level);
    assert(g.active.every((on,i)=>!on||sim.cores.get(id).milestones[i].required_core_level<=p.level));
    for(const uid of p.ids){assert(uid);used.add(uid)}
  }
  assert.equal(used.size,30);
}
async function run(){
  for(const name of names){
    const saved=load(name),old=asMap(saved),keys=B.importKeys(saved.keys);
    const {main,other}=A.patternScenarios(saved.state);
    const scenes=[main,other].map(s=>B.compile(s,keys));
    for(const mode of ["old","empty","suggest"]){
      const input=mode==="suggest"?{...saved.state,team:saved.state.team.map(b=>B.member(b.id))}:saved.state;
      const plans=mode==="old"?old:new Map(),snap=structuredClone({input,plans,keys});
      const fast=await measure(()=>A[mode==="suggest"?"suggest":"remoldOnly"](input,keys,plans));
      const r=fast.result;
      valid(r.plans);
      assert.deepEqual({input,plans,keys},snap);
      const prev=base.find(x=>x.name===name&&x.mode===mode);
      const entry={name,mode,ms:fast.ms,times:fast.times,oldMs:prev.ms,trials:r.trials,oldTrials:prev.trials,
        screened:r.search.screened,oldScreened:prev.screened,old:prev.checks.map(x=>x.after),current:r.checks.map(x=>x.after)};
      trace.push(entry);
      if(mode==="suggest"){
        save("전체추천_"+name+".json",{...saved,state:r.state,plans:[...r.plans.values()]});
      }else{
        assert.deepEqual(r.state,saved.state);
        assert.equal(r.search.final,r.search.after.points);
        assert(r.search.final>=r.search.start);
        assert.deepEqual(scenes.map(c=>c.run(r.plans).total),entry.current);
        const deep=await measure(()=>B.optimize(main,keys,r.plans,0,undefined,other,false,{wide:true}),1);
        const full=deep.result;
        valid(full.next);
        assert(full.search.final>=r.search.final);
        entry.reference=scenes.map(c=>c.run(full.next).total);
        entry.gaps=entry.reference.map((x,i)=>delta(entry.current[i],x));
        entry.scoreGap=delta(r.search.final,full.search.final);
        entry.referenceMs=deep.ms;entry.referenceTrials=full.tested;
        assert(entry.gaps.every(x=>Math.abs(x)<3));
        if(mode==="old"){
          const updated={...saved,plans:[...r.plans.values()]};
          save(name+".json",updated);
          summary.push(name+"    안정 붕괴 / 유지    "+entry.current.map((x,i)=>delta(x,entry.old[i]).toFixed(3)+"%").join(" / "),"");
          for(const [id,p]of r.plans){
            const g=sim.evaluate(id,p.level,p.ids),prev=old.get(id);
            const nums=g.effects.map(e=>[e.id,e.name+" "+e.effective+(e.raw>e.effective?"(장착 "+e.raw+")":"")]);
            const lines=f=>nums.filter(([id])=>f(id)).map(([,label])=>label).join(" · ");
            summary.push(sim.dolls.get(id).name+"    "+g.count+"단계    코어 Lv."+p.level,
              "  주옵션    "+lines(id=>id<20000),"  부옵션    "+lines(id=>id>=20000));
            for(const [i,m] of sim.cores.get(id).milestones.entries())if(g.active[i])summary.push("  "+(i+1)+"단계   "+m.description_plain);
            for(const uid of prev.ids)if(!p.ids.includes(uid))summary.push("  해제    "+sim.parts.get(uid).display_label+" #"+uid);
            for(const [k,uid]of p.ids.entries())if(!prev.ids.includes(uid))summary.push("  배치    "+(k+1)+"번 "+sim.parts.get(uid).display_label+" #"+uid);
            summary.push("");
          }
        }
      }
      console.log(name,mode,seconds(entry.ms),entry.trials,entry.gaps?.map(x=>x.toFixed(3)),seconds(entry.referenceMs||0));
      save("비교측정.json",trace);
    }
  }
  const label={old:"기존 파츠에서 재추천",empty:"리몰딩 빈 상태",suggest:"장비·키 포함 전체 추천"};
  const report=["# v8 속도 및 탐색 검증","","흙먼지 전선 서클 9-1 이상 5인 편성 세 개로 측정했다. 아래 시간은 이 PC의 Node.js 연산 시간이며 브라우저 렌더링과 파일 읽기는 제외했다. 이전 버전은 수정 전 1회, v8은 같은 입력을 3회 실행한 중앙값이다. 기기 부하와 실행 순서의 영향이 있다.","",
   "| 편성 | 입력 | v7.1 초 | v8 초 | 후보 선별 횟수 전 → 후 | 확대 탐색 초 | 확대 결과 대비 붕괴 / 유지 |",
   "|---|---|---:|---:|---:|---:|---:|"];
  for(const r of trace)report.push("| "+[r.name,label[r.mode],seconds(r.oldMs),seconds(r.ms),r.oldScreened+" → "+r.screened,r.referenceMs?seconds(r.referenceMs):"—",r.gaps?r.gaps.map(v=>v.toFixed(3)+"%").join(" / "):"—"].join(" | ")+" |");
  report.push("","기존 파츠 재추천과 빈 리몰딩 시험은 v7.1의 무기, 무기 파츠와 키를 고정했다. 전체 추천은 인형만 선택한 상태에서 장비와 키를 다시 배정했다. 같은 입력을 세 번 반복할 때 리몰딩 결과가 일치했다.","",
  "확대 탐색은 기본 결과를 보존하고 새 조합을 정방향과 역방향으로 다시 만들었다. 부분 조합 수를 16개에서 72개로 확대하고 인자 분포별 후보를 추가했다. 교환과 재배분을 최대 5회 반복하고 마지막에는 남은 동일 종류 파츠를 모든 슬롯에 하나씩 대입했다. 설정별 차이는 기본 결과를 확대 결과로 나눈 값에서 1을 뺀 백분율이다. 확대 탐색도 전역 최적을 보장하지 않는다.","",
  "비교한 12개 파티 지표의 최대 절대 차이는 "+Math.max(...trace.flatMap(r=>r.gaps||[]).map(Math.abs)).toFixed(3)+"%다. 이는 같은 모델 내 탐색 차이만 측정한다. 실제 게임 오차와 인형별 최적성은 확인할 수 없다. 측정 원본은 [비교측정.json](비교측정.json)에 저장했다.");
  const doc=dir+"검증.md";
  const last=fs.existsSync(doc)?fs.readFileSync(doc,"utf8").replace(/^\uFEFF/,""):"";
  const split="## 추천 알고리즘 비교",checks="## 재고와 교체 검증";
  const before=last.includes(split)?last.slice(0,last.indexOf(split))+split:report[0];
  const tail=last.includes(checks)?"\n\n"+last.slice(last.indexOf(checks)):"\n";
  save("검증.md",[before,...report.slice(1)].join("\n")+tail);
  save("리몰딩_추천과_교체표.txt",summary.join("\r\n"));
}
run().catch(e=>{console.error(e);process.exitCode=1});
