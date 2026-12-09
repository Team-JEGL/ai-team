# Project-B — Common Platform 아키텍처 영향 검토 (4.6)

- 상태: 검토 문서(2026-12-08). **아키텍처·계약·서비스 코드는 바꾸지 않았다.** 아래 개선안은 제안이며, 서비스 경계·인증/보안·신규 서비스 변경은 사용자 승인 대상이다(common-platfom/AGENTS "사용자 승인 필요").
- 전제: 인증 서버는 Spring Authorization Server(SAS)를 유지한다(ADR 009, D-V41-01). Keycloak 도입을 전제로 한 개선안은 쓰지 않았다.
- 2026-12-09 사용자 결정 반영: PB-D-01(웹·데스크톱 동등, DECISIONS ADR 049, 수동 승인 대상), PB-D-02(web-bff에 Bearer 경로 추가, 쿠키·CSRF 경로와 분리), PB-D-07(PoC는 Figma 게이트 제외, 제품 화면은 게이트 유지), PB-D-08(창이 닫혀도 수신 = 트레이 상주까지, 완전 종료 상태는 비범위).
- 질문: 기존 설계가 웹 클라이언트에만 묶여 있는가? 묶여 있다면 데스크톱을 동등한 플랫폼으로 붙이려면 무엇이 바뀌어야 하는가?

## 0. 조사 범위와 기준 시점

읽기 전용으로 조사했다. 파일·라인은 아래 커밋 기준이다.

| 대상 | 기준 |
|---|---|
| ai-team `docs/common-platfom/` (ARCHITECTURE, DECISIONS, SECURITY, AGENTS, PLATFORM_REQUIREMENTS, SERVICE_OWNERSHIP, INFRASTRUCTURE), `contracts/common-platform/` | 이 브랜치의 분기점 `3b75e69` |
| auth-service | origin/main `f341322` |
| web-bff | origin/main `5dd7962` |
| notification-service | origin/main `afab561` |
| user-service | origin/main `280f4a4` |
| infrastructure | origin/main `f6d6f7e` (Nginx·Cloudflare 라우팅 설정 파일은 찾지 못함 → 공개 라우팅은 미확인) |
| platform-web | 저장소 없음(D-V41-08, 프론트 승인 때 생성) |

서비스 저장소 경로는 `<저장소>:<파일>:<라인>`, ai-team 문서는 `docs/common-platfom/<파일>:<라인>`으로 적었다.

## 1. 요약

| # | 항목 | 웹 종속 정도 | 변경 없이 데스크톱 지원 | 핵심 원인 |
|---|---|---|---|---|
| A-1 | 인증·토큰 관리 | **높음** | **불가** | redirect URI는 `web-bff`만 가질 수 있다. 모든 클라이언트가 `private_key_jwt` 기밀 클라이언트다. 공개 클라이언트(PKCE 전용) 경로가 없다 |
| A-2 | API 계약 | 중간 | 부분 가능 | 도메인 서비스 API는 Bearer JWT라 클라이언트에 중립이다. 반면 화면 조합 API(web-bff)는 쿠키·CSRF·단일 브라우저 origin을 요구한다. 도메인 서비스의 공개 노출 여부는 미확인 |
| A-3 | 실시간 이벤트(SSE) | 낮음~중간 | 부분 가능 | SSE 자체는 Bearer 기반이라 중립이다. 사용자별 동시 연결 상한 2와 BFF SSE 중계(초안만 있음)가 걸린다 |
| A-4 | 알림 서비스 | 중간 | 부분 가능 | 채널 모델이 "웹 알림·이메일"뿐이다. 데스크톱 전달 채널, 알림→화면 연결 정보, 앱 미실행 시 수신 경로가 없다 |
| A-5 | 접속·활동 상태 | 해당 없음(설계 없음) | 불가(신규 기능) | presence·활동 감지의 소유 서비스와 계약이 어디에도 없다 |
| A-6 | 기기별 세션 | 중간 | 부분 가능 | 세션 목록에 `clientId`만 있고 기기 이름·OS·플랫폼이 없다. 데스크톱 장기 백그라운드 세션 정책이 없다 |
| A-7 | 플랫폼별 권한 | 낮음 | 대체로 가능 | 권한은 역할·scope·리소스 검증이라 플랫폼과 무관하다. 클라이언트별 최소 scope 등록만 필요하다 |
| A-8 | 프론트 공통 코드·디자인 시스템 | 해당 없음(아직 코드 없음) | 해당 없음 | platform-web이 없다(D-V41-08). 공유 구조를 지금 정하면 중복을 막을 수 있다 |

추가로, 요구사항 문서 수준에서 "웹 우선"이 명시돼 있다(`docs/common-platfom/PLATFORM_REQUIREMENTS.md:802` "웹 우선이며", `:826` 알림 범위가 웹 알림·이메일·SSE). Project-B의 "웹과 데스크톱은 동등"(4.1)과 다르다. **2026-12-09 PB-D-01에 따라 DECISIONS에 ADR 049(웹·데스크톱 동등 원칙)로 기록했다.** 아키텍처 원칙 변경이므로 수동 승인 대상이다. PLATFORM_REQUIREMENTS.md의 원문은 v1.0 기록으로 남겼다.

## 2. 항목별 검토

### A-1. 인증 및 토큰 관리

**현재 상태**

