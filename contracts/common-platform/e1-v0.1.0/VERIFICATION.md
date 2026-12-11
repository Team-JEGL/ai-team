# 검증 결과 (2026-12-01)

## 실행 환경과 입력

- Node.js v26.13.1. YAML 파서는 cezar 패키지에 들어 있는 `yaml`(eemeli/yaml, T-0과 같은 것). 새로 설치한 도구 없음.
- T-0 검증기: `contracts/common-platform/v0.1.0-draft/tools/validate-contracts.mjs`(수정하지 않음).
- T-A 기준 스키마: platform-common `origin/main` d59dc34 (`git archive origin/main common-contracts/src/main/resources/schemas`). PR #4는 2026-11-30 병합됐고 head 59a5204와 `common-contracts` 내용이 같다(`git diff 59a5204 origin/main -- common-contracts` 차이 없음). **최종 검증은 이 T-A 1.0.0 기준으로 수행했다.**
- user-service 기준: `origin/main` 7534006, 이벤트 형식은 PR #5 head 06dfade(병합 커밋 `1ea3c23`)의 `ProfileOutbox.kt`·`ProfileIntegrationTest.kt`.

## 1. T-0 검증기 (ROADMAP T-C AC 1)

```
cd contracts/common-platform/e1-v0.1.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml-dist-path>
→ 합계: PASS 292 / FAIL 0 (exit 0)
```

| 항목 | 결과 |
|---|---|
| JSON·YAML 파싱(YAML 중복 키 금지) | 89개 파일 통과 |
| 이벤트 스키마 메타 일관성($id↔파일명, type·source·dataschema const, x-topic 접두어, 생산 서비스 디렉터리, x-partition-key) | 16/16 (user 2, social 10, content 4) |
| 유효 예시 통과 | 24/24 (이벤트 20, 봉투 1.1.0 제안 4) |
| 무효 예시 거부 — 의도한 이유로 거부됐는지 출력으로 1건씩 확인 | 38/38 (예: `invalid-group-approval-without-authority` → `approvedBy` oneOf 불일치, `invalid-blocked-without-causation` → `causationid` 누락(if→then), `invalid-draft-format-with-nickname-locale` → `허용되지 않은 속성 nickname`, `invalid-social-source-under-1.0.0` → 1.0.0 `/source` 패턴 위반) |
| 이벤트 의미 검사(partitionkey == data 키 == subject ID) | 유효 예시 전부 일치, 불일치 예시 거부 |
| OpenAPI 3개 + 공통: 3.1.x, 로컬 `$ref`, operationId 전역 유일, path 파라미터, 4xx·5xx `application/problem+json`, scope ⊆ `auth-service/scopes.yaml` | 통과 |
| OpenAPI media-type 예시를 스키마로 검증 | 120건 통과 |
| 서비스 OpenAPI의 공통 컴포넌트 복사본 == `common-components.yaml` | 3/3 |
| Problem: OpenAPI 공통 컴포넌트 == `problem-details.schema.json`(T-A 1.0.0 사본) | 일치 |

## 2. 보조 검사 `tools/check-e1.mjs`

```
node tools/check-e1.mjs . --draft ../v0.1.0-draft --platform-common <T-A schemas 폴더> --yaml <yaml-dist-path>
→ 합계: PASS 118 / FAIL 0 (exit 0)
```

| 묶음 | 내용 | PASS |
|---|---|---|
| A | T-A 1.0.0 스키마 5종 사본 == platform-common origin/main 원본. 봉투 1.1.0 제안은 source·type 허용 목록에 social·content만 추가하고 나머지는 1.0.0과 동일 | 11 |
| B | OpenAPI 안의 PrincipalRef·ResourceRef 사본(`x-schema-id`) == T-A 1.0.0 | 3 |
| C | 이벤트 스키마 봉투 참조(user → 1.0.0, social·content → 1.1.0 제안)와 외부 `$ref` 해석 | 32 |
| D | 기존 user operation·응답 코드·scope·`Profile`·`Preferences`·`Growth` 유지, `ProfilePatch`는 nickname 외 동일, created.v1 차이는 nickname·locale 제거뿐이고 type·Topic·subject·키 동일, 초안 파일 미수정, 그 밖의 기존 type 재정의 없음 | 18 |
| E | v0.1.0-draft scope 20개 값 그대로 보존, audiences 상위집합, clients 동일 | 21 |
| F | `x-pending-decision`·`x-decision` ID 13종이 모두 DECISIONS_PENDING 표에 정의됨, Q-04·Q-05·Q-07·Q-08·Q-09가 계약에서 실제 참조됨 | 18 |
| G | Q-04 3단계·4항목·비로그인 차단, Q-05 닉네임 표본 11건(허용 5, 거부 6: 1자·21자·하이픈·공백·자모 단독·한자), 중복 409 없음 | 15 |

