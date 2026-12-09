# (2) web-bff Bearer 진입 경로 — 계약 초안

- 상태: B2 계약 초안. 사용자 결정 D-B2-02·07 확정(2026-12-09)을 반영했다([README 결정 표](README.md#사용자-결정-2026-12-09)). **설계 문서만 작성했다. 서비스 코드는 바꾸지 않았다.**
- 확정(2026-12-09, D-B2-07): web-bff용 audience `web-bff`와 scope `bff.desktop:access`를 추가한다. web-bff는 웹 세션에 더해 **데스크톱 진입점 책임**까지 맡는다. web-bff·auth-service 코드 변경은 별도 PR에서 리뷰와 병합 승인을 받는다.
- 근거: PR #45 `ARCHITECTURE_IMPACT.md` A-2·A-3, `ROADMAP.md` PB-D-02. 사용자 결정(2026-12-09): 데스크톱 API 진입은 web-bff의 Bearer 경로로 하고, 쿠키·CSRF 경로와 분리한다.
- 기준 커밋: web-bff origin/main `5dd7962`. 경로의 `bff/`는 `src/main/kotlin/com/github/teamjegl/bff/`의 줄임이다.
- OpenAPI 변경 초안: [web-bff-desktop.openapi.draft.yaml](web-bff-desktop.openapi.draft.yaml)

## 1. 현재 구조 (근거)

| 사실 | 근거 |
|---|---|
| 보안 필터 체인은 하나이고 `securityMatcher`가 없다(모든 요청에 적용) | web-bff:`bff/SessionSecurity.kt:49-117` |
| 이 체인에 `SessionBoundary` 필터가 붙는다. 상태 변경 요청은 `Origin`이 설정된 브라우저 origin과 같아야 하고(없으면 `Sec-Fetch-Site: same-origin`), `X-CSRF-Token`이 있어야 한다 | `bff/SessionSecurity.kt:62`, `:155-157`, `:169-171`, `:175-177` |
| 허용 경로는 `/api/v1/session`, `/api/v1/auth/login`, `/api/v1/auth/callback`(공개)과 세션 토큰 요청(인증)뿐이다. 나머지는 `denyAll` | `bff/SessionSecurity.kt:63-70` |
| CSRF 저장소는 HTTP 세션, CORS는 꺼져 있다 | `bff/SessionSecurity.kt:60`, `:72`, `:75-77` |
| 세션 쿠키 `__Host-session`(Secure, HttpOnly, SameSite=Lax)이다. 세션 추적은 쿠키만 쓴다 | `bff/SessionSecurity.kt:33-40`, `src/main/resources/application.yml:7-10` |
| 사용자 토큰 검증: 서명(issuer JWKS), iss, `sub` UUID v7, `aud` ∋ 설정값, `client_id == web-bff`, `sid`, `roles`, `amr` | `bff/UserTokens.kt:32-65` |
| 프로필 중계는 세션의 `OAuth2AuthorizedClient`에서 토큰을 꺼내 하위로 보낸다. 만료 30초 전이나 하위 401이면 BFF가 갱신한다 | `bff/ProfileHttp.kt:50-119` |
| 하위 호출 함수가 `OAuth2AuthorizedClient`를 인자로 받는다(Access·Refresh Token을 응답 누출 검사에 씀) | `bff/ProfileDownstream.kt:33-52` |
| Resource Server 의존성이 없다 | web-bff:`build.gradle.kts:29-35` |
| 계약 원칙: "브라우저는 Bearer 토큰을 보내지도 받지도 않는다". `x-browser-facing` 문서에서 `platformOidc` 사용은 검증 실패다 | `contracts/common-platform/v0.1.0-draft/web-bff/BFF_INTERFACE.md:11`, `contracts/common-platform/v0.1.0-draft/tools/validate-contracts.mjs:394-409` |

## 2. 경로 접두사

**`/api/desktop/v1/`** (제안)

| 대안 | 판단 |
|---|---|
| `/api/desktop/v1/` | **권장.** 이 경로에 쿠키 체인이 끼어들 여지를 없앤다. 접두사 하나로 체인·Nginx·로그·속도 제한을 나눌 수 있다. 메이저 버전 위치는 CONVENTIONS §5의 `/api/v1/` 규칙을 따른다 |
| `/api/v1/` 같은 경로에서 `Authorization` 헤더 유무로 분기 | 비권장. 두 인증 방식이 한 체인·한 핸들러에 섞여 격리 요구와 맞지 않는다 |
| `/api/client/v1/`(플랫폼 중립 이름) | 보류. 다른 네이티브 클라이언트(모바일 등)는 현재 범위 밖이다. 생기면 `client_id` 허용 목록으로 같은 경로를 쓸지 그때 정한다 |

**경로 대응 규칙.** 웹 경로 `/api/v1/<X>` 중 클라이언트에 중립인 조합 API는 `/api/desktop/v1/<X>`에 쌍을 둔다. 요청·응답 스키마는 같게 하고 인증만 다르게 한다(웹·데스크톱 동등 원칙). D-B2-09의 `/me` 축소 응답은 §3.1에 정의한다. 다음 브라우저 전용 경로는 쌍을 두지 않는다: `/api/v1/session`, `/api/v1/auth/*`, `/api/v1/registrations`, `/api/v1/email-verifications`. 가입·이메일 인증은 시스템 브라우저 웹 화면으로 한다([AUTH_DESKTOP_PUBLIC_CLIENT §4 C-10](AUTH_DESKTOP_PUBLIC_CLIENT.md#4-auth-service-변경-범위-b3-구현-대상)).

## 3. 토큰 검증

데스크톱 요청의 `Authorization: Bearer <JWT>`를 아래 순서로 검증한다. 하나라도 실패하면 401 `BFF_TOKEN_INVALID`와 `WWW-Authenticate: Bearer error="invalid_token"`을 돌려준다. scope가 부족하면 403 `BFF_FORBIDDEN`과 `error="insufficient_scope"`를 돌려준다.

| # | 검사 | 값 | 비고 |
|---|---|---|---|
| V-1 | 서명 | RS256, issuer JWKS | `UserTokens`와 같은 JWKS(`bff/UserTokens.kt:32-36`) |
| V-2 | `iss` | `BFF_ISSUER` | `JwtValidators.createDefaultWithIssuer`(exp·nbf 포함, 기본 허용 오차 60초) |
| V-3 | `aud` | `web-bff` 포함 | 신규 audience. scope `bff.desktop:access` → audience `web-bff`(auth-service C-8). 하위 서비스용 토큰을 BFF 진입에 재사용하는 것을 막는다 |
| V-4 | `client_id` | 설정 허용 목록 `bff.desktop.client-ids`(기본 `[desktop-app]`). **`web-bff`는 넣을 수 없다**(설정 검증) | 웹 세션 토큰은 서버 밖으로 나가지 않지만 혹시 유출돼도 이 경로에서 쓸 수 없게 한다 |
| V-5 | `scope` | **진입 조건은 `bff.desktop:access` 하나뿐이다**(D-B2-09) | 사용자 토큰을 그대로 전달하는 operation(프로필·세션·알림)은 하위 서비스가 자기 scope(`user.profile:*`, `auth.session:manage`, `notification:*`)를 검사한다. 이 scope들은 데스크톱 토큰에 이미 있다. BFF가 서비스 토큰으로 가져오는 데이터(`/me`의 account·rewards)에는 사용자 scope가 필요 없다(§3.1). 데스크톱 토큰에는 `auth.account:read`·`reward:read`를 발급하지 않는다. 최종 권한 판단은 데이터 소유 서비스가 한다(PLATFORM_REQUIREMENTS.md:842) |
| V-6 | 사용자 클레임 | `sub` UUID v7, `sid` 비어 있지 않음, `roles`·`amr` 문자열 배열 | `bff/UserTokens.kt:48-65`와 같은 규칙. 서비스 토큰(`client_credentials`)은 `sub == client_id`라서 거부된다 |
| V-7 | 토큰 유형 헤더 `typ` | 검사하지 않음 | SAS가 Access Token에 `at+jwt`를 넣는지 **미확인**. 확인되면 추가 |

토큰 전달: 검증을 통과한 **같은 Access Token**을 하위 서비스에 `Authorization: Bearer`로 보낸다. 예외는 `/me`의 account·rewards다. 이 둘은 web-bff 서비스 토큰으로 가져온다(§3.1). 이 토큰의 `aud`에는 scope 매핑으로 하위 서비스(user-service 등)도 들어 있어 하위 검증을 통과한다. 웹 경로도 같은 방식으로 사용자 토큰을 전달한다(`bff/ProfileDownstream.kt:39-47`). 토큰 교환(RFC 8693)으로 audience를 줄이는 방식은 SAS 7.2.0에 `OAuth2TokenExchangeAuthenticationConverter`가 있어 가능성은 있다. 다만 공개 클라이언트·BFF 조합에서의 동작은 **미확인**이라 1단계에서는 쓰지 않는다.

갱신: BFF는 데스크톱 토큰을 갱신하지 않고 Refresh Token을 받지도 않는다. `/me` 조합 응답을 제외한 사용자 토큰 전달 operation에서 하위 서비스가 401을 주면 BFF도 401 `BFF_TOKEN_INVALID`를 준다. `/me`의 하위 401은 §3.1을 따른다. BFF가 401을 반환하면 데스크톱 네이티브 계층이 갱신 뒤 1회 재시도한다. 웹 경로의 "BFF가 갱신" 규칙(`bff/ProfileHttp.kt:98-109`)과 다른 점이다.

### 3.1 `/me` 권한과 부분 응답 (D-B2-09, 확정 2026-12-09)

사용자 결정(2026-12-09)은 "진입 권한과 부분 응답을 분리한다"이다. 계약은 다음과 같다.

| 구성 요소 | 가져오는 방법 | 토큰 | 필요한 권한 |
|---|---|---|---|
| 진입 | BFF 토큰 검증 V-1~V-7 | 데스크톱 사용자 토큰 | `bff.desktop:access`만 |
| `profile` | user-service `GET /api/v1/profiles/me` | 데스크톱 사용자 토큰 전달 | `user.profile:read`(데스크톱 토큰에 있음) |
| `unreadNotificationCount` | notification-service `GET /api/v1/notifications/unread-count` | 데스크톱 사용자 토큰 전달 | `notification:read`(데스크톱 토큰에 있음) |
| `account` | auth-service 서비스 간 조회(신규) | **web-bff 서비스 토큰**(`client_credentials`) | 신규 service scope `auth.account.summary:read`(audience `auth-service`, clients `[web-bff]`) |
| `rewards` | reward-service 서비스 간 조회(신규) | **web-bff 서비스 토큰** | 신규 service scope `reward.summary:read`(audience `reward-service`, clients `[web-bff]`) |

**사용자 식별.**
- 조회 대상 사용자는 V-6을 통과한 데스크톱 토큰의 `sub` 하나뿐이다.
- `/api/desktop/v1/me`는 경로·쿼리·헤더·본문 어디에서도 사용자 식별자를 받지 않는다. 쿼리 파라미터가 하나라도 있으면 400 `VALIDATION_FAILED`다. 무시하지 않고 거부한다. 그래야 `?userId=` 같은 시도가 조용히 통과한 것처럼 보이지 않는다.
- BFF는 서비스 간 조회의 `userId`를 `sub`로만 채운다.
- 응답의 `accountId`·`userId`가 `sub`와 다르면 그 구성 요소를 실패로 처리한다. account면 503, rewards면 degraded다.
- 서비스 토큰을 쓰는 하위 엔드포인트(경로 예: auth-service `GET /internal/v1/accounts/{userId}/summary`, reward-service `GET /internal/v1/rewards/{userId}/summary`)는 다음 세 조건을 지킨다. 이름은 구현 PR에서 확정한다.
  - `client_id == web-bff`와 위 service scope를 검사한다.
  - 공개 라우팅(Nginx `/api/`)에 노출하지 않는다.
  - 사용자 토큰으로는 호출할 수 없다.
- 현재 근거: auth-service에는 계정 조회 API가 없다(`account/AccountHttp.kt:25`, `:34`는 가입·이메일 인증 POST뿐). reward-service는 사용자 토큰 `sub` 기반 `GET /api/v1/rewards/me`만 있다(reward-service origin/main `a96278f`, `adapter/RewardController.kt:25-29`). 따라서 두 서비스 간 조회 엔드포인트는 모두 신규다. web-bff 서비스 토큰 구조는 이미 있다(auth-service:`oauth/OAuthConfiguration.kt:300-302`의 `web-bff` service scope).

**반환 필드(필요한 것만).** 데스크톱 `/me`는 웹 `MeView`를 그대로 쓰지 않고 축소 스키마 `DesktopMeView`를 쓴다. 웹 `MeView`는 바꾸지 않는다. 이 operation은 "응답 스키마 동일" 규칙(§2)의 예외이며 `x-web-twin-exception`으로 표시한다.

| 필드 | 형식 | 비고 |
|---|---|---|
| `account` | `{accountId, status, emailVerified, mfaEnabled, roles}` | `email`, `linkedProviders`, `createdAt`은 돌려주지 않는다 |
| `profile` | 웹과 같은 `Profile` 또는 `null` | |
| `rewards` | `{totalExperience, level, levelPolicyVersion, nextLevelRequiredTotalExperience, pointBalance}` 또는 `null` | `userId`는 빼고 돌려준다(`sub`와 같으므로) |
| `unreadNotificationCount` | 정수 ≥ 0 또는 `null` | |
| `degraded` | `profile`, `rewards`, `notifications` 중 실패한 것의 집합 | 중복 없는 배열 |

**실패 처리 우선순위.**

1. 진입 검증을 먼저 한다. 사용자 토큰이 없거나 유효하지 않으면 401 `BFF_TOKEN_INVALID`, 진입 scope가 부족하면 403 `BFF_FORBIDDEN`이다. 진입 검증에 실패하면 하위 호출을 하지 않는다.
2. 진입 검증을 통과한 요청에 쿼리 파라미터가 있으면 400 `VALIDATION_FAILED`다. 하위 호출을 하지 않는다.
3. 서비스 토큰 발급 실패 또는 하위 서비스의 서비스 토큰 거부(401 포함)는 해당 구성 요소의 실패로 처리한다. account용 토큰 실패는 account 실패, rewards용 토큰 실패는 rewards 실패다. 둘에 필요한 서비스 토큰을 모두 확보하지 못했다면 각각 실패로 처리한다.
4. account가 실패하면 다른 구성 요소의 결과보다 우선하여 전체 503 `DEPENDENCY_UNAVAILABLE`을 반환한다. 조회 오류(401 포함), 시간 초과, 응답 `accountId`와 `sub`의 불일치도 account 실패다.
5. account가 성공하면 전체 200을 반환한다. `profile`·`rewards`·`notifications`의 오류(401 포함), 시간 초과, 해당하는 응답 사용자 ID와 `sub`의 불일치는 구성 요소 실패로 처리한다. 해당 필드를 생략하지 않고 `null`로 두고, `degraded`에 이름을 중복 없이 넣는다. 모두 성공하면 `degraded: []`다. 하위 오류 코드·메시지는 본문에 싣지 않는다.

하위 401은 전달한 데스크톱 사용자 토큰을 거부한 경우에도 `/me`의 사용자 401로 반환하지 않는다. `/me`의 401은 1단계에서만 반환한다.

하위 호출 시간 제한은 기존 BFF와 같다. 연결 3초, 응답 5초다(web-bff `README.md:40`).

## 4. 기존 쿠키 경로와의 격리

| # | 규칙 | 구현 방법(B3) | 이유 |
|---|---|---|---|
| I-1 | 데스크톱 전용 필터 체인 | `@Order(1)` + `securityMatcher("/api/desktop/**")`. 기존 체인은 `@Order(2)`로 두고 나머지 전부를 처리한다 | 첫 일치 체인만 적용된다. `SessionBoundary`는 기존 체인에만 붙어 있어(`bff/SessionSecurity.kt:62`) 데스크톱 체인에 끼지 않는다 |
| I-2 | 세션 미사용 | `sessionCreationPolicy(STATELESS)`. 핸들러는 `HttpSession`을 만들지 않는다. 응답에 `Set-Cookie`가 없어야 한다(테스트) | 쿠키 세션과 Bearer 인증이 한 요청에서 섞이지 않게 한다 |
| I-3 | 쿠키 무시 | 데스크톱 체인은 `__Host-session` 쿠키를 인증에 쓰지 않는다. 쿠키만 있고 Bearer가 없으면 401 | 쿠키로 데스크톱 경로에 들어오는 길을 막는다 |
| I-4 | CSRF 끔 | 데스크톱 체인에서 `csrf.disable()` | Bearer는 브라우저가 자동으로 붙이지 않는다. CSRF 전제(자동 첨부 자격 증명)가 없다 |
| I-5 | 데스크톱 Bearer 경로는 `Origin` 헤더를 검사하지 않는다 | 신원과 권한은 §3의 토큰 검증으로만 판단한다. 쿠키 경로의 CSRF·Origin 검사는 기존대로 적용한다 | 사용자 결정 D-B2-10(2026-12-09), PR #45 `ARCHITECTURE_IMPACT.md:115` 분리 원칙 (2) |
| I-6 | 쿠키 경로는 Bearer를 받지 않는다(PR #45 `ARCHITECTURE_IMPACT.md:115` 분리 원칙 (2)) | 기존 체인에서 `Authorization` 헤더가 있는 요청은 인증·세션 처리 전에 400 `BFF_BEARER_NOT_ALLOWED`로 끝낸다 | BFF_INTERFACE.md:11 원칙을 서버에서 강제한다. 지금은 헤더를 무시만 한다. 기존 동작이 바뀌므로 구현 PR 리뷰에서 회귀 테스트로 확인한다 |
| I-7 | 핸들러 분리, 조합 로직 공유 | 컨트롤러는 경로별로 따로 둔다(`OAuth2AuthenticationToken` vs `JwtAuthenticationToken`). 하위 호출·응답 정제는 "Access Token 문자열 + 비밀 목록"을 받는 공통 함수로 바꾼다 | `bff/ProfileHttp.kt:31`, `:38`이 `OAuth2AuthenticationToken`에 묶여 있다. `bff/ProfileDownstream.kt:33-39`, `:50`은 `OAuth2AuthorizedClient`에 묶여 있다 |
| I-8 | 오류 코드 분리 | 데스크톱 경로는 `BFF_SESSION_REQUIRED`·`BFF_CSRF_INVALID`를 쓰지 않는다. `BFF_TOKEN_INVALID`(신규)와 `BFF_FORBIDDEN`을 쓴다 | 클라이언트가 원인을 혼동하지 않게 한다 |
| I-10 | 쿠키와 Bearer가 함께 온 요청 | 아래 혼합 요청 표 | 한 요청이 두 인증 수단으로 동시에 평가되지 않게 한다 |
| I-9 | 로그·추적 | 데스크톱 경로 로그에 `Authorization` 헤더를 남기지 않는다. 기존 응답 누출 검사(`bff/ProfileDownstream.kt:103`)를 Access Token 기준으로 그대로 적용한다 | 토큰 누출 방지 |

**혼합 요청 처리 규칙(I-3·I-6·I-10).** 한 요청은 경로 접두사로 정해진 한 가지 인증 수단으로만 평가한다.

| 경로 | `Authorization: Bearer` | `__Host-session` 쿠키 | 처리 |
|---|---|---|---|
| `/api/desktop/v1/**` | 있음 | 없음 | Bearer 검증(§3) |
| `/api/desktop/v1/**` | 있음 | 있음 | Bearer만으로 판단한다. 쿠키는 읽지 않고, 세션을 조회·생성·갱신하지 않으며, `Set-Cookie`를 내지 않는다. 쿠키 세션이 유효해도 Bearer가 실패하면 401 |
| `/api/desktop/v1/**` | 없음 | 있음 | 401 `BFF_TOKEN_INVALID`. 쿠키로는 통과하지 못한다 |
| `/api/v1/**`(쿠키 경로) | 있음 | 없음·있음 | 400 `BFF_BEARER_NOT_ALLOWED`. 세션을 읽기 전에 끝내므로 유효한 쿠키가 있어도 처리하지 않는다 |
| `/api/v1/**` | 없음 | 있음 | 기존 세션·CSRF·Origin 규칙 |

교차 테스트(구현 PR 필수, PR #45 분리 원칙 (5)): 유효한 쿠키만으로 데스크톱 경로 통과 불가. 유효한 Bearer만으로 쿠키 경로 통과 불가. 둘 다 유효한 요청이 위 표대로 처리된다. 데스크톱 경로 응답에 `Set-Cookie`가 없다.

필요한 코드·설정 변경(B3):
- `build.gradle.kts`: `spring-boot-starter-security-oauth2-resource-server` 추가.
- 신규 설정 `bff.desktop.enabled`(기본 `false`), `bff.desktop.client-ids`, `bff.desktop.audience`(기본 `web-bff`). 꺼져 있으면 `/api/desktop/**`는 404다. 배포와 활성화를 분리하려는 것이다.
- `SessionSecurity.security`에 `@Order(2)` 추가(동작 변화 없음).
- 신규 `DesktopSecurity`(체인), `DesktopProfileHttp` 등 경로별 어댑터. `ProfileDownstream.exchange` 시그니처 정리.
- `/me`용 서비스 토큰 클라이언트(`client_credentials`, 기존 `private_key_jwt` 키 재사용)와 auth·reward 서비스 간 조회 클라이언트(§3.1).
- SSE 중계: 웹 초안(`web-bff.openapi.yaml:643-668`)도 아직 구현 전이다. 하위 연결 하나를 열고 그대로 흘려보내는 중계기 하나를 두 경로가 함께 쓴다. 데스크톱 경로는 토큰 `exp`에 스트림을 닫는다.

## 5. OpenAPI 변경 초안

- 별도 문서 `web-bff-desktop.openapi.draft.yaml`로 둔다. 이유: 웹 문서는 `info.x-browser-facing: true`이고, 검증 스크립트가 그 문서에서 Bearer 스킴을 금지한다(`validate-contracts.mjs:394-409`). 한 문서에 섞으면 이 불변식을 깨야 한다.
- 새 문서는 `info.x-client-facing: desktop`으로 표시한다. 보안 스킴은 `desktopBearer`(http bearer JWT) 하나다.
- 응답 스키마는 웹 문서 컴포넌트를 `$ref`로 참조한다(복사하지 않음). 그래서 두 문서의 응답 형식이 어긋날 수 없다.
- 각 operation에 `x-web-twin`(쌍이 되는 웹 operationId)과 `x-required-scopes`를 둔다.
- 검증 스크립트에 추가할 규칙(제안, 정식 계약 패키지로 옮길 때):
  1. `x-client-facing: desktop` 문서의 모든 operation은 `desktopBearer`만 쓴다. `bffSession`·`csrfToken`은 쓰지 않는다.
  2. 응답 스키마에 `token`·`jwt`·`bearer` 필드가 없다(웹 규칙 재사용). 응답 헤더에 `Set-Cookie`가 없다.
  3. `x-web-twin`이 가리키는 웹 operation이 있다. 200 응답 스키마 `$ref`는 `x-web-twin-exception`이 있는 `desktopGetMe`를 제외하고 같다.
- 초안 범위: `me`, `me/profile`, `me/sessions`, `me/notifications`, `me/notification-stream`. 챌린지·보상·배지 조회는 같은 대응 규칙으로 정식 패키지 작성 때 추가한다.
- `desktopGetMe`는 진입 scope `bff.desktop:access`만 요구한다. account·rewards는 BFF 서비스 토큰으로 가져온다(§3.1, D-B2-09). 응답은 축소 스키마 `DesktopMeView`이고 `x-web-twin-exception`으로 표시한다. 검증 규칙 3의 200 응답 스키마 동일성 검사에서만 예외로 둔다.

## 6. 하위 호환성

| 변경 | 영향 | 판정 |
|---|---|---|
| 신규 경로 묶음 `/api/desktop/v1/**` | 기존 경로·응답 변화 없음 | 호환(추가) |
| 기존 체인 `@Order(2)` | 동작 변화 없음(테스트로 확인) | 호환 |
| 공통 하위 호출 함수로 정리(I-7) | 내부 리팩터링. 웹 응답 바이트 동일해야 함(기존 통합 테스트 유지) | 호환(테스트 조건) |
| I-6 쿠키 경로 Bearer 거부 | 지금 `Authorization`을 보내는 웹 클라이언트는 없다(platform-web 미생성) | 호환으로 보이나 **동작 변경**이라 별도 리뷰 |
| `DesktopMeView`(축소 스키마) | 새 문서의 새 스키마. 웹 `MeView` 변화 없음 | 호환(추가) |
| 신규 service scope 2개·서비스 간 조회 엔드포인트 | auth·reward에 추가만 한다 | 호환(추가) |
| 계약 | 새 문서 추가. 웹 문서 `info.version` 변화 없음 | 호환 |

## 7. 보안 영향

- **web-bff 책임 확장(D-B2-07 확정)**: "웹 세션"에서 "클라이언트 진입(세션 + Bearer)"으로 넓어진다(ARCHITECTURE.md:175, SERVICE_OWNERSHIP.md:55). 인증 방식 두 개가 한 서비스에 공존한다. 체인 분리(I-1~I-5)와 회귀 테스트가 핵심 통제다.
- **공개 노출면 증가**: 인터넷에서 Bearer를 받는 경로가 생긴다. 토큰 검증 실패는 로그·지표로 본다. 속도 제한은 현재 BFF에 없고 Nginx 설정도 **미확인**이다. 운영 적용 전에 확인한다.
- **토큰 혼동 방지**: `aud ∋ web-bff`와 `client_id` 허용 목록을 둘 다 본다. 하위 서비스용 토큰이나 다른 클라이언트 토큰으로는 들어올 수 없다.
- **세션 폐기 반영 지연**: 원격으로 세션을 폐기해도 Access Token은 최대 15분 유효하다. BFF는 JWT를 로컬 검증만 하기 때문이다. 웹 경로도 지금 같은 성질이다(Q-11). 즉시성이 필요하면 introspection이나 `sid` 폐기 목록을 써야 한다. Q-11 결정 뒤에 다룬다.
- **응답 누출**: 하위 응답에 Access Token이 섞이면 503으로 막는 기존 검사를 유지한다.
- **서비스 토큰 남용 방지(D-B2-09)**: web-bff 서비스 토큰은 어떤 `userId`든 조회할 수 있는 강한 권한이다. 대상은 검증된 데스크톱 토큰의 `sub`로만 정한다(요청 입력 불가, §3.1). 서비스 간 엔드포인트는 외부에 노출하지 않는다. 반환 필드는 최소로 둔다(`email` 등 제외). 하위 서비스 감사 로그에는 호출 클라이언트(`web-bff`)와 대상 `userId`를 남긴다.
- **권한 상승 방지**: 데스크톱 토큰에 `auth.account:read`·`reward:read`를 주지 않는다. 그래서 데스크톱 토큰이 유출돼도 BFF를 거치지 않고는 계정·보상 API를 직접 부를 수 없다.

## 8. 수동 승인 필요 여부

| 항목 | 승인 | 이유 |
|---|---|---|
| web-bff 책임 확장(데스크톱 진입점) | **확정(2026-12-09, D-B2-07)**. 구현 PR(경로·검증·격리)의 리뷰·병합 승인은 별도 | 서비스 책임·보안 변경 |
| 신규 audience `web-bff`, scope `bff.desktop:access` | **확정(2026-12-09, D-B2-07)**. auth-service 구현 PR의 보안 리뷰·병합 승인은 별도 | 인증/보안(auth-service와 묶음) |
| `/me` 권한 분리, web-bff service scope `auth.account.summary:read`·`reward.summary:read` 추가 | 방향 **확정(2026-12-09, D-B2-09)**. scope 변경은 `policies/global-instructions.md:64-69`(auth-service scope 변경 포함)에 해당한다. 그래서 auth-service·reward-service·web-bff 구현 PR은 **자동 병합 대상이 아니며 병합 전 사용자 수동 승인**이 필요하다 | 인증·인가 변경 |
| I-6 쿠키 경로 Bearer 거부, I-10 혼합 요청 규칙 | 구현 PR에서 **사용자 수동 승인**(인증 규칙 변경, `policies/global-instructions.md:64-69`) | 기존 동작 강화 |
| 운영 활성화(`bff.desktop.enabled=true`), Nginx·속도 제한 | **필요**(운영 변경) | 공개 경로 노출 |
| SERVICE_OWNERSHIP·ARCHITECTURE의 web-bff 책임 문구 갱신 | 결정 확정. 문서 반영 PR(R-0) 리뷰 필요 | 정책 문서 |

## 9. 미확인

- 운영 Nginx·Cloudflare가 `/api/desktop/`을 web-bff로 보내는지, 속도 제한이 있는지(infrastructure 저장소에서 설정 파일 미발견, A-2).
- SAS 7.2.0 Access Token의 `typ` 헤더 값.
- RFC 8693 토큰 교환을 공개 클라이언트 토큰에 쓸 수 있는지.
