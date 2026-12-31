"use strict";
// Exercise the published data and previous exports in a fresh checkout.
const fs=require("node:fs"),assert=require("node:assert/strict");
const db=require("./data/simulator.json"),sim=require("./engine")(db),R=require("./rules")();
const B=require("./battle")(db,sim,R),A=require("./recommend")(db,sim,B,R);
const read=file=>JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
const ids=new Set(sim.parts.keys());
assert.equal(ids.size,232);
assert([...ids].every(id=>/^9000000000000000\d{3}$/.test(id)));
assert([...B.weapons.keys()].every(id=>id>10000&&id<11000));
assert([...B.mods.keys()].every(id=>id>20000&&id<21000));
assert(!db.sources.drive_folder);
assert(!db.inventory.attachments.some(x=>"roll_seed_raw" in x || "secondary_seed_raw" in x));
const reports=read("편성검증_v8/비교측정.json");
let count=0;
(async()=>{
  for(const dir of fs.readdirSync(".").filter(n=>n.startsWith("편성검증_v"))){
    for(const filename of fs.readdirSync(dir).filter(n=>/^(전체추천_)?[1-3]_.*\.json$/.test(n))){
      const p=read(dir+"/"+filename),used=new Set();
      assert.equal(p.captured_at,db.inventory.captured_at);
      assert.equal(p.state.team.length,5);
      for(const b of p.state.team){
        if(b.weapon)assert(B.weapons.has(b.weapon),filename+" weapon");
        for(const m of b.attachments)assert(B.mods.has(m),filename+" attachment");
      }
      for(const s of p.plans){
        sim.evaluate(s.id,s.level,s.ids,used);
        for(const id of s.ids)if(id)used.add(id);
      }
      assert.equal(used.size,30);
      count++;
      if(dir!=="편성검증_v8")continue;
      const book=B.importKeys(p.keys),plans=new Map(p.plans.map(s=>[s.id,s]));
      const current=B.compile(p.state,book).run(plans);
      assert(Number.isFinite(current.total)&&current.total>0);
      if(filename.startsWith("전체추천_"))continue;
      const previous=read("편성검증_v7.1/"+filename);
      const result=await A.remoldOnly(previous.state,book,new Map(previous.plans.map(s=>[s.id,s])));
      assert.deepEqual(result.plans,plans,filename);
      const row=reports.find(x=>x.name+".json"===filename&&x.mode==="old");
      assert.deepEqual(result.checks.map(x=>x.after),row.current);
    }
  }
  assert.equal(count,27);
  console.log(count,"saved teams checked, all three v8 remold-only layouts reproduced");
})().catch(e=>{console.error(e);process.exitCode=1});
