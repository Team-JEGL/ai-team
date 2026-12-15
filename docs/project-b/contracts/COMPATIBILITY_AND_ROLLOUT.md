# (4) 호환성 영향과 이행 순서

- 상태: B2 초안(2026-12-09). 설계 문서만 작성했다.
- 대상: [AUTH_DESKTOP_PUBLIC_CLIENT](AUTH_DESKTOP_PUBLIC_CLIENT.md), [WEB_BFF_BEARER_ENTRY](WEB_BFF_BEARER_ENTRY.md), [NOTIFICATION_DESKTOP](NOTIFICATION_DESKTOP.md)
- 기준: ai-team `3b75e69`의 `contracts/common-platform/`

## 1. 적용하는 버전 정책 (현행)

| 규칙 | 근거 |
|---|---|
| REST는 메이저만 경로에 둔다(`/api/v1/`). 필드·엔드포인트·선택 파라미터 추가는 같은 메이저다 | `contracts/common-platform/v0.1.0-draft/platform-common/CONVENTIONS.md:77` |
| 필드 삭제·이름·타입·의미 변경, 필수화, enum 값 제거는 비호환이다 → `/api/v2/` 병행, `Deprecation`·`Sunset` 헤더 | 같은 파일 `:78` |
| 응답 enum 값 추가는 호환. 소비자는 모르는 값을 허용해야 한다(MUST) | `:79` |
| 이벤트 data 필드 추가는 호환이다. type 버전은 유지하고 계약 SemVer minor를 올린다 | `:81` |
| 서비스별 OpenAPI `info.version`과 이벤트 스키마 묶음은 SemVer다 | `:82` |
| 소비자는 Tolerant Reader다. `additionalProperties: false`는 생산자 측 제약이다 | `:83` |
| 계약 패키지는 이름에 버전을 단 폴더로 추가한다(`e1-v0.1.0`, `community-v0.1.0` 등). 이전 패키지의 원본 항목은 값 그대로 두고 덧붙인다 | `contracts/common-platform/README.md:18-25`, `contracts/common-platform/e1-v0.1.0/auth-service/scopes.yaml:1-4`, `contracts/common-platform/e1-v0.1.0/COMPATIBILITY.md:47` |
| 패키지마다 공식 검사를 등록한다(`scripts/verify-common-platform-contracts.mjs`) | `contracts/common-platform/README.md:11`, `:18-29` |

## 2. 변경별 호환성 판정

| # | 대상 계약 | 변경 | 종류 | 버전 영향 | 판정 |
|---|---|---|---|---|---|
| K-1 | auth-service scope 카탈로그 | 클라이언트 `desktop-app`(grant `authorization_code`, `refresh_token`), audience `web-bff`, user scope `bff.desktop:access` 추가 | 추가 | 카탈로그 새 패키지(아래 §3)에서 덧붙임 | 호환 |
| K-2 | auth-service scope 카탈로그 | `offline_access` 설명 "web-bff 전용"이 데스크톱과 어긋난다 | 설명 문구 | 원본 값은 바꾸지 않는다(check-e1 규칙). 새 패키지에 "데스크톱 클라이언트는 grant 유형으로 Refresh Token을 받으며 `offline_access`를 요구하지 않는다"고 주석으로 적는다 | 호환 |
| K-3 | auth-service OpenAPI `Session` | 선택 필드 `platform`, `osFamily`, `appVersion`(`deviceName`은 D-B2-08로 제외) | 필드 추가(enum 포함) | `info.version` minor | 호환 |
| K-4 | auth-service 인증 인터페이스 문서 | "사용자 위임 클라이언트 = web-bff 기밀 클라이언트" 문구 | 정책 문구 | `v0.1.0-draft/auth-service/AUTH_INTERFACE.md:19`는 기록으로 두고 새 패키지에서 대체 규칙을 정의 | 문서상 비호환이나 런타임 영향 없음 — 방향 확정(D-B2-05·07). 문서 반영은 R-0 |
| K-5 | auth-service Discovery | `token_endpoint_auth_methods_supported`에 `none` 추가 | 목록 확장 | 계약 문서화 대상 아님(표준 메타데이터) | 호환 |
| K-6 | web-bff | 새 문서 `web-bff-desktop`(`/api/desktop/v1/**`, `desktopBearer`) | 새 문서·새 경로 | 새 문서 `0.1.0-draft`. 웹 문서 `info.version` 변화 없음 | 호환 |
| K-7 | web-bff 웹 문서 | 쿠키 경로의 Bearer 헤더는 필수로 거부(I-6). 400 `BFF_BEARER_NOT_ALLOWED` | 동작 강화 | 오류 코드 추가는 minor | 호환(별도 리뷰) |
| K-8 | 오류 코드 목록 | `BFF_TOKEN_INVALID`, `BFF_BEARER_NOT_ALLOWED` 추가 | 추가 | `platform-common/ERROR_CODES.md` 덧붙임 | 호환 |
| K-9 | notification-service OpenAPI `Notification` | 선택 필드 `target`(ResourceRef 1.0.0) | 필드 추가 | `info.version` minor. 생산자 스키마·계약 테스트 기대값 갱신 | 호환 |
| K-10 | notification-service 스트림 | 429 Problem 확장 `limit`, `sid` 필수 | 추가·강화 | minor | 호환 |
| K-11 | notification-service 설정 | `max-per-session` 신규, `max-per-user` 기본 2→6 | 설정 | 계약 아님(README) | 호환 |
| K-12 | platform-common `ResourceRef` | 재사용만 한다 | 없음 | 1.0.0 유지 | 호환 |
| K-13 | 이벤트(CloudEvents) | 변경 없음 | — | — | 해당 없음 |
| K-14 | web-bff 데스크톱 문서 | `desktopGetMe` 응답 축소 스키마 `DesktopMeView`(D-B2-09). 웹 `MeView` 변화 없음 | 새 스키마 | 새 문서 안에서 추가 | 호환 |
| K-15 | auth-service scope 카탈로그, auth·reward OpenAPI | web-bff service scope `auth.account.summary:read`·`reward.summary:read`, 서비스 간 조회 operation 2개 추가 | 추가 | 카탈로그·`info.version` minor | 호환. **인가 변경이라 구현 PR 수동 승인** |
| K-16 | notification-service 스트림 | `sid` 없는 토큰 401(N-3) | 인증 규칙 강화 | minor | 호환(정상 토큰 영향 없음). **인증 규칙 변경이라 구현 PR 수동 승인** |

