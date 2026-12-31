"""Generate the historical v7.1 inventory report against the public fixture."""
from pathlib import Path
from collections import Counter
import json

root = Path(__file__).resolve().parents[1]
data = root/"data"
db = json.loads((data/"simulator.json").read_text(encoding="utf-8"))
inv = db["inventory"]
samples = json.loads((data/"examples.json").read_text(encoding="utf-8"))["plans"]
cores = {c["doll_id"]:c for c in db["remolding"]["cores"]}
dolls = {d["doll_id"]:d for d in inv["dolls"]}
parts = {g["instance_id"]:g for g in inv["growth_data"]}
roles = {s["id"]:s["name"] for s in db["remolding"]["roles"]}
keys = {k["doll_id"] for k in db["account_keys"]["imprinted_dolls"]}
report = ["""# 소녀전선2 망명 보유 목록과 리몰딩

**2026년 12월 26일** 기준입니다. [시뮬레이터](리몰딩%20시뮬레이터.html)를 브라우저에서 열면 빈 전투 편성으로 시작합니다. [세팅 추천과 공용키 JSON 안내](전투계산.md)에서 입력 기준과 적용 범위를 확인할 수 있습니다. [세 편성 비교](편성검증_v7.1/리몰딩_달라진_부분.txt)에서 유효 옵션과 단계 변화를, [교체표](편성검증_v7.1/v7_대비_파츠_교체표.txt)에서 파츠 번호를 확인할 수 있습니다.

| 구분 | 보유량 | 확인 항목 |
|---|---:|---|
| [인형](data/보유목록/인형.csv) | 63기 | 돌파 6단계 29기, 리몰딩 Lv.60 17기 |
| [무기](data/보유목록/무기.csv) | 102개 | 99종, Lv.60 41개, 재련 6단계 10개 |
| [무기 파츠](data/보유목록/장착파츠.csv) | 385개 | 세트 298개, 특화 87개, [옵션](data/보유목록/장착파츠_옵션.csv) 1,242개 |
| [성장 데이터](data/보유목록/성장데이터.csv) | 232개 | 불워크 46개, 뱅가드 54개, 서포트 50개, 센티널 82개, [옵션](data/보유목록/성장데이터_옵션.csv) 558개 |

[11월 14일 대비 변경 내역](data/보유목록/변경내역.csv)에서 콜레다와 아스테리아가 추가됐습니다. 하프시와 로벨라는 돌파 4단계, 로렐라이는 2단계, 네메시스·연광은 4단계로 올라갔습니다.

## 데이터 범위

- 인형 63기의 고유키 378종을 모두 해금으로 등록했습니다. 콜레다·벡터·샤이엔의 공용키는 각각 원본 1개와 탁본 1개입니다. 그 밖의 60종은 원본 1개씩으로 총 66개입니다. 실제 장착 위치는 미확인입니다. 추천과 상세 계산에서는 66개 모두 최대 진화로 가정합니다. [공용키 참조표](data/keys.json)는 계정 조건과 공개 기본 자료를 결합한 파일입니다.
- 12월 보유 자료에는 장착 중인 개체도 포함됩니다. 인형별 현재 장착 정보와 일반 레벨은 미수집 상태입니다. 11월의 장착 위치를 이월하지 않았습니다.
- 코어 슬롯과 현상 이미지 조건은 11월 2일 규칙표를 사용했습니다. 이후 변경 여부와 게임 화면의 현재 수량은 확인되지 않았습니다.
- 기존 60기의 11월 장착 기록으로 인자 합계, 적용 옵션 레벨, 360개 단계 판정을 재현했습니다. 네메시스, 콜레다, 아스테리아는 규칙표에 있는 이름으로 연결했습니다. 네메시스와 네메시스·연광은 별개입니다.

## 리몰딩 탭 사용법

1. 인형을 고르고 보유 코어 레벨을 확인합니다. 레벨을 바꿔도 원본 값은 유지됩니다.
2. 슬롯을 눌러 성장 데이터를 교체하거나, 우선 옵션을 하나 선택하고 **자동 배치**를 누릅니다. 자동 배치는 해당 인형의 여섯 칸을 다시 계산합니다.
3. 다른 인형이 이미 사용하는 성장 데이터는 제외합니다. 처음부터 직접 구성하려면 **전체 비우기**를 누르세요. 잠금 여부는 장착을 제한하지 않습니다.
4. **배치 저장**은 성장 데이터만 저장합니다. 세팅 추천 탭에서 **편성 저장**을 사용하면 키와 장비, 행동, 전투 조건과 성장 데이터를 함께 보존할 수 있습니다. 창을 닫기 전에 파일을 저장하세요.

각 인형의 활성 단계 수를 먼저 최대화하고, 동률일 때 지정한 옵션의 적용 레벨과 전체 인자 합계 순으로 비교합니다. 같은 옵션은 레벨을 합산한 뒤 상한을 적용합니다. 현상 인자 합계에는 상한을 적용하지 않습니다. 각 단계에서 코어 레벨과 네 유형의 요구량을 모두 충족해야 합니다.

63기를 한 기씩 독립적으로 계산하면 모두 보유 레벨에서 열리는 단계까지 활성화할 수 있습니다. 여러 인형을 동시에 배치할 때는 순서에 따라 선택지가 달라집니다. **세팅 추천**에서 편성을 완성하고 **편성 추천**을 누르면 장비와 키, 성장 데이터를 함께 비교합니다.

## 탁본 3기 가상 배치

인형별 현상 이미지 설명을 참고해 아래 우선 옵션을 예시로 골랐습니다. 콜레다, 벡터, 샤이엔 순으로 성장 데이터 18개를 중복 없이 배치했습니다. 샤이엔은 코어 레벨 45와 60에서 다음 두 단계가 열립니다. [이 배치의 전체 효과와 ID](data/examples.json)를 시뮬레이터에서 불러올 수 있습니다.

| 인형 | 돌파 | 코어 | 활성 | 우선 옵션 | 불워크 | 뱅가드 | 서포트 | 센티널 |
|---|---:|---:|---:|---|---:|---:|---:|---:|"""]
for p in samples:
    effect = next(e for e in p["effects"] if e["id"]==p["priority"])
    points = " | ".join(str(p["points"][k]) for k in "1234")
    report.append(f'| {p["name"]} | {dolls[p["id"]]["fortification"]} | {p["level"]} | {p["count"]}/6 | {effect["name"]} Lv.{effect["effective"]} | {points} |')
