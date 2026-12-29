# web-bff 인터페이스 계약 (초안 v0.1.0-draft)

상태: **초안 — 리뷰 전**. 소유: web-bff. 소비: platform-web. 하위 의존: auth/user/challenge/reward/badge/notification-service.
근거: ADR 011(독립 Web BFF), SECURITY(BFF 서버 측 토큰 관리, 브라우저 토큰 직접 저장 금지, HttpOnly/Secure 쿠키, SameSite, CSRF·세션 고정 방어, 세션별/전체 로그아웃), ARCHITECTURE(BFF 세션 Redis 우선 검토).
기계 판독 원본: [`openapi/web-bff.openapi.yaml`](openapi/web-bff.openapi.yaml). 인증 측 규칙은 [AUTH_INTERFACE](../auth-service/AUTH_INTERFACE.md) §1·§7·§8.

## 1. 불변 규칙 (검증 스크립트가 강제)

| 규칙 | 검사 방식 (`tools/validate-contracts.mjs`) |
|---|---|
| 브라우저는 Bearer 토큰을 보내지도 받지도 않는다 | `info.x-browser-facing: true` 문서의 어떤 operation도 `platformOidc` 보안 스킴을 쓰지 않음 / 응답 스키마(참조 따라감)에 `token`·`jwt`·`bearer`가 들어간 필드 없음(`csrfToken`만 예외) / 응답 헤더에 `Authorization`·`X-*-Token` 없음 |
| 상태 변경 요청은 세션 + CSRF | POST/PUT/PATCH/DELETE의 모든 보안 대안에 `bffSession`과 `csrfToken`이 함께 있음 (내부 전용 OIDC 엔드포인트 `x-oauth-standard` 제외) |
| BFF가 호출하는 하위 API는 실제로 있고, BFF가 그 권한을 얻을 수 있다 | `x-downstream`의 operationId가 해당 서비스 명세에 있음 / 그 operation의 scope가 `user`·`oidc` 종류이거나 `clients`에 `web-bff`가 있는 `service` 종류 |
| 전달하는 응답 스키마는 하위 원본과 같다 | `x-copied-from` 스키마 == 원본 (D-C29) |

## 2. 세션

| 항목 | 계약 |
|---|---|
| 쿠키 | `__Host-session` (이름·수명 D-C30). `HttpOnly; Secure; Path=/; SameSite=Lax`(D-C23), `Domain` 없음 |
| 값 | 불투명 세션 ID. 서버 측 저장소(Redis 우선 검토)에 사용자 토큰·`sid`·만료·CSRF 토큰을 둔다. 쿠키에 토큰·사용자 정보 저장 금지 |
| 익명 세션 | `GET /api/v1/session`이 없으면 생성. 가입·이메일 인증 같은 비로그인 상태 변경도 CSRF로 보호하기 위함 |
| 세션 고정 방어 | 로그인 콜백 성공 시 **세션 ID 재발급**, 익명 세션 데이터는 필요한 것만 이전(returnTo 등) |
| 토큰 갱신 | 하위 호출 직전 Access Token 만료가 가까우면 BFF가 Refresh(회전). `invalid_grant`(재동의 필요·재사용 감지 포함)이거나 요청을 보낸 뒤 5xx·시간 초과로 결과가 불분명하면 BFF 세션 삭제 → 401 `BFF_SESSION_REQUIRED`. 연결 전 실패가 확실할 때만 세션을 유지하고 503 `DEPENDENCY_UNAVAILABLE` |
| 만료 | 유휴·절대 만료 시간은 **보안 정책 결정(D-C30) — 값 미정** |

## 3. 로그인·로그아웃 흐름

