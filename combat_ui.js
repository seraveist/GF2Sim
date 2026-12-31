"use strict";
const R=battleRules(), B=createBattle(db,sim,R), C=db.catalog, Advisor=createAdvisor(db,sim,B,R);
let advanced=false, proposal=null, busy=false;
let state={team:[],enemy:B.foe()}, book=B.initKeys(), active=0, part=0, keyOwner=1079, compare=null, job=0;
const num=x=>x.toLocaleString("ko-KR",{maximumFractionDigits:1});
const dn=id=>E(dolls.get(id).name),actor=()=>state.team[active], EN=R.elements;
const choices=(obj,v)=>Object.entries(obj).map(([k,n])=>option(k,n,v)).join("");
function combatSources(){
  return `<h3>전투 계산 기준</h3>
  <p>고유키 378종 전체 해금, 콜레다·벡터·샤이엔 공용키는 원본과 탁본 각 1개로 시작합니다. 보유 인형의 공용키 63종은 모두 원본을 보유합니다. 동일 인형은 같은 공용키를 중복 장착할 수 없습니다. 원본과 탁본은 모두 최대 진화를 가정합니다. 기본 능력치를 유지하고 서로 다른 3개 항목을 각각 5%로 적용합니다.</p>
  <p>편성 추천은 고정하지 않은 인형의 세팅을 처음부터 비교합니다. 보유 돌파의 공격 계수를 사용합니다. 보유 인형 63기의 개별 공격 구성과 파티원의 단일·범위 공격 기회를 반영합니다. 발동 횟수는 비교용 가정입니다. 사거리는 근접 1칸, RF 7칸, 나머지 4칸으로 가정합니다.</p>
  <p>흙먼지 전선 34기 티폰 1기, 방어 5,000, 연소·탁류와 경량탄·표준탄 약점, 물리·연소 피해와 치명률 +30을 기준으로 합니다. 안정 붕괴 시 위상 피해 +20%, 안정 유지 시 피해 −80%를 증감에 합산합니다. 서클 9-1 이상은 공격·체력·방어 +40%, 단일 또는 범위 피해 +30%, 피해 +40%로 비교합니다.</p>
  <p>리몰딩만 추천하면 입력한 무기·파츠·키는 고정합니다. 단일과 범위는 스킬별로 판정하며 보스 한 기 명중과 구분합니다. 실제 코어 레벨과 보유 파츠의 점수로 단계 조건을 계산하고, 두 슬롯 동시 교체와 파티원 재배분을 검토합니다. 주옵션과 부옵션은 단계별 증가량을 각 공격에 적용합니다. 유효 레벨을 별도 점수로 더하지 않습니다. 두 표본의 상대 기여도가 같으면 안정 피해를 비교하고, 여기까지 같으면 협동 중복과 상한 초과의 합이 적은 배치를 고릅니다. 기존 파츠의 교체 수는 점수에 영향을 주지 않습니다. 공개 <a href="https://github.com/gfl2-remold/planner" target="_blank" rel="noopener noreferrer">리몰딩 플래너</a>와 <a href="https://github.com/Kesunorin/GF2-Remolding-Core-Calculator" target="_blank" rel="noopener noreferrer">코어 계산기</a>의 탐색 방식을 참고했습니다.</p>
  <p>추천은 안정 붕괴와 안정 유지 두 조건을 함께 평가합니다. 리몰딩은 두 조건 중 낮은 쪽에도 가중치를 둡니다. 전자는 기본 방어 감소 0%, 이동력 우위·콜레다 신조·샤이엔 불스아이와 벡터 편성 시 연소를 가정합니다. 후자는 방어 감소 30%를 가정하고 이 선택 조건을 뺍니다. 장비와 키도 조건별로 추가 적용합니다. 일일 지원과 보스 행동 순서는 제외합니다.</p>
  <p><a href="https://wiki.gfl.tsuncloud.com/gunsmoke" target="_blank" rel="noopener">흙먼지 전선 시즌 수치</a> · <a href="https://namu.moe/w/소녀전선2:%20망명/서클" target="_blank" rel="noopener">서클 보너스</a></p>
  <p>한 행동의 일반 피해는 기준 능력치 × 스킬 배율 × 공격력 ÷ (공격력 + 유효 방어) × 피해 보정 × (1 + 약점 수 × 0.1) × 엄폐·안정 배율입니다. 방어 감소와 무시는 합산하며 같은 방어 감소는 큰 쪽만 사용합니다. 치명·비치명을 별도로 올림한 뒤 치명률로 가중합니다. 고정 피해는 방어·약점·일반 피해 증가·치명을 적용하지 않습니다.</p>
  <p>범위 공격도 한 대상에 대한 행동별 피해 × 횟수로 합산합니다. 같은 협동 옵션은 최고 레벨만 채택합니다. 서포트 꽃봉오리의 중첩 계수, 소환물 계승, 버프 시점은 가정에 따라 달라집니다. 다른 행동이 발생하면 항목을 추가하세요. 지원과 소환물의 빈도는 추정합니다. 도약키, 전체 행동 순서, 보스의 행동은 자동 재생하지 않습니다. 공용키는 고유 능력치를 유지하며 체력·방어력 계수에 맞춰 추가 능력치를 적용합니다.</p>
  <p>효과가 큰 조합과 코어 단계 요구치가 다른 조합을 추려 한두 슬롯 교체와 파티원 간 교환을 검토합니다. 전체 조합의 최댓값은 보장하지 않습니다. 편성 외 인형의 가상 배치도 사용 중인 개체로 처리합니다.</p>
  <p>공개 참조 자료　<a href="https://github.com/Infernal-Crack-LED/gfl2-team-builder/tree/main/data" target="_blank" rel="noopener">Refitting Room 효과표</a> · <a href="https://wiki.gfl.tsuncloud.com/weapons" target="_blank" rel="noopener">무기 레벨과 재련</a> · <a href="https://wiki.gfl.tsuncloud.com/dolls" target="_blank" rel="noopener">인형 Lv.60 스탯</a> · <a href="https://steamcommunity.com/app/3347400/allnews/" target="_blank" rel="noopener">공용키 탁본 안내</a> · <a href="https://namu.moe/w/소녀전선2:%20망명/파생키" target="_blank" rel="noopener">정향 진화 규칙</a></p>`;
}
function src(path){
  const [type,idx]=path.split(".");
  return type==="e"?state.enemy:type==="p"?actor():actor().actions[+idx];
}
function field(path,k,name,max=100000,min=0,step=1){
  return `<label>${E(name)}<input type="number" data-field="${path}" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${src(path)[k]}"></label>`;
}
function selectF(path,k,name,values,numeric=false){
  return `<label>${name}<select data-field="${path}" data-key="${k}" ${numeric?"data-num":""}>${choices(values,src(path)[k])}</select></label>`;
}
const check=(path,k,name)=>`<label class="tick"><input type="checkbox" data-field="${path}" data-key="${k}" ${src(path)[k]?"checked":""}>${name}</label>`;
const checked=(path,arr)=>`<div class="ticks">${arr.map(k=>`<label class="tick"><input type="checkbox" data-field="${path}" data-flag="${k}" ${src(path).flags.includes(k)?"checked":""}>${R.flags[k]}</label>`).join("")}</div>`;
const fold=(id,title,body,open=false)=>`<details id="${id}" ${open?"open":""}><summary>${title}</summary><div class="fold">${body}</div></details>`;
const edFlags="burnStart burn heat over hydro freeze acid volt armor slow otherDebuff low hurt fresh exposed enemyShield frigid ice stun enemyTile acidTile burnTile voltTile iceTile stationary negative defZero".split(" ");
const myFlags="fast higher mark creed gear pierce summoned positive shield healthy half steady buffs burnUp waterUp insight charge clean full notFull empty applied touched priorBasic noHit allySkill first rapid third wet hasSpace priorShield guarded lessHP lowerStability strongDef brand trigger echo".split(" ");
const ruleText=e=>E(({"party":"파티 ","others":"타 아군 ","summon":"소환물 ","both":"본체·소환물 "}[e.scope]||"")+R.stats[e.stat]+(e.value>=0?" +":"")+num(e.value)+(e.stat==="weak"?"":"%")+(e.when!=="always"?" · "+e.when.split("|").map(s=>s.split("+").map(t=>R.flags[t]).join(" & ")).join(" 또는 "):""));
const describe=rules=>rules.filter(e=>e.value).map(e=>`<span class="rule">${ruleText(e)}</span>`).join("")||'<small>현재 직접 피해 보정 없음</small>';
function repaint(){
  const opened=new Map([...document.querySelectorAll("#main details")].map(t=>[t.id,t.open]));
  const y=scrollY;render();
  for(const [id,on] of opened)if($(id))$(id).open=on;
  window.scrollTo(0,y);
}
function combatPage(partial=false){
  if(!advanced)return quickPage();
  const {team,enemy}=state;
  const b=actor(),refs=B.keyIndex(book);
  const result=B.compile(state,book).run(plans);
  const line=Array.from({length:5},(_,i)=>{
    const u=team[i],d=u&&C.data[u.id],g=result.results[i];
    return btn(u?"member":"addDoll",u?`<span class="mini">0${i+1}　${weapon[d.type]} · ${EN[d.el]}</span><strong>${dn(u.id)}</strong><span>${num(g.subtotal)}　·　${g.g.count}/6 ${u.locked?"고정":""}</span>`:
      `<span class="plus">＋</span>인형 추가`,i,"unit "+(u?(i===active?"selected":""):"vacant"));
  }).join("");
  const condition=`<p class="small">34기 티폰 Lv.60 · 대형 보스 1기 · 연소, 탁류, 경량탄, 표준탄 약점</p><div class="fields">
    ${field("e","def","방어력",1000000)}${field("e","down","방어 감소 %",100,0,.1)}
    ${selectF("e","circle","서클 레벨",B.circleLevels,true)}
    ${selectF("e","flower","꽃봉오리 1~3중첩 %",["4 / 7 / 9","4 / 6 / 6","4 / 4 / 4"],true)}
    </div><div class="ticks">${check("e","broken","안정 붕괴")}${check("e","aid","물리·연소 전선 지원")}${check("e","cover","근처 엄폐")}</div>
    <p class="small">키와 무기의 방어 감소·무시는 자동으로 합산합니다. 동일 방어 감소는 큰 값만 적용합니다. 결과는 피해 계산 내역에서 확인하세요.</p>
    ${fold("keyCompare","탁본 조건 자동 판정",`<p class="small">수치 판정을 켜면 해당 수동 체크보다 우선합니다. 샤이엔 키는 현재 체력의 절댓값을 비교합니다. 벡터 키는 턴 시작 시점의 연소 상태만 확인합니다.</p>
    <div class="ticks">${check("e","compareMove","킬링 비전 · 이동력 비교")}${check("e","compareHP","사랑은 그리운 재회 · 체력 비교")}</div>
    <div class="fields">${field("e","mobility","대상 이동력",200)}${field("e","currentHP","대상 현재 체력",33105606)}</div>${checked("e",["burnStart"])}`)}
    ${fold("foe","대상 상태와 디버프",checked("e",edFlags.filter(k=>k!=="burnStart")))}
    ${fold("ally","파티 추가 버프",`<p class="small">자동 반영되지 않은 버프만 입력하세요.</p><div class="fields">${["atk","dmg","cr","cd","ignore"].map(s=>field("e",s,R.stats[s]+" %",2000,s==="ignore"?0:-100,.1)).join("")}</div>`)}`;
  const summary=`<div class="scorebox"><div class="between"><b>파티 기대 피해</b>${btn("source","계산 기준","","text")}</div>
    <strong>${team.length?num(result.total):"—"}</strong>
    ${team.map((u,i)=>`<div class="share"><b>${dn(u.id)}</b><i><em style="width:${result.total?result.results[i].subtotal/result.total*100:0}%"></em></i><span>${num(result.results[i].subtotal)}</span></div>`).join("")}
    <p class="small">${team.length?"입력한 행동의 합계 · 전투 조건에 따른 추정치":"인형을 추가하면 행동별 피해를 합산합니다."}</p>
    <div class="run">${team.length?btn("opt","파티 전체 최적화",0,"primary"):'<button disabled>파티 전체 최적화</button>'}${b?btn("opt","선택 인형만",b.id):""}</div>
    ${b?btn("breakdown","피해 계산 내역 보기","","text"):""}</div>`;
  const settings=`<section class="panel pad combat"><div class="between"><h2>전투 조건</h2>${btn("resetEnemy","초기화","","text")}</div>${condition}</section>`;
  const markup=`<div class="combat">
    <div class="between pagehead"><div><h1>상세 설정</h1>${btn("quick","← 세팅 추천으로","","text")}<p class="small">파티의 예상 총피해를 기준으로 성장 데이터를 배치합니다.</p></div>
     <div class="row">${btn("partyLoad","편성 불러오기")}${btn("partySave","편성 저장")}${team.length?btn("teamClear","편성 비우기","","text"):""}</div></div>
    <div class="roster">${line}</div>
    <div class="arena"><div class="stack">
      ${b?memberEditor(b,result.results[active],refs):settings}
      ${b?`<section class="panel pad"><div class="between"><h2>성장 데이터 · ${result.results[active].g.count}/6 활성</h2>${btn("pick","슬롯 직접 편집",b.id,"text")}</div>
      ${partList(b.id,plans)}<p class="small">다른 인형에 배치된 개체는 제외합니다. 현재 편성 밖의 배치도 리몰딩 탭에서 확인할 수 있습니다.</p></section>`:""}
    </div><div class="stack"><section class="panel">${summary}</section>
      ${b?settings:`<div class="panel pad"><h2>계산 전 확인</h2><p>인형을 추가하고 능력치, 무기, 키와 행동을 설정하세요. 공개 Lv.60 기본값은 실제 보유 패널과 다를 수 있습니다.</p>
        <p>활성화할 조건과 공격 횟수를 지정한 뒤 최적화 결과를 비교하세요. 창을 닫기 전에 편성을 저장하면 모든 입력을 복원할 수 있습니다.</p>
        ${btn("tab","공용키와 탁본 확인",5,"text")}</div>`}
    </div></div><input type="file" id="partyFile" accept=".json" hidden></div>`;
  if(partial){
    const box=document.createElement("div");box.innerHTML=markup;
    for(const css of [".roster",".panelstat",".scorebox",".passive"]){
      const a=document.querySelector("#main "+css),n=box.querySelector(css);
      if(a&&n)a.replaceWith(n);
    }
    for(const h of box.querySelectorAll("details[id] > summary")){
      const v=$(h.parentElement.id);if(v)v.firstElementChild.textContent=h.textContent;
    }
    return;
  }
  $("main").innerHTML=markup;
  $("partyFile").onchange=()=>importFile($("partyFile").files[0],true);
}
function partList(id,map){
  const p=map.get(id)||B.empty(id);
  return `<div class="loadout">${p.ids.map((uid,i)=>{const g=parts.get(uid);
    return `<div>${mark(cores.get(id).allowed_slot_types[i])} <b>${i+1}. ${g?E(g.name):"빈 슬롯"}</b>${g?`<small>${growthText(g)}</small><small class="mono">${uid}</small>`:""}</div>`
  }).join("")}</div>`;
}
function memberEditor(b,r,refs){
  const d=C.data[b.id],p=plans.get(b.id)||B.empty(b.id);
  const panel=r.initial;
  const tabs=["능력치","무기·파츠","키 장착","행동 설정"];
  return `<section class="panel pad"><div class="between"><div class="left"><h2>${dn(b.id)}</h2>${role(cores.get(b.id).role)}<small>돌파 ${dolls.get(b.id).fortification} · 코어 Lv.${p.level}</small></div>
   <div class="row">${check("p","locked","배치 고정")}${btn("drop","편성 제외","","text")}</div></div>
   <div class="panelstat">${[["공격",panel.atk],["체력",panel.hp],["방어",panel.def],["치명률",num(panel.cr)+"%"],["치명피해",num(panel.cd)+"%"]].map(([s,v])=>`<div><small>${s}</small><b>${v}</b></div>`).join("")}</div>
   <div class="mininav">${tabs.map((v,i)=>btn("section",v,i,i===part?"on":"")).join("")}</div>
   ${[baseEditor,weaponEditor,keysEditor,actionEditor][part](b,d,r,refs)}
   ${r.remarks.map(t=>`<p class="warn">${E(t)}</p>`).join("")}
  </section>`;
}
function baseEditor(b,d){
  return `<div class="between"><h3>기초 수치</h3>${btn("restoreBase","공개 Lv.60 기본값","","text")}</div>
  ${check("p","panel","장비·키 포함 최종 패널을 직접 입력")}
  <p class="small">${b.panel?"무기·파츠·키의 패널 수치를 다시 더하지 않습니다. 조건부 패시브와 세트 효과는 적용합니다.":"무기·파츠·공용키를 빼고 입력합니다. 초기값은 공개 Lv.60 기본 스탯과 치명률 20%, 치명피해 120% 가정입니다. 호감도·뉴럴·코어 보너스는 직접 보정하세요."}</p>
  <div class="fields">${field("p","pow","공격력",1000000,1)}${field("p","hp","최대 체력",1e7,1)}${field("p","def","방어력")}
  ${field("p","crit","치명률 %",500,0,.1)}${field("p","cd","치명피해 %",2000,100,.1)}
  ${b.panel?"":field("p","pct","공격 보너스 %",500,0,.1)+field("p","hpp","체력 보너스 %",500,0,.1)+field("p","defp","방어 보너스 %",500,0,.1)}</div>
  ${fold("extraStats","인형별 전투 버프와 소환물",`<div class="fields">${["buffAtk","buffDmg","buffCr","buffCd","buffPen","summonRate","summonPow","summonCd"].map((k,i)=>field("p",k,["공격 %","피해 %","치명률 %","치명피해 %","방어 무시 %","소환물 계승 %","소환물 추가 공격","소환물 추가 치피 %"][i],1e5,i<4?-100:0,.1)).join("")}</div>
    <p class="small">소환물은 지정한 비율로 초기 공격·체력·방어를 계승합니다. 본체의 리몰딩 효과는 소환물 대상 효과와 아군 효과만 전달합니다.</p>`)}
  ${fold("frames","인형 상태와 발동 조건",`<div class="fields">${field("p","mobility","본체 이동력",200)}${field("p","petMobility","소환물 이동력",200)}${field("p","currentHP","현재 체력 (0은 초기 체력)",1e7)}</div>${checked("p",myFlags)}`)}
  ${fold("skillRef","보유 돌파별 적용 배율과 원본 설명",d.actions.map(s=>`<h3>${E(s.n)} · Lv.${s.skillLevel}${s.ratio?" · "+s.ratio+"%":""}</h3><p class="small">아래 원문은 기본 레벨입니다. 패시브·추가타는 행동 설정에서 확인하세요.</p><p>${E(s.info)}</p>`).join(""))}
  <a class="small" target="_blank" rel="noopener" href="${E(d.stats_url)}">기본 능력치 출처 ↗</a>`;
}
function weaponEditor(b,d,r){
  const usedW=new Set(state.team.filter(t=>t!==b).map(u=>u.weapon));
  const usedA=new Set(state.team.filter(t=>t!==b).flatMap(u=>u.attachments));
  const ws=inv.weapons.filter(w=>w.weapon_category_id===d.type&&!usedW.has(w.instance_id)).sort((a,b)=>b.level-a.level||b.rank_display-a.rank_display);
  let html=`<label class="wide">${weapon[d.type]} 무기 선택<select id="arm">${option(0,"장착 안 함")+ws.map(w=>option(w.instance_id,w.name+" · Lv."+w.level+" · 재련 "+w.rank_display+" · #"+w.instance_id,b.weapon)).join("")}</select></label>`;
  if(!b.weapon)return html+'<p class="small">선택한 인형에 맞는 보유 무기만 표시됩니다.</p>';
  const w=B.weapons.get(b.weapon),info=C.weps[w.template_id];
  const mounts=new Map(inv.attachments.filter(g=>g.weapon_category_id===d.type).map(g=>[g.mount_type_id,g.category.name]));
  html+=`<p><b>${E(w.name)}</b>　${info.isHP?"체력":"공격"} ${B.weaponStat(w,b)}　${E(info.sub||"")} ${E(info.pct||"")}</p><div class="passive">${describe(B.weaponOptions(w,b).effects)}</div>
    ${fold("weaponInfo","패시브 원문 · 재련 1 기준",`<p>${E(info.info)}</p><small>${E(info.mark)}</small><p class="small">위 자동 계산 수치는 보유 재련 단계 기준입니다. 체르노보그의 치명피해, 발트베스티에의 범위 피해, 카피톨린의 약점 관통도 적용합니다. 누락된 특성은 인형별 보정에 입력하세요.</p>`)}
    <div class="fields">${w.level!==1&&w.level!==60?field("p","armBonus","무기 공격력 (0이면 추정)"):""}
    ${field("p","stacks",b.autoBuild?"패시브 중첩 (0 자동)":"패시브 중첩",20)}${field("p","previous",b.autoBuild?"선행 공격 (0 자동)":"이번 턴 선행 공격",99)}${field("p","nearby","근처 아군 수",20)}
    ${info.d===b.id?field("p","imprint",b.autoBuild?"각인 수 (0 자동)":"각인 충족 수 (각 2.5%)",2):""}</div>
    ${checked("p",["trigger","pierce","brand"])}<p class="small">원문에 나온 조건을 만족한 경우에만 체크하세요. 관통 유지는 체르노보그의 본체 공격 이후 소환물에도 적용됩니다.</p>
    <div class="between"><h3>무기 파츠</h3>${btn("unmod","파츠 해제","","text")}</div>`;
  for(const [mount,name] of mounts){
    const opts=inv.attachments.filter(g=>g.weapon_category_id===d.type&&g.mount_type_id===mount&&!usedA.has(g.instance_id)).sort((a,b)=>a.set_effect.name.localeCompare(b.set_effect.name,"ko"));
    const g=opts.find(o=>b.attachments.includes(o.instance_id));
    html+=`<label class="wide">${E(name)}<select data-mount="${mount}">${option(0,"장착 안 함")+opts.map(a=>option(a.instance_id,"#"+a.instance_id+" "+a.set_effect.name+" · "+a.name+" · "+attachText(a),g?.instance_id)).join("")}</select></label>
      ${g?`<small>${attachText(g)}</small>`:""}`;
  }
  return html+`<p>${r.set?`<b class="focus">${E(r.set.name)} 발동</b> · ${E(r.set.description.replace(/<[^>]*>/g,""))}`:"같은 세트 파츠 3개를 장착하면 효과가 활성화됩니다."}</p>${r.set?.id===1?field("p","ultStacks","결전 추진 추가 중첩",4):""}`;
}


