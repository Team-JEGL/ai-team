# 인증 인터페이스 계약 (초안 v0.1.0-draft)

상태: **초안 — 리뷰 전**. 소유: auth-service. 소비: 모든 Resource Server(user/challenge/reward/badge/notification/auth 자신), web-bff.
근거: SECURITY, ADR 009·010·011, DEVELOPMENT_STANDARDS("OAuth/OIDC 표준은 예외로 우선").

이 문서는 **표준(OAuth 2.0 / OIDC / JWT)만으로 기술**한다. 발급자 구현(현재 결정: Spring Security Authorization Server, ADR 009)의
엔드포인트 경로·설정 이름·기본 동작에 의존하지 않는다. Resource Server와 클라이언트는 아래 표준 메커니즘만 사용해야 하며,
그러면 발급자 구현이 바뀌어도 계약은 유지된다. (발급자 교체 자체는 승인 대상이며 이 문서는 어떤 대체 제품도 전제하지 않는다.)

기계 판독 원본: [`scopes.yaml`](scopes.yaml) (scope·audience·client 카탈로그), [`openapi/auth-service.openapi.yaml`](openapi/auth-service.openapi.yaml) (계정 REST API).

---

## 1. 참여자

| 역할 | 주체 | 흐름 |
|---|---|---|
| Authorization Server / OpenID Provider | auth-service | 토큰 발급, JWKS 공개, 세션·로그아웃 |
| 기밀 클라이언트 (사용자 위임) | web-bff | Authorization Code + PKCE(S256), Refresh Token Rotation. 토큰은 BFF 서버 측에만 보관 |
| 기밀 클라이언트 (서비스 자체) | web-bff, `svc-<service>` (`svc-auth-service`, `svc-notification-service`, `svc-ai-agent`, `svc-ai-gateway`) | Client Credentials |
| Resource Server | 각 서비스 `/api/v1/**` | Bearer JWT 검증 |
| 브라우저 | platform-web | **토큰을 받지 않는다.** BFF 세션 쿠키만 보유 |

## 2. Issuer와 Discovery

- `issuer`: 환경별 HTTPS 절대 URL 1개 (예: `https://auth.<platform-domain>` — 도메인 미확정, DECISIONS). 경로 포함 가능. 끝 `/` 없음.
- 모든 엔드포인트는 **Discovery로 획득**한다. 경로를 하드코딩하지 않는다.
  - OIDC: `{issuer}/.well-known/openid-configuration` (OpenID Connect Discovery 1.0)
  - OAuth: `{issuer}/.well-known/oauth-authorization-server` (RFC 8414) — 동일 내용 MAY
- Discovery 문서가 MUST 포함해야 하는 항목(계약 검증 대상):
  `issuer`, `authorization_endpoint`, `token_endpoint`, `jwks_uri`, `userinfo_endpoint`, `revocation_endpoint`(RFC 7009),
  `end_session_endpoint`(OIDC RP-Initiated Logout), `response_types_supported` ⊇ `["code"]`,
  `grant_types_supported` ⊇ `["authorization_code","refresh_token","client_credentials"]`,
  `code_challenge_methods_supported` ⊇ `["S256"]`, `id_token_signing_alg_values_supported` ⊇ `["RS256"]`,
  `token_endpoint_auth_methods_supported`(D-C02), `scopes_supported`, `backchannel_logout_supported`(D-C19).
- 내부망에서 issuer와 다른 호스트로 JWKS를 가져오더라도 **토큰의 `iss` 비교 값은 항상 공개 issuer 문자열**이다(D-C20).

## 3. 서명 키와 JWKS

| 항목 | 계약 |
|---|---|
| 알고리즘 | `RS256`만 허용(SECURITY). Resource Server는 `alg` 허용 목록으로 검증하며 `none`·`HS*`는 거부 |
| `kid` | 모든 JWT 헤더 MUST. JWKS의 키와 1:1 |
| JWKS | `jwks_uri`에서 `{"keys":[…]}` 공개(RFC 7517). 각 키 `kty=RSA`, `use=sig`, `alg=RS256`, `kid`. 키 길이 ≥ 2048 |
| 캐시 | Resource Server는 JWKS를 캐시하고 **모르는 `kid` 수신 시 1회 재조회**(재조회 빈도 제한). 캐시 TTL은 D-C21 |
| 회전 | 새 키를 서명 사용 **전에** JWKS에 게시하고, 이전 키는 그 키로 서명한 마지막 토큰 만료(Access 15분) + 캐시 TTL 이후에 제거 |
| 실패 | JWKS를 가져올 수 없으면 검증 실패로 처리(401). 캐시된 유효 키가 있으면 사용 |