| 사실 | 근거 |
|---|---|
| 클라이언트는 설정 목록(`auth.oauth.clients`)으로 메모리에 등록한다. 클라이언트마다 redirect URI는 하나다 | auth-service:`src/main/kotlin/com/github/teamjegl/auth/oauth/OAuthConfiguration.kt:55-69`, `:176-178` |
| **redirect URI는 `web-bff` 클라이언트만 가질 수 있다** (`require(client.redirectUri == null \|\| client.id == "web-bff")`) | 같은 파일 `:184` |
| **모든 클라이언트가 `PRIVATE_KEY_JWT`로 인증한다.** 공개 클라이언트(`none`) 등록 경로가 없다. Discovery도 `private_key_jwt`만 광고한다 | 같은 파일 `:190`, `:90-91` |
| PKCE는 redirect URI가 있는 클라이언트에 필수다 | 같은 파일 `:196` |
| Access Token 15분, Refresh Token 30일, Refresh Token 재사용 금지(회전) | 같은 파일 `:201-204`, `docs/common-platfom/SECURITY.md:4` |
| 로그아웃 후 이동 URI는 HTTPS만 허용한다 | 같은 파일 `:212-215` |
| 사용자 토큰에 `client_id`, `sid`, `roles`, `amr`이 들어간다 | 같은 파일 `:261-279` |
| 가입 API는 `web-bff` 서비스 토큰만 호출할 수 있다 | 같은 파일 `:146-149` |
| 정책 문서: "BFF 서버 측 토큰 관리, 브라우저 토큰 직접 저장 금지, HttpOnly/Secure Session Cookie" | `docs/common-platfom/SECURITY.md:6` |
| 계약 카탈로그의 사용자 위임 클라이언트는 `web-bff` 하나다. `offline_access`는 "web-bff 전용"이다 | `contracts/common-platform/e1-v0.1.0/auth-service/scopes.yaml:5`, `:18-21`, `:30` |
| 인증 인터페이스 초안도 사용자 위임 클라이언트를 web-bff 기밀 클라이언트로만 정의한다 | `contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md:19` |

**영향**

- 데스크톱 앱은 비밀 키를 안전하게 보관할 수 없는 공개 클라이언트다(RFC 8252). 지금 구조로는 데스크톱을 OAuth 클라이언트로 등록할 수 없다. `:184`가 redirect를 막고 `:190`이 기밀 인증을 강제한다.
- 데스크톱 앱에 BFF용 비공개 키(`BFF_SIGNING_JWK`)를 넣는 우회는 키 유출과 같으므로 쓰지 않는다.
- loopback redirect(`http://127.0.0.1:<임의 포트>/callback`)와 커스텀 스킴 모두 현재 등록 형식(클라이언트당 URI 1개, 정확히 일치)에 맞지 않는다. SAS가 loopback IP의 포트 차이를 허용하는지는 **현재 사용 중인 SAS 버전에서 미확인**이다.
- SAS는 공개 클라이언트(`none`)에 Refresh Token을 발급하지 않는 것이 기본 동작으로 알려져 있다. **현재 버전에서 미확인**이다. 그대로라면 15분마다 다시 로그인해야 한다. 이 경우 FR-AUTH-05(백그라운드 유지)를 만족할 수 없다.
- 로그아웃 후 이동 URI가 HTTPS만 허용되므로(`:212-215`) 데스크톱으로 돌아오는 OIDC 로그아웃은 막힌다. 데스크톱은 토큰 폐기(`/oauth2/revoke`)와 로컬 삭제로 로그아웃하면 된다. 다만 OP 브라우저 세션 정리 방식은 정해야 한다.

**변경 없이 가능한가: 불가.**

**개선안(제안, 사용자 승인 필요 — 인증/보안 정책 변경)**

1. auth-service에 **데스크톱 공개 클라이언트 유형**을 추가한다. SAS 표준 기능만 쓰고 프로토콜을 직접 구현하지 않는다(SECURITY.md:2).
   - `clientAuthenticationMethod = none`, `requireProofKey = true`(S256만), grant는 `authorization_code`와 `refresh_token`만 허용한다. `client_credentials`는 금지한다.
   - redirect: 1안 loopback IP(`127.0.0.1`, `[::1]`) + 임의 포트(RFC 8252 7.3). 2안 커스텀 스킴(역도메인, RFC 8252 7.1). PoC에서 두 방식을 모두 검증하고 하나를 기본으로 정한다. `localhost` 이름은 쓰지 않는다.
   - `:184`의 "redirect는 web-bff만" 규칙을 "클라이언트 유형별 허용 규칙"으로 바꾼다. 유형별 scope 허용 목록도 둔다(A-7).
