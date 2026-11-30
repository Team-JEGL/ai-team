# 의존성 맵과 병렬 실행 순서 (초안 v0.1.0-draft)

근거: ROADMAP(Phase 01~14, "Phase 01 Kafka부터"), AGENTS(최대 병렬 3), global-instructions(독립 업무는 범위를 겹치지 않게 병렬, 의존 업무는 선행 완료 후).
이 문서는 **계획 제안**이다. 2026-11-28 기준 진행 상태를 아래에 반영했다. PR 상태와 별도로 ROADMAP의 단계별 완료 기준은 각 작업의 리뷰에서 확인한다.

| 작업 단위 | 진행 상태 |
|---|---|
| WU-01 · Phase 01 Kafka | infrastructure PR #1 병합 완료 |
| WU-02 · Phase 02 Data | infrastructure PR #4 검토 대기 |
| WU-03a · Phase 03 Foundation 골격 | platform-common PR #1 검토 대기 |
| WU-00 · 계약 | web-bff 포함 초안 작성 완료, 계약 리뷰 및 결정 반영 대기 |

## 1. 작업 단위

| ID | 작업 | 저장소 | Phase |
|---|---|---|---|
| WU-00 | 이 계약 초안 리뷰·D-C 결정 반영·v0.1.0 확정 | (각 서비스 + platform-common) | 선행 산출물 |
| WU-01 | Kafka KRaft·UI·Compose·Health Check | infrastructure | 01 |
| WU-02 | PostgreSQL·Redis·DB/계정 분리·백업 | infrastructure | 02 |
| WU-03a | platform-common 골격: 멀티모듈, BOM+Version Catalog, CI, GitHub Packages 배포, **스택 버전 호환성 검증** | platform-common | 03 |
| WU-03b | common-core(UUID v7)·common-web(RFC 9457, 페이지네이션, Idempotency 헬퍼) | platform-common | 03 |
| WU-03c | common-kafka(CloudEvents 직렬화, Outbox Polling, Inbox, DLT) | platform-common | 03 |
| WU-03d | common-security(Resource Server 검증 AUTH_INTERFACE §4.2, scope/토큰 종류/MFA 판정) | platform-common | 03 |
| WU-03e | common-test(Testcontainers 공통, 테스트 JWKS 발급기, 이벤트 픽스처 로더) + 계약 CI(ajv·OpenAPI 린트) | platform-common | 03 |
| WU-E | 최소 이메일 전달: notification-service 골격 + `POST /api/v1/emails` (D-C15) | notification-service | 04 이전 |
| WU-OS | Object Storage(로컬 MinIO, 라이선스 검증 포함) | infrastructure | 05 이미지 이전 |
| WU-04a | auth: 가입·이메일 인증·Argon2id·시도 제한·계정 이벤트 | auth-service | 04 |
| WU-04b | auth: OAuth2/OIDC·JWT/JWKS·Refresh 회전/재사용 감지·세션·로그아웃 | auth-service | 04 |
| WU-04c | auth: 소셜 로그인·직접 연동 | auth-service | 04 |
| WU-04d | auth: TOTP MFA·관리자 MFA 강제 | auth-service | 04 |
| WU-05 | user: 프로필·설정·계정 이벤트 소비·탈퇴 연동(이미지 제외) | user-service | 05 |
| WU-06a | web-bff: OAuth 클라이언트·Redis 세션·CSRF·API 조합 ([BFF 계약 초안](web-bff/BFF_INTERFACE.md)) | web-bff | 06 |
| WU-06b | platform-web: 레이아웃·가입/로그인/프로필·i18n | platform-web | 06 |
| WU-07 | reward: XP·레벨·재화·원장·이벤트 | reward-service | 07 |
| WU-08 | challenge: 유형·참여·진행·기간·완료 이벤트 | challenge-service | 08 |
| WU-09 | badge: 정의·자동 지급·중복/숨김 정책 | badge-service | 09 |
| WU-10 | notification: 웹 알림·SSE·이메일 통합·이벤트 소비 | notification-service | 10 |
| WU-11 | 관리자 기능 | 각 서비스 + platform-web | 11 |
| WU-12 | Nginx·HTTPS·Secret·모니터링·배포·백업 | infrastructure | 12 |
| WU-13 | 통합 E2E·보안·동시성·장애 복구 | 전체 | 13 |
| WU-14 | Production 배포 | 전체 | 14 |

## 2. 선행 조건과 대체 가능 의존

**필수 선행** = 없으면 착수·완료 불가. **대체 가능** = Mock/Testcontainers로 개발·테스트를 진행하고 실물은 통합 단계에서만 필요.

