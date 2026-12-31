# 레퍼런스와 적용 범위

[원본 코드 대조 보고서](../리몰딩_repo_검증/저장소_대조.md)와 [원본 함수 결과](../리몰딩_repo_검증/원본_결과.json)는 v7.1의 두 사례를 조사한 기록이다. v8은 아래 접근을 참고해 자체 탐색과 채점 함수를 사용한다.

| 자료 | 확인한 내용 | 적용 시 주의점 |
|---|---|---|
| [gfl2-remold/planner](https://github.com/gfl2-remold/planner/blob/4cb9accb211e90337a7692db7bf76b529059014e/index.html#L5176-L5284) · [두 자리 교체](https://github.com/gfl2-remold/planner/blob/4cb9accb211e90337a7692db7bf76b529059014e/index.html#L5361-L5396) | 레벨별 효과와 한계 이득, 두 슬롯 동시 변경 | 마지막 지원 인형의 협동 우선순위와 인형별 고정 가중치는 이식하지 않았다 |
| [GrowthDataOptimizer](https://github.com/aayu3/GrowthDataOptimizer/blob/5dbf1a2546130ec4d7d9e9d884a24d601bef8491/src/utils/buildUtils.ts#L277-L359) | 옵션 상한과 공격 유형, 후보 탐색과 최종 평가 분리 | 공격력 계수 고정 경로가 있어 체력·방어 계수는 별도 처리한다 |
| [GF2-Remolding-Core-Calculator](https://github.com/Kesunorin/GF2-Remolding-Core-Calculator/blob/be4483252c0bff549982c0ad487295538f376d64/frontend/calc.js#L423-L533) | 슬롯 제한과 목표 인자 충족 탐색 | 부족 인자를 다른 계열 부옵션으로도 충족할 수 있다 |
| [gfl2-team-builder](https://github.com/Infernal-Crack-LED/gfl2-team-builder/tree/3bae9f540157d0ed96775181b619133d697b66fa/data) | 인형, 돌파, 스킬 태그, 효과 연결과 소환물 | 설명에서 구한 계수와 로컬에서 가정한 발동 횟수를 구분한다 |
| [hosik-5/gfl2-remolding](https://github.com/hosik-5/gfl2-remolding/blob/ac0e9eb36010038b82eb8808007e95c35f8db140/index.html#L281-L293) | 동일 주옵션 간 중복·하위호환 판정 | 파티에 두 개 이상 필요할 수 있으므로 동일 파츠를 일괄 제거하지 않는다 |

## 전투와 인형 자료

- [흙먼지 전선](https://wiki.gfl.tsuncloud.com/gunsmoke)과 [무기 자료](https://wiki.gfl.tsuncloud.com/weapons)를 참고한 기본값은 [전투계산.md](../전투계산.md)에 정리했다. 현재 시즌에 맞게 자동 갱신되는 값은 아니다.
- [스프링필드](https://wiki.gfl.tsuncloud.com/dolls/springfield)와 [네메시스·연광](https://wiki.gfl.tsuncloud.com/dolls/nemesis-gnosis)의 [파츠 통제 비교](../리몰딩_검증_스프링필드_연광/두_인형_파츠_검증.txt)를 보관했다.
- [초기 조사](../편성검증_v3.1/스킬계수와_공개_리몰딩_계산기_조사.md)와 [13기 스킬 대조표](../편성검증_v3.1/13기_스킬_계수_대조.csv)는 이후 63기 확장 전 자료다.

[비교 스크립트](../audit_repo_v71.js)에 조사한 파일의 버전과 읽는 구간이 있다. 일반 실행은 저장된 결과만 사용한다. 일상적인 편성 추천과 오프라인 실행에는 외부 저장소 연결이 필요 없다.