2. **Refresh Token 정책**을 공개 클라이언트용으로 따로 정한다. 회전과 재사용 감지(`RefreshRotation`)를 그대로 적용하고, 수명(30일 유지 여부, 절대 수명)은 사용자 결정으로 한다. SAS 기본값이 발급 거부라면 커스터마이징 범위를 PoC에서 확인한다.
3. **토큰 보관**: 데스크톱 네이티브 계층(Tauri Rust 또는 Electron main)이 토큰을 OS 보안 저장소에 두고 API 호출을 대행한다. 웹뷰에는 토큰을 넘기지 않는다. 이렇게 하면 SECURITY.md:6의 "브라우저 토큰 직접 저장 금지" 취지를 데스크톱에서도 지킬 수 있다. 데스크톱 프로세스가 작은 BFF 역할을 하는 셈이다. SECURITY.md에 "데스크톱 공개 클라이언트" 절을 추가하는 결정이 필요하다.
4. 로그인은 시스템 브라우저로 한다(내장 웹뷰 로그인 금지, RFC 8252 8.12). 이미 웹에서 OP에 로그인했다면 OP 세션 쿠키로 SSO가 된다. auth-service의 OP 세션 쿠키는 `secure`, `http-only`, `same-site: lax`(auth-service:`src/main/resources/application.yml:1-7`)이고, 시스템 브라우저의 최상위 탐색이라 영향이 없을 것으로 본다(PoC에서 확인).
5. 가입·이메일 인증·비밀번호 재설정은 데스크톱에서도 시스템 브라우저의 웹 화면을 쓴다. 가입 API를 데스크톱에 열지 않는다(`:146-149` 유지).

### A-2. API 계약

**현재 상태**

| 사실 | 근거 |
|---|---|
| 도메인 서비스는 Bearer JWT Resource Server다. OpenAPI 보안 스킴은 `openIdConnect` Bearer다 | `contracts/common-platform/e1-v0.1.0/user-service/openapi/user-service.openapi.yaml:435-441` |
| notification-service는 사용자 토큰을 "UUID v7 `sub` + 비어 있지 않은 `client_id` + scope"로 검사한다. **특정 클라이언트(web-bff)를 요구하지 않는다** | notification-service:`src/main/kotlin/com/teamjegl/notification/adapter/EmailSecurity.kt:136-146` |
| user-service는 `aud`에 `user-service`가 있는지 검사한다. 클라이언트 고정 검사는 보이지 않는다 | user-service:`src/main/kotlin/com/github/teamjegl/user/profile/ProfileSecurity.kt:155-162` |
| web-bff는 쿠키 세션(`__Host-session`, Secure, HttpOnly, SameSite=Lax)으로 동작한다 | web-bff:`src/main/kotlin/com/github/teamjegl/bff/SessionSecurity.kt:33-40` |
| web-bff는 변경 요청에서 `Origin`이 설정된 **단일 HTTPS 브라우저 origin**과 같아야 한다(없으면 `Sec-Fetch-Site: same-origin`) | 같은 파일 `:175-177`, web-bff:`src/main/kotlin/com/github/teamjegl/bff/OidcClientConfiguration.kt:31`, `:44-46` |
| web-bff는 `X-CSRF-Token` 헤더 CSRF를 요구하고 CORS를 끈다 | `SessionSecurity.kt:60`, `:72` |
| web-bff OIDC redirect는 `<브라우저 origin>/api/v1/auth/callback` 하나다 | `OidcClientConfiguration.kt:62`, web-bff `README.md:21` |
| BFF 계약 원칙: "브라우저는 Bearer 토큰을 보내지도 받지도 않는다" | `contracts/common-platform/v0.1.0-draft/web-bff/BFF_INTERFACE.md:11` |
| 연결 구조: Browser → Nginx → platform-web / web-bff / auth. BFF → 도메인 서비스(REST, 사용자 토큰) | `docs/common-platfom/ARCHITECTURE.md:196-210` |
| web-bff 책임: "웹 세션, OAuth 클라이언트, API 조합" | `docs/common-platfom/ARCHITECTURE.md:175`, `SERVICE_OWNERSHIP.md:55`, `:183` |
| BFF에 도메인 로직을 중복 구현하지 않는다 | `docs/common-platfom/PLATFORM_REQUIREMENTS.md:778` |

**영향**

- 도메인 서비스 API 계약은 클라이언트에 중립이다. 데스크톱이 사용자 JWT를 가지면 같은 API를 그대로 호출할 수 있다.
- 그러나 인터넷에서 도메인 서비스로 직접 가는 경로는 구조도에 없다(ARCHITECTURE.md:196-210). 실제 Nginx·Cloudflare 설정은 infrastructure 저장소에서 찾지 못해 **미확인**이다.
- 화면 조합 API(대시보드, 캘린더 등, PLATFORM_REQUIREMENTS.md:762-778)는 web-bff에만 있다. web-bff는 쿠키·CSRF·단일 origin 전제여서 데스크톱 웹뷰(origin이 `tauri://localhost`, `http://tauri.localhost`, `file://` 등. 스택별 정확한 값은 미확인)에서 그대로 쓸 수 없다. 이를 우회하려면 쿠키·CORS 정책을 넓혀야 하고, 그러면 웹 보안 수준이 떨어진다.

**변경 없이 가능한가: 부분 가능.** 도메인 API 계약은 그대로 쓸 수 있다. 진입 경로와 조합 API는 web-bff 변경이 필요하다.

**결정(PB-D-02, 2026-12-09): ① web-bff에 Bearer 경로를 추가한다. 쿠키·CSRF 경로와 분리한다.** 아래 표는 결정 전에 비교한 기록이다.

