// Run from the project directory with Node 22 or newer.
// node audit_repo_v71.js               Check saved test cases against the local roster, offline.
// node audit_repo_v71.js --fetch       Read pinned public files, verify blob IDs, rerun ranking.
// node audit_repo_v71.js --dir <path>  Use existing source trees <path>/<repo name>/... instead.
"use strict";
const assert=require("node:assert/strict");
const path=require("node:path"),crypto=require("node:crypto");
const sources={
  "pln": {
    "repo": "gfl2-remold/planner",
    "rev": "4cb9accb211e90337a7692db7bf76b529059014e",
    "name": "index.html",
    "sha": "8d5a95e0156d84e780677bbd9ba96f4321dde29a"
  },
  "calc": {
    "repo": "Kesunorin/GF2-Remolding-Core-Calculator",
    "rev": "be4483252c0bff549982c0ad487295538f376d64",
    "name": "frontend/calc.js",
    "sha": "f377495f87a8f7857ae8368eeb57d9db92cd18fa"
  },
  "cdata": {
    "repo": "Kesunorin/GF2-Remolding-Core-Calculator",
    "rev": "be4483252c0bff549982c0ad487295538f376d64",
    "name": "frontend/data.js",
    "sha": "4bbbaec629e573ae8f5b253e6356db6c189a1238"
  },
  "ri": {
    "repo": "Kesunorin/GF2-Remolding-Core-Calculator",
    "rev": "be4483252c0bff549982c0ad487295538f376d64",
    "name": "frontend/reverse_index.json.js",
    "sha": "adaed2c1139cee70d6c832c9877ccbef89e18061"
  },
  "rutils": {
    "repo": "aayu3/GrowthDataOptimizer",
    "rev": "5dbf1a2546130ec4d7d9e9d884a24d601bef8491",
    "name": "src/utils/relicUtils.ts",
    "sha": "1c57d8649a9804976fd6d10da56d4d1c88465a59"
  },
  "butils": {
    "repo": "aayu3/GrowthDataOptimizer",
    "rev": "5dbf1a2546130ec4d7d9e9d884a24d601bef8491",
    "name": "src/utils/buildUtils.ts",
    "sha": "bb95c4f630b392c32373423d1a33b62186d69abd"
  },
  "skillsG": {
    "repo": "aayu3/GrowthDataOptimizer",
    "rev": "5dbf1a2546130ec4d7d9e9d884a24d601bef8491",
    "name": "src/data/skills.json",
    "sha": "f02bf2d4f7a3454c16c136d20d809e03c5101db9"
  },
  "dollsG": {
    "repo": "aayu3/GrowthDataOptimizer",
    "rev": "5dbf1a2546130ec4d7d9e9d884a24d601bef8491",
    "name": "src/data/dolls.json",
    "sha": "ecc8a877d92b04b5109e12cdc717f374e8ad8489"
  }
};
const fs=require('fs'),db=require('./data/simulator.json'),sim=require('./engine')(db),R=require('./rules')(),B=require('./battle')(db,sim,R),A=require('./recommend')(db,sim,B,R);const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const list=[...sim.parts.values()], index=new Map(list.map((x,i)=>[x.instance_id,i+1]));
const items=list.map(x=>[x.instance_id,x.slot_type,...x.options.map(o=>[o.name,o.level,o.point_type,o.skill_group_id])]);
const rosters=groups.map((g,i)=>{
 const file=['1_스프링필드','2_벡터','3_클루카이'][i]+'.json';
 const [cur,prev]=["7.1","7"].map(v=>require('./편성검증_v'+v+'/'+file)),keys=B.importKeys(cur.keys);
 const {main,other}=A.patternScenarios(cur.state),cs=[main,other].map(x=>B.compile(x,keys));
 return g.map((id,j)=>{const b=main.team[j],sel=a=>a.plans.find(x=>x.id===id).ids.map(k=>index.get(k)),base=B.base(b,B.keyIndex(keys)).initial;
 return {d:sim.dolls.get(id).name,id,lv:sim.dolls.get(id).remolding_level,slots:sim.cores.get(id).allowed_slot_types,cur:sel(cur),prev:sel(prev),base,scenes:cs.map(c=>{let r=c.run(new Map()).results[j],total=r.subtotal,rows=r.rows;let sum=fn=>rows.filter(fn).reduce((s,r)=>s+r.amount,0)/total;return {cr:rows[0].cr,cd:rows[0].cd,dmg:rows[0].agg.dmg,def:rows[0].defense,single:sum(r=>!r.action.aoe),oob:sum(r=>!["active","ult","basic"].includes(r.action.mode))}})}});
});

