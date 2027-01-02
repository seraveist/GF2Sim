"use strict";
// Percentages use points throughout. Conditions are names, never executable expressions.
function battleRules() {
  const stats = {
    atk: "공격력",
    hp: "최대 체력",
    def: "방어력",
    cr: "치명률",
    cd: "치명피해",
    dmg: "피해",
    down: "방어 감소",
    ignore: "방어 무시",
    bonus: "추가 고정 피해(공격력)",
    fixed: "고정 피해 증가",
    weak: "중탄 약점",
    convert: "초기 체력 → 공격력",
    toHP: "초기 공격력 → 체력",
    panelAtk: "패널 공격 보너스",
    panelHp: "패널 체력 보너스",
    panelDef: "패널 방어 보너스",
    panelCr: "패널 치명률",
    panelCd: "패널 치명피해",
  };
  const elements = ["", "연소", "빙결", "산성", "탁류", "전도", "물리", "공명"];
  const flags = {
    fast: "이동력 ≥ 대상",
    burnStart: "턴 시작 시 연소 디버프 적 존재",
    higher: "적 현재 HP > 내 현재 HP",
    mark: "불스아이",
    large: "대형 적",
    burn: "연소 디버프",
    heat: "과열 연소",
    freeze: "빙결 디버프",
    acid: "산성 디버프",
    hydro: "탁류 디버프",
    volt: "전도 디버프",
    slow: "이동 디버프",
    armor: "방어 디버프",
    otherDebuff: "기타 디버프",
    low: "적 체력 50% 이하",
    hurt: "적 체력 100% 미만",
    fresh: "적 체력 100%",
    over: "불덩이",
    stationary: "적 이동 불가",
    defZero: "적 방어력 0 이하",
    ice: "냉기",
    enemyShield: "적 보호막",
    frigid: "결빙",
    stun: "마비",
    enemyTile: "적 탁류 타일",
    acidTile: "적 산성 타일",
    burnTile: "적 연소 타일",
    iceTile: "적 빙결 타일",
    voltTile: "적 전도 타일",
    hpThreshold: "착용자 체력 조건",
    targetThreshold: "대상 체력 조건",
    distanceProc: "재련별 이동 조건",
    exposed: "대상 안정 붕괴 또는 최대",
    fullStability: "착용자 안정 최대",
    noEnemyBuff: "대상 버프 없음",
    coagulation: "응고",
    immobilized: "결빙",
    costSkill: "리몰딩 지수 소모",
    freeSkill: "기초 스킬",
    actAgain: "재행동",
    healed: "치료받음",
    extraMove: "추가 이동 보유",
    mobileReserve: "잔여 이동력 3 초과",
    guardedProc: "엄호 부여 누적 충족",
    granted: "아군에게 버프 부여",
    attackGranted: "아군에게 공격 버프 부여",
    alone: "적 주변에 다른 적 없음",
    lessHP: "적의 HP 비율이 더 낮음",
    lowerStability: "적 안정 지수가 더 낮음",
    strongDef: "내 방어력이 더 높음",
    negative: "음전하 적",
    repeat: "같은 적 재공격",
    summoned: "실체 소환물 존재",
    healthy: "내 체력 최대",
    half: "내 체력 50% 이하",
    positive: "내 안정 지수 양수",
    steady: "안정 지수 10 초과",
    shield: "내 보호막",
    buffs: "버프 2개 이상",
    burnUp: "연소계 버프",
    waterUp: "탁류계 버프",
    insight: "통찰",
    charge: "양전하",
    clean: "정화 후 버프",
    full: "지수 최대",
    notFull: "지수 최대 미만",
    empty: "지수 0 도달",
    applied: "착용자가 직접 디버프 부여 후 (1라운드)",
    touched: "버프 수령",
    priorBasic: "일반공격 후",
    noHit: "피해 없는 스킬 후",
    allySkill: "아군에게 스킬 사용 후",
    first: "다음 공격 조건 충족",
    rapid: "전 턴 연소 피해 3회 이상",
    third: "3단계 타일 위",
    wet: "본체 탁류 타일",
    hasSpace: "3칸 내 다른 아군 없음",
    priorShield: "동상 보호막",
    guarded: "엄호 버프",
    creed: "신조 · 시작 3턴 효과",
    gear: "크립터 S 또는 S+ 기어",
    pierce: "관통 버프 유지",
    echo: "해당 고유키의 특수 조건 충족",
    trigger: "무기 발동 조건 충족",
    brand: "아군 표식 조건 충족",
    moving: "이동함",
    moved4: "4칸 이상 이동",
    moved7: "7칸 이상 이동",
    cover: "적 근처 엄폐",
    broken: "안정 붕괴",
    boss: "보스",
    melee: "근접 피해",
    ammo: "탄종 피해",
    selfCover: "엄폐 상태",
    phaseDebuff: "위상 디버프",
    debuff: "적 디버프",
    active: "액티브 공격",
    skill: "액티브 스킬",
    basic: "일반공격",
    ult: "결전기",
    out: "턴 외",
    support: "지원 공격",
    counter: "반격",
    ambush: "매복",
    aoe: "범위",
    single: "단일",
    multi: "2기 이상 명중",
    one: "1기 명중",
    near: "3칸 이내",
    far: "5칸 밖",
    long: "6칸 밖",
    phase: "위상 피해",
    still: "이동 안 함",
    pair: "RF 또는 산성 인형 2기 이상",
    notBoss: "일반 적",
    open: "근처 엄폐 없음",
    self: "본체",
    summon: "실체 소환물 공격",
    always: "항상",
  };
  for (let i = 1; i <= 7; i++) flags["e" + i] = elements[i] + " 피해";
  const eff = (stat, value, when = "always", scope = "self", group = "") => ({
    stat,
    value,
    when,
    scope,
    group,
  });
  const dmg = (v, c, s, g) => eff("dmg", v, c, s, g),
    atk = (v, c, s, g) => eff("atk", v, c, s, g),
    cd = (v, c, s, g) => eff("cd", v, c, s, g),
    cr = (v, c, s, g) => eff("cr", v, c, s, g);
  const pen = (v, c, s) => eff("ignore", v, c, s),
    fixed = (v, c) => eff("bonus", v, c);
  // Common-key effects live in reference.json and are normalized by account.js.
  function weaponEffects(w, b) {
    const id = w.template_id,
      rank = w.rank_display,
      r = rank - 1,
      full = 15 + 3 * r,
      half = 5 + r,
      n = b.stacks,
      step = 10 + (rank - 1) * 2;
    const all = "party";
    const at = (...values) => values[r];
    switch (id) {
      case 10001:
        return [dmg(full, "hpThreshold")];
      case 10002:
        return [pen((4 + rank) * Math.min(5, b.move))];
      case 10003:
        return [dmg(15 + 3 * (rank - 1), "alone")];
      case 10004:
        return [dmg(Math.min(full, b.nearby * (rank === 6 ? 15 : 4 + rank)))];
      case 10005:
        return [dmg(full, "fresh|lessHP")];
      case 10006:
        return [dmg(15 + 3 * (rank - 1), "still")];
      case 10007:
        return [dmg(15 + 3 * (rank - 1), "exposed")];
      case 10233:
        return [
          dmg(step, "insight"),
          dmg(half, "e2+active+freeze", all),
          dmg(half, "e2+active+freeze+frigid", all),
        ];
      case 10333:
        return [dmg(step, "phase"), dmg(step, "e5")];
      case 10343:
        return [dmg(step, "e2"), dmg(step, "active+trigger")];
      case 10362:
        return [dmg(5 + 2 * r, "granted+skill"), dmg(5, "attackGranted+skill")];
      case 10373:
        return [fixed(step, "active+hurt"), cd(20, "lessHP")];
      case 10393:
        return [dmg(step, "e2", all)];
      case 10403:
        return [...(b.id === 1040 ? [dmg(full, "single", "summon")] : []), cr(10 * Math.min(n, 3), "active")];
      case 10423:
        return [dmg(10, "e5", all), dmg(2 * step, "charge+e5", "both")];
      case 10433:
        return [dmg(step, "e6"), dmg(step, "near")];
      case 10443:
        return [dmg(step, "burn", all), dmg(step, "burn+e1", all), dmg(5, "heat+single+support", all)];
      case 10473:
        return [
          dmg(5, "e4", all),
          eff("hp", 15 + 5 * r),
          // Active heals apply attack II only to healed targets in effects.js.
        ];
      case 10483:
        return [dmg(10 + r + Math.min(5, n) * (2 + r), "e1")];
      case 10493:
        return [dmg(25 + 3 * r, "e3"), cd(5 + 2 * r, "allySkill")];
      case 10513:
        return [dmg(15 + 4 * r, "priorBasic+e3"), dmg(10, "e3", all)];
      case 10523:
        return [dmg(15 + 2 * r, "aoe"), dmg((step / 5) * Math.min(n, 5))];
      case 10543:
        return [pen(10, "active+e6", all), pen(4 * Math.min(5 + r, n), "active+e6")];
      case 10603:
        return [dmg(full, "e3"), cd(full, "noHit")];
      case 10613:
        return [dmg(10, "armor", all), dmg(full, "always", "summon")];
      case 10623:
        return [dmg(full, "e1"), dmg(10 + r, "rapid+e1")];
      case 10643:
        return [dmg(10, "summon", all), dmg(step, "hydro+e4", all), dmg(step, "hydro+e4+counter", all)];
      case 10653:
        return [cd(step, "e2", all), dmg(step, "shield+e2", all)];
      case 10663:
        return [dmg(step, "e6"), pen(20 + 5 * r, "e6")];
      case 10693:
        return [dmg(5, "e1", all), dmg(20 + 5 * r, "e1+trigger"), atk(15, "burnUp", all, "attackUpII")];
      case 10733:
        return [cd(step, "e5|melee", all), dmg(step, "e5|melee", all)];
      case 10743:
        return [dmg(2 * step, "active"), atk(step, "noHit")];
      case 10753:
        return [dmg(2 * step, "e3"), cd(10, "support")];
      case 10783:
        return [
          dmg(20 + 4 * (rank - 1), "e3+noHit"),
          dmg((5 + 3 * (rank - 1)) * Math.min(n, 3), "e3"),
          dmg(4 * Math.min(4, b.previous), "skill"),
        ];
      case 10793:
        return [
          dmg(20 + 5 * (rank - 1), "e4", "both"),
          eff("ignore", 20, "pierce", "both", "piercing"),
          cd(5, "summon", all),
        ];
      case 11016:
        return [fixed(at(10, 15, 15, 20, 20, 20), "skill"), dmg(at(10, 10, 15, 15, 20, 20), "slow")];
      case 11020:
        return [
          dmg(at(10, 15, 20, 20, 20, 20), "skill+trigger"),
          dmg(at(10, 10, 10, 15, 20, 20), "skill+aoe+trigger"),
        ];
      case 11038:
        return [dmg((rank === 1 ? 4 : 5) * Math.min(at(5, 5, 6, 7, 8, 8), n), "skill")];
      case 11044:
        return [
          dmg(at(10, 10, 15, 20, 20, 20)),
          dmg(Math.min(n, at(2, 2, 3, 3, 4, 4)) * at(10, 15, 15, 15, 20, 20), "support"),
        ];
      case 11047:
        return [dmg(Math.min(40, 20 + 5 * r), "steady")];
      case 11049:
        return [dmg(rank < 4 ? 5 : 10, "skill+applied"), dmg(half, "skill+applied+armor")];
      case 11053:
        return [
          dmg(at(5, 7.5, 10, 10, 10, 10) * Math.min(2, Math.floor(b.move / at(3, 3, 3, 2, 2, 1)))),
          cd(at(10, 10, 10, 10, 15, 20), "open"),
        ];
      case 10382:
        return [dmg(5 + 2 * r, "mobileReserve+active"), dmg(5, "mobileReserve+active+debuff")];
      case 10412:
        return [dmg(Math.min(at(10, 12, 16, 20, 20, 20), at(2, 3, 4, 5, 10, 10) * n))];
      case 10442:
        return [dmg(half, "debuff"), dmg(half, "burn")];
      case 10452:
      case 10512:
        return [dmg(half * Math.min(n, 2))];
      case 10582:
        return [dmg(step, "always", "summon")];
      case 10662:
        return [pen(20 + 2 * r, "e6+active")];
      case 10732:
        return [dmg(half, "e5"), dmg(half, "melee")];
      case 10792:
        return [dmg(step, "waterUp", "both")];
      case 11021:
        return [dmg(half)];
      case 11046:
        return [dmg(rank === 6 ? 10 : 5, "skill+healed"), dmg(half, "skill+healed+hpThreshold")];
      case 10631:
      case 10671:
      case 11045:
      case 11015:
        return [];
    }
    const cond = {
      10232: "iceTile",
      10332: "phaseDebuff",
      10342: "out+hpThreshold",
      10372: "open",
      10402: "large+single",
      10422: "negative",
      10432: "armor",
      10482: "burn",
      10492: "out+e3",
      10522: "active+multi",
      10542: "active+e6",
      10562: "voltTile",
      10572: "out+e2",
      10592: "acid",
      10602: "e3+ult",
      10622: "active+e1",
      10652: "shield",
      10742: "basic",
      10782: "acidTile",
      10802: "ammo",
      11007: "distanceProc",
      11026: "trigger+skill",
      11031: "trigger+skill+single",
      11037: "actAgain+skill+single",
      11040: "granted+skill",
      11043: "touched",
      11052: "extraMove",
      11055: "targetThreshold",
    };
    if (id === 11023) return [dmg(at(10, 12, 15, 18, 20, 20), "guardedProc+skill")];
    if (cond[id]) return [dmg(step, cond[id])];
    if (w.rarity_raw === 3) return [dmg(rank)];
    throw Error("미지원 무기 " + w.name);
  }

  function sets(s, b) {
    const cond = {
      2: "open+single|cover+aoe",
      3: "phaseDebuff",
      7: "e6",
      8: "e1",
      9: "e2",
      10: "e3",
      11: "e5",
      12: "e4",
      13: "out",
    };
    if (s === 1) return [dmg(5 * (1 + Math.min(4, b.ultStacks)), "ult")];
    if (s === 15) return [dmg(12), dmg(24, "melee")];
    if (s === 16) return [dmg(20, "summoned|summon", "both")];
    return cond[s] ? [dmg({ 2: 10, 3: 15, 13: 25 }[s] || 20, cond[s])] : [];
  }
  const stages = {
    10: [dmg(10, "broken")],
    20: [dmg(12, "one")],
    30: [dmg(12, "far")],
    40: [dmg(12, "multi")],
    50: [dmg(10, "low")],
    60: [dmg(12, "near")],
    130: [eff("hp", 12, "positive")],
    150: [dmg(12, "positive")],
    10010: [dmg(8, "always", "summon")],
    10020: [dmg(5, "support")],
    10030: [dmg(5, "armor")],
    10040: [dmg(5, "freeze")],
    10050: [dmg(5, "burn")],
    10060: [dmg(5, "acid")],
    10070: [dmg(5, "volt")],
    10080: [dmg(5, "hydro")],
    10090: [dmg(8, "ambush")],
    10110: [dmg(5, "followup")],
    10120: [cd(5, "followup")],
    10130: [dmg(5, "slow")],
    10300: [dmg(3, "half")],
    10310: [dmg(5, "shield")],
    10340: [dmg(8, "melee")],
    10350: [dmg(5, "still")],
    10360: [dmg(8, "active")],
    10370: [dmg(8, "enemyTile")],
    20010: [atk(8)],
    20020: [eff("hp", 8)],
    20030: [atk(4), eff("hp", 4)],
    20050: [dmg(5, "e2")],
    20060: [dmg(5, "e1")],
    20070: [dmg(5, "e3")],
    20080: [dmg(5, "e5")],
    20090: [dmg(5, "e4")],
    20100: [dmg(5, "e6")],
    20110: [eff("def", 8)],
    20120: [dmg(5, "phase")],
  };
  const gr = {
    11001: ["hp"],
    11002: ["def"],
    12001: ["cd"],
    12002: ["cd", "boss"],
    12003: ["cd", "single"],
    12004: ["cd", "aoe"],
    13001: ["atk", "always", "party"],
    13002: ["hp", "always", "party"],
    13004: ["atk"],
    14001: ["atk"],
    14002: ["dmg", "boss"],
    14003: ["dmg", "single"],
    14004: ["dmg", "aoe"],
    22007: ["cd", "active"],
    22008: ["cd", "out"],
    22010: ["dmg", "near"],
    23007: ["convert"],
    23008: ["toHP"],
    23011: ["atk", "clean"],
    24007: ["dmg", "active"],
    24008: ["dmg", "out"],
    24009: ["dmg", "broken"],
    24010: ["dmg", "long"],
    24011: ["cr"],
  };
  for (let i = 1; i <= 6; i++) {
    gr[22000 + i] = ["cd", "e" + i];
    gr[23000 + i] = ["dmg", "e" + i, "party"];
    gr[24000 + i] = ["dmg", "e" + i];
  }
  const fixedStack = {
    10231: ["cr", 5, 6, "echo"],
    10244: ["atk", 3, 5],
    10323: ["cr", 10, 10],
    10436: ["atk", 4, 5],
    10525: ["dmg", 10, 9, "ult"],
    10654: ["atk", 3, 6],
    10686: ["atk", 4, 5],
    10722: ["cr", 5, 12],
    10796: ["atk", 4, 5, "gear", "summon"],
    10805: ["dmg", 5, 6, "echo"],
  };
  return { stats, elements, flags, eff, weaponEffects, sets, stages, gr, fixedStack };
}
if (typeof module !== "undefined") module.exports = battleRules;
