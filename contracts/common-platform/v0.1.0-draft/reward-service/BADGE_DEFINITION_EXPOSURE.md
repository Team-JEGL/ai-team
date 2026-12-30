# 배지·칭호 정의 노출과 배지 공개 보상 확인 (reward-service)

작성 2026-12-24 · 상태 **사용자 결정 반영(D-V41-105~110), 독립 리뷰 대기** · 소유: reward-service · 소비: challenge-service, web-bff

배지·칭호 정의 중 어떤 것을 공개 카탈로그에 보여 주고, 어떤 배지를 공개 챌린지의 보상으로 쓸 수 있는지 정한다.
공개 카탈로그 노출 기준은 reward-service PR #15(Flyway V10)가 구현한 내용과 같다. 내부 확인 API, `code` 열, 미출시 배지 지급 제한은 아직 구현되지 않았다.
이 폴더의 badge 초안(`badge-service/openapi`)과 web-bff의 배지 목록도 PR #15와 같은 커서 페이지로 맞췄다. 목록 항목의 필드(외형 메타데이터 등)는 reward-service OpenAPI가 기준이며 이 초안의 `Badge`와 다르다.

## 1. 정의 필드

`badge_definition`과 `title_definition`에 같은 필드를 둔다.

| 열 | 값 | 기본값 | 뜻 | 구현 |
|---|---|---|---|---|
| `status` | `ACTIVE` / `INACTIVE` | — | 정의 활성 여부 | 있음 |
| `condition_visibility` | `PUBLIC` / `HIDDEN` | `PUBLIC` | 얻기 전에 정의의 존재와 조건을 보여 줘도 되는지. 지급 기록의 `badge_award.visibility`(보유자의 전시 설정)와 다르다 | V10 |
| `launch_flag` | boolean | `true` | 출시 여부. 관리자 생성 요청에서 생략하면 true | V10 |
| `code` | 문자열(예: 배지 `BXX`, 칭호 `TXX`) | 없음(등록 때 필수) | 정의 고유 코드. 테이블마다 고유하며 등록 뒤 바꾸지 않는다 | V11 (D-V41-108) |
| `rarity` | `COMMON` / `UNCOMMON` / `RARE` / `EPIC` / `LEGENDARY` | `COMMON` | 희귀도 5단계(일반·고급·희귀·영웅·전설). 출시 뒤 실데이터로 조정 가능한 운영 데이터(불변 아님) | V12 (D-V41-76 · Duet-D06) |

- `code`는 운영에서 정의를 등록할 때 함께 넣는다. 기존 행과 첫 지급이 암묵 등록한 정의의 `code` 채우기·`NOT NULL` 전환 절차는 reward-service README를 따른다.
- **카탈로그 시드(코드 목록, HIDDEN 여부, 조건, 개수)는 공개 저장소에 두지 않는다.** 이 계약과 reward-service 저장소의 마이그레이션·테스트 픽스처에도 넣지 않는다. 운영 정의 등록 때 함께 넣는다.
- `code`는 공개 응답(공개 목록, 내부 확인 API)에 넣지 않는다. 일련번호 형태의 코드가 공개되면 빈 번호로 숨은 정의의 존재가 드러난다.
- `rarity`는 배지·칭호 정의 양쪽에 적용하며 공개 목록·본인 목록·관리자 표현(`AdminBadge`)에 노출한다. 내부 확인 API(`getBadgeRewardEligibility`)에는 넣지 않는다.

## 2. 공개 카탈로그 노출 기준 (reward-service PR #15와 같음)