const INPUT={items,rosters};
const expected=require("./리몰딩_repo_검증/원본_결과.json");
async function readSources(dir){
  const out={};
  for(const [key,{repo,rev,name,sha}] of Object.entries(sources)){
    let buf;
    if(dir){
      buf=fs.readFileSync(path.join(dir,repo.split('/')[1],name));
    }else{
      const response=await fetch("https://raw.githubusercontent.com/"+repo+"/"+rev+"/"+name);
      if(!response.ok)throw Error("Source unavailable: "+name+" "+response.status);
      buf=Buffer.from(await response.arrayBuffer());
    }
    const blob=crypto.createHash("sha1").update("blob "+buf.length+"\0").update(buf).digest("hex");
    assert.equal(blob,sha,"Check commit and preserve original line endings for "+name);
    out[key]=buf.toString("utf8");
  }
  return out;
}
function localReplay(test){
  const rows=[];
  assert.equal(items.length,232);
  assert.equal(items.filter(it=>it[2][1]===3).length,225);
  for(const [index,i,j,k] of [[0,0,0,4],[1,2,4,2]]){
    const data=test.planner[index],u=rosters[i][j],id=u.id;
    const saved=require("./편성검증_v7.1/"+(i===0?"1_스프링필드":"3_클루카이")+".json");
    const plans=new Map(saved.plans.map(p=>[p.id,p])),p=plans.get(id),keys=B.importKeys(saved.keys);
    const {main,other}=A.patternScenarios(saved.state),scenes=[main,other].map(s=>B.compile(s,keys));
    assert.equal(u.d,data.d);
    assert.equal(u.prev.filter((x,a)=>x!==u.cur[a]).length,1);
    assert.deepEqual([u.prev[k],u.cur[k]],i===0?[82,17]:[73,36]);
    assert.deepEqual([data.stock.rawPick,data.cover.rawPick],i===0?[82,17]:[73,73]);
    for(const key of ["stock","cover"]){
      const r=data[key];
      assert(r.lockedKept&&r.best.includes(r.rawPick));
      assert.equal(r.candidateCount,i===0?40:65);
      assert.equal(Math.sign(r.b-r.a),r.win==="v7"?-1:1);
    }
    for(const field of ["single","oob"]){
      const average=(u.scenes[0][field]+u.scenes[1][field])/2;
      assert(Math.abs(average-data.mix[field])<1e-8,field+" differs from v7.1");
    }
    const occupied=new Set([...plans.values()].filter(t=>t.id!==id).flatMap(t=>t.ids));
    function evaluate(ids){
      assert.equal(new Set(ids).size,6);
      assert(ids.every((n,a)=>items[n-1][1]===u.slots[a]&&!occupied.has(items[n-1][0])));
      const next={...p,ids:ids.map(n=>items[n-1][0])},solution=new Map(plans);
      solution.set(id,next);
      const g=sim.evaluate(id,next.level,next.ids);
      const effects=Object.fromEntries(g.effects.map(e=>[e.name,e.effective]));
      const samples=scenes.map(c=>{const r=c.run(solution);return {self:r.results[j].subtotal,team:r.total}});
      return {ids,active:g.count,effects,samples};
    }
    const cases={v7:evaluate(u.prev),v71:evaluate(u.cur),stock:evaluate(data.stock.six.ids),cover:evaluate(data.cover.six.ids)};
    assert(Object.values(cases).every(c=>c.active===6));
    assert.equal(cases.stock.effects[i===0?"탁류 협동":"단일 특화"],i===0?5:3);
    const recommended=i===0?cases.v71:cases.v7;
    for(const a of [0,1]){
      assert(recommended.samples[a].self>(i===0?cases.v7:cases.v71).samples[a].self);
    }
    rows.push({name:u.d,cases});
  }
  return rows;
}
function verify(test){
  const norm=obj=>JSON.parse(JSON.stringify(obj,(_,v)=>typeof v==="number"?Math.round(v*1e8)/1e8:v));
  assert.deepEqual(norm(test),norm(expected));
  const rows=localReplay(test);
  for(const r of rows){
    console.log(r.name+" · 6단계 · 안정 붕괴 / 안정 유지");
    for(const [key,build] of Object.entries(r.cases)){
      const fmt=f=>build.samples.map(x=>x[f].toFixed(2)).join(" / ");
      console.log(key.padEnd(6),"본인",fmt("self"),"파티",fmt("team"));
    }
  }
  console.log("검증 통과");
}
async function main(){
  const args=process.argv.slice(2);
  if(args.length===0){console.log("저장된 원본 결과와 보유 데이터 대조");verify(expected);return;}
  if(!(args[0]==="--dir"&&args.length===2||args[0]==="--fetch"&&args.length===1))throw Error("Use --fetch or --dir <root>");
  const files=await readSources(args[1]);
  verify(await compareSources(files,INPUT,setTimeout));
}
main().catch(error=>{console.error(error);process.exitCode=1;});