function keysEditor(b,d,r,refs){
  const ownedElse=new Set(state.team.filter(x=>x!==b).flatMap(x=>x.common));
  const used=new Set(b.common.map(k=>refs.byItem.get(k).k.skill_id));
  const list=book.records.filter(k=>k.doll_id===b.id&&k.slot);
  return `<div class="between"><h3>고유키 · ${b.fixed.length}/3</h3><small>보유 인형 · 6종 모두 해금</small></div>
    ${list.map(k=>`<div class="keyline"><label class="tick"><input type="checkbox" data-fixed="${k.skill_id}" ${b.fixed.includes(k.skill_id)?"checked":!k.unlocked||b.fixed.length>=3?"disabled":""}>${keyLabel(k)} · ${E(k.name)}</label>
        ${btn("keyDetail","상세",k.skill_id,"text")}</div>${b.fixed.includes(k.skill_id)?describe(k.effects):""}`).join("")}
    <div class="between spacing"><h3>공용키 · ${b.common.length}/3</h3>${btn("toKeys","공용키 관리",b.id,"text")}</div>
    ${b.common.map((id,i)=>{const {k,i:n}=refs.byItem.get(id);
      return `<div class="keyline"><b>${dn(k.doll_id)} · ${E(k.name)} · ${n?"탁본 "+n:"원본"}</b>${btn("removeKey","해제",i,"text")}</div>${describe(B.wornEffects(b,k))}`}).join("")}
    ${b.common.length<3?`<label class="wide">장착 가능한 공용키<select id="commonKey">${option("","공용키 추가")+[...refs.byItem].filter(([uid,q])=>!ownedElse.has(uid)&&!used.has(q.k.skill_id)).map(([uid,q])=>option(uid,dolls.get(q.k.doll_id).name+" · "+q.k.name+" · "+(q.i?"탁본 "+q.i:"원본"))).join("")}</select></label>`:""}
    <p class="small">같은 공용키는 인형마다 한 개만 장착할 수 있습니다. 다른 인형이 쓰는 개체는 후보에서 빠집니다.</p>
    <div class="fields">${field("p","keyStacks","고유키 중첩 수",20)}</div>
    ${checked("p",["creed","gear","mark","fast","higher","echo"])}<p class="small">특수 조건은 키 설명과 일치하는 행동에만 켜세요. 벡터의 자동 긴급 지원은 해당 고유키 장착 시에만 적용됩니다. 다른 추가 행동은 행동 설정에서 조정하세요.</p>`;
}
function actionEditor(b,d){
  return `<div class="fields">${field("p","move","이동한 칸",100)}${field("p","phaseHits","협동용 선행 속성 타격 수",3)}${field("p","received","피격 횟수 · 눈에는 눈",999)}</div>
    <p class="small">한 행은 조건이 같은 공격입니다. 피해 계수가 다르면 행을 나누세요. 스킬 목록은 보유 돌파의 첫 공격을 불러옵니다. 편성 추천에서 적용한 추가타·지원·소환물의 가정 횟수를 여기서 조정할 수 있습니다.</p>
    ${b.actions.map((a,i)=>{
      const p="a."+i;
      return fold("act"+i,`${i+1}. ${E(a.name)}${B.enabled(b,a)?'':a.count?' (고유키 미장착)':' (0회 제외)'} · ${a.ratio}% × ${a.count}회 × ${a.targets}기`,`<div class="between">
      <select data-preset="${i}" aria-label="기본 스킬에서 불러오기">${option("","기본 스킬 불러오기")+d.actions.map((s,j)=>s.ratio?option(j,s.n+" · "+s.ratio+"%"):"").join("")}</select>
      <div>${btn("cloneAction","복제",i,"text")}${b.actions.length>1?btn("removeAction","삭제",i,"text"):""}</div></div>
      <label class="wide">행동 이름<input data-field="${p}" data-key="name" maxlength="100" value="${E(a.name)}"></label>
      <div class="fields">${selectF(p,"mode","공격 방식",B.modes)}${selectF(p,"el","피해 속성",Object.fromEntries(EN.slice(1).map((n,i)=>[i+1,n])),true)}
      ${selectF(p,"scale","계수 기준",B.labels)}${field(p,"ratio","배율 %",10000,0,.1)}${field(p,"count","횟수",999)}${selectF(p,"rounds","탄종",B.rounds)}
      ${field(p,"distance","거리 (칸)",200)}${field(p,"cover","추가 엄폐 적용 후 %",100,0,.1)}</div>
      <div class="ticks">${[["aoe","범위 피해"],["fixed","고정 피해"],["canCrit","치명 가능"],["summon","실체 소환물"],["melee","근접"]].map(([k,n])=>check(p,k,n)).join("")}</div>
      ${fold("flags"+i,"이 행동의 추가 조건",checked(p,["repeat",...myFlags,...edFlags]))}
      ${fold("more"+i,"추가 피해와 행동별 보정",`<div class="fields">${["atk","dmg","cd","cr","ignore","down","extra"].map((s,j)=>field(p,s,["공격력 %","피해 %","치명피해 %","치명률 %","방어 무시 %","방어 감소 %","공격력 비례 고정 추가 %"][j],5000,j<4?-100:0,.1)).join("")}</div>`)}
      `,i===0);
    }).join("")}
    <div class="row spacing">${btn("addAction","＋ 공격 추가")}${b.fixed.includes(10440906)&&!b.actions.some(a=>a.requiresKey===10440906)?btn("supportAction","벡터 긴급 지원 추가"):""}</div>`;
}
const keyLabel=k=>k.slot?["","2-01","2-03","4-01","4-03","6-01","6-03"][k.slot]:"공용키";
function keyPage(){
  const common=B.commonBook(book).records;
  const known=common.filter(k=>k.instances.length), extra=known.reduce((s,k)=>s+k.instances.length-1,0);
  const order=[...dolls.values()].sort((a,b)=>isKey(b.doll_id)-isKey(a.doll_id)||byName(a,b));
  $("main").innerHTML=`<div class="combat"><div class="between pagehead"><div><h1>공용키 보유 현황</h1>
    <p class="small">등록 ${known.length} / ${common.length}종　·　원본 ${known.length}개　·　탁본 ${extra}개　·　장착 ${state.team.flatMap(b=>b.common).length}개</p></div>
    <div class="row">${btn("keySave","공용키 JSON 저장")}${btn("keyLoad","공용키 JSON 불러오기","","primary")}</div></div>
    <p class="small">공용키 원본과 탁본 모두 최대 진화입니다. 고유키는 보유 인형마다 6종 모두 해금됩니다.</p>
    <div class="keygrid"><section class="panel pad">
    <input type="search" id="keyQuery" placeholder="인형명, 키 이름, 스킬 ID" aria-label="키 검색">
    <select id="keyFilter" aria-label="키 보유 필터">${choices({all:"전체 인형",copy:"탁본 보유",have:"공용키 등록",miss:"공용키 수량 미확인"},"all")}</select>
    <div id="keyRoster"></div></section><section id="keyContent" class="panel pad"></section></div>
    <input id="keyFile" type="file" accept=".json" hidden></div>`;
  const list=()=>{
    const q=$("keyQuery").value.toLowerCase().trim(),f=$("keyFilter").value;
    const rows=order.filter(d=>{
      const id=d.doll_id,ks=common.filter(k=>k.doll_id===id),n=ks[0].instances.length;
      return [d.name,id,...ks.flatMap(k=>[k.name,k.skill_id])].join(" ").toLowerCase().includes(q)&&
        (f==="all"||f==="copy"&&n>1||f==="have"&&n||f==="miss"&&!n);
    });
    if(rows.length&&!rows.some(d=>d.doll_id===keyOwner))keyOwner=rows[0].doll_id;
    $("keyRoster").innerHTML=rows.map(d=>{
      const n=common.find(k=>k.doll_id===d.doll_id).instances.length;
      return btn("keyOwner",`<b>${E(d.name)}</b><span>${n>1?'<span class="focus">원본 + 탁본 '+(n-1)+'</span>':n?"원본 1":"미등록"}</span>`,d.doll_id,d.doll_id===keyOwner?"on":"");
    }).join("")||"<p>검색 결과가 없습니다.</p>";
    if(rows.length)keyContent();else $("keyContent").innerHTML="";
  };
  $("keyQuery").oninput=list;$("keyFilter").onchange=list;
  $("keyRoster").onclick=e=>{const t=e.target.closest("button");if(t){keyOwner=+t.dataset.val;list()}};
  $("keyFile").onchange=()=>importFile($("keyFile").files[0],false);list();
}
function keyContent(){
  const c=book.records.find(k=>!k.slot&&k.doll_id===keyOwner);
  $("keyContent").innerHTML=`<div class="between"><h2>${dn(keyOwner)} · ${E(c.name)}</h2>${btn("keyDetail","효과 상세·편집",c.skill_id)}</div>
    <p class="small">공용키 #${c.skill_id}　·　${c.source==="reference"?"공개 자료":c.source==="edited"?"직접 수정":"가져옴"}</p>
    ${describe(c.effects)}
    <p class="small">기본 능력치를 포함해 3종 모두 5%로 적용합니다. 아래는 공용 기본값입니다. 체력·방어력 기반 추천은 고정 능력치를 유지하며 해당 능력치 한 줄을 포함합니다. 인형별 실제 가정은 장착 화면에서 확인하세요.</p>
    <label class="wide">보유 수량<select id="copies" data-skill="${c.skill_id}">${["미등록","원본 1개","원본 + 탁본 1개","원본 + 탁본 2개","원본 + 탁본 3개"].map((v,i)=>option(i,v,c.instances.length)).join("")}</select></label>
    ${c.instances.map((it,i)=>`<div class="keyline"><div><b>${i?"탁본 "+i:"원본"}　·　${E(dolls.get(state.team.find(t=>t.common.includes(it.id))?.id)?.name||"가상 미장착")}</b></div><span class="rule">최대 진화</span></div>`).join("")}
    <p class="small">공용키 JSON은 스킬 ID 또는 인형 ID로 갱신합니다. 파일에 없는 키는 유지됩니다.</p>`;
}
function keyDialog(id){
  const k=book.records.find(k=>k.skill_id===id);
  modal(E(k.name),`<div class="combat"><div class="between"><span>${dn(k.doll_id)} · ${keyLabel(k)} · ${id}</span>
  ${k.slot?"자동 해금":"최대 진화 · 능력치 3종 고정"}</div>
  <p>${E(k.description)}</p>${describe(k.effects)}
  <h3>${k.slot?"계산 규칙":"전투 효과 편집"}</h3><p class="small">퍼센트는 숫자 5를 5%로 해석합니다. 조건의 +는 모두 충족, |는 하나 이상 충족입니다. ${k.slot?"패널 보정은 본체에 항상 적용됩니다.":"최대 진화 능력치는 자동으로 적용됩니다."}</p>
  <div id="rules" data-kind="${k.kind}"></div>
  <div class="between">${btn("addRule","＋ 효과 추가")}${btn("applyKey","변경 적용",id,"primary")}</div>
  <p class="small">직접 수정 시 이 키에 대한 공개 중첩 계산은 대체됩니다. 중첩을 반영한 최종 효과를 입력하세요.</p></div>`);
  for(const e of k.effects)if(k.slot||!e.stat.startsWith("panel"))addRule(e);
}
function addRule(e=R.eff("dmg",0)){
  const wrap=document.createElement("div");wrap.className="ruleedit";
  const available=$("rules").dataset.kind==="common"?Object.fromEntries(Object.entries(R.stats).filter(([k])=>!k.startsWith("panel"))):R.stats;
  wrap.innerHTML=`<select aria-label="효과">${choices(available,e.stat)}</select><input type="number" aria-label="효과 값" step=".1" value="${e.value}">
    <select aria-label="범위">${choices(B.scopes,e.scope)}</select><select aria-label="조건">${e.when.includes("+")||e.when.includes("|")?option(e.when,e.when,e.when):""}${choices(R.flags,e.when)}</select>${btn("delRule","삭제","","text")}`;
  wrap.dataset.group=e.group;$("rules").append(wrap);
}