- `GET /api/v1/badges`와 `GET /api/v1/titles`는 `status = ACTIVE`, `condition_visibility = PUBLIC`, `launch_flag = true`를 모두 만족하는 정의만 나열한다.
- 각 항목에는 `rarity`(`COMMON`·`UNCOMMON`·`RARE`·`EPIC`·`LEGENDARY`)를 포함한다. 미획득 히든·INACTIVE·미출시 정의는 같은 노출 필터로 제외되며 희귀도별 개수·합계 필드를 두지 않으므로, 희귀도로도 희귀도별 개수로도 존재가 드러나지 않는다(D-V41-76).
- 공개(ACTIVE·PUBLIC·출시) 배지·칭호의 희귀도는 미획득자를 포함해 모두에게 표시한다. "획득자에게만 보이는 희귀도" 안은 채택하지 않는다(D-V41-113으로 미결 해소).
- 커서도 같은 조건으로 확인한다. 숨김·INACTIVE·미출시 정의와 없는 ID의 커서는 모두 같은 400 `PAGINATION_CURSOR_INVALID`(상태 코드·본문·헤더 동일)다. 조회 사이에 정의가 조건에서 벗어나도 같은 400이다.
- 페이지는 커서 방식이다. 파라미터는 `cursor`(이전 응답의 `nextCursor`, 불투명 값)와 `limit`(1~100, 기본 20)이고 정렬 파라미터는 없다(배지는 `badgeId`, 칭호는 `titleId` 오름차순). 응답은 `items`·`nextCursor`(마지막이면 null)·`hasNext`뿐이다.
- 목록에는 개수·합계 필드가 없다. 페이지 크기와 `hasNext`는 노출되지 않는 정의의 유무에 따라 달라지지 않는다.
- 유효하지 않은 토큰을 제출하면 401이다(비로그인 조회는 허용).
- 공개 상세 조회 엔드포인트는 없다. 추가한다면 조건을 벗어난 정의는 없는 ID와 같은 404여야 한다.
- 본인 목록(`/api/v1/badges/me`, `/api/v1/titles/me`)에는 이 조건을 적용하지 않는다. 본인이 얻은 숨김·INACTIVE·미출시 정의는 계속 보인다.
- 다른 사용자 프로필의 배지·칭호 표시는 D-V41-132와 8절을 따른다. 정의가 공개인 항목은 다른 사용자에게 그대로 표시하며, 그 밖의 항목(공개 범위를 확인할 수 없는 정의, 미출시 정의, 분류 전 정의 포함)은 프로필 상세에서 공통 가림 표시로만 나타내고 응답에 식별자, 이름, 스타일, 테마, 사유를 넣지 않는다. 그 밖의 항목은 검색과 채널 프로필에서 미장착과 같게 응답한다. 소유자의 전시 설정이 먼저 적용되며, 소유자가 전시 설정으로 숨긴 항목에는 가림 표시도 하지 않는다. 본인에게는 자기 항목이 모두 보인다.

## 3. 배지 공개 보상 확인 API (D-V41-105·106)

| 항목 | 값 |
|---|---|
| 경로 | `GET /api/v1/internal/badge-reward-eligibility/{badgeId}` |
| operationId | `getBadgeRewardEligibility` ([OpenAPI](openapi/reward-service.openapi.yaml)) |
| 인증 | 서비스 토큰(`client_credentials`), `aud: reward-service`, scope `reward.badge:verify` |
| 허용 클라이언트 | `svc-challenge` 하나 ([scopes.yaml](../auth-service/scopes.yaml)). 사용자 토큰 불가, web-bff 중계 없음 |
| 200 | `{"badgeId": "<uuid>", "eligible": true \| false}`, `Cache-Control: no-store` |
| 400 | 형식이 잘못된 UUID: `VALIDATION_FAILED` |
| 401 / 403 | 토큰 오류, scope 부족, 허용되지 않은 클라이언트 |

- `eligible: true`는 정의가 `ACTIVE`이고 `condition_visibility = PUBLIC`이며 `launch_flag = true`일 때뿐이다. 2장의 공개 목록 조건과 같다.
- 숨김·INACTIVE·미출시 정의와 없는 ID는 모두 같은 `200 {"badgeId", "eligible": false}`다. **404를 쓰지 않으며 사유를 구분하지 않는다.** 상태 코드·본문·헤더가 같다.
- 경로: 결정 당시 제안은 `/api/v1/badge-reward-eligibility/{badgeId}`였다. 서비스 전용 API를 `/api/v1/internal/` 아래에 두는 기존 관례(user `ai-profiles`, social `relationships/lookup`, asset 지갑)에 맞춰 `/api/v1/internal/`을 붙였다. 기존 `POST /api/v1/point-debits`는 경로를 바꾸지 않는다.
- 구현 메모: reward-service의 기존 서비스 토큰 검사(sub = client_id, 사용자 클레임 없음)를 그대로 쓰고, 허용 클라이언트는 `reward.point:debit`과 분리된 설정 목록으로 둔다. `reward.point:debit`을 재사용하면 challenge-service에 포인트 차감 권한이 생기므로 쓰지 않는다.

## 4. challenge-service 규칙 (D-V41-107)