| ID | 필수 선행 | Mock/Testcontainers로 대체 가능 | 실물 필요 시점 | 결정 차단 |
|---|---|---|---|---|
| WU-00 | — | — | — | 관련 D-C 결정 반영 |
| WU-01 | — | — | — | — |
| WU-02 | (WU-01과 같은 저장소 → 순차 또는 파일 분리) | — | — | 백업 주기/RPO(기술 검증) |
| WU-03a | 스택 버전 호환성 검증(DECISIONS 기술 검증) | — | — | — |
| WU-03b | WU-03a, WU-00(CONVENTIONS) | — | — | D-C05, D-C10 |
| WU-03c | WU-03a, WU-00(EVENTS) | Kafka → Testcontainers Kafka(KRaft) / PostgreSQL → Testcontainers | 개발 환경 통합 시 WU-01 | D-C16 |
| WU-03d | WU-03a, WU-00(AUTH_INTERFACE) | 발급자 → 테스트 RSA 키 + 정적 JWKS 스텁 | WU-13 | D-C01, D-C06, D-C21 |
| WU-03e | WU-03a | — | — | — |
| WU-E | WU-03b, WU-03d, WU-00(notification `/emails`) | SMTP → GreenMail/Mailpit 컨테이너 | Production 전 이메일 제공자 | 이메일 제공자·비용(기술 검증), D-C15 |
| WU-OS | WU-02(같은 저장소 순차) | — | — | MinIO 라이선스(기술 검증) |
| WU-04a | WU-03b, WU-03c, WU-03d | 이메일 API → OpenAPI 예시 기반 HTTP 스텁 / PG·Kafka → Testcontainers | 개발 환경 통합 시 WU-E | D-B14, D-C12 |
| WU-04b | WU-04a | Redis(필요 시) → Testcontainers | WU-06a 통합 | D-C02, D-C08, D-C19, JWT 즉시 폐기·재사용 감지(기술 검증) |
| WU-04c | WU-04b | 소셜 제공자 → 로컬 OIDC 스텁(단위·통합 테스트) | **실제 앱 등록(외부, 사용자 조치)** | 소셜 제공자 요건(기술 검증) |
| WU-04d | WU-04b | — | — | — |
| WU-05 | WU-03b·c·d, WU-00 | 계정 이벤트 → 계약 예시(`auth.account.*/valid-*.json`)를 Testcontainers Kafka에 발행 / JWT → 테스트 발급기 | WU-13 | D-B12(공개 프로필만), D-B15, D-C03, D-C04; 이미지는 WU-OS |
| WU-06a | WU-03d, WU-00(BFF 계약) | 발급자 → 스텁 Discovery/JWKS / 내부 API → OpenAPI 예시 스텁 / Redis → Testcontainers | WU-04b(로그인 E2E), 각 하위 서비스(기능별 통합) | D-C13, D-C19, D-C23, D-C27~D-C34 |
| WU-06b | WU-00(BFF 계약) | BFF → MSW 등 OpenAPI 기반 Mock(도입 시 버전 검증) | WU-06a(E2E) | D-B01(명칭 표시), D-C17 |
| WU-07 | WU-03b·c·d, WU-00 | 완료 이벤트 → `challenge.participation.completed.v1/valid-*.json` 픽스처 | WU-08 통합 | **운영 값**: D-B03, D-B05 (테스트는 픽스처 레벨 표로 진행), 관리자 조정 D-B11·D-B16 |
| WU-08 | WU-03b·c·d, WU-00 | Reward 연동 → reward가 소비하는 스키마로 생산자 계약 테스트 | 완료 기준 "Reward 연동"은 WU-07 필요 | D-B09(반복형만), D-B03(값은 관리자 데이터) |
| WU-09 | WU-03b·c·d, WU-00 | 완료·레벨 이벤트 → 픽스처 | WU-07·WU-08 통합, 프로필 반영은 WU-05 | D-B07(표시명만), D-B12 |
| WU-10 | WU-E, WU-03c | 도메인 이벤트 → 픽스처 / 연락처 → auth `/contact` 스텁 | WU-13 | D-C17, D-C18 |
| WU-11 | 대상 서비스 각각, WU-04d | — | — | **D-B16 (완전 차단)**, D-B11 |
| WU-12 | WU-01, WU-02 | — | — | 도메인/DNS(D-B08) — HTTPS 인증서 |
| WU-13 | WU-04b, WU-05, WU-06a·b, WU-07~10 | 없음(실물 통합이 목적) | — | 미결 정책이 운영 값으로 확정돼 있어야 출시 판정 가능 |
| WU-14 | WU-12, WU-13, **사용자 승인** | — | — | 전체 |

공통 원칙: 모든 서비스 저장소는 계약 파일(이 디렉터리의 해당 서비스 폴더)을 먼저 커밋하고 **생산자 계약 테스트**(자기 이벤트가 스키마 통과)와 **소비자 계약 테스트**(상대 예시 픽스처를 처리)를 TDD Red 단계에 둔다. platform-common 패키지가 아직 배포 전이면 로컬 `mavenLocal`/composite build로 개발할 수 있으나 PR CI는 배포된 버전을 사용해야 한다(제안).

