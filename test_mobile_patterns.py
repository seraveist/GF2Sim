"""Check v8 changes inside a narrow Chrome frame with the saved 5-person team."""
from pathlib import Path
import subprocess,tempfile,re,html
root=Path(__file__).resolve().parent
data=(root/'편성검증_v7.1/1_스프링필드.json').read_text(encoding='utf8')
s=(root/'리몰딩 시뮬레이터.html').read_text(encoding='utf8')
inject="""
<script>
(async()=>{
 window.confirm=()=>true;
 const ok=(b,name)=>{if(!b)throw Error(name)};
 const fits=where=>ok(document.documentElement.scrollWidth<=innerWidth,where+' overflow');
 const gear=s=>JSON.stringify(s.team.map(b=>[b.weapon,b.common,b.fixed,b.attachments]));
 try{
   ok(innerWidth===390,"expected 390");
   ok(!!document.querySelector('[data-act="patternsOnly"]'),"button");
   const pack=DATA;
   await importFile(new Blob([JSON.stringify(pack)]),true);
   ok(state.team.length===5,"import "+state.team.length);
   fits("import");
   const gate=$("gates1047");ok(gate&&$("main").textContent.includes("본체 단일"),"diagnostics");
   gate.open=true;fits("core level");
   const kept=gear(state);state.team.forEach((b,i)=>b.locked=i!==0);
   await runAdvice(true);
   ok(proposal&&proposal.only&&gear(proposal.state)===kept,"preview "+$("dialogTitle").textContent);
   ok(proposal.search.after.excess===0&&proposal.search.after.duplicate===0,"option waste");
   ok($("dialog").textContent.includes("유효 부옵션")&&$("dialog").textContent.includes("활용도 반영 부옵션"),"quality summary");
   $("util1047").open=true;fits("utilization");
   fits("preview");
   document.querySelector('[data-act="acceptAdvice"]').click();
   ok(gear(state)===kept&&taken().size===30,"equipment and core");
   fits("apply");
   parent.postMessage("OK","*");
 }catch(e){parent.postMessage("FAIL "+e.message,"*")}
})();
</script>
""".replace("DATA",data.replace("<","\\u003c"))
with tempfile.TemporaryDirectory(prefix="gf2-pattern-mobile-",ignore_cleanup_errors=True) as work:
 d=Path(work)
 (d/'check.html').write_text(s.replace("</body>",inject+"</body>"),encoding="utf8")
 page=d/'mobile.html'
 page.write_text('<body><script>onmessage=e=>{document.body.dataset.test=e.data}</script><iframe width="390" height="1200" style="border:0" src="check.html"></iframe></body>',encoding="utf8")
 from chrome_test import run_page
 run_page(page,390,1200)
