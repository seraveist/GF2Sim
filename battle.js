"use strict";
function createBattle(db,sim,R){
  const {stats,elements,flags,eff}=R, {catalog}=db;
  const weapons=new Map(db.inventory.weapons.map(w=>[w.instance_id,w])), mods=new Map(db.inventory.attachments.map(g=>[g.instance_id,g]));
  const names=id=>sim.dolls.get(id)?.name;
  const need=(ok,msg)=>{if(!ok)throw Error(msg||"데이터 형식을 확인하세요.")};
  const valid=(v,low=0,high=1e9)=>Number.isFinite(v)&&v>=low&&v<=high;
  const nr=(v,high)=>Number.isInteger(v)&&valid(v,0,high);
  const labels={atk:"공격력",hp:"체력",def:"방어력",initial:"초기 공격력",initialHp:"초기 체력",initialDef:"초기 방어력"};
  const scopes={self:"본체",summon:"자신의 소환물",both:"본체와 소환물",party:"파티",others:"다른 아군"};
  const modes={basic:"일반공격",active:"액티브",ult:"결전기",support:"지원 공격",ambush:"매복",counter:"반격",out:"기타 턴 외"};
  function initKeys(){
    const records=[];
    for(const [id,d] of Object.entries(catalog.data)){
      const copied=db.account_keys.imprinted_dolls.find(k=>k.doll_id===+id);
      for(const k of d.keys){
        const instances=k.s?[]:Array.from({length:(copied?.copies||0)+1},(_,i)=>({id:"K"+id+"-"+i}));
        records.push({doll_id:+id,skill_id:k.skill,slot:k.s,kind:k.s?"fixed":"common",name:k.ko||k.n,description:k.info,
          unlocked:true,instances,effects:R.keyEffects(+id,k),source:"reference"});
      }
    }
    return {schema_version:"gf2.keys.1",records};
  }
  const seed=initKeys();
  function keyIndex(book){
    const bySkill=new Map(),byItem=new Map();
    for(const k of book.records){
      bySkill.set(k.skill_id,k);
      k.instances.forEach((it,i)=>byItem.set(it.id,{k,it,i}));
    }
    return {bySkill,byItem};
  }
  function importKeys(raw,previous=seed){
    const rows=Array.isArray(raw)?raw:raw?.records??raw?.keys;
    need(Array.isArray(rows)&&rows.length&&rows.length<=seed.records.length,"records 또는 keys 배열을 확인하세요.");
    const book=structuredClone(previous), seen=new Set();
    for(const row of rows){
      need(row&&typeof row==="object");
      const k=book.records.find(x=>row.skill_id!=null?x.skill_id===+row.skill_id:
        x.doll_id===+row.doll_id && x.slot===+row.slot);
      need(k&&!seen.has(k.skill_id)&&(!row.doll_id||k.doll_id===+row.doll_id)&&(!row.kind||k.kind===row.kind)
        &&(row.slot==null||+row.slot===k.slot),"키 출처·슬롯·스킬 ID가 일치하지 않거나 중복됩니다.");
      seen.add(k.skill_id);
      const canonical=!k.slot&&seed.records.find(x=>x.skill_id===k.skill_id);
      const oldJiangyu=k.doll_id===1035&&!k.slot&&row.source==="reference"&&row.name==="Echoes of the Stage";
      if(oldJiangyu)Object.assign(k,{name:canonical.name,description:canonical.description,effects:structuredClone(canonical.effects),source:"reference"});
      for(const field of ["name","description"]){
        if(!oldJiangyu&&row[field]!==undefined){
          need(typeof row[field]==="string"&&row[field].length<4000);
          k[field]=row[field].replace(/<[^>]*>/g,"");
        }
      }
      if(row.unlocked!==undefined){
        need(typeof row.unlocked==="boolean");
        k.unlocked=k.slot?true:row.unlocked;
      }
      if(!oldJiangyu&&row.effects!==undefined){
        need(Array.isArray(row.effects)&&row.effects.length<=(k.slot?24:27));
        k.effects=row.effects.map(e=>{
          const {stat,value,when="always",scope="self",group=""}=e;
          need(Object.hasOwn(stats,stat)&&valid(value,-1000,1000)&&Object.hasOwn(scopes,scope)&&
            typeof when==="string"&&when.length<=150&&when.split(/[|+]/).every(c=>Object.hasOwn(flags,c))&&
            typeof group==="string"&&/^[a-zA-Z0-9_-]{0,48}$/.test(group)&&
            (!stat.startsWith("panel")||(scope==="self"&&when==="always")),"지원하지 않는 효과 코드나 수치입니다.");
          return eff(stat,value,when,scope,group);
        });
        if(!k.slot){
          // Old key and party files contain partial base stats and optional per-copy bonuses.
          // Use the three canonical max lines exactly once, preserving the non-panel rules.
          const effects=k.effects.filter(e=>!e.stat.startsWith("panel"));
          need(effects.length<=24,"공용키 효과는 최대 24개입니다.");
          k.effects=[...structuredClone(canonical.effects.filter(e=>e.stat.startsWith("panel"))),...effects];
        }
        k.source=["reference","edited"].includes(row.source)?row.source:"imported";
      }
      if(k.slot&&row.source==="reference"&&[10253,10776,10624].includes(k.doll_id*10+k.slot)){
        k.effects=structuredClone(seed.records.find(s=>s.skill_id===k.skill_id).effects);
      }
      if(row.instances!==undefined){
        need(Array.isArray(row.instances)&&row.instances.length<=(k.slot?0:4),"공용키 원본과 탁본은 최대 4개입니다.");
        k.instances=row.instances.map(it=>{
          need(typeof it.id==="string"&&it.id.length&&it.id.length<=120,"키 개체 ID를 문자열로 지정하세요.");
          return {id:it.id};
        });
        if(!k.slot)k.unlocked=!!k.instances.length;
      }
      if(!k.slot&&!k.unlocked)k.instances=[];
      if(!k.slot&&k.unlocked&&!k.instances.length)k.instances=[{id:"K"+k.doll_id+"-0"}];
    }
    const ids=book.records.flatMap(k=>k.instances.map(x=>x.id));
    need(new Set(ids).size===ids.length,"공용키 개체 ID가 중복됩니다.");
    return book;
  }
  const commonBook=book=>({schema_version:"gf2.common.1",evolution:"max",records:book.records.filter(k=>!k.slot)});
  function importCommon(raw,previous=seed){
    const rows=Array.isArray(raw)?raw:raw?.records??raw?.common_keys??raw?.keys;
    need(Array.isArray(rows)&&rows.length>0,"공용키 배열을 확인하세요.");
    const old=raw?.schema_version==="gf2.keys.1";
    const list=rows.filter(k=>!old||k.kind!=="fixed").map(k=>{
      need((k.slot==null||+k.slot===0)&&(!k.kind||k.kind==="common"),"공용키 파일에는 공용키만 넣어 주세요.");
      const row={...k,slot:0,kind:"common"};
      if(old&&k.unlocked===false&&!k.instances?.length){
        delete row.unlocked;delete row.instances;
      }
      if(k.copies!==undefined){
        const prior=previous.records.find(x=>!x.slot&&(k.skill_id!=null?x.skill_id===+k.skill_id:x.doll_id===+k.doll_id));
        need(prior&&nr(k.copies,3)&&k.instances===undefined&&k.unlocked!==false,"탁본 수는 원본을 뺀 0~3개입니다. instances와 함께 입력할 수 없습니다.");
        row.instances=Array.from({length:k.copies+1},(_,i)=>prior.instances[i]||{id:"K"+prior.doll_id+"-"+i});
      }
      return row;
    });
    return importKeys(list,previous);
  }
  const rounds={none:"탄종 없음",light:"경량탄",medium:"표준탄",heavy:"중량탄",shell:"산탄",melee:"근접"};
  const circleLevels=["미적용","1-2 ~ 3","3-1 ~ 5","5-1 ~ 7","7-1 ~ 9","9-1 이상"];
  const foe=()=>({def:5000,down:0,boss:true,broken:true,large:true,cover:false,flower:0,flags:[],atk:0,cr:0,cd:0,dmg:0,ignore:0,
    compareHP:true,compareMove:false,currentHP:33105606,mobility:0,circle:5,aid:true});
  function upgradeParty(old){
    const next=structuredClone(old);
    next.enemy=foe();
    for(const b of next.team)for(const a of b.actions){
      const preset=catalog.data[b.id]?.actions.find(s=>s.n===a.name);
      a.targets=1;a.rounds=preset?.rounds||(a.melee?"melee":"none");
      delete a.weak;delete a.baseWeakAmmo;delete a.ammo;
    }
    return next;
  }
  function action(id,n=0){
    const d=catalog.data[id],s=d.actions[n];
    return {name:s?.n||"직접 입력",mode:({"Basic Attack":"basic","Active":"active","Ultimate":"ult","Passive":"out"})[s?.kind]||"active",
      el:s?.el>0?s.el:d.el,ratio:s?.ratio||100,scale:"atk",count:1,targets:1,aoe:!!s?.tags?.some(tag=>/^aoe$/i.test(tag)),distance:4,rounds:s?.rounds||"none",cover:100,
      fixed:false,canCrit:true,summon:false,melee:d.type===7,flags:[],dmg:0,atk:0,cd:0,cr:0,ignore:0,down:0,extra:0};
  }
  function member(id){
    const d=catalog.data[id], [pow,def,hp]=d.stats;
    return {id,pow,def,hp,crit:20,cd:120,pct:0,hpp:0,defp:0,panel:false,weapon:0,attachments:[],fixed:[],common:[],actions:[action(id)],
      stacks:0,ultStacks:0,move:0,previous:0,nearby:0,phaseHits:0,keyStacks:0,imprint:0,armBonus:0,flags:[],
      mobility:d.stats[3],petMobility:0,currentHP:0,received:0,
      buffAtk:0,buffDmg:0,buffCd:0,buffCr:0,buffPen:0,summonRate:100,summonPow:0,summonCd:0,locked:false};
  }
  function validate(state,book){
    const {team,enemy}=state,{bySkill,byItem}=keyIndex(book);
    const used=new Set(),once=k=>{need(!used.has(k),"동일 개체를 중복 배치할 수 없습니다.");used.add(k)};
    function shape(obj,base){
      for(const [k,v] of Object.entries(base)){
        need(Object.hasOwn(obj,k),k+" 항목이 없습니다.");
        if(typeof v==="number")need(valid(obj[k],["atk","cr","cd","dmg","buffAtk","buffDmg","buffCd","buffCr"].includes(k)?-100:0),k+" 수치 오류");
        else if(Array.isArray(v))need(Array.isArray(obj[k])&&obj[k].length<150);
        else need(typeof obj[k]===typeof v && (typeof v!=="string"||obj[k].length<200));
      }
      need(obj.flags.every(f=>Object.hasOwn(flags,f)),"전투 조건을 확인하세요.");
    }
    need(Array.isArray(team)&&team.length<=5,"파티는 최대 5기입니다.");
    shape(enemy,foe());need(nr(enemy.flower,2)&&nr(enemy.circle,5)&&enemy.boss&&enemy.large&&enemy.down<=100,"흙먼지 전선 대형 보스 조건을 확인하세요.");
    for(const b of team){
      need(sim.dolls.has(b.id),"인형 ID를 확인하세요.");once("d"+b.id);
      shape(b,member(b.id));need(b.pow>0&&b.hp>0&&b.cd>=100&&b.crit>=0&&b.actions.length>=1&&b.actions.length<=20&&nr(b.imprint,2)&&nr(b.received,999),"기본 스탯 또는 행동 수 오류");
      need(b.fixed.length<=3&&b.common.length<=3,"고유키와 공용키는 각각 최대 3개입니다.");
      for(const id of b.fixed){const k=bySkill.get(id);need(k?.unlocked&&k.slot&&k.doll_id===b.id,"잠긴 고유키 또는 다른 인형의 키입니다.");once("f"+id)}
      const kinds=new Set();
      for(const id of b.common){
        const k=byItem.get(id)?.k;need(k?.unlocked&&!kinds.has(k.skill_id),"동일 공용키 원본·탁본을 한 인형에 장착할 수 없습니다.");
        kinds.add(k.skill_id);once("k"+id);
      }
      const w=weapons.get(b.weapon);
      if(b.weapon){
        need(w?.weapon_category_id===catalog.data[b.id].type,"무기 분류 오류");once("w"+b.weapon);
      }
      const mounts=new Set();
      for(const uid of b.attachments){
        const g=mods.get(uid);
        need(w&&g&&g.weapon_category_id===w.weapon_category_id&&!mounts.has(g.mount_type_id),"부위 중복 또는 무기 불일치");
        mounts.add(g.mount_type_id);once("a"+uid);
      }
      for(const a of b.actions){
        shape(a,action(b.id));
        need((a.turn===undefined||nr(a.turn,999))&&(a.skillIndex===undefined||nr(a.skillIndex,99))&&
          (a.tileShred===undefined||nr(a.tileShred,42))&&[a.chain,a.extraAction,a.markAfter].every(x=>x===undefined||typeof x==="boolean"),"스킬 발동 조건 오류");
        need(Object.hasOwn(modes,a.mode)&&Object.hasOwn(labels,a.scale)&&nr(a.el,7)&&a.el>0&&Object.hasOwn(rounds,a.rounds)&&nr(a.count,999)&&a.targets===1&&a.cover<=100&&a.ratio<=10000&&a.extra<=10000&&a.distance<=200,"행동의 횟수, 약점, 배율 또는 대상 수 오류");
      }
    }
  }
  // Preserve the native line, choose the remaining two max lines for the wearer.
  function wornEffects(b,k){
    if(k.slot||!b.autoBuild)return k.effects;
    const focus=b.actions.some(a=>a.scale==="hp"||a.scale==="initialHp")?"panelHp":
      [1029,1039,1061,1067].includes(b.id)?"panelDef":null;
    if(!focus)return k.effects;
    const lines=k.effects.filter(e=>e.stat.startsWith("panel"));
    if(lines.length!==3||lines.some(e=>e.stat===focus))return k.effects;
    const replace=b.id===1072&&lines[0].stat!=="panelAtk"?lines.find(e=>e.stat==="panelAtk")||lines[2]:lines[2];
    return k.effects.map(e=>e===replace?{...e,stat:focus}:e);
  }
  function synergy(team,enemy,profile){
    // Only auto-generated kits assume these skills are in use. No duplicate passive on manual builds.
    const auto=id=>team.find(b=>b.id===id&&b.autoBuild),v=id=>sim.dolls.get(id).fortification;
    const ot=auto(1074),spring=auto(1047),vector=auto(1044),ranger=auto(1069);
    const types=team.filter(b=>b.id!==1074).map(b=>catalog.data[b.id].el);
    const majority=types.find(el=>types.filter(x=>x===el).length>types.length/2);
    const active=enemy.broken;
    const mechty=auto(1051),sextans=auto(1073);
    const klukai=auto(1052);
    const shred=klukai?.actions.some(a=>a.mode==="ult"&&a.down===30&&enabled(klukai,a));
    if(!ot&&!spring&&!vector&&!ranger&&!mechty&&!sextans&&!shred)return;
    for(const [i,b] of team.entries()){
      const add=(name,stat,value,when="always",scope="both",group="")=>{
        if(value)profile[i].buffs.push({...eff(stat,value,when,scope,group),name});
      };
      // Other actors sample the two-turn window after the ultimate, same group as enemy.down.
      if(shred&&b!==klukai)add("클루카이 · 결전기 후","down",30,"always","both","defdown");
      if(mechty){
        add("미슈티 · 악몽","dmg",10,"aoe","self");
        add("미슈티 · 범위 지원","dmg",50,"aoe+support","self");
        if(active)add("미슈티 · 독소","dmg",25,"e3");
      }
      if(sextans&&catalog.data[b.id].type===7)add("섹스턴스 · 도검","dmg",10,"always","self");
      if(spring){
        if(v(1047)>=3){
          add("타리스 · 추적","dmg",10,"e4");
          add("타리스 · 턴 외","dmg",40,"e4+out");
        }
        if(active){
          add("스프링필드 · 결전기","hp",100,"always","self");
          add("허위 정보","dmg",10,"e4");
          if(v(1047)>=6)add("취약 분석 · 1중첩","dmg",5,"e4");
        }
      }
      if(ot&&active){
        if(b!==ot)add("OTs-14 · 엄호 명령","cd",profile[team.indexOf(ot)].initial.cd*(v(1074)>=1?.15:.10));
        if(majority===4){
          add("OTs-14 · 탁류","dmg",2*team.length);
          add("OTs-14 · 탁류","atk",team.length,"summon");
          add("OTs-14 · 탁류","hp",team.length,"summon");
        }
        if(majority===3)add("OTs-14 · 산성","dmg",2*["acid","burn","hydro","armor"].filter(f=>enemy.flags.includes(f)).length);
      }
      if(ranger){
        if(catalog.data[b.id].type===3)add("로렐라이 · RF","dmg",10,"always","self");
        if(active)add("레인저 Mk.II · 범위 내","dmg",15,"e1");
      }
      if(vector&&active){
        add("벡터 · 결전기","dmg",v(1044)>=2?20:30,"e1");
        add("벡터 · 결전기","bonus",20,"e1");
        if(v(1044)>=2)add("벡터 · 공격 상승","atk",15,"always","self","attackUpII");
      }
    }
  }
  function enabled(b,a){return a.count>0&&(!a.requiresKey||b.fixed.includes(a.requiresKey))}
  // Estimate relative exposure for choosing a search seed and explaining the result.
  // A hit belongs to one row only, even if its conditions also include support or out-of-turn.
  function scaledRatio(b,a,initialAtk){
    if(b.id!==1072||!a.loadAttack)return a.ratio;
    const basic=a.mode==="basic"?Math.min(50,Math.floor(initialAtk/60)*5):0;
    return (a.ratio+basic)*.2;
  }
  function mix(b){
    const sums=[0,0,0,0,0],type=Array(8).fill(0);
    let total=0,hp=0,def=0,aoe=0,own=0,out=0,fixed=0;
    for(const a of b.actions){
      if(!enabled(b,a))continue;
      const isHP=a.scale==="hp"||a.scale==="initialHp",isDef=a.scale==="def"||a.scale==="initialDef";
      const value=scaledRatio(b,a,b.pow)*a.count*(isHP?b.hp:isDef?b.def:b.pow)*(a.summon?b.summonRate/100:1);
      const outside=!["active","basic","ult"].includes(a.mode);
      sums[a.summon?3:a.mode==="support"?1:a.mode==="counter"?2:outside?4:0]+=value;
      if(isHP)hp+=value;if(isDef)def+=value;if(!a.fixed&&!a.summon){own+=value;if(a.aoe)aoe+=value;if(outside)out+=value}
      if(a.fixed)fixed+=value;else type[a.el]+=value;
      total+=value;
    }
    const div=x=>x/Math.max(1,total);
    return {sums:sums.map(div),type:type.map(div),hp:div(hp),def:div(def),aoe:aoe/(own||1),single:(own-aoe)/(own||1),out:out/(own||1),active:(own-out)/(own||1),fixed:div(fixed)};
  }
  function priorities(b){
    const m=mix(b),w={11001:m.hp,11002:m.def,12001:1,12002:1,12003:m.single,12004:m.aoe,13001:1,13002:m.hp,13004:1,
      14001:1-.55*m.hp,14002:1,14003:m.single,14004:m.aoe,22007:m.active,22008:m.out,23007:1,23008:m.hp,
      24007:m.active,24008:m.out,24009:.5,24010:catalog.data[b.id].type===3?1:0,24011:1};
    for(let i=1;i<=6;i++)w[22000+i]=w[23000+i]=w[24000+i]=m.type[i];
    return w;
  }
  function summary(b,team,map){
    const m=mix(b),weights=priorities(b),p=map.get(b.id)||empty(b.id);
    const g=sim.evaluate(p.id,p.level,p.ids);
    const shares=m.sums.map(x=>Math.floor(x*100));
    const rest=100-shares.reduce((x,y)=>x+y,0);
    if(rest>0&&rest<=shares.length){
      const order=shares.map((v,i)=>i).sort((i,j)=>m.sums[j]*100-shares[j]-(m.sums[i]*100-shares[i]));
      for(let i=0;i<rest;i++)shares[order[i]]++;
    }
    const rows=team.map(t=>{
      const part=map.get(t.id)||empty(t.id);
      return {t,m:mix(t),effects:sim.evaluate(t.id,part.level,part.ids).effects};
    });
    const coop=[];
    for(const e of g.effects)if(R.gr[e.id]?.[2]==="party"){
      const owner=rows.slice().sort((a,b)=>{
        const lv=r=>r.effects.find(x=>x.id===e.id)?.effective||0;return lv(b)-lv(a);
      })[0].t.id;
      const useful=e.id===13001||rows.some(r=>e.id===13002?r.m.hp:r.m.type[e.id-23000]);
      weights[e.id]=owner===b.id&&useful?1:0;
      if(weights[e.id])coop.push(e);
    }
    const rank=e=>(weights[e.id]||0)*e.effective;
    const options=g.effects.filter(e=>rank(e)>0&&R.gr[e.id]?.[2]!=="party").sort((a,b)=>rank(b)-rank(a)||a.id-b.id);
    return {shares,options,coop};
  }
  // Actual level and rank come from the inventory. Only .380 Curva lacks a level table.
  function weaponStat(w,b){
    const d=catalog.weps[w.template_id];
    return w.level===60?d.pow:w.level===1?d.lv1:b.armBonus||Math.round(d.lv1+(d.pow-d.lv1)*(w.level-1)/59);
  }
  function weaponOptions(w,b){
    if(!b.autoBuild)return {effects:R.weaponEffects(w,b),stacks:b.stacks,previous:b.previous};
    const active=b.flags.includes("repeat");
    const hits=el=>b.actions.reduce((n,a)=>n+(a.el===el&&enabled(b,a)&&!a.fixed&&!a.summon?a.count:0),0);
    const prior=n=>Math.floor(Math.max(0,n-1)/2);
    let stacks=b.stacks,previous=b.previous;
    if(active){
      // Use a middle hit for ramping bonuses. No kill or additional enemy is assumed.
      switch(w.template_id){
        case 10403:stacks=Math.min(3,b.partySupports||0);break;
        case 10483:stacks=Math.min(5,prior(hits(1)));break;
        case 10523:stacks=Math.min(5,prior(hits(3)));break;
        case 10543:stacks=Math.min(5,b.allyBuffs||0);break;
        case 11044:stacks=b.flags.includes("buffs")?4:b.flags.includes("touched")?2:0;break;
      }
    }
    stacks=b.stacks||stacks;previous=b.previous||previous;
    const effects=R.weaponEffects(w,{...b,stacks,previous});
    return {effects,stacks,previous};
  }
  function imprintCondition(w,b){
    const d=catalog.weps[w.template_id];
    if(d.d!==b.id||!b.autoBuild||b.imprint)return "";
    // Only the known non-faction half is eligible. Never infer an enemy faction.
    return ({10433:"armor",10523:"acid",10423:"volt",10603:"acid",10443:"burn",10483:"burn",
      10333:"stun",10403:"large",10613:"armor",11044:"open",10513:"acid",10343:"frigid",
      10373:"hurt",10473:"hydro",10663:"armor",10653:"freeze",10623:"burn",10543:"armor",
      10643:"hydro",10493:"acid",10733:"volt",10743:"debuff",10753:"acid",10783:"acid",
      10693:"burn",10793:"hydro"})[w.template_id]||"";
  }
  function base(b,refs){
    const w=weapons.get(b.weapon),def=w&&catalog.weps[w.template_id], buffs=[], remarks=[];
    const add=(name,effects)=>{for(const e of effects)if(e.value)buffs.push({...e,name})};
    const raw={Pow:b.pow,MaxHp:b.hp,ShieldArmor:b.def,panelAtk:b.pct,panelHp:b.hpp,panelDef:b.defp,panelCr:b.crit,panelCd:b.cd};
    const use=(k,v)=>raw[k]=(raw[k]||0)+v;
    const setCounts={};
    if(w){
      const stat=weaponStat(w,b);
      use(def.isHP?"MaxHp":"Pow",stat);
      if(w.level!==1&&w.level!==60&&!b.panel&&!b.armBonus)remarks.push("무기 중간 레벨 공격력은 Lv.1과 Lv.60 사이의 추정치입니다.");
      const k={"Attack Boost":"panelAtk","Crit Rate":"panelCr","Crit DMG":"panelCd"}[def.sub];
      if(k)use(k,parseFloat(def.pct)||0);
      const timed=b.autoBuild&&[10783,11038,11044].includes(w.template_id);
      add(w.name+" R"+w.rank_display,timed?R.weaponEffects(w,{...b,stacks:0,previous:0}):weaponOptions(w,b).effects);
      const mark=imprintCondition(w,b);
      if(mark)add("전용 각인 · "+flags[mark],[eff("dmg",2.5,mark)]);
      if(def.d===b.id&&b.imprint)add("각인 조건",[eff("dmg",2.5*b.imprint)]);
      for(const uid of b.attachments){
        const g=mods.get(uid);
        for(const o of g.options)use(({PowPercent:"panelAtk",MaxHpPercent:"panelHp",Crit:"panelCr",CritMult:"panelCd"})[o.property_code]||o.property_code,o.value);
        const id=g.specific_set_effect_id;
        if(id)setCounts[id]=(setCounts[id]||0)+1;
      }
    }
    const set=db.inventory.attachment_set_definitions.find(s=>setCounts[s.id]>=s.required_pieces);
    if(set)add(set.name,R.sets(set.id,b));
    for(const id of b.fixed){
      const k=refs.bySkill.get(id);
      const effect=k.source==="reference"&&b.autoBuild&&b.id*10+k.slot===10253?
        k.effects.map(e=>({...e,when:"tolExtra"})):k.source==="reference"&&b.autoBuild&&b.flags.includes("creed")&&b.id*10+k.slot===10795?
        [eff("down",30,"always","party","defdown")]:k.source==="reference"&&b.autoBuild&&b.flags.includes("repeat")&&[10693,10712,10624].includes(b.id*10+k.slot)?
        k.effects.map(e=>e.scope==="party"?{...e,when:e.when.replace("+brand","").replace("+applied","")}:e):k.effects;
      add(k.name,effect);
      const stack=R.fixedStack[b.id*10+k.slot];
      if(stack&&k.source==="reference")add(k.name,[eff(stack[0],stack[1]*Math.min(stack[2],b.keyStacks),stack[3],stack[4])]);
      if(!k.effects.length&&!b.actions.some(a=>a.requiresKey===id)&&(!stack||k.source!=="reference"))remarks.push(k.name+" · 별도 행동/수동 효과 확인");
    }
    for(const id of b.common){
      const {k,i}=refs.byItem.get(id);
      add(k.name+(i?" 탁본 "+i:" 원본"),wornEffects(b,k));
    }
    for(const e of buffs)if(e.stat.startsWith("panel"))use(e.stat,e.value);
    const initial=b.panel?{atk:b.pow,hp:b.hp,def:b.def,cr:b.crit,cd:b.cd}:
      {atk:ceil(raw.Pow*(1+raw.panelAtk/100)),hp:ceil(raw.MaxHp*(1+raw.panelHp/100)),def:ceil(raw.ShieldArmor*(1+raw.panelDef/100)),cr:raw.panelCr,cd:raw.panelCd};
    return {initial,buffs:buffs.filter(e=>!e.stat.startsWith("panel")),set,setCounts,raw,remarks};
  }
  const ceil=x=>Math.ceil(x-1e-9), clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function hit(attack,defense,scale,ratio,dmg,cr,cd,weak,cover=100,fixed=false,fixedPct=0,canCrit=true){
    const raw=scale*ratio/100*(fixed?Math.max(0,1+fixedPct/100):attack/Math.max(1,attack+defense)*Math.max(0,1+dmg/100)*(1+.1*weak)*cover/100);
    const normal=ceil(raw),critical=(fixed||!canCrit)?normal:ceil(raw*Math.max(1,cd/100)),chance=canCrit&&!fixed?clamp(cr,0,100)/100:0;
    return {normal,critical,expected:normal+(critical-normal)*chance};
  }

  const vals=new Map([...sim.skills].map(([id,s])=>[id,[0,...s.levels.map(x=>+(x.description_plain.match(/([0-9.]+)%/)?.[1]||0))]]));
  function growth(id,p){
    return growthEffects(id,sim.evaluate(id,p.level,p.ids));
  }
  function growthEffects(id,g){
    const c=sim.cores.get(id),list=[],party=[];
    for(const s of g.effects){
      const x=R.gr[s.id];if(!x)continue;
      const v=vals.get(s.id)[s.effective];
      list.push({...eff(x[0],v,x[1],x[2],x[2]?"a"+s.id:""),name:s.name});
      // OTs-14 resonance takes the best eligible phase per personal stat. Physical is excluded.
      if(id===1074&&((s.id>=22001&&s.id<=22005)||(s.id>=24001&&s.id<=24005)))
        list.push({...eff(x[0],v,"e7","self","resonance"),name:s.name+" · 공진"});
      if(s.id===13004||s.id===23011)list.push({...eff("hp",v,x[1]),name:s.name});
    }
    g.active.forEach((on,i)=>{
      if(!on)return;
      const m=c.milestones[i],k=m.battle_skill_id-40000000;
      for(const e of R.stages[k]||[])list.push({...e,name:m.name});
      if(id===1074&&k===20120)list.push({...eff("dmg",5,"e7"),name:m.name+" · 공진"});
      if(!R.stages[k])party.push(k);
    });
    const reflect=g.effects.find(e=>e.id===21011);
    return {g,list,party,reflect:reflect?vals.get(21011)[reflect.effective]:0};
  }
  const checks=new Map();
  function passes(when,f) {
    if(when==="always")return true;
    if(!checks.has(when))checks.set(when,when.split("|").map(c=>c.split("+")));
    return checks.get(when).some(group=>group.every(k=>f[k]));
  }
  function compile(state,book){
    validate(state,book);
    return prepare(state,keyIndex(book));
  }
  // These are short per-wearer samples, not one continuous party rotation.
  // A row's count is a coefficient/weight, not a count of skill activations.
  function attackSequence(b){
    const w=weapons.get(b.weapon),wid=w?.template_id,auto=b.autoBuild;
    const has=slot=>b.fixed.includes(catalog.data[b.id].keys.find(k=>k.s===slot)?.skill);
    const opener=b.flags.includes("noHit");
    let previousAttack=-1,turn=-1,applied=false,overUntil=-1,pierceUntil=opener?1:-1,tolUntil=-1,tolStart=-1;
    let chains=0,previous=0,stars=b.stacks;
    let support=wid===11044&&auto?weaponOptions(w,b).stacks:0;
    return (a,f,add)=>{
      const t=a.turn??0;
      if(t!==turn){
        turn=t;applied=false;chains=t?0:b.stacks;previous=t?0:b.previous;
      }
      const own=!a.summon&&!a.fixed,cast=own&&f.active;
      f.followup=own&&previousAttack===t;
      if(own)previousAttack=t;
      const slot=a.skillIndex??catalog.data[b.id].actions.findIndex(s=>s.n===a.name);
      let before=false,after=false;
      if(auto&&own){
        switch(b.id){
          case 1015:before=cast&&b.move>=3;break;
          case 1022:before=slot===1||slot===2&&f.over;break;
          case 1025:before=slot===1&&has(2);break;
          case 1027:after=slot===2||f.support;break;
          case 1044:
            before=slot===2||f.e1&&(!!f.over||t<=overUntil);
            if(slot===1&&f.burn){after=true;overUntil=t+1}
            break;
          case 1047:before=slot===1||slot===3||((f.support||f.counter)&&sim.dolls.get(b.id).fortification>=6);break;
          case 1048:before=has(2)&&!t||has(4)&&cast;after=slot===3;break;
          case 1052:
            before=has(1)||slot===2&&!!f.acid||slot===3&&a.down>0;
            after=cast;break;
          case 1062:before=has(1)&&f.support;after=slot===1;break;
          case 1071:after=slot===3;break;
          case 1072:before=cast&&a.down>0;break;
          case 1077:after=has(4)&&f.e4;break;
          case 1078:before=t===0&&has(6);after=slot===1||a.markAfter===true;break;
          case 1079:before=has(5)&&cast;break;
          case 1080:before=slot===3;break;
        }
      }
      // Enemy/team debuffs do not by themselves trigger the wearer's key.
      // Ignore the old preset's blanket 'applied' flag when opening a v5 build.
      const explicit=(!auto&&b.flags.includes("applied"))||a.flags.includes("applied");
      f.applied=own&&(explicit||applied||before);
      applied=applied||before||after||explicit&&own;
      if(before)f.debuff=true;
      if(wid===10793){
        if(cast)pierceUntil=t+1;
        f.pierce=!a.fixed&&(f.pierce||t<=pierceUntil);
      }
      if(!auto||!own)return;
      if(b.id===1025){
        if(a.extraAction){tolStart=t;tolUntil=t+1}
        f.tolExtra=t===tolStart;
        if(t<=tolUntil){
          if(f.single){
            add("dmg",20,"토로로 · 단일 공격 상승Ⅱ","targetedII");
            add("ignore",30,"토로로 · 관통Ⅱ","piercing");
          }
          if(f.phase)add("dmg",20,"토로로 · 위상 상승Ⅱ","phaseII");
          add("cr",20,"토로로 · 치명률 상승Ⅱ","critII");
        }
      }
      if(wid===10743)f.noHit=!!(a.flags.includes("noHit")||opener&&t===0);
      if(wid===10783){
        f.noHit=!!(a.flags.includes("noHit")||opener&&t<3);
        if(a.chain)chains=Math.min(3,chains+1);
        if(f.e3)add("dmg",Math.min(3,chains)*(5+3*(w.rank_display-1)),w.name+" · 추가 액티브");
        if(f.skill)add("dmg",4*Math.min(4,previous),w.name+" · 같은 턴 선행 공격");
        previous++;
      }
      if(wid===11038){
        if(f.skill)add("dmg",5*Math.min(8,stars),w.name+" · 재행동 종료 후");
        if(a.extraAction)stars=Math.min(8,stars+3);
      }
      if(wid===11044&&f.support&&support&&a.count>0){
        // Exactly one attack in this weighted row consumes the bonus.
        add("dmg",20*Math.min(4,support)/a.count,w.name+" · 다음 지원 1회 (평균)");
        support=0;
      }
    };
  }
  function prepare(state,refs,memo=null){
    const {team,enemy}=state;
    // compareEquipment changes only these fields during one gear pass. Never
    // reuse a cached profile for general, editable battle state.
    const profile=team.map((b,i)=>{
      if(!memo)return base(b,refs);
      const slot=memo[i],key=JSON.stringify([b.weapon,b.attachments,b.fixed,b.common,b.partySupports]);
      if(slot.key!==key){
        slot.key=key;slot.base=base(b,refs);slot.rows=null;
      }
      return {...slot.base,buffs:slot.base.buffs.slice()};
    });
    synergy(team,enemy,profile);
    const outgoing=memo&&JSON.stringify(profile.map(p=>p.buffs.filter(e=>e.scope==="party"||e.scope==="others")));
    const ot=team.findIndex(b=>b.id===1074&&b.autoBuild);
    const orderAtk=ot<0||enemy.broken?0:profile.reduce((s,p,i)=>s+(i===ot?0:p.initial.atk),0)*(sim.dolls.get(1074).fortification>=1?.15:.10);
    const top=s=>team.map((_,i)=>i).sort((i,j)=>profile[j].initial[s]-profile[i].initial[s]).slice(0,2);
    const atk2=top("atk"),def2=top("def");
    const pair=team.filter(b=>catalog.data[b.id].el===3).length>=2||team.filter(b=>catalog.data[b.id].type===3).length>=2;
    const actions=team.map((b,i)=>{
      // A teammate can change party-wide effects, targeting order and
      // synergy even when this member's gear is unchanged.
      const slot=memo?.[i];
      if(slot){
        const extra=JSON.stringify(profile[i].buffs.slice(slot.base.buffs.length));
        if(slot.rows&&slot.outgoing===outgoing&&slot.extra===extra)return slot.rows;
        slot.extra=extra;slot.outgoing=outgoing;
      }
      const advance=attackSequence(b);
      const rows=b.actions.filter(a=>enabled(b,a)).map(a=>{
      const f=Object.fromEntries([...enemy.flags,...b.flags,...a.flags].map(t=>[t,true]));
      Object.assign(f,{always:true,pair,phase:a.el<=5,self:!a.summon,summon:a.summon,near:a.distance<=3,far:a.distance>5,long:a.distance>6,
        basic:a.mode==="basic",skill:["active","ult"].includes(a.mode),active:["basic","active","ult"].includes(a.mode),ult:a.mode==="ult"||a.alsoUlt===true,
        support:a.mode==="support",counter:a.mode==="counter",ambush:a.mode==="ambush",aoe:a.aoe,single:!a.aoe,multi:false,one:true,alone:true,
        still:b.move===0,moving:b.move>0,moved4:b.move>3,moved7:b.move>6,broken:enemy.broken,cover:enemy.cover,open:!enemy.cover,boss:enemy.boss,notBoss:!enemy.boss,
        large:enemy.large,melee:a.melee,ammo:a.rounds!=="none"});
      f.out=!f.active;f["e"+a.el]=true;f.burn=!!(f.burn||f.heat||f.over);
      if(enemy.compareMove)f.fast=Math.max(b.mobility,(f.summoned||f.summon)?b.petMobility:0)>=enemy.mobility;
      if(enemy.compareHP)f.higher=enemy.currentHP>(b.currentHP||profile[i].initial.hp);
      f.hurt=f.hurt||f.low;f.armor=f.armor||enemy.down>0||a.down>0;f.phaseDebuff=f.burn||f.hydro||f.acid||f.volt||f.freeze;
      f.debuff=f.phaseDebuff||f.armor||f.slow||f.otherDebuff;
      const permanent=[];
      const add=(s,v,n,group="")=>{if(v)permanent.push({stat:s,value:v,name:n,group})};
      advance(a,f,add);
      const circle=enemy.circle>=4?40:enemy.circle?15:0;
      for(const stat of ["atk","def","hp"])add(stat,circle,"서클 능력치");
      if(b.autoBuild&&b.id===1078&&a.chain&&a.tileShred&&f.acidTile)add("down",a.tileShred,"사냥 본능 Ⅲ · 타일");
      if(b.autoBuild&&b.id===1067)add("def",30,"헬렌 · 패시브");
      if(b.autoBuild&&b.id===1058)add("cr",Math.min(30,Math.floor(profile[i].initial.hp/12)/10),"레이니 · 초기 체력");
      if(!a.fixed){
        if(enemy.circle>=(a.aoe?2:3))add("dmg",30,"서클 "+(a.aoe?"범위":"단일"));
        if(enemy.circle===5)add("dmg",40,"서클 피해 증가");
        if(enemy.aid&&(a.el===1||a.el===6)){
          add("dmg",30,"34기 전선 지원");add("cr",30,"34기 전선 지원");
        }
        if(!enemy.broken)add("dmg",-80,"티폰 · 안정 유지");
        else if(f.phase)add("dmg",20,"티폰 · 안정 붕괴");
      }
      for(const [stat,v] of Object.entries({atk:enemy.atk,cd:enemy.cd,cr:enemy.cr,dmg:enemy.dmg,ignore:enemy.ignore}))add(stat,v,"파티 보정");
      for(const [stat,v] of Object.entries({atk:b.buffAtk,cd:b.buffCd,cr:b.buffCr,dmg:b.buffDmg,ignore:b.buffPen}))add(stat,v,"인형 보정");
      for(const [stat,v] of Object.entries({atk:a.atk,cd:a.cd,cr:a.cr,dmg:a.dmg,ignore:a.ignore,bonus:a.extra}))add(stat,v,"행동 보정");
      add("down",Math.max(enemy.down,a.down),"지정 방어 감소","defdown");
      function matches(e,j){
        const ok=e.scope==="party"||e.scope==="others"&&i!==j||j===i&&(e.scope==="both"||e.scope===(a.summon?"summon":"self"));
        return ok&&passes(e.when,f);
      }
      // Defense debuffs applied before damage also enable other conditional effects.
      profile.forEach((q,j)=>q.buffs.forEach(e=>{if(e.stat==="down"&&e.value>0&&matches(e,j))f.armor=f.debuff=true}));
      profile.forEach((q,j)=>q.buffs.forEach(e=>{
        if(matches(e,j))permanent.push({...e,name:names(team[j].id)+" · "+e.name});
      }));
      return {a,f,permanent,matches,capitoline:weapons.get(b.weapon)?.template_id===10743&&!a.summon};
      });
      if(slot){slot.rows=rows;slot.scored=false}
      return rows;
    });
    function unit(i,p){return growth(team[i].id,p)}
    // During one pattern search the actions and equipment are frozen.
    // A changed personal option cannot alter teammates unless a shared stage
    // or a party modifier also changed. Keep a single subtotal per person.
    const prior=team.map(()=>({})),auras=new WeakMap();
    function aura(u){
      if(!auras.has(u)){
        const lines=u.list.filter(e=>e.scope==="party"||e.scope==="others");
        auras.set(u,JSON.stringify([u.party,lines]));
      }
      return auras.get(u);
    }
    function score(units,detail=false,weights=null,reuse=false){
      const sharedKey=reuse&&!detail?units.map(aura).join("|"):null;
      const shared=new Map(), results=[];
      units.forEach((u,j)=>u.party.forEach(k=>{if(!shared.has(k))shared.set(k,[]);shared.get(k).push(j)}));
      const flowers=Math.min(3,shared.get(80)?.length||0);
      const flower=[[0,4,7,9],[0,4,6,6],[0,4,4,4]][enemy.flower][flowers];
      const ramps={10170:2,10180:1,10190:3,10200:5,10210:4};
      let total=0;
      for(let i=0;i<team.length;i++){
        const b=team[i],initial=profile[i].initial;
        const priorRow=sharedKey&&prior[i];
        if(priorRow&&priorRow.unit===units[i]&&priorRow.key===sharedKey){
          total+=priorRow.subtotal*(weights?.[i]??1);continue;
        }
        const cached=!detail&&memo?.[i];
        if(cached){
          const atkBonus=shared.has(110)&&atk2.includes(i),defBonus=shared.has(170)&&def2.includes(i);
          const orderBonus=i===ot?orderAtk:0;
          if(cached.scored&&cached.atkBonus===atkBonus&&cached.defBonus===defBonus&&cached.orderBonus===orderBonus
            &&units.every((u,j)=>u===cached.units[j])){
            total+=cached.subtotal*(weights?.[i]??1);continue;
          }
          Object.assign(cached,{atkBonus,defBonus,orderBonus,units:units.slice()});
        }
        let subtotal=0,reflection=0;const rows=[];
        for(const {a,f,permanent,matches,capitoline} of actions[i]){
          const agg={atk:0,hp:0,def:0,cd:0,cr:0,dmg:0,down:0,ignore:0,weak:0,convert:0,toHP:0,fixed:0,bonus:0};
          const maxes=new Map(),lines=[];
          function inc(e,owner=-1){
            if(!e.value)return;
            if(e.group){
              const key=e.group+":"+e.stat;
              if((maxes.get(key)?.e.value??-Infinity)<e.value)maxes.set(key,{e,owner});
            }else push(e,owner);
          }
          function push(e,owner){
            agg[e.stat]+=e.value;
            if(detail)lines.push({stat:e.stat,value:e.value,name:(owner>=0?names(team[owner].id)+" · ":"")+e.name});
          }
          for(const e of permanent)inc(e);
          for(let j=0;j<units.length;j++)for(const e of units[j].list)if(matches(e,j))inc(e,j);
          for(const {e,owner} of maxes.values())push(e,owner);
          const party=(stat,value,name)=>{if(value)push({stat,value,name},-1)};
          party("dmg",flower,"서포트 꽃봉오리 ×"+flowers);
          if(!a.summon&&shared.has(110)&&atk2.includes(i))party("atk",3,"초기 공격력 상위 2기");
          if(!a.summon&&shared.has(170)&&def2.includes(i))party("def",3,"초기 방어력 상위 2기");
          if(shared.has(10220)&&catalog.data[b.id].el===6)party("ignore",5,"물리 인형 방어 무시");
          if(shared.has(10320)&&a.summon)party("dmg",4,"아군 실체 소환물");
          if(shared.has(10380)&&f.e6&&f.ammo)party("dmg",5,"탄종 물리 피해");
          if(shared.has(10160)&&f.priorShield)party("def",5,"동상 보호막");
          if(shared.has(10230)&&f.guarded)party("def",5,"엄호");
          if(shared.has(10330)&&(f.summoned||a.summon||team.some(t=>t.flags.includes("summoned"))))party("def",5,"아군 소환물 존재");
          for(const [k,owners] of shared)if(ramps[k]===a.el)
            party("dmg",Math.min(3,Math.max(...owners.map(j=>team[j].phaseHits))),elements[a.el]+" 선행 피해");
          const rate=a.summon?b.summonRate/100:1;
          const start=initial.atk*rate+(a.summon?b.summonPow:0), hp0=initial.hp*rate, def0=initial.def*rate;
          const def=Math.max(0,ceil(def0*(1+agg.def/100)));
          let fromDef=0;
          if(b.autoBuild&&b.id===1067&&f.basic){
            const v=sim.dolls.get(b.id).fortification;
            fromDef=def*(v>=6?.7:v>=2?.30:.15);
          }
          if(b.autoBuild&&b.id===1029&&f.repeat)fromDef=def*.25;
          const atk=Math.max(0,ceil(start*(1+agg.atk/100)+hp0*agg.convert/100+(i===ot?orderAtk:0)+fromDef));
          const hp=Math.max(0,ceil(hp0*(1+agg.hp/100)+start*agg.toHP/100));
          const rawCr=initial.cr+agg.cr;
          const overflow=b.autoBuild&&b.id===1048&&sim.dolls.get(b.id).fortification>=2?Math.max(0,rawCr-100):0;
          const cr=clamp(rawCr,0,100),cd=Math.max(100,initial.cd+agg.cd+(a.summon?b.summonCd:0)+overflow);
          const scale={atk,hp,def,initial:start,initialHp:hp0,initialDef:def0}[a.scale];
          const weak=a.fixed?0:Number(a.el===1||a.el===4)+Number(a.rounds==="light"||a.rounds==="medium"||!!agg.weak);
          if(capitoline&&weak)party("ignore",20,"카피톨린 · 약점 공격");
          const defense=Math.max(0,ceil(enemy.def*(1-(agg.ignore+agg.down)/100)));
          const demolition=b.autoBuild&&b.id===1074&&a.mode==="active"&&!enemy.broken;
          const step=demolition?15*Math.floor(initial.cd/15):0;
          const ratio=demolition?2*(a.ratio+(sim.dolls.get(b.id).fortification>=5?step:0)):scaledRatio(b,a,initial.atk);
          if(step)party("dmg",step,"OTs-14 · 섬멸 명령");
          const value=hit(b.id===1072&&a.loadAttack?hp*.2:atk,defense,scale,ratio,agg.dmg,cr,cd,weak,a.cover,a.fixed,agg.fixed,a.canCrit);
          // Attached fixed hits roll and round separately.
          const bonus=a.fixed?0:agg.bonus===0?0:fixedExtras(permanent,units,matches,atk,agg.fixed);
          const amount=(value.expected+bonus)*a.count;
          if(!a.summon && !reflection && b.received && units[i].reflect)
            reflection=ceil(Math.min(atk,hp*units[i].reflect/100)*Math.max(0,1+agg.fixed/100))*b.received;
          if(detail)rows.push({name:a.name,action:a,ratio,amount,atk,hp,def,defense,cd,cr,weak,bonus,lines,agg,...value});
          subtotal+=amount;
        }
        subtotal+=reflection;total+=subtotal*(weights?.[i]??1);
        if(priorRow){priorRow.key=sharedKey;priorRow.unit=units[i];priorRow.subtotal=subtotal}
        if(cached){cached.subtotal=subtotal;cached.scored=true}
        if(detail)results.push({id:b.id,subtotal,reflection,rows,...profile[i],g:units[i].g});
      }
      return detail?{total,results,flowers}:total;
    }
    function units(plans){
      const seen=new Set();
      return team.map((b,i)=>{
        const p=plans.get(b.id)||empty(b.id);
        for(const uid of p.ids)if(uid!==null){need(!seen.has(uid),"성장 데이터 중복");seen.add(uid)}
        return unit(i,p);
      });
    }
    const applies=(e,owner)=>actions.some(list=>list.some(row=>row.matches(e,owner)));
    return {unit,units,score,applies,run:plans=>score(units(plans),true)};
  }
  // The advisor mutates only already-filtered candidate IDs between scoring calls.
  // All accepted plans pass through compile() again for full cross-party validation.
  function relativeWeights(c,units){
    // Damp differences in sample length. Stronger kits still retain more party influence.
    const totals=c.score(units,true).results.map(r=>Math.max(1,r.subtotal));
    const avg=totals.reduce((x,y)=>x+y,0)/totals.length;
    return totals.map(x=>clamp(Math.sqrt(avg/x),.5,2));
  }
  function compareEquipment(state,book,units){
    validate(state,book);
    const refs=keyIndex(book);
    const weights=relativeWeights(prepare(state,refs),units);
    const memo=state.team.map(()=>({}));
    return ()=>prepare(state,refs,memo).score(units,false,weights);
  }
  // Distinguish the skill's targeting type from the number of enemies actually hit.
  // Re-score a single change at a time, including party-wide effects, without altering the plan.
  function patternReport(state,book,plans,id){
    const i=state.team.findIndex(b=>b.id===id);
    need(i>=0,"편성에 없는 인형입니다.");
    const c=compile(state,book),units=c.units(plans),original=units[i],g=original.g;
    const run=c.score(units,true),rows=run.results[i].rows;
    let single=0,area=0,pet=0,fixed=0;
    for(const r of rows){
      const a=r.action,extra=r.bonus*a.count;
      fixed+=extra;
      if(a.fixed)fixed+=r.amount;
      else if(a.summon)pet+=r.amount-extra;
      else if(a.aoe)area+=r.amount-extra;
      else single+=r.amount-extra;
    }
    const compare=patch=>{
      units[i]=growthEffects(id,{...g,...patch});
      const delta=c.score(units)-run.total;
      units[i]=original;return delta;
    };
    const singlePct=single+area?Math.round(single*100/(single+area)):0;
    const effects=g.effects.map(e=>({...e,gain:-compare({effects:g.effects.filter(x=>x!==e)})}));
    const level=plans.get(id)?.level??sim.dolls.get(id).remolding_level;
    const gates=sim.cores.get(id).milestones.map((m,k)=>{
      const active=g.active[k],locked=level<m.required_core_level;
      const gap=sim.types.map(t=>Math.max(0,m.required_points[t]-g.points[t]));
      const value=locked?0:(active?-1:1)*compare({active:g.active.map((v,h)=>h===k?!v:v)});
      return {active,locked,gap,value,key:m.battle_skill_id-40000000};
    });
    return {rows,single,area,pet,fixed,singlePct,areaPct:single+area?100-singlePct:0,effects,gates,level};
  }
  function fixedExtras(permanent,units,matches,atk,pct){
    let total=0;const groups=new Map();
    for(const e of permanent)if(e.stat==="bonus"){
      if(e.group)groups.set(e.group,Math.max(groups.get(e.group)||0,e.value));
      else total+=Math.max(0,ceil(atk*e.value/100*Math.max(0,1+pct/100)));
    }
    for(const v of groups.values())total+=ceil(atk*v/100*Math.max(0,1+pct/100));
    return total;
  }
  const empty=id=>({id,level:sim.dolls.get(id).remolding_level,ids:sim.blank(),priority:0});

  // Compare the unrounded objective first. Waste cannot outweigh even a small gain.
  function comparePatterns(a,b){
    return a.v-b.v || (a.stable||0)-(b.stable||0) || b.waste-a.waste;
  }
  // Use the same equipped, empty-core reference for all candidates. No change-cost term.
  function patternJudge(state,c,alternate,other){
    const team=state.team,emptyUnits=c.units(new Map());
    const scenes=[[state,c],[alternate,other]].filter(([,x])=>x).map(([s,engine])=>{
      const results=engine.score(emptyUnits,true).results,weights=relativeWeights(engine,emptyUnits);
      return {s,engine,results,weights,base:Math.max(1,engine.score(emptyUnits,false,weights))};
    });
    const shared=id=>R.gr[id]?.[2]==="party";
    const sharedIds=[...sim.skills.keys()].filter(shared);
    const steady=scenes.find(x=>!x.s.enemy.broken);
    // Probe individual options. A line is useful only for attacks it actually changes.
    const profiles=team.map((b,i)=>{
      const coverage={},peak={},cap={},critUse=vals.get(24011).map(()=>0),gates=sim.cores.get(b.id).milestones;
      const stable=steady?.results[i].rows.filter(r=>!r.action.fixed&&!r.action.summon&&r.action.count>0)||[];
      const crits=stable.reduce((n,r)=>n+(r.action.canCrit?r.cr*r.action.count/100:0),0);
      for(const [id,skill] of sim.skills){
        if(!R.gr[id]&&id!==21011)continue;
        const rows=emptyUnits.slice();
        rows[i]=growthEffects(b.id,{effects:[{id,name:skill.name,effective:skill.maximum_level}],active:[]});
        let share=0;
        const factors=[];
        for(const {engine,results,weights,base:ref}of scenes){
          const changed=engine.score(rows,true).results;
          factors.push(changed.reduce((sum,r,k)=>sum+r.subtotal*weights[k],0)/ref);
          let total=0,live=0;
          const roomByHit=[];
          for(const [j,base]of results.entries()){
            if(i!==j&&!shared(id))continue;
            total+=base.subtotal;
            for(const [n,r]of base.rows.entries()){
              const after=changed[j].rows[n];
              if(after.amount<=r.amount)continue;
              // Attached fixed damage does not inherit crit or ordinary damage boosts.
              const affected=["cd","cr","dmg"].includes(R.gr[id]?.[0])?Math.max(0,r.amount-r.bonus*r.action.count):r.amount;
              live+=affected;
              if(id===24011)roomByHit.push({affected,room:after.cd>r.cd?100:100-r.cr});
            }
            if(changed[j].reflection>base.reflection)live+=Math.max(1,base.reflection);
          }
          const denom=Math.max(total,1)*scenes.length;
          share+=Math.min(1,live/Math.max(total,1))/scenes.length;
          if(id===24011){
            const curve=vals.get(id);
            for(let n=1;n<curve.length;n++)for(const {affected,room}of roomByHit){
              const fraction=clamp((room-curve[n-1])/(curve[n]-curve[n-1]),0,1);
              critUse[n]+=affected*fraction/denom;
            }
          }
        }
        // Reuse the maximum-level test for shortlisting. This does not add a
        // second level-based reward to the two-scenario objective.
        peak[id]=(blend(factors)-1)*1000*team.length;
        coverage[id]=share;
        if(id===24011){
          cap[id]=critUse.reduce((last,v,n)=>v>1e-10?n:last,0);
          for(let n=1;n<critUse.length;n++)critUse[n]+=critUse[n-1];
        }
      }
      return {coverage,peak,cap,critUse,crits,stable:stable.length>0,gates};
    });
    const aggregate=(units,detail=false)=>{
      let main=0,sub=0,duplicate=0,excess=0,stableDamage=0,mainUse=0,subUse=0,offType=0,critWaste=0,untriggered=0;
      const owners=new Map(),details=detail?team.map(b=>({id:b.id,main:0,sub:0,mainUse:0,subUse:0,duplicate:0,excess:0,stableDamage:0,offType:0,critWaste:0,lines:[]})):null;
      function apply(i,e,n){
        const info=profiles[i],exposure=info.coverage[e.id]||0;
        const valid=exposure>0?Math.min(n,info.cap[e.id]??n):0;
        const isMain=e.id<20000;
        if(isMain)main+=valid;else sub+=valid;
        const miss=!exposure&&((e.id>=22001&&e.id<=22006)||(e.id>=24001&&e.id<=24006)||(e.id>=23001&&e.id<=23006))?n:0;
        const crit=e.id===24011?n-valid:0;
        offType+=miss;critWaste+=crit;
        if(!exposure&&[22007,22008,22010,24007,24008,24009,24010,23011].includes(e.id))untriggered+=n;
        const use=e.id===24011?info.critUse[valid]:valid*exposure;
        if(isMain)mainUse+=use;else subUse+=use;
        if(details){
          const d=details[i];d[isMain?"main":"sub"]+=valid;d.offType+=miss;d.critWaste+=crit;
          d[isMain?"mainUse":"subUse"]+=use;
          d.lines.push({id:e.id,name:e.name,level:valid,exposure:valid?use/valid:0,use});
        }
      }
      for(let i=0;i<units.length;i++){
        const g=units[i].g,info=profiles[i];
        let cd=null,dmg=null,stability=0;
        for(const e of g.effects){
          const id=e.id,n=e.effective,over=(e.raw??n)-n;
          excess+=over;if(details)details[i].excess+=over;
          if(shared(id)){
            const last=owners.get(id),loser=last&&last.e.effective>=n;
            if(last){
              const wasted=loser?n:last.e.effective;
              duplicate+=wasted;if(details)details[loser?i:last.i].duplicate+=wasted;
            }
            if(!loser)owners.set(id,{i,e});
            continue;
          }
          if(id===22009&&info.stable)stability+=Number(sim.skills.get(id).levels[n-1].description_plain.match(/\d+/)?.[0]||0);
          if(team[i].id===1074){
            if(id>=22001&&id<=22005){if(!cd||cd.effective<n)cd=e;continue}
            if(id>=24001&&id<=24005){if(!dmg||dmg.effective<n)dmg=e;continue}
          }
          apply(i,e,n);
        }
        if(cd)apply(i,cd,cd.effective);if(dmg)apply(i,dmg,dmg.effective);
        g.active.forEach((on,j)=>{
          if(!on)return;
          const key=info.gates[j].battle_skill_id-40000000;
          if(key===70)stability+=3*Math.min(2,info.crits);
          if(key===160)stability+=6*Math.min(1,info.crits);
        });
        stableDamage+=stability;if(details)details[i].stableDamage=stability;
      }
      // Fixed order makes equivalent arrangements sum identically.
      for(const id of sharedIds){
        const owner=owners.get(id);
        if(owner)apply(owner.i,owner.e,owner.e.effective);
      }
      // Utilization is diagnostic only. Additional stability depletion is
      // compared on equal expected damage, before excess and duplicate levels.
      if(!detail)return {stable:stableDamage,waste:duplicate+excess};
      return {main,sub,mainUse,subUse,duplicate,excess,offType,critWaste,untriggered,stableDamage,details};
    };
    function blend(values){
      return values.length===2?.4*(values[0]+values[1])+.2*Math.min(...values):values[0];
    }
    function score(units){
      const values=scenes.map(x=>x.engine.score(units,false,x.weights,true)/x.base);
      const rank=aggregate(units);
      rank.v=blend(values)*1000*team.length;
      return rank;
    }
    return {score,inspect:units=>({...aggregate(units,true),points:score(units).v}),profiles,shared};
  }
  function patternQuality(state,book,plans,alternate=null){
    const c=compile(state,book),other=alternate&&compile(alternate,book);
    return patternJudge(state,c,alternate,other).inspect(c.units(plans));
  }
  const deepen=typeof improvePatterns==="function"?improvePatterns:require("./molding");
  // Both advisor paths and the detailed view share the same inventory search.
  async function optimize(state,book,plans,target=0,progress=async()=>{},alternate=null,refineOnly=false,options={}){
    const c=compile(state,book),team=state.team,other=alternate&&compile(alternate,book);
    const open=team.map((_,i)=>i).filter(i=>!team[i].locked&&(!target||team[i].id===target));
    need(open.length,"최적화할 인형을 선택하세요. 고정된 배치는 유지합니다.");
    const existing=c.units(plans),before=c.run(plans);
    const teamIds=new Set(team.map(t=>t.id)),reserved=new Set();
    for(const [id,p] of plans)if(!teamIds.has(id))for(const uid of p.ids)if(uid)reserved.add(uid);
    const original=team.map(b=>plans.get(b.id)||empty(b.id));
    for(const p of original)for(const uid of p.ids)need(!uid||!reserved.has(uid),"편성 밖의 성장 데이터와 중복됩니다.");
    await progress({i:open[0],phase:"공격별 옵션 효과 계산",ratio:0,tested:0,bestScore:before.total});
    const judge=other?patternJudge(state,c,alternate,other):null;
    const scoreAll=judge?judge.score:units=>({v:c.score(units,false,null,true),waste:0});
    const result=await deepen({sim,open,reserved,original,c,scoreAll,growthEffects,progress,refineOnly,
      compare:comparePatterns,shared:id=>R.gr[id]?.[2]==="party",vals,profiles:judge?.profiles,wide:!!options.wide});
    const next=new Map(plans);
    for(const i of open)next.set(team[i].id,result.plans[i]);
    const final=c.units(next),stats=result.stats;
    if(judge){
      stats.before=judge.inspect(existing);
      stats.after=judge.inspect(final);
    }
    return {before,after:c.run(next),next,tested:result.tested,search:stats,
      changed:result.plans.map((p,i)=>p.ids.filter(v=>!original[i].ids.includes(v)).length)};
  }
  return {comparePatterns,patternQuality,patternReport,scaledRatio,weaponStat,weaponOptions,imprintCondition,mix,summary,priorities,wornEffects,enabled,seed,initKeys,keyIndex,importKeys,importCommon,commonBook,upgradeParty,rounds,circleLevels,compareEquipment,validate,base,foe,member,action,compile,optimize,hit,labels,scopes,modes,weapons,mods,empty};
}
if(typeof module!=="undefined")module.exports=createBattle;
