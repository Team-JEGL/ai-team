# 검증 결과 (최초 2026-12-04, 재검증 2026-12-07, 리뷰 반영 2026-12-07)

**리뷰 반영(2026-12-07, 독립 리뷰 971199c3 차단 AC 2·3·5).** C1-P01·C1-P02 확정 전 동작을 결과를 고르지 않는 형태로 바꾸고(하위 공간 보류, 종료 공간 기록 노출 근거 없음), 노출 근거·판정 순서(ACCESS_DECISION.md)와 #11 초대 없는 가입 신청 호환, 개설 실패 정산의 확인 후 종결(RELEASING·COMPENSATING)을 계약에 넣었다.
결과: T-0 PASS 237 / FAIL 0, 보조 검사 PASS 203 / FAIL 0(H 4개·J 8개 추가), Draft 2020-12(python `jsonschema` 4.19.2) PASS 113 / FAIL 0, `npm test` 31/31, 후행 공백 0건. 5장·6장.

**재검증(2026-12-07).** 취소된 작업 브랜치의 보존 커밋 `0989c16`(부모 = ai-team main `53d9ecd`)을 새 작업 브랜치로 그대로 가져와 다시 실행했다. 그 사이 ai-team main과 platform-common main(`a90da95`, 2026-12-07 GitHub API로 확인)은 바뀌지 않았다. 결과: T-0 PASS 236 / FAIL 0, 보조 검사 PASS 191 / FAIL 0(F 묶음 2개 추가, 3장 "보조 검사 보강"), `npm test` 31/31.

## 실행 환경과 입력

- Node.js v26.14.0. YAML 파서는 cezar 패키지에 들어 있는 `yaml`(eemeli/yaml, T-0·e1과 같은 것). `--yaml`에는 디렉터리가 아니라 `…/node_modules/yaml/dist/index.js` 파일 경로를 넘긴다(디렉터리를 넘기면 ESM import 오류). 새로 설치한 도구 없음.
- T-0 검증기: `contracts/common-platform/v0.1.0-draft/tools/validate-contracts.mjs`(수정하지 않음).
- platform-common 기준 스키마: Team-JEGL/platform-common main `a90da95`의 `common-contracts/src/main/resources/schemas/` 6개 파일(1.0.0 5종 + 봉투 1.1.0). GitHub API(읽기 전용)로 받아 임시 폴더에 두고 `--platform-common`으로 넘겼다.
- e1 기준: `contracts/common-platform/e1-v0.1.0/`(ai-team main, 수정하지 않음).

## 1. T-0 검증기 (ROADMAP 7.3 B-3 AC 1)

```
cd contracts/common-platform/community-v0.1.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml/dist/index.js>
→ 합계: PASS 237 / FAIL 0 (exit 0)   (리뷰 반영 전 236. OpenAPI 예시 1건 추가)
```

| 항목 | 결과 |
|---|---|
| JSON·YAML 파싱(YAML 중복 키 금지) | 90개 파일 통과 |
| 이벤트 스키마 메타 일관성($id↔파일명, type·source·dataschema const, x-topic 접두어, 생산 서비스 디렉터리, x-partition-key) | 8/8 |
| 유효 예시 통과 | 30/30 (이벤트 19, 봉투 1.2.0 제안 3, 봉투 1.1.0 1, 공통 공개 계약 제안 7). 이전 표기 31은 합산 오류였다 |
| 무효 예시 거부 — 의도한 이유로 거부됐는지 출력으로 1건씩 확인 | 41/41 = 스키마 거부 40(이벤트 27, 봉투 1.1.0 2, 봉투 1.2.0 제안 2, 공통 공개 계약 제안 9) + 의미 검사 거부 1(`invalid-partitionkey-mismatch`). 이전 표기 40은 의미 검사 건을 뺀 수였다 (예: `invalid-failed-but-item-consumed` → FAILED에서 assetOutcome CONFIRMED 불허(if→then), `invalid-reopen-closed-space` → 허용 전이 anyOf 불일치, `invalid-group-approval-without-authority` → approvedBy oneOf 불일치, `invalid-community-source-under-1.1.0` → 1.1.0 `/source` 패턴 위반, `invalid-q04-value-used-as-visibility` → visibility enum 위반) |
| 이벤트 의미 검사(partitionkey == data.spaceId == subject ID) | 유효 예시 전부 일치, `invalid-partitionkey-mismatch` 거부 |
| OpenAPI 2개(community + 공통): 3.1.x, 로컬 `$ref`, operationId 유일, path 파라미터, 2xx 존재, 4xx·5xx `application/problem+json`, scope ⊆ `auth-service/scopes.yaml` | 통과 |
| OpenAPI media-type 예시를 스키마로 검증 | 65건 통과(리뷰 반영으로 `getSpaceOpening` `releasingAwaitingAsset` 추가) |
| 서비스 OpenAPI의 공통 컴포넌트 복사본 == `common-components.yaml` | 1/1 |
| Problem: OpenAPI 공통 컴포넌트 == `problem-details.schema.json`(T-A 1.0.0 사본) | 일치 |