```mermaid
sequenceDiagram
  autonumber
  participant W as 브라우저(platform-web)
  participant B as web-bff
  participant A as auth-service(OP)
  W->>B: GET /api/v1/auth/login?returnTo=/me
  B->>B: state·nonce·code_verifier 서버 세션 저장
  B-->>W: 302 authorization_endpoint (code_challenge S256)
  W->>A: 로그인(+MFA)
  opt 재동의 강제 중이고 유효한 동의가 없음 (AUTH_INTERFACE §12)
    A-->>W: Auth의 재동의 화면 (만 19세 이상·이용약관, 미선택)
    W->>A: 두 항목 동의 제출 (Auth CSRF)
  end
  A-->>W: 302 /api/v1/auth/callback?code&state
  W->>B: GET /api/v1/auth/callback
  B->>A: token_endpoint (code + code_verifier, 클라이언트 인증 D-C02)
  B->>B: ID Token 검증, 토큰 서버 저장, 세션 ID 재발급
  B-->>W: 302 /me + Set-Cookie(새 세션)
  W->>B: GET /api/v1/session → csrfToken
  W->>B: POST /api/v1/auth/logout (X-CSRF-Token)
  B->>A: Refresh Token revoke (RFC 7009)
  B-->>W: 200 {redirectTo: end_session_endpoint?client_id&post_logout_redirect_uri} + 쿠키 만료
```