## 3. 그래프

```mermaid
flowchart LR
  WU00[WU-00 계약]:::gate --> WU03b & WU03c & WU03d
  WU01[WU-01 Kafka] --> WU02[WU-02 Data] --> WUOS[WU-OS ObjStore]
  WU03a[WU-03a common 골격] --> WU03b[core/web] & WU03c[kafka] & WU03d[security] & WU03e[test+계약CI]
  WU03b & WU03d --> WUE[WU-E 최소 이메일]
  WU03b & WU03c & WU03d --> WU04a[auth 계정] --> WU04b[auth OAuth/JWT] --> WU04c[소셜] & WU04d[MFA]
  WU03b & WU03c & WU03d --> WU05[user] & WU07[reward] & WU08[challenge] & WU09[badge]
  WUE --> WU10[notification]
  WU00 --> WU06a[web-bff] & WU06b[platform-web]
  WU03d --> WU06a
  WU04b -.로그인 E2E.-> WU06a
  WU06a -.브라우저 E2E.-> WU06b
  WU07 -.통합.-> WU08
  WU07 & WU08 -.통합.-> WU09
  WU04d --> WU11[admin]:::blocked
  WU01 & WU02 --> WU12[ops]
  WU04b & WU05 & WU06b & WU07 & WU08 & WU09 & WU10 --> WU13[통합] --> WU14[Production]:::gate
  classDef gate fill:#fde68a,stroke:#b45309
  classDef blocked fill:#fecaca,stroke:#b91c1c
```

실선 = 필수 선행, 점선 = 통합 검증 시점에만 필요(개발은 픽스처로 병행).
통합·출시까지의 주요 선행 경로는 **WU-03a → WU-03b/c/d → WU-04a → WU-04b → WU-13 → WU-14**다. WU-06a/b 개발은 계약을 기준으로 병행하며 WU-13 전에 실제 로그인·브라우저 통합을 완료한다.

## 4. 병렬 실행 순서 (동시 3개)

같은 저장소 작업은 **모듈(디렉터리)이 겹치지 않을 때만** 병렬로 둔다(W2의 WU-03b·WU-03c는 platform-common의 서로 다른 모듈). 공유 파일(Version Catalog, BOM, settings.gradle.kts)은 WU-03a에서 모듈 목록과 의존 버전을 미리 선언해 이후 작업이 건드리지 않게 한다. 웨이브는 "해당 선행이 끝나면 시작"이며 레인 간 대기는 하지 않는다(빈 레인은 다음 웨이브 작업을 당겨 쓴다).

| 웨이브 | 레인 A | 레인 B | 레인 C |
|---|---|---|---|
| W1 | WU-02 Data PR #4 검토(WU-01 병합 완료) | WU-03a common 골격 PR #1 검토 + 버전 호환성 확인 | WU-00 계약 리뷰·D-C 결정 반영 |
| W2 | WU-OS(필요 시, WU-02 완료 후) | WU-03b core/web → WU-03e test+계약 CI | WU-03c common-kafka (Testcontainers) |
| W3 | WU-03d common-security | WU-E 최소 이메일 (notification 골격) | WU-04a auth 계정 (03d 완료 후 보안 어댑터 연결) |
| W4 | WU-04b auth OAuth/JWT | WU-05 user | WU-07 reward |
| W5 | WU-06a web-bff | WU-08 challenge | WU-09 badge |
| W6 | WU-06b platform-web | WU-10 notification 통합 | WU-04c 소셜 + WU-04d MFA (외부 앱 등록 대기 시 04d 먼저) |
| W7 | WU-12 ops (WU-OS 포함) | WU-11 admin (**D-B16 확정 시에만**, 아니면 건너뜀) | WU-13 통합 준비(시나리오·데이터) |
| W8 | WU-13 통합 실행 | — | — |
| W9 | WU-14 Production (**사용자 승인 후**) | — | — |

메모
- W3 레인 C의 WU-04a는 WU-03d 완료 전에는 도메인·영속 계층(헥사고날 내부)과 Testcontainers 테스트만 진행할 수 있다. 같은 웨이브에 두는 것이 위험하면 WU-04a를 W4로, WU-07을 W3로 교체한다(둘 다 WU-03b·c만 있으면 도메인 착수 가능).
- WU-06b(프론트, ggyaal)는 WU-00의 BFF 계약 리뷰·반영이 끝나면 빈 레인에서 Mock으로 앞당겨 시작할 수 있다. BFF 구현은 WU-03d가 끝난 뒤 발급자·하위 API 스텁으로 병행한다.
- WU-01/WU-02/WU-12/WU-OS는 infrastructure 저장소의 Compose 파일을 공유 → 레인 A에서 순차.
- 결정 차단 항목은 해당 기능만 멈추고 같은 작업 단위의 나머지는 진행한다(AGENTS).
