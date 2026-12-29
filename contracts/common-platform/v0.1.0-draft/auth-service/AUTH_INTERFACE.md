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
8. 계정 상태
   - 탈퇴: 탈퇴가 확정된 뒤에는 남은 Access Token도 **즉시 거절**한다(401 `AUTH_UNAUTHENTICATED`). 15분 만료에 의존하지 않는다(§13). 확인 방식은 R-17에서 정하며, 정하고 검증하기 전에는 탈퇴 기능을 열지 않는다
   - 재동의 필요: 남은 Access Token을 만료까지 최대 15분 허용한다(§12.3)
   - 비활성: 차단 방식은 즉시 폐기 기술 검증 결과에 따름(DECISIONS 기술 검증). 그 전까지는 15분 만료에 의존하며 이 위험을 문서화한다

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
- 가입 동의(§11): 누락·거절·이전 버전이 이메일 조회 전에 거절되는지, 두 기록과 계정이 함께 저장되거나 함께 취소되는지, 기존 이메일(인증 전 포함)로 익명 가입을 요청해도 기존 계정의 동의 기록이 그대로인지.
- 재동의(§12): [`consent-gate-cases.yaml`](consent-gate-cases.yaml)의 모든 조합. 추가로 CSRF 누락, 화면을 연 뒤 버전 변경, 한 항목만 선택, 기록 중 실패, 동시 제출, `prompt=none`, 다른 계정 ID를 넣은 제출, 코드 발급과 교환 사이의 강제 시작.
- 동의 저장(§11.1): 버전 전환과 가입·재동의 제출을 동시에 실행해 전환 뒤 확정된 이전 버전 기록이 0건인지, 같은 제출을 동시에 보내도 기록이 항목별 1건인지, 저장 중 장애에서 계정·기록·멱등 결과가 모두 남지 않는지.
- 가입 요건 조회(§11.2): 요청 한도 초과 429, 동시 처리 초과와 시간 초과 503, 두 응답의 `Retry-After`, web-bff가 자동 재시도하지 않는지.
- 탈퇴(§13): 탈퇴 확정 직후 다섯 대상이 모두 거절되는지. 재동의 강제가 켜졌을 때와 꺼졌을 때, 계정 상태 조회 장애일 때를 함께 시험한다.
- 통합(Phase 13): 실제 auth-service 발급 토큰으로 각 서비스 호출.

## 11. 가입 필수 동의

가입(`registerAccount`)에는 **만 19세 이상 확인**(`consents.adultConfirmation`)과 **이용약관 동의**(`consents.termsOfService`)가 각각 필요하다. AI 계정 프로비저닝은 대상이 아니다.

- **성인 기준**: 만 나이로 19세 이상이다(D-B17, 사용자 결정 2026-12-29). 화면 문구에 이 기준을 그대로 적는다.

