"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict");
const dir="편성검증_v5.1/",read=label=>JSON.parse(fs.readFileSync(dir+label+"비교.json","utf8"));
const before=read("수정전_고정"),fixed=read("수정후_고정"),fresh=read("수정후_재배치");
const fmt=n=>n.toFixed(4);
const log=["흙먼지 전선 · 서클 9-1 이상 · 티폰 단일 보스  |  하프시와 돌격소총 발동 검증","",
"v5.1에서 콜레다는 체르노보그 R1, 토로로는 금석주 R6, 페일린은 발트베스티에 R1을 추천합니다.",
"페일린은 두 무기가 비슷합니다. 안정 붕괴와 안정 유지에서 순서가 뒤집힙니다.",
"원본 게임 전투 로그와 대조한 결과가 아닙니다. 세 편성의 재고는 독립적입니다.","",
"1. 하프시 공용키","",
"착용자 본인이 디버프를 부여한 뒤 그 라운드 동안 피해 +10%. 최대 진화 능력치는 별도입니다.",
"v5는 인형 번호로 안정 붕괴 표본 전체에 효과를 주고 안정 유지에서는 일괄 제외했습니다.",
"v5.1은 피해 전후와 착용한 고유키를 확인합니다. 다른 인형의 디버프만으로는 발동하지 않습니다.",
"아래 발동 표시는 여러 타격을 묶은 행이 포함되므로 공격 횟수나 피해 점유율과 다릅니다.",""];
assert.deepEqual(fresh.map(r=>r.holder),["콜레다","추화","클루카이"]);
for(const [i,r] of fresh.entries()){
  const next=r.topKeys[1];
  assert.equal(r.topKeys[0].key,"하프시");
  assert(r.swap.every(x=>x.delta<=1e-10));
  assert(next.sc[2]>r.noHarpsyPassive[2]&&r.noHarpsyPassive[2]<r.orig[2]);
  log.push((i+1)+"조    "+before[i].holder+" → "+r.holder,
    ["콜레다 5번 고유키가 공격 전 방어 감소Ⅱ 부여. 신바일러에게 하프시 효과를 복제하지 않습니다.",
     "추화 4번 고유키가 액티브 공격 전 불덩이 부여. 고정 피해에는 일반 피해 증가가 적용되지 않습니다.",
     "클루카이 1번 고유키가 적 1기일 때 턴 시작에 부식 침투 부여."][i]);
  for(const [j,rows]of r.triggers.entries()){
    const labels=rows.map(([name,n,f,v])=>name+(n>1?" ×"+n:"")+(v?" ○":" ×"));
    log.push("  "+(j?"안정 유지":"안정 붕괴")+"    "+labels.join("  /  "));
  }
  log.push("  다음 후보는 "+next.key+". 하프시의 진화 능력치를 유지하고 피해 +10%만 끄면 이 후보가 앞섭니다.",
    "  사용 가능한 파티 내 맞교환 "+r.swap.length+"건 중 추천 점수가 더 높은 경우는 없습니다.","");
}
log.push("기존 2조의 벡터는 콜레다 탁본과 동점이었습니다. 안정 붕괴 표본의 첫 공격은 화상 계열 디버프만 있는 것으로 두고, 불덩이 부여가 피해 뒤에 일어나므로 하프시를 그 타격에는 적용하지 않았습니다.","",
"2. 무기만 바꾼 통제 비교","",
"각 표 안에서 다른 장비, 무기 파츠, 키와 리몰딩은 고정합니다. 1조는 두 총의 주인만 바꿉니다.",
"장비 추천에서 사용하는 상대 점수입니다. 같은 행 묶음 안에서만 비교하세요. 두 조건의 평균으로 정렬합니다.",
"첫 표는 보존한 v5 HTML에서 재실행한 결과입니다. 두 번째 표는 그때의 장비를 그대로 두고 규칙만 바꾼 결과입니다.",
"마지막 표는 v5.1에서 장비와 리몰딩을 함께 재추천한 후 다시 무기만 맞바꾼 결과입니다.","");
for(const [i,rows] of [before,fixed,fresh].entries()){
  log.push(["v5  기존 추천","v5.1  기존 세팅 고정","v5.1  재배치 후 고정"][i],"  안정 붕괴    안정 유지    평균        무기");
  for(const ix of [0,2]){
    for(const w of rows[ix].weapons.slice(0,2))log.push("  "+w.sc.map(fmt).join("      ")+"      "+(ix===0?"콜레다 / 토로로    ":"페일린    ")+w.name);
  }
  log.push("");
}
for(const r of fresh)for(const m of r.rematches){
  assert.equal(m.current,m.items[0].instance);
  assert.equal(m.items.length,31);
}
const [oldG,newG]=fresh[0].weapons,[cer,wal]=fresh[2].weapons;
assert(newG.sc[0]>oldG.sc[0]&&newG.sc[1]>oldG.sc[1]);
assert(cer.sc[0]>wal.sc[0]&&cer.sc[1]<wal.sc[1]&&cer.sc[2]<wal.sc[2]);
log.push("3. 발동 검증과 조건 변경","",
"콜레다와 토로로",
"  체르노보그의 관통이 본체와 소환물에 2턴간 유지되므로 콜레다의 동력 방출도 적용 대상입니다.",
"  토로로의 단일 공격은 체르노보그 장착 시 첫 공격 20%, 재행동 이후 관통Ⅱ 30%를 적용합니다.",
"  같은 계열 관통은 최댓값으로 계산합니다. 중첩을 허용하는 대안에서는 다음처럼 바뀝니다.",
"  v5 장비 고정 시 금석주/체르노보그 "+fmt(fixed[0].weapons[0].variants.sumPierce[2])+" 대 체르노보그/금석주 "+fmt(fixed[0].weapons[1].variants.sumPierce[2]),
"  재배치 후 금석주/체르노보그 "+fmt(oldG.variants.sumPierce[2])+" 대 체르노보그/금석주 "+fmt(newG.variants.sumPierce[2]),
"  금석주의 다음 지원 공격 보너스는 동력 방출과 토로로의 주력기에 적용하지 않습니다. 기본 피해 +20%는 적용합니다.","",
"페일린",
"  체르노보그의 탁류 피해 +20%와 콜레다 각인은 0입니다. 공격 보너스 15%, 치명피해 5%, 범위 관통 20%는 유효합니다.",
"  아군 실체 소환물 치명피해 5%는 바스티의 큐티에도 적용합니다.",
"  발트베스티에는 쫑긋 추격 후 산성 20%, 산성 범위 특성 10%를 기본으로 반영합니다.",
"  결전기 → 사냥 본능 Ⅰ → Ⅱ → Ⅲ → 다음 턴 세 번 물어뜯기 순으로 각인 제외 피해 보너스는 30 / 39 / 48 / 57 / 30%입니다.",
"  스킬 사용 시 산성 중첩을 먼저 올리고 각 2타를 한 번의 사용으로 셉니다. 발동 시점은 비교 가정입니다.",
"  사냥 본능 Ⅲ은 처치 없이 사용합니다. 처치 후 추가 연계와 파라데우스 전용 각인은 제외했습니다.",
"  아래는 재배치 후 일부 조건만 바꿔 보는 비교입니다. 다른 행동과 장비는 그대로 유지합니다.","");
for(const [code,label] of Object.entries({noOpener:"비피해 스킬 선행과 공격력 버프 제외",noTile:"사냥 본능 Ⅲ의 타일 보정 제외",noWeaponPierce:"체르노보그 관통 제외",noPetCrit:"체르노보그 아군 소환물 치명피해 제외"}))
  log.push("  "+label+"    체르노보그 "+fmt(cer.variants[code][2])+" / 발트베스티에 "+fmt(wal.variants[code][2]));
log.push("","세 인형 각각 다른 파티원이 쓰는 총을 제외한 후보 31개를 비교했고, 1조는 두 총의 맞교환도 확인했습니다.",
"최종 추천은 두 표본과 현재 보유 장비 기준입니다. 참고한 공개 자료와 생략한 조건은 전투계산.md에 있습니다.");
fs.writeFileSync(dir+"공용키와_무기_검증.txt","\uFEFF"+log.join("\r\n")+"\r\n");
console.log("Confirmed all three key placements, alternate keys, 93 weapon candidates and controlled pair swaps.");