| 안 | 내용 | 장점 | 단점·승인 사항 |
|---|---|---|---|
| ① web-bff에 Bearer 진입 추가 | web-bff에 데스크톱 전용 경로 묶음을 두고 데스크톱 공개 클라이언트의 Bearer JWT를 받는다. 조합 로직은 웹과 공유한다. 쿠키 경로는 그대로 둔다 | 조합 로직 하나(4.2-7 중복 방지). 신규 서비스 없음 | web-bff 책임이 "웹 세션"에서 "클라이언트 진입"으로 넓어진다(서비스 책임 변경 → 승인). 두 인증 방식의 필터 체인을 엄격히 분리해야 한다. 이름(web-bff)과 역할이 어긋난다 |
| ② 별도 `desktop-bff` | 데스크톱 전용 BFF 서비스를 새로 만든다 | 웹 BFF 보안 경계가 그대로다. 플랫폼별 응답 최적화가 쉽다 | 신규 서비스(승인, OCI 자원 증가 — Q-28 자원 압박과 충돌). 조합 로직이 중복될 위험이 크다 |
| ③ 도메인 서비스 직접 호출 | 게이트웨이로 도메인 서비스 API를 공개하고 데스크톱이 직접 호출한다. 조합은 클라이언트가 한다 | 서버 변경 최소 | 공개 노출 면이 넓어진다(보안 검토). 조합 로직이 클라이언트로 가서 웹·데스크톱 중복 위험. 지연·요청 수 증가 |

- **결정: ①.** 중복 방지(4.2-7)와 자원 제약(Q-28)을 함께 만족한다. 화면 조합 API의 OpenAPI를 클라이언트 중립으로 쓰고(쿠키·CSRF와 Bearer는 보안 스킴으로만 구분), 웹과 데스크톱이 같은 응답 스키마를 쓰게 한다.
- **분리 원칙(B2 설계 입력).** (1) Bearer 경로는 별도 경로 접두사와 별도 `SecurityFilterChain`으로 둔다. 경로 이름은 B2에서 정한다. (2) Bearer 경로는 쿠키 세션을 만들거나 읽지 않고(stateless), CSRF·Origin 검사를 적용하지 않는다. 쿠키 경로는 Bearer 헤더를 받지 않는다. (3) Bearer 경로는 데스크톱 공개 클라이언트 토큰(`client_id`·`aud`·scope)만 받고, 받은 사용자 토큰을 하위 서비스에 그대로 전달한다. BFF가 토큰을 저장하거나 갱신하지 않는다. (4) 조합 로직은 두 경로가 공유하고 인증 어댑터만 다르게 둔다. (5) 두 경로가 서로의 인증 수단으로 통과하지 못하는 교차 테스트를 둔다.
- web-bff 책임이 "웹 세션, OAuth 클라이언트, API 조합"(ARCHITECTURE.md:175)에서 데스크톱 Bearer 진입까지 넓어진다. ARCHITECTURE·SERVICE_OWNERSHIP의 책임 문구 갱신은 B2 계약 PR에서 함께 한다.
- 어느 안이든 공통으로: 조합 API OpenAPI에서 "브라우저 전용" 표시(`x-browser-facing`)와 "클라이언트 중립" 부분을 나눈다. 데스크톱용 TypeScript 클라이언트도 같은 OpenAPI에서 생성한다(A-8).

### A-3. 실시간 이벤트 수신 (SSE)

**현재 상태**

| 사실 | 근거 |
|---|---|
| 실시간 알림은 SSE(ADR 034). 경로 `GET /api/v1/notification-stream`, scope `notification:read` | `docs/common-platfom/DECISIONS.md:41`, notification-service:`src/main/kotlin/com/teamjegl/notification/adapter/WebNotificationApi.kt:19-20`, `:70-80`, `EmailSecurity.kt:148-157` |
| `Last-Event-ID`로 놓친 알림을 재전송한다. 재연결 시 목록·미읽음 수를 다시 조회하라는 규칙이 있다 | notification-service `README.md:54-55`, `:60` |
| 스트림은 접속에 쓴 JWT의 `exp`에 끝난다. 새 JWT로 다시 연결해야 한다. 세션을 폐기해도 열린 스트림은 토큰 만료까지 남을 수 있다 | `README.md:56`, `WebNotificationStream.kt:85-86` |
| **사용자별 동시 SSE 연결 상한 기본 2**(인스턴스 내), 인스턴스 전체 기본 32. 초과 시 429 | `WebNotificationStream.kt:20-21`, `:68`, `README.md:27-28`, `:57` |
| heartbeat 15초 | `WebNotificationStream.kt:146-148` |
| 문서의 인스턴스 상한(100)과 코드 기본값(32)이 다르다. 운영 설정값은 미확인 | `docs/common-platfom/INFRASTRUCTURE.md:55` |
| BFF의 SSE 중계(`GET /api/v1/me/notification-stream`)는 계약 초안에만 있고 web-bff 구현은 없다 | `contracts/common-platform/v0.1.0-draft/web-bff/openapi/web-bff.openapi.yaml:643`, `BFF_INTERFACE.md:69`. web-bff main에 알림 코드 없음 |

**영향**

- SSE 프로토콜과 인증(Bearer)은 클라이언트에 중립이다. 데스크톱 네이티브 계층이 스트림을 직접 열면 메인 창이 닫혀 있어도 수신할 수 있다(FR-NOTI-05).
- 15분마다 토큰 만료로 스트림이 끊긴다. 데스크톱은 갱신 후 `Last-Event-ID`로 다시 붙어야 한다. 계약상 이미 가능하다.
- **사용자별 상한 2**가 문제다. 웹 탭 1~2개와 데스크톱 1개만 써도 429가 난다. 데스크톱은 상시 연결이라 웹 쪽이 밀린다.
- PB-D-02에 따라 데스크톱은 web-bff를 경유한다. 그래서 web-bff Bearer 경로의 SSE 중계가 먼저 구현돼야 한다(계약 초안은 쿠키 경로용 `GET /api/v1/me/notification-stream`). 중계는 연결당 하위 SSE 하나를 열고, 토큰 만료 시 끊어 클라이언트가 새 토큰과 `Last-Event-ID`로 다시 붙게 한다.