for p in samples:
    report.append(f'\n### {p["name"]}\n\n| 칸 | 유형 | 성장 데이터 | 개체 ID | 옵션과 레벨 |\n|---:|---|---|---|---|')
    for pos, uid in enumerate(p["ids"],1):
        g = parts[uid]
        opts = " · ".join(f'{o["name"]} {o["level"]}' for o in g["options"])
        report.append(f'| {pos} | {roles[g["slot_type"]]} | {g["name"]} | `{uid}` | {opts} |')
report.append("""
## 무기 분류별 보유량

| 분류 | 무기 | 세트 파츠 | 특화 파츠 |
|---|---:|---:|---:|""")
for k in sorted(db["weapon_categories"]):
    ws = sum(w["weapon_category_id"]==int(k) for w in inv["weapons"])
    counts = Counter(a["effect_category"]["name"] for a in inv["attachments"] if a["weapon_category_id"]==int(k))
    report.append(f'| {db["weapon_categories"][k]} | {ws} | {counts["세트 파츠"]} | {counts["특화 파츠"]} |')
report.append("""
## 인형 63기와 코어 연결표

리몰딩 레벨별로 60은 17기, 45는 16기, 30은 13기, 20은 2기, 1은 15기입니다. 슬롯은 왼쪽부터 1~6번 순서입니다. 불은 불워크, 뱅은 뱅가드, 서는 서포트, 센은 센티널을 뜻합니다.

| 인형 | ID | 돌파 | 레벨 | 코어 ID | 유형 | 슬롯 | 연결 근거 |
|---|---:|---:|---:|---:|---|---|---|""")
for d in sorted(dolls.values(),key=lambda d:(-d["remolding_level"],-d["fortification"],d["name"])):
    did=d["doll_id"]
    c=cores[did]
    slots=" ".join(roles[k][0] for k in c["allowed_slot_types"])
    match="11월 ID와 이름" if c["match"]=="doll_id_and_name" else "규칙표 이름"
    report.append(f'| {d["name"]}{" (탁본)" if did in keys else ""} | {did} | {d["fortification"]} | {d["remolding_level"]} | {c["core_id"]} | {roles[c["role"]]} | {slots} | {match} |')
report.append("""
## 개발용 파일

- [통합 JSON](data/simulator.json)의 `inventory`에 12월 보유 자료에서 개체 번호를 바꾼 공개 테스트용 재고를 담았습니다. `account_keys`에 해금과 탁본을, `remolding.cores`에 인형 ID별 슬롯과 단계 조건을 담았습니다. `current_loadouts`와 `normal_doll_levels`의 null은 미수집을 의미합니다.
- `inventory.growth_data[].instance_id`는 19자리 문자열입니다. 숫자로 변환하면 정밀도가 손실될 수 있습니다. CSV의 G- 접두사는 스프레드시트 반올림 방지용입니다.
- `slot_type`은 장착 유형이고 `options[].point_type`은 옵션이 기여하는 인자 유형입니다. 1은 불워크, 2는 뱅가드, 3은 서포트, 4는 센티널입니다.
- [검증 결과](data/validation.json)에 개체 수, 값 재계산, 과거 장착 기록 대조와 예시 중복 검사를 기록했습니다.

## 출처

공개 예제는 2026년 12월 26일 기준의 보유 데이터에서 장비 개체 ID를 다시 부여했습니다. 11월 자료의 코어 규칙과 검증 사례를 활용했습니다. 개인용 저장 파일은 별도 데이터로 관리하세요.
""")
(root/"history/보유현황_v7.1.md").write_text("\n".join(report),encoding="utf-8")