전체 출력은 PR 본문에 첨부한다(접힌 블록).

## 2. 보조 검사 `tools/check-community.mjs`

```
node tools/check-community.mjs . --e1 ../e1-v0.1.0 --platform-common <a90da95 스키마 폴더> --yaml <yaml/dist/index.js>
→ 합계: PASS 203 / FAIL 0 (exit 0)   (최초 189 → 재검증 F 2개 추가 191 → 리뷰 반영 H 4개·J 8개 추가 203)
```

| 묶음 | 내용 | PASS |
|---|---|---|
| A | T-A 1.0.0 사본 5종·봉투 1.1.0 사본 == platform-common main 원본. 봉투 1.2.0 제안은 source·type 허용 목록에 community만 추가하고 나머지는 1.1.0과 동일. 공통 공개 계약은 제안 상태이며 원본에 없음 | 13 |
| B | OpenAPI의 PrincipalRef·ResourceRef 사본 == T-A, SpaceRef·PublicationVisibility·AudienceKind == 공통 공개 계약 제안 | 5 |
| C | 이벤트 8종이 봉투 1.2.0(제안) 참조, 외부 `$ref`가 T-A·제안 스키마로 해석됨 | 16 |
| D | #11 그룹 operation 18개·이벤트 5종 전부 `x-supersedes`로 대응, 대응 대상이 실제 #11 그룹 operation인지, 상태 값·필드 보존, 그룹 명의 실행자 기록, PrincipalRef GROUP·ResourceRef group 수용, 오류 코드 8개·scope 3개 대응표 | 49 |
| E | e1 scope 33개 값 그대로 보존, audiences 상위집합, community scope 규칙(서비스 scope 허용 클라이언트 없음, admin scope는 /admin 경로 1개에서만·일반 operation에 대안 없음) | 39 |
| F | 결정 ID 13종 정의, AC 5 미결 정책 4종(C1-P01~P04) 예약·정의, 미결 값 자리 7곳에 enum 없음, **같은 미결 필드 12곳 전체(OpenAPI 입력·수정·응답 스키마, 이벤트)와 PolicyKey 자리(OpenAPI·이벤트)에 enum 없음** | 31 |
| G | e1 user Visibility(Q-04) 무변경, V4.1 visibility 3종·audience 7종·공통 필드 5종, Q-04 매핑 3건 예시와 문서 표 | 10 |
| H | CommunitySpace 유형·상태·필수 필드, 구성 요소 스키마 5종, 개설 Idempotency-Key 필수·상태·결과·경로, FAILED 소모 금지, 종료 후 다시 열기 없음, **해제·보상 확인 대기 상태(RELEASING·COMPENSATING) 존재·비종결, FAILED는 확인된 결과만, 개설 설명의 확인 후 종결·추정 금지** | 18 |
| I | CONTRACT_TESTS 26행(15행 이상 요구), V4.1 §13 첫 항목 대상 11개 전부, 모든 행의 계약 근거가 실제 operation·이벤트 | 14 |
| J | **ACCESS_DECISION 노출 근거 E1~E7·판정 순서 6단계·reasonCode 대응, `decideSpaceAccess` 예외 경로 없음, C1-P01·C1-P02 결과를 고르는 이전 문구 7종이 계약·문서·이벤트에 없음, 하위 공간 flag(기본 OFF)·409 `COMMUNITY_POLICY_PENDING`, #11 초대 없는 가입 신청 유지, 테스트 픽스처에 확정 전 존재할 수 없는 하위 공간 없음** | 8 |