**변경 없이 가능한가: 부분 가능.** 프로토콜은 그대로 쓸 수 있다. 연결 상한과 진입 경로가 걸린다.

**개선안(제안)**

1. 연결 상한을 "사용자별"에서 "사용자·클라이언트(또는 세션 `sid`)별"로 나누거나 기본값을 올린다. 설정값 변경이라 서비스 경계 변경은 아니다. 다만 인스턴스 자원(INFRASTRUCTURE.md:55)과 함께 검토한다.
2. 데스크톱 앱은 창 개수와 관계없이 **프로세스당 SSE 1개**를 쓴다. 메인·팝업·위젯 창에는 IPC로 나눠 준다(FR-DESK-07).
3. 세션 폐기 후에도 스트림이 남는 문제(README:56)는 웹과 같다. Q-11(정지 시 즉시 폐기) 결정과 함께 처리한다.
4. 향후 다른 실시간 이벤트(접속 상태 등, A-5)를 위해 "사용자 이벤트 스트림" 하나에 이벤트 종류를 더하는 방식과 서비스별 스트림을 따로 두는 방식 중 하나를 정한다. 지금은 알림 하나뿐이므로 결정만 남긴다.

### A-4. 알림 서비스

**현재 상태**

| 사실 | 근거 |
|---|---|
| 알림 범위: 웹 내부 알림, 이메일, SSE. 사용자 Discord·모바일 Push 제외 | `docs/common-platfom/PLATFORM_REQUIREMENTS.md:826` |
| notification 책임: "웹 알림, 이메일, SSE, 예약 알림, 외부 메신저" | `docs/common-platfom/ARCHITECTURE.md:174` |
| 저장 테이블 이름이 `web_notification`이다. 종류는 `CHALLENGE_COMPLETED`, `BADGE_AWARDED`, `LEVEL_INCREASED` 세 가지이며 `category`와 `params`만 있다 | notification-service:`src/main/resources/db/migration/V4__create_web_notification.sql:1-10` |
| 읽음 상태는 서버에 저장되고 `PATCH`로 바꾼다 | `WebNotificationApi.kt:55`, `README.md:53` |
| 외부 메신저(Discord·카카오)는 E9-02, Q-22 결정 대기 | `docs/common-platfom/ROADMAP.md:263`, `DECISIONS.md:173` |

**영향**

- 데스크톱은 같은 SSE를 구독하고 클라이언트에서 팝업 창으로 그리면 된다. 지금 수준의 "실행 중인 앱에 표시"는 서버 변경 없이 된다.
- 알림을 클릭해 관련 화면으로 가려면(FR-NOTI-04) 알림이 대상 리소스를 알려 줘야 한다. 지금은 `category`와 `params`뿐이다. 클라이언트마다 `category → 화면` 규칙을 따로 만들면 웹과 데스크톱에 같은 로직이 중복된다.
- 읽음 상태가 서버에 있어 웹·데스크톱 동기화(FR-DATA-02)는 된다. 다른 탭에서 바꾼 읽음 상태는 SSE로 오지 않는다(README:55). 그래서 데스크톱이 오래 켜져 있으면 미읽음 수가 어긋날 수 있다.
- 앱 프로세스가 없을 때의 수신(FR-NOTI-06)은 OS 푸시 서비스(WNS, APNs 등)가 필요하다. **PB-D-08(2026-12-09)에 따라 범위는 트레이 상주까지이고, 완전 종료 상태의 수신은 비범위(추후 기획)다.** 따라서 지금은 서버 변경이 필요 없다.
- 웹과 데스크톱이 동시에 켜져 있으면 같은 알림이 두 곳에서 뜬다(FR-NOTI-10). 서버는 클라이언트 활성 상태를 모른다.

**변경 없이 가능한가: 부분 가능.** 수신·표시·읽음 동기화는 된다(트레이 상주 범위). 화면 연결과 중복 억제는 안 된다. 앱 미실행 수신은 비범위다(PB-D-08).

**개선안(제안)**

1. 알림 계약에 **선택 필드 `target`(ResourceRef)** 을 추가하는 안. 하위 호환 확장이며 공통 참조 모델을 재사용한다(ARCHITECTURE.md:54-62). 클라이언트는 `ResourceRef → 라우트` 매핑 하나를 공유 패키지로 쓴다(A-8).
2. 읽음 상태 변경을 SSE 이벤트(`notification.read` 등)로 보내는 안. 여러 기기의 미읽음 수를 맞춘다.
3. 채널 모델을 "WEB"에서 "IN_APP(웹·데스크톱 공통)"으로 일반화할지 검토한다. 이름 변경은 기존 테이블·이벤트에 영향이 있으므로 지금은 문서상 개념만 정리하고 물리 이름은 바꾸지 않는다.
4. 중복 알림 억제는 1단계에서 클라이언트 쪽 규칙으로 처리한다(예: 데스크톱이 실행 중이면 웹은 토스트만 생략). 서버 쪽 억제는 A-5 접속 상태가 생긴 뒤 검토한다.
5. 알림 종류별 설정·방해 금지(추후 기획)는 notification의 "수신 정책" 모듈(SERVICE_OWNERSHIP.md:54)에 들어갈 후보다. 클라이언트 로컬 설정만으로 할지, 서버 수신 정책으로 할지는 기획 때 정한다.

