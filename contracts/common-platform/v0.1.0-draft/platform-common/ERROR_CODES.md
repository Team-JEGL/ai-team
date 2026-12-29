# 오류 코드 목록 (초안 v0.1.0-draft)

`code`는 Problem Details 확장 필드이며 클라이언트 i18n 키로 쓴다. `type` = `urn:team-jegl:problem:<code를 kebab-case로>` (D-C05).
새 코드는 소유 서비스 계약에 추가하고 이 표(공통) 또는 서비스 OpenAPI 설명(도메인)에 기록한다. 코드 삭제·의미 변경은 비호환 변경이다.

## 공통 (모든 서비스)

| code | HTTP | 의미 |
|---|---|---|
| `VALIDATION_FAILED` | 400 | 입력 형식·제약 위반. `errors[]` 동반 |
| `PAGINATION_CURSOR_INVALID` | 400 | 변조·만료 커서 |
| `AUTH_UNAUTHENTICATED` | 401 | 토큰 없음·서명/issuer/audience/만료 검증 실패 (`WWW-Authenticate: Bearer error="invalid_token"`) |
| `AUTH_INSUFFICIENT_SCOPE` | 403 | scope 부족 (`WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`) |
| `AUTH_FORBIDDEN` | 403 | scope는 있으나 역할·리소스 권한 없음(타인 리소스 등) |
| `AUTH_MFA_REQUIRED` | 403 | 관리자 작업에 MFA 인증(`amr`) 필요 |
| `RESOURCE_NOT_FOUND` | 404 | 리소스 없음 또는 존재 노출이 금지된 리소스 |
| `METHOD_NOT_ALLOWED` | 405 | 지원하지 않는 HTTP 메서드. `Allow` 헤더 동반 |
| `NOT_ACCEPTABLE` | 406 | 요청의 `Accept`에 맞는 응답 형식 없음 |
| `RESOURCE_CONFLICT` | 409 | 상태 충돌(일반) |
| `IDEMPOTENCY_REQUEST_IN_PROGRESS` | 409 | 같은 `Idempotency-Key` 처리 중 |
| `PRECONDITION_FAILED` | 412 | `If-Match` 불일치 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | 지원하지 않는 요청 본문 미디어 타입 |
| `IDEMPOTENCY_KEY_MISMATCH` | 422 | 같은 키, 다른 요청 |
| `RATE_LIMITED` | 429 | 요청 제한 (`Retry-After`) |
| `INTERNAL_ERROR` | 500 | 내부 오류 (세부 정보 노출 금지) |
| `DEPENDENCY_UNAVAILABLE` | 503 | 하위 의존 장애·Circuit Open |

## 도메인 (서비스 OpenAPI가 원본)

| code | HTTP | 서비스 |
|---|---|---|
| `AUTH_VERIFICATION_TOKEN_INVALID` | 400 | auth — 만료·사용됨·위조 인증 토큰 (원인 구분 노출 금지) |
| `AUTH_REGISTRATION_CONSENT_OUTDATED` | 409 | auth — 가입 동의 문구 버전이 현재 버전이 아님 |
| `AUTH_ACCOUNT_INACTIVE` | 403 | auth — 비활성 계정. 탈퇴 계정의 토큰은 401 `AUTH_UNAUTHENTICATED`(AUTH_INTERFACE §13) |
| `USER_PROFILE_NOT_FOUND` | 404 | user |
| `USER_REPRESENTATIVE_BADGE_NOT_OWNED` | 409 | user — 보유하지 않은 배지를 대표 배지로 지정 |
| `CHALLENGE_NOT_FOUND` | 404 | challenge |
| `CHALLENGE_NOT_OPEN` | 409 | challenge — 기간 외·미게시·종료 |
| `CHALLENGE_ALREADY_JOINED` | 409 | challenge |
| `CHALLENGE_COMPLETION_NOT_ALLOWED` | 409 | challenge — 직접 완료가 허용되지 않은 진행 방식 |
| `CHALLENGE_ALREADY_COMPLETED` | 409 | challenge — 같은 주기 내 중복 완료 |
| `REWARD_POINT_INSUFFICIENT_BALANCE` | 409 | reward |
| `BADGE_NOT_FOUND` | 404 | badge |
| `NOTIFICATION_NOT_FOUND` | 404 | notification |
| `BFF_SESSION_REQUIRED` | 401 | web-bff — 세션 없음·만료·토큰 갱신 실패 |
| `BFF_FORBIDDEN` | 403 | web-bff — 로그인 상태에서 익명 전용 작업 요청 등 접근 권한 없음 |
| `BFF_LOGOUT_INCOMPLETE` | 503 | web-bff — IdP 로그아웃 미완료 |
| `BFF_CSRF_INVALID` | 403 | web-bff — CSRF 토큰 누락·불일치 |
| `BFF_ORIGIN_NOT_ALLOWED` | 403 | web-bff — 허용되지 않은 Origin/Sec-Fetch-Site |
| `BFF_RETURN_TO_INVALID` | 400 | web-bff — 같은 출처 상대 경로가 아닌 returnTo |
