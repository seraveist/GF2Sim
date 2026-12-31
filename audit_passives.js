"use strict";
const fs=require('fs'),db=require('./data/simulator.json'),sim=require('./engine')(db),R=require('./rules')(),B=require('./battle')(db,sim,R),A=require('./recommend')(db,sim,B,R),book=B.initKeys();const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const path=require("node:path"),assert=require("node:assert/strict");
const list=["1_스프링필드","2_벡터","3_클루카이"];
const refs=B.keyIndex(book),names=id=>sim.dolls.get(id).name;
const pick=tid=>[...B.weapons.values()].find(w=>w.template_id===tid).instance_id;
function audit(group,folder="편성검증_v5"){
  const src=JSON.parse(fs.readFileSync(folder+"/"+list[group]+".json","utf8"));
  const plans=new Map(src.plans.map(p=>[p.id,p])),pair=Object.values(A.scenarios(src.state,[0,1,2,3,4]));
  const measures=pair.map(state=>{
    const c=B.compile(state,book),u=c.units(new Map());
    const score=B.compareEquipment(state,book,u),anchor=score();
    u.splice(0,u.length,...c.units(plans));
    return ()=>score()/anchor;
  });
  for(const s of pair){
    for(const [j,b]of s.team.entries()){
      const {weapon,common,fixed,attachments,partySupports}=src.state.team[j];
      Object.assign(b,{weapon,common:[...common],fixed,attachments,partySupports});
    }
    B.compile(s,book).run(plans);
  }
  const score=()=>{const a=measures.map(fn=>fn());return [a[0],a[1],(a[0]+a[1])/2]};
  const details=()=>pair.map(s=>B.compile(s,book).run(plans));
  const original=score();
  const holder=pair[0].team.find(b=>b.common.includes("K1049-0"));
  const result={group:group+1,holder:holder?names(holder.id):null,orig:original,weapons:[]};
  if(holder){
    const index=holder.common.indexOf("K1049-0");
    const considered=[];
    const reserved=new Set(pair[0].team.flatMap(b=>b.common).filter(uid=>uid!=="K1049-0"));
    const sameHolder=new Set(holder.common.filter(uid=>uid!=="K1049-0").map(uid=>refs.byItem.get(uid).k.skill_id));
    const seen=new Set();
    for(const [uid,{k,i}]of refs.byItem){
      if(reserved.has(uid)||sameHolder.has(k.skill_id)||seen.has(k.skill_id))continue;
      seen.add(k.skill_id);
      for(const s of pair)s.team.find(b=>b.id===holder.id).common[index]=uid;
      const sc=score();
      considered.push({key:names(k.doll_id)+(i?"(탁본)":""),sc,delta:sc[2]-original[2]});
    }
    for(const s of pair)s.team.find(b=>b.id===holder.id).common[index]="K1049-0";
    result.topKeys=considered.sort((a,b)=>b.delta-a.delta).slice(0,7);
    const k=refs.byItem.get("K1049-0").k,save=k.effects;
    k.effects=save.filter(e=>e.stat!=="dmg");result.noHarpsyPassive=score();
    k.effects=save;
    result.swap=[];
    for(const [j,b] of pair[0].team.entries())if(b.id!==holder.id){
      for(const [ix,uid]of b.common.entries()){
        if(sameHolder.has(refs.byItem.get(uid).k.skill_id))continue;
        const swap=()=>{for(const s of pair){
          const a=s.team.find(x=>x.id===holder.id),t=s.team[j];
          [a.common[index],t.common[ix]]=[t.common[ix],a.common[index]];
        }};
        swap();const sc=score();swap();
        result.swap.push({holder:names(b.id),replace:names(refs.byItem.get(uid).k.doll_id),delta:sc[2]-original[2]});
      }
    }
    result.triggers=details().map(x=>x.results.find(r=>r.id===holder.id).rows.map(a=>[a.name,a.action.count,a.action.fixed,a.lines.find(y=>y.name.includes(k.name)&&y.stat==="dmg")?.value||0]));
  }
  result.rematches=[];
  const at=(s,id)=>s.team.find(b=>b.id===id);
  for(const id of (group===0?[1079,1025]:group===2?[1078]:[])){
    const current=at(pair[0],id).weapon;
    const blocked=new Set(pair[0].team.filter(b=>b.id!==id).map(b=>b.weapon));
    const items=[];
    for(const w of B.weapons.values()){
      if(w.weapon_category_id!==db.catalog.data[id].type||blocked.has(w.instance_id))continue;
      for(const s of pair)at(s,id).weapon=w.instance_id;
      const sc=score();
      items.push({name:w.name,instance:w.instance_id,sc,delta:sc[2]-original[2]});
    }
    for(const s of pair)at(s,id).weapon=current;
    result.rematches.push({id,current,items:items.sort((a,b)=>b.delta-a.delta)});
  }
  const options=group===0?[[11044,10793],[10793,11044],[10793,11038],[11044,11038],[10793,10004],[10793,10783]]:group===2?[[10793],[10783],[11044],[10523]]:[];
  for(const combo of options){
    const owners=group===0?[1079,1025]:[1078];
    for(const s of pair){
      owners.forEach((id,j)=>s.team.find(b=>b.id===id).weapon=pick(combo[j]));
    }
    const sc=score(),d=details(),variants={};
    const altWeapon=(fn)=>{const saved=R.weaponEffects;
      try{R.weaponEffects=(w,b)=>fn(saved(w,b),w);return score()}finally{R.weaponEffects=saved}
    };
    if(group===0)variants.sumPierce=altWeapon((es,w)=>w.template_id===10793?
      es.map(e=>e.group==="piercing"?{...e,group:"weaponPierce"}:e):es);
    if(group===2){
      variants.noWeaponPierce=altWeapon((es,w)=>w.template_id===10793?es.filter(e=>e.group!=="piercing"):es);
      variants.noPetCrit=altWeapon((es,w)=>w.template_id===10793?es.filter(e=>e.scope!=="party"):es);
      const fae=pair.map(s=>s.team.find(b=>b.id===1078));
      const backup=structuredClone(fae);
      const restore=()=>fae.forEach((b,i)=>Object.assign(b,structuredClone(backup[i])));
      for(const b of fae){b.flags=b.flags.filter(f=>f!=="noHit");b.buffAtk=0}
      variants.noOpener=score();restore();
      for(const b of fae)b.actions=b.actions.filter(a=>a.name!=="사냥 본능 Ⅲ");
      variants.noThird=score();restore();
      for(const b of fae)for(const a of b.actions)if(a.tileShred){a.tileShred=0;a.cd=0}
      variants.noTile=score();restore();
    }
    assert.deepEqual(score(),sc);
    result.weapons.push({name:combo.map(tid=>B.weapons.get(pick(tid)).name).join("/"),sc,variants,
      actors:d.map(x=>owners.map(id=>{const r=x.results.find(q=>q.id===id);return {id,init:r.initial,rows:r.rows.map(row=>[row.name,row.agg.ignore,row.agg.down,row.cr,row.cd,row.lines.filter(e=>combo.some(tid=>e.name.includes(B.weapons.get(pick(tid)).name))).map(l=>l.stat+":"+l.value).join("/")])}}))})
  }
  return result;
}
const all=folder=>list.map((_,i)=>audit(i,folder));
function viewAudit(rows){
 for(const r of rows){
 console.log(r.group,r.holder,r.topKeys?.map(x=>[x.key,+x.delta.toFixed(7)]),r.triggers);
 console.log(r.weapons.map(x=>[x.name,...x.sc.map(v=>+v.toFixed(6))]));
 if(r.weapons.length)console.log(JSON.stringify(r.weapons[r.group===1?1:0].actors[0][0]),JSON.stringify(r.weapons[r.group===1?0:1].actors[0][r.group===1?1:0]));
 }
}
if(require.main===module){const data=all(process.argv[3]);viewAudit(data);if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(data,null,2))}
module.exports={audit,all,viewAudit};
