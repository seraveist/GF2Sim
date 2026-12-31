"use strict";
const fs=require('fs'),db=require('./data/simulator.json'),sim=require('./engine')(db),R=require('./rules')(),B=require('./battle')(db,sim,R),A=require('./recommend')(db,sim,B,R),book=B.initKeys();const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const dir="편성검증_v7",assert=require("node:assert/strict"),label=["1_스프링필드","2_벡터","3_클루카이"];
async function run(){
 fs.mkdirSync(dir,{recursive:true});
 const tests=[];
 for(const [index,name] of label.entries()){
  const prev=JSON.parse(fs.readFileSync("편성검증_v6/"+name+".json","utf8"));
  const old=new Map(prev.plans.map(p=>[p.id,p])),saved=JSON.stringify(prev);
  const keys=B.importKeys(prev.keys),start=Date.now();
  const res=await A.remoldOnly(prev.state,keys,old);
  assert.equal(saved,JSON.stringify(prev));
  const after={...prev,state:res.state,plans:[...res.plans.values()]};
  const fn=dir+"/"+name+".json";
  fs.writeFileSync(fn,JSON.stringify(after));
  const restored=JSON.parse(fs.readFileSync(fn,"utf8")),plans=new Map(restored.plans.map(p=>[p.id,p]));
  const {main,other}=A.patternScenarios(restored.state);
  for(const [i,state]of [main,other].entries()){
    const c=B.compile(state,keys);
    assert.equal(c.run(plans).total,res.checks[i].after);
    assert.equal(c.run(old).total,res.checks[i].before);
  }
  assert(res.search.final>=res.search.initial);
  for(const [j,b]of prev.state.team.entries())for(const field of ["weapon","common","fixed","attachments"])
     assert.deepEqual(b[field],res.state.team[j][field]);
  const report={name,trials:res.trials,search:res.search,checks:res.checks,ms:Date.now()-start};
  tests.push(report);
  const compact=({main,sub,duplicate,excess,offType,critWaste,stableDamage,points})=>[main,sub,duplicate,excess,offType,critWaste,stableDamage.toFixed(1),points.toFixed(2)];
  console.log(name,report.ms,compact(res.search.before),compact(res.search.after),res.checks.map(x=>((x.after/x.before-1)*100).toFixed(3)));
 }
 fs.writeFileSync(dir+"/탐색검증.json",JSON.stringify(tests,null,2));
 compare();
}
if(process.argv.includes("--report"))compare();else run().catch(e=>{console.error(e);process.exitCode=1});
function compare(){
  const previous="편성검증_v6",refs=B.keyIndex(B.initKeys());
  const read=(d,i)=>JSON.parse(fs.readFileSync(d+"/"+label[i]+".json","utf8"));
  const nm=id=>sim.dolls.get(id).name,slot=["","2-01","2-03","4-01","4-03","6-01","6-03"];
  const key=uid=>{const {k,i}=refs.byItem.get(uid);return nm(k.doll_id)+(i?"(탁본)":"")};
  const fixed=id=>{const k=refs.bySkill.get(id);return slot[k.slot]+" "+k.name};
  const mod=uid=>{const m=B.mods.get(uid);return m.name+" #"+uid+" "+(m.set_effect?.name||"특화")+" ("+m.options.map(o=>o.label+" "+o.value+(o.unit==="%"?"%":"")).join(", ")+")"};
  const part=uid=>sim.parts.get(uid).display_label+" #"+uid;
  const gun=uid=>{const w=B.weapons.get(uid),d=db.catalog.weps[w.template_id];return w.name+" Lv."+w.level+" R"+w.rank_display+" #"+uid+" ("+(d.isHP?"체력":"공격")+" "+B.weaponStat(w,{})+(d.sub?", "+({"Attack Boost":"공격 보너스","Crit Rate":"치명률","Crit DMG":"치명피해","Confectance Boost":"지수 증가"})[d.sub]+" "+d.pct:"")+")"};
  const minus=(a,b)=>a.filter(x=>!b.includes(x));
  const diff=(a,b,fn)=>minus(a,b).map(fn).join(" · ")+" → "+minus(b,a).map(fn).join(" · ");
  const summary=[],out=["흙먼지 전선  |  v6 → v7  |  추천 변경점만",""];
  for(const [i,ids] of groups.entries()){
    const prev=read(previous,i),next=read(dir,i);
    assert.equal(prev.captured_at,next.captured_at);
    for(const f of [prev,next]){
      assert.deepEqual(f.state.team.map(b=>b.id),ids);
      assert.equal(f.state.enemy.circle,5);
      assert.equal(B.keyIndex(f.keys).byItem.size,66);
      const plans=new Map(f.plans.map(p=>[p.id,p]));
      B.compile(f.state,B.importKeys(f.keys)).run(plans);
      for(const [field,n] of [["weapon",5],["attachments",20],["common",15],["fixed",15]])assert.equal(new Set(f.state.team.flatMap(b=>b[field])).size,n);
      assert.equal(new Set(f.plans.flatMap(p=>p.ids)).size,30);
    }
    const stats={weapon:0,attachments:0,fixed:0,common:0,remold:0},group=[];
    const title=(i+1)+"조 · "+["탁류","연소","산성"][i];
    const content=[];
    for(const [j,id] of ids.entries()){
      const a=prev.state.team[j],b=next.state.team[j],p=prev.plans.find(x=>x.id===id),q=next.plans.find(x=>x.id===id);
      assert.equal(p.level,q.level);
      const old=sim.evaluate(id,p.level,p.ids),cur=sim.evaluate(id,q.level,q.ids);
      const before=B.base(a,refs).set?.name||"혼합",after=B.base(b,refs).set?.name||"혼합";
      const removed=minus(p.ids,q.ids),added=minus(q.ids,p.ids),changes={name:nm(id)};
      const lines=[];
      if(a.weapon!==b.weapon){
        lines.push("  무기  "+gun(a.weapon)+" → "+gun(b.weapon));
        stats.weapon++;changes.gun=[a,b].map(x=>B.weapons.get(x.weapon).name).join("→");
      }
      const changed=minus(b.attachments,a.attachments);
      if(changed.length){
        stats.attachments+=changed.length;
        changes.mods=changed.length;
        if(before!==after){changes.set=before+"→"+after;lines.push("  세트  "+changes.set)}
        for(const uid of changed){
          const mount=B.mods.get(uid).mount_type_id;
          const replaced=a.attachments.find(x=>B.mods.get(x).mount_type_id===mount);
          lines.push("  무기 파츠  "+mod(replaced)+" → "+mod(uid));
        }
      }
      for(const [field,fn,name] of [["fixed",fixed,"고유키"],["common",key,"공용키"]]){
        const n=minus(b[field],a[field]).length;
        if(!n)continue;
        stats[field]+=n;
        changes[field]=diff(a[field],b[field],fn);
        lines.push("  "+name+"  "+changes[field]);
      }
      if(removed.length){
        stats.remold+=removed.length;
        changes.remold=removed.length;
        if(old.count!==cur.count)changes.stages=old.count+"→"+cur.count;
        const skills=new Set([...old.effects,...cur.effects].map(x=>x.id)),lv=(g,k)=>g.effects.find(e=>e.id===k)?.effective||0;
        const delta=[...skills].filter(k=>lv(old,k)!==lv(cur,k));
        const skill=k=>sim.skills.get(k).name+" "+lv(old,k)+"→"+lv(cur,k);
        changes.options=delta.map(skill);
        const overflow=g=>g.effects.filter(e=>e.raw>e.max).map(e=>e.name+" "+e.raw+"(상한 "+e.max+")").join(", ")||"없음";
        if(overflow(old)!==overflow(cur))changes.overcap=overflow(old)+" → "+overflow(cur);
        lines.push("  리몰딩 "+removed.length+"개 교체"+(changes.stages?" · 활성 단계 "+changes.stages:""));
        if(changes.overcap)lines.push("  상한 초과 옵션  "+changes.overcap);
        if(delta.length)lines.push("  상한 적용 후 장착 레벨 변경  "+delta.map(skill).join(" · "));
        for(const x of removed)lines.push("    해제  "+(p.ids.indexOf(x)+1)+"번  "+part(x));
        for(const x of added)lines.push("    배치  "+(q.ids.indexOf(x)+1)+"번  "+part(x));
      }
      if(lines.length){group.push(changes);content.push(nm(id),...lines,"")}
    }
    out.push(title,"",...content);
    summary.push({title,stats,group});
    console.log(title,JSON.stringify(stats));
    for(const row of group)console.log(JSON.stringify(row));
  }
  fs.writeFileSync(dir+"/v6_대비_추천_변경점.txt","\uFEFF"+out.join("\r\n"));
  fs.writeFileSync(dir+"/변경요약.json",JSON.stringify(summary,null,2));
}
