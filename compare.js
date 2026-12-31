"use strict";
const fs=require("fs"),assert=require("node:assert/strict"),dir="편성검증_v4",html=fs.readFileSync("리몰딩 시뮬레이터.html","utf8").replaceAll("\r\n","\n");
for(const file of ["engine","battle","rules","recommend"])assert(html.includes(fs.readFileSync(file+".js","utf8").replaceAll("\r\n","\n").trim()),file);
const db=JSON.parse(html.match(/<script type="application\/json" id="db">([^<]*)<\/script>/)[1]);
const sim=require("./engine")(db),R=require("./rules")(),B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const label=["1_스프링필드","2_벡터","3_클루카이"];
async function run(){
 fs.mkdirSync(dir,{recursive:true});
 for(let index=0;index<groups.length;index++){
  const team=groups[index].map(A.preset),book=B.initKeys(),input={team,enemy:B.foe()};
  const res=await A.suggest(input,book,new Map());
  const pack={version:"gf2.party.2",captured_at:db.inventory.captured_at,state:res.state,keys:book,plans:[...res.plans.values()]};
  const {team:t}=pack.state;
  assert.deepEqual(t.map(b=>b.id),groups[index]);
  for(const [field,n] of [["weapon",5],["attachments",20],["common",15],["fixed",15]])assert.equal(new Set(t.flatMap(b=>b[field])).size,n);
  const ids=pack.plans.flatMap(p=>p.ids);assert.equal(new Set(ids).size,30);assert(ids.every(id=>typeof id==="string"&&id.length===19));
  const fn=dir+"/"+label[index]+".json";
  fs.writeFileSync(fn,JSON.stringify(pack));
  const restored=JSON.parse(fs.readFileSync(fn,"utf8")),plans=new Map(restored.plans.map(p=>[p.id,p]));
  const r=B.compile(restored.state,B.importKeys(restored.keys)).run(plans);assert.equal(r.total,res.checks[0].after);
  const alt=A.scenarios(input,[0,1,2,3,4]).other;
  for(let i=0;i<5;i++){const b=t[i]; Object.assign(alt.team[i],{weapon:b.weapon,attachments:b.attachments,common:b.common,fixed:b.fixed});}
  assert.equal(B.compile(alt,book).run(plans).total,res.checks[1].after);
  console.log(fn,res.trials,r.results.map(q=>q.g.count));
 }
 compare();
}
if(process.argv.includes('--report'))compare();
else run().catch(e=>{console.error(e);process.exitCode=1})