- 공개 챌린지를 생성하거나 게시할 때 **모든 배지 보상**(관리자 표현의 `hidden: true` 보상 포함)을 이 API로 확인한다. 하나라도 `eligible: false`이면 생성·게시를 거부한다. 현재 challenge-service의 챌린지는 모두 공개 챌린지다.
- reward 장애, 타임아웃, reward의 401·403 응답이면 거부한다(fail-closed). 확인하지 못한 배지 보상이 있는 채로 생성·게시하지 않는다.
- 거부 응답은 숨은 배지와 없는 배지를 구분하지 않는다. 사용할 수 없는 모든 경우(숨김, INACTIVE, 미출시, 없는 ID)가 같은 응답이다. 오류 코드와 상태 코드(예: 400 `VALIDATION_FAILED`, 해당 보상을 가리키는 `errors[].pointer`)는 challenge 구현 PR에서 계약에 적는다. 장애로 인한 거부는 이와 별개로 503 `DEPENDENCY_UNAVAILABLE`로 둘 수 있다(사용 가능 여부를 드러내지 않는다).
- 확인은 생성·게시 시점에만 한다. 게시 뒤 배지가 숨김·INACTIVE·미출시로 바뀌는 경우의 처리는 이 결정의 범위가 아니다.

## 5. 숨은 배지의 지급 경로 (D-V41-109)

- HIDDEN 배지는 Adventure 숨은 퀘스트 엔진과 SYSTEM 지급으로만 나간다. 공개 챌린지의 보상이 될 수 없다.
- 따라서 공개 챌린지 정의(관리자 표현과 완료 이벤트 포함)에 보이는 배지 ID는 공개 보상으로 확인된 배지뿐이며, 노출돼도 된다.

## 6. 미출시 배지 지급 (D-V41-110)

`launch_flag = false`인 배지는 **SYSTEM 지급으로만** 줄 수 있다. 이번 reward 구현에서 반드시 반영한다(권장이 아니다).