### A-5. 사용자 접속 및 활동 상태

**현재 상태**

| 사실 | 근거 |
|---|---|
| Common Platform 문서·계약·서비스 코드에 접속 상태(presence)·온라인 표시 설계가 없다 | `docs/common-platfom/`, `contracts/`, auth·user·notification·web-bff main에서 "presence·온라인·접속 상태·last_seen" 검색 결과 없음 |
| `activity-service`(계획)는 "활동 기록과 인증"이다. 콘텐츠 소비·챌린지 진행 같은 사실 기록이며 실시간 상태가 아니다 | `docs/common-platfom/ARCHITECTURE.md:185`, `:253` |
| auth 세션 목록의 `lastActiveAt`은 토큰 발급 시각(`greatest(access_token_issued_at, refresh_token_issued_at)`)이다. 실제 사용 시각이 아니다 | auth-service:`src/main/kotlin/com/github/teamjegl/auth/oauth/LoginSessions.kt:141` |
| 개인정보 최소 수집 원칙 | `docs/common-platfom/SECURITY.md:12` |

**영향**

- 접속 상태와 동의 기반 활동 감지(FR-DESK-04, FR-DESK-06, FR-GAME-04)를 담을 서비스·데이터 소유자가 없다. 새 데이터 종류이므로 데이터 소유권 결정이 먼저다.
- 실시간 상태는 쓰기가 잦고 수명이 짧다. 기존 도메인 DB(PostgreSQL)에 넣기보다 Redis 같은 휘발성 저장소가 맞을 수 있다(미확인, 설계 필요).
- 공개 범위는 기존 공개 모델(Q-04, D-V41-09)과 Community 접근 검증 원칙(PLATFORM_REQUIREMENTS.md:842)을 따라야 한다.

**변경 없이 가능한가: 불가(신규 기능).** 단, 본인 기기 안에서만 쓰는 활동 감지(서버로 보내지 않음)는 서버 변경 없이 가능하다.

**개선안(제안, 사용자 결정 PB-D-05·PB-D-06)**

1. 단계를 나눈다. 1단계: 감지 결과를 기기 안에서만 쓰고 서버로 보내지 않는다. 2단계: 서버 저장·공개가 필요할 때 소유 서비스를 정한다.
2. 소유 후보: (a) activity-service 안의 별도 모듈(실시간 상태는 휘발성 저장), (b) social의 관계 기반 공개 기능 일부, (c) 신규 논리 서비스. 서비스 분리 7개 기준(ARCHITECTURE.md:23-31)으로 판단해야 하며 신규 서비스는 승인 대상이다. **권장(후보): (a) 또는 기존 서비스 모듈로 시작하고 신규 서비스는 만들지 않는다.**
3. 활동 감지 동의는 항목별 동의, 철회, 수집 범위 표시, 보존 기간을 갖춘 별도 동의 모델로 둔다. 보존 기간은 Q-36의 "보존기간"과 같이 결정한다.
4. 이벤트 계약이 필요해지면 CloudEvents 봉투(D-V41-10)와 `PrincipalRef`·`ResourceRef`를 쓰고, 외부 게임은 `ResourceRef.namespace`(예: `project-c`)로 표현한다(EVENT_CONTRACT_PLAN.md:97).

### A-6. 기기별 세션 관리

**현재 상태**

| 사실 | 근거 |
|---|---|
| 세션 목록·개별 폐기·전체 폐기 API가 있다(`/api/v1/sessions`). scope `auth.session:manage` | auth-service:`src/main/kotlin/com/github/teamjegl/auth/oauth/SessionHttp.kt:23-66`, `OAuthConfiguration.kt:132-138` |
| 세션 항목은 `sessionId`, `current`, `clientId`, `createdAt`, `lastActiveAt`뿐이다. 기기 이름·OS·앱 버전·플랫폼이 없다 | `LoginSessions.kt:13-19` |
| 세션 ID는 SAS authorization 행에 붙은 UUID v7이다. 토큰의 `sid` 클레임으로 전달된다 | auth-service `V4__login_sessions.sql:1-3`, `OAuthConfiguration.kt:279` |
| 다중 기기와 세션별·전체 로그아웃은 요구사항이다 | `docs/common-platfom/PLATFORM_REQUIREMENTS.md:808`, `SECURITY.md:6` |
| web-bff 세션은 Redis에 있고 유휴·절대 수명을 환경값으로 둔다 | web-bff `README.md:15-16` |
| 계정 정지 시 즉시 폐기 정책은 결정 대기(Q-11). 발급된 JWT는 최대 15분 유효 | `docs/common-platfom/DECISIONS.md:162` |

**영향**

- 데스크톱 클라이언트가 별도 `clientId`로 등록되면 세션 목록에서 "웹/데스크톱" 구분은 된다. 같은 플랫폼의 여러 기기(집 PC, 회사 PC)는 구분할 수 없다.
- 데스크톱 세션은 백그라운드로 오래 유지된다. 웹 BFF 세션처럼 유휴 수명을 적용하면 트레이 상주 중에 로그아웃되고, 수명이 없으면 분실 기기 위험이 커진다.
- 원격으로 데스크톱 세션을 폐기하면 Refresh Token은 막히지만, 열린 SSE와 Access Token은 최대 15분 남는다(A-3).

