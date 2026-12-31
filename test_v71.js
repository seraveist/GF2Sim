"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),db=require("./data/simulator.json");
const factory=require("./engine"),sim=factory(db),R=require("./rules")(),create=require("./battle");
const saved=JSON.parse(fs.readFileSync("편성검증_v7/2_벡터.json","utf8"));
const B=create(db,sim,R),A=require("./recommend")(db,sim,B,R),keys=B.importKeys(saved.keys);
const original=new Map(saved.plans.map(p=>[p.id,p]));
const {main,other}=A.patternScenarios(saved.state);
const vector=original.get(1044);
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,[a,b]);
function unitTest(){
  const big={v:1+Number.EPSILON,waste:100},low={v:1,waste:0};
  assert(B.comparePatterns(big,low)>0);
  assert(B.comparePatterns(low,big)<0);
  assert(B.comparePatterns(low,{v:1,waste:1})>0);
  assert.equal(B.comparePatterns(low,low),0);
  const q=B.patternQuality(main,keys,original,other),d=q.details[0];
  assert.equal(d.lines.find(l=>l.id===13002).level,0);
  assert.equal(d.lines.find(l=>l.id===13003).level,0);
  // A fixed extra hit does not increase the share of action/critical bonuses.
  let coverage=0;
  for(const scenario of [main,other]){
    const result=B.compile(scenario,keys).run(new Map()).results[0];
    const part=result.rows.reduce((n,r)=>n+(!r.action.fixed&&!r.action.summon&&["basic","active","ult"].includes(r.action.mode)?r.amount-r.bonus*r.action.count:0),0);
    coverage+=.5*part/result.subtotal;
  }
  const active=d.lines.find(l=>l.id===24007);
  close(active.exposure,coverage);
  close(active.use,coverage*active.level);
  // A support attack in only one sample cannot get a 50% minimum.
  const p=structuredClone(vector);
  p.ids[2]="9000000000000000074";
  const updated=B.patternQuality(main,keys,new Map(original).set(1044,p),other);
  const out=updated.details[0].lines.find(l=>l.id===22008);
  assert(out.exposure>0&&out.exposure<.2);
  close(out.use,3*out.exposure);
  assert.equal(updated.excess,3);
}
// Limit the pool to two options for one slot using real parts, leaving all other members fixed.
async function caseTest(k,initial,extra,kind,tied){
  const p=structuredClone(vector);
  p.ids[k]=initial;
  const plans=new Map(original).set(1044,p);
  const ids=new Set([...plans.values()].flatMap(p=>p.ids).concat(extra));
  const local=factory(db,[...ids].map(x=>sim.parts.get(x)));
  const battle=create(db,local,R);
  const before=structuredClone(main),after=structuredClone(other);
  for(const state of [before,after])for(const b of state.team)b.locked=b.id!==1044;
  const result=await battle.optimize(before,keys,plans,1044,async()=>{},after);
  const s=result.search,choice=result.next.get(1044);
  assert.equal(s.before.main,s.after.main);
  const g=local.evaluate(1044,choice.level,choice.ids);
  assert.equal(g.count,6);
  assert(choice.ids.includes(extra));
  for(const [id,o]of original)if(id!==1044)assert.deepEqual(result.next.get(id),o);
  if(tied){
    assert.equal(s.before[kind],3);
    assert.equal(s.after.excess+s.after.duplicate,0);
    assert.equal(s.start,s.final);
    assert.equal(s.before.points,s.after.points);
  }else{
    assert.equal(s.before.duplicate+s.before.excess,0);
    assert.equal(s.after[kind],3);
    assert(s.after.subUse>s.before.subUse);
    assert(s.final>s.start);
  }
  console.log(kind,tied?"tie resolved":"higher utility wins",s.before[kind]+" -> "+s.after[kind]);
}
(async()=>{
 unitTest();
 await caseTest(3,"9000000000000000056",vector.ids[3],"duplicate",true);
 await caseTest(3,"9000000000000000059",vector.ids[3],"excess",true);
 await caseTest(2,"9000000000000000022","9000000000000000096","duplicate",false);
 await caseTest(2,"9000000000000000022","9000000000000000074","excess",false);
})().catch(e=>{console.error(e);process.exitCode=1});
