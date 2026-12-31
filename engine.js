"use strict";
function createSimulator(db, growth = db.inventory.growth_data) {
  const keyed = (rows,key) => new Map(rows.map(r => [r[key],r]));
  const parts = keyed(growth,"instance_id");
  const skills = keyed(db.inventory.growth_skill_definitions,"skill_group_id");
  const cores = keyed(db.remolding.cores,"doll_id");
  const dolls = keyed(db.inventory.dolls,"doll_id");
  const types = [1,2,3,4];
  const blank = () => Array(6).fill(null);
  function evaluate(id,level,ids,blocked = new Set()) {
    const c=cores.get(id);
    if (!c || !Number.isInteger(level) || level<1 || level>60 || !Array.isArray(ids) || ids.length!==6)
      throw Error("인형이나 코어 레벨, 슬롯 수를 확인하세요.");
    const seen = new Set(), sums = {}, points={1:0,2:0,3:0,4:0};
    ids.forEach((uid,i) => {
      if (uid === null) return;
      const g=parts.get(uid);
      if (!g || g.slot_type!==c.allowed_slot_types[i]) throw Error("슬롯에 맞지 않는 성장 데이터입니다.");
      if (seen.has(uid) || blocked.has(uid)) throw Error("이미 배치한 성장 데이터입니다.");
      seen.add(uid);
      for (const o of g.options) {
        const k=o.skill_group_id;
        sums[k]=(sums[k]||0)+o.level;
        points[skills.get(k).point_type]+=o.level;
      }
    });
    const active=c.milestones.map(m=>m.required_core_level<=level &&
      types.every(t=>points[t]>=m.required_points[t]));
    const effects=Object.entries(sums).map(([key,raw])=>{
      const s=skills.get(+key);
      const effective=Math.min(s.maximum_level,raw);
      return {id:+key, name:s.name, type:s.point_type, raw, effective, max:s.maximum_level,
              description:s.levels[effective-1].description_plain};
    });
    return {points, active, count:active.filter(Boolean).length, effects};
  }

  // 0/1 knapsack within each slot type. Only points up to the highest reachable
  // threshold affect milestones. Equal capped states keep the larger raw total.
  function solve(id,level,priority=0,blocked=new Set(),fixed=blank(),weights=null) {
    const c=cores.get(id), base=evaluate(id,level,fixed,blocked);
    if (priority && !skills.has(priority)) throw Error("옵션을 확인하세요.");
    const gates=c.milestones.filter(m=>m.required_core_level<=level);
    const cap=types.map(t=>Math.max(...gates.map(m=>m.required_points[t])));
    cap.push(skills.get(priority)?.maximum_level || 0);
    const start=types.map(t=>Math.min(cap[t-1],base.points[t]));
    start.push(base.effects.find(e=>e.id===priority)?.effective||0);
    const code=v=>(((v[0]*37+v[1])*37+v[2])*37+v[3])*37+v[4];
    const sums={};
    for(const e of base.effects) sums[e.id]=e.raw;
    let states=new Map([[code(start),{v:start,total:0,prev:null,loss:0,fit:0,levels:{...sums}}]]);
    const needed=c.allowed_slot_types.filter((_,i)=>fixed[i]===null);
    for (const t of new Set(needed)) {
      const n=needed.filter(x=>x===t).length;
      const dp=[states,...Array.from({length:n},()=>new Map())];
      const candidates=growth.filter(g=>g.slot_type===t && !blocked.has(g.instance_id) && !fixed.includes(g.instance_id));
      if (candidates.length<n) throw Error("사용 가능한 성장 데이터가 부족합니다. 다른 인형의 가상 배치를 비워 주세요.");
      for (const g of candidates) {
        const p=types.map(k=>g.point_contributions[k]);
        p.push(g.options.reduce((a,o)=>a+(o.skill_group_id===priority?o.level:0),0));
        for (let i=n;i>0;i--) {
          for (const prev of dp[i-1].values()) {
            const v=prev.v.map((x,k)=>Math.min(x+p[k],cap[k]));
            const key=code(v), total=prev.total+g.point_cost;
            const old=dp[i].get(key);
            if (!weights && old && old.total>total) continue;
            // Local tie-break only. Never trade away a stage or priority level.
            let loss=prev.loss,fit=prev.fit;
            for (const o of g.options) {
              const room=Math.max(0,o.maximum_effective_level-(prev.levels[o.skill_group_id]||0));
              loss+=Math.max(0,o.level-room);
              if(weights)fit+=Math.min(room,o.level)*(weights[o.skill_group_id]||0);
            }
            if(old&&(old.fit>fit||old.fit===fit&&(old.total>total||old.total===total&&old.loss<=loss)))continue;
            const levels={...prev.levels};
            for (const o of g.options) levels[o.skill_group_id]=(levels[o.skill_group_id]||0)+o.level;
            dp[i].set(key,{v,total,prev,part:g,levels,loss,fit});
          }
        }
      }
      states=dp[n];
    }
    let best, score=-1;
    for (const s of states.values()) {
      const active=gates.filter(m=>types.every(t=>s.v[t-1]>=m.required_points[t])).length;
      const rank=(active*37+s.v[4])*37+(weights?s.fit:s.total);
      if (rank>score || rank===score && s.loss<best.loss) {best=s;score=rank}
    }
    const ids=fixed.slice();
    for (let s=best;s.part;s=s.prev) {
      const k=c.allowed_slot_types.findIndex((t,i)=>t===s.part.slot_type && ids[i]===null);
      ids[k]=s.part.instance_id;
    }
    evaluate(id,level,ids,blocked);
    return ids;
  }
  function examples() {
    const plans=[], blocked=new Set();
    const priorities={1079:24004,1044:23001,1070:24006};
    for (const {doll_id:id} of db.account_keys.imprinted_dolls) {
      const level=dolls.get(id).remolding_level;
      const priority=priorities[id]||0;
      const ids=solve(id,level,priority,blocked);
      plans.push({id,level,priority,ids});
      ids.forEach(x=>blocked.add(x));
    }
    return plans;
  }
  return {parts,skills,cores,dolls,types,blank,evaluate,solve,examples};
}
if (typeof module!=="undefined") module.exports=createSimulator;