## 3. 검사기 음성 테스트 (결함 주입)

산출물을 임시 사본으로 복사해 결함 14종을 하나씩 주입하고 두 검사를 실행했다. 사본은 삭제했다.

| 주입한 결함 | check-community | T-0 검증기 |
|---|---|---|
| #11 `acceptInvitation` 대응(`x-supersedes`) 삭제 | D FAIL | 통과(못 잡음) |
| OpenAPI PrincipalRef 사본에서 GROUP 제거 | B FAIL | FAIL(GROUP 예시가 스키마 위반) |
| 봉투 1.2.0 제안에 adventure 추가(요청 범위 초과) | A FAIL | 통과 |
| 미결 정책 `discoveryPolicy`에 enum 값 확정 | F FAIL | FAIL(자리표시자 예시 위반) |
| 정의되지 않은 결정 ID `C1-P99` | F FAIL | 통과 |
| CONTRACT_TESTS의 첨부 행 삭제 | I FAIL | 통과 |
| e1 scope 설명 변경 | E FAIL | 통과 |
| Q-04 FOLLOWERS 매핑을 RESTRICTED+CUSTOM으로 변경 | G FAIL | FAIL(customAudienceId 누락) |
| `getSpace`에 admin scope 대안 추가(권한 격리 위반) | E FAIL | 통과 |
| 이벤트가 봉투 1.1.0 참조 | C FAIL | FAIL(1.1.0이 `/community-service` 거부) |
| status-changed에 CLOSED→ACTIVE 재개 전이 추가 | H FAIL | FAIL(`invalid-reopen-closed-space`가 통과) |
| opening-settled에서 FAILED 소모 금지 규칙 삭제 | H FAIL | FAIL(`invalid-failed-but-item-consumed`가 통과) |
| #11 오류 코드 대응 행 삭제(`SOCIAL_GROUP_FULL`) | D FAIL | 통과 |
| SpaceType에서 TEAM 제거 | H FAIL | 통과 |

결과: check-community는 14종 모두 검출, T-0 검증기는 6종 검출.

### 3.1 재현과 보조 검사 보강 (2026-12-07)

위 14종 가운데 4종과 새 2종을 같은 방법(임시 사본에 1종씩 주입, 사본 삭제)으로 다시 실행했다.

| 주입한 결함 | check-community | T-0 검증기 |
|---|---|---|
| #11 `acceptInvitation` 대응(`x-supersedes`) 삭제 | D FAIL | 통과(못 잡음) |
| 봉투 1.2.0 제안에 adventure 추가 | A FAIL 2건(source·type) | FAIL 1건: `invalid-unlisted-service`(adventure-service 사용)가 통과. 위 표의 "통과"는 다른 서비스 이름으로 주입한 경우이며, adventure로 주입하면 T-0도 잡는다 |
| CONTRACT_TESTS의 첨부 행(CT-08) 삭제 | I FAIL | 통과 |
| **신규** `SpacePolicyInput.discoveryPolicy`(개설 입력)에 enum 값 확정 | 보강 전 **통과(못 잡음)** → 보강 후 F FAIL | FAIL 2건(자리표시자 예시 위반) |
| **신규** 이벤트 `space.created.v1`의 `$defs.policyKey`에 enum 값 확정 | 보강 후 F FAIL | FAIL 3건 |

보강 내용: 기존 F는 미결 값 자리를 `SpacePolicy`·`ExternalBinding`의 필드로만 검사해, 같은 필드가 입력·수정 스키마(`SpacePolicyInput`·`SpacePolicyPatch`)나 이벤트 스키마에서 enum으로 확정돼도 T-0 예시가 없으면 통과했다. 정책 필드 이름(`joinPolicy`·`discoveryPolicy`·`parentMembershipRule`·`retentionPolicy`·`syncPolicy`)이 나오는 모든 `properties`(현재 12곳)와 `PolicyKey` 정의(OpenAPI 1, 이벤트 1)에 enum이 없는지 검사하는 2개 항목을 F에 더했다. 계약 파일은 바꾸지 않았다.

## 4. 저장소 검사

```
npm test   (ai-team 루트)
→ tests 31, pass 31, fail 0   (2026-12-04, 2026-12-07 재실행 모두)
```