## 3. 검사기 음성 테스트

산출물을 임시 사본으로 복사해 결함 9종을 주입하고 두 검사를 실행했다. 사본은 삭제했다.

| 주입한 결함 | 검출 |
|---|---|
| social OpenAPI의 PrincipalRef 사본 변조 | check-e1 B FAIL |
| `Profile` 필수 필드 삭제(기존 API 비호환) | check-e1 D FAIL |
| `user.profile.created.v1` data에 nickname 재추가 | check-e1 D FAIL |
| 정의되지 않은 결정 ID `Q-99` | check-e1 F FAIL |
| Q-04에 없는 공개 범위 값 `FRIENDS` | check-e1 G FAIL |
| 기존 scope 설명 변경 | check-e1 E FAIL |
| 봉투 1.1.0 제안에 `schedule` 추가(요청 범위 초과) | check-e1 A FAIL |
| social 이벤트가 봉투 1.0.0 참조 | check-e1 C FAIL + **T-0 검증기 FAIL**(1.0.0이 `/social-service` 거부) |
| 닉네임 최대 길이 30 | check-e1 G FAIL |

결과: check-e1 PASS 110 / FAIL 9(결함 9종 모두 1건씩), T-0 검증기 PASS 291 / FAIL 1.

## 4. 후속 명문화 재검증 (2026-12-11)

