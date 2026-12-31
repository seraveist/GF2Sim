"""Compare the saved v7.1 and current offline UIs in the same headless Chrome."""
from pathlib import Path
import tempfile,json
from chrome_test import run_page

root=Path(__file__).resolve().parent
saved=root/'편성검증_v7.1'
profiles=sorted(saved.glob('[123]_*.json'))
assert len(profiles)==3
from history.replay import render
old=render("7.1")
current=(root/'리몰딩 시뮬레이터.html').read_text(encoding='utf8')
timing=[]
for ix,path in enumerate(profiles):
    pack=path.read_text(encoding='utf8').replace('<','\\u003c')
    for version,page in ([('7.1',old),('8',current)] if ix%2==0 else [('8',current),('7.1',old)]):
        script="""
<script>
(async()=>{
 try{
   const source=REPLACE;
   const data=readTeam(source);
   state=data.s;book=data.k;plans=data.p;active=0;render();
   let workerCount=0;
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker { constructor(...args){super(...args);workerCount++} };
   const start=performance.now();
   await runAdvice(true);
   if(!proposal||!proposal.only||!document.querySelector('[data-act="acceptAdvice"]'))throw Error("preview failed");
   const result={ms:Math.round(performance.now()-start),workerCount,trials:proposal.trials};
   if(NEW_VERSION){
     const test=readTeam(EXPECTED);
     for(const [id,p] of test.p)if(JSON.stringify(p.ids)!==JSON.stringify(proposal.plans.get(id).ids))throw Error("layout "+id);
     if(!workerCount)throw Error("missing worker");
   }
   document.body.dataset.test='OK '+JSON.stringify(result);
 }catch(e){document.body.dataset.test='FAIL '+e.message}
})();
</script>
"""
        expected=(root/'편성검증_v8'/path.name).read_text(encoding='utf8').replace('<','\\u003c')
        script=script.replace('NEW_VERSION',str(version=='8').lower()).replace('EXPECTED',expected).replace('REPLACE',pack)
        with tempfile.TemporaryDirectory(prefix='remold-speed-',ignore_cleanup_errors=True) as folder:
            html=Path(folder)/'run.html'
            html.write_text(page.replace('</body>',script+'</body>'),encoding='utf8')
            result=json.loads(run_page(html,timeout=160)[3:])
            timing.append(dict(name=path.stem,version=version,**result))
            (root/'편성검증_v8'/'브라우저_측정.json').write_text(json.dumps(timing,ensure_ascii=False,indent=2),encoding='utf8')