- **수집하지 않는 것**: 생년월일, 나이, 본인확인 정보. 계약에 없는 속성은 400으로 거절한다. 성인 확인은 본인의 진술이며 나이를 검증한 결과가 아니다.
- **화면**: 확인란 두 개를 따로, 선택되지 않은 상태로 보여 준다. "모두 동의" 하나로 대신하지 않는다. 개인정보 처리방침은 링크로 안내하며 동의 항목으로 받지 않는다.
- **거절**: 항목·버전 누락은 400 `VALIDATION_FAILED`(`errors[].code`는 `REQUIRED`), `accepted: false`는 같은 오류의 `UNSUPPORTED_VALUE`다. pointer는 `/consents/termsOfService/accepted`처럼 해당 위치를 가리킨다. 현재 버전이 아니면 409 `AUTH_REGISTRATION_CONSENT_OUTDATED`다. 어느 경우든 이메일을 조회하기 전에 거절해 계정 존재 여부가 드러나지 않게 한다.
- **소셜 가입(향후)**: 소셜 계정으로 처음 가입할 때도 계정을 만들기 전에 같은 두 동의를 같은 버전·기록 규칙으로 받는다. 제공자가 준 나이·생년월일이나 제공자 쪽 약관 동의로 대신하지 않으며 나이·생년월일 정보는 요청하지 않는다. 소셜 가입 API는 이 계약의 범위가 아니다.
- **기록**: auth-service가 신규 계정과 같은 트랜잭션에서 항목별로 계정 ID, 항목 종류, 버전, 동의 시각을 남긴다. 시각은 auth-service 서버의 UTC 시각이며 클라이언트가 보낸 시각은 받지 않는다. 기록에 실패하면 계정도 만들지 않는다.
- **중복 요청**: 같은 `Idempotency-Key`와 같은 본문의 재전송은 그 사이 문구 버전이 바뀌었더라도 최초 202를 재현하고 기록을 추가하지 않는다. 동의 내용도 본문 비교에 포함한다. 이미 가입된 이메일이면 같은 202를 반환하되(D-C12) 기존 계정에 동의 기록을 추가하거나 고치지 않는다. 이메일 인증 전인 계정도 같다. 익명 가입 요청은 계정 주인이 보냈다는 증거가 없으므로 재동의로 인정하지 않으며, 기존 계정의 동의는 §12에서만 받는다.
- **버전**: 현재 문구와 버전은 `getRegistrationRequirements`가 알려 준다. 응답은 `no-store`이며 web-bff와 화면은 캐시하지 않는다. 조회에 실패하면 이전 값이나 내장 문구로 대신하지 않고 가입 화면을 막는다. 제출 때는 캐시가 아닌 원본의 현재 버전과 비교한다. 항목마다 버전이 따로 있다. 이미 발급한 버전의 문구와 약관 전문은 고치지 않고, 바꿀 때 새 버전을 발급한다. 과거 버전의 문구는 기록과 대조할 수 있게 보존한다.
- **임시 문구**: 정식 문구가 정해지기 전에는 `tmp-`로 시작하는 버전을 쓴다. 정식 문구로 바꿀 때는 새 버전만 등록하며 API 구조는 바뀌지 않는다. 임시 버전으로 받은 동의는 기록에 그대로 남고 정식 버전의 동의로 바꿔 적지 않는다.
- **노출 금지**: 동의 기록은 이벤트(`auth.account.registered.v1` 등)·토큰·로그에 싣지 않는다.

### 11.1 버전 전환과 동의 저장

가입과 재동의(§12)에 같이 적용한다. 기준은 **DB 커밋 순서**다.

