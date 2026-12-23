# social 내부 관계 일괄 조회 계약 (D-V41-46~48·50·91·94·95·104)

기준: 사용자 결정 2026-12-15, Q-07(D-V41-16). 소비자는 [content-service 후기 조회](../content-service/REVIEW_VISIBILITY.md), [activity-service 감상 기록 조회](../../activity-v0.1.0-draft/README.md#e2-01-감상-기록-조회-가시성), user-service 프로필의 FOLLOWERS 판정과 차단 확인([user OpenAPI](../user-service/openapi/user-service.openapi.yaml), D-V41-91·104), community-service 공간 초대·가입 승인의 차단 확인(D-V41-94·95)이다. 단, `svc-community`는 아직 §3 허용 클라이언트가 아니며 auth C3 PR에서 추가할 예정이다(D-V41-95).
OpenAPI: `social-service/openapi/social-service.openapi.yaml`의 `lookupRelationshipsInternal`. 이 문서는 OpenAPI가 담지 못하는 규칙을 적는다.

## 1. 결정 요약

- 출처는 social-service 하나다. content에 팔로우·차단 복사본 테이블(이벤트 프로젝션)을 두지 않는다.
- 호출: `POST /api/v1/internal/relationships/lookup`. 입력은 열람자 `viewerId` 1명과 `authorIds` 1~100개(중복 불가)다. 100은 기술 한도이며 정책이 아니다.
- 출력은 작성자별 `following`과 `blocked` 두 불리언뿐이다. 요청한 `authorIds` 전체를 요청 순서대로 돌려준다.

## 2. 의미

| 필드 | true 조건 | 비고 |
|---|---|---|
| `following` | 열람자→작성자 팔로우가 `ACTIVE` | `REQUESTED`는 false. 작성자→열람자 방향은 보지 않는다 |
| `blocked` | 열람자→작성자 또는 작성자→열람자 차단이 하나라도 있음 | 방향·시각·생성자 비노출. 뮤트는 무관(D-V41-16) |

- `authorId == viewerId`, 존재하지 않는 사용자 ID는 둘 다 false다. social은 사용자 존재 여부를 확인·노출하지 않는다.
- 차단이 있어도 `following`은 false다(차단은 팔로우를 해제한다, D-V41-16). 호출자는 `blocked`를 우선한다.
- 차단 만료·보존 기간 등 새 정책은 정하지 않았다. 지금 저장된 차단 상태를 그대로 쓴다.

## 3. 인증·노출

- 토큰: `client_credentials`, scope `social.relationship.internal:read`, `aud=social-service`. 허용 클라이언트는 `svc-content`, `svc-activity`, `svc-user`다([scopes.yaml](../auth-service/scopes.yaml), D-V41-48·50·91). `svc-user`는 user-service의 FOLLOWERS 공개 범위 판정과 프로필 조회·검색의 차단 확인(D-V41-104)에 쓴다.
- 사용자 토큰으로는 호출할 수 없다. 사용자용 `social.relationship:read`(내 관계 조회)는 이 API를 허용하지 않는다. 검증은 공통 순서([AUTH_INTERFACE §4.2](../../v0.1.0-draft/auth-service/AUTH_INTERFACE.md))를 따른다. 토큰 없음은 401 `AUTH_UNAUTHENTICATED`(오류 파라미터 없는 `WWW-Authenticate: Bearer`), 제시된 토큰의 서명·만료·issuer·audience 실패는 401 `AUTH_UNAUTHENTICATED`(`WWW-Authenticate: Bearer error="invalid_token"`), scope 부족은 403 `AUTH_INSUFFICIENT_SCOPE`(`WWW-Authenticate: Bearer error="insufficient_scope", scope="social.relationship.internal:read"`)다. 서비스 scope에 사용자 토큰을 쓰거나 허용 클라이언트(`svc-content`, `svc-activity`, `svc-user`)가 아니면 403 `AUTH_FORBIDDEN`이다.
- 경로는 `/api/v1/internal/**`다. web-bff 허용 목록과 외부 라우팅에서 제외한다. 호출은 서비스 간 사설 경로로만 한다.
- 어떤 입력·상태에서도 차단 여부에 따라 달라지는 오류 코드·상태·헤더를 만들지 않는다.

## 4. 오류

| 상태 | 코드 | 상황 |
|---|---|---|
| 400 | `VALIDATION_FAILED` | `authorIds`가 비었거나 100개 초과, UUID 형식 오류, 중복, 알 수 없는 필드 |
| 401 | `AUTH_UNAUTHENTICATED` | 토큰 없음·서명·만료·issuer·audience 실패 |
| 403 | `AUTH_INSUFFICIENT_SCOPE` | scope 부족 |
| 403 | `AUTH_FORBIDDEN` | 사용자 토큰, 허용 클라이언트 아님 |
| 429 | `RATE_LIMITED` | 호출 한도 초과(값은 설정이며 계약에서 고정하지 않는다) |
| 500·503 | `INTERNAL_ERROR`·`SERVICE_UNAVAILABLE` | 내부 오류·저장소 장애 |

404는 없다. 사용자가 없어도 200과 false 값이다.

## 5. 호출자 동작: fail-closed

확인하지 못하면 숨긴다. 예외는 user-service 프로필이다(아래 마지막 항목). 서비스별 판정은 [후기 조회 규칙](../content-service/REVIEW_VISIBILITY.md)과 [감상 기록 조회 가시성](../../activity-v0.1.0-draft/README.md#e2-01-감상-기록-조회-가시성)을 따른다.

- 4xx·5xx, 연결 실패, 타임아웃, 토큰 발급 실패, 서킷 열림, 응답 파싱 실패, 요청과 다른 항목 집합(누락·초과·중복·순서 위반)은 모두 **확인 실패**다.
- 확인 실패면 FOLLOWERS와 PUBLIC을 포함해 차단 여부가 불확실한 타인의 후기·감상 기록을 숨긴다. 열람자 본인의 후기·감상 기록은 social 결과와 무관하게 판정한다.
- 타임아웃은 상한이 있는 서비스 설정값이다. 무한 재시도는 없다. 숫자는 계약에서 고정하지 않는다.
- user-service `SpaceAccessPort`처럼 판정을 포트 하나로 감싸 기본 거부로 구현한다.
- **user-service 프로필 예외(D-V41-104).** 확인 실패 시 프로필·검색의 FOLLOWERS 항목은 숨기지만(fail-closed) PUBLIC 항목은 유지한다. 장애 하나로 모든 타인 프로필이 사라지지 않게 하기 위해서다. 그래서 장애가 이어지는 동안에는 차단 관계여도 PUBLIC 항목이 보일 수 있다(알려진 한계). 확인에 성공하면 `blocked=true`인 프로필은 없는 사용자와 같은 응답으로 숨기고 검색에서 뺀다([user OpenAPI](../user-service/openapi/user-service.openapi.yaml) `getPublicProfile`·`searchProfiles`·`getProfileImage`).

## 6. 기존 계약과의 관계

- `social.relationship.events`(follow·block)는 그대로다. user-service는 D-V41-91에 따라 이 이벤트 기반 FOLLOWERS 조회 모델 대신 이 내부 API로 FOLLOWERS를 판정하고, D-V41-104에 따라 차단도 이 API로 확인한다. content는 이 이벤트를 소비하지 않는다.
- `GET /api/v1/me/relationships/{userId}`(사용자용)는 그대로이며 상대가 나를 차단했는지 돌려주지 않는다. 이 내부 API의 `blocked`는 방향을 숨긴 합성값이므로 사용자용 응답에 연결하지 않는다.
- 다른 서비스가 이 API를 쓰려면 별도 결정으로 클라이언트와 scope 허용을 추가한다.
