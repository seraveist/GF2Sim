"use strict";
function quickPage(){
  const {team,enemy}=state,b=actor(),items=B.keyIndex(book).byItem;
  const copies=items.size-B.commonBook(book).records.filter(k=>k.instances.length).length;
  const cards=Array.from({length:5},(_,i)=>{
    const u=team[i],d=u&&C.data[u.id];
    return btn(u?"member":"addDoll",u?`<span class="mini">0${i+1}　${weapon[d.type]} · ${EN[d.el]}</span><strong>${dn(u.id)}</strong><span>${u.locked?"세팅 고정":u.weapon?E(B.weapons.get(u.weapon).name):"코어 Lv."+(plans.get(u.id)?.level||dolls.get(u.id).remolding_level)}</span>`:
      '<span class="plus">＋</span>인형 추가',i,"unit "+(u?(i===active?"selected":""):"vacant"));
  }).join("");
  const allLocked=team.every(u=>u.locked);
  const hasBuild=b&&(b.weapon||b.common.length||b.fixed.length||plans.get(b.id)?.ids.some(Boolean));
  $("main").innerHTML=`<div class="combat quick">
    <div class="between pagehead"><div><h1>세팅 추천</h1><p class="small">흙먼지 전선 · 단일 보스　/　보유 인형으로 최대 5기까지 편성하세요.</p></div>
      <div class="row">${btn("partyLoad","편성 불러오기")}${btn("partySave","편성 저장")}${b?btn("teamClear","편성 비우기","","text"):""}</div></div>
    <div class="roster">${cards}</div>
    <div class="arena advice"><div class="stack advice-body">
    ${b?`<section class="panel pad"><div class="between"><div class="left"><h2>${dn(b.id)}</h2>${role(cores.get(b.id).role)}<small>돌파 ${dolls.get(b.id).fortification} · 코어 Lv.${plans.get(b.id)?.level||dolls.get(b.id).remolding_level}</small></div>
      <div class="row">${check("p","locked","세팅 고정")}${btn("drop","편성 제외","","text")}</div></div>
      ${hasBuild?setupView(b,state,plans):'<p>편성을 마치고 <b>편성 추천</b>을 누르면 이곳에서 선택한 인형의 세팅을 확인할 수 있습니다.</p>'}
      </section>`:""}
    ${team.length<5?`<section class="panel pad"><div class="between"><h2>${team.length?"파티원 추가":"인형 선택"}</h2><small id="availableN"></small></div>
      <div class="searchrow"><input type="search" id="quickQuery" aria-label="보유 인형 검색" placeholder="인형명 또는 무기 분류 검색">
      <select id="quickElement" aria-label="속성 필터">${option("","전체 속성")+EN.slice(1).map((n,i)=>option(i+1,n)).join("")}</select></div>
      <div id="quickList" class="dollpick"></div></section>`:""}
    </div><div class="stack advice-controls">
      <section class="panel pad"><div class="between"><h2>추천 조건</h2><span class="focus">${team.length} / 5기</span></div>
        <div class="brief"><b>티폰 Lv.60</b><span>대형 보스 1기</span><b>서클</b><span><span class="mobileOnly">서클 </span>${B.circleLevels[enemy.circle]}</span><b>공용키</b><span>최대 진화 · 원본 ${items.size-copies} · 탁본 ${copies}</span></div>
        <button class="primary go" data-act="recommend" ${allLocked?"disabled":""}>편성 추천</button>
        <button class="go" data-act="patternsOnly" ${allLocked?"disabled":""}>리몰딩만 추천</button>
        <p class="small">리몰딩만 추천하면 고유키·공용키, 무기와 무기 파츠는 유지합니다. 자동 공격 표본은 편성에 맞춰 갱신합니다.</p>
        <p class="small">${allLocked&&b?"고정을 해제한 인형만 새로 추천합니다.":"고유키·공용키, 무기와 파츠, 리몰딩 패턴을 함께 추천합니다. 같은 개체는 한 번만 배정합니다."}</p>
        ${b?'<p class="small">고정한 인형의 세팅과 편성 밖의 리몰딩 배치는 유지합니다. 편성이 바뀌면 추천을 다시 실행하세요.</p>':""}
        <div class="between">${btn("tab","공용키 관리",5,"text")}${btn("advanced","상세 설정 →",0,"text")}</div>
      </section>
      <section class="panel pad"><h2>추천 기준</h2><p class="small">보유 돌파와 편성에 따라 주력 공격·지원·반격·소환물의 비중을 정합니다. 흙먼지 단일 보스에서 발동하는 옵션과 파티 협동 효과를 두 조건에서 비교합니다.</p>
        <p class="small">비중은 세팅 비교용 추정치입니다. 회복과 생존은 별도로 확인하세요.</p>
        ${btn("source","계산 가정과 출처","","text")}</section>
    </div></div><input type="file" id="partyFile" accept=".json" hidden></div>`;
  $("partyFile").onchange=()=>importFile($("partyFile").files[0],true);
  if(!$("quickList"))return;
  const list=()=>{
    const q=$("quickQuery").value.toLowerCase().trim(),el=+$("quickElement").value;
    const pool=[...dolls.values()].filter(x=>{
      const d=C.data[x.doll_id];
      return !team.some(u=>u.id===x.doll_id)&&(!el||d.el===el)&&(x.name+weapon[d.type]).toLowerCase().includes(q);
    }).sort(byName);
    $("availableN").textContent=pool.length+"기";
    $("quickList").innerHTML=pool.map(x=>{
      const d=C.data[x.doll_id];
      return btn("join",`<b>${E(x.name)}</b><small>${EN[d.el]} · ${weapon[d.type]}　Lv.${x.remolding_level} 코어</small>`,x.doll_id);
    }).join("")||"<p>검색 결과가 없습니다.</p>";
  };
  $("quickQuery").oninput=list;$("quickElement").onchange=list;list();
}
function setupView(b,s,map,reasons=null,quality=null){
  const refs=B.keyIndex(book),p=map.get(b.id)||B.empty(b.id),g=evaluate(b.id,p.level,p.ids);
  const w=B.weapons.get(b.weapon),r=B.base(b,refs),core=cores.get(b.id);
  const stages=core.milestones.filter((m,i)=>g.active[i]);
  const main=EN[C.data[b.id].el],totalCommon=refs.byItem.size;
  const equipped=s.team.reduce((n,p)=>n+p.common.length,0);
  const {shares,coop}=B.summary(b,s.team,map);
  const report=B.patternReport(s,book,map,b.id);
  const {singlePct,areaPct}=report;
  const eligible=core.milestones.filter(m=>m.required_core_level<=p.level).length;
  const byImpact=report.effects.filter(e=>e.gain>1e-7&&R.gr[e.id]?.[2]!=="party").sort((x,y)=>y.gain-x.gain);
  const gateView=report.gates.map((q,j)=>{
    const m=core.milestones[j];
    const gaps=q.gap.flatMap((x,k)=>x?[roles[k+1]+" "+x+"점"]:[]).join(" · ");
    const why=q.locked?"코어 레벨 미달":q.active?"활성":gaps+" 부족";
    const condition=(q.key===70||q.key===160)?"치명타 시 안정 피해 · 안정 유지 표본에서 평가":q.key===40?"보스 1기라 2기 명중 불가":q.key===20?"범위 공격도 1기 명중으로 판정":
      q.value>1e-7?(q.active?"현재 기여":"활성 시 기여"):"현재 표본의 추가 피해 없음";
    return '<div class="gear"><span><b>Lv.'+m.required_core_level+' '+E(m.name)+'</b><small>'+E(m.description_plain)+'</small></span><span>'+E(why)+(q.locked?"":"<small>"+E(condition)+"</small>")+'</span></div>';
  }).join("");
  const prevIds=plans.get(b.id)?.ids||[];
  const changedSlots=p.ids.flatMap((uid,k)=>uid&&!prevIds.includes(uid)?[k+1]:[]);
  const revisions=reasons&&prevIds.some(Boolean)?'<p class="small"><b>'+(changedSlots.length?"새 파츠　"+changedSlots.join(" · ")+"번 슬롯":"기존 파츠 유지")+'</b></p>':"";
  const typeLine=report.area+report.single?
    '<div class="typehead"><span>본체 단일 <b>'+singlePct+'%</b></span><span>범위 <b>'+areaPct+'%</b></span></div>'+
    '<div class="typebar" aria-hidden="true"><i style="width:'+singlePct+'%"></i></div>':
    '<p class="small">본체에 단일·범위 보너스를 적용할 일반 피해가 없습니다.</p>';
  const utilization=quality?fold("util"+b.id,"주옵션·부옵션 활용도",
    '<p class="small">두 표본에서 각 옵션이 적용되는 피해 비중을 평균한 값입니다. 치명 강화는 상한까지 쓸 수 있는 비율을 반영합니다. 협동은 파티 전체, 개인 옵션은 해당 인형 기준입니다.</p>'+
    quality.lines.filter(l=>l.level).sort((a,b)=>a.id-b.id).map(l=>
      '<div class="gear"><span>'+E(l.name)+' Lv.'+l.level+'<small>'+(l.id<20000?"주옵션":"부옵션")+'</small></span><span>'+(l.exposure*100).toFixed(1)+'%<small>환산 '+l.use.toFixed(2)+'레벨</small></span></div>').join("")+
    '<p class="small">공격에 기여하지 않는 옵션도 단계 조건을 채울 수 있습니다.</p>'):"";
  const gateNotes=fold("gates"+b.id,"코어 단계별 조건과 부족 점수",gateView+
    '<p class="small">현재 설정에서 해당 효과 하나만 켜고 꺼서 파티 기여를 비교합니다. 피해 외 효용과 다른 조건의 가치는 별도입니다.</p>');

  const names=["주력","지원","반격","소환물","요격·기타"];
  const wopt=w&&B.weaponOptions(w,b);
  const harpsy=b.common.map(uid=>refs.byItem.get(uid).k).find(k=>k.doll_id===1049);
  const trace=()=>{
    if(!w&&!harpsy)return "";
    const rows=report.rows;
    const notes=rows.map(row=>{
      const lines=row.lines.filter(l=>!row.action.fixed&&(
        (w&&l.name.includes(w.name))||l.name.includes("전용 각인")||
        l.name.includes("토로로 · 관통Ⅱ")||(harpsy&&l.name.includes(harpsy.name)&&l.stat==="dmg")));
      const stats=lines.map(l=>{
        const name=harpsy&&l.name.includes(harpsy.name)?"하프시":l.name.includes("전용 각인")?"전용 각인":
          l.name.includes("관통Ⅱ")?"자체 관통Ⅱ":l.name.includes("추가 액티브")?"추가 액티브":
          l.name.includes("선행 공격")?"선행 공격":w?.name||"";
        return E(name+" "+R.stats[l.stat]+" +"+num(l.value)+"%");
      });
      return '<div class="gear"><span>'+E(row.name)+'<small>'+((row.action.turn??0)+1)+'턴 표본</small></span><span>'+(stats.join("<br>")||"해당 효과 없음")+'</span></div>';
    }).join("");
    const hint=({10793:"착용자의 일반 공격·액티브 스킬로 2턴간 관통이 유지됩니다. 같은 계열 관통 중 높은 값만 적용하는 가정입니다.",
      10783:"산성 범위 특성은 총 10%입니다. 쫑긋 추격 후 3턴 효과와 같은 턴의 추가 스킬·선행 공격을 각각 계산합니다.",
      11038:"재행동을 마친 뒤부터 재련 6 기준 3중첩씩 적용합니다.",
      11044:"재련 6 기준 버프당 2중첩입니다. 다음 지원 1회에만 적용해 묶음의 평균으로 표시합니다.",
      10743:"약점이 하나 이상 맞으면 방어력 20%를 한 번 무시합니다."})[w?.template_id]||"";
    return fold("proc"+b.id,"공격별 무기 효과"+(harpsy?" · 하프시":""),'<p class="small">현재 표본에서 실제로 더한 조건부 효과와 특성입니다. 무기 기본 수치와 키의 진화 능력치는 제외합니다. '+E(hint)+(harpsy?" 하프시는 착용자가 직접 디버프를 건 뒤 해당 라운드에만 적용합니다.":"")+'</p>'+notes);
  };

  const usage=shares.map((x,i)=>x?names[i]+" "+x+"%":"").filter(Boolean).join(" · ");
  const label=e=>E(e.name)+" "+e.effective;
  const highlight=byImpact.slice(0,4).map(label).join(" · ");
  const actions=b.actions.filter(a=>B.enabled(b,a));
  const source=actions.map(a=>'<div class="gear"><span>'+E(a.name)+'<small>'+(a.summon?"소환물 · ":"")+B.modes[a.mode]+" · "+(a.fixed?"고정":EN[a.el])+(a.aoe?" 범위":" 단일")+'</small></span><span>'+(a.loadAttack?"최대 체력 환산 ":B.labels[a.scale]+" ")+num(B.scaledRatio(b,a,r.initial.atk))+"% × "+a.count+'</span></div>').join("");
  const profile=b.autoBuild?'<p class="small"><b>돌파 '+dolls.get(b.id).fortification+'</b>　'+usage+'</p>'+fold("usage"+b.id,"공격 비중과 적용 계수",source+'<p class="small">안정 붕괴 기준의 비교용 비중입니다. 장비 적용 전 능력치에 배율과 가정 횟수를 곱해 나눴습니다. 소환물의 지원·반격은 소환물로만 표시합니다. 류시의 장전 공격 계수는 장비를 포함한 초기 공격력 보정을 적용해 표시합니다. 안정 유지 조건에서는 일부 추가 행동과 버프를 줄입니다.</p>'):"";
  const molding=`<div class="between"><h3>리몰딩 패턴 · ${main}</h3><b class="focus">Lv.${p.level} · ${g.count}/${eligible}단계 활성</b></div>
    ${typeLine}
    <p class="small">현재 배치의 본체 피해 중 단일·범위 옵션을 받는 비중입니다. 소환물과 고정 피해는 제외합니다. 범위기로 보스 한 기를 맞혀도 범위 피해입니다.</p>
    ${profile}
    ${highlight?'<p><b>'+highlight+'</b></p>':""}
    ${coop.length?'<p class="small">파티 협동 담당　<b>'+coop.map(label).join(" · ")+'</b></p>':""}
    <p class="small">${stages.map(m=>E(m.name)).join(" → ")||"활성 단계 없음"}</p>
    ${quality?'<p class="small">유효 주옵션 '+quality.main+'레벨 · 부옵션 '+quality.sub+'레벨　협동 중복 '+quality.duplicate+' · 상한 초과 '+quality.excess+'</p>':""}
    ${utilization}
    ${gateNotes}
    ${revisions}
    ${partList(b.id,map)}
    ${fold("stageNotes"+b.id,"활성 단계와 전체 옵션",stages.map(m=>'<p class="small"><b>'+E(m.name)+'</b>　'+E(m.description_plain)+'</p>').join("")+report.effects.map(e=>'<p class="small"><b>'+E(e.name)+' Lv.'+e.effective+'</b>'+(e.raw>e.effective?' · 상한 초과 '+(e.raw-e.effective):'')+(e.gain>1e-7?' · 현재 기여':' · 추가 피해 없음')+'　'+E(e.description)+'</p>').join(""))}`;
  return `<div class="setup">
    ${molding}
    <div class="between"><h3>무기 · 무기 파츠</h3><small>${b.attachments.length} / 4</small></div>
    ${w?`<div class="buildtitle"><b>${E(w.name)}　Lv.${w.level} · R${w.rank_display}</b><small>#${w.instance_id} ${C.weps[w.template_id].d===b.id?" · 전용 각인 일치":""}</small></div>
      <p class="small">${C.weps[w.template_id].isHP?"체력":"공격"} ${B.weaponStat(w,b)}${w.level!==60&&w.level!==1&&!b.armBonus?" (추정)":""}${C.weps[w.template_id].sub?" · "+E(({"Attack Boost":"공격 보너스","Crit Rate":"치명률","Crit DMG":"치명피해","Confectance Boost":"지수 증가"})[C.weps[w.template_id].sub]||C.weps[w.template_id].sub)+" "+E(C.weps[w.template_id].pct):""}${B.imprintCondition(w,b)?" · "+E(R.flags[B.imprintCondition(w,b)])+" 대상 각인 +2.5%":""}</p>
      <p class="small">${r.set?`<b>${E(r.set.name)} ${r.set.required_pieces}세트</b>　${E(r.set.description.replace(/<[^>]*>/g,""))}`:"혼합 파츠 · 개별 옵션 반영"}</p>
      ${b.attachments.map(id=>{const a=B.mods.get(id);return `<div class="gear"><span>${E(a.name)} <small>#${id}</small></span><span>${E(a.set_effect?.name||"특화 파츠")}<small>${attachText(a)}</small></span></div>`}).join("")}
      ${fold("weaponNotes"+b.id,"무기 패시브와 발동 조건",(wopt.stacks||wopt.previous?'<p class="small">패시브 '+wopt.stacks+'중첩 · 선행 공격 '+wopt.previous+'회 가정</p>':'')+describe(wopt.effects)+'<p class="small">'+E(C.weps[w.template_id].info||"")+'</p>')}`:"<p>배정된 무기가 없습니다.</p>"}
    <div class="pair">
      <div><h3>고유키　${b.fixed.length}/3</h3>${b.fixed.map(id=>{
        const k=refs.bySkill.get(id);
        return `<div class="kchoice"><b>${keyLabel(k)}　${E(k.name)}</b><small>${E(reasons?.[id]||Advisor.utility(k)[1])}</small></div>`;
      }).join("")||"<p>미장착</p>"}</div>
      <div><h3>공용키　${b.common.length}/3</h3>${b.common.map(uid=>{
        const {k,i}=refs.byItem.get(uid);
        return `<div class="kchoice"><b>${dn(k.doll_id)} · ${i?"탁본 "+i:"원본"}</b><small>${E(k.name)} · 최대 진화</small>
          <small>${B.wornEffects(b,k).map(e=>E(R.stats[e.stat]+" +"+num(e.value)+(e.stat==="weak"?"":"%")+(e.when!=="always"?" (조건부)":""))).join(" · ")||"기본 수치 확인 필요"}</small></div>`;
      }).join("")}${b.common.length<3?`<small>${totalCommon===equipped?"가용 개체가 모두 배정되었습니다.":"추가 이득이 확인된 개체만 추천합니다."}</small>`:""}</div>
    </div>
    ${trace()}
    ${fold("keyNotes"+b.id,"키별 효과 확인",[...b.fixed.map(id=>refs.bySkill.get(id)),...b.common.map(id=>refs.byItem.get(id).k)].map(k=>'<p><b>'+E(k.name)+'</b></p>'+describe(B.wornEffects(b,k))+'<p class="small">'+E(k.description)+'</p>').join(""))}
    ${reasons?"":`<div class="between">${btn("pick","리몰딩 슬롯 편집",b.id,"text")}${btn("advanced","장비·키 편집",2,"text")}</div>`}
  </div>`;
}
function patternComparison(search){
  if(!search?.after)return "";
  const a=search.before,b=search.after;
  const lines=[["main","유효 주옵션"],["sub","유효 부옵션"],["mainUse","활용도 반영 주옵션"],["subUse","활용도 반영 부옵션"],["duplicate","협동 중복"],["excess","레벨 상한 초과"],["offType","미적용 속성"]];
  const display=(q,key)=>key.endsWith("Use")?q[key].toFixed(2):q[key];
  return '<div class="between"><b>리몰딩 옵션</b><small>기존 → 추천 · 합산 레벨</small></div>'+
    lines.map(([key,label])=>'<div class="gear"><span>'+label+'</span><span>'+display(a,key)+' → <b>'+display(b,key)+'</b></span></div>').join("")+
    '<p class="small">환산 레벨은 적용 비중을 보여주는 참고값입니다. 순위는 레벨별 실제 효과를 적용한 두 표본의 기여도로 정합니다. 기여도가 같으면 안정 피해를 비교하고, 여기까지 동점일 때만 협동 중복과 상한 초과를 줄입니다.</p>';
}
// Build a local worker from the same bundled code as the main page. No network
// or persisted worker state is needed for a file:// download.
async function runSearch(task,id,token,show){
  const dialog=$("dialog");
  const check=()=>{if(job!==token||!dialog.open)throw Error("취소")};
  const inline=async()=>{
    let last=-Infinity;
    const step=async x=>{
      check();
      if(performance.now()-last<32)return;
      show(x);last=performance.now();
      await new Promise(done=>setTimeout(done,0));check();
    };
    return task==="detail"?B.optimize(state,book,plans,id,step):Advisor[task](state,book,plans,step);
  };
  if(typeof Worker!=="function")return inline();
  const code=$("searchCode").textContent+ `
    self.onmessage=async ({data})=>{
      try{
        const db=JSON.parse(data.source),sim=createSimulator(db),rules=battleRules();
        const battle=createBattle(db,sim,rules),advisor=createAdvisor(db,sim,battle,rules);
        const {task,id,state,book,plans}=data;
        const step=x=>self.postMessage({step:x});
        const result=task==="detail"?await battle.optimize(state,book,plans,id,step):
          await advisor[task](state,book,plans,step);
        self.postMessage({result});
      }catch(error){self.postMessage({error:error.message})}
    };`;
  let url,worker;
  try{
    url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    worker=new Worker(url);
  }catch{
    if(url)URL.revokeObjectURL(url);
    return inline();
  }
  let cancel;
  try{
    const result=await new Promise((resolve,reject)=>{
      cancel=()=>{if(!dialog.open||token!==job)reject(Error("취소"))};
      dialog.addEventListener("close",cancel);
      worker.onmessage=({data})=>{
        try{
          check();
          if(data.error)reject(Error(data.error));
          else if(data.result)resolve(data.result);
          else show(data.step);
        }catch(e){reject(e)}
      };
      worker.onerror=e=>{e.preventDefault();resolve(null)};
      worker.onmessageerror=()=>reject(Error("추천 결과를 불러오지 못했습니다."));
      worker.postMessage({task,id,state,plans,book,source:$("db").textContent});
    });
    check();
    if(result)return result;
  }finally{
    dialog.removeEventListener("close",cancel);
    worker.terminate();URL.revokeObjectURL(url);
  }
  return inline();
}
async function runAdvice(only=false){
  if(busy)return;
  const token=++job;busy=true;proposal=null;
  modal("편성에 맞는 세팅 추천",'<p id="adviceStep">보유 개체 확인</p><progress id="bar"></progress>');
  try{
    const check=()=>{if(token!==job||!$("dialog").open||!$("adviceStep"))throw Error("취소")};
    const started=performance.now();
    const next=await runSearch(only?"remoldOnly":"suggest",0,token,label=>{
      check();$("adviceStep").textContent=label;
    });
    const elapsed=((performance.now()-started)/1000).toFixed(2);
    check();proposal=next;
    const team=next.state.team;
    const changed=next.checks.every(v=>v.after>=v.before);
    modal(only?"리몰딩 배치 미리보기":"추천 세팅 미리보기",`<div class="combat">
      <div class="between"><b>흙먼지 전선 · ${team.length}기</b>${btn("acceptAdvice","추천 적용","","primary")}</div>
      <p class="small">${changed?"두 전투 표본의 피해 지표가 모두 기존 배치 이상입니다.":"파티원별 기여도와 두 전투 조건을 함께 비교해 일부 표본의 총피해 지표는 낮아졌습니다."} 같은 장비와 키를 기준으로 비교했습니다.</p>
      ${patternComparison(next.search)}
      <p class="small">${only?"장비와 키 고정 · ":""}추천 소요 시간 ${elapsed}초 · 리몰딩 후보 ${num(next.search.screened)}회 선별</p>
      ${team.map((b,i)=>fold("advice"+i,`${dn(b.id)}${b.locked?" · 고정":""}　${E(B.weapons.get(b.weapon)?.name||"무기 없음")} · ${E(B.base(b,B.keyIndex(book)).set?.name||"혼합 파츠")}`,setupView(b,next.state,next.plans,next.reasons||{},next.search?.after.details[i]),i===active)).join("")}
      <p class="small">${only?"장비와 키를 유지하고 리몰딩과 자동 공격 표본을 적용합니다.":"적용하면 고정하지 않은 인형의 가상 장비, 키, 행동과 리몰딩 배치가 바뀝니다."} 상세 설정은 추천의 안정 붕괴 조건으로 맞춥니다. 게임과 드라이브에는 저장되지 않습니다.</p>
      <div class="between">${btn("close","기존 세팅 유지")}${btn("acceptAdvice","추천 적용","","primary")}</div></div>`);
  }catch(e){if(e.message!=="취소")modal("추천 조건 확인",E(e.message))}
  finally{busy=false}
}
