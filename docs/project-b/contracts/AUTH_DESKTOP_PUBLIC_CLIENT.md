# (1) auth-service 데스크톱 공개 클라이언트 — 계약 초안

- 상태: B2 계약 초안. 사용자 결정 D-B2-05·06·07·08 확정(2026-12-09)을 반영했다([README 결정 표](README.md#사용자-결정-2026-12-09)). **설계 문서만 작성했다. 서비스 코드는 바꾸지 않았다.**
- **구현 승인 조건:** 이 문서의 방향(공개 클라이언트 도입, SAS 확장 지점을 이용한 Refresh Token 발급)은 확정됐다. auth-service 코드 변경(§4)은 별도 PR로 진행한다. 그 PR은 독립 보안 리뷰와 병합 승인을 다시 받는다. 이 문서의 확정은 그 PR의 병합 승인을 대신하지 않는다.
- 근거: PR #45 `docs/project-b/ARCHITECTURE_IMPACT.md` A-1·A-6·A-7, `ROADMAP.md` B2·RB-1·PB-D-04
- 기준 커밋: auth-service origin/main `f341322`. 경로는 `auth-service:<파일>:<라인>`으로 적는다. `oauth/`는 `src/main/kotlin/com/github/teamjegl/auth/oauth/`의 줄임이다.
- 전제(사용자 결정 2026-12-09): 인증 서버는 Spring Authorization Server(SAS)를 유지한다(D-V41-01). 웹과 데스크톱은 동등한 클라이언트다. 데스크톱 앱은 web-bff의 Bearer 경로로 API에 들어온다([WEB_BFF_BEARER_ENTRY](WEB_BFF_BEARER_ENTRY.md)).

## 1. 현재 SAS 버전과 지원 여부 (확인 결과)

### 1.1 버전

| 항목 | 값 | 근거 |
|---|---|---|
| Spring Boot | 4.2.0 | auth-service:`build.gradle.kts:4` |
| SAS 의존성 | `spring-boot-starter-security-oauth2-authorization-server`(Boot BOM 관리) | auth-service:`build.gradle.kts:31` |
| 해석된 SAS 아티팩트 | `org.springframework.security:spring-security-oauth2-authorization-server:7.2.0` | Boot 4.2.0 BOM의 `<spring-security.version>7.2.0`, 로컬 Gradle 캐시의 `spring-security-oauth2-authorization-server-7.2.0.jar` |

SAS는 Spring Security 7부터 Spring Security 본체에 합쳐졌다. 그래서 아티팩트 좌표가 `org.springframework.security`이고, 버전은 Spring Security와 같은 7.2.0이다. 저장소에 의존성 잠금 파일은 없다. 위 값은 Boot BOM과 로컬 캐시로 확인했다. CI가 해석하는 실제 버전은 **미확인**이다. 다만 BOM이 고정 버전이라 같을 것으로 본다.

### 1.2 판정

7.2.0 jar의 클래스를 `javap -c`로 역어셈블해 확인했다. 소스 jar는 캐시에 없었다. 아래 "오프셋"은 바이트코드 오프셋이다.

| 질문 | 판정 | 근거 (7.2.0 바이트코드) |
|---|---|---|
| **loopback 임의 포트 허용** | **지원(기본 동작)** | `OAuth2AuthorizationCodeRequestAuthenticationValidator.validateRedirectUri`: 요청 redirect의 host가 loopback이면(오프셋 95–101) 등록된 각 URI의 포트를 요청 포트로 바꾼 뒤 문자열 비교한다(오프셋 163–197). loopback이 아니면 등록 목록 정확 일치다(오프셋 104–114) |
| loopback 판정 범위 | `127.0.0.0/8`(4옥텟 숫자, 첫 옥텟 127), `[::1]`, `[0:0:0:0:0:0:0:1]`. **`localhost`는 loopback으로 보지 않는다**(정확 일치만) | 같은 클래스 `isLoopbackAddress`(문자열 상수 `[0:0:0:0:0:0:0:1]`, `[::1]`, `bipush 127`) |
| 토큰 교환 시 redirect 일치 | 인가 요청에 쓴 redirect_uri와 정확히 같아야 한다. 같은 포트를 쓰면 문제없다 | `OAuth2AuthorizationCodeAuthenticationProvider` 문자열 "redirect_uri does not match"(오프셋 279) |
| **공개 클라이언트(`none`) Refresh Token 발급** | **기본 거부** | `OAuth2RefreshTokenGenerator.generate`: `isPublicClientForAuthorizationCodeGrant`가 참이면 `null`을 반환한다(오프셋 17–25). 이 판정은 grant가 `authorization_code`이고 클라이언트 인증 방식이 `NONE`인지 본다(오프셋 14–64). 발급자(`OAuth2AuthorizationCodeAuthenticationProvider`, 오프셋 657–704)는 `null`이면 Refresh Token 없이 응답한다 |
| **공개 클라이언트의 `refresh_token` grant 요청** | **기본 거부(클라이언트 인증 단계)** | `PublicClientAuthenticationConverter.convert`는 `OAuth2EndpointUtils.matchesPkceTokenRequest`(= `authorization_code` grant + `code_verifier`)일 때만 동작한다(오프셋 1–8). `PublicClientAuthenticationProvider`는 `CodeVerifierAuthenticator.authenticateRequired`를 호출하고, 이는 code grant가 아니면 실패한다(`authenticate` 오프셋 5–13). 결과적으로 `client_id`만 보낸 refresh 요청은 인증된 클라이언트가 없어 거부된다 |
| 공개 클라이언트의 `/oauth2/revoke` | **기본 거부(같은 이유)** | 위 변환기가 토큰 폐기 요청을 매칭하지 않는다 |
| DPoP로 묶인 공개 클라이언트 refresh | 확장 지점 존재 | `OAuth2RefreshTokenAuthenticationProvider`는 DPoP 증명이 있고 클라이언트 인증 방식이 `NONE`이면 Access Token의 `cnf` 공개 키와 증명 키를 대조한다(오프셋 307–374). 이 분기는 위 두 기본 거부를 해결하는 커스터마이징이 있어야 도달한다 |
| 커스텀 스킴 redirect | 등록 URI 정확 일치로 처리된다(검증기 논리상 가능) | 위 비-loopback 분기. 데스크톱 OS·브라우저에서 끝까지 동작하는지는 **미확인**(B1 PoC) |

**결론.**
- loopback 임의 포트: SAS 7.2.0 기본 기능으로 된다. 등록 URI는 `http://127.0.0.1/desktop/callback`처럼 포트 없이 둔다.
- 공개 클라이언트 Refresh Token: 기본값으로는 안 된다. 발급(토큰 생성기)과 사용(클라이언트 인증) 두 곳 모두 SAS 공개 확장 지점으로 바꿔야 한다(§4). 프로토콜을 직접 구현하지는 않는다. `OAuth2TokenGenerator`, `clientAuthentication().authenticationConverter()/authenticationProvider()`를 교체·추가한다. 이 방향은 D-B2-05로 확정됐다(2026-12-09). **클라이언트 인증 규칙을 바꾸는 일**이므로 구현 PR은 보안 리뷰와 병합 승인을 다시 받는다.

## 2. 클라이언트 등록 계약

| 항목 | 값 (D-B2-05·07 확정, 2026-12-09) | 비고 |
|---|---|---|
| `clientId` | `desktop-app` (가칭) | 정식 이름은 PB-D-10 뒤 확정. 플랫폼 구분은 이 값으로 한다 |
| 클라이언트 유형 | `PUBLIC_NATIVE` (신규) | 기존 항목은 `CONFIDENTIAL`로 간주 |
| `clientAuthenticationMethod` | `none` | 비밀·개인 키를 앱에 넣지 않는다(RFC 8252 8.4) |
| `requireProofKey` | `true`, `code_challenge_method=S256`만 | SAS 7.2.0 검증기는 `S256`만 받는다(`OAuth2AuthorizationCodeRequestAuthenticationValidator`, 상수 `S256`). `plain` 경로 없음 |
| grant | `authorization_code`, `refresh_token` | `client_credentials` 금지 |
| redirect URI | `http://127.0.0.1/desktop/callback`, `http://[::1]/desktop/callback` | 포트 없이 등록한다. 실행 시 임의 포트로 연다(RFC 8252 7.3). `localhost` 금지(정확 일치만 되고 DNS 위험, RFC 8252 8.3). 커스텀 스킴은 PoC 결과 뒤 추가 여부 결정 |
| 사용자 scope | `openid`, `auth.session:manage`, `user.profile:read`, `user.profile:write`, `notification:read`, `notification:write`, `bff.desktop:access`(신규) | 최소 목록. 관리자·서비스 scope 없음(A-7). 기능 확장 시 같은 계약 개정으로 추가 |
| `offline_access` | 요구하지 않음 | SAS는 grant 유형으로 Refresh Token을 정한다. 현재 web-bff도 같은 방식 |
| 로그아웃 후 이동 URI | 없음 | 데스크톱 로그아웃은 `/oauth2/revoke` + 로컬 삭제(§5) |
| 로그인 UI | 시스템 브라우저 | 내장 웹뷰 로그인 금지(RFC 8252 8.12) |

신규 scope `bff.desktop:access`(audience `web-bff`)는 web-bff Bearer 경로의 진입 권한이다. 상세는 [WEB_BFF_BEARER_ENTRY §3](WEB_BFF_BEARER_ENTRY.md#3-토큰-검증)에 있다.

## 3. Refresh Token 정책

| 항목 | 웹(web-bff, 현행) | 데스크톱(D-B2-06 확정, 2026-12-09) | 근거·결정 |
|---|---|---|---|
| Access Token 수명 | 15분 | 15분(같음) | `oauth/OAuthConfiguration.kt:201` |
| Refresh Token 회전 | 재사용 금지(회전) | 같음 | `:203`, `oauth/RefreshRotation.kt:187-201` |
| 재사용 감지 | 옛 토큰을 쓰면 해당 authorization 삭제 | 같음 | `oauth/RefreshRotation.kt:195-198` |
| 유휴 수명 | 30일. 회전할 때마다 새 만료 | 30일(같음). 단 아래 절대 수명 상한을 넘지 않는다 | `:202`. 트레이 상주 중 15분마다 갱신하므로 사용 중에는 끊기지 않는다 |
| 절대 수명 | 없음(회전마다 연장) | **90일**. 넘으면 다시 로그인 | PB-D-04 확정(2026-12-09). 분실 기기 위험 대비. 기준 시각은 최초 세션 시작 = 인가 코드 발급 시각(`authorization_code_issued_at`) |
| **Refresh Token 만료 계산** | `발급 시각 + 30일` | **`min(발급 시각 + 30일, 최초 세션 시작 + 90일)`**. code 교환 때 최초 발급과 매 회전 발급에 모두 적용한다 | 만료 시각 자체를 상한으로 잘라야 한다. 그래야 90일이 지난 뒤에는 SAS 기본 검사(`refresh_token is not active`)로 갱신이 거부되고, 세션 목록(`refresh_token_expires_at > now`, `oauth/LoginSessions.kt:142-145`)에서도 빠진다. 거부만 하고 만료를 그대로 두면 90일 뒤에도 최대 30일간 갱신할 수 없는 세션이 목록에 남는다 |
| 원격 폐기 | 세션 폐기 시 refresh 차단 | 같음. Access Token과 열린 SSE는 최대 15분 남는다 | `oauth/LoginSessions.kt:64-130`, A-3 |
| 발신자 제한(DPoP, RFC 9449) | 없음 | **1단계 미적용, 2단계 후보** | 아래 참고 |

**DPoP를 1단계에 넣지 않는 이유.** DPoP로 묶인 Access Token은 web-bff를 지나 하위 서비스(user·notification)로도 전달된다. 그러면 하위 Resource Server가 `cnf`를 어떻게 다루는지(무시인지 거부인지)가 문제가 된다. 이 동작은 **미확인**이다. 1단계 보호 수단은 회전, 재사용 감지, 절대 수명, OS 보안 저장소 보관(A-1 개선안 3)으로 한다. DPoP는 B1 PoC에서 데스크톱 측 키 보관과 하위 서비스 영향을 확인한 뒤 정한다.

**토큰 보관(클라이언트 의무).** Refresh Token은 네이티브 계층이 OS 보안 저장소(Windows Credential Manager, macOS Keychain, Linux Secret Service)에 둔다. 웹뷰로 토큰을 넘기지 않는다. 이 의무는 SECURITY.md "데스크톱 공개 클라이언트" 절로 승격한다(D-B2-05 확정에 따른 문서 반영, R-0).

## 4. auth-service 변경 범위 (B3 구현 대상)

아래 변경은 별도 auth-service PR로 구현한다. 그 PR은 독립 보안 리뷰와 병합 승인을 다시 받는다(D-B2-05 조건).

| # | 대상 | 현재 | 변경 | 근거 |
|---|---|---|---|---|
| C-1 | `OAuthPolicy.Client` | `jwksUri` 필수, `redirectUri` 단일 | `type: CONFIDENTIAL\|PUBLIC_NATIVE` 추가. 공개 유형은 `jwksUri` 금지, `redirectUris: List<URI>` 허용 | `oauth/OAuthConfiguration.kt:55-69` |
| C-2 | redirect 등록 규칙 | `redirectUri`는 `web-bff`만 | 유형별 규칙: `CONFIDENTIAL`은 기존 HTTPS 1개. `PUBLIC_NATIVE`는 `http` + host `127.0.0.1`·`[::1]` + 포트 없음 + 쿼리·프래그먼트 없음만 허용 | `:184-185` |
| C-3 | 클라이언트 인증 방식 | 모두 `PRIVATE_KEY_JWT` | 유형에 따라 `NONE` | `:190-197` |
| C-4 | Discovery | `token_endpoint_auth_methods_supported`를 `private_key_jwt`로 제한 | `none` 추가 | `:90-91` |
| C-5 | Refresh Token 발급 | SAS 기본 `OAuth2RefreshTokenGenerator`(공개 클라이언트 거부, §1.2). 만료는 `발급 + refreshTokenTimeToLive`(바이트코드 오프셋 34–50) | 위임형 생성기: `PUBLIC_NATIVE`로 등록된 클라이언트에만 발급을 허용한다. 만료는 `min(now + 30일, 세션 시작 + 90일)`이다. 세션 시작은 code 교환이면 현재 authorization의 인가 코드 발급 시각이고, 회전이면 `OAuth2TokenContext.authorization`의 인가 코드 발급 시각이다. 세션 시작을 알 수 없거나 계산한 만료가 `now` 이하이면 발급하지 않고 `invalid_grant`로 끝낸다(fail closed). 기밀 클라이언트는 기본 생성기에 맡긴다(웹 동작 불변) | SAS 확장 지점 `OAuth2TokenGenerator` |
| C-6 | 공개 클라이언트 refresh·revoke 인증 | 변환기가 PKCE code 요청만 매칭 | `grant_type=refresh_token`·`/oauth2/revoke` 요청에서 `client_id` 하나만 있고 비밀·assertion이 없으며 그 클라이언트가 `PUBLIC_NATIVE`일 때 `NONE` 인증 토큰을 만드는 변환기·제공자 추가. **인증된(`isAuthenticated=true`) 클라이언트 토큰을 만들어야 회전 래퍼가 동작한다** | `oauth/RefreshRotation.kt:141`, `:153`(미인증이면 회전 검사를 건너뛰고 위임) |
| C-7 | 절대 수명 경계 | 없음 | 1차 통제는 C-5의 만료 상한이다. 방어선을 하나 더 둔다. 회전 래퍼(`rotate`) 안에서 `now >= authorization_code_issued_at + 90일`이면 `invalid_grant`로 끝낸다. 경계 시각 정각은 거부한다 | `oauth/RefreshRotation.kt:187-201` |
| C-8 | scope·audience 표 | `bff.desktop:access` 없음 | `userAudiences`에 `"bff.desktop:access" to "web-bff"` 추가. `serviceScopes["web-bff"]`에 `auth.account.summary:read`(→ auth-service)와 `reward.summary:read`(→ reward-service) 추가(D-B2-09, `/me`용). 데스크톱 클라이언트에는 `auth.account:read`·`reward:read`를 등록하지 않는다 | `:287-305` |
| C-9 | 세션 기기 메타데이터 | 없음 | §6 | `oauth/LoginSessions.kt:13-19` |
| C-10 | 가입 API | `web-bff` 서비스 토큰만 | **변경 없음**(데스크톱은 시스템 브라우저의 웹 가입 화면 사용) | `:146-149` |
| C-11 | OP 세션 쿠키 | `secure`, `http-only`, `same-site: lax` | 변경 없음. 시스템 브라우저 최상위 탐색이라 영향 없을 것으로 본다(PoC 확인) | `src/main/resources/application.yml:1-7` |

설정 예시(제안, 운영값 아님):

```yaml
auth:
  oauth:
    clients:
      - id: desktop-app
        type: PUBLIC_NATIVE
        redirect-uris:
          - http://127.0.0.1/desktop/callback
          - http://[::1]/desktop/callback
        user-scopes: [openid, auth.session:manage, user.profile:read, user.profile:write,
                      notification:read, notification:write, bff.desktop:access]
        refresh-absolute-lifetime: P90D   # PB-D-04 확정값(2026-12-09)
```

**테스트(구현 시 TDD 대상).** 아래는 `Phase04Test` 계열 통합 테스트에 추가할 시나리오다.
1. 임의 포트 loopback redirect가 허용된다. `localhost`와 비-loopback의 포트 변형은 거부된다.
2. 공개 클라이언트가 PKCE 없이 요청하거나 `plain`으로 요청하면 거부된다.
3. 공개 클라이언트가 code 교환으로 Refresh Token을 받는다. 같은 흐름에서 기밀 클라이언트의 동작은 바뀌지 않는다.
4. 공개 클라이언트 refresh가 회전되고, 옛 토큰을 재사용하면 패밀리가 폐기된다.
5. 절대 수명 경계: (a) 세션 시작 + 89일에 회전하면 새 Refresh Token 만료가 `세션 시작 + 90일`로 잘린다(30일 연장 아님). (b) `세션 시작 + 90일` 정각과 그 뒤의 refresh는 `invalid_grant`다. (c) 그 시각 이후 세션 목록(`GET /api/v1/sessions`)에 그 세션이 나타나지 않는다. (d) 90일 이전 마지막 회전 직후에는 목록에 나타난다. (e) 기밀 클라이언트(`web-bff`) 만료 계산은 그대로다(시계 고정 테스트).
6. `client_id`를 다른 공개 클라이언트로 바꾼 refresh·revoke는 실패한다.
7. 기밀 클라이언트(`web-bff`)가 `client_id`만으로 refresh하면 거부된다(기밀 클라이언트 인증 우회 방지).
8. 인가 요청 파라미터 저장 금지·형식 검증(D-B2-08, §6.2). 다음 두 시점 모두에서 authorization 행 전체(`attributes` 직렬화 값 포함)를 확인한다. 시점 ①은 인가 코드 발급 직후(토큰 교환 전), 시점 ②는 토큰 교환 후다. 세션 목록 응답도 확인한다.
   - (a) `device_name`, 기타 허용 목록 밖 파라미터는 어디에도 남지 않는다.
   - (b) 형식이 틀린 `device_os`(목록 밖 값, 대문자 혼용, 17자 이상), 형식이 틀린 `app_version`(§6.2의 SemVer 반례 전체, 33자 이상, 비 ASCII·제어문자), 같은 파라미터 중복은 두 시점 모두에 남지 않는다. 로그인은 계속되고 해당 필드는 `null`로 응답한다.
   - (c) 형식이 맞는 값은 두 시점에서 같은 정규화 값이고, 세션 목록에 `osFamily`·`appVersion`으로 보인다.

## 5. 로그아웃

- 데스크톱: 다음 순서로 한다. (1) `/oauth2/revoke`로 Refresh Token을 폐기한다(C-6 필요). (2) OS 저장소에서 토큰을 지운다. (3) 열린 SSE를 닫는다.
- 로그아웃 후 이동 URI는 HTTPS만 허용된다(`oauth/OAuthConfiguration.kt:212-215`). 그래서 OIDC RP-Initiated Logout으로 데스크톱에 돌아올 수 없다. 이 규칙은 바꾸지 않는다.
- 시스템 브라우저에 남은 OP 세션 쿠키는 정리하지 않는다. 같은 브라우저의 웹 SSO 세션이기 때문이다. "이 기기의 모든 로그인 정리"가 필요하면 세션 목록 API로 해당 세션을 폐기한다. OP 브라우저 세션까지 끊을지는 **미확인**(UX 결정, B4)이다.

## 6. 기기 식별·세션 목록 표시 필드

### 6.1 현재

| 사실 | 근거 |
|---|---|
| 구현 응답은 `sessionId`, `current`, `clientId`, `createdAt`, `lastActiveAt`뿐 | `oauth/LoginSessions.kt:13-19` |
| 계약 초안에는 선택 필드 `userAgentSummary`(≤200자)가 있으나 구현에 없다 | `contracts/common-platform/v0.1.0-draft/auth-service/openapi/auth-service.openapi.yaml:486-492` |
| `lastActiveAt`은 토큰 발급 시각이다 | `oauth/LoginSessions.kt:141` |
| 목록은 Refresh Token 만료가 남은 세션만 보인다 | `oauth/LoginSessions.kt:142-145` — **공개 클라이언트에 Refresh Token이 없으면 데스크톱 세션이 목록에 아예 나타나지 않는다.** C-5가 필요한 또 하나의 이유다 |

### 6.2 추가 필드 (모두 선택, 하위 호환) — D-B2-08 확정(2026-12-09)

| 필드 | 형식 | 출처 | 신뢰 수준 |
|---|---|---|---|
| `platform` | enum `WEB` \| `DESKTOP` (확장 가능) | 서버가 `clientId` → 플랫폼 표로 결정 | 신뢰(서버 결정) |
| `osFamily` | enum `WINDOWS` \| `MACOS` \| `LINUX` \| `OTHER`, 없으면 `null` | 클라이언트 자기 신고 | 신뢰 안 함 |
| `appVersion` | string, SemVer 형식, ≤32자, 없으면 `null` | 클라이언트 자기 신고 | 신뢰 안 함 |

- **`deviceName`은 저장하지 않고 계약에 두지 않는다**(D-B2-08). 사용자가 정한 기기 이름은 개인정보가 될 수 있어서다. 세션은 `platform`·`osFamily`·`appVersion`과 기존 `createdAt`·`lastActiveAt`으로 구분해 표시한다.
- 전달 방법: 인가 요청의 추가 파라미터 `device_os`, `app_version`으로 받는다. 허용 형식(검증 규칙)은 다음과 같다.
  - `device_os`: `windows`, `macos`, `linux`, `other` 중 하나, 소문자 ASCII, 최대 16자. 응답 `osFamily`는 대문자 enum으로 바꿔 쓴다.
  - `app_version`: [SemVer 2.0.0](https://semver.org/spec/v2.0.0.html) 문자열 전체와 일치해야 한다. ASCII만 허용하며 최대 32자다. 공백 제거 등 보정 없이 검증한다.
    - 코어는 `MAJOR.MINOR.PATCH`다. 각 부분은 ASCII 숫자만 쓰며, `0` 이외에는 선행 0을 허용하지 않는다.
    - 선택적 프리릴리스(`-` 뒤)와 빌드 메타데이터(`+` 뒤)는 각각 점으로 구분한 하나 이상의 비어 있지 않은 식별자로 구성한다. 둘 다 있으면 프리릴리스가 먼저다. 각 식별자는 ASCII 영문자·숫자·하이픈만 허용한다.
    - 숫자로만 구성된 프리릴리스 식별자는 `0` 이외에 선행 0을 허용하지 않는다. 빌드 식별자에는 이 제한이 없다. 예를 들어 `1.2.3-0.01a+001`은 유효하다.
    - 거부 예: `01.2.3`, `v1.2.3`, `1.2`, `1.2.3-`, `1.2.3-01`, `1.2.3-a..b`, `1.2.3+`, `1.2.3+foo.`, `1.2.3+a_b`.
  - 각 파라미터는 한 번만 허용한다. 중복되면 그 파라미터를 버린다.
- **검증 시점 — SAS가 attributes에 처음 저장하기 전.** SAS는 인가 요청의 추가 파라미터를 `OAuth2AuthorizationRequest.additionalParameters`에 담는다. 이 값은 authorization 행의 `attributes` 컬럼에 직렬화돼 남는다. 그래서 "새 컬럼에 옮기지 않는 것"만으로는 저장 금지가 지켜지지 않는다. auth-service는 인가 엔드포인트 요청 변환 단계(`authorizationEndpoint`의 `authorizationRequestConverters` 확장 지점)에서 한 번에 두 가지를 한다. (1) 허용 목록(`device_os`, `app_version`) 밖의 비표준 추가 파라미터를 제거한다. (2) 허용된 두 값의 형식·길이를 위 규칙으로 검증해 틀린 값을 제거한다. 이 단계는 인증 객체가 만들어지기 전이다. 그래서 인가 코드 발급 때 저장되는 첫 authorization 행에도 검증을 통과한 값만 들어간다(테스트 8 시점 ①). 형식이 틀려도 로그인은 막지 않는다. 표준 OAuth 파라미터(`state`, `nonce`, `prompt` 등)는 건드리지 않는다. code 교환 뒤 `AuthorizationPersistence.save`(`oauth/RefreshRotation.kt:62-118`)가 이 값을 새 컬럼에 옮길 때 같은 규칙으로 한 번 더 검증한다(방어선). 실패하면 `null`로 저장한다.
- 스키마: `oauth2_authorization`에 `device_os varchar(16)`, `app_version varchar(32)`를 추가한다. 모두 nullable이다. 새 Flyway 마이그레이션 `V7__session_device.sql`.
- 개인정보: 기기 이름·호스트 이름·IP·전체 User-Agent는 저장하지 않는다(SECURITY.md:12 최소 수집). 보존 기간은 authorization 행과 같다(행 정리 정책 Q-36에 따름. 미결정).
- 웹: 웹 세션은 `platform=WEB`만 채운다. `userAgentSummary`는 이번 범위 밖이다. 초안 필드는 그대로 둔다.
- 보안: 자기 신고 필드를 위험 판단·권한 결정에 쓰지 않는다. 화면에서는 "앱이 보고한 값"으로 표시한다.

## 7. 하위 호환성

| 변경 | 영향 | 판정 |
|---|---|---|
| 신규 클라이언트 등록, 유형 필드 추가 | 기존 클라이언트 설정은 `type` 기본값(`CONFIDENTIAL`)으로 그대로 동작 | 호환 |
| Discovery `token_endpoint_auth_methods_supported`에 `none` 추가 | 목록 확장. web-bff는 등록된 방식(`private_key_jwt`)을 명시적으로 쓴다(web-bff:`OidcClientConfiguration.kt:60`) | 호환 |
| 공개 클라이언트용 refresh·revoke 인증 경로 추가 | 기밀 클라이언트 요청은 기존 변환기가 먼저 처리. 테스트 7로 고정 | 호환(테스트 조건) |
| 세션 응답 선택 필드 추가 | CONVENTIONS §5 "필드 추가는 같은 메이저". 단 초안 `Session` 스키마가 `additionalProperties: false`라 생산자 계약 테스트 기대값을 갱신해야 한다 | 호환(계약 minor) |
| DB 컬럼 추가(nullable) | 롤백 시 이전 버전은 새 컬럼을 무시한다 | 호환 |
| 절대 수명 도입 | 데스크톱 클라이언트에만 적용. 웹은 그대로 | 호환 |

## 8. 보안 영향

- **새 공격면**: 비밀 없는 클라이언트가 Refresh Token을 가진다. Refresh Token이 유출되면 회전·재사용 감지 전까지 사용할 수 있다. 대책은 회전·재사용 감지(기존), 절대 수명(신규), OS 보안 저장소(클라이언트 의무), 세션 목록에서의 원격 폐기다. 2단계에서 DPoP를 검토한다.
- **인가 코드 가로채기**: PKCE S256 필수와 loopback IP 리터럴로 막는다. 같은 기기의 다른 프로세스가 포트를 가로채는 위험은 PKCE가 막는다(RFC 8252 8.1).
- **클라이언트 사칭**: 공개 클라이언트 ID는 비밀이 아니다. 다른 앱이 `desktop-app`을 사칭해 사용자를 시스템 브라우저 로그인으로 유도할 수 있다. redirect가 loopback으로 제한돼 있어 코드는 그 기기 안에서만 받을 수 있다. 사용자 동의 화면 표시 여부는 **미확인**(현재 동의 화면 설정 없음, B4에서 결정).
- **기밀 클라이언트 인증 약화 위험**: C-6 변환기가 `web-bff` 같은 기밀 클라이언트에도 `NONE`을 허용하면 큰 결함이 된다. 등록 유형으로 엄격히 거르고 테스트 7로 고정한다.
- **scope 최소화**: 데스크톱 토큰에는 관리자·서비스 scope를 주지 않는다. 가입 scope도 주지 않는다.

## 9. 수동 승인 필요 여부

| 항목 | 승인 | 이유 |
|---|---|---|
| 공개 클라이언트 유형과 `NONE` 인증 도입(C-1~C-6) | 방향 **확정(2026-12-09, D-B2-05)**. 구현 PR의 보안 리뷰·병합 승인은 **별도 필요** | 인증/보안 정책 변경(common-platfom/AGENTS "사용자 승인 필요") |
| 데스크톱 절대 수명 값(C-7) | **확정(2026-12-09, D-B2-06)**: 90일 | PB-D-04 |
| 신규 audience `web-bff`·scope `bff.desktop:access`, web-bff service scope 2개(C-8) | **확정(2026-12-09, D-B2-07·09)**. auth-service scope 변경이므로 구현 PR은 `policies/global-instructions.md:64-69`에 따라 **병합 전 사용자 수동 승인** | 서비스 책임 확장(web-bff 진입)과 묶임 |
| 세션 기기 메타데이터(§6) | **확정(2026-12-09, D-B2-08)**: `osFamily`·`appVersion`만, `deviceName` 제외 | 개인정보 최소화 |
| SECURITY.md·DECISIONS.md "데스크톱 공개 클라이언트" 절 | 결정 확정. 문서 반영 PR(R-0) 리뷰 필요 | 정책 문서 |
| DPoP 도입 | 이번 범위 아님 | 2단계 |

## 10. 미확인

- CI에서 해석되는 SAS 버전(잠금 파일 없음. Boot BOM 기준 7.2.0으로 판단).
- 하위 Resource Server(user·notification, Spring Security 7.2)가 `cnf` 클레임이 있는 Bearer JWT를 받는 동작(DPoP 2단계 판단 근거).
- 커스텀 스킴 redirect의 OS별 실제 동작(Tauri·Electron, B1 PoC).
- OP 동의 화면 필요 여부.
- 시스템 브라우저 로그인에서 OP 세션 쿠키(`SameSite=Lax`) 동작(B1 PoC).