**결론: 비호환 REST·이벤트 변경이 없다.** `/api/v2/`도 `.v2` 이벤트도 필요 없다. 계약 문서상 정책을 바꾸는 항목은 K-4 하나다(사용자 위임 클라이언트 정의 확장). 이것은 버전 문제가 아니라 결정 문제이고, 2026-12-09에 확정됐다(D-B2-05·07).

## 3. 계약 패키지 배치 (제안)

이 초안은 `docs/project-b/contracts/`의 설계 문서다. **공식 계약 패키지가 아니다.** 승인 뒤 다음 형태로 옮긴다.

```
contracts/common-platform/desktop-v0.1.0/
  README.md                 # 범위, 기준 커밋, 대체 관계(K-4)
  COMPATIBILITY.md          # 이 문서 §2를 옮긴 것
  auth-service/scopes.yaml  # e1-v0.1.0 원본 항목 그대로 + "# --- desktop 추가"
  auth-service/openapi/…    # Session 선택 필드
  notification-service/openapi/…  # Notification.target, 429 limit
  web-bff/openapi/web-bff-desktop.openapi.yaml
  tools/check-desktop.mjs   # 아래 검사
```

`check-desktop.mjs`가 강제할 것:
1. 원본 scope·audience·클라이언트 항목이 값 그대로다(check-e1 방식).
2. `desktop-app`의 grant에 `client_credentials`가 없다. scope에 `kind: admin`·`kind: service`가 없다.
3. `x-client-facing: desktop` 문서는 `desktopBearer`만 쓴다. 토큰 필드·`Set-Cookie`가 없다. `x-web-twin` 대상 operation이 웹 문서에 존재하고 200 스키마가 같다. `desktopGetMe`의 `x-web-twin-exception`(D-B2-09)은 스키마 동일성 검사에서 제외하고, 200 스키마가 `DesktopMeView`인지 검사한다. 이 operation은 진입 scope로 `bff.desktop:access`만 요구하고, account·rewards 조회에 각각 `auth.account.summary:read`·`reward.summary:read`의 web-bff 서비스 토큰을 쓰는지 검사한다([WEB_BFF_BEARER_ENTRY §5](WEB_BFF_BEARER_ENTRY.md#5-openapi-변경-초안)).
4. `Notification.target`이 ResourceRef 1.0.0과 같다. category별 `target` 예시가 규칙 표와 맞다.

패키지를 추가하면 `scripts/verify-common-platform-contracts.mjs`와 `contracts/common-platform/README.md` 표에 등록한다. 그러면 공식 검사 수가 9개에서 늘어난다(README.md:29).

## 4. 이행 순서

| 단계 | 내용 | 저장소 | 선행 | 승인 |
|---|---|---|---|---|
| R-0 | 확정 결정(D-B2-01~10, 2026-12-09)의 문서 반영: DECISIONS 등재(`/me` 서비스 토큰·축소 응답 및 Origin 결정 포함), scope 명명 규칙에 두 단계 리소스 허용 명문화(예: `auth.account.summary:read`), SECURITY.md "데스크톱 공개 클라이언트" 절(절대 수명 90일 포함), web-bff 책임 문구 갱신(SERVICE_OWNERSHIP·ARCHITECTURE) | ai-team | 이 초안 리뷰 | 결정은 확정. 문서 PR 독립 리뷰 |
| R-1 | 공식 계약 패키지 `desktop-v0.1.0` + `check-desktop.mjs` | ai-team | R-0 | 계약 리뷰(독립 리뷰) |
| R-2a | notification-service N-1·N-2·N-4·N-5(`target`, 상한, 429 `limit`) | notification-service | R-1 | 계약 리뷰. 운영값 변경은 운영 승인 |
| R-2b | notification-service N-3(스트림 `sid` 필수, 없으면 401) | notification-service | R-1 | **인증 규칙 변경 — 병합 전 사용자 수동 승인**(`policies/global-instructions.md:64-69`) |
| R-3a | auth-service 공개 클라이언트 기능 C-1~C-8, C-10~C-11, web-bff service scope `auth.account.summary:read`와 계정 요약 서비스 간 조회(D-B2-09). **운영 설정에는 `desktop-app`을 등록하지 않는다**(기능만 배포) | auth-service | R-1 | **별도 PR: 독립 보안 리뷰 + 병합 전 사용자 수동 승인**(D-B2-05 조건, 인증·scope 변경 `policies/global-instructions.md:64-69`) |
| R-3b | auth-service 세션 기기 메타데이터 C-9(`osFamily`·`appVersion`만, 마이그레이션 V7) | auth-service | R-3a | 별도 PR 리뷰·병합 승인 |
| R-3c | reward-service 보상 요약 서비스 간 조회와 service scope `reward.summary:read` 검사(D-B2-09). scope 등록 자체는 R-3a의 auth-service | reward-service | R-3a | **병합 전 사용자 수동 승인**(인가 변경, `policies/global-instructions.md:64-69`) |
| R-4 | web-bff Bearer 체인·경로·SSE 중계, `/me` 서비스 토큰 조회, 쿠키 경로 Bearer 거부(I-6). `bff.desktop.enabled=false`로 배포 | web-bff | R-3a, R-3c(audience `web-bff`·scope·서비스 간 조회 존재) | **별도 PR: 독립 보안 리뷰 + 병합 전 사용자 수동 승인**(인증 규칙 변경 `policies/global-instructions.md:64-69`) |
| R-5 | 개발 환경 활성화: auth에 `desktop-app` 등록, BFF 플래그 on, Nginx `/api/desktop/` 경로·속도 제한 확인 | infrastructure | R-2a, R-2b, R-3a, R-3c, R-4 | 개발 환경 변경 |
| R-6 | 데스크톱 앱 B4 연동(로그인·토큰 보관·SSE) | 데스크톱 저장소(PB-D-03) | R-5, 스택 확정(B1) | Figma 게이트(화면 부분) |
| R-7 | 운영 활성화(클라이언트 등록 + 플래그 on) | auth·web-bff·infrastructure | R-6 검증 | **운영 배포 승인** |

- 병렬: R-2a·R-2b와 R-3a는 서로 독립이다(ROADMAP 1.1). R-4는 R-3a 뒤에 한다. scope·audience가 없으면 데스크톱 토큰이 V-3·V-5 검증을 통과할 수 없다.
- 순서 이유: 하위 호환 확장(R-2)과 기능 배포(R-3a·R-4)를 먼저 하고, 활성화(R-5·R-7)를 설정으로 나중에 한다. 그러면 배포와 노출이 분리돼 되돌리기 쉽다.
- 롤백:
  - R-7·R-5는 클라이언트 등록 제거와 플래그 off로 즉시 되돌린다. 이미 발급된 데스크톱 Refresh Token은 클라이언트 등록이 없으면 쓸 수 없다. 정리는 세션 일괄 폐기로 한다.
  - R-3b의 컬럼은 nullable이라 이전 버전이 무시한다.
  - R-2a의 `target`은 계산 필드라 롤백해도 데이터 영향이 없다.

## 5. 기존 작업과의 충돌

- Common Platform E1~E9는 멈추지 않는다. 같은 저장소(auth·web-bff·notification)를 건드리는 열린 PR이 있으면 순서만 조정한다(ROADMAP 1.1). 이 초안 작성 시점에 해당 저장소의 열린 PR은 확인하지 않았다(**미확인**).
- web-bff의 웹 SSE 중계도 아직 구현 전이다(`web-bff.openapi.yaml:643-668`). R-4에서 웹·데스크톱 중계기를 함께 만들면 중복이 없다.
- 이 문서 묶음은 PR #45가 추가하는 `docs/project-b/`를 전제로 한다. 상대 링크 `../ARCHITECTURE_IMPACT.md` 등은 PR #45 병합 뒤 유효하다.
