"use strict";
const $=id=>document.getElementById(id);
const db=JSON.parse($("db").textContent), inv=db.inventory, sim=createSimulator(db);
const {parts,skills,cores,dolls,types,blank,evaluate,solve}=sim;
const imprints=db.account_keys.imprinted_dolls;
const roles=["",...db.remolding.roles.map(r=>r.name)], weapon=db.weapon_categories;
const tabs=["리몰딩","인형","무기","무기 파츠","성장 데이터","공용키","세팅 추천"];
const lists=[[],inv.dolls,inv.weapons,inv.attachments,inv.growth_data];
const planMap=plans=>new Map(plans.map(p=>[p.id,p]));
let plans=new Map(), current=imprints[0].doll_id, tab=6, timer;
const E=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const option=(v,label,sel)=>`<option value="${E(v)}" ${String(v)===String(sel)?"selected":""}>${E(label)}</option>`;
const btn=(act,label,val="",cls="")=>`<button class="${cls}" data-act="${act}" data-val="${E(val)}">${label}</button>`;
const role=t=>`<span class="badge t${t}">${roles[t]}</span>`;
const mark=t=>`<i class="dot t${t}"></i>`;
const byName=(a,b)=>a.name.localeCompare(b.name,"ko");
const owned=()=>[...plans.values()].filter(p=>p.ids.some(Boolean));
const taken=(except)=>new Map(owned().filter(p=>p.id!==except).flatMap(p=>p.ids.filter(Boolean).map(uid=>[uid,p.id])));
const points=(vals,available)=>`<span class="mini">${types.filter(t=>vals[t]).map(t=>`<span class="t${t} ${available&&available[t]<vals[t]?"missing":""}" title="${roles[t]} ${vals[t]}">◆ ${vals[t]}</span>`).join("")}</span>`;
const growthText=g=>g.options.map(o=>E(o.name)+" "+o.level).join(" · ");
const attachText=g=>g.options.map(o=>E(o.label)+" "+o.value+(o.unit==="%"?"%":"")).join("　");
const isKey=id=>book.records.some(k=>k.doll_id===id&&!k.slot&&k.instances.length>1);
const currentCopies=()=>[...dolls.values()].filter(d=>isKey(d.doll_id)).sort((a,b)=>{
  const order=id=>imprints.findIndex(k=>k.doll_id===id);
  return (order(a.doll_id)<0?99:order(a.doll_id))-(order(b.doll_id)<0?99:order(b.doll_id));
});
const keyCount=id=>book.records.filter(k=>k.slot&&k.unlocked&&(!id||id===k.doll_id)).length;
function notify(msg){
  $("toast").textContent=msg; clearTimeout(timer);
  timer=setTimeout(()=>$("toast").textContent="",3200);
}
function modal(title,body) {
  const el=$("dialog");
  el.innerHTML=`<div class="between modalHead"><h2 id="dialogTitle">${title}</h2>${btn("close","닫기")}</div><div class="content">${body}</div>`;
  if(!el.open)el.showModal();
  el.scrollTop=0;
}
function plan(){
  if(!plans.has(current))plans.set(current,{id:current,level:dolls.get(current).remolding_level,priority:0,ids:blank()});
  return plans.get(current);
}
function drawHub(c,x,p) {
  const lit=x.active;
  const spokes=c.allowed_slot_types.map((t,i)=>{
    const left=i<3,y=[-104,0,104][i%3];
    return `<path class="t${t}" d="M${left?-48:48} ${y*.36} L${left?-77:77} ${y} H${left?-111:111}" stroke="var(--light)" opacity="${p.ids[i] ? .8 : .2}" fill="none" stroke-width="1.5"/>`;
  }).join("");
  const arcs=lit.map((on,i)=>`<circle r="75" fill="none" stroke="${on?"#7be6c4":"#516b81"}" stroke-width="6" stroke-dasharray="71.4 400" transform="rotate(${i*60-87})"/>`).join("");
  return `<div class="hub"><svg viewBox="-110 -160 220 320" aria-hidden="true">${spokes}<circle r="89" fill="#16344c" stroke="#6d8ca2" stroke-dasharray="1 5"/><circle r="66" fill="#102b42" stroke="#436178"/>${arcs}</svg><div class="center"><small>현상 이미지</small><strong>${x.count} / 6</strong><b>Lv.${p.level}</b></div></div>`;
}
function simulator() {
  const d=dolls.get(current), c=cores.get(current), p=plan();
  const x=evaluate(current,p.level,p.ids), cap=c.milestones.filter(m=>m.required_core_level<=p.level).at(-1);
  const slotHtml=[0,3,1,4,2,5].map(i=>{
    const t=c.allowed_slot_types[i], g=parts.get(p.ids[i]);
    return `<button style="grid-row:${i%3+1};grid-column:${i<3?1:3}" class="slot t${t} ${g?"":"empty"}" data-act="slot" data-val="${i}" title="${g?E(g.instance_id):"선택"}">
      <span class="between"><span>0${i+1}　${roles[t]}</span><span>${g?g.point_cost+" pt":"＋"}</span></span>
      <span class="name">${g?E(g.name):"성장 데이터 선택"}</span>
      <span class="opts">${g?growthText(g):"이 슬롯에 배치"}</span></button>`;
  }).join("");
  const steps=c.milestones.map((m,i)=>{
    const met=x.active[i], lock=m.required_core_level>p.level;
    const need=types.filter(t=>m.required_points[t]>x.points[t]).map(t=>roles[t]+" "+(m.required_points[t]-x.points[t]));
    return `<div class="step"><span aria-label="${met?"활성":"비활성"}" class="check ${met?"good":""}">${met?"✓":i+1}</span>
      <div class="info"><div class="between"><div><b>${E(m.name)}</b>　<small class="${lock?"miss":""}">Lv.${m.required_core_level}${lock?" 필요":""}</small></div>${points(m.required_points,x.points)}</div>
      <p>${E(m.description_plain)}</p>${need.length?`<small class="miss">${need.join(" · ")} 부족</small>`:""}</div></div>`;
  }).join("");
  const metrics=types.map(t=>`<div class="metric t${t}"><div class="between"><b>${mark(t)} ${roles[t]}</b><div><strong>${x.points[t]}</strong><small> / ${cap.required_points[t]}</small></div></div>
    <div class="meter"><i style="--fill:${cap.required_points[t]?Math.min(100,x.points[t]/cap.required_points[t]*100):0}%"></i></div></div>`).join("");
  const effects=x.effects.sort((a,b)=>(b.id===p.priority)-(a.id===p.priority)||a.type-b.type||a.id-b.id).map(e=>`<div class="effect">
    <div class="between"><b>${mark(e.type)} ${E(e.name)}${e.id===p.priority?' <small class="focus">우선</small>':""}</b><span>${e.raw>e.max?`<small class="miss">합계 ${e.raw} → </small>`:""}<b class="num">Lv.${e.effective}</b> <small>/ ${e.max}</small></span></div>
    <p>${E(e.description)}</p></div>`).join("");
  const sorted=[...dolls.values()].sort(byName);
  const choices=types.map(t=>`<optgroup label="${roles[t]}">${[...skills.values()].filter(s=>s.point_type===t).sort(byName).map(s=>option(s.skill_group_id,s.name,p.priority)).join("")}</optgroup>`).join("");
  $("main").innerHTML=`
    <div class="between">
    <div class="chips"><span class="focus">고유키 ${keyCount()}/378 해금</span><span class="sep"></span>탁본 ${currentCopies().map(k=>btn("pick",E(k.name),k.doll_id,k.doll_id===current?"on":"")).join("")||"없음"}</div>
    <span class="small">가상 배치 · 실제 장착 상태는 수집되지 않았습니다.</span></div>
    <div class="between toolbar">
     <div class="actions"><label>인형 선택<select id="who">${sorted.map(d=>option(d.doll_id,d.name,current)).join("")}</select></label>
     <label>코어 레벨<input type="number" id="level" min="1" max="60" value="${p.level}"></label>
     ${btn("levelReset","보유 Lv."+d.remolding_level,"","text")}</div>
     <div class="actions"><label>자동 배치 우선 옵션<select id="priority">${option(0,"지정 안 함",p.priority)+choices}</select></label>
     ${btn("solve","자동 배치","","primary")}${btn("clear","비우기")}</div>
    </div>
    <div class="grid">
     <section class="panel lab">
      <div class="title"><div class="left"><h2>${E(d.name)}</h2>${role(c.role)}<small>돌파 ${d.fortification}${isKey(current)?" · 탁본":""}</small></div>
      <small>슬롯을 눌러 파츠 교체</small></div>
      <div class="diagram">${drawHub(c,x,p)}${slotHtml}</div>
      <div class="metrics">${metrics}</div>
      <div class="note">현상 인자 합계 / Lv.${cap.required_core_level} ${cap.name} 요구량　·　${c.match==="catalog_name"?"11월 규칙표에서 이름으로 연결":"11월 장착 기록과 코어 규칙 일치"}</div>
     </section>
     <section class="panel milestones"><div class="title"><h2>현상 이미지 <span class="focus num">${x.count}/6</span></h2><small>단계별 요구 인자</small></div>${steps}</section>
    </div>
    <section class="panel results" id="saved"><div class="pad"><div class="between"><h2>가상 배치 <span class="num">${owned().length}기 · ${taken().size}개 사용</span></h2>
      <div class="row">${btn("example","탁본 3기 예시","","text")}${btn("reset","전체 비우기","","text")}${btn("import","불러오기")}${btn("export","배치 저장")}</div></div>
      <div class="chips">${owned().map(s=>btn("pick",E(dolls.get(s.id).name)+" "+evaluate(s.id,s.level,s.ids).count+"/6",s.id,current===s.id?"on":"")).join("")}</div>
      <p class="small spacing">다른 인형에 배치한 파츠는 중복 사용할 수 없습니다. 배치를 유지하려면 창을 닫기 전에 파일로 저장하세요.</p>
    </div></section>
    <section class="panel results"><div class="title"><h2>적용 옵션 <span class="num">${x.effects.length}</span></h2><small>같은 옵션은 합산 후 상한 적용 · 인자 합계에는 상한 없음</small></div>
    ${effects?`<div class="effects">${effects}</div>`:'<div class="emptymsg">성장 데이터를 배치하면 효과가 표시됩니다.</div>'}</section>
    <input id="file" type="file" accept=".json" hidden>`;
  $("who").onchange=e=>pick(+e.target.value);
  $("level").onchange=e=>{p.level=Math.min(60,Math.max(1,Math.round(+e.target.value||d.remolding_level)));simulator()};
  $("priority").onchange=e=>{p.priority=+e.target.value;notify("자동 배치를 누르면 선택한 옵션을 우선합니다.")};
  $("file").onchange=e=>loadPlans(e.target.files[0]);
}
function slot(i) {
  const p=plan(), t=cores.get(current).allowed_slot_types[i], takenIds=taken(current);
  const old=parts.get(p.ids[i]);
  const rows=[...parts.values()].filter(g=>g.slot_type===t && !takenIds.has(g.instance_id)
    && (!p.ids.includes(g.instance_id)||g.instance_id===p.ids[i])).sort((a,b)=>(b===old)-(a===old)||b.point_cost-a.point_cost);
  modal(`슬롯 0${i+1}　${role(t)}`,`<div class="between">${old?btn("remove","이 슬롯 비우기",i):"<b>파츠 선택</b>"}<small>사용 가능 ${rows.length}개 · 다른 슬롯 사용분 제외</small></div>
    <input type="search" id="partSearch" placeholder="이름, 옵션 또는 ID 검색" aria-label="장착 후보 검색"><div id="candidates"></div>`);
  const update=()=>{
    const q=$("partSearch").value.trim().toLowerCase();
    $("candidates").innerHTML=rows.filter(g=>(g.display_label+" "+g.instance_id).toLowerCase().includes(q)).map(g=>{
      const ids=p.ids.slice();ids[i]=g.instance_id;
      const x=evaluate(current,p.level,ids);
      return btn("place",`<span class="between"><b>${E(g.name)} ${g===old?"· 선택됨":""}</b>${points(g.point_contributions)}</span>
       <p>${growthText(g)}</p><span class="between"><small class="mono">${g.instance_id}</small><small>${g.locked?"잠금 · ":""}배치 시 ${x.count}/6 활성</small></span>`,i+"-"+g.instance_id,"candidate"+(g===old?" selected":""));
    }).join("")||'<p class="emptymsg">선택 가능한 파츠가 없습니다.</p>';
  };
  $("partSearch").oninput=update;update();$("partSearch").focus();
}