reward-service main(PR #15 병합 후)의 지급 경로는 다음과 같다. 지급 출처는 `BadgeSourceType`(`badge_award.source_type`)이다.

| 출처 | 실제 경로 | 미출시 배지 |
|---|---|---|
| `CHALLENGE_COMPLETION` | 이벤트 소비자 → `GrantCompletionReward` → `GrantBadge.grantChallengeCompletion` | **거부**(일반 지급) |
| `LEVEL_INCREASE` | 레벨 상승 자동 지급(출처만 정의됨) | **거부**(일반 지급) |
| `ADMIN_GRANT` | `GrantBadge.grant`. 인과 ID(causationId) 없이 허용되는 유일한 출처다. HTTP 엔드포인트는 아직 없고, 관리자 수동 지급(`badge:manage`)이 이 출처를 쓴다 | **허용**(SYSTEM 지급) |

- 일반 지급은 챌린지 완료, 이벤트 소비자 같은 자동 지급이다. 앞으로 생기는 자동 지급 경로(Adventure 숨은 퀘스트 엔진 포함)도 일반 지급이다.
- SYSTEM 지급은 운영자가 직접 주는 지급이다. 관리자 수동 지급이 여기에 해당하며 `ADMIN_GRANT` 출처로 기록한다.
- 판정은 지급 직전 `GrantBadge`에서 출처를 기준으로 한다. 현재 지급 경로는 `launch_flag`를 보지 않으므로 이 검사를 새로 넣는다.

### 6.1 미출시 판정과 숨김(HIDDEN)의 관계

- 지급 판정의 미출시 검사는 **`launch_flag`만** 본다. 공개 보상 판정(ACTIVE·PUBLIC·출시, 3장)을 지급 판정에 다시 쓰지 않는다. `condition_visibility`는 지급 가능 여부에 영향을 주지 않는다.
- 출시된(`launch_flag = true`) 숨은 배지는 Adventure 숨은 퀘스트 엔진으로 지급할 수 있다(D-V41-109).
- 숨김이면서 미출시인 배지는 SYSTEM(`ADMIN_GRANT`) 지급으로만 줄 수 있다.
- Adventure 엔진을 포함한 자동 지급 경로는 `ADMIN_GRANT` 출처를 빌려 쓰지 않는다. 자동 지급은 자기 출처(새 경로면 새 `BadgeSourceType`)로 기록한다. `ADMIN_GRANT`를 빌려 쓰면 미출시 검사가 우회된다.

| 정의 | 자동 지급(챌린지 완료·레벨 상승·Adventure 엔진 등) | SYSTEM(`ADMIN_GRANT`) 지급 |
|---|---|---|
| 공개·출시 | 허용 | 허용 |
| 숨김·출시 | 허용(Adventure 숨은 퀘스트 엔진. 공개 챌린지 보상은 3·4장으로 막힘) | 허용 |
| 공개·미출시 | 건너뜀(6.2) | 허용 |
| 숨김·미출시 | 건너뜀(6.2) | 허용 |

### 6.2 자동 지급에서 미출시 배지를 만났을 때

- 예외를 던지지 않고 **그 배지만 건너뛴다.** 같은 이벤트의 XP·포인트와 다른 보상은 정상 처리하고 커밋한다. 재시도하거나 DLT로 보내지 않는다.
- 건너뛴 건은 로그와 지표로 남긴다. 배지 ID만 쓰고 `code`는 쓰지 않는다.
- **소급하지 않는다(사용자 결정 2026-12-24).** 나중에 배지를 출시해도 건너뛴 이벤트로 다시 지급하지 않는다. 필요하면 운영자가 SYSTEM 지급으로 개별 처리한다. 보류 테이블이나 일괄 작업은 두지 않는다.

## 7. 공개 보상 목록 검사 (비공개)

- "공개 보상 목록에 HIDDEN 배지가 들어가면 빌드 실패" 검사를 둔다. 이 검사는 code 목록만 쓰는 **비공개 검증**이며 공개 저장소에는 넣지 않는다.
- 이 문서에는 규칙이 있다는 사실만 적는다. 검사에 쓰는 코드 목록과 조건은 적지 않는다.

## 8. 정의 공개 상태 전달과 프로필 표시 (D-V41-132)

정의의 공개 상태는 `PUBLIC` 또는 `HIDDEN`이다. 공개 카탈로그 조건(ACTIVE·PUBLIC·출시)을 만족하고 `code`가 등록된 정의만 `PUBLIC`이다. 지급 기록의 `badgeVisibility`는 보유자의 전시 설정이며 정의의 공개 상태와 다르다.

상태는 지급 이벤트의 선택 필드 `definitionExposure`와 `*.award.definition-exposure-changed.v1` 이벤트로 전달한다. 생산자는 정의 행을 바꾸는 같은 트랜잭션에서 `version`을 올리며, 공개 상태 계산 규칙이 바뀔 때도 올린다. `version`은 삭제 후 재등록이나 복원으로 되돌아가지 않는다. 소비자는 정의별로 `version`이 가장 큰 값만 유지한다. 같은 `version`에 다른 값이 오면 생산자의 계약 위반이며 소비자는 `HIDDEN`을 택한다. 필드가 없으면 기존 상태를 바꾸지 않는다. 받은 상태가 없거나 값을 해석할 수 없으면 `HIDDEN`으로 다루며, 앞으로 `visibility` 값을 추가할 때는 `version`을 올려 발행하거나 새 이벤트 버전을 쓴다.

- 지급 이벤트 선택 필드: [`badge.award.granted.v1`](../badge-service/events/schemas/badge.award.granted.v1.schema.json), [`title.award.granted.v1`](events/schemas/title.award.granted.v1.schema.json)의 `data.definitionExposure`(`visibility`, `version`).
- 정의 공개 상태 변경 이벤트: [`badge.award.definition-exposure-changed.v1`](../badge-service/events/schemas/badge.award.definition-exposure-changed.v1.schema.json), [`title.award.definition-exposure-changed.v1`](events/schemas/title.award.definition-exposure-changed.v1.schema.json). `time`은 `data.changedAt`과 같으며, 같은 상태를 재발행할 때는 이벤트 `id`만 새로 만들고 `version`과 `changedAt`은 유지한다. `data`에는 이름, 코드, 조건, 사유를 넣지 않는다.
- 프로필 응답 표시: `user-service` `PublicProfileEquipment`의 선택 필드 `maskedItems`(`badge`, `title`)는 프로필 상세의 다른 사용자 응답에서 공통 가림 표시가 필요한 항목이 있을 때만 존재하며(`badge`와 `title` 중 하나 이상 `true`), 소유자가 전시 설정으로 숨긴 항목에는 가림 표시도 하지 않는다. 해당 항목의 기존 필드는 미장착과 같으며, 그 밖의 항목에 대해 검색·채널 프로필은 미장착과 같게 응답하고 검색·채널 프로필·본인 응답에는 `maskedItems`가 없다([user-service OpenAPI](../user-service/openapi/user-service.openapi.yaml)).