function chooseDoll(){
  modal("편성할 인형 선택",'<input type="search" id="dollFilter" aria-label="인형 검색" placeholder="인형명 또는 무기 분류"><div class="dollpick" id="available"></div>');
  const update=()=>{
    const q=$("dollFilter").value.trim().toLowerCase();
    $("available").innerHTML=[...dolls.values()].filter(d=>!state.team.some(t=>t.id===d.doll_id)).sort(byName).map(d=>{
      const id=d.doll_id,u=C.data[id];
      return (d.name+weapon[u.type]+EN[u.el]).toLowerCase().includes(q)?
        btn("join",`<b>${E(d.name)}</b><small>${weapon[u.type]} · ${EN[u.el]} · 코어 ${d.remolding_level}</small>`,id):"";
    }).join("")||"<p>검색 결과가 없습니다.</p>";
  };
  update();$("dollFilter").oninput=update;$("dollFilter").focus();
}
function detailsPage(){
  const out=B.compile(state,book).run(plans);
  modal("피해 계산 내역",`<div class="combat"><h2>총 기대 피해 ${num(out.total)}</h2>
    <p class="small">표시는 소수 첫째 자리까지 반올림합니다. 각 타격의 일반·치명 피해는 올림 후 가중합니다. 고정 피해와 치명 불가 공격은 치명률의 영향을 받지 않습니다.</p>
    ${out.results.map((u,i)=>`<h3>${dn(u.id)} · ${num(u.subtotal)}</h3>
    ${u.reflection?`<p>눈에는 눈 · 반사 피해 ${num(u.reflection)} (첫 본체 행동 스탯 기준)</p>`:""}
    ${u.rows.map((r,j)=>{
      const a=r.action;
      return fold("break"+i+"x"+j,E(r.name)+"　"+num(r.amount),`<p>${a.fixed?"고정 피해":EN[a.el]+" 피해"} · ${r.ratio}% × ${a.count}회 × ${a.targets}기</p>
        <p>공격 ${r.atk}　체력 ${r.hp}　방어 ${r.def}　적 유효 방어 ${r.defense}<br>치명률 ${num(r.cr)}%　치명피해 ${num(r.cd)}%　약점 ${r.weak}개　피해 증가 ${num(r.agg.dmg)}%</p>
        <p>일반 ${num(r.normal)}　치명 ${num(r.critical)}　기대 ${num(r.expected)}　고정 추가 ${r.bonus}</p>
        <b>조건을 충족한 보정</b>${r.lines.filter(l=>!a.fixed||["atk","hp","def","convert","toHP","fixed"].includes(l.stat)).map(l=>`<div class="between ledger"><span>${E(l.name)}</span><span>${R.stats[l.stat]} ${l.value>=0?"+":""}${num(l.value)}${l.stat==="weak"?"":"%"}</span></div>`).join("")||"<p>추가 효과 없음</p>"}`,i===active&&j===0);
    }).join("")}`).join("")}
    <p class="small">피해를 내는 추가 행동과 인형별 특수 상태는 직접 설정합니다. 패널에 포함된 옵션과 치명률 상한을 초과한 부분은 중복 적용되지 않습니다.</p></div>`);
}
async function launchOpt(id){
  const token=++job;
  modal("성장 데이터 비교 중",'<p id="optStatus">사용 가능한 파츠를 확인하고 있습니다.</p><progress id="bar" max="100"></progress>');
  try{
    const res=await runSearch("detail",id,token,x=>{
      $("bar").value=Math.round(100*x.ratio);
      $("optStatus").textContent=x.phase+" · "+num(x.tested)+"회 평가";
    });
    if(job!==token||!$("dialog").open||!$("bar"))throw Error("취소");
    compare=res;
    const old=res.before.total,now=res.after.total;
    modal("최적화 결과 미리보기",`<div class="combat"><h2>${num(old)} → ${num(now)} <span class="focus">${old?"+"+((now/old-1)*100).toFixed(2)+"%":""}</span></h2>
      <p class="small">${num(res.tested)}개 후보 평가 · 코어 단계별 후보를 추린 뒤 슬롯 교체와 파티 내 교환을 비교했습니다. 최댓값은 보장하지 않습니다.</p>
      ${res.after.results.map((u,i)=>fold("rec"+i,dn(u.id)+"　"+num(res.before.results[i].subtotal)+" → "+num(u.subtotal)+"　·　"+res.changed[i]+"칸 변경",partList(u.id,res.next),i===active)).join("")}
      <div class="between spacing">${btn("close","기존 배치 유지")}${btn("accept","결과 적용","","primary")}</div></div>`);
  }catch(e){if(e.message!=="취소")modal("계산 조건 확인",E(e.message))}
}
function download(name,obj){
  const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.download=name;link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function packageTeam(){
  return {version:"gf2.party.2",captured_at:inv.captured_at,state,keys:book,plans:[...plans.values()]};
}
function readTeam(obj){
  if(!["gf2.party.1","gf2.party.2"].includes(obj.version)||obj.captured_at!==inv.captured_at||!Array.isArray(obj.plans))throw Error("현재 보유 데이터와 맞는 편성 파일을 선택하세요.");
  const p=new Map(),used=new Set();
  for(const {id,level,ids,priority} of obj.plans){
    if(p.has(id)||!(priority===0||skills.has(priority)))throw Error("배치 중복 또는 옵션 오류");
    evaluate(id,level,ids,used);ids.filter(Boolean).forEach(u=>used.add(u));
    p.set(id,{id,level,ids,priority});
  }
  const prior=obj.version==="gf2.party.1";
  const rows=obj.keys?.records;
  const k=B.importKeys(prior&&Array.isArray(rows)?rows.map(k=>k.kind==="common"&&!k.instances?.length?{...k,instances:undefined,unlocked:true}:k):obj.keys);
  const s=obj.version==="gf2.party.1"?B.upgradeParty(obj.state):obj.state;
  B.compile(s,k).run(p);
  return {p,k,s};
}
async function importFile(file,party){
  if(!file)return;
  try{
    if(file.size>8000000)throw Error("8 MB 이하의 JSON을 선택하세요.");
    const raw=JSON.parse(await file.text());
    if(party){
      const {p,k,s}=readTeam(raw);
      if(!confirm((raw.version==="gf2.party.1"?"이전 파일의 전투 조건은 흙먼지 단일 보스 기준으로 바뀌고 미등록 공용키에 원본 1개를 추가합니다. ":"")+"현재 편성, 키 현황, 가상 배치를 파일의 내용으로 바꿀까요?"))return;
      plans=p;book=k;state=s;active=0;part=0;
    }else{
      const k=B.importCommon(raw,book);B.validate(state,k);
      if(!confirm("일치하는 공용키의 정보만 갱신할까요? 기존 편성의 장착 정보는 유지됩니다."))return;
      book=k;
    }
    render();notify("가져오기를 완료했습니다.");
  }catch(e){notify("가져오기 실패 · "+e.message)}
  finally{const el=$(party?"partyFile":"keyFile");if(el)el.value=""}
}
function updateBook(row){
  const next=B.importKeys([row],book);
  B.validate(state,next);book=next;
  if($("dialog").open)$("dialog").close();
  if(tab===5)$("keyFilter").onchange();else repaint();
}
function showError(e){
  if($("dialog").open){
    $("editError")?.remove();const m=document.createElement("p");m.id="editError";m.className="warn";m.textContent=e.message;$("dialog").querySelector(".content").append(m);m.scrollIntoView();
  }else notify(e.message);
}
document.addEventListener("change",ev=>{
  const t=ev.target,d=t.dataset,b=actor();
  if(tab!==6&&tab!==5||t.type==="file")return;
  const backup=structuredClone(state);
  try{
    if(t.id==="copies"){
      const k=book.records.find(k=>k.skill_id===+d.skill);
      const instances=Array.from({length:+t.value},(_,i)=>k.instances[i]||{id:"K"+k.doll_id+"-"+i});
      if(instances.length<k.instances.length&&!confirm("공용키 보유 수량을 줄일까요?")){t.value=k.instances.length;return}
      updateBook({skill_id:k.skill_id,instances});return;
    }
    if(d.field){
      const obj=src(d.field);
      if(d.flag)obj.flags=t.checked?[...new Set([...obj.flags,d.flag])]:obj.flags.filter(k=>k!==d.flag);
      else if(t.type==="number"){
        const val=Math.max(+t.min,Math.min(+t.max,+t.value));
        obj[d.key]=t.step==="1"?Math.round(val):val;t.value=obj[d.key];
      }else obj[d.key]=t.type==="checkbox"?t.checked:d.num!==undefined?+t.value:t.value;
    }else if(t.id==="arm"){
      b.weapon=+t.value;b.imprint=0;b.armBonus=0;b.stacks=0;if(!b.weapon)b.attachments=[];
    }else if(d.mount){
      b.attachments=b.attachments.filter(id=>B.mods.get(id).mount_type_id!==+d.mount);
      if(+t.value)b.attachments.push(+t.value);
    }else if(d.fixed){
      if(t.checked)b.fixed.push(+d.fixed);else b.fixed=b.fixed.filter(k=>k!==+d.fixed);
    }else if(t.id==="commonKey"&&t.value)b.common.push(t.value);
    else if(d.preset!==undefined&&t.value!=="")b.actions[+d.preset]=B.action(b.id,+t.value);
    else return;
    B.validate(state,book);
    if(advanced&&d.field&&(t.type==="number"||t.type==="text")){
      combatPage(true);return;
    }
    repaint();
  }catch(e){state=backup;repaint();showError(e)}
});
document.addEventListener("click",ev=>{
  const t=ev.target.closest("button[data-act]");if(!t)return;
  const val=t.dataset.val,v=+val,b=actor();
  try{
    switch(t.dataset.act){
      case "quick":advanced=false;break;
      case "advanced":advanced=true;part=v||0;break;
      case "recommend":return runAdvice();
      case "patternsOnly":return runAdvice(true);
      case "acceptAdvice":if(proposal){state=proposal.state;plans=proposal.plans;proposal=null;$("dialog").close();active=0;notify("추천을 가상 편성에 적용했습니다.")}break;
      case "addDoll":return chooseDoll();
      case "join":if(state.team.length>=5||state.team.some(t=>t.id===v))return;
        state.team.push(advanced?B.member(v):Advisor.preset(v));active=state.team.length-1;part=0;if($("dialog").open)$("dialog").close();break;
      case "member":active=v;break;
      case "drop":state.team.splice(active,1);active=Math.max(0,active-1);break;
      case "teamClear":if(confirm("전투 편성을 비울까요? 리몰딩 탭의 가상 배치는 유지됩니다.")){state.team=[];active=0;part=0}break;
      case "section":part=v;break;
      case "restoreBase":{
        const q=B.member(b.id);
        for(const k of ["pow","hp","def","crit","cd","pct","hpp","defp","panel"])b[k]=q[k];break;
      }
      case "unmod":b.attachments=[];break;
      case "resetEnemy":state.enemy=B.foe();break;
      case "removeKey":b.common.splice(v,1);break;
      case "addAction":case "cloneAction":case "supportAction":{
        if(b.actions.length>=20)return notify("행동은 20개까지 설정할 수 있습니다.");
        const a=t.dataset.act==="cloneAction"?structuredClone(b.actions[v]):B.action(b.id);
        if(t.dataset.act==="supportAction")Object.assign(a,{name:"긴급 지원",mode:"support",el:1,ratio:60});
        b.actions.push(a);repaint();const row=$("act"+(b.actions.length-1));row.open=true;row.scrollIntoView({block:"nearest"});return;
      }
      case "removeAction":b.actions.splice(v,1);break;
      case "toKeys":keyOwner=v;tab=5;render();window.scrollTo(0,0);return;
      case "jumpKeys":advanced=true;active=state.team.findIndex(u=>u.id===v);part=2;tab=6;render();window.scrollTo(0,0);return;
      case "keyDetail":return keyDialog(v);
      case "addRule":return addRule();
      case "delRule":return t.closest(".ruleedit").remove();
      case "applyKey":{
        const effects=[...document.querySelectorAll(".ruleedit")].map(row=>{
          const [stat,amt,scope,when]=row.children;
          return R.eff(stat.value,+amt.value,when.value,scope.value,row.dataset.group);
        });
        updateBook({skill_id:v,effects,source:"edited"});return;
      }
      case "breakdown":return detailsPage();
      case "opt":return launchOpt(v);
      case "accept":plans=compare.next;compare=null;$("dialog").close();notify("성장 데이터 배치를 적용했습니다.");break;
      case "partySave":return download("리몰딩_전투편성.json",packageTeam());
      case "partyLoad":return $("partyFile").click();
      case "keySave":return download("소전2_공용키.json",B.commonBook(book));
      case "keyLoad":return $("keyFile").click();
      default:return;
    }
    repaint();
  }catch(e){showError(e)}
});
render();