## 4. Access Token (JWT)

형식은 RFC 9068(JWT Profile for OAuth 2.0 Access Tokens)을 따른다. 헤더 `typ`는 `at+jwt` 권장(SHOULD) — 강제 여부 D-C06.
유효기간 15분(SECURITY). 불투명 토큰·introspection은 이번 계약에서 사용하지 않는다(즉시 폐기 검증 결과에 따라 재검토).

### 4.1 Claim

| claim | 사용자 토큰 | 서비스 토큰 | 규칙 |
|---|---|---|---|
| `iss` | MUST | MUST | issuer와 **정확히 일치** |
| `sub` | MUST | MUST | 사용자: 플랫폼 사용자 UUID v7(불변, 이메일·닉네임 아님). 서비스: `client_id`와 동일(RFC 9068 §2.2) |
| `aud` | MUST | MUST | 문자열 또는 배열. 값은 [`scopes.yaml`](scopes.yaml)의 audience 식별자(`user-service` 등). 다중 audience 전략 D-C01 |
| `exp`, `iat` | MUST | MUST | NumericDate. 허용 시계 오차 ≤ 60초(제안) |
| `nbf` | MAY | MAY | 있으면 검증 |
| `jti` | MUST | MUST | 토큰 고유 ID. 향후 폐기 목록·재사용 탐지 대비 |
| `client_id` | MUST | MUST | 토큰을 받은 클라이언트 |
| `scope` | MUST | MUST | 공백 구분 문자열(RFC 9068/8693). §5 카탈로그 값만 |
| `roles` | MUST | 금지 | 배열. `USER`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`(SECURITY 초기 역할). 세부 권한은 §6 |
| `auth_time` | MUST | 금지 | 사용자 인증 시각 |
| `amr` | MUST | 금지 | RFC 8176 값. MFA 완료 시 `mfa` 포함(TOTP는 `otp`도 포함). 관리자 작업 MFA 판정 근거 |
| `acr` | MAY | 금지 | 사용 시 값 목록 D-C22 |
| `sid` | MUST | 금지 | 로그인 세션 ID. 세션별 로그아웃·Back-Channel Logout 연계 |
| 그 외 | — | — | 이메일·닉네임·전화번호 등 개인정보 claim **금지**(Access Token). 필요 시 ID Token/UserInfo |

**사용자 토큰과 서비스 토큰 구분**: `sub == client_id` 이고 `roles`·`sid`가 없으면 서비스 토큰. Resource Server는 엔드포인트가 요구하는
scope의 `kind`(scopes.yaml)로 허용 토큰 종류를 고정한다 — 사용자 scope 엔드포인트에 서비스 토큰, 서비스 scope 엔드포인트에 사용자 토큰을 쓰면 403.

### 4.2 Resource Server 검증 순서 (MUST, 순서 고정)

1. `Authorization: Bearer` 형식 확인 → 없으면 401 (오류 파라미터 없이 `WWW-Authenticate: Bearer`)
2. JWS 파싱, `alg == RS256`, `kid`로 JWKS 키 선택, 서명 검증
3. `iss` 일치, `exp`/`nbf`/`iat`(시계 오차 포함)
4. `aud`에 **자기 audience 식별자** 포함
5. 엔드포인트 요구 scope ⊆ `scope` → 아니면 403 `insufficient_scope`
6. 토큰 종류(사용자/서비스) 확인
7. 역할·리소스 권한(소유자 일치 등), 관리자 작업은 `amr`에 `mfa` → 아니면 403 `AUTH_FORBIDDEN`/`AUTH_MFA_REQUIRED`
8. 계정 상태: 탈퇴·비활성 계정의 잔여 토큰 차단 방식은 즉시 폐기 기술 검증 결과에 따름(DECISIONS 기술 검증). 그 전까지는 15분 만료에 의존하며 이 위험을 문서화한다

UI 숨김으로 권한을 대신하지 않는다(SECURITY). 2~7 중 하나라도 실패하면 요청 본문을 처리하지 않는다.

### 4.3 ID Token / Refresh Token

- ID Token은 web-bff만 소비(OIDC Core 검증: `iss`, `aud == web-bff`, `nonce`, `exp`). 다른 서비스에 전달 금지.
- Refresh Token: 30일, 회전(사용 시 새 토큰 발급·이전 무효), **재사용 감지 시 해당 세션(`sid`) 계열 전체 폐기**(SECURITY). 형식은 불투명(구현 자유) — 클라이언트는 내용을 해석하지 않는다.

## 5. Scope

- 명명: OIDC 표준(`openid`, `profile`, `email`, `offline_access`) + `<domain>[.<resource>]:<action>`.
- 전체 목록·audience·허용 클라이언트: [`scopes.yaml`](scopes.yaml). OpenAPI 각 operation의 `security`에 필요한 scope가 명시되며, 검증 스크립트가 미등록 scope를 실패로 처리한다.
- web-bff 사용자 토큰은 `kind: user` scope 묶음을, 각 서비스는 자기 `kind: service` scope만 받는다(최소 권한). 서비스별 Client ID·자격 증명 분리(SECURITY).
- `auth.ai-account:provision`(`kind: service`, `aud: auth-service`, `svc-ai-agent` 전용)은 내부 AI 계정 프로비저닝·조회 API에 사용한다(D-V41-42).
- `user.ai-profile:write`(`kind: service`, `aud: user-service`, `svc-ai-agent` 전용)은 내부 AI 프로필 API(`PUT`·`GET /api/v1/internal/ai-profiles/{userId}`)에 단일 scope로 사용한다. 별도의 read scope는 만들지 않는다(D-V41-43).
- `social.relationship.internal:read`(`kind: service`, `aud: social-service`, 허용 클라이언트 `svc-content`·`svc-activity`·`svc-user`)은 `client_credentials`로 발급하며 social 내부 관계 일괄 조회 API(`POST /api/v1/internal/relationships/lookup`)에만 쓴다. `svc-user`는 user-service의 FOLLOWERS 공개 범위 판정과 프로필 조회·검색의 차단 확인(D-V41-104)에만 쓴다. 조회에 실패하면 FOLLOWERS 항목은 공개하지 않고(fail-closed), PUBLIC 항목은 유지한다(D-V41-104의 알려진 한계). 사용자 scope `social.relationship:read`(내 관계 조회)와 다른 scope이며, 사용자 토큰으로는 호출할 수 없다. scope 등록은 `e1-v0.1.0`·`community-v0.1.0`의 `scopes.yaml`에 있다(draft에는 `social-service` audience가 없어 클라이언트 `svc-content`·`svc-activity`·`svc-user`만 등록한다)(D-V41-46~48·50·91·104).
- `reward.badge:verify`(`kind: service`, `aud: reward-service`, 허용 클라이언트 `svc-challenge` 하나)는 `client_credentials`로 발급하며 배지 공개 보상 확인 API(`GET /api/v1/internal/badge-reward-eligibility/{badgeId}`)에만 쓴다. challenge-service가 공개 챌린지를 생성·게시할 때 배지 보상이 공개 보상으로 쓸 수 있는지 확인하는 용도다. 확인에 실패하면 생성·게시를 거부한다(fail-closed). 사용자 토큰으로는 호출할 수 없고, `reward.point:debit`과 허용 클라이언트를 분리한다. 등록은 `v0.1.0-draft`·`e1-v0.1.0`·`community-v0.2.0`의 `scopes.yaml`에 있다(D-V41-105~107, [reward 문서](../reward-service/BADGE_DEFINITION_EXPOSURE.md)).
- `badge:manage`(D-V41-42)와 `badge.award:read`(D-V41-44)의 `audience`는 `reward-service`다(배지 소유: reward-service, #8). `scopes.yaml`의 `audiences`에서 더 이상 참조되지 않는 `badge-service` 항목을 제거했다.
- E2-01 감상 기록 API는 `aud`에 `activity-service`가 포함된 사용자 Access Token을 요구한다(D-V41-49). 조회(GET)에는 `activity.record:read`, 생성·정정(POST)에는 `activity.record:write`가 필요하다. 두 scope는 Authorization Code + PKCE 사용자 위임으로 `web-bff`에만 부여한다. Project-B 데스크톱 클라이언트에 부여하려면 등록 시 별도 승인을 받아야 한다.
- DL-AI01 AI 안내소 교대·인수인계 동의 API는 `aud`에 `ai-agent-service`가 포함된 사용자 Access Token을 요구한다(Duet-D75, D-V41-115, DL-A01). 조회(GET)에는 `ai.info-desk:read`, 동의 변경·철회 및 메모 삭제(PUT·DELETE)에는 `ai.info-desk.handoff:write`가 필요하다. 두 scope는 Authorization Code + PKCE 사용자 위임으로 `web-bff`에만 부여하며 서비스 토큰(`client_credentials`)으로는 발급하지 않는다. 등록은 `v0.1.0-draft`·`e1-v0.1.0`·`community-v0.2.0`의 `scopes.yaml`에 있다([ai-agent 안내소 계약](../ai-agent/README.md)).
- `kind: admin` scope 중 콘텐츠(`content.review:manage`, `content.category:manage`), 챌린지·배지(`challenge:manage`, `badge:manage`), AI 관리·Kill Switch(`ai.agent:admin`, `ai.kill-switch:approve`, `ai.kill-switch:release`)의 발급 조건은 §6을 따른다(D-B16, D-V41-42). 나머지 관리자 scope 역할 매핑은 §6과 함께 결정한다.

## 6. 권한 매트릭스 (D-B16)

SECURITY: "초기 역할 USER, MODERATOR, ADMIN, SUPER_ADMIN; 세부 권한 매트릭스 미확정". 콘텐츠 관리자 scope 2종은 2026-12-11 사용자 결정(D-B16)으로, 챌린지·배지 및 AI 관리·Kill Switch scope 5종(`challenge:manage`, `badge:manage`, `ai.agent:admin`, `ai.kill-switch:approve`, `ai.kill-switch:release`)은 2026-12-14 사용자 결정(D-V41-42)으로 동일한 발급 조건을 확정했다. 세부 역할 분리(`MODERATOR`·`SUPER_ADMIN`, Kill Switch 승인자/해제자 분리 등)와 나머지 권한 매핑은 필요할 때 별도로 결정한다.

| 권한(작업) | USER | MODERATOR | ADMIN | SUPER_ADMIN |
|---|---|---|---|---|
| 챌린지 생성·수정·게시 (`challenge:manage`) | — | — | 조건부 발급(아래 참조) | — |
| 배지 정의 생성·수정·수동 지급·회수 (`badge:manage`, `aud: reward-service`) | — | — | 조건부 발급(아래 참조) | — |
| XP 지급·정정 | | | | |
| 재화 조정 | | | | |
| 레벨 정책(표) 변경 | | | | |
| 계정 상태 변경(비활성화 등) | | | | |
| 역할 부여·회수 | | | | |
| 감사 기록 조회 | | | | |
| 콘텐츠 검수 결정 (`content.review:manage`) | — | — | 조건부 발급(아래 참조) | — |
| 카테고리 추가·수정 (`content.category:manage`) | — | — | 조건부 발급(아래 참조) | — |
| AI 에이전트 관리 (`ai.agent:admin`) | — | — | 조건부 발급(아래 참조) | — |
| AI Kill Switch 승인 (`ai.kill-switch:approve`) | — | — | 조건부 발급(아래 참조) | — |
| AI Kill Switch 해제 (`ai.kill-switch:release`) | — | — | 조건부 발급(아래 참조) | — |
| 확정 관리자 scope 발급 제한(D-B16, D-V41-42) | — | — | 위 발급 조건 적용 | `ADMIN` 역할 없이 `SUPER_ADMIN`만 있으면 위 확정 scope 모두 미발급 |

확정된 관리자 scope 7종(`content.review:manage`, `content.category:manage`, `challenge:manage`, `badge:manage`, `ai.agent:admin`, `ai.kill-switch:approve`, `ai.kill-switch:release`)은 **`HUMAN` 계정(`account_type = 'HUMAN'`)** 이 `ADMIN` 역할을 보유하고 이번 인증에서 MFA를 완료했으며 DB의 `administrator` 값을 재조회한 결과가 `true`일 때만 발급한다. 하나라도 충족하지 않으면 해당 scope를 빼고 토큰을 발급한다. `AI_AGENT` 계정은 일반 로그인·OAuth 인가·관리자 MFA 대상이 아니므로 어떤 관리자 scope도 발급받지 못한다. 역할 분리는 나중에 필요할 때 결정한다.

나머지 권한 매핑 확정 시: (a) 표 채움 → (b) `scopes.yaml`의 admin scope와 역할 매핑 → (c) 각 OpenAPI의 `x-pending-decision: [D-B16]` 제거.
관리자 MFA 필수(SECURITY)는 권한 매트릭스와 무관하게 이미 확정된 규칙이므로 §4.2-7에 반영했다.

## 7. 서비스 간 인증

| 경우 | 방식 |
|---|---|
| 서비스 자체 권한으로 호출 (예: auth→notification 이메일 발송, notification→auth 연락처 조회, `svc-ai-agent`→auth AI 계정 프로비저닝, `svc-ai-agent`→user AI 프로필 등록·조회, `svc-challenge`→reward 배지 공개 보상 확인) | 호출자가 Client Credentials로 자기 토큰 획득(`aud`=대상 서비스, 자기 service scope). 만료 60초 전 갱신, 프로세스 내 캐시 |
| 사용자 대리 호출 (web-bff → 내부 서비스) | BFF가 보유한 사용자 Access Token을 그대로 `Authorization`에 전달. `aud`에 대상 서비스 포함 필요(D-C01) |
| 내부 서비스 → 다른 내부 서비스로 **사용자 토큰 재전달** | 금지(제안). 필요해지면 Token Exchange(RFC 8693) 도입을 별도 승인 |
| 비동기(Kafka) | 토큰을 이벤트에 넣지 않는다. 생산자 인증은 Kafka SASL/ACL(운영, DEVELOPMENT_STANDARDS) |

클라이언트 인증 방식(토큰 엔드포인트): `private_key_jwt`(RFC 7523) 권장 vs `client_secret_basic` — **D-C02**. 어떤 방식이든 비밀은 Secret 저장소로만 주입하고 로그 금지.
Timeout·Retry·Circuit Breaker 수치는 기술 검증 항목(DECISIONS). 토큰 엔드포인트 호출은 멱등이 아니므로 자동 재시도는 네트워크 연결 실패에 한해 1회(제안).
AI 계정 프로비저닝(`POST /api/v1/internal/ai-accounts`)은 `svc-ai-agent` 전용 동기 흐름으로 처리하며 `auth.account.activated.v1` 이벤트를 발행하지 않는다(`AI_PROVISIONED` 이벤트 확장 없음, D-V41-42).

## 8. 브라우저·BFF 세션 (요약, 상세는 web-bff 계약)

- BFF 세션 쿠키: `__Host-` 접두어, `HttpOnly`, `Secure`, `Path=/`, `SameSite=Lax`(제안, D-C23). 로그인 성공 시 세션 ID 재발급(세션 고정 방어). 상태 변경 요청 CSRF 토큰.
- 로그아웃: 세션별 → BFF 세션 삭제 + 해당 Refresh Token revoke(RFC 7009) + OIDC RP-Initiated Logout. 전체 → auth-service `DELETE /api/v1/sessions`.
- auth-service에서 세션이 폐기되면 BFF에 알리는 방식: OIDC Back-Channel Logout(`sid`) 권장 — D-C19.

## 9. 오류

| 위치 | 형식 | 예 |
|---|---|---|
| 토큰·인가·폐기 엔드포인트 | RFC 6749 §5.2 / §4.1.2.1 JSON·리다이렉트 오류 (`error`, `error_description`) — **Problem Details 아님** | `invalid_request`, `invalid_client`(401), `invalid_grant`, `unauthorized_client`, `unsupported_grant_type`, `invalid_scope`, `access_denied` |
| Resource Server 401 | `WWW-Authenticate: Bearer error="invalid_token"` (RFC 6750) + Problem `AUTH_UNAUTHENTICATED` | 서명·만료·issuer·audience 실패 |
| Resource Server 403 scope | `WWW-Authenticate: Bearer error="insufficient_scope", scope="<필요 scope>"` + Problem `AUTH_INSUFFICIENT_SCOPE` | |
| Resource Server 403 권한 | Problem `AUTH_FORBIDDEN` / `AUTH_MFA_REQUIRED` / `AUTH_ACCOUNT_INACTIVE` | |
| 계정 REST API | Problem Details (CONVENTIONS §1) | `AUTH_VERIFICATION_TOKEN_INVALID`, `AUTH_ACCOUNT_NOT_FOUND` |

`error_description`·`detail`에 검증 실패의 구체 원인(어느 claim이 틀렸는지)을 노출하지 않는다. 원인은 서버 로그(민감정보 제외)에만 남긴다.

## 10. 계약 테스트 (구현 시 필수)

- 발급자: Discovery 필수 항목, JWKS 형식, 발급 토큰의 claim 표(§4.1)를 **JSON Schema로 검증하는 테스트**(구현 독립).
- Resource Server(platform-common `common-security` 후보): 테스트용 RSA 키와 로컬 JWKS 스텁으로 §4.2 각 단계의 실패 케이스(잘못된 alg/kid/iss/aud/exp/scope/토큰 종류/MFA)를 표 기반 테스트. 실제 auth-service 없이 실행 가능.
- 통합(Phase 13): 실제 auth-service 발급 토큰으로 각 서비스 호출.

## 11. 가입 필수 동의

가입(`registerAccount`)에는 **성인 확인**(`consents.adultConfirmation`)과 **이용약관 동의**(`consents.termsOfService`)가 각각 필요하다. 이메일 가입에만 적용하며 AI 계정 프로비저닝은 대상이 아니다.

- **수집하지 않는 것**: 생년월일, 나이, 본인확인 정보. 계약에 없는 속성은 400으로 거절한다. 성인 확인은 본인의 진술이며 나이를 검증한 결과가 아니다.
- **화면**: 확인란 두 개를 따로, 선택되지 않은 상태로 보여 준다. "모두 동의" 하나로 대신하지 않는다. 개인정보 처리방침은 링크로 안내하며 동의 항목으로 받지 않는다.
- **거절**: 항목·버전 누락은 400 `VALIDATION_FAILED`(`errors[].code`는 `REQUIRED`), `accepted: false`는 같은 오류의 `UNSUPPORTED_VALUE`다. pointer는 `/consents/termsOfService/accepted`처럼 해당 위치를 가리킨다. 현재 버전이 아니면 409 `AUTH_REGISTRATION_CONSENT_OUTDATED`다. 어느 경우든 이메일을 조회하기 전에 거절해 계정 존재 여부가 드러나지 않게 한다.
- **기록**: auth-service가 신규 계정과 같은 트랜잭션에서 항목별로 계정 ID, 항목 종류, 버전, 동의 시각을 남긴다. 시각은 auth-service 서버의 UTC 시각이며 클라이언트가 보낸 시각은 받지 않는다. 기록에 실패하면 계정도 만들지 않는다.
- **중복 요청**: 같은 `Idempotency-Key`와 같은 본문의 재전송은 그 사이 문구 버전이 바뀌었더라도 최초 202를 재현하고 기록을 추가하지 않는다. 동의 내용도 본문 비교에 포함한다. 이미 가입된 이메일이면 같은 202를 반환하되(D-C12) 기존 계정에 동의 기록을 추가하거나 고치지 않는다.
- **버전**: 현재 문구와 버전은 `getRegistrationRequirements`가 알려 준다. 항목마다 버전이 따로 있다. 이미 발급한 버전의 문구와 약관 전문은 고치지 않고, 바꿀 때 새 버전을 발급한다. 과거 버전의 문구는 기록과 대조할 수 있게 보존한다.
- **임시 문구**: 정식 문구가 정해지기 전에는 `tmp-`로 시작하는 버전을 쓴다. 정식 문구로 바꿀 때는 새 버전만 등록하며 API 구조는 바뀌지 않는다. 임시 버전으로 받은 동의는 기록에 그대로 남고 정식 버전의 동의로 바꿔 적지 않는다.
- **노출 금지**: 동의 기록은 이벤트(`auth.account.registered.v1` 등)·토큰·로그에 싣지 않는다.

정하지 않은 것: 성인의 기준 나이와 정식 문구(D-B17), 이 계약 이전에 만든 계정과 임시 버전 동의자의 재동의(D-B17), 동의 기록의 보관 기간(D-B13).

**전환 순서**: 필수 필드가 늘어나는 비호환 변경이다. auth-service가 `consents`를 검증·기록하도록 먼저 바꾸고 web-bff와 platform-web을 이어서 바꾼다. 그 사이 가입은 400으로 막힌다. 순서를 뒤집으면 auth-service가 모르는 필드를 무시해 동의 기록 없이 계정이 생길 수 있다.
