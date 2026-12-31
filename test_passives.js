"use strict";
const fs=require('fs'),db=require('./data/simulator.json'),sim=require('./engine')(db),R=require('./rules')(),B=require('./battle')(db,sim,R),A=require('./recommend')(db,sim,B,R),book=B.initKeys();const groups=[[1047,1077,1079,1074,1025],[1044,1069,1062,1048,1074],[1052,1071,1078,1074,1075]];
const assert=require("node:assert/strict"), weapon=n=>[...B.weapons.values()].find(w=>w.template_id===n).instance_id;
const scene=ix=>A.scenarios({team:groups[ix].map(A.preset),enemy:B.foe()},[0,1,2,3,4]);
const rows=(s,id)=>B.compile(s,book).run(new Map()).results.find(x=>x.id===id).rows;
const by=(s,id,part,stat)=>rows(s,id).map(r=>r.lines.filter(l=>l.name.includes(part)&&l.stat===stat).reduce((n,l)=>n+l.value,0));
const key="K1049-0",harpsy=B.keyIndex(book).byItem.get(key).k.name;
const check=(s,id)=>by(s,id,harpsy,"dmg");
{
  const {main,other}=scene(1),v=main.team[0];
  for(const s of [main,other]){s.team[0].fixed=[10440906];s.team[0].common=[key]}
  assert.deepEqual(check(main,1044),[0,0,10,10,10]);
  assert.deepEqual(check(other,1044),[0,0,10]);
  main.enemy.flags.push("over");
  assert.deepEqual(check(main,1044),[10,0,10,10,10]);
  v.common=[];main.team[4].common=[key];
  assert(check(main,1074).every(x=>!x)); // Another doll's debuff is insufficient.
}
{
  const {main,other}=scene(2),k=main.team[0],p=main.team[2];
  k.common=[key];k.fixed=[];
  assert.deepEqual(check(main,1052),[0,10,10,10,10]);
  k.fixed=[10520901];assert(check(main,1052).every(x=>x===10));
  p.weapon=weapon(10783);
  assert.deepEqual(by(main,1078,"발트베스티에","dmg"),[30,39,48,57,30]);
  assert.deepEqual(by(main,1078,"전용 각인","dmg"),[2.5,2.5,2.5,2.5,2.5]);
  assert.deepEqual(rows(main,1078).map(x=>x.agg.down),[30,30,30,44,30]);
  assert(rows(other,1078).every(r=>r.agg.down===30));
  p.flags=p.flags.filter(x=>x!=="noHit");
  assert.deepEqual(by(main,1078,"발트베스티에","dmg"),[10,19,28,37,10]);
  p.weapon=weapon(10793);
  assert(by(main,1078,"체르노보그","dmg").every(x=>x===0));
  assert(by(main,1078,"전용 각인","dmg").every(x=>x===0));
  assert(by(main,1078,"체르노보그","ignore").every(x=>x===20));
  assert(by(main,1078,"체르노보그","cd").every(x=>x===5));
  assert.deepEqual(by(main,1071,"체르노보그","cd"),[0,5,0]);
}
{
  const {main,other}=scene(0),[s,m,k,o,t]=main.team;
  s.common=[key];assert(check(main,1047).every(x=>x===10));
  other.team[0].common=[key];assert(check(other,1047).every(x=>x===10));
  k.weapon=weapon(10793);k.fixed=[10790905];
  assert.deepEqual(by(main,1079,"체르노보그","cd"),[10,10,15,15,15]);
  assert(by(main,1079,"체르노보그","dmg").every(x=>x===20));
  assert(by(main,1079,"체르노보그","ignore").every(x=>x===20));
  assert.deepEqual(by(main,1079,"전용 각인","dmg"),[2.5,2.5,0,0,0]);
  assert(by(main,1077,"체르노보그","ignore").every(x=>x===0));
  k.weapon=weapon(11044);t.weapon=weapon(10793);
  assert.deepEqual(by(main,1079,"금석주","dmg"),[20,20,0,0,0]);
  assert.deepEqual(rows(main,1025).map(r=>r.agg.ignore),[20,30,30]);
  assert.deepEqual(t.actions.map(x=>x.turn),[0,1,2]);
  t.weapon=weapon(11038);
  assert.deepEqual(by(main,1025,"슈팅스타","dmg"),[0,0,15]);
  t.weapon=0;k.weapon=weapon(10793);k.flags=[];k.fixed=[];
  const [first,out,pet]=k.actions;
  k.actions=[pet,first,{...out,turn:1},{...pet,turn:2},{...out,turn:2}];
  assert.deepEqual(by(main,1079,"체르노보그","ignore"),[0,20,20,0,0]);
  k.weapon=weapon(11044);k.flags=["buffs","repeat"];
  k.actions=[{...out,mode:"support",count:2},{...out,mode:"support",count:1}];
  assert.deepEqual(by(main,1079,"금석주","dmg"),[60,20]);
}
console.log("Validated key ownership, proc timing, carry, reset, imprint, damage type, summons, support, extra action and chain.");