**변경 없이 가능한가: 부분 가능.** 목록·폐기는 된다. 기기 식별과 데스크톱 수명 정책이 없다.

**개선안(제안)**

1. 세션에 선택 메타데이터(기기 표시 이름, OS 종류, 앱 버전)를 저장하는 안. 로그인 요청의 추가 파라미터나 첫 토큰 교환 때 받는다. 자유 입력은 길이 제한과 개인정보 최소화를 적용한다. auth-service 스키마 변경이라 계약 리뷰가 필요하다.
2. 데스크톱 세션 수명(Refresh Token 절대 수명, 유휴 기준)을 사용자가 정한다(PB-D-04).
3. 원격 폐기를 데스크톱이 빨리 알아채도록 notification SSE에 세션 폐기 신호를 보내는 안은 Q-11 결정 뒤 검토한다.

### A-7. 플랫폼별 권한 관리

**현재 상태**

| 사실 | 근거 |
|---|---|
| RBAC + 리소스 권한 검증, UI 숨김만으로 권한 제어 금지 | `docs/common-platfom/SECURITY.md:10` |
| 서비스별 Client ID와 최소 Scope | `SECURITY.md:12` |
| 토큰에 `client_id`, `roles`, `amr`(MFA 여부)이 들어간다. 사용자 scope와 audience 매핑은 auth-service에 고정 목록으로 있다 | auth-service:`OAuthConfiguration.kt:261-279`, `:286-299` |
| 데이터 접근 검증은 데이터 소유 서비스가 한다(BFF/UI 숨김 대체 금지) | `docs/common-platfom/PLATFORM_REQUIREMENTS.md:842`, `SERVICE_OWNERSHIP.md:224` |
| Admin 프론트를 별도 앱으로 둘지 결정 대기(Q-34, ADR 037 충돌) | `docs/common-platfom/DECISIONS.md:44`, `:185` |

**영향**

- 권한 판단이 사용자·역할·리소스 기준이고 플랫폼과 무관하다. 데스크톱 추가로 권한 모델을 바꿀 필요는 없다.
- 데스크톱 클라이언트에 줄 scope를 정해야 한다. 관리자 기능(Admin)은 웹(또는 별도 Admin 앱)에만 두는 것이 자연스럽다. 데스크톱 클라이언트에 admin scope를 등록하지 않으면 플랫폼 제한이 생긴다.
- OS 권한(알림 표시, 자동 시작, 화면 위 창, 프로세스 목록 조회, 접근성 권한)은 클라이언트 쪽 문제다. 서버 권한과 섞지 않는다.

**변경 없이 가능한가: 대체로 가능.** 클라이언트 등록 시 scope 목록만 정하면 된다(A-1 변경에 포함).

**개선안(제안)**

1. 데스크톱 공개 클라이언트 scope는 최소 목록으로 등록한다. 관리자·서비스 scope는 넣지 않는다. 플랫폼별 기능 제한이 필요하면 resource server가 `client_id` 클레임으로 거부하는 방식을 쓰고, UI 숨김에 기대지 않는다.
2. 게임·외부 프로그램(FR-GAME-03)에 계정을 연동할 때는 데스크톱 토큰을 그대로 넘기지 않는다. 별도 클라이언트 또는 축소된 audience·scope 토큰을 쓰는 방식을 게임 연동 기획 때 검토한다(RFC 8693 Token Exchange 등은 SAS 지원 범위 미확인).
3. 데스크톱 OS 권한 요청은 기능을 처음 쓸 때 하고, 거부해도 앱의 나머지 기능은 동작하게 한다.

### A-8. 프론트엔드 공통 코드와 디자인 시스템 공유

**현재 상태**

| 사실 | 근거 |
|---|---|
| 프론트 스택은 React + TypeScript + Vite(ADR 006) | `docs/common-platfom/ARCHITECTURE.md:138`, `DECISIONS.md:14` |
| `platform-web` 저장소는 아직 없다. 프론트 승인 때 생성한다 | `docs/common-platfom/ARCHITECTURE.md:163`, `DECISIONS.md:81`(D-V41-08) |
| 프론트 게이트: `FRONTEND_IMPLEMENTATION_APPROVED = false`, `FIGMA_HANDOFF_STATUS = IN_PROGRESS`. 승인 전 사용자용 React UI 구현·디자인 기반 코드 생성 금지 | `docs/common-platfom/AGENTS.md:89-104`, `:128-133` |
| Figma 파일: Common Platform Client, Common Design System. 링크는 참조용이며 구현 승인이 아니다 | `docs/common-platfom/AGENTS.md:114-116` |
| 디자인 시스템을 실제 React 컴포넌트와 토큰으로 매핑하고 Desktop/Mobile, KO/EN, Light/Dark를 고려한다 | `docs/common-platfom/AGENTS.md:120` |
| 공통 계약은 JSON Schema·OpenAPI 산출물로 배포한다. Kotlin 타입 공유는 강제하지 않는다 | `docs/common-platfom/ARCHITECTURE.md:287` |

**영향**