후행 공백: `git diff --check 53d9ecd -- contracts/` 0건, 폴더 전체 `grep -P "[ \t]+$"` 0건(리뷰 지적 `TRACEABILITY.md` 표 머리 1건 제거).

ai-team 저장소에는 GitHub Actions 워크플로가 없다(`.github/workflows` 없음, ARCHITECTURE_GAP_ANALYSIS 9.2). CI 대신 위 검증과 `npm test`를 로컬에서 실행했다.

## 5. Draft 2020-12 독립 검증 (python `jsonschema` 4.19.2, `referencing` 0.36.2)

이미 설치된 공식 구현으로 T-0 부분 구현과 따로 돌렸다. 스크립트는 저장소 밖 임시 폴더에 두었다(새 도구 설치 없음).
YAML은 타임스탬프를 문자열로 읽도록(YAML 1.2, T-0의 eemeli `yaml`과 같은 동작) PyYAML 암묵 timestamp 변환을 껐다.

| 항목 | 결과 |
|---|---|
| 스키마 메타스키마 검사(이벤트 8, platform-common 사본·제안 8) | 16/16 |
| 유효 예시 통과(URN `$id` 레지스트리로 봉투·T-A·제안 참조 해석) | 30/30, 이벤트 유효 예시의 partitionkey == data.spaceId |
| 무효 예시 거부 | 스키마 거부 40 + partitionkey 불일치 의미 거부 1 = 41/41 |
| OpenAPI media-type 예시(스키마가 있는 요청·응답 본문) | 18/18 |
| `SpaceOpening` 상태 규칙 탐침 8건 | RELEASING 비종결 유효, RELEASING+settledAt 거부, RELEASING+RELEASED(확인 전 결과 기록) 거부, RELEASING+PERMISSION 거부, COMPENSATING 유효, COMPENSATING+COMPENSATED 거부, FAILED+RESERVED(미확인 결과로 종결) 거부, FAILED+RELEASED 유효 |
| 합계 | PASS 113 / FAIL 0 |

## 6. 리뷰 반영 결함 주입 (2026-12-07)

| 주입한 결함 | check-community | T-0 검증기 |
|---|---|---|
| 가입 신청에 "발견 정책 확정 전 사실상 404" 문구 복원(#11 호환 깨짐) | J FAIL | 통과(못 잡음) |
| `retentionPolicy`에 "현재 멤버 읽기만 허용" 추가(C1-P02 고정) | J FAIL | 통과 |
| DECISIONS_PENDING C1-P01에 "부모 CHANNEL 현재 멤버십을 요구" 복원 | J FAIL | 통과 |
| `community.nested-spaces` flag 삭제 | J FAIL | 통과 |
| RELEASING에서 assetOutcome RELEASED 허용(확인 전 결과 기록) | H FAIL | 통과(Draft 2020-12 탐침은 FAIL) |
| ACCESS_DECISION 판정 순서 3·4단계 교환(멤버십이 상태보다 앞섬) | J FAIL | 통과 |
| CONTRACT_TESTS에 하위 공간 픽스처(X1a) 복원 | J FAIL | 통과 |

## 미검증 (해야 할 것)

| 항목 | 이유 / 권장 |
|---|---|
| ajv·networknt로 재검증 | python `jsonschema`(Draft 2020-12)로는 검증했다(5장). JVM 쪽 networknt는 platform-common 1.2.0 릴리스 때, community-service 저장소 CI에서 같은 예시를 다시 돌린다 |
| community 이벤트의 platform-common **배포본** 봉투 검증 | 1.2.0은 아직 platform-common에 없다(PLATFORM_COMMON_CHANGES 2장). 현재는 제안 사본으로만 PASS |
| OpenAPI 3.1 공식 린트(Redocly·Spectral) | 미설치. 스크립트 구조 검사 범위만 확인 |
| CONTRACT_TESTS 실행 | 목록만 있다. community-service(V41-CM1)와 데이터 소유 서비스 저장소에서 구현한다 |
| Asset 인터페이스 정합성 | asset 계약(V41-A1) 없음. OPENING_FLOW 3장의 요구를 V41-A1 리뷰에서 대조한다 |
| 스키마로 표현할 수 없는 규칙(공개 상한 확대 금지, policyVersion 연속성, CHANNEL rootChannelId = 자기 자신) | 생산자·소유 서비스 계약 테스트로 검증한다(CONTRACT_TESTS) |
