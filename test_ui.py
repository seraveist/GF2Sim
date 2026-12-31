"""Smoke test using an isolated headless Chromium profile, with no external resources."""
import subprocess, tempfile, re, sys, html
from pathlib import Path

chrome = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
path = Path(__file__).resolve().parent / "리몰딩 시뮬레이터.html"
here = Path(tempfile.gettempdir())
js = """
<script>
(async()=>{
 const test=(x,label)=>{if(!x)throw new Error(label)};
 const click=(act,n=0)=>(act==='tab'?document.querySelector('[data-act="tab"][data-val="'+n+'"]'):document.querySelectorAll('[data-act="'+act+'"]')[n]).click();
 const choose=(sel,value)=>{let el=document.querySelector(sel);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))};
 const join=id=>{click("addDoll");document.querySelector('[data-act="join"][data-val="'+id+'"]').click()};
 const change=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change'))};
 const search=v=>{$("q").value=v;$("q").dispatchEvent(new Event("input"))};
 const checkWidth=label=>test(document.documentElement.scrollWidth<=innerWidth,label+" width "+document.documentElement.scrollWidth+" > "+innerWidth);
 try{
  window.confirm=()=>true;
  checkWidth("empty");test(state.team.length===0&&owned().length===0&&document.querySelectorAll(".vacant").length===5,"empty party");
  test($("quickList").children.length===63&&document.querySelector('[data-act="recommend"]').disabled,"pick before recommendation");
  choose("#quickElement",4);test($("quickList").children.length<63,"element filter");
  join(1079);join(1044);test(state.team.every(b=>!b.weapon&&!b.fixed.length),"formation first");
  const cancelled=runAdvice();click("close");await cancelled;test(!proposal&&!busy,"cancel without applying");
  await runAdvice();test(proposal&&proposal.state.team.length===2,"advice preview "+$("dialogTitle").textContent);
  test(state.team.every(b=>!b.weapon),"preview isolated");checkWidth("advice preview");
  click("acceptAdvice");test(state.team.every(b=>b.fixed.length===3&&b.common.length===3&&b.attachments.length===4)&&taken().size===12,"apply setup");
  test($("main").textContent.includes("공격 비중과 적용 계수")&&$("main").textContent.includes("소환물"),"profile breakdown");
  test($("main").textContent.includes("공격 보너스")||$("main").textContent.includes("치명피해"),"applied weapon option");
  checkWidth("advice applied");
  const proc=$("proc1079");
  test(proc&&proc.textContent.includes("동력 방출")&&proc.textContent.includes("공격별 무기"),"attack trace");
  proc.open=true;checkWidth("trigger detail");proc.open=false;
  test($("main").textContent.includes("본체 단일")&&$("gates1079"),"damage mix and gate conditions");
  $("gates1079").open=true;checkWidth("stages");$("gates1079").open=false;
  const gear=party=>JSON.stringify(party.team.map(b=>[b.weapon,b.common,b.fixed,b.attachments]));
  const kept=gear(state);await runAdvice(true);
  test(proposal&&proposal.only&&kept===gear(proposal.state),"remold-only preview");
  test($("dialog").textContent.includes("유효 주옵션")&&$("dialog").textContent.includes("협동 중복")&&!$("dialog").textContent.includes("90% 이상"),"new option summary");
  test($("dialog").textContent.includes("활용도 반영 부옵션")&&$("dialog").textContent.includes("동점일 때만"),"tie break and weighted levels");
  const usage=$("util1079");test(usage&&usage.textContent.includes("환산"),"option utilization");
  usage.open=true;checkWidth("utilization");usage.open=false;
  checkWidth("remold-only preview");click("acceptAdvice");
  test(kept===gear(state),"remold-only inventory preserved");
  const applied=readTeam(JSON.parse(JSON.stringify(packageTeam())));
  test(applied.s.team[0].autoBuild&&applied.s.team[0].actions.some(a=>a.summon),"v4 import");
  test(applied.s.team[1].actions.some(a=>a.requiresKey===10440906),"conditional support import");
  click("teamClear");click("tab",0);click("reset");click("tab",6);
  click("tab",5);
  test(document.querySelector("h1").textContent.includes("공용키")&&$("keyRoster").children.length===63,"key roster");checkWidth("keys");
  choose("#keyFilter","copy");test($("keyRoster").children.length===3,"copies");
  await importFile(new Blob([JSON.stringify({common_keys:[{doll_id:1044,copies:0}]})]),false);
  test(B.keyIndex(book).byItem.size===65,"common-only decrement");
  await importFile(new Blob([JSON.stringify({common_keys:[{doll_id:1044,copies:1}]})]),false);
  test(B.keyIndex(book).byItem.size===66&&book.records.every(k=>k.unlocked),"common-only restore");
  choose("#keyFilter","copy");
  test($("keyContent").textContent.includes("최대 진화")&&!document.querySelector('[data-act="evolve"],[data-bonus]'),"auto max evolution");
  test(document.querySelectorAll("#keyContent .keyline").length===2,"maxed copies");
  click("keyDetail",0);click("addRule");
  test(!document.querySelector('#rules option[value^="panel"]'),"read only evolution");
  click("delRule",1);click("applyKey");
  test(B.keyIndex(book).byItem.get("K1079-1").k.effects.filter(e=>e.stat.startsWith("panel")&&e.value===5).length===3,"locked stats after edits");
  click("tab",6);click("advanced");
  test(state.enemy.def===5000&&state.enemy.circle===5,"Typhon");
  choose('[data-field="e"][data-key="def"]',6000);click("resetEnemy");test(state.enemy.def===5000,"reset");
  join(1079);checkWidth("actor");
  click("section",1);choose("#arm",10095);checkWidth("weapon");
  const mod=document.querySelector("[data-mount]");choose("[data-mount]",mod.options[1].value);
  test(actor().attachments.length===1,"attachment");
  click("section",2);choose("#commonKey","K1079-1");test(actor().common[0]==="K1079-1","copy equipped");
  document.querySelector("[data-fixed]").click();test(actor().fixed.length===1,"fixed key");
  click("section",3);click("addAction");choose('[data-field="a.1"][data-key="ratio"]',188);
  test(!document.querySelector('[data-key="targets"]'),"boss only");
  test(actor().actions.length===2&&actor().actions[1].ratio===188,"action edits");checkWidth("actions");
  join(1044);join(1070);click("section",2);
  test(![...$("commonKey").options].some(o=>o.value==="K1079-1"),"occupied key");
  choose("#commonKey","K1079-0");click("breakdown");click("close");
  const snap=readTeam(JSON.parse(JSON.stringify(packageTeam())));
  test(snap.s.team.length===3&&snap.k.records.length===441,"party restore");
  const legacy=JSON.parse(JSON.stringify(packageTeam()));legacy.version="gf2.party.1";legacy.state.team[0].actions[0].targets=4;
  legacy.keys.records.find(k=>k.slot).unlocked=false;
  legacy.keys.records.find(k=>k.skill_id===10790907).instances[1].bonus={panelCr:5};
  legacy.keys.records.find(k=>!k.slot&&k.doll_id===1001).instances=[];
  const old=readTeam(legacy);
  test(!("bonus" in B.keyIndex(old.k).byItem.get("K1079-1").it),"ignore old per-copy evolution");
  test(old.s.team[0].actions[0].targets===1&&B.keyIndex(old.k).byItem.size===66&&old.k.records.filter(k=>k.slot).every(k=>k.unlocked),"legacy");
  await launchOpt(0);test(!!compare&&compare.after.total>=compare.before.total,"optimization");
  click("accept");test(taken().size===18,"apply optimization");checkWidth("optimization");
  click("teamClear");click("tab",0);click("example");
  test(document.querySelectorAll(".slot").length===6,"slot count");
  test(document.querySelectorAll(".good").length===6,"Colleda");
  checkWidth("start");
  click("pick",2);
  test(document.querySelectorAll(".good").length===4,"Cheyenne 30");
  change('level',60);
  click("solve");
  test(document.querySelectorAll(".good").length===6,"Cheyenne 60");
  click("clear");
  test(document.querySelectorAll(".good").length===0,"reset");
  click("slot");click("place");
  test(plan().ids[0] && !plan().ids[1],"manual placement");
  click("slot");click("remove");test(plan().ids.every(i=>i===null),"remove");
  click("solve");
  const snapshot=()=>JSON.stringify(owned().map(({id,level,priority,ids})=>({id,level,priority,ids})));
  const expected=snapshot();
  let blob;
  URL.createObjectURL=b=>{blob=b;return "blob:test"};
  HTMLAnchorElement.prototype.click=()=>{};
  click("export");
  window.confirm=()=>true;
  click("reset");
  test(owned().length===0,"all cleared");
  await loadPlans(blob);
  test(snapshot()===expected,"export/import");
  let bad=JSON.parse(expected);
  bad[0].ids[0]=bad[0].ids[1];
  await loadPlans(new Blob([JSON.stringify({scope:"hypothetical",inventory_date:inv.captured_at,plans:bad})]));
  test(snapshot()===expected,"reject bad file");
  click("tab",1);checkWidth("dolls");
  test($("inventory").children.length===63,"dolls");
  change("lock",1);test($("inventory").children.length===3,"keys");
  search("벡터");test($("inventory").children.length===1,"doll search");
  click("tab",2);test($("inventory").children.length===102,"weapons");
  change("kind","AR");test($("inventory").children.length===33,"weapons AR");
  click("tab",3);checkWidth("parts");test($("inventory").children.length===385,"parts");
  change("extra","격류 증폭");test($("inventory").children.length===62,"set filter");
  click("set");test($("dialog").open,"set description");click("close");
  click("tab",4);checkWidth("growth");test($("inventory").children.length===232,"growth");
  change("kind","뱅가드");test($("inventory").children.length===54,"slot type");
  click("growth");test($("dialog").open,"growth description");click("close");
  click("tab",0);click("example");click("reset");click("tab",6);click("advanced");
  join(1079);click("section",1);choose("#arm",10095);click("section",0);
  checkWidth("returned");
  click("quick");click("teamClear");checkWidth("quick");
  $("toast").textContent="";
  document.body.dataset.test="OK";
 }catch(e){document.body.dataset.test="FAIL "+e.message+" "+String(e.stack).slice(0,360)}
 if(window.parent!==window)parent.postMessage(innerWidth===390?document.body.dataset.test:"width "+innerWidth,"*");
})();
</script>
"""
with tempfile.TemporaryDirectory(prefix='remold-check-',ignore_cleanup_errors=True) as work:
    test = Path(work)/"check.html"
    for width,height in [(1440,1070),(390,1200)]:
        if "--mobile" in sys.argv and width!=390: continue
        test.write_text(path.read_text('utf8').replace('</body>',js+'</body>'),encoding='utf8')
        page=test
        if width<500:
            page=Path(work)/"mobile.html"
            page.write_text('<body style="margin:0"><script>onmessage=e=>{document.body.dataset.test=e.data}</script><iframe style="border:0" width="390" height="1200" src="check.html"></iframe></body>',encoding="utf8")
        from chrome_test import run_page
        run_page(page,width,height)