- `returnTo`: 같은 출처 상대 경로만(`/`로 시작, `//`·`/\` 금지) — D-C31.
- 재동의 화면과 제출은 auth-service가 맡는다. BFF는 재동의 API를 두지 않고 동의 상태를 저장하거나 판단하지 않는다. 401을 받은 화면은 일반 로그인으로 보내면 된다.
- 로그아웃 URL에 **`id_token_hint`를 넣지 않는다**(토큰을 브라우저에 노출하지 않기 위해). 그 결과 OP가 로그아웃 확인 화면을 보일 수 있다 — D-C32.
- 다른 기기 세션 종료 전파: OIDC Back-Channel Logout(`POST /api/v1/auth/backchannel-logout`, 내부망 전용) — D-C19.

## 4. CSRF

- 동기화 토큰 패턴(제안 D-C27): 세션에 묶인 난수 토큰을 `GET /api/v1/session` 응답 본문으로 받고, 상태 변경 요청 헤더 `X-CSRF-Token`으로 보낸다.
- 추가로 `Origin`(없으면 `Sec-Fetch-Site`)이 허용 출처인지 확인한다. 실패: 403 `BFF_CSRF_INVALID` / `BFF_ORIGIN_NOT_ALLOWED`.
- 로그인 시 세션이 재발급되므로 CSRF 토큰도 새로 받아야 한다(platform-web은 로그인 후 `/session` 재조회).
- 모든 응답 `Cache-Control: no-store`(인증 관련), CORS는 허용하지 않는다(같은 출처 전제 — D-C33).

## 5. API 구성

| 분류 | 경로 | 하위 호출 |
|---|---|---|
| 세션 | `GET /session`, `GET /auth/login`, `GET /auth/callback`, `POST /auth/logout`, `POST /auth/backchannel-logout` | auth(OIDC 표준, revoke) |
| 가입 | `GET /registration-requirements`, `POST /registrations`, `POST /email-verifications` | auth — BFF 자기 서비스 토큰(`auth.account:register`) |
| 내 정보 | `GET /me`(조합), `GET·PATCH /me/profile`, `GET·DELETE /me/sessions`, `DELETE /me/sessions/{id}` | auth, user, reward, notification |
| 내 활동 | `GET /me/rewards/experience-ledger-entries`, `…/point-ledger-entries`, `GET /me/participations`, `POST /me/participations/{id}/completions`, `POST /challenges/{id}/participations`, `GET /me/badge-awards` | reward, challenge, badge |
| 알림 | `GET /me/notifications`, `PATCH /me/notifications/{id}`, `GET /me/notification-stream`(SSE 중계) | notification |
| 공개 | `GET /challenges`, `/challenges/{id}`, `/badges`, `/badges/{id}`, `/profiles/{userId}`(D-B12), `/level-policy`(D-B05) | challenge, badge, user, reward |

모든 경로 접두어 `/api/v1/`(위 표에서는 생략). 관리자 API·소셜 연동·비밀번호 재설정·MFA 등록은 이번 초안에 없음.

## 6. 조합·오류·재시도

- `GET /me`: 계정 조회 실패는 503. 나머지 하위 실패·지연은 해당 필드 null + `degraded[]`(D-C28). 하위 Timeout 수치는 기술 검증 항목.
- 하위 서비스의 Problem Details는 **`code`를 바꾸지 않고** 전달(상태 코드 동일, `instance`는 BFF 경로로 교체, `traceId` 유지). 하위 401은 BFF가 토큰 갱신 1회 후 재시도, 실패 시 401 `BFF_SESSION_REQUIRED`.
- 자체 500은 `INTERNAL_ERROR`, 하위 500은 검증한 `code`·`type`·`traceId`를 유지한다. 모두 `title`은 `Internal Server Error`로 고정하고 `status`와 BFF 경로 `instance`를 포함한 Problem 필수 6개 필드만 반환한다.
- `Idempotency-Key`: 브라우저가 UUID v7을 만들어 보내고 BFF는 그대로 하위로 전달(D-C34). BFF는 키 없는 비멱등 요청을 재시도하지 않는다.
- 가입 동의(`consents`)는 BFF가 기본값을 채우거나 버전을 고치지 않고 그대로 전달하며, `Idempotency-Key` 재사용 비교에도 포함한다. 필수 동의 2건과 버전·기록 규칙은 [AUTH_INTERFACE §11](../auth-service/AUTH_INTERFACE.md#11-가입-필수-동의)을 따른다.
- 가입 요건 조회(`GET /registration-requirements`)의 요청·동시 처리 한도, 시간 제한, 429·503과 재시도는 [AUTH_INTERFACE §11.2](../auth-service/AUTH_INTERFACE.md#112-가입-요건-조회의-한도와-재시도)를 따른다. BFF는 이 조회를 자동으로 재시도하지 않고 익명 세션도 만들지 않는다.
- 가입 409는 `AUTH_REGISTRATION_CONSENT_OUTDATED`와 `IDEMPOTENCY_REQUEST_IN_PROGRESS`를 구분해 전달한다. 503은 저장되지 않았거나 결과를 확인하지 못한 상태이므로 새 키로 바꾸지 않고 같은 키와 본문으로 다시 보낸다.
- 탈퇴가 확정된 계정은 모든 기기의 BFF 세션을 폐기하고 401 `BFF_SESSION_REQUIRED`로 응답한다. 재동의 전환의 15분 허용을 적용하지 않는다([AUTH_INTERFACE §13](../auth-service/AUTH_INTERFACE.md#13-탈퇴-직후-차단-r-17-설계-요구)).
- 사용자 ID는 항상 세션에서 얻는다. 브라우저가 보낸 userId로 "내" 리소스를 조회하지 않는다(`/me/badge-awards`는 BFF가 userId를 채움).

## 7. 계약 테스트 (구현 시)

- 브라우저 쪽: Playwright로 쿠키 속성(`HttpOnly`, `Secure`, `SameSite`, `__Host-`), 응답 본문·헤더·`document.cookie`·저장소에 토큰 문자열이 없는지, CSRF 누락 시 403을 확인.
- BFF 쪽: 하위 서비스를 OpenAPI 예시 기반 스텁으로 두고 `x-downstream` 호출·scope·`aud`를 확인. OP는 테스트 Discovery/JWKS 스텁.
- 재동의: 갱신이 `invalid_grant`면 BFF 세션과 저장된 토큰이 지워지고 하위 호출 없이 401 `BFF_SESSION_REQUIRED`인지, 코드 교환이 `invalid_grant`면 로그인 세션이 생기지 않는지, `registration-requirements`를 매번 새로 조회하고 `no-store`로 응답하는지.
- 세션 고정: 로그인 전후 세션 ID가 달라지는지.