- **현재 버전 묶음**: 두 항목의 현재 버전과 재동의 강제 여부를 한 행에 둔다. 버전 전환과 강제 변경은 이 행을 배타적으로 잠그고 한 트랜잭션에서 바꾼다. 조회는 한 번에 읽은 묶음을 반환하며 항목별로 다른 시점의 값을 섞지 않는다.
- **제출**: 저장 트랜잭션에서 이 행을 공유 잠금으로 읽고, 제출한 두 버전과 비교하고, 기록을 추가하고, 커밋할 때까지 잠금을 유지한다. 잠금 밖에서 읽은 값이나 캐시로 비교하지 않는다. 그래서 전환이 먼저 커밋되면 이전 버전 제출은 거절되고, 제출이 먼저 커밋되면 그 버전의 유효한 기록으로 남는다. 전환이 커밋된 뒤에 이전 버전 기록이 새로 생기는 일은 없다.
- **저장 단위**: 가입은 계정, 동의 기록 2건, 이벤트 발행 대기 기록, 멱등 결과를 한 트랜잭션에 저장한다. 재동의는 기록 2건을 한 트랜잭션에 저장한다. 하나라도 실패하면 모두 취소한다.
- **중복 방지**: 계정·항목·버전 조합은 DB에서 유일하다. 같은 제출이 동시에 오거나 다시 와도 먼저 저장된 기록과 시각을 유지하고 새 기록을 추가하지 않는다.
- **가입 처리 순서**: 형식 검증 → 멱등키 확인 → 버전 비교 → 이메일 확인 → 저장. 멱등키는 원자적으로 선점한다. 같은 키가 처리 중이면 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`, 본문이 다르면 422, 끝난 요청이면 최초 202를 재현한다. 다른 키로 같은 이메일을 동시에 보내면 계정은 하나만 만들고 둘 다 202를 받으며, 나중 요청은 기록을 추가하지 않는다.
- **오류**: 버전 불일치는 409 `AUTH_REGISTRATION_CONSENT_OUTDATED`, 버전 조회·잠금·저장 실패와 시간 초과는 503 `DEPENDENCY_UNAVAILABLE`이다. 둘 다 아무것도 저장하지 않고 멱등 결과로도 남기지 않는다. 커밋 결과를 확인하지 못했으면 성공이라고 답하지 않고 503으로 답한다. 이때 실제로 커밋됐다면 같은 키의 재시도가 최초 202를 재현한다.
- **재시도**: 503이나 응답 유실은 `Retry-After` 뒤에 같은 키와 본문으로 다시 보낸다. 버전 불일치는 새로 동의받아 새 키로 보낸다.

제출 결과의 전체 목록은 [`consent-gate-cases.yaml`](consent-gate-cases.yaml)의 `submissions`에 있다.

### 11.2 가입 요건 조회의 한도와 재시도

비로그인 공개 조회이므로 web-bff와 auth-service가 각각 막는다. 수치는 (제안) 기본값이며 서버 설정으로 바꾼다. 기계 판독 원본은 두 OpenAPI의 `x-request-policy`다. 이 한도는 이 조회에만 쓰며 가입 요청과 AI 추론의 한도는 바꾸지 않는다.

| | web-bff | auth-service |
|---|---|---|
| 요청 한도 | 출처 주소마다 1분에 60회, 전체 1분에 600회 | `web-bff` 클라이언트 전체 1분에 1200회 |
| 동시 처리 | 인스턴스마다 8건 | 인스턴스마다 16건 |
| 시간 제한 | 하위 호출 전체 2초(연결 포함) | 처리 전체 1초 |

- 요청 한도를 넘으면 429 `RATE_LIMITED`, 동시 처리 한도를 넘으면 기다리게 하지 않고 바로 503 `DEPENDENCY_UNAVAILABLE`이다. 시간 초과, 조회 실패, 한도 카운터를 읽지 못한 경우도 503이며 통과시키지 않는다.
- 429와 503에는 `Retry-After`가 항상 있다. 429는 창이 다시 열릴 때까지 남은 초(1~60), 503은 1초 이상이다.
- web-bff는 이 조회를 자동으로 재시도하지 않는다. auth-service의 429와 503은 `code`와 `Retry-After`를 유지해 전달하고, 연결 실패나 시간 초과는 503으로 바꾼다.
- 화면은 503이면 `Retry-After`에 임의 지연을 더한 뒤 한 번만 자동으로 다시 조회한다. 429이거나 다시 실패하면 멈추고 사용자가 직접 다시 시도하게 한다. 성공하기 전에는 가입을 제출할 수 없다.
- 조회는 익명 세션을 만들지 않는다. 출처 주소는 신뢰하는 프록시가 전달한 값만 쓰고 원문을 카운터 키나 로그에 남기지 않는다.
- web-bff 전체 한도를 auth-service 한도보다 높이지 않고, auth-service 시간 제한을 web-bff보다 짧게 유지한다.

정하지 않은 것: 정식 문구(D-B17, Duet 초안 검토 후 확정), 동의 기록의 보관 기간(D-B13).

**가입 계약 전환 순서**: 필수 필드가 늘어나는 비호환 변경이다. auth-service가 `consents`를 검증·기록하도록 먼저 바꾸고 web-bff와 platform-web을 이어서 바꾼다. 그 사이 가입은 400으로 막힌다. 순서를 뒤집으면 auth-service가 모르는 필드를 무시해 동의 기록 없이 계정이 생길 수 있다.

## 12. 기존 계정 재동의

사용자 결정(D-B17, 2026-12-29)에 따라 정식 문구로 전환할 때 **관리자를 포함한 모든 사람 계정**에 다시 동의를 받는다. 기록이 없는 계정, 임시(`tmp-`) 버전에 동의한 계정, 한 항목만 유효한 계정이 모두 대상이다. `AI_AGENT` 계정과 서비스 토큰(`client_credentials`)은 대상이 아니다.

### 12.1 판정

- 유효한 동의는 만 19세 이상 확인과 이용약관 **두 항목 모두**에 정식 버전의 기록이 있는 상태다. 두 항목을 각각 확인한다.
- 재동의 강제는 서버 설정으로 켠다. 두 항목의 현재 버전이 모두 정식일 때만 켤 수 있다. 켜기 전에는 기존 계정의 로그인과 갱신을 막지 않는다.
- 정식 버전이 나온 뒤 문구가 또 바뀌었을 때 기존 동의자에게 다시 받을지는 **미결**이다(D-B17). 정하기 전에는 새 버전 발급만으로 재동의를 강제하지 않는다. 가입은 항상 현재 버전으로 받는다.

### 12.2 재동의 화면

1. 비밀번호 인증과 필요한 MFA를 마친 뒤, 인가 코드를 발급하기 전에 auth-service가 자기 화면으로 보여 준다. 동의는 인증이나 MFA를 대신하지 않는다.
2. 만 19세 이상 확인과 이용약관을 별도의 확인란으로, 둘 다 선택되지 않은 상태로 보여 준다. 이미 한 항목이 유효해도 둘 다 다시 받는다. 약관 전문과 처리방침 링크를 함께 둔다.
3. 제출에는 auth-service 로그인 세션에 묶인 CSRF 토큰이 필요하다. 대상 계정은 로그인 세션에서만 정하고 요청이 보낸 계정 ID는 쓰지 않는다. 화면은 `Cache-Control: no-store`이며 다른 사이트의 프레임에 넣을 수 없다.
4. 제출 때 두 버전이 현재 버전인지 저장 트랜잭션 안에서 다시 확인한다(§11.1). 하나라도 다르면 아무것도 기록하지 않고 409와 함께 현재 문구를 선택되지 않은 상태로 다시 보여 준다. 한 항목이라도 선택하지 않은 제출도 기록하지 않는다.
5. 두 기록은 한 트랜잭션에서 같은 서버 UTC 시각으로 함께 추가한다. 하나라도 실패하면 둘 다 남기지 않는다. 이전 기록은 고치거나 지우지 않는다. 같은 제출이 동시에 오거나 다시 와도 기록은 항목별로 한 번만 추가하고, 모두 저장 성공과 같은 응답(303)으로 이어 간다.
6. 저장한 뒤 303으로 원래 인가 요청을 이어서 처리하며 이때 다시 판정한다.

화면 제출의 오류는 HTML로 응답한다. 아래 경우 모두 동의 기록과 인가 코드를 만들지 않는다.

| 상황 | 상태 | 화면 |
|---|---|---|
| 항목 미선택·형식 오류 | 400 | 선택되지 않은 상태로 다시 표시 |
| CSRF 실패 | 403 | 다시 로그인 안내 |
| 로그인 세션 없음·만료 | 302 | 로그인 화면 |
| 버전 불일치 | 409 | 현재 문구를 선택되지 않은 상태로 표시 |
| 버전 조회·저장 장애, 시간 초과 | 503 + `Retry-After` | 다시 시도 안내. 자동으로 다시 제출하지 않음 |

### 12.3 토큰 발급 지점

강제 중에는 아래 세 지점에서 매번 원본 기록을 조회한다. 로그인 세션이나 토큰에 저장한 이전 판정을 쓰지 않는다. 전체 조합은 [`consent-gate-cases.yaml`](consent-gate-cases.yaml)에 있다.

| 지점 | 유효한 동의 없음 | 조회 실패 |
|---|---|---|
| 인가 요청(새 로그인, 기존 Auth 세션 재사용) | 재동의 화면. 코드 미발급. `prompt=none`이면 `interaction_required` | 코드 미발급, 503 |
| 인가 코드 교환 | 400 `invalid_grant` | 토큰 미발급, 503 |
| Refresh | 400 `invalid_grant`. 새 토큰을 발급하거나 회전하지 않음 | 토큰 미발급, 503. 회전하지 않음 |

- 응답에서 동의 때문이라고 밝히지 않는다(§9). 재동의가 필요하다는 사실은 인증을 마친 사용자에게 화면으로만 알린다.
- web-bff는 갱신에서 `invalid_grant`를 받으면 BFF 세션과 토큰을 지우고 401 `BFF_SESSION_REQUIRED`로 응답한다. 사용자가 다시 로그인하면 재동의 화면이 나온다. 갱신 요청을 보낸 뒤 5xx를 받아도 토큰이 쓰였을 수 있으므로 web-bff는 세션을 지운다. 따라서 동의 조회 장애 중에는 갱신하던 사용자가 로그아웃될 수 있다.
- Resource Server는 동의를 검사하지 않는다. 강제를 켜기 전에 발급된 Access Token은 만료될 때까지 **최대 15분** 더 쓸 수 있다(§4.1의 시계 오차 별도). 이 허용은 재동의 전환에만 적용한다. 탈퇴한 계정에는 적용하지 않으며 §13에 따라 바로 거절한다.

### 12.4 동의 전에 허용하는 것

- 비로그인 공개 조회, 로그인, MFA, 재동의 화면과 제출, 약관·처리방침 열람, 로그아웃.
- 그 밖의 로그인 기능은 토큰을 발급하지 않으므로 쓸 수 없다. 관리자도 예외가 없다.
- 동의하지 않아도 계정을 자동으로 지우거나 비활성화하지 않는다. 취소하면 `access_denied`로 돌아가며 토큰은 없다.
- 거부한 사람이 동의 없이 탈퇴할 수 있는 경로는 **R-17에서 설계**한다. 이 계약은 경로와 삭제 방식을 정하지 않는다. 인증을 마친 본인만 쓸 수 있어야 하고 일반 토큰을 발급하지 않아야 한다는 조건만 둔다. 이 경로와 §13의 즉시 차단을 검증하기 전에는 재동의 강제를 켜지 않는다.

### 12.5 전환과 롤백

1. 가입 동의(§11)를 적용한다. 기존 계정에는 아직 강제하지 않는다.
2. auth-service의 재동의 화면과 세 지점 판정을 강제가 꺼진 상태로 배포하고, web-bff의 `invalid_grant`·401 처리와 platform-web의 재로그인을 확인한다.
3. 정식 문구와 R-17의 거부자 탈퇴 경로를 준비하고, 탈퇴 직후 기존 토큰·세션·갱신이 바로 거절되는지(§13) 검증한다.
4. 두 항목의 정식 버전을 현재 버전으로 함께 등록한다(§11.1). 아래 조건을 모두 확인한 뒤 강제를 켠다. 기본값은 OFF이며 하나라도 확인되지 않으면 켜지 않는다: 두 정식 버전 등록, 모든 auth-service 인스턴스의 판정 기능, 거부자 탈퇴 경로, 탈퇴 즉시 차단.
5. 기존 세션은 다음 갱신 때, 늦어도 Access Token이 만료된 뒤 첫 요청에서 재로그인하게 된다.

- **롤백**: 강제 설정만 끈다. 받은 동의 기록과 정식 버전은 그대로 두며 현재 버전을 `tmp-`로 되돌리지 않는다. 지워진 BFF 세션은 되살리지 않는다. 다시 켜면 유효한 기록이 있는 계정에는 묻지 않는다.
- 조회 장애가 났을 때 자동으로 강제를 끄거나 통과시키지 않는다. auth-service를 판정 기능이 없는 버전으로 되돌리면 강제가 풀리고, §11 이전 버전으로 되돌리면 동의 없는 계정이 생길 수 있으므로 되돌리는 동안 가입을 막는다.

## 13. 탈퇴 직후 차단 (R-17 설계 요구)

탈퇴 기능은 R-17에서 설계하며 아직 구현하거나 열지 않는다. 이 절은 R-17이 지켜야 할 인증 쪽 조건만 정한다. 탈퇴 API, 데이터 삭제 방식, 보관 기간은 정하지 않는다.

**재동의 전환과 다르다.** 재동의는 계정이 계속 유효하므로 남은 Access Token을 최대 15분 허용한다. 탈퇴는 계정이 끝난 상태이므로 유예가 없다. 재동의 강제가 켜져 있는지와도 무관하다.

탈퇴 확정 뒤에 받은 요청은 다음과 같이 처리한다.

| 대상 | 응답 | 계정 상태를 확인할 수 없을 때 |
|---|---|---|
| 기존 Access Token(모든 Resource Server) | 401 `AUTH_UNAUTHENTICATED` | 503, 처리하지 않음 |
| 기존 Auth 로그인 세션 | 세션 폐기 후 로그인 화면. 코드 미발급 | 503, 코드 미발급 |
| 발급된 인가 코드 교환 | 400 `invalid_grant` | 503, 토큰 미발급 |
| Refresh | 400 `invalid_grant`. 회전하지 않음 | 503, 토큰 미발급 |
| BFF 세션(모든 기기) | 세션 폐기 후 401 `BFF_SESSION_REQUIRED`. 갱신으로 되살리지 않음 | 503, 하위 호출하지 않음 |

- **확정 시점**: 위 차단이 모든 대상에 적용된 뒤에만 탈퇴 성공을 응답한다. 일부만 적용됐으면 성공으로 답하지 않으며, 이미 적용된 차단은 풀지 않고 이어서 완료한다.
- `auth.account.withdrawn.v1` 이벤트와 Back-Channel Logout은 늦거나 중복될 수 있으므로 이것만으로 즉시 차단을 보장했다고 보지 않는다.
- Resource Server가 탈퇴를 바로 알아내는 방식(상태 조회, 폐기 목록 등)은 R-17에서 비교해 정한다. 새 인프라나 비용이 필요하면 별도로 승인받는다.
- 거부자 탈퇴도 같은 차단을 적용한다. 재동의하지 않았다는 이유로 차단을 미루거나 건너뛰지 않는다.
- 이 조건을 검증하기 전에는 탈퇴 기능을 열지 않고 재동의 강제도 켜지 않는다.
