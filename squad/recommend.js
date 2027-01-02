"use strict";
// Compare full parties. The two snapshots share the same inventory and core levels.
function createAdvisor(db, sim, B, R) {
  const cat = db.catalog.data;
  // Counts are sampling weights for this boss, never a guaranteed turn sequence.
  // Each skill's direct coefficient has already been selected at the owned fortification.
  const partyIds = (team) => team.map((b) => b.id);
  function pattern(id, ids, rich, peers = null) {
    const b = B.member(id),
      d = cat[id],
      v = sim.dolls.get(id).fortification;
    const other = ids.filter((x) => x !== id),
      allies = (el) => other.filter((x) => cat[x].el === el).length;
    const hydro = allies(4),
      burn = allies(1),
      acid = allies(3),
      rf = other.filter((x) => cat[x].type === 3).length;
    const n = (more, less) => (rich ? more : less);
    const dist = d.type === 7 ? 1 : d.type === 3 ? 7 : 4;
    b.autoBuild = true;
    b.actions = [];
    let turn = 0;
    function main(i, count = 1, over = {}) {
      if (count > 0 && d.actions[i]?.ratio)
        b.actions.push({ ...B.action(id, i), skillIndex: i, turn, distance: dist, count, ...over });
    }
    function extra(name, mode, el, ratio, count = 1, opts = {}) {
      if (count > 0 && ratio)
        b.actions.push({
          ...B.action(id),
          name,
          mode,
          el,
          ratio,
          count,
          turn,
          distance: dist,
          rounds: "none",
          melee: false,
          ...opts,
        });
    }
    const pet = (name, el, ratio, count, aoe = false, mode = "active", opts = {}) =>
      extra(name, mode, el, ratio, count, { summon: true, aoe, ...opts });
    const fixed = (ratio, el, aoe = true) =>
      extra("추가 고정 피해", "active", el, ratio, 1, { fixed: true, canCrit: false, aoe });
    const ice = allies(2),
      volt = allies(5),
      blade = other.filter((x) => cat[x].type === 7).length;
    const incoming =
      peers?.filter((x) => x.id !== id).flatMap((x) => x.actions.filter((a) => !a.fixed && !a.requiresKey)) ||
      other.flatMap((x) =>
        cat[x].actions
          .filter((s) => s.ratio && ["Active", "Ultimate"].includes(s.kind))
          .map((s) => ({ el: s.el, aoe: s.tags.some((t) => /^aoe$/i.test(t)), count: 1, mode: "active" })),
      );
    const active = (a) => ["basic", "active", "ult"].includes(a.mode);
    const opportunities = (ok) => incoming.reduce((t, a) => t + (ok(a) ? a.count : 0), 0);
    const singleHits = (cap) =>
      Math.min(
        cap,
        opportunities((a) => active(a) && !a.aoe),
        n(cap, 1),
      );
    const areaHits = (cap) =>
      Math.min(
        cap,
        opportunities((a) => active(a) && a.aoe),
        n(cap, 1),
      );
    const offTurn = opportunities((a) => !active(a));
    const help = (el, ratio, count, opts = {}) =>
      extra("행동 지원", "support", el, ratio, count, {
        rounds: d.actions[0].rounds,
        melee: d.type === 7,
        ...opts,
      });
    const intercept = (el, ratio, count) =>
      extra("요격", "ambush", el, ratio, count, { rounds: d.actions[0].rounds });
    switch (id) {
      case 1047: {
        main(1);
        turn++;
        main(3);
        const cap = v >= 6 ? 4 : 2,
          ratio = v >= 6 ? 40 : 20;
        const count =
          v < 3 || !hydro ? 0 : Math.min(cap, n(hydro + Number(ids.includes(1025) || ids.includes(1077)), 1));
        extra("타리스 · 행동 지원", "support", 4, ratio, count, { scale: "hp" });
        break;
      }
      case 1077:
        main(2);
        if (rich && hydro) main(2, 1, { dmg: 30, name: "Air Dash · 탁류 타일 재사용" });
        pet("홀로그램 · 돌격", 4, 100, n(2, 1));
        break;
      case 1079:
        main(1);
        extra("동력 방출", "out", 4, 90, n(2, 1), { aoe: true, distance: 3 });
        pet("신바일러 · Elmo Drift", 4, 90, 1, true);
        pet("신바일러 · Speedy Speed Doll", 4, 90, n(1, 0), true);
        if (rich) pet("신바일러 · S 기어 추가타", 4, 60, 1, true);
        break;
      case 1074:
        main(1);
        if (rich) extra("Critical Blast", "basic", 7, v >= 3 ? 200 : 150, 1, { aoe: true });
        else main(0);
        break;
      case 1025:
        main(1);
        // Start at full index. The next action advances the buff clock and grants Extra Action.
        turn++;
        if (rich) {
          main(2, 1, { extraAction: true, dmg: 20, ...(v >= 2 ? { el: 4 } : {}) });
          turn++;
        }
        main(3, 1, { extraAction: !rich, dmg: rich && v >= 3 ? 30 : 0 });
        break;
      case 1044:
        main(1);
        if (rich) {
          fixed(50, 1);
          extra("긴급 지원 · 고유키 6", "support", 1, 60, 1, {
            requiresKey: 10440906,
            rounds: d.actions[0].rounds,
          });
        }
        // The ultimate grants an extra command. The prior skill can leave Overburn.
        turn++;
        main(3);
        main(2);
        break;
      case 1069:
        main(1, 1, { ratio: d.actions[1].ratio * n(2, 1) });
        main(3);
        pet("레인저 Mk.II · 파동", 1, 40, n(2, 1), true, "out");
        break;
      case 1062: {
        const soldiers = Math.min(2, burn),
          rank = v >= 6 ? 2 : 1;
        main(1);
        main(2);
        fixed(50, 1);
        main(
          3,
          1,
          rich
            ? {
                ratio: d.actions[3].ratio + 10 * rank * soldiers,
                dmg: 15 * rank * soldiers,
                cr: 5 * rank * soldiers,
                cd: 5 * rank * soldiers,
              }
            : {},
        );
        extra(
          "주석 병정 · 일제사격",
          "support",
          1,
          (v >= 1 ? 120 : 100) + 10 * rank,
          n(soldiers, Math.min(1, soldiers)),
        );
        break;
      }
      case 1048: {
        main(1);
        main(2);
        main(3, 1, { dmg: v >= 6 ? 15 : 0 });
        if (rich && burn) fixed(50, 1, false);
        extra("과열 연소 · 긴급 지원", "support", 1, 60, n(burn && v >= 2 ? 2 : 1, 0));
        // One end-of-action detonation. Use allies' direct burn opportunities, never
        // count fixed add-ons, recursively detonate, or assume a second victim.
        const burnHits = opportunities((a) => a.el === 1 && !a.fixed && !a.requiresKey);
        const stacks = 1 + (v >= 6 ? 2 : 1) * burnHits;
        extra(
          "그을음 · 행동 종료",
          "out",
          1,
          (v >= 6 ? 10 : 7) * (v >= 3 ? stacks : Math.min(12, stacks)),
          1,
          { aoe: false },
        );
        break;
      }
      case 1052:
        main(1);
        extra("산성 추가 공격", "active", 3, 60, 1, { aoe: true });
        turn++;
        main(2);
        turn++;
        main(3, v >= 3 ? n(2, 1) : 1, { dmg: v >= 3 ? 50 : 0, down: v >= 3 ? 30 : 0 });
        extra("부식 침투 · 행동 종료", "out", 3, 12 * n(acid ? 6 : 3, 1), 1, { aoe: true });
        break;
      case 1071:
        main(3);
        pet("큐티 · 산성 범위", 3, 100, n(2, 1), true, "out");
        extra("원한 · 특수 지원", "support", 3, 100, n(1, 0), { aoe: true });
        break;
      case 1078: {
        // Battle start + non-damaging skill 2 + ultimate fund all three stages, even without a kill.
        b.flags.push("noHit");
        if (v >= 1) b.buffAtk = 30;
        const hunt = v >= 4 ? 4 : 0,
          boost = hunt * (v >= 3 ? 10 : 5),
          brand = v >= 3 ? 30 : 0;
        const tile = rich && (ids.includes(1071) || ids.includes(1052)) ? 1 : 0;
        b.buffDmg = hunt * 5;
        main(3, 1, { ratio: d.actions[3].ratio + boost });
        if (v >= 6) {
          // Single boss. Each extra skill is one cast with two instances of damage.
          extra("사냥 본능 Ⅰ", "active", 3, 90 + boost + 30, 2, { aoe: true, chain: true, markAfter: true });
          extra("사냥 본능 Ⅱ", "active", 3, 170 + boost + 30, 2, { aoe: true, chain: true, dmg: 50 + brand });
          extra("사냥 본능 Ⅲ", "active", 3, 480 + boost + 30, 2, {
            aoe: true,
            chain: true,
            dmg: 100 + brand,
            cd: 5 * tile,
            tileShred: 14 * tile,
          });
        }
        turn++;
        main(1, v >= 5 ? 2 : 1, { ratio: d.actions[1].ratio + hunt * 10 });
        break;
      }
      case 1075:
        main(1);
        main(2, 1, { ratio: d.actions[2].ratio + (rich && other.length && v >= 4 ? 40 : 0) });
        main(3, 1, { dmg: v >= 2 && (acid >= 1 || rf >= 1) ? 50 : 0 });
        extra(
          "심판 · 행동 지원",
          "support",
          3,
          v >= 1 ? 110 : 60,
          n(Math.min(other.length, v >= 1 ? 3 : 2), other.length ? 1 : 0),
        );
        break;
      // The following profiles use the owned skill rows. Counts sample a boss rotation,
      // they are not a claim about the number of turns in the fight.
      case 1001: // 캐롤릭
        main(2, n(2, 1));
        main(3, 1, { cr: n(100, 0) });
        if (rich) {
          b.buffDmg = 15;
          b.buffCd = 20;
        }
        break;
      case 1008: // 네메시스
        main(1);
        main(3);
        help(6, 80, singleHits(1));
        if (rich && singleHits(1)) {
          b.flags.push("insight");
          b.buffDmg = 10;
        }
        break;
      case 1009: // 콜펜
        main(2);
        help(6, 80, singleHits(v >= 2 ? 2 : 1));
        break;
      case 1013: // 레나. 이동 표식은 추가 공격으로 세지 않는다.
        main(1);
        main(2, n(1, 0));
        main(3);
        break;
      case 1015: // 베프리
        main(1, n(1, 0));
        main(2);
        main(3);
        b.move = 0;
        break;
      case 1017: // 그로자
        main(1);
        main(3);
        break;
      case 1021: // 페리티아. 범위 명중 기회에 연동
        main(1);
        main(3);
        help(6, 50, areaHits(v >= 6 ? 10 : 6), { aoe: true });
        if (rich) b.buffDmg = 30;
        break;
      case 1022: // 샤크리. 과열 연소를 붙이는 아군과 자신의 액티브
        main(1);
        main(2);
        help(6, 80, n(Math.min(3, 1 + burn), 1), { requiresKey: 10220904, name: "열 피드백 · 긴급 지원" });
        if (rich) {
          b.buffCr = 30;
          b.buffCd = 6;
        }
        break;
      case 1023: // 드셰브니
        main(1);
        main(2, 1, { aoe: true });
        help(6, 80, singleHits(2));
        if (rich) b.flags.push("insight");
        break;
      case 1024: // 치타
        main(1);
        main(2, n(1, 0));
        help(6, 80, singleHits(2));
        break;
      case 1026: // 나강. 이동 반응은 고정 보스에서 제외
        main(2, n(2, 1));
        main(3, 1, { cr: 20 });
        break;
      case 1027: // 경구
        main(1);
        main(2, n(0, 1));
        help(6, 90, singleHits(n(4, 3)), { dmg: v >= 3 ? 10 : 0 });
        b.buffDmg = 20;
        break;
      case 1028: // 센타우레이시
        main(1);
        main(2, n(1, 0), { aoe: true });
        help(6, 80, singleHits(2));
        break;
      case 1029: // 사브리나
        main(1);
        main(2);
        if (rich) fixed(20, 4);
        break;
      case 1032: // 대연
        main(1);
        main(3);
        intercept(6, 150, n(1, 0));
        break;
      case 1033: // 모신나강
        main(1);
        main(3, 1, rich ? { el: 5, dmg: 40 } : {});
        help(6, 80, n(Math.min(3, offTurn + Number(volt > 0)), 0));
        if (rich && offTurn) b.flags.push("insight");
        break;
      case 1034: // 마키아토
        main(1);
        if (v >= 1) main(1, 1, { name: "냉정한 사격 · 2타", cr: n(100, 0), cd: n(80, 0) });
        intercept(2, 90, n(2, 1));
        b.buffCr = 40;
        b.buffCd = -10;
        if (rich) b.flags.push("shield");
        break;
      case 1035: // 강우
        main(1);
        main(3);
        intercept(5, 80, n(1, 0));
        if (rich && ids.some((x) => [1077, 1029].includes(x))) fixed(30, 5);
        break;
      case 1036: // 크세니아
        main(1);
        main(3);
        help(6, 80, singleHits(v >= 4 ? 2 : 1));
        if (rich && burn) extra("연소 버프 추가타", "active", 1, 75, 1, { rounds: d.actions[0].rounds });
        break;
      case 1037: // 울리드
        main(1);
        main(2, n(1, 0));
        main(3);
        break;
      case 1038: // 리타라
        main(2, 1, { down: 30 });
        main(3, 1, rich ? { ratio: 95 } : {});
        extra("방어 약화 · 행동 종료", "out", 6, v >= 3 ? 50 : 30, n(1, 0), { aoe: true, down: 30 });
        break;
      case 1039: // 수오미
        main(1, 1, { canCrit: false });
        extra("방어력 기반 추가타", "active", 2, 50, 1, { scale: "def", fixed: true, canCrit: false });
        extra("방어력 기반 결전기", "ult", 2, 50, 1, {
          scale: "def",
          aoe: true,
          fixed: true,
          canCrit: false,
        });
        help(6, 80, singleHits(2));
        break;
      case 1040: // 파파샤
        main(1, n(1, 0));
        main(2, 1, { cr: v >= 2 ? 100 : 0 });
        main(3);
        pet("도시 수호자 · 지원", 6, d.actions[5].ratio, n(3, 1), false, "support", {
          cr: 30,
          cd: 20,
          dmg: n(30, 0),
          ignore: n(30, 0),
        });
        break;
      case 1041: // 롯타
        main(1, 1, { aoe: true });
        main(3);
        help(6, 50, n(ice ? 2 : 1, 0), { aoe: true });
        break;
      case 1042: // 안도리스
        main(2);
        b.summonRate = 50;
        pet("자동 포탑 · 충전 사격", 5, 100, n(2, 1));
        break;
      case 1043: // 페이
        main(1, n(2, 1));
        main(2);
        main(3);
        extra("토마호크 · 적 행동 종료", "out", 6, 80, 1, { distance: 3 });
        extra("도끼 회전", "out", 6, 60, n(2, 1), { aoe: true, distance: 3 });
        break;
      case 1045: // 비욜카
        main(1, n(1, 0));
        main(2);
        main(3);
        break;
      case 1049: // 하프시
        main(2);
        main(3);
        extra("백신 프로그램 · 적 행동 전", "out", 3, 20 * n(3, 1), 1, { aoe: true });
        if (rich) {
          b.buffAtk = 9;
          b.buffCd = 9;
        }
        break;
      case 1050: // 조휘
        main(2);
        main(3);
        help(4, 80, singleHits(1));
        break;
      case 1051: // 미슈티. 악몽의 아군 범위 지원은 해당 공격자에 귀속
        main(0);
        main(1);
        if (rich) b.flags.push("priorBasic");
        break;
      case 1053: // 페리
        main(1);
        main(2);
        extra("투자 3중첩 · 추가 일반 공격", "basic", 1, 12 * 3, n(2, 1), { scale: "initialHp" });
        break;
      case 1054: // 유희
        main(1, n(2, 1));
        main(2);
        if (rich) b.buffAtk = 1.5 * other.length;
        break;
      case 1055: // 니키타. 피격에 연동되는 추가 결전기는 제외
        main(1);
        main(2);
        main(3);
        b.summonRate = 80;
        break;
      case 1056: // 리바
        main(1);
        main(2);
        main(3);
        extra("초전도 타격", "active", 5, n(70, 50), 1, { melee: true, distance: 1 });
        help(5, 60, n(Math.min(v >= 1 ? 3 : 2, 2 + volt), 1), { melee: true, rounds: "melee", distance: 1 });
        break;
      case 1057: // 로벨라
        main(0, 1, rich ? { el: 2, cr: 20 } : {});
        main(3);
        if (rich && other.length) extra("단결 · 아군 공격 후", "out", 2, 30, Math.min(3, other.length + ice));
        extra("혹한 침투", "out", 2, 150, n(other.length ? 1 : 0, 0));
        break;
      case 1058: // 레이니. 원본과 모의체가 같은 종류의 대응 기술을 사용
        main(1);
        main(2, n(1, 0));
        pet("모의체 · 공격 시뮬레이션", 6, 140, 1, true);
        pet("모의체 · 연산 가속", 6, 120, n(1, 0), true);
        break;
      case 1059: // 린드
        main(1);
        main(2);
        help(3, 80, n(acid ? 2 : 1, 0), { aoe: true });
        break;
      case 1060: // 파에투사
        main(1);
        main(3);
        help(3, v >= 5 ? 120 : 90, areaHits(3), { aoe: true, melee: true, distance: 1 });
        break;
      case 1061: // 바틸다
        main(0);
        main(3);
        b.summonRate = 80;
        pet("공격 구조물 · 분해", 6, 100, n(2, 1), false, "active", { scale: "def", distance: 3 });
        break;
      case 1063: // 웰로드. 일반 적의 체력 비례 피해는 보스전에서 제외
        main(1);
        main(2);
        main(3);
        b.buffCr = -100;
        extra("용의자 · 보스 고정 피해", "out", 3, 180, n(2, 1), { fixed: true, canCrit: false });
        break;
      case 1064: // 플로렌스
        main(3);
        pet("아리오스 · 정밀 마취", 4, 80, 1);
        break;
      case 1065: // 앨바. 지수 3 또는 2 소모 표본
        main(1);
        main(2, n(3, 2));
        main(3, n(3, 2));
        intercept(2, 60, n(2, 1));
        if (rich) b.buffCr = 20;
        break;
      case 1066: // 보이마스티나
        main(1);
        main(3, 1, { melee: true, distance: 2 });
        extra("전투 개시 · 늑대의 눈", "out", 6, d.actions[2].ratio, n(1, 0));
        help(6, v >= 1 ? 150 : 100, Math.min(1, singleHits(1)), { aoe: true });
        help(6, v >= 1 ? 150 : 100, n(Math.min(1, singleHits(1)), 0), {
          melee: true,
          distance: 2,
          rounds: "melee",
        });
        if (v >= 6) b.buffPen = 125;
        break;
      case 1067: // 헬렌
        main(0, 1, rich ? { ratio: v >= 6 ? 300 : 180 } : {});
        break;
      case 1068: // 사쿠라
        main(1);
        main(2);
        main(3);
        break;
      case 1070: // 샤이엔
        main(2);
        main(3, 1, { cd: n(30, 0) });
        extra("신중한 행동 · 적 행동 종료", "out", 6, n(180, 120), n(2, 1), { rounds: d.actions[0].rounds });
        break;
      case 1072: {
        // 류시. 장전 공격의 100%는 최대 체력의 20%에 대응
        const load = { scale: "hp", loadAttack: true, down: 30 };
        main(0, 1, load);
        main(1, 1, load);
        main(3, 1, load);
        pet("페가수스 · 개틀링", 4, d.actions[5].ratio, n(3, 1), false, "basic", load);
        break;
      }
      case 1073: // 섹스턴스
        main(1);
        main(2, n(2, 1));
        main(3);
        extra("혈색 문장 · 아군 도검 공격", "out", 5, 60, n(Math.min(1, blade), 0), {
          melee: true,
          distance: 1,
        });
        break;
      case 1076: // 소프
        main(1);
        main(0, n(2, 1), burn >= 3 ? { el: 1 } : {});
        main(2, n(1, 0));
        main(3, n(3, 2));
        if (rich) extra("위상 타일 추가타", "ult", 2, 50, 1, { aoe: true });
        intercept(2, 30, n(1, 0));
        break;
      case 1080: // 아스테리아
        main(2, 1, { aoe: true });
        main(3, 1, { ignore: v >= 6 ? 200 : 0 });
        extra("죄의 칼날 · 추가 공격", "out", 6, v >= 6 ? 100 : 80, n(2, 1), {
          melee: true,
          distance: 1,
          ignore: v >= 6 ? 50 : 0,
        });
        break;
      default:
        throw Error("공격 구성 미등록 " + id);
    }
    // Kulich is deployed even when no enemy hit triggers its counterattack.
    if (id === 1055 || b.actions.some((a) => a.summon)) b.flags.push("summoned");
    if (rich) {
      b.flags.push("fast", "positive", "repeat");
      if (id === 1079) {
        b.flags.push("creed");
        b.buffDmg = 30;
        b.buffCr = 15;
      }
      if (id === 1070) b.flags.push("mark");
      if ([1047, 1075, 1069].includes(id)) b.flags.push("insight");
      if (ids.includes(1042)) b.flags.push("charge");
      if (ids.includes(1039) || [1034, 1065].includes(id)) b.flags.push("shield");
      if (ids.includes(1042) && ids.includes(1017)) b.flags.push("guarded");
      if ([1036, 1071, 1009, 1064].includes(id) && other.length) b.flags.push("granted");
      if ([1036, 1071].includes(id) && other.length) b.flags.push("attackGranted");
      if ([1052, 1066, 1078].includes(id)) b.flags.push("extraMove");
      if ([1043, 1051, 1054, 1060, 1069, 1071, 1072, 1074, 1077, 1079].includes(id)) b.flags.push("noHit");
      if (other.length && [1047, 1049, 1054, 1057, 1071, 1077].includes(id)) b.flags.push("allySkill");
      if (ids.includes(1069)) b.flags.push("trigger");
      const teamBuffs = ids.filter((x) =>
        [1023, 1024, 1039, 1044, 1047, 1051, 1054, 1057, 1069, 1074].includes(x),
      ).length;
      if (teamBuffs) b.flags.push("touched");
      if (teamBuffs >= 2) b.flags.push("buffs");
      b.allyBuffs = [1023, 1024, 1039, 1044, 1047, 1051, 1054, 1057, 1069, 1074].includes(id)
        ? other.length
        : 0;
      b.nearby = other.length;
      if (ids.includes(1044) || ids.includes(1069) || ids.includes(1036)) b.flags.push("burnUp");
      if (ids.includes(1047) || ids.includes(1064) || id === 1079) b.flags.push("waterUp");
      if (id === 1077 && hydro) b.flags.push("wet", "echo");

      if (ids.includes(1047) || ids.includes(1069)) b.flags.push("brand");
      if (id === 1048 && burn) b.buffCr = 30;
      if (id === 1048 && v >= 2) b.buffDmg = 15;
      b.phaseHits = Math.min(
        3,
        b.actions.filter((a) => !a.fixed && a.el === d.el).reduce((t, a) => t + a.count, 0),
      );
    }
    return b;
  }
  function preset(id) {
    return pattern(id, [id], true);
  }
  function scenarios(input, open) {
    const ids = partyIds(input.team);
    const scene = (rich) => {
      const state = structuredClone(input);
      for (const i of open) state.team[i] = pattern(ids[i], ids, rich);
      // Trigger opportunities come from the first pass of the actual party, including locked builds.
      const peers = state.team.slice();
      for (const i of open) state.team[i] = pattern(ids[i], ids, rich, peers);
      if (ids.includes(1051))
        for (const i of open)
          for (const a of state.team[i].actions) if (a.aoe && a.mode === "support") a.el = 3;
      state.enemy.broken = rich;
      state.enemy.longFight = true;
      // Do not infer max stability from "not broken". The other sample is
      // partially depleted. Only confirmed persistent debuffs carry over.
      const has = (...list) => list.some((id) => ids.includes(id));
      const f0 = state.enemy.flags;
      if ((state.enemy.hpPercent ?? 99) < 100) f0.push("hurt");
      else f0.push("fresh");
      if (has(1052)) f0.push("acid");
      if (has(1048)) f0.push("burn");
      if (has(1047)) f0.push("hydro");
      if (has(1056)) f0.push("volt");
      for (const i of open) {
        const b = state.team[i];
        const v = sim.dolls.get(b.id).fortification;
        if (rich && (b.id === 1017 || b.id === 1042)) b.guardGrants = ids.length;
        if (b.id === 1066) {
          if (v < 6) b.buffPen = 50;
          if (rich) b.flags.push("noHit");
          for (const a of b.actions)
            if (a.mode === "out") {
              // Opening attack occurs once, not in every two-round rotation.
              a.openerOnly = true;
              a.ratio *= 2 / state.enemy.rounds;
            }
        }
        if (b.id === 1048) {
          // Her own scorch is distinct from the burn application that triggers support.
          if (!has(1062, 1044, 1022, 1001, 1028, 1068, 1069, 1036))
            b.actions = b.actions.filter((a) => a.mode !== "support");
          // Variable spend from support, plus attack per scorch above ten.
          const scorch = b.actions.find((a) => a.name.includes("그을음"));
          const extraStacks = v >= 3 && scorch ? Math.max(0, scorch.ratio / (v >= 6 ? 10 : 7) - 10) : 0;
          const supportHits = b.actions.find((a) => a.mode === "support")?.count || 0;
          for (const a of b.actions) {
            if (a.skillIndex === 3) a.ratio += 5 * Math.min(6, supportHits);
            if (v >= 3) a.atk += a === scorch ? extraStacks : extraStacks / 2;
          }

          if (v >= 2) {
            b.buffDmg = 15;
            if (rich) b.buffCr = 30;
          }
          for (const a of b.actions)
            if (a.skillIndex === 1)
              a.dmg += (a.distance <= 4 ? (v >= 5 ? 15 : 5) : 0) + (rich && v >= 5 ? 30 : 0);
          if (rich && v >= 4 && !b.actions.some((a) => a.fixed))
            b.actions.push({
              ...B.action(b.id),
              name: "도약 후 고정 피해",
              mode: "active",
              el: 1,
              ratio: 50,
              fixed: true,
              canCrit: false,
              rounds: "none",
            });
        }
        if (b.id === 1056) {
          // The first active applies negative charge. Its support attack
          // can charge Svarog for the next cast, never for the first hit.
          const support = b.actions.find((a) => a.mode === "support");
          if (support) {
            b.actions.splice(b.actions.indexOf(support), 1);
            if (ids.length === 1) support.count = 1;
            b.actions.splice(1, 0, support);
          }
          for (const a of b.actions) {
            if (v >= 4 && a.skillIndex === 1) a.cd += 25;
            if (a.skillIndex === 2) a.dmg += 30;
          }
        }
        if (b.id === 1062) {
          // Bad Guy Cleanup supplies a two-turn burn. Do not give the
          // opening hit a self-applied debuff or assume three hits per turn.
          if (!has(1044, 1048, 1001, 1022, 1027, 1068)) {
            for (const a of b.actions) if (a.skillIndex === 2 || a.mode === "support") a.flags.push("burn");
          }
        }
      }
      if (rich) {
        const f = state.enemy.flags;
        const any = has;
        if (any(1044, 1048)) f.push("burn", "burnStart", "heat", "burnTile");
        else if (any(1001, 1022, 1027, 1068)) f.push("burn", "heat");
        if (any(1034, 1041, 1023, 1057, 1065, 1076)) f.push("freeze");
        if (any(1076, 1023)) f.push("iceTile");
        if (any(1013, 1045, 1042, 1056, 1073)) f.push("volt");
        if (any(1045, 1056)) f.push("negative");
        if (any(1013, 1056, 1073)) f.push("voltTile");
        if (any(1015, 1043, 1080)) f.push("slow");
        if (any(1038, 1080, 1043, 1026)) f.push("armor");
        if (any(1052, 1071, 1078, 1075, 1049, 1051, 1059, 1060, 1063)) f.push("acid");
        if (any(1052, 1071, 1078, 1075, 1063)) f.push("acidTile");
        if (any(1047, 1077, 1029, 1050, 1055, 1064)) f.push("hydro");
        if (any(1047, 1077, 1029)) f.push("enemyTile");
      }
      state.enemy.flags = [...new Set(state.enemy.flags)];
      return state;
    };
    return { main: scene(true), other: scene(false) };
  }
  // Freeze all equipped items. Only automatic attack samples are refreshed for the current party.
  function patternScenarios(input) {
    const auto = input.team.flatMap((b, i) => (b.autoBuild && !b.locked ? [i] : []));
    const scenes = scenarios(input, auto);
    for (const state of Object.values(scenes)) {
      for (const i of auto) {
        const old = input.team[i],
          b = state.team[i];
        for (const key of [
          "weapon",
          "attachments",
          "fixed",
          "common",
          "partySupports",
          "panel",
          "pow",
          "hp",
          "def",
          "pct",
          "hpp",
          "defp",
          "crit",
          "cd",
          "armBonus",
          "imprint",
          "stacks",
          "previous",
          "ultStacks",
          "keyStacks",
        ])
          if (old[key] !== undefined) b[key] = structuredClone(old[key]);
      }
    }
    return scenes;
  }
  return { pattern, patternScenarios };
}
if (typeof module !== "undefined") module.exports = createAdvisor;