async function compareSources(files, INPUT, setTimeout, savedSix) {
  const slice = (key, ranges) => ranges.map(([a,b]) => files[key].split("\n").slice(a-1,b).join("\n")).join("\n");
  const plannerCode = slice("pln",[[1032,2843],[2906,2954],[2957,2976],[4772,5616]]);
  const harness = "\"use strict\";\nfunction syncScenarioInputs(){}\nconst team=INPUT.rosters[which],doll=team[pos];\nparty=team.map(t=>DOLLS.find(d=>d.name===t.d).id);\nactiveSlot=pos;dollId=party[pos];\nconst cats=['','bulwark','vanguard','support','sentinel'];\ninv=INPUT.items.flatMap(([_,t,main,...rest],i)=>{\n  if(main[1]!==3)return [];\n  return [{id:i+1,type:cats[t],main:main[0],subs:rest.map(([name,lv,cat])=>({name,lv,cat:cats[cat]}))}];\n});\nteam.forEach((m,i)=>equipsByDoll[party[i]]=m.cur.slice());\nequips=equipsByDoll[dollId];\nloadProfile();\npartyAtkOwnerId = partyAtkOwner();\npartyAtkElsewhere = party.some(pid => pid != null && pid !== dollId && hasPartyAtkActive(pid));\nconst optMissing=[];\nfor(const it of inv){if(!findOpt(MAIN,it.type,it.main))optMissing.push(it.main);for(const s of it.subs)if(!findOpt(SUB,s.cat,s.name))optMissing.push(s.name);}\nconst rank=(ids)=>{const {lvByKey, total}=lvMap(ids);const d=dmgMult(lvByKey);return {ids,total,score:scoreOf(ids),mult:d.mult,stats:d.b}};\nconst get=()=>{const p=rank(doll.prev),c=rank(doll.cur);return {p,c,win:lexGt(p.score,c.score)?'v7':lexGt(c.score,p.score)?'v7.1':'tie',pct:100*(c.mult/p.mult-1)}};\nreturn {partyAtkOwnerId,partyAtkElsewhere,team,doll,optMissing,scenario,inv,FS:finalStats(),party,dollId,get,rank,lexGt,loadProfile,calc:async(exclude,pre=null)=>assignCore(dollById(dollId),exclude||partyExcludeSet(),pre),pool:partyExcludeSet(),custom:opt=>{Object.assign(scenario,opt);return get()}};\n";
  const get = (i,j) => new Function("INPUT","which","pos","setTimeout","tools","store","load","text",
    '"use strict";\n'+plannerCode+'\n'+harness)(INPUT,i,j,setTimeout);
  const audit = async(get,input)=>{
const runs=[];
for(const [a,b,k]of [[0,0,4],[2,4,2]]){
 const p=get(a,b),d=p.doll;
 if(p.optMissing.length)throw new Error('unknown skills');
 const fixed=Object.fromEntries(d.cur.flatMap((x,i)=>i===k?[]:[[i,x]]));
 const options=p.inv.filter(x=>x.type===p.inv.find(y=>y.id===d.cur[k]).type&&!p.pool.has(x.id)&&!Object.values(fixed).includes(x.id));
 const extract=r=>({a:r.p.mult,b:r.c.mult,win:r.win,pct:r.pct,prevScore:r.p.score,curScore:r.c.score});
 const inspect=async()=>{
   const locked=await p.calc(null,fixed);
   const scores=options.map((x)=>{const choice=d.cur.slice();choice[k]=x.id;return p.rank(choice)});
   const best=scores.reduce((x,y)=>p.lexGt(y.score,x.score)?y:x);
   const ids=scores.filter(x=>!p.lexGt(best.score,x.score)).map(x=>x.ids[k]);
   return {...extract(p.get()),candidateCount:scores.length,best:ids,rawPick:locked[k],lockedKept:Object.entries(fixed).every(([i,x])=>locked[i]===x)};
 };
 const ver={d:d.d,defaultProfile:{...p.scenario},FS:p.FS,stock:await inspect()};
 const single=(d.scenes[0].single+d.scenes[1].single)/2, oob=(d.scenes[0].oob+d.scenes[1].oob)/2;
 const mix={single,aoe:1-single,oob,act:1-oob};p.custom(mix);ver.mix=mix;ver.cover=await inspect();
 runs.push(ver);
}
return runs;
};
  const planner = await audit(get, INPUT);
  for (const [index,i,j,variable] of [[0,0,0,"oob"],[1,2,4,"single"]]) {
    const p=get(i,j), result=planner[index], val=result.mix[variable];
    const test=p.custom({[variable]:val});
    if(Math.abs(test.pct-result.cover.pct)>1e-8)throw Error("Independent-variable comparison failed");
    let lo=0,hi=1;
    for(let step=0;step<40;step++){
      const mid=(lo+hi)/2;
      if(p.custom({[variable]:mid}).pct>0)lo=mid;else hi=mid;
    }
    result.breakEven={variable,value:hi};
    for (const key of ['stock','cover']) {
      const q=get(i,j);
      if(key==='cover')q.custom(result.mix);
      const ids=savedSix ? savedSix[index][key].six.ids : await q.calc();
      if(new Set(ids).size!==6||ids.some(x=>q.pool.has(x)))throw Error('Invalid or occupied part');
      result[key].six=q.rank(ids);
      result[key].vsSix=q.rank(q.doll.prev).mult/q.rank(ids).mult;
    }
  }
  const calc = (calc,DATA,RI,INPUT)=>{
 const evaluate=new Function("DATA","RI","OWNED","slotTypes","targets","pTgt","tools","store","load","text",'"use strict";\n'+calc+'\n'+
 "const ownedOnly=true,excludeReserved=false,CLS_NUMS=[1,2,3,4],OWNED_MAP=new Map(OWNED.map(o=>[String(o.uid),o]));slotOf=slotTypes;refreshSlotCap();return searchSolutions(true,pTgt).map(s=>({ids:s.ids,ban:s.ban,pts:calcPoints(s.ids)}));");
 const names=Object.keys(DATA.entryCaps);
 const map={11001:0,11002:1,11003:2,11004:3,12001:4,12002:5,12003:6,12004:7,13001:8,13002:9,13003:10,13004:11,14001:12,14002:13,14003:14,14004:15};
 const nameOf=k=>names[k<20000?map[k]:16+11*(Math.floor(k/1000)-21)+(k%1000)-1];
 const cls=['','Guard','Scout','Assist','Suppress'];
 const inv=INPUT.items.map(([uid,t,...opts],i)=>({uid:i+1,cls:cls[t],affixes:opts.map(([n,tier,cat,k],j)=>({role:['main','sub','extra'][j],tier,name:nameOf(k)}))}));
 const all=[];
 for(const [i,j,gate] of [[0,0,[8,0,18,3]],[2,4,[3,8,0,18]]]){
   const doll=INPUT.rosters[i][j],ids=new Set([...doll.cur,...doll.prev]);
   const items=inv.filter(x=>ids.has(x.uid)),[guard,scout,assist,suppress]=gate;
   const list=i===0?[[11001,6],[13001,6],[13004,6]]:[[14001,6],[14002,3],[12002,3],[12003,3]];
   for(const extra of [null,...(i===0?[[24008,3],[24011,2]]:[[14003,3],[14002,6]])]){
     const t=new Map(list);if(extra)t.set(...extra);
     const targets=[...t].map(([k,tier])=>({name:nameOf(k),tier}));
     const sols=evaluate(DATA,RI,items,doll.slots,targets,{guard,scout,assist,suppress});
     all.push({who:doll.d,extra,sols:sols.map(s=>({...s,hit:doll.prev.every(id=>s.ids.includes(id))?'v7':doll.cur.every(id=>s.ids.includes(id))?'v7.1':'other'}))});
   }
 }
 return all;
};
  const parseJS = k=>JSON.parse(files[k].split(/ = /).slice(1).join(' = ').trim().replace(/;$/,''));
  const kesunorin=calc(slice('calc',[[6,7],[43,55],[118,125],[137,137],[152,173],[318,354],[400,533]]),parseJS('cdata'),parseJS('ri'),INPUT);
  const typeStrip=(files)=>{const range=(k,a,b)=>files[k].split("\n").slice(a-1,b).join("\n");
return (range('rutils',4,52)+'\n'+range('butils',127,360)).replace(/export const /g,'const ').replace(/(\w+)\??: (?:string\[\]|string|any|DamageType|AttackMode|Uint32Array|Relic\[\]|Float64Array)\b(?!\[)|: (?:string|Relic)\[\]|\??: string\b/g,'$1').replace(/\)\s*:\s*Float64Array\s*=>/g,') =>').replace(/ as (?:Record<string, any>|any|number)/g,'').replace(/<(?:any|number|string, number)>/g,'')};
  const growthDps=(source,skills,dolls,INPUT)=>{
 const batch=new Function('skillsData','dollsData','relicInfo','tools','store','load','text','"use strict";\n'+source+'\nreturn evaluateDpsForBuilds;')(skills,dolls,null);
 const map={13001:"Attack Unity",23004:"Hydro Unity",13004:"Fighting Spirit",21006:"Physical Resistance",24011:"Critical Boost",22008:"Ambush Mastery",23007:"Ichor Conversion",22011:"Bloodthirst",11001:"HP Boost",24002:"Freeze Boost",24010:"Headhunter",24008:"Raid Stance",14001:"Attack Boost",24003:"Corrosion Boost",14002:"Thronebreaker",21007:"Breakout Countermeasures",12002:"Beheading Blade",23010:"Life Recovery",12003:"Precision Blow",14003:"Pinpoint Specialization",21008:"Lone Rider Countermeasures"};
 const parts=INPUT.items.map(x=>{const [main_skill,...aux_skills]=x.slice(2).map(([name,level,t,g])=>({name:map[g],level}));return {main_skill,aux_skills}});
 const output={};
 for(const [team,j,who] of [[0,0,'Springfield'],[2,4,'Nemesis Gnosis']]){
   const u=INPUT.rosters[team][j];
   for(const id of [...u.prev,...u.cur])for(const [n,l,t,k] of INPUT.items[id-1].slice(2))if(!Object.values(skills).some(x=>x[map[k]]))throw Error(n);
   const raw=Uint32Array.from([...u.prev,0,...u.cur,0]),idx=Uint32Array.of(0,1);
   output[who]=u.scenes.map(row=>{
    const stats={ATK:u.base.atk,HP:u.base.hp,EnemyDEF:row.def,CRIT_RATE:row.cr,CRIT_DMG:row.cd,ExternalDmgBuff:row.dmg,SkillMultiplier:100,WeaknessExploit:0};
    const options=team===0?[["out","single",["Freeze Boost"]],["active","single",["Freeze Boost","Raid Stance","Ambush Mastery"]],["unchecked","both",[]]]:[["targeted","single",["Ambush Mastery"]],["support","single",[]],["area","aoe",["Ambush Mastery"]],["unchecked","both",[]]];
    return {stats,tests:options.map(([label,mode,skip])=>{const [a,b]=batch(raw,idx,parts,stats,skip,"average",mode,who,[]);return {label,mode,skip,a,b,change:100*(b/a-1)}})};
   });
 }
 return output;
};
  const growth=growthDps(typeStrip(files),JSON.parse(files.skillsG),JSON.parse(files.dollsG),INPUT);
  return {planner,kesunorin,growth};
}