function compare(){
  const prior="편성검증_v3.1",book=B.initKeys(),refs=B.keyIndex(book);
  const nm=id=>sim.dolls.get(id).name,slot=["","2-01","2-03","4-01","4-03","6-01","6-03"];
  const lines=["흙먼지 전선  |  세 편성 추천 비교  v3.1 → v4","",
    "12월 26일 보유 목록 · 티폰 단일 보스 · 서클 9-1 이상 · 각 조 독립 실행",
    "인형 순서와 재고를 유지하고, 매번 빈 배치로 시작했다. 조별로 같은 장비를 재사용할 수 있다.",
    "교체 수는 같은 인형이 사용하던 실물 ID 중 새 배치에 없는 수다. 슬롯 순서만 바뀌면 0개다.",
    "공용키는 원본과 탁본을 구분한다. 진화는 고유 능력치 포함 3줄을 최대치로 가정했다.",
    "비중은 안정 붕괴 표본의 장비 적용 전 기준 능력치 × 배율 × 횟수를 정규화한 비교값이다.",
    "턴 수, 실제 발동 횟수, 실측 피해 비율을 의미하지 않는다. 소환물이 수행한 지원은 소환물로 한 번만 센다.",
    "안정 유지 표본에서는 조건부 연계 횟수를 줄인다. 두 표본 모두 같은 보유 개체로 평가한다.",
    "추가 점검은 붕괴 표본에서 각 조건 하나씩만 바꿨다. 일부 연계 축소는 각 소환물·턴 외 공격 행을 최대 1회로 제한한다.",
    "지원·반격 미발동은 본체의 두 공격을, 소환물 공격 미발동은 소환물 공격만 제외한다. 존재 효과와 버프를 유지했다.",
    "단계 활성과 보스전 발동은 다르다. 적 2기 이상 명중 조건은 이 전투에서 적용되지 않는다.",""];
  const shortlist=[],report=[];
  const fmt=e=>e.name+" "+e.effective;
  const instances=(a,b)=>a.filter(x=>!b.includes(x)).length;
  const keys=b=>b.common.map(uid=>{const {k,i}=refs.byItem.get(uid);return nm(k.doll_id)+(i?"(탁본)":"")}).join(" · ");
  const fixed=b=>b.fixed.map(x=>refs.bySkill.get(x)).sort((a,b)=>a.slot-b.slot).map(k=>slot[k.slot]+" "+k.name).join(" · ");
  const weapon=b=>{const w=B.weapons.get(b.weapon);return w.name+" R"+w.rank_display+" #"+w.instance_id};
  const gear=b=>B.base(b,refs).set?.name||"혼합";
  const ops=e=>e.map(fmt).join(" · ");
  const path=(file,i)=>file+"/"+label[i]+".json";
  const read=(dir,i)=>JSON.parse(fs.readFileSync(path(dir,i),"utf8"));
  const actions=b=>b.actions.filter(a=>B.enabled(b,a)).map(a=>a.name+" ["+(a.summon?"소환물 ":"")+B.modes[a.mode]+" "+(a.fixed?"고정":R.elements[a.el])+" "+B.labels[a.scale]+" "+a.ratio+"%×"+a.count+"]").join(", ");
  for(let i=0;i<3;i++){
    const prev=read(prior,i),next=read(dir,i);
    assert.equal(prev.captured_at,next.captured_at);
    const plans=x=>new Map(x.plans.map(p=>[p.id,p])),P=plans(prev),N=plans(next);
    for(const x of [prev,next]){
      assert.equal(x.state.enemy.circle,5);assert.deepEqual(x.state.team.map(b=>b.id),groups[i]);
      B.compile(x.state,B.importKeys(x.keys)).run(plans(x));
    }
    const team=next.state.team;
    const {main,other}=A.scenarios(next.state,[0,1,2,3,4]);
    const test=state=>{
      const measure=(pack,p)=>{
        const scene=structuredClone(state);
        pack.state.team.forEach(({weapon,attachments,fixed,common},j)=>Object.assign(scene.team[j],{weapon,attachments,fixed,common}));
        return B.compile(scene,book).run(p).total;
      };
      const old=measure(prev,P),cur=measure(next,N),same=measure(next,P);
      return {overall:cur>old?"신규":cur<old?"기존":"같음",remoldOnly:cur>same?"신규":cur<same?"기존":"같음"};
    };
    const tests=[test(main),test(other)],data=[];
  function extraTest(input,prev,next){
    const setups=[
      ["일부 연계 축소",s=>{for(const b of s.team)for(const a of b.actions)if(a.summon||["support","counter","out","ambush"].includes(a.mode))a.count=Math.min(1,a.count)}],
      ["지원·반격 미발동",s=>{for(const b of s.team)for(const a of b.actions)if(!a.summon&&["support","counter"].includes(a.mode))a.count=0}],
      ["소환물 공격 미발동",s=>{for(const b of s.team)for(const a of b.actions)if(a.summon)a.count=0}],
      ["방어 감소 30% 동시 적용",s=>s.enemy.down=30]
    ];
    return setups.map(([title,alter])=>{
      const s=structuredClone(input);alter(s);
      const ctx=B.compile(s,book),score=p=>ctx.run(plans(p)).total;
      const b=score(prev),a=score(next);
      return {title,win:a>b?"신규":a<b?"기존":"동률"};
    })
  }
    const sensitivity=extraTest(next.state,prev,next);
    const out=[],total={weapon:0,mods:0,fixed:0,keys:0,parts:0};
    for(const [j,b] of team.entries()){
      const id=b.id,a=prev.state.team[j],p=P.get(id),q=N.get(id),old=sim.evaluate(id,p.level,p.ids),g=sim.evaluate(id,q.level,q.ids);
      const before=B.summary(a,prev.state.team,P),after=B.summary(b,team,N),share=after.shares;
      const diff={weapon:+(a.weapon!==b.weapon),mods:instances(a.attachments,b.attachments),fixed:instances(a.fixed,b.fixed),keys:instances(a.common,b.common),parts:instances(p.ids,q.ids)};
      for(const k of Object.keys(total))total[k]+=diff[k];
      const stats=(r,summary)=>[ops(summary.coop),ops(summary.options.slice(0,4))].filter(Boolean).join(" · ");
      const stage=x=>sim.cores.get(id).milestones.filter((m,k)=>x.active[k]).map(m=>m.name).join(" → ");
      const growth=(uid,k)=>{const x=sim.parts.get(uid);return "    "+(k+1)+". "+x.display_label+"  #"+uid};
      const part=(b,old)=>b.attachments.map(uid=>{const x=B.mods.get(uid);return "    "+x.name+" · "+(x.set_effect?.name||"특화")+" #"+uid+(old&&!old.attachments.includes(uid)?"  교체":"")});
      const names=["주력","지원","반격·기타","소환물"];
      const breakdown=share.map((x,i)=>names[i]+" "+x+"%").join("  /  ");
      const nextOther={...other.team[j],fixed:b.fixed};
      out.push("","────────────────────────────────────────────",
        nm(id)+"  |  돌파 "+sim.dolls.get(id).fortification+"  ·  코어 Lv."+q.level+"  ·  리몰딩 "+diff.parts+"/6개 교체",
        "  "+breakdown,"  붕괴 표본   "+actions(b),"  유지 표본   "+actions(nextOther),"",
        "  리몰딩 단계     "+old.count+" → "+g.count+"  ("+stage(g)+")",
        "  기존 주요 옵션  "+stats(old,before),"  신규 주요 옵션  "+stats(g,after),
        "  기존 전체 옵션  "+ops(old.effects),"  신규 전체 옵션  "+ops(g.effects),
        "  신규 협동 담당  "+(ops(after.coop)||"없음"),"",
        "  기존 무기  "+weapon(a)+"  /  "+gear(a),"  신규 무기  "+weapon(b)+"  /  "+gear(b)+"  ·  파츠 "+diff.mods+"개 교체",
        "  기존 고유키  "+fixed(a),"  신규 고유키  "+fixed(b),
        "  기존 공용키  "+keys(a),"  신규 공용키  "+keys(b),
        ...b.common.map(uid=>{const {k,i}=refs.byItem.get(uid);return "    "+nm(k.doll_id)+(i?" 탁본":" 원본")+"  "+k.name+"  ("+B.wornEffects(b,k).filter(e=>e.stat.startsWith("panel")).map(e=>R.stats[e.stat].replace("패널 ","")+" 5%").join(", ")+")"}),
        "  기존 무기 파츠",...part(a),"  신규 무기 파츠",...part(b,a),"  기존 리몰딩 1~6번",...p.ids.map(growth),
        "  신규 리몰딩 1~6번",...q.ids.map((uid,k)=>growth(uid,k)+(p.ids.includes(uid)?"  유지":"  교체")));
      const row=[nm(id),old.count+">"+g.count,diff.parts,gear(a)+">"+gear(b),B.weapons.get(a.weapon).name+">"+B.weapons.get(b.weapon).name,keys(b),stats(g,after)].join(" | ");
      data.push({id,diff,shares:share,core:[old.count,g.count]});shortlist.push(row);
    }
    const head=(i+1)+"조  "+groups[i].map(nm).join(" / ");
    const changes="  리몰딩 "+total.parts+"/30개  ·  무기 "+total.weapon+"/5개  ·  무기 파츠 "+total.mods+"/20개  ·  고유키 "+total.fixed+"/15개  ·  공용키 "+total.keys+"/15개 교체";
    const winners="  v4 동일 기준 비교에서 우세한 배치 (안정 붕괴 / 안정 유지)   전체 세팅 "+tests.map(x=>x.overall).join(" / ")+"   새 장비·키로 통일한 리몰딩 "+tests.map(x=>x.remoldOnly).join(" / ");
    const more="  리몰딩만 비교한 추가 점검   "+sensitivity.map(x=>x.title+" → "+x.win).join("  /  ");
    lines.push("════════════════════════════════════════════",head,changes,winners,more,...out,"");
    console.log(head,changes,winners);
    report.push({head,total,tests,sensitivity,data});
  }
  fs.writeFileSync(dir+"/세_편성_신구_비교.txt","\uFEFF"+lines.join("\r\n"));
  fs.writeFileSync(dir+"/검증요약.json",JSON.stringify(report,null,2));
  console.log(shortlist.join("\n"));
}