function inventory() {
  const isRole=tab===1||tab===4;
  const extra=["","코어 레벨","재련","세트","인자 합계"][tab];
  const detail=[[],[1,20,30,45,60],[1,2,3,4,5,6],["특화 파츠",...inv.attachment_set_definitions.map(s=>s.name)],[3,4,5,6]][tab];
  const kind=isRole?roles.slice(1):Object.values(weapon);
  const info=["",`고유키 ${keyCount()}/378 해금 · 탁본 ${currentCopies().length}기 · 인형을 선택하면 가상 배치로 이동합니다.`,"99종 · 같은 무기도 개체별로 표시합니다.","세트 파츠 298개 · 특화 파츠 87개 · 옵션 1,242개","옵션 558개 · 스킬 60종 · ID는 원본 19자리입니다."][tab];
  const headers=[[],["인형","유형","돌파","코어 Lv.","슬롯 순서","고유키 · 공용키","가상 배치"],
    ["개체 ID","무기","분류","희귀도","레벨","재련","잠금"],
    ["ID","무기 파츠","세트","현재 옵션","잠금"],
    ["성장 데이터","슬롯","인자","보유 옵션","잠금","가상 배치"]][tab];
  $("main").innerHTML=`<div class="between"><h1>${tabs[tab]} <span class="focus" id="count"></span></h1><span class="small">${info}</span></div>
    <div class="filters"><label>검색<input type="search" id="q" placeholder="${["","인형명, ID, 탁본","무기명, ID","파츠명, 부위, 옵션, ID","이름, 옵션, ID"][tab]}"></label>
      <label>${isRole?"코어 유형":"무기 분류"}<select id="kind">${option("","전체")+kind.map(k=>option(k,k)).join("")}</select></label>
      <label>${extra}<select id="extra">${option("","전체")+detail.map(n=>option(n,n)).join("")}</select></label>
      <label>${tab===1?"공용키":"잠금"}<select id="lock">${option("","전체")+(tab===1?option("1","탁본 완료"):option("1","잠금")+option("0","잠금 해제"))}</select></label>
      ${btn("filters","초기화")}</div>
    <div class="panel scroll"><table><thead><tr>${headers.map(s=>"<th>"+s+"</th>").join("")}</tr></thead><tbody id="inventory"></tbody></table></div>
    <p class="small spacing">${["","코어 규칙은 2026년 11월 2일 자료입니다. 일반 레벨은 수집되지 않았습니다.","재련은 게임 표시값을 유지했습니다.","세트 이름을 눌러 3개 장착 효과를 확인할 수 있습니다.","이름을 눌러 효과와 인자를 확인하세요. 잠금 파츠도 가상 배치가 가능합니다."][tab]}</p>`;
  const assigned=taken();
  const render=()=>{
    const q=$("q").value.trim().toLowerCase().split(/\s+/), k=$("kind").value, v=$("extra").value, flag=$("lock").value;
    const rows=lists[tab].filter(g=>{
      const cat=tab===1?roles[cores.get(g.doll_id).role]:tab===4?roles[g.slot_type]:weapon[g.weapon_category_id];
      const e=[null,g.remolding_level,g.rank_display,g.set_effect?.name,g.point_cost][tab];
      const l=tab===1?isKey(g.doll_id):g.locked;
      if(k&&cat!==k||v&&String(e)!==v||flag&&String(+l)!==flag)return false;
      const s=[cat,g.name,g.doll_id,g.instance_id,g.template_id,g.category?.name,g.set_effect?.name,g.display_label,
        tab===1&&l?"탁본":"",tab===3?attachText(g):""].join(" ").toLowerCase();
      return q.every(w=>s.includes(w));
    });
    if(tab===1)rows.sort((a,b)=>b.remolding_level-a.remolding_level||byName(a,b));
    if(tab===2)rows.sort((a,b)=>b.level-a.level||b.rank_display-a.rank_display||byName(a,b));
    if(tab===4)rows.sort((a,b)=>b.point_cost-a.point_cost||a.slot_type-b.slot_type);
    $("count").textContent=rows.length+" / "+lists[tab].length;
    $("inventory").innerHTML=rows.map(g=>{
      const id=g.instance_id,locked=g.locked?"잠금":"해제";
      let cells;
      if(tab===1){
        const did=g.doll_id,c=cores.get(did), pp=plans.get(did);
        cells=[btn("pick",E(g.name),did,"text")+`<small class="mono">#${did}</small>`,role(c.role),g.fortification,g.remolding_level,
          `<span class="nowrap" title="${c.allowed_slot_types.map(t=>roles[t]).join(" · ")}">${c.allowed_slot_types.map(t=>mark(t)).join(" ")}</span>`,
          keyCount(did)+"/6"+(isKey(did)?' <b class="focus">공용키 탁본</b>':""),pp?.ids.some(Boolean)?evaluate(did,pp.level,pp.ids).count+"/6":"—"];
      }else if(tab===2)cells=["#"+id,"<b>"+E(g.name)+"</b>",weapon[g.weapon_category_id],g.rarity_raw,g.level,g.rank_display,locked];
      else if(tab===3)cells=["#"+id,`<b>${E(g.name)}</b><small>${E(g.category.name)}</small>`,
        g.specific_set_effect_id?btn("set",E(g.set_effect.name),g.specific_set_effect_id,"text nowrap"):"특화 파츠",`<span class="tagline">${attachText(g)}</span>`,locked];
      else cells=[btn("growth",E(g.name),id,"text")+`<small class="mono">${id}</small>`,role(g.slot_type),points(g.point_contributions),
        growthText(g),locked,assigned.has(id)?btn("pick",E(dolls.get(assigned.get(id)).name),assigned.get(id),"text"):"—"];
      return "<tr>"+cells.map(v=>"<td>"+v+"</td>").join("")+"</tr>";
    }).join("")||`<tr><td class="emptymsg" colspan="${headers.length}">일치하는 항목이 없습니다. 필터를 초기화해 보세요.</td></tr>`;
  };
  $("q").oninput=render;
  for (const id of ["kind","extra","lock"])$(id).onchange=render;
  render();
}
function render(){
  $("tabs").innerHTML=[6,0,5,1,2,3,4].map(i=>btn("tab",tabs[i]+(i>0&&lists[i]?`<span class="num">${lists[i].length}</span>`:""),i,i===tab?"on":"")).join("");
  if(tab===6)combatPage();else if(tab===5)keyPage();else if(tab===0)simulator();else inventory();
}
function pick(id){
  current=id;tab=0;render();window.scrollTo(0,0);
}
function save(){
  const pack={scope:"hypothetical",inventory_date:inv.captured_at,plans:owned()};
  const url=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="리몰딩_가상배치.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function loadPlans(file){
  if(!file)return;
  try{
    const pack=JSON.parse(await file.text());
    if(pack.scope!=="hypothetical"||pack.inventory_date!==inv.captured_at||!Array.isArray(pack.plans))throw Error();
    const used=new Set(), valid=new Map();
    for(const {id,level,ids,priority} of pack.plans){
      if(valid.has(id)||!dolls.has(id)||!(priority===0||skills.has(priority)))throw Error();
      evaluate(id,level,ids,used);
      ids.filter(Boolean).forEach(k=>used.add(k));
      valid.set(id,{id,level,priority,ids});
    }
    if(confirm("현재 가상 배치를 파일의 "+valid.size+"기 배치로 교체할까요?")){
      plans=valid;pick([...valid.keys()][0]||current);
    }
  } catch {notify("배치 파일의 자료 날짜, 중복 ID, 슬롯 유형을 확인하세요.")}
  $("file").value="";
}
function showSource(){
  modal("자료 기준과 계산 방식",`
    <h3>보유 목록 · 2026년 12월 26일</h3>
    <p>인형 63기, 무기 102개, 무기 파츠 385개, 성장 데이터 232개입니다. 장착 중인 장비도 포함합니다. 일반 레벨과 실제 장착 정보는 수집되지 않았고, 게임 화면 수량과의 대조는 진행하지 않았습니다.</p>
    <h3>코어 규칙 · 2026년 11월 2일</h3>
    <p>산성·흙먼지 계산자료의 규칙표에서 63기의 코어를 연결했습니다. 콜레다, 아스테리아, 네메시스는 이름으로 연결했습니다. 나머지 60기는 11월 당시 장착 기록으로 포인트와 360개 단계 판정을 검증했습니다. 이후 코어 규칙 변경 여부는 확인되지 않았습니다.</p>
    <h3>가상 배치</h3>
    <ul>
      <li>세팅 추천은 빈 편성에서 시작합니다. 리몰딩 탭의 탁본 3기 예시는 각자 탁류 강화, 연소 협동, 물리 강화를 우선합니다.</li>
      <li>자동 배치는 선택한 인형의 6칸을 교체합니다. 활성 단계 수, 우선 옵션의 적용 레벨, 전체 인자 합계 순으로 최대화합니다. 다른 인형이 사용 중인 개체는 제외합니다.</li>
      <li>슬롯 유형과 인자 색상은 별도로 계산합니다. 같은 옵션은 레벨을 더하고 상한을 적용합니다. 각 단계는 코어 레벨과 인자 4종의 요구량을 모두 충족해야 활성화됩니다.</li>
      <li>세팅 추천에서 인형을 모두 고른 뒤 편성 추천을 누르세요. 상세 설정에서는 키와 무기, 파츠, 행동을 지정해 성장 데이터만 비교할 수도 있습니다. 리몰딩 탭의 자동 배치는 단계와 옵션을 우선합니다.</li>
    </ul>
    ${combatSources()}
    <p>모든 계산은 이 파일에서 실행됩니다. 실제 게임이나 드라이브의 원본은 바뀌지 않습니다.</p>
    <p>공개 예제와 개인용 데이터의 편성 파일은 구분해 주세요.</p>`);
}
document.addEventListener("click",event=>{
  const b=event.target.closest("button[data-act]");if(!b)return;
  const v=b.dataset.val, p=plan();
  switch(b.dataset.act){
    case "tab":tab=+v;if(tab===6)advanced=false;render();break;
    case "filters":inventory();break;
    case "pick":pick(+v);break;
    case "slot":slot(+v);break;
    case "remove":p.ids[+v]=null;$("dialog").close();simulator();break;
    case "place":{
      const [idx,uid]=v.split("-");p.ids[+idx]=uid;$("dialog").close();simulator();break;
    }
    case "levelReset":p.level=dolls.get(current).remolding_level;simulator();break;
    case "clear":p.ids=blank();simulator();break;
    case "solve":{
      try{
        p.ids=solve(current,p.level,p.priority,new Set(taken(current).keys()));
        simulator();
        const x=evaluate(current,p.level,p.ids), lv=x.effects.find(e=>e.id===p.priority)?.effective||0;
        notify("현상 이미지 "+x.count+"단계 활성"+(p.priority?" · "+skills.get(p.priority).name+" Lv."+lv:""));
      }catch(err){notify(err.message)}
      break;
    }
    case "example":if(confirm("현재 가상 배치를 탁본 3기 예시로 교체할까요?")){plans=planMap(sim.examples());pick(imprints[0].doll_id)}break;
    case "reset":if(confirm("모든 인형의 가상 배치를 비울까요?")){plans.clear();simulator()}break;
    case "import":$("file").click();break;
    case "export":save();break;
    case "close":$("dialog").close();break;
    case "source":showSource();break;
    case "growth":{
      const g=parts.get(v);
      modal(E(g.name),`<div class="between">${role(g.slot_type)} ${points(g.point_contributions)}<small class="mono">${v}</small></div><p class="small">희귀도 ${g.rarity} · ${g.locked?"잠금":"잠금 해제"} · 현상 인자 ${g.point_cost}개</p>`+
      g.options.map(o=>`<h3>${mark(o.point_type)} ${E(o.name)} <span class="num">Lv.${o.level}/${o.maximum_effective_level}</span></h3><p>${E(skills.get(o.skill_group_id).levels[o.level-1].description_plain)}</p>`).join(""));break;
    }
    case "set":{
      const s=inv.attachment_set_definitions.find(s=>s.id===+v);
      modal(E(s.name),`<h3>${s.required_pieces}개 장착 효과</h3><p>${E(s.description.replace(/<[^>]*>/g,""))}</p>`);break;
    }
  }
});
