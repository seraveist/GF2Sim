"""Replay the same controls against the preserved v5 offline package."""
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
from history.replay import render
html=render("5")
script = html.split('<script>')[1].split('</script>')[0]
data = html.split('id="db">')[1].split('</script>')[0]
audit = (root/'audit_passives.js').read_text(encoding='utf8')
audit = audit[audit.index('const path='):audit.index('if(require.main===module)')]
audit = audit[:audit.index('    const altWeapon=')] + audit[audit.index('    result.weapons.push'):]
setup = 'const fs=require("fs"),db='+data+',sim=createSimulator(db),R=battleRules(),B=createBattle(db,sim,R),A=createAdvisor(db,sim,B,R),book=B.initKeys();'
save = 'const data=all();fs.writeFileSync("편성검증_v5.1/수정전_고정비교.json",JSON.stringify(data,null,2));'
subprocess.run(['node','-'],input='\n'.join([script,setup,audit,save]),cwd=root,check=True,encoding='utf8')
