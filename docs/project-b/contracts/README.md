# Project-B B2 — Common Platform 연동 계약 초안

- 상태: 계약 초안(2026-12-09). 아래 사용자 결정을 반영했다. **설계 문서만 작성했다. 서비스 코드·공식 계약 패키지(`contracts/common-platform/`)는 바꾸지 않았다.**
- 단계: ROADMAP B2 "플랫폼 연동 설계"([ROADMAP](../ROADMAP.md), PR #45)
- 근거 문서: PR #45 [ARCHITECTURE_IMPACT](../ARCHITECTURE_IMPACT.md) A-1~A-7
- **방향 확정과 구현 승인은 별개다.** 아래 결정은 설계 방향을 확정한 것이다. auth-service·web-bff·notification-service의 실제 코드 변경은 각각 별도 PR로 진행한다. 그 PR들은 독립 보안 리뷰와 병합 승인을 다시 받는다.

## 사용자 결정 (2026-12-09)

| ID | 결정 | 상태 | 반영 |
|---|---|---|---|
| D-B2-01 | 웹·데스크톱 동등 원칙 | 확정(2026-12-09) | 데스크톱 경로의 응답 스키마는 웹과 같다(OpenAPI `$ref` 공유). 데스크톱 `/me`의 서비스 토큰 조회와 축소 응답은 D-B2-09에 따른 예외다. 세션 목록·알림 필드는 두 플랫폼에 같이 적용 |
| D-B2-02 | 데스크톱 API 진입은 web-bff의 Bearer 경로(쿠키·CSRF 경로와 분리) | 확정(2026-12-09) | (2) `/api/desktop/v1/**` 전용 필터 체인 |
| D-B2-03 | 인증은 Spring Authorization Server 유지(D-V41-01) | 확정(2026-12-09) | (1) SAS 7.2.0 표준 확장 지점만 사용 |
| D-B2-04 | 알림 수신 범위는 트레이 상주까지 | 확정(2026-12-09) | (3) OS 푸시·신규 채널 없음 |
| D-B2-05 | 데스크톱 공개 클라이언트 도입(PKCE S256, loopback redirect). SAS 확장 지점으로 공개 클라이언트에 Refresh Token 발급 | 확정(2026-12-09) — **방향 승인.** auth-service 코드 변경은 별도 PR에서 보안 리뷰·병합 승인을 다시 받는다 | (1) §2·§4 |
| D-B2-06 | PB-D-04: 데스크톱 Refresh Token 절대 수명 **90일**. 회전·재사용 감지는 웹과 같다 | 확정(2026-12-09) | (1) §3, C-7 |
| D-B2-07 | web-bff용 audience `web-bff`와 scope `bff.desktop:access` 추가. web-bff가 데스크톱 진입점 책임까지 맡는다 | 확정(2026-12-09) | (1) C-8, (2) §3·§8 |
| D-B2-08 | 세션 목록 기기 정보는 `osFamily`·`appVersion`만 저장한다. `deviceName`은 저장하지 않고 계약에서 제거한다 | 확정(2026-12-09) | (1) §6 |
| D-B2-09 | `/me` 권한: 진입 권한과 부분 응답을 분리한다. 데스크톱 진입은 `bff.desktop:access`만 요구한다. `/me`의 account·rewards는 web-bff가 자기 서비스 토큰으로 가져와 축소 스키마 `DesktopMeView`로 필요한 필드만 돌려준다. 데스크톱 토큰에는 `auth.account:read`·`reward:read`를 발급하지 않는다. 사용자 식별은 토큰 `sub`로만 한다 | 확정(2026-12-09) | (2) §3.1, (2a) `desktopGetMe`, (1) C-8 |
| D-B2-10 | 데스크톱 Bearer 경로에서 `Origin` 헤더를 검사하지 않는다. 신원과 권한은 토큰 검증으로만 판단한다 | 확정(2026-12-09) | (2) §4 I-5, (2a) 문서 설명, PR #45 `ARCHITECTURE_IMPACT.md:115` 분리 원칙 (2) |

## 문서

| # | 문서 | 내용 |
|---|---|---|
| 1 | [AUTH_DESKTOP_PUBLIC_CLIENT.md](AUTH_DESKTOP_PUBLIC_CLIENT.md) | 공개 클라이언트·PKCE·loopback redirect·Refresh Token 정책·세션 기기 필드·변경 범위. **SAS 버전 확인 결과** |
| 2 | [WEB_BFF_BEARER_ENTRY.md](WEB_BFF_BEARER_ENTRY.md) | 경로 접두사·토큰 검증·쿠키 경로 격리 |
| 2a | [web-bff-desktop.openapi.draft.yaml](web-bff-desktop.openapi.draft.yaml) | OpenAPI 변경 초안(웹 초안 컴포넌트 참조) |
| 3 | [NOTIFICATION_DESKTOP.md](NOTIFICATION_DESKTOP.md) | 알림 `target`(ResourceRef)·SSE 상한 조정·기기별 연결 구분 |
| 4 | [COMPATIBILITY_AND_ROLLOUT.md](COMPATIBILITY_AND_ROLLOUT.md) | 버전 정책 기준 호환성 판정·계약 패키지 배치·이행 순서 |

## 기준 커밋

| 대상 | 커밋 |
|---|---|
| ai-team | `3b75e69` (PR #45 문서는 브랜치 `cez/afb4b96d`) |
| auth-service | origin/main `f341322` |
| web-bff | origin/main `5dd7962` |
| notification-service | origin/main `afab561` |
| SAS | `org.springframework.security:spring-security-oauth2-authorization-server:7.2.0` (Spring Boot 4.2.0 BOM) |

## 핵심 결론

1. **loopback 임의 포트는 SAS 7.2.0 기본 기능으로 된다.** 대상은 `127.0.0.0/8`, `[::1]`이고 `localhost`는 제외된다. 등록 URI는 포트 없이 둔다.
2. **공개 클라이언트 Refresh Token은 SAS 7.2.0 기본값으로는 안 된다.** 기본 토큰 생성기가 발급하지 않는다. 기본 공개 클라이언트 인증은 PKCE code 교환만 받아서 refresh·revoke 요청도 실패한다. 공개 확장 지점(토큰 생성기, 클라이언트 인증 변환기·제공자) 교체가 필요하다. 이 방향은 D-B2-05로 확정됐다. 구현 PR은 보안 리뷰와 병합 승인을 다시 받는다.
3. 데스크톱 세션은 Refresh Token이 없으면 세션 목록에도 나타나지 않는다. 목록 쿼리가 Refresh Token 만료를 조건으로 쓰기 때문이다. 2번이 B3의 선결 과제다.
4. web-bff Bearer 경로는 별도 체인·별도 OpenAPI 문서로 격리한다. 웹 문서는 `x-browser-facing` 불변식 때문에 Bearer를 섞을 수 없다. 데스크톱 `/me`는 account·rewards에 web-bff 서비스 토큰을 쓰고 `DesktopMeView`를 반환한다(D-B2-09).
5. 비호환 REST·이벤트 변경은 없다. 모든 계약 변경은 추가(minor)다. 정책 문구(사용자 위임 클라이언트 정의 확장)는 D-B2-05·07로 방향이 확정됐다. 문서 반영은 R-0에서 한다.

## 승인 상태 요약

| 항목 | 상태 | 문서 |
|---|---|---|
| 공개 클라이언트 유형·`none` 인증·공개 클라이언트 Refresh Token 커스터마이징 | 방향 확정(D-B2-05). **auth-service 구현 PR은 독립 보안 리뷰 + 병합 전 사용자 수동 승인**(`policies/global-instructions.md:64-69`) | (1) §9 |
| 데스크톱 Refresh Token 절대 수명 90일 | 확정(D-B2-06) | (1) §3 |
| 신규 audience `web-bff`·scope `bff.desktop:access`, web-bff 책임 확장 | 확정(D-B2-07). **auth-service·web-bff 구현 PR은 독립 보안 리뷰 + 병합 전 사용자 수동 승인** | (1) §9, (2) §8 |
| 세션 기기 정보 범위(`osFamily`·`appVersion`만, `deviceName` 없음) | 확정(D-B2-08) | (1) §6 |
| `/me` 권한 분리와 web-bff service scope 2개 | 방향 확정(D-B2-09). **auth·reward·web-bff 구현 PR은 병합 전 사용자 수동 승인**(scope·인가 변경, `policies/global-instructions.md:64-69`) | (2) §3.1·§8 |
| notification 스트림 `sid` 필수(없으면 401) | **구현 PR 병합 전 사용자 수동 승인**(인증 규칙 변경, `policies/global-instructions.md:64-69`) | (3) §4·§8, (4) R-2b |
| web-bff 쿠키 경로 Bearer 거부·혼합 요청 규칙(I-6·I-10) | **구현 PR 병합 전 사용자 수동 승인**(인증 규칙 변경) | (2) §4 |
| SECURITY.md·DECISIONS.md·SERVICE_OWNERSHIP·AUTH_INTERFACE 문구 갱신 | 결정 확정. 문서 반영 PR(R-0) 필요 | (4) R-0 |
| 운영 활성화(클라이언트 등록·플래그·Nginx) | **미승인 — 운영 배포 승인 필요** | (4) R-7 |

승인이 필요 없다고 판단한 것(계약 리뷰만): 알림 `target`, SSE 상한 기준 변경(운영값 변경은 운영 승인).

## 미확인 (각 문서 §미확인 종합)

- CI가 해석하는 SAS 버전. 잠금 파일이 없어 Boot BOM과 로컬 캐시로 7.2.0을 판단했다.
- 하위 Resource Server가 `cnf`(DPoP) 클레임 토큰을 다루는 방식. DPoP 2단계 판단에 필요하다.
- 커스텀 스킴 redirect의 OS별 실제 동작, OP 세션 쿠키의 시스템 브라우저 동작.
- SAS Access Token `typ` 헤더 값, RFC 8693 토큰 교환을 공개 클라이언트에 쓸 수 있는지.
- 운영 Nginx·Cloudflare 라우팅과 속도 제한, notification SSE 운영 상한값(문서 100, 코드 32), 운영 인스턴스 수.
- 대상 저장소의 열린 PR과 충돌 여부.
