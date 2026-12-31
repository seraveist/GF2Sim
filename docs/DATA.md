# 데이터와 다른 PC로 옮기는 방법

## 공개 예제로 작업하기

[통합 데이터](../data/simulator.json)를 기준으로 [빌드 스크립트](../build.py)가 HTML을 만든다. 저장소를 내려받으면 공개 예제와 저장된 편성을 바로 사용할 수 있다. 날짜는 2026년 12월 26일 보유 자료와 11월 2일 코어 규칙 기준이다. 실제 장착 위치와 인형 일반 레벨은 수집하지 않았다.

공개본에는 돌파, 재련, 옵션 및 코어 레벨을 보존했다. 개체 ID는 무기 10001번대, 무기 파츠 20001번대, 성장 데이터 9000000000000000001부터 이어지는 **문자열**로 다시 부여했다. 원래 추출 시각과 별도의 예제 시각을 사용한다. 장비 생성 시드, 원본 드라이브 경로 및 원본 ZIP은 제외했다. 공개 예제와 개인용 편성 파일은 서로 섞지 않는다.

| 자료 | 역할 |
|---|---|
| [data/보유목록](../data/보유목록) | 인형, 무기, 무기 파츠, 성장 데이터, 옵션과 변경 내역을 담은 열람용 CSV |
| [data/keys.json](../data/keys.json) | 공용키 예시와 보유 수량. 앱의 공용키 탭에서 불러오거나 내보낸다 |
| [source/catalog.json](../source/catalog.json) | 인형, 키, 무기 참조 정보 |
| [source/skill_curves.json](../source/skill_curves.json) | 스킬별 필요 돌파, 설명 레벨 및 대표 직접 피해 계수 |
| [source/ammo.json](../source/ammo.json) · [source/stats.json](../source/stats.json) | 공격별 탄종과 기본 스탯 |
| [fixtures/legacy.json](../fixtures/legacy.json) | 11월 코어 단계 판정 재현용 입력 |

공개 HTML은 `data/simulator.json`을 직접 읽어 조립한다. `source/*.json`은 원본 변환 시 사용하는 입력이다. 참조표를 개선하면 공개 통합 데이터의 해당 필드도 동기화한다. CSV 수정만으로 HTML이 바뀌지 않는다.

## 개인용 이어하기

별도로 보관한 개인용 이관 ZIP의 `.private` 폴더를 복제한 저장소 안에 놓는다. `.private/data/simulator.json`이 있으면 원본 추출을 반복할 필요가 없다.

```sh
python build.py --private
```

생성된 `.private/리몰딩 시뮬레이터.html`과 같은 폴더의 `편성검증_v8` 파일을 사용한다. 새 PC에서 같은 개인용 배치를 이어 쓰려면 별도로 저장했던 편성 JSON도 함께 옮긴다. 개인 자료는 Git에서 제외되어 있으므로 저장소 복제만으로는 복원되지 않는다.

보유 자료부터 재생성하는 경우 [import_owned.py](../import_owned.py)가 다음 세 파일을 `.private/source/`에서 읽는다.

- `소녀전선2_보유데이터_2026-12-26.zip`
- `소녀전선2_보유데이터_2026-11-02.zip`
- `산성_흙먼지_장착추천_계산자료_2026-11-02.zip`

```sh
python import_owned.py
python build.py --private
```

이 변환기는 당시 파일명·필드와 규칙표에 맞춰져 있다. 이후 추출본을 적용하려면 입력 파일명, 인형 식별자 연결, 스킬 곡선과 키 자료를 함께 확인한다. 원본 재변환은 개인용 통합 데이터를 다시 쓴다.

## 데이터 계약

- 성장 데이터의 `instance_id`는 JavaScript Number로 변환하면 정밀도를 잃는다. CSV의 `G-` 접두사는 표 계산 프로그램에서 반올림을 막는다.
- `slot_type`은 장착 위치, `options[].point_type`은 단계에 기여하는 인자다. 레벨 상한과 인자 합계는 별개다.
- `gf2.party.2`는 편성·키·파츠, `hypothetical`은 가상 리몰딩 배치다. 편성 저장 파일의 `captured_at`은 해당 재고와 일치해야 한다.
- 공용키 자료를 갱신할 때 `battle.js`의 `importCommon`, `importKeys`, `wornEffects`를 먼저 본다. 보유 개체와 착용 상태를 구분한다. 현재 기본값은 최대 진화, 원본 63개와 탁본 3개다.