[첫 구현 단위 후속 명문화](README.md#첫-구현-단위-후속-명문화-2026-12-11) 반영 후 저장소 계약 CI 진입점(`bash .github/contract-ci/verify.sh`, platform-common pin d59dc34)으로 다시 실행했다.

| 검사 | 결과 |
|---|---|
| T-0 검증기 | PASS 292 / FAIL 0 (변화 없음. 설명·`x-pending-decision`만 바뀌었다) |
| `tools/check-e1.mjs` | PASS 118 / FAIL 0 |
| 패키지별 공식 진입점 | e1-v0.1.0 2/2, 나머지 패키지도 모두 통과 |

## 5. E1-D09 이벤트 분류와 main 대조

원격 `refs/heads/main`과 같은 커밋에서 생산 경로, Kafka 리스너, outbox, DB 마이그레이션 및 실패 처리 코드를 대조했다. 결과는 [content 이벤트 표](content-service/events/README.md#e1-d09-분류-및-main-구현-상태)와 [social 이벤트 표](social-service/events/README.md#e1-d09-분류-및-main-구현-상태)에 있다.

- **content-service main `73325f2b1c050ccf430d9bd61a480ff72dfe6dff`.** 등록·수정이 outbox에 기록된다. 승인·반려는 스키마와 이벤트 빌더가 있으며, 빌더를 호출해 outbox에 기록하는 생산 경로는 없다. main에 대상 consumer, Inbox, DLT 및 소비자 재처리 경로가 없다. 발행 relay는 실패 시 백오프 후 다시 전송하고, 완료 기록에 실패하면 리스 만료 후 재전송한다. [ContentService.kt](https://github.com/Team-JEGL/content-service/blob/73325f2b1c050ccf430d9bd61a480ff72dfe6dff/src/main/kotlin/com/github/teamjegl/content/catalog/application/ContentService.kt#L123), [CatalogEvents.kt](https://github.com/Team-JEGL/content-service/blob/73325f2b1c050ccf430d9bd61a480ff72dfe6dff/src/main/kotlin/com/github/teamjegl/content/catalog/application/CatalogEvents.kt#L19), [OutboxAdapters.kt](https://github.com/Team-JEGL/content-service/blob/73325f2b1c050ccf430d9bd61a480ff72dfe6dff/src/main/kotlin/com/github/teamjegl/content/shared/event/OutboxAdapters.kt#L86)
- **social-service main `7471c22d8c949e58968ee57136e56397234cf741`.** 팔로우·차단 5종은 관계 outbox로 발행하며 그룹 5종은 발행 경로가 없다. Kafka 리스너는 `user.profile.events`를 구독한다. 대상 관계·그룹 이벤트에는 Inbox, DLT 및 소비자 재처리 경로가 없다. 관계 outbox relay는 발행 실패 시 다음 발행 시각을 갱신하고 만료된 리스를 회수한다. [RelationshipService.kt](https://github.com/Team-JEGL/social-service/blob/7471c22d8c949e58968ee57136e56397234cf741/src/main/kotlin/com/github/teamjegl/social/relationship/RelationshipService.kt#L89), [RelationshipOutboxRelay.kt](https://github.com/Team-JEGL/social-service/blob/7471c22d8c949e58968ee57136e56397234cf741/src/main/kotlin/com/github/teamjegl/social/event/RelationshipOutboxRelay.kt#L77), [ProfileConsumer.kt](https://github.com/Team-JEGL/social-service/blob/7471c22d8c949e58968ee57136e56397234cf741/src/main/kotlin/com/github/teamjegl/social/profile/ProfileConsumer.kt#L39)

| 검사 | 결과 |
|---|---|
| `npm test` | 43개 통과, 실패 0 |
| `bash .github/contract-ci/verify.sh` | E1 공식 진입점 2/2 및 나머지 패키지 공식 진입점 모두 통과 |
| 변경 범위 | 이벤트 분류·버전 규칙 문서와 D-V41-25 예외를 갱신했다. v2 스키마·정상/무효 예시와 E1 보조 검증을 추가했다. |

## 6. E1-D09 v2 계약 검증 (2026-12-11 사용자 승인)

- 상태 변경 v2 12종(content 3, social 9)은 기존 봉투·topic·파티션 키와 payload 제약을 유지하며 필수 양의 정수 `data.version`을 추가한다. 독립 발생 사실 예외는 그룹 생성(`social.group.created.v1`) 1종이다.
- T-0 검증기가 v2의 정상 예시 12건을 허용하고 version 누락·0·소수 예시 36건을 거부한다. `tools/check-e1.mjs`의 H 절은 v2 대상 목록, v1 대비 스키마 차이, 각 무효 예시가 정상 예시에서 version만 바꾸었는지를 확인한다.
- 서비스 main 판정은 위 스냅샷을 기준으로 한다. 발행자 전환과 병행 발행 여부는 [전환 제안](README.md#v1에서-v2로-전환하는-방안-제안)으로 기록했다.

| 검사 | 결과 |
|---|---|
| `npm test` | 43개 통과, 실패 0 |
| `bash .github/contract-ci/verify.sh` | T-0 E1 PASS 412 / FAIL 0, E1 보조 검사 PASS 179 / FAIL 0, 모든 계약 패키지 통과 |
| v1 스키마·예시 파일 비교 | 이전 PR HEAD와 바이트 동일 |

## 미검증 (해야 할 것)

| 항목 | 이유 / 권장 |
|---|---|
| 정식 JSON Schema 2020-12 구현(ajv, networknt)으로 재검증 | 도구 설치 없이 T-0 부분 구현 검증기를 썼다. platform-common 1.1.0 릴리스 때 networknt로, 서비스 저장소 CI에서 같은 예시를 다시 돌린다 |
| social·content 이벤트의 T-A **배포본** 봉투 검증 | 1.1.0은 아직 platform-common에 없다(변경 요청 PLATFORM_COMMON_CHANGES.md). 현재는 제안 사본으로만 PASS |
| user-service PR #5 실제 산출 이벤트로 스키마 검증 | PR #5 코드·테스트를 읽고 형식을 맞췄다. 실제 발행 레코드를 이 스키마로 검증하는 생산자 계약 테스트는 PR #5/T-E 쪽 작업이다 |
| OpenAPI 3.1 공식 린트(Redocly·Spectral) | 미설치. 스크립트 구조 검사 범위만 확인 |
| `pg_trgm` 등 검색 색인 | 기술 검증 항목(DECISIONS "v3 추가 검증"). 계약은 일치 방식을 정하지 않음 |
| web-bff E1 조합 계약 | E1-06 범위. 이 계약 승인 후 작성 |
