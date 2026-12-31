"use strict";
// Compare full parties. The two snapshots share the same inventory and core levels.
function createAdvisor(db,sim,B,R){
  const cat=db.catalog.data;
  // Counts are sampling weights for this boss, never a guaranteed turn sequence.
  // Each skill's direct coefficient has already been selected at the owned fortification.
  const partyIds=team=>team.map(b=>b.id);
  function pattern(id,ids,rich,peers=null){
    const b=B.member(id),d=cat[id],v=sim.dolls.get(id).fortification;
    const other=ids.filter(x=>x!==id),allies=el=>other.filter(x=>cat[x].el===el).length;
    const hydro=allies(4),burn=allies(1),acid=allies(3),rf=other.filter(x=>cat[x].type===3).length;
    const n=(more,less)=>rich?more:less;
    const dist=d.type===7?1:d.type===3?7:4;
    b.autoBuild=true;b.actions=[];
    let turn=0;
    function main(i,count=1,over={}){
      if(count>0&&d.actions[i]?.ratio)b.actions.push({...B.action(id,i),skillIndex:i,turn,distance:dist,count,...over});
    }
    function extra(name,mode,el,ratio,count=1,opts={}){
      if(count>0&&ratio)b.actions.push({...B.action(id),name,mode,el,ratio,count,turn,distance:dist,rounds:"none",melee:false,...opts});
    }
    const pet=(name,el,ratio,count,aoe=false,mode="active",opts={})=>
      extra(name,mode,el,ratio,count,{summon:true,aoe,...opts});
    const fixed=(ratio,el,aoe=true)=>extra("추가 고정 피해","active",el,ratio,1,{fixed:true,canCrit:false,aoe});
    const ice=allies(2),volt=allies(5),blade=other.filter(x=>cat[x].type===7).length;
    const incoming=peers?.filter(x=>x.id!==id).flatMap(x=>x.actions.filter(a=>!a.fixed&&!a.requiresKey))||
      other.flatMap(x=>cat[x].actions.filter(s=>s.ratio&&["Active","Ultimate"].includes(s.kind))
        .map(s=>({el:s.el,aoe:s.tags.some(t=>/^aoe$/i.test(t)),count:1,mode:"active"})));
    const active=a=>["basic","active","ult"].includes(a.mode);
    const opportunities=ok=>incoming.reduce((t,a)=>t+(ok(a)?a.count:0),0);
    const singleHits=cap=>Math.min(cap,opportunities(a=>active(a)&&!a.aoe),n(cap,1));
    const areaHits=cap=>Math.min(cap,opportunities(a=>active(a)&&a.aoe),n(cap,1));
    const offTurn=opportunities(a=>!active(a));
    const help=(el,ratio,count,opts={})=>extra("행동 지원","support",el,ratio,count,
      {rounds:d.actions[0].rounds,melee:d.type===7,...opts});
    const react=(el,ratio,count)=>extra("반격","counter",el,ratio,count,{rounds:d.actions[0].rounds});
    const intercept=(el,ratio,count)=>extra("요격","ambush",el,ratio,count,{rounds:d.actions[0].rounds});
    switch(id){
      case 1047:{
        main(1);turn++;main(3);
        const cap=v>=6?4:2,ratio=v>=6?40:20;
        const count=v<3||!hydro?0:Math.min(cap,n(hydro+Number(ids.includes(1025)||ids.includes(1077)),1));
        extra("타리스 · 행동 지원","support",4,ratio,count,{scale:"hp"});
        extra("타리스 · 반격","counter",4,ratio,n(2,1),{scale:"hp"});
        break;
      }
      case 1077:
        main(2);if(rich&&hydro)main(2,1,{dmg:30,name:"Air Dash · 탁류 타일 재사용"});
        pet("홀로그램 · 돌격",4,100,n(2,1));break;
      case 1079:
        main(1);extra("동력 방출","out",4,90,n(2,1),{aoe:true,distance:3});
        pet("신바일러 · Elmo Drift",4,90,1,true);
        pet("신바일러 · Speedy Speed Doll",4,90,n(1,0),true);
        if(rich)pet("신바일러 · S 기어 추가타",4,60,1,true);
        break;
      case 1074:
        main(1);
        if(rich)extra("Critical Blast","basic",7,v>=3?200:150,1,{aoe:true});
        else main(0);
        break;
      case 1025:
        main(1);
        // Start at full index. The next action advances the buff clock and grants Extra Action.
        turn++;
        if(rich){main(2,1,{extraAction:true,dmg:20,...(v>=2?{el:4}:{})});turn++}
        main(3,1,{extraAction:!rich,dmg:rich&&v>=3?30:0});break;
      case 1044:
        main(1);
        if(rich){
          fixed(50,1);
          extra("긴급 지원 · 고유키 6","support",1,60,1,{requiresKey:10440906,rounds:d.actions[0].rounds});
        }
        // The ultimate grants an extra command. The prior skill can leave Overburn.
        turn++;main(3);main(2);
        break;
      case 1069:
        main(1,1,{ratio:d.actions[1].ratio*n(2,1)});main(3);
        pet("레인저 Mk.II · 파동",1,40,n(2,1),true,"out");break;
      case 1062:{
        const soldiers=Math.min(2,burn),rank=v>=6?2:1;
        main(1);main(2);fixed(50,1);
        main(3,1,rich?{ratio:d.actions[3].ratio+10*rank*soldiers,dmg:15*rank*soldiers,
          cr:5*rank*soldiers,cd:5*rank*soldiers}:{});
        extra("주석 병정 · 일제사격","support",1,(v>=1?120:100)+10*rank,n(soldiers,Math.min(1,soldiers)));break;
      }
      case 1048:{
        main(1);main(2);main(3,1,{dmg:v>=6?15:0});
        if(rich&&burn)fixed(50,1,false);
        extra("과열 연소 · 긴급 지원","support",1,60,n(burn&&v>=2?2:1,0));
        // One end-of-action detonation. Use allies' direct burn opportunities, never
        // count fixed add-ons, recursively detonate, or assume a second victim.
        const burnHits=opportunities(a=>a.el===1&&!a.fixed&&!a.requiresKey);
        const stacks=1+(v>=6?2:1)*burnHits;
        extra("그을음 · 행동 종료","out",1,(v>=6?10:7)*(v>=3?stacks:Math.min(12,stacks)),1,{aoe:false});
        break;
      }
      case 1052:
        main(1);extra("산성 추가 공격","active",3,60,1,{aoe:true});
        turn++;main(2);turn++;main(3,v>=3?n(2,1):1,{dmg:v>=3?50:0,down:v>=3?30:0});
        extra("부식 침투 · 행동 종료","out",3,12*n(acid?6:3,1),1,{aoe:true});
        break;
      case 1071:
        main(3);pet("큐티 · 산성 범위",3,100,n(2,1),true,"out");
        extra("원한 · 특수 지원","support",3,100,n(1,0),{aoe:true});break;
      case 1078:{
        // Battle start + non-damaging skill 2 + ultimate fund all three stages, even without a kill.
        b.flags.push("noHit");if(v>=1)b.buffAtk=30;
        const hunt=v>=4?4:0,boost=hunt*(v>=3?10:5),brand=v>=3?30:0;
        const tile=rich&&(ids.includes(1071)||ids.includes(1052))?1:0;
        b.buffDmg=hunt*5;
        main(3,1,{ratio:d.actions[3].ratio+boost});
        if(v>=6){
          // Single boss. Each extra skill is one cast with two instances of damage.
          extra("사냥 본능 Ⅰ","active",3,90+boost+30,2,{aoe:true,chain:true,markAfter:true});
          extra("사냥 본능 Ⅱ","active",3,170+boost+30,2,{aoe:true,chain:true,dmg:50+brand});
          extra("사냥 본능 Ⅲ","active",3,480+boost+30,2,{aoe:true,chain:true,dmg:100+brand,
            cd:5*tile,tileShred:14*tile});
        }
        turn++;main(1,v>=5?2:1,{ratio:d.actions[1].ratio+hunt*10});
        break;
      }
      case 1075:
        main(1);main(2,1,{ratio:d.actions[2].ratio+(rich&&other.length&&v>=4?40:0)});main(3,1,{dmg:v>=2&&(acid>=1||rf>=1)?50:0});
        extra("심판 · 행동 지원","support",3,v>=1?110:60,n(Math.min(other.length,v>=1?3:2),other.length?1:0));break;
      // The following profiles use the owned skill rows. Counts sample a boss rotation,
      // they are not a claim about the number of turns in the fight.
      case 1001: // 캐롤릭
        main(2,n(2,1));main(3,1,{cr:n(100,0)});
        if(rich){b.buffDmg=15;b.buffCd=20}
        break;
      case 1008: // 네메시스
        main(1);main(3);help(6,80,singleHits(1));
        if(rich&&singleHits(1)){b.flags.push("insight");b.buffDmg=10}
        break;
      case 1009: // 콜펜
        main(2);help(6,80,singleHits(v>=2?2:1));break;
      case 1013: // 레나. 이동 표식은 추가 공격으로 세지 않는다.
        main(1);main(2,n(1,0));main(3);break;
      case 1015: // 베프리
        main(1,n(1,0));main(2);main(3);
        if(rich){b.move=3;b.buffDmg=20;b.flags.push("echo")}
        break;
      case 1017: // 그로자
        main(1);main(3);react(6,80,n(2,1));break;
      case 1021: // 페리티아. 범위 명중 기회에 연동
        main(1);main(3);
        help(6,50,areaHits(v>=6?10:6),{aoe:true});
        if(rich)b.buffDmg=30;
        break;
      case 1022: // 샤크리. 과열 연소를 붙이는 아군과 자신의 액티브
        main(1);main(2);
        help(6,80,n(Math.min(3,1+burn),1),{requiresKey:10220904,name:"열 피드백 · 긴급 지원"});
        if(rich){b.buffCr=30;b.buffCd=6}
        break;
      case 1023: // 드셰브니
        main(1);main(2,1,{aoe:true});help(6,80,singleHits(2));
        if(rich)b.flags.push("insight");
        break;
      case 1024: // 치타
        main(1);main(2,n(1,0));help(6,80,singleHits(2));break;
      case 1026: // 나강. 이동 반응은 고정 보스에서 제외
        main(2,n(2,1));main(3,1,{cr:20});break;
      case 1027: // 경구
        main(1);main(2,n(0,1));help(6,90,singleHits(n(4,3)),{dmg:v>=3?10:0});
        b.buffDmg=20;break;
      case 1028: // 센타우레이시
        main(1);main(2,n(1,0),{aoe:true});help(6,80,singleHits(2));break;
      case 1029: // 사브리나. 결전기는 반격 태세
        main(1);main(2);react(6,80,n(2,1));
        if(rich)fixed(20,4);
        break;
      case 1032: // 대연
        main(1);main(3);intercept(6,150,n(1,0));break;
      case 1033: // 모신나강
        main(1);main(3,1,rich?{el:5,dmg:40}:{});
        help(6,80,n(Math.min(3,offTurn+Number(volt>0)),0));
        if(rich&&offTurn)b.flags.push("insight");
        break;
      case 1034: // 마키아토
        main(1);if(v>=1)main(1,1,{name:"냉정한 사격 · 2타",cr:n(100,0),cd:n(80,0)});
        intercept(2,90,n(2,1));b.buffCr=40;b.buffCd=-10;
        if(rich)b.flags.push("shield");
        break;
      case 1035: // 강우
        main(1);main(3);intercept(5,80,n(1,0));
        if(rich&&ids.some(x=>[1077,1029].includes(x)))fixed(30,5);
        break;
      case 1036: // 크세니아
        main(1);main(3);help(6,80,singleHits(v>=4?2:1));
        if(rich&&burn)extra("연소 버프 추가타","active",1,75,1,{rounds:d.actions[0].rounds});
        break;
      case 1037: // 울리드
        main(1);main(2,n(1,0));main(3);break;
      case 1038: // 리타라
        main(2,1,{down:30});main(3,1,rich?{ratio:95}:{});
        extra("방어 약화 · 행동 종료","out",6,v>=3?50:30,n(1,0),{aoe:true,down:30});
        break;
      case 1039: // 수오미
        main(1,1,{canCrit:false});
        extra("방어력 기반 추가타","active",2,50,1,{scale:"def",fixed:true,canCrit:false});
        extra("방어력 기반 결전기","ult",2,50,1,{scale:"def",aoe:true,fixed:true,canCrit:false});
        help(6,80,singleHits(2));break;
      case 1040: // 파파샤
        main(1,n(1,0));main(2,1,{cr:v>=2?100:0});main(3);
        pet("도시 수호자 · 지원",6,d.actions[5].ratio,n(3,1),false,"support",
          {cr:30,cd:20,dmg:n(30,0),ignore:n(30,0)});
        break;
      case 1041: // 롯타
        main(1,1,{aoe:true});main(3);
        help(6,50,n(ice?2:1,0),{aoe:true});break;
      case 1042: // 안도리스
        main(2);b.summonRate=50;pet("자동 포탑 · 충전 사격",5,100,n(2,1));break;
      case 1043: // 페이
        main(1,n(2,1));main(2);main(3);
        extra("토마호크 · 적 행동 종료","out",6,80,1,{distance:3});
        extra("도끼 회전","out",6,60,n(2,1),{aoe:true,distance:3});
        break;
      case 1045: // 비욜카
        main(1,n(1,0));main(2);main(3);break;
      case 1049: // 하프시
        main(2);main(3);
        extra("백신 프로그램 · 적 행동 전","out",3,20*n(3,1),1,{aoe:true});
        if(rich){b.buffAtk=9;b.buffCd=9}
        break;
      case 1050: // 조휘
        main(2);main(3);help(4,80,singleHits(1));break;
      case 1051: // 미슈티. 악몽의 아군 범위 지원은 해당 공격자에 귀속
        main(0);main(1);if(rich)b.flags.push("priorBasic");
        break;
      case 1053: // 페리
        main(1);main(2);
        extra("투자 3중첩 · 추가 일반 공격","basic",1,12*3,n(2,1),{scale:"initialHp"});
        break;
      case 1054: // 유희
        main(1,n(2,1));main(2);if(rich)b.buffAtk=1.5*other.length;
        break;
      case 1055: // 니키타. 소환물의 반격과 본체 결전기를 서로 다른 행동으로 처리
        main(1);main(2);main(3);b.summonRate=80;
        pet("쿨리치 · 반격",4,80,n(1,0),false,"counter");
        extra("쿨리치 반격 후 결전기","out",4,d.actions[3].ratio,n(1,0),{alsoUlt:true,rounds:d.actions[3].rounds});
        break;
      case 1056: // 리바
        main(1);main(2);main(3);
        extra("초전도 타격","active",5,n(70,50),1,{melee:true,distance:1});
        help(5,60,n(Math.min(v>=1?3:2,2+volt),1),{melee:true,rounds:"melee",distance:1});
        break;
      case 1057: // 로벨라
        main(0,1,rich?{el:2,cr:20}:{});main(3);
        if(rich&&other.length)extra("단결 · 아군 공격 후","out",2,30,Math.min(3,other.length+ice));
        extra("혹한 침투","out",2,150,n(other.length?1:0,0));break;
      case 1058: // 레이니. 원본과 모의체가 같은 종류의 대응 기술을 사용
        main(1);main(2,n(1,0));
        pet("모의체 · 공격 시뮬레이션",6,140,1,true);
        pet("모의체 · 연산 가속",6,120,n(1,0),true);
        break;
      case 1059: // 린드
        main(1);main(2);help(3,80,n(acid?2:1,0),{aoe:true});break;
      case 1060: // 파에투사
        main(1);main(3);help(3,v>=5?120:90,areaHits(3),{aoe:true,melee:true,distance:1});
        break;
      case 1061: // 바틸다
        main(0);main(3);b.summonRate=80;
        pet("공격 구조물 · 분해",6,100,n(2,1),false,"active",{scale:"def",distance:3});
        break;
      case 1063: // 웰로드. 일반 적의 체력 비례 피해는 보스전에서 제외
        main(1);main(2);main(3);b.buffCr=-100;
        extra("용의자 · 보스 고정 피해","out",3,180,n(2,1),{fixed:true,canCrit:false});break;
      case 1064: // 플로렌스
        main(3);pet("아리오스 · 정밀 마취",4,80,1);
        pet("아리오스 · 반격",4,80,n(2,1),false,"counter");break;
      case 1065: // 앨바. 지수 3 또는 2 소모 표본
        main(1);main(2,n(3,2));main(3,n(3,2));intercept(2,60,n(2,1));
        if(rich)b.buffCr=20;
        break;
      case 1066: // 보이마스티나
        main(1);main(3,1,{melee:true,distance:2});
        extra("전투 개시 · 늑대의 눈","out",6,d.actions[2].ratio,n(1,0));
        help(6,v>=1?150:100,Math.min(1,singleHits(1)),{aoe:true});
        help(6,v>=1?150:100,n(Math.min(1,singleHits(1)),0),{melee:true,distance:2,rounds:"melee"});
        if(v>=6)b.buffPen=125;
        break;
      case 1067: // 헬렌
        main(0,1,rich?{ratio:v>=6?300:180}:{});break;
      case 1068: // 사쿠라
        main(1);main(2);main(3);break;
      case 1070: // 샤이엔
        main(2);main(3,1,{cd:n(30,0)});
        extra("신중한 행동 · 적 행동 종료","out",6,n(180,120),n(2,1),{rounds:d.actions[0].rounds});
        break;
      case 1072: { // 류시. 장전 공격의 100%는 최대 체력의 20%에 대응
        const load={scale:"hp",loadAttack:true,down:30};
        main(0,1,load);main(1,1,load);main(3,1,load);
        pet("페가수스 · 개틀링",4,d.actions[5].ratio,n(3,1),false,"basic",load);
        break;
      }
      case 1073: // 섹스턴스
        main(1);main(2,n(2,1));main(3);
        extra("혈색 문장 · 아군 도검 공격","out",5,60,n(Math.min(1,blade),0),{melee:true,distance:1});
        break;
      case 1076: // 소프
        main(1);main(0,n(2,1),burn>=3?{el:1}:{});
        main(2,n(1,0));main(3,n(3,2));
        if(rich)extra("위상 타일 추가타","ult",2,50,1,{aoe:true});
        intercept(2,30,n(1,0));break;
      case 1080: // 아스테리아
        main(2,1,{aoe:true});main(3,1,{ignore:v>=6?200:0});
        extra("죄의 칼날 · 추가 공격","out",6,v>=6?100:80,n(2,1),
          {melee:true,distance:1,ignore:v>=6?50:0});
        break;
      default:throw Error("공격 구성 미등록 "+id);
    }
    if(b.actions.some(a=>a.summon))b.flags.push("summoned");
    if(rich){
      b.flags.push("fast","positive","repeat");
      if(id===1079){b.flags.push("creed");b.buffDmg=30;b.buffCr=15}
      if(id===1070)b.flags.push("mark");
      if(id===1047)b.flags.push("insight");
      if([1043,1051,1054,1060,1069,1071,1072,1074,1077,1079].includes(id))b.flags.push("noHit");
      if([1047,1054,1057,1071,1077].includes(id))b.flags.push("allySkill");
      if(id===1069&&burn)b.flags.push("trigger");
      if(b.actions.filter(a=>!a.summon&&!a.fixed&&a.el===1&&!a.requiresKey).reduce((x,a)=>x+a.count,0)>=3)b.flags.push("rapid");
      const teamBuffs=ids.filter(x=>[1023,1024,1039,1044,1047,1051,1054,1057,1069,1074].includes(x)).length;
      if(teamBuffs)b.flags.push("touched");
      if(teamBuffs>=2)b.flags.push("buffs");
      b.allyBuffs=[1023,1024,1039,1044,1047,1051,1054,1057,1069,1074].includes(id)?other.length:0;
      b.nearby=Math.min(other.length,2);
      if(ids.includes(1044))b.flags.push("burnUp");
      if(ids.includes(1047))b.flags.push("waterUp");
      if(id===1077&&hydro)b.flags.push("wet","echo");

      if(ids.includes(1047)||ids.includes(1069))b.flags.push("brand");
      if(id===1048&&burn)b.buffCr=30;
      if(id===1048&&v>=2)b.buffDmg=15;
      b.phaseHits=Math.min(3,b.actions.filter(a=>!a.fixed&&a.el===d.el).reduce((t,a)=>t+a.count,0));
    }
    return b;
  }
  function preset(id){return pattern(id,[id],true)}
  function scenarios(input,open){
    const ids=partyIds(input.team);
    const scene=rich=>{
      const state=structuredClone(input);
      for(const i of open)state.team[i]=pattern(ids[i],ids,rich);
      // Trigger opportunities come from the first pass of the actual party, including locked builds.
      const peers=state.team.slice();
      for(const i of open)state.team[i]=pattern(ids[i],ids,rich,peers);
      if(ids.includes(1051))for(const i of open)for(const a of state.team[i].actions)
        if(a.aoe&&a.mode==="support")a.el=3;
      state.enemy=B.foe();state.enemy.circle=input.enemy.circle;
      if(rich){
        const f=state.enemy.flags;
        f.push("hurt");
        const any=(...list)=>list.some(x=>ids.includes(x));
        if(any(1044,1062,1048))f.push("burn","burnStart","heat","burnTile");
        else if(any(1001,1022,1027,1068))f.push("burn","heat");
        if(any(1034,1041,1023,1057,1065,1076))f.push("freeze");
        if(any(1076,1023))f.push("iceTile");
        if(any(1013,1045,1042,1056,1073))f.push("volt");
        if(any(1045,1056))f.push("negative");
        if(any(1013,1056,1073))f.push("voltTile");
        if(any(1015,1043,1080))f.push("slow");
        if(any(1038,1080))f.push("armor");
        if(any(1052,1071,1078,1075,1049,1051,1059,1060,1063))f.push("acid");
        if(any(1052,1071,1078,1075,1063))f.push("acidTile");
        if(any(1047,1077,1029,1050,1055,1064))f.push("hydro");
        if(any(1047,1077,1029))f.push("enemyTile");
      }else{state.enemy.broken=false;state.enemy.down=30}
      return state;
    };
    return {main:scene(true),other:scene(false)};
  }
  const preferred={1047:[2,3,6],1077:[6,4,1],1025:[3,5,1],1048:[4,1,6],1069:[3,2,4],1062:[4,1,6],1078:[1,6,4],1079:[1,5,3],1044:[4,6,2],1070:[5,6,3],1052:[2,3,1]};
  function utility(k){
    const text=k.description;
    const pref=preferred[k.doll_id]?.indexOf(k.slot)??-1;
    if(pref>=0)return [100-pref,"단일 보스용 우선 후보"];
    if(/when .*?(dies|is killed)|kills? (its |an |the )?(enemy|main target)|after killing|after .*?dies|non-boss|at least [23] (enemy|targets)/i.test(text))return [-50,"다른 적 또는 처치 필요"];
    if(/only one enemy|only hits 1|only 1 target|large target|against boss/i.test(text))return [75,"단일 대상 조건"];
    if(/Defense Down|ignores? .*defense/i.test(text))return [70,"방어 관련 조건"];
    if(/support attack|emergency support|additional attack|extra action|counterattack|another attack/i.test(text))return [65,"추가 행동 후보"];
    if(/damage (dealt|multiplier)|increases? .*?damage|critical (rate|damage)|attack is increased|fixed damage/i.test(text))return [60,"공격 보조 후보"];
    if(/confectance|cooldown/i.test(text))return [50,"스킬 순환 보조"];
    if(/cleanses? \d+ buff|removes? \d+ buff/i.test(text))return [35,"적 버프 해제"];
    if(/healing|restores?|shield|lethal/i.test(text))return [30,"유지력 보조"];
    return [10,"보조 후보"];
  }
  // Freeze all equipped items. Only automatic attack samples are refreshed for the current party.
  function patternScenarios(input){
    const auto=input.team.flatMap((b,i)=>b.autoBuild&&!b.locked?[i]:[]);
    const scenes=scenarios(input,auto);
    for(const state of Object.values(scenes)){
      for(const i of auto){
        const old=input.team[i],b=state.team[i];
        for(const key of ["weapon","attachments","fixed","common","partySupports","panel","pow","hp","def","pct","hpp","defp","crit","cd","armBonus","imprint","stacks","previous","ultStacks","keyStacks"])
          if(old[key]!==undefined)b[key]=structuredClone(old[key]);
      }
    }
    return scenes;
  }
  async function remoldOnly(input,book,plans,progress=async()=>{}){
    B.validate(input,book);
    const {main,other}=patternScenarios(input);
    const opt=await B.optimize(main,book,plans,0,async x=>{
      await progress(x.phase+" · "+sim.dolls.get(main.team[x.i].id).name);
    },other);
    const checks=[main,other].map(state=>{
      const c=B.compile(state,book);return {before:c.run(plans).total,after:c.run(opt.next).total};
    });
    return {state:main,plans:opt.next,checks,trials:opt.tested,search:opt.search,only:true};
  }
  async function suggest(input,book,plans,progress=async()=>{}){
    B.validate(input,book);
    const open=input.team.map((b,i)=>b.locked?-1:i).filter(i=>i!==-1);
    if(!open.length)throw Error("추천할 인형을 추가하거나 세팅 고정을 해제하세요.");
    const {main,other}=scenarios(input,open),team=main.team;
    const refs=B.keyIndex(book);
    const units=B.compile(main,book).units(plans);
    const measures=[main,other].map(s=>B.compareEquipment(s,book,units));
    const anchors=measures.map(fn=>Math.max(1,fn()));
    const sync=()=>{for(const i of open){
      const b=team[i];
      Object.assign(other.team[i],{weapon:b.weapon,attachments:b.attachments,fixed:b.fixed,common:b.common});
    }};
    let count=0;
    function score(){
      sync();count++;
      return measures[0]()/anchors[0]+measures[1]()/anchors[1];
    }
    const reasons={};
    const used=(field,skip)=>new Set(team.flatMap((p,i)=>i===skip?[]:p[field]));
    await progress("고유키와 무기 비교");
    for(const i of open){
      const b=team[i],pool=book.records.filter(k=>k.doll_id===b.id&&k.slot);
      const ranked=pool.map(k=>{
        b.fixed=[k.skill_id];const val=score();b.fixed=[];
        const [prior,reason]=utility(k);
        return {k,val,prior,reason};
      });
      const flat=score();
      ranked.sort((x,y)=>y.val-x.val||y.prior-x.prior||x.k.slot-y.k.slot);
      for(const {k,val,reason} of ranked.slice(0,3)){
        b.fixed.push(k.skill_id);reasons[k.skill_id]=val>flat+1e-10?"비교 조건에서 효과 적용":reason;
      }
    }
    for(const scene of [main,other]){
      const supports=scene.team.reduce((s,b)=>s+b.actions.filter(a=>a.mode==="support"&&B.enabled(b,a)).reduce((t,a)=>t+a.count,0),0);
      for(const i of open)scene.team[i].partySupports=supports;
    }
    // Allocate contested weapons by team gain, then compare compatible alternatives with their passives.
    const weapons=[...B.weapons.values()];
    const free=new Set(open);
    while(free.size){
      let best=null;
      const blocked=used("weapon",-1);
      for(const i of free){
        const b=team[i];
        for(const w of weapons){
          if(blocked.has(w.instance_id)||w.weapon_category_id!==cat[b.id].type)continue;
          b.weapon=w.instance_id;const val=score();b.weapon=0;
          const affinity=Number(db.catalog.weps[w.template_id].d===b.id);
          if(!best||val>best.val||val===best.val&&affinity>best.affinity)best={i,val,affinity,id:w.instance_id};
        }
      }
      if(!best)break;
      team[best.i].weapon=best.id;free.delete(best.i);
    }
    await progress("무기 파츠 세트 비교");
    // Try the best loose pieces, then complete each possible three-piece set as a group.
    function attachmentsFor(i){
      const b=team[i];if(!b.weapon)return;
      const saved=b.attachments,baseline=score();
      const taken=used("attachments",i);
      const choices=[...B.mods.values()].filter(m=>m.weapon_category_id===cat[b.id].type&&!taken.has(m.instance_id));
      const mounts=[...new Set(choices.map(x=>x.mount_type_id))].sort((a,b)=>a-b);
      const ranked=choices.map(m=>{b.attachments=[m.instance_id];return {m,val:score()}}).sort((x,y)=>y.val-x.val);
      const pick=(mount,id)=>ranked.find(x=>x.m.mount_type_id===mount&&(!id||x.m.specific_set_effect_id===id))?.m.instance_id;
      b.attachments=mounts.map(m=>pick(m));
      let top=score(),ids=b.attachments;
      for(const set of db.inventory.attachment_set_definitions){
        const forced=mounts.map(m=>pick(m,set.id));
        if(forced.filter(Boolean).length<set.required_pieces)continue;
        b.attachments=forced.map((id,j)=>id||pick(mounts[j]));
        const val=score();if(val>top){top=val;ids=b.attachments}
      }
      b.attachments=ids;
      for(let j=0;j<mounts.length;j++){
        let chosen=ids[j];
        for(const m of choices)if(m.mount_type_id===mounts[j]){
          ids[j]=m.instance_id;const val=score();
          if(val>top){chosen=ids[j];top=val}
        }
        ids[j]=chosen;
      }
      if(saved.length===mounts.length&&baseline>=top-1e-10)b.attachments=saved;
    }
    open.forEach(attachmentsFor);
    // Keys with the same active stat lines produce the same score for a
    // given wearer. Keep all item IDs for allocation; compare one per class.
    // Rebuild equivalence after weapon/attachment changes. Imported effects
    // that alter activation conditions disable the inactive-line shortcut.
    function keyClasses(owners){
      sync();
      const scenes=[main,other].map(s=>B.compile(s,book));
      const fold=book.records.every(k=>k.slot||k.source==="reference");
      const groups=new Map();
      for(const i of owners){
        const map=new Map();
        for(const {k}of refs.byItem.values()){
          if(map.has(k.skill_id))continue;
          const effects=B.wornEffects(team[i],k).filter(e=>!fold||e.stat.startsWith("panel")||
            e.when.includes("higher")||scenes.some(c=>c.applies(e,i)));
          const key=effects.map(e=>[e.stat,e.value,e.when,e.scope,e.group]);
          map.set(k.skill_id,JSON.stringify(key));
        }
        groups.set(i,map);
      }
      return groups;
    }
    await progress("공용키와 탁본 배분");
    const classes=keyClasses(open);
    const allocated=used("common",-1);
    for(let n=0;n<open.length*3;n++){
      let best=null;
      const base=score();
      for(const i of open){
        const b=team[i];if(b.common.length>=3)continue;
        const seen=new Set(),taken=new Set(b.common.map(uid=>refs.byItem.get(uid).k.skill_id));
        for(const [uid,{k}] of refs.byItem){
          if(allocated.has(uid)||taken.has(k.skill_id))continue;
          const group=classes.get(i).get(k.skill_id);
          if(seen.has(group))continue;
          seen.add(group);
          b.common.push(uid);const val=score();b.common.pop();
          if(val>base+1e-10&&(!best||val>best.val))best={i,uid,val};
        }
      }
      if(!best)break;
      allocated.add(best.uid);team[best.i].common.push(best.uid);
      if(n%3===2)await progress("공용키와 탁본 배분");
    }
    await progress("파티원 간 장비와 공용키 교환");
    // Revisit contested inventory after all sets and keys are equipped.
    let incumbent=score();
    function trade(a,b,field,j=-1,k=-1) {
      const swap=()=>{if(j<0)[a[field],b[field]]=[b[field],a[field]];
        else [a[field][j],b[field][k]]=[b[field][k],a[field][j]]};
      swap();const val=score();if(val>incumbent+1e-10)incumbent=val;else swap();
    }
    function exchange(){
      for(let pass=0;pass<2;pass++){
      const start=incumbent;
      for(const i of open)for(const j of open)if(i<j){
        const a=team[i],b=team[j];
        if(a.weapon&&b.weapon&&cat[a.id].type===cat[b.id].type){
          trade(a,b,"weapon");trade(a,b,"attachments");
          for(const [k,x] of a.attachments.entries())for(const [l,y] of b.attachments.entries())
            if(B.mods.get(x).mount_type_id===B.mods.get(y).mount_type_id)trade(a,b,"attachments",k,l);
        }
        const kind=uid=>refs.byItem.get(uid).k.skill_id;
        for(const k of a.common.keys())for(const l of b.common.keys()){
          const x=a.common[k],y=b.common[l];
          if(a.common.some(t=>kind(t)===kind(y))||b.common.some(t=>kind(t)===kind(x)))continue;
          trade(a,b,"common",k,l);
        }
      }
      if(start===incumbent)break;
    }
    }
    function recheckWeapons(i){
      const b=team[i],taken=used("weapon",i);
      let best=b.weapon;
      for(const w of weapons){
        if(taken.has(w.instance_id)||w.weapon_category_id!==cat[b.id].type)continue;
        b.weapon=w.instance_id;const val=score();
        if(val>incumbent+1e-10){incumbent=val;best=b.weapon}
      }
      b.weapon=best;
    }
    function recheckKeys(i){
      const b=team[i],taken=used("common",i),kind=uid=>refs.byItem.get(uid).k.skill_id;
      const groups=keyClasses([i]).get(i);
      for(const j of b.common.keys()){
        let best=b.common[j];
        const seen=new Set([groups.get(kind(best))]);
        const kinds=new Set(b.common.filter((_,index)=>index!==j).map(kind));
        for(const [uid,{k}] of refs.byItem){
          const group=groups.get(k.skill_id);
          if(taken.has(uid)||kinds.has(k.skill_id)||seen.has(group))continue;
          seen.add(group);
          b.common[j]=uid;const val=score();
          if(val>incumbent+1e-10){incumbent=val;best=uid}
        }
        b.common[j]=best;
      }
    }
    exchange();
    open.forEach(recheckWeapons);
    sync();
    await progress("리몰딩 패턴 탐색");
    let opt=await B.optimize(main,book,plans,0,async x=>{
      await progress(x.phase+" · "+sim.dolls.get(team[x.i].id).name);
    },other);
    // Re-score unused alternatives with the actual six-slot builds, e.g. capped
    // crit, HP scaling, support count and non-stacking party effects.
    units.splice(0,units.length,...B.compile(main,book).units(opt.next));
    const beforeGear=incumbent=score();
    for(const i of open){
      await progress("배치 후 무기·파츠·공용키 재검토 · "+sim.dolls.get(team[i].id).name);
      recheckWeapons(i);
      attachmentsFor(i);
      incumbent=score();
      recheckKeys(i);
    }
    exchange();sync();
    if(incumbent>beforeGear+1e-10){
      await progress("최종 장비 기준 리몰딩 교환");
      const final=await B.optimize(main,book,opt.next,0,async x=>{if(x.phase)await progress(x.phase)},other,true);
      final.tested+=opt.tested;
      for(const metric of ["screened","probes","single","pair","transfer","beam"])
        final.search[metric]+=opt.search[metric];
      opt=final;
      opt.search.before=B.patternQuality(main,book,plans,other);
      opt.search.start=opt.search.before.points;
    }
    const check=[main,other].map(s=>{
      const c=B.compile(s,book);return {before:c.run(plans).total,after:c.run(opt.next).total};
    });
    return {state:main,plans:opt.next,reasons,checks:check,trials:count+opt.tested,search:opt.search};
  }
  return {suggest,preset,pattern,utility,scenarios,patternScenarios,remoldOnly};
}
if(typeof module!=="undefined")module.exports=createAdvisor;