- 웹 코드가 아직 없으므로 웹 종속 코드도 없다. 지금 공유 구조를 정하면 처음부터 중복을 막을 수 있다. 반대로 platform-web을 웹 전용 단일 앱으로 먼저 만들면 나중에 분리 비용이 생긴다.
- 두 앱의 제품 화면은 Figma 게이트에 걸린다. 기술 PoC는 게이트에서 제외한다(PB-D-07, 2026-12-09). PoC 코드·화면은 제품 화면으로 옮겨 쓰지 않는다. 공유 패키지 중 디자인과 무관한 부분(API 클라이언트·타입·인증 상태 로직)과 디자인 기반 부분(토큰·컴포넌트)을 나눠야 게이트 적용 범위가 분명해진다.
- AGENTS.md:120의 "Desktop/Mobile"은 반응형 화면 크기를 뜻한다. 데스크톱 앱(창·트레이·팝업)은 별도 고려가 필요하다.

**변경 없이 가능한가: 해당 없음**(현재 코드 없음). 구조 결정이 필요하다.

**개선안(제안, 사용자 결정 PB-D-03)**

1. 공유 단위를 나눈다.
   - 디자인 무관(게이트 전 문서화 가능, 구현은 해당 앱 착수 때): OpenAPI에서 생성한 API 클라이언트·타입, 도메인 표시 규칙(오류 코드→메시지, ResourceRef→라우트), i18n 리소스.
   - 디자인 기반(게이트 대상): 디자인 토큰(Figma 변수), 공통 React 컴포넌트, 레이아웃.
   - 플랫폼 어댑터: 인증(웹=쿠키 BFF, 데스크톱=네이티브 토큰 IPC), 알림 표시, 저장소, 창 관리. 인터페이스만 공유하고 구현은 앱별로 둔다.
2. 저장소 구조 안: (a) 프론트 모노레포(웹 앱, 데스크톱 앱, 공유 패키지), (b) 앱별 저장소 + 공유 패키지 저장소(GitHub Packages, ADR 022). 프론트 계정은 ggyaal. **권장(후보): (a)** — 지금은 코드가 없고 사람이 적어 버전 동기화 비용이 적은 쪽이 낫다. 확정은 사용자 결정이며, platform-web 생성 시점(D-V41-08)과 같이 정해야 한다.
3. 데스크톱 전용 화면(알림 팝업, 트레이 메뉴, 위젯)을 Common Design System에 둘지, Project-B 전용 Figma 프레임으로 둘지 사용자에게 확인한다(미확인).

## 3. 변경 필요 항목 정리 (제안)

| 대상 | 변경 | 종류 | 승인 | 선행 |
|---|---|---|---|---|
| auth-service | 데스크톱 공개 클라이언트(PKCE, `none`), redirect 규칙, 공개 클라이언트 Refresh Token 정책, 세션 기기 메타데이터 | 인증/보안 정책 변경 | **필요** | PB-D-02·PB-D-04, PoC 결과 |
| DECISIONS.md | "웹 우선" → "웹·데스크톱 동등" 결정 기록 | 아키텍처 원칙 | **기록 완료(ADR 049, 2026-12-09). 수동 승인 대상** | PB-D-01 확정 |
| SECURITY.md | 데스크톱 공개 클라이언트·토큰 보관 원칙 추가 | 정책 문서 | **필요** | B2 설계 |
| web-bff | 쿠키·CSRF 경로와 분리된 Bearer 경로, Bearer 경로 SSE 중계, 클라이언트 중립 조합 OpenAPI, ARCHITECTURE·SERVICE_OWNERSHIP 책임 문구 갱신 | 서비스 책임 확장 | 방향 확정(PB-D-02, 2026-12-09). 계약은 리뷰 후 병합 | B2 계약 |
| notification-service | SSE 상한 기준 변경, 알림 `target` 선택 필드, 읽음 변경 이벤트 | 설정·하위 호환 계약 확장 | 계약 리뷰(승인 불필요 범위로 보임. 확인 필요) | — |
| 접속·활동 상태 | 소유 서비스·저장소·동의 모델 | 데이터 소유권 | **필요** | PB-D-05·PB-D-06 |
| 프론트 공유 구조 | 모노레포 또는 공유 패키지 | 저장소 구조 | **필요** | PB-D-03, Figma 게이트 |
| infrastructure | 데스크톱이 쓰는 web-bff Bearer 경로 노출, 실제 Nginx·Cloudflare 설정 확인 | 운영 | 운영 변경 시 필요 | PB-D-02 확정 |

## 4. 이번 검토에서 확인하지 못한 것

- 현재 사용 중인 SAS 버전에서 (1) 공개 클라이언트 Refresh Token 발급 여부, (2) loopback IP의 임의 포트 허용 여부, (3) 커스텀 스킴 redirect 등록 가능 여부. PoC에서 확인한다.
- 운영 Nginx·Cloudflare 라우팅. infrastructure main(`f6d6f7e`)에서 Nginx 설정 파일을 찾지 못했다. 도메인 서비스가 외부에 노출되는지 미확인이다.
- notification-service 운영 SSE 상한 실제 설정값(문서 100, 코드 기본 32).
- challenge-service·reward-service의 Resource Server 클라이언트 검사 방식. 이번에는 auth·web-bff·notification·user만 읽었다.
- 데스크톱 웹뷰의 정확한 origin 값(Tauri·Electron 버전·OS별). PR #44 PoC 범위다.
- Common Design System에 데스크톱 전용 컴포넌트가 있는지. 게이트 정책상 Figma를 열지 않았다.
