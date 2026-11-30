# Architecture Gap Analysis — v3.0 Assessment

Expansion Phase 0 산출물이다. 기준 시점은 2026-11-30이다. 각 저장소는 `git fetch` 후 `origin/main`을 읽었고 작업 트리는 바꾸지 않았다. PR과 CI는 `scripts/Invoke-GitHub.ps1`(로그인 42jeelee 확인)의 읽기 명령으로 조회했다. "미확인"은 이번 조사에서 증거를 얻지 못한 항목이다.

## 1. 저장소별 구현 상태

| 저장소 | origin/main | 구현된 것 | 비고 |
|---|---|---|---|
| infrastructure | `6628968` | Kafka 4.3.1 KRaft·Kafbat UI(PR #1·#2·#6), PostgreSQL 18.7·Redis 8.10.3·DB 6개 분리·백업/복구 스크립트(PR #4), Mailpit·SeaweedFS(PR #5) | Nginx·HTTPS·모니터링(Phase 12) 없음. 백업 복구 실검증 증거는 미확인 |
| platform-common | `f1d9726` | common-bom, common-core(UUID v7), common-web(RFC 9457), common-kafka(CloudEvent 코덱, 재시도·DLT 자동 구성), common-test (PR #1~#3) | common-security 없음. Outbox·Inbox 구현 없음. 패키지 배포 전(README "현재 배포 전"). 소비하는 서비스 없음 |
| auth-service | `721999f` | 가입·이메일 인증·Argon2id·잠금, OAuth2/OIDC AS·JWKS, Refresh 회전·재사용 감지, 세션 목록·폐기, OP 로그아웃, 관리자 TOTP MFA (PR #1·#6·#8, V1~V6) | 소셜 로그인 없음(`src/main`에서 google·kakao·discord 검색 결과 0건). 발행 이벤트는 `activated.v1`뿐 |
| user-service | `fe22329` | 활성화 이벤트 → 프로필 생성, `GET/PATCH /api/v1/profiles/me`, locale·timeZone, S3 이미지 어댑터 (PR #1~#3, V1) | 이미지 API는 PR #4(진행 중). `user.profile.created.v1` 미발행 |
| notification-service | `f8da7ad` | `POST /api/v1/emails`(Resend/SMTP, Outbox·Inbox·암호화), 웹 알림·SSE (PR #1~#3, V1~V4) | SSE 상한은 PR #4(진행 중) |
| reward-service | `29c7c1e` | XP·POINT 잔액과 원장, `POST /api/v1/point-debits`, 레벨 정책 설정 주입, 챌린지 완료 이벤트 소비 → XP·POINT 지급 (PR #1·#2·#4, V1~V3) | 결과 이벤트 미발행, 배지 없음, 관리자 조정 없음 |
| challenge-service | `1c5c7d8` | 챌린지 초안 생성(관리자 MFA), 공개 목록·상세, 참여·완료, 완료 Outbox → `challenge.participation.completed.v1` (PR #1, V1) | 게시 HTTP와 시스템 이벤트 입력 어댑터 없음, RECURRING 거부, 개인 참여만 지원 |
| web-bff | `5dd7962` | OIDC 로그인, Redis 세션, CSRF, 로그아웃, 본인 프로필 프록시 (PR #1·#2) | 조합 API(`GET /api/v1/me` 등) 없음 |
| platform-web | — | 저장소 없음(`gh pr list` 결과: Could not resolve to a Repository) | Phase 06 프론트 미착수 |
| badge-service | — | 저장소 없음(같은 조회 결과) | v3에서 reward로 흡수(GAP-01) |
| ai-team | `5ebcb1d` | 정책·스크립트·워크플로(PR #1~#7 병합) | 명세 폴더 `docs/common-platfom/`가 본 체크아웃에 미추적 상태였다. 이 PR이 처음 추적한다 |

## 2. PR 및 CI 상태

### 2.1 main 최신 CI (2026-11-30 조회)

| 저장소 | main HEAD | 워크플로 | 결과 |
|---|---|---|---|
| infrastructure | `6628968` | Infrastructure checks, Phase 04 and 05 mail and storage checks | 둘 다 success |
| platform-common | `f1d9726` | Foundation CI | success |
| auth-service | `721999f` | Auth service CI | success |
| user-service | `fe22329` | User Service CI | success |
| notification-service | `f8da7ad` | Notification CI | success |
| reward-service | `29c7c1e` | Reward CI | success |
| challenge-service | `1c5c7d8` | Challenge CI | success |
| web-bff | `5dd7962` | Web BFF CI | success |

### 2.2 미병합 PR (진행 중으로 분류)

| PR | HEAD | 내용 | CI | 리뷰 | v3 처리 |
|---|---|---|---|---|---|
| user-service #4 | `95d55b6` | 프로필 이미지 업로드·조회 API. 5 MiB, JPEG·PNG·WebP, JPEG는 첫 EOI까지만 저장(`ProfileImages.kt`의 `copyOf(length)`), V2 `image_id` | Build/test/quality, Secret scan 모두 success | 없음(reviewDecision 빈 값) | 유지. 사용자 결정(5MB, 3형식, JPEG 꼬리 잘라내기)과 일치. 독립 리뷰 후 병합 카드 |
| notification-service #4 | `838a295` | SSE 인스턴스당 연결 상한(기본 100), 429, 재연결 커서 계약 문서화 | 최초 조회 시 Build/test/quality 진행 중. 독립 리뷰(02eb37d 기준) 시점에는 success로 확인됨 | 없음 | 유지. CI 완료 후 독립 리뷰 |
| challenge-service #2 | `f316a17` | 사용하지 않는 MVC FormContentFilter 비활성화(보안) | 모두 success | 없음 | 유지. 독립 리뷰 후 병합 카드 |

닫힌 PR 2건(auth-service #7, reward-service #3)은 각각 #8, #4로 대체돼 병합됐다. 그 밖의 원격 `cez/*` 브랜치는 병합된 PR의 브랜치다. infrastructure의 `review/pr1*`, platform-common의 `pr/1`은 로컬 참조 브랜치다.

### 2.3 기존 Phase 진행 상태 (ROADMAP 01~14 대비)

| Phase | 상태 | 남은 일 |
|---|---|---|
| 01 Kafka | 완료 | — |
| 02 Data | 구현 완료 | 백업 복구 실검증 증거 미확인 |
| 03 Foundation | 부분 | 패키지 배포·소비, common-security(WU-03d), 계약 CI(WU-03e) |
| 04 Auth | 부분 | 소셜 로그인(04c), 일반 사용자 선택 MFA(코드에서 확인 못 함 → 미확인), `registered`·`withdrawn` 이벤트, Back-Channel Logout(D-C19), 관리자 역할 부여 |
| 05 User | 부분 | PR #4, 탈퇴 연동(사용자 결정으로 보류), 프로필 이벤트 발행 |
| 06 Web | 부분 | BFF 조합 API, platform-web 전체 |
| 07 Reward | 부분 | 결과 이벤트 발행, 관리자 조정(D-B16), 순환 방지 실검증 |
| 08 Challenge | 부분 | 게시 API, 반복형(D-B09), 시스템 이벤트 입력, Reward 통합 검증 |
| 09 Badge | 미착수 | v3에서 reward 모듈로 이동 |
| 10 Notification | 부분 | PR #4, 이메일 통합 마무리 |
| 11~14 | 미착수 | — |

기존 Phase 04~14의 남은 일이 Expansion Roadmap의 어디로 가는지는 [ROADMAP 3장](ROADMAP.md#3-기존-phase-04부터-14까지의-이관)에 정리했다.

## 3. 기존 설계 문서와 실제 코드의 차이

| ID | 문서 내용 | 실제 상태 | 근거 | 조치 |
|---|---|---|---|---|
| GAP-01 | ADR 028 독립 Badge Service, `config/repositories.psd1`의 badge-service `Create = $true` | 저장소 없음. infrastructure가 `badge_db`를 생성함. notification이 `badge.award.events`를 소비하지만 생산자 없음 | `scripts/postgres-init.sh`, notification `WebNotificationEvents.kt` | v3 §8에 따라 reward 흡수, Topic 이름 유지. 카탈로그 정리는 별도 PR(Q-01 확정) |
| GAP-02 | 계약 초안 EVENTS: reward가 `reward.experience/point/level.events` 생산 | reward는 아무 이벤트도 발행하지 않음. notification의 레벨 알림 경로가 동작하지 않음 | reward README "지급 결과 이벤트 발행 … 후속 범위", `src/main`에서 Outbox·발행 코드 없음 | 첫 병렬 묶음 T-B |
| GAP-03 | ROADMAP 03 완료 기준 "패키지 배포 및 소비" | 6개 서비스 모두 `com.github.teamjegl:common-*` 의존 없음. 각 서비스가 Problem·Outbox·Inbox를 따로 구현함 | 각 `build.gradle.kts`, platform-common README | v3 §7에 맞춰 공통 계약(스키마)을 먼저 배포하고 구현 모듈은 선택 사용(T-A) |
| GAP-04 | 계약 초안: `auth.account.registered.v1`, `withdrawn.v1` | `activated.v1`만 발행 | auth `ActivationOutbox.kt`, 이벤트 타입 검색 결과 | withdrawn은 탈퇴 보류 결정과 연동해 보류. registered는 필수 소비자가 없어 E1 백로그 |
| GAP-05 | Phase 04 소셜 로그인(Google·Kakao·Discord) | 미구현 | `src/main` 검색 결과 0건 | v3 §6.1 "외부 계정 연결" → E1 백로그. 실제 앱 등록은 외부 사용자 조치 |
| GAP-06 | 일반 사용자 선택 MFA | 관리자 MFA만 확인됨. 일반 사용자 선택 MFA는 미확인 | `AdministratorMfa.kt`, V6 | E1 백로그(확인 후) |
| GAP-07 | RBAC USER·MODERATOR·ADMIN·SUPER_ADMIN, 토큰 `roles` | `account.administrator` boolean만 있음. 역할 부여 절차는 후속 | auth V6, README | D-B16과 함께 E7 전까지 필요 |
| GAP-08 | D-C19 Back-Channel Logout | 미구현. BFF가 `id_token_hint` 없이 로그아웃하는 흐름은 후속 | auth·web-bff README | E1 백로그 |
| GAP-09 | `user.profile.created.v1` 발행 | 미발행 | user README | social이 프로필 요약을 소비하기 전에 필요 → E1 |
| GAP-10 | D-C16 DLT 이름 `<topic>.dlt` | reward는 `challenge.participation.events.reward-service.dlt`. user·notification은 환경 변수로 지정 | reward README | 구현 방식(소비자별 DLT)을 표준으로 채택하자고 제안(D-V3-05) |
| GAP-11 | ARCHITECTURE 스택 "Spring Data JPA" | 전 서비스 Spring JDBC + SQL | 각 `build.gradle.kts` | 문서를 현행으로 정정(ARCHITECTURE 7장). 스택 변경 아님 |
| GAP-12 | INFRASTRUCTURE "Local/Development MinIO" | SeaweedFS 4.55 | infrastructure PR #5 | 문서 정정(INFRASTRUCTURE) |
| GAP-13 | 계약 초안: 각 저장소 `contracts/`로 이식 | reward는 `contracts/openapi`, challenge는 `contracts/`, web-bff는 `docs/contracts`, user PR #4는 `docs/`. auth와 notification은 계약 파일 없음 | 각 저장소 파일 목록 | 신규 서비스는 `contracts/{openapi,events}`로 통일, 기존 서비스는 수정 시 점진 이동 |
| GAP-14 | Phase 08: 게시, 시스템 이벤트 진행, 반복형 | 게시는 내부 포트만 있음. 입력 Topic 계약이 없음(D-C25). 반복형은 400 | challenge README | E3에서 Activity 이벤트 입력으로 해소 |
| GAP-15 | Phase 12 Nginx·HTTPS·모니터링 | 없음 | infrastructure 파일 목록 | OPS 횡단 트랙 |
| GAP-16 | platform-web | 저장소 없음 | gh 조회 | E1과 함께 생성(Q-03 확정, ggyaal) |
| GAP-17 | DEVELOPMENT_STANDARDS: 독립 리뷰 필수, 보호 규칙 | GitHub Free 조직이라 비공개 저장소에 필수 리뷰·보호 규칙을 쓸 수 없음. 열린 PR 3건 모두 reviewDecision 없음 | `docs/autonomous-operations.md` | 사용자 병합 카드 + 독립 AI 리뷰 기록을 유지. GitHub Team 전환은 비용(Q-24) |
| GAP-18 | 서비스별 DB 추가 | `postgres-init.sh`는 빈 볼륨 최초 기동 때만 실행됨. 기존 볼륨에는 새 DB가 생기지 않음 | `compose.data.yaml` 초기화 방식 | 멱등 프로비저닝 스크립트(T-D) |
| GAP-19 | autonomous-operations 진행 파일 | `.ai/team-jegl/progress/common-platform.json` 없음. `Read-Roadmap` 정규식은 두 자리 숫자 Phase만 인식해 E 단계를 추적하지 못함 | `scripts/TeamJegl.Progress.psm1` 45행 | ROADMAP의 기존 표는 그대로 두고 E 단계 추적은 ai-team 스크립트 후속 작업(T-H) |
| GAP-20 | README "권장 설치 위치 `docs/common-platform`" | 실제와 카탈로그는 `docs/common-platfom` | `config/repositories.psd1` | 철자 유지. 폴더 이동은 카탈로그와 함께 바꿔야 하므로 하지 않음 |
| GAP-21 | v3 §6.2: 레벨·경험치 원본은 해당 도메인 소유 | user `profile.level`과 `total_experience` 컬럼, `USER_PROFILE_INITIAL_LEVEL` 설정 | user V1, README | 컬럼은 유지하고 reward 이벤트 조회 모델로 재정의(MIGRATION_PLAN 4장) |
| GAP-22 | Hexagonal Architecture | reward, challenge, notification은 adapter/application(/domain) 구조. auth, user, web-bff는 기능별 패키지 | 파일 목록 | 신규 서비스는 v3 모듈 × 헥사고날 계층으로 시작. 기존 서비스는 수정 범위에서만 정리 |
| GAP-23 | v3 §9 Audit Trail, v1 관리자 감사 기록 | 감사 테이블 없음. auth V3 이름에 audit가 있지만 타임스탬프만 추가함 | auth `V3__account_outbox_and_audit.sql` | 서비스별 audit 테이블과 이벤트 correlation·causation 기록 규칙(EVENT_CONTRACT_PLAN 3장) |

## 4. v1.0 설계와 Architecture v3.0의 차이

| 영역 | v1.0 | v3.0 | 영향 |
|---|---|---|---|
| 서비스 수 | 9개 + 웹(badge 포함) | 15개 애플리케이션 서비스(badge 없음) | 신규 9개 저장소, DB, Topic |
| 범위 | 아이템·상점·팔로우 제외 | 포함(채팅·DM·현금·환전은 제외) | PLATFORM_REQUIREMENTS 0장 |
| 포인트 소유 | reward | asset | 원장 이관(MIGRATION_PLAN 3장) |
| 배지 | badge-service | reward | 저장소 미생성, Topic 유지 |
| 참여 주체 | 개인 사용자 | PrincipalRef(USER·GROUP·SYSTEM), ParticipationScope | challenge 스키마·이벤트 확장(v2 이벤트 필요 여부는 EVENT_CONTRACT_PLAN 4장) |
| 리소스 참조 | 서비스별 ID | ResourceRef(namespace·type·id) | platform-common 공통 계약 |
| 이벤트 정책 | Outbox, Inbox, DLT, 버전 | + Correlation·Causation ID, Audit Trail, 분산 작업 상태 추적 | 봉투 초안이 이미 correlationid·causationid를 지원함 |
| 로드맵 | Phase 01~14 | 기존 번호 유지 + Expansion Phase 0~9 | ROADMAP |
| 외부 메신저 | 사용자 Discord 제외 | Discord·카카오톡 포함 | 비용·약관 결정(Q-22) |
| AI | 없음 | 숙의 AI 참여·요약 | 외부 모델 비용·개인정보(Q-20) |

## 5. 서비스별 유지·변경·신규 분류

| 서비스 | 분류 | 유지하는 것 | 바뀌는 것 |
|---|---|---|---|
| auth-service | 유지 (+연동) | API, 토큰, 마이그레이션, Topic 전부 | 제재 이벤트 소비, 외부 계정 연결 |
| user-service | 변경 | API, V1, 활성화 이벤트 소비, PR #4 | 타인 조회·검색·공개 범위, 레벨 컬럼 의미 |
| challenge-service | 변경 | API, V1, `challenge.participation.events`, 완료 v1 이벤트 | 범위·대결·기여·Activity 입력, 신규 Topic |
| reward-service | 변경 | XP·레벨 원장·API, V1~V3, 완료 이벤트 소비 | 배지 추가, 이벤트 발행, POINT 이관 |
| notification-service | 변경 | 이메일·웹 알림·SSE API, V1~V4 | 카테고리 확장, 예약, 수신 정책, 외부 메신저 |
| web-bff | 변경 | 세션·로그인·프로필 프록시 | 조합 API 확장 |
| platform-common | 변경 | 기존 모듈 | 공통 계약 산출물 모듈 추가 |
| infrastructure | 변경 | 기존 Compose | 신규 DB·Topic 프로비저닝, 자원 제한 |
| social·content·recommendation·activity·schedule·deliberation·moderation·asset·commerce | 신규 | — | 저장소 생성부터 |
| badge-service | 폐지(미생성) | — | reward로 흡수 |

## 6. 이미 결정된 정책과 v3의 정합성

사용자가 이미 정한 항목은 다시 묻지 않는다. v3와 부딪히는 지점만 적는다.

| 결정 | v3와의 관계 |
|---|---|
| aud 배열 또는 문자열 수용 | 충돌 없음. 신규 서비스도 둘 다 수용한다 |
| 서비스 클라이언트 인증 `private_key_jwt` | 충돌 없음. 신규 서비스 클라이언트에도 적용한다 |
| 이메일 인증 후 프로필 생성 | 충돌 없음 |
| 보상 지급은 Kafka 이벤트 | 충돌 없음. reward → asset 지급을 `reward.grant.events`로 구현한다. commerce → asset 예약·확정은 "지급"이 아닌 거래 처리여서 동기 REST로 둔다. 확인용으로 DECISIONS D-V3-02에 기록 |
| 음수 정정 제외 | **긴장 관계**. v3 §6.13 "부정 보상 회수 정책을 설계", §6.10 "부정 활동 및 보상 검토", "거래 복구 요청"은 회수가 필요하다. 음수 정정 행을 쓰지 않고 별도 회수(REVOKE) 원장 유형과 asset 동결로 설계하자고 제안한다. 이 해석이 결정 범위 안인지 확인이 필요하다(Q-12) |
| 관리자 MFA 정책 | 충돌 없음. v3 §6.10 "권한 있는 운영자 승인"을 하는 MODERATOR에게도 MFA를 요구할지는 기존 결정의 적용 범위 확인 사항이다(Q-13) |
| 프로필 이미지 5MB·3형식·JPEG 꼬리 잘라내기 | 충돌 없음. user-service PR #4가 일치한다. deliberation 첨부와 content 이미지는 이 결정의 범위 밖이며 별도 정책이 필요하다(Q-21) |
| 탈퇴 데이터 보류 | 직접 충돌은 없다. 다만 v3 §6.9 "원본 보존"과 §6.10 "증거 보존"이 탈퇴 시 삭제·익명화와 부딪힌다. 보류는 유지하되 E7 착수 전에 결정해야 한다(Q-14) |

## 7. 작업 경로와 계정 매핑

| 항목 | v3 §3 지시 | 실제 | 판단 |
|---|---|---|---|
| 백엔드 작업 경로 | `C:\AI\projects\backend` | 저장소별 `C:\AI\projects\<repository>`(infrastructure, platform-common, auth, user, notification, reward, challenge, web-bff). `C:\AI\projects\backend`는 빈 폴더이고 Git 저장소가 아님 | 현행 유지 권장. `policies/global-instructions.md`가 "공통 플랫폼은 역할과 관계없이 `C:\AI\projects\<repository>`"로 정했고 `config/repositories.psd1`의 `ProjectsRoot`도 같다. 옮기면 Cezar 등록과 worktree가 깨진다 |
| 프론트엔드 작업 경로 | `C:\AI\projects\frontend` | 빈 폴더, Git 저장소 아님. platform-web 저장소 없음 | platform-web 생성 시 `C:\AI\projects\platform-web` 권장(카탈로그 방식) |
| 팀 설정 | `C:\AI\ai-team` | 같음 | — |
| GitHub 계정 | 백엔드 42jeelee, 프론트 ggyaal | 카탈로그: ai-team·infrastructure·platform-common·서비스 = 42jeelee, platform-web = ggyaal. 이번 worktree 작성자 `42jeelee`, SSH 별칭 `github-jeelee`, 래퍼 로그인 `42jeelee` 확인 | 신규 9개 서비스 저장소도 42jeelee. 카탈로그 등록은 저장소 생성 승인 시 함께 한다 |
| 에이전트 | Claude Code, Codex, Antigravity | 카탈로그 기본 runner: 백엔드 codex, 프론트 antigravity | 구현과 검토는 다른 AI가 맡는다(ROADMAP 5장) |

v3 §3의 경로 표기는 역할 구분으로 해석한다. 실제 배치는 현행 `C:\AI\projects\<repository>`를 유지한다(Q-06, 2026-11-30 확정).

## 8. 예상 위험 요소와 해결 방향

| ID | 위험 | 영향 | 해결 방향 |
|---|---|---|---|
| R-01 | 포인트 원장 이관 중 불일치·중복 지급 | 재화 손실·복제 | 쓰기 중지 전환(단일 상태 장벽), 원본 manifest 기반 완전성 증명, 계정별 대사 0건 후 조회 전환, 개시 전까지만 롤백(MIGRATION_PLAN 3장). 운영 데이터가 생기면 재결정(D-V3-12) |
| R-02 | PostgreSQL 연결 수 초과: 15개 서비스 × Hikari 기본 10 = 150, PostgreSQL 기본 `max_connections` 100 | 기동 실패 | 서비스당 풀 3~5개로 제한, 필요 시 PgBouncer. 수치는 INFRASTRUCTURE 자원 예산 |
| R-03 | OCI 운영 서버 자원 미확인 | 배포 불가·OOM | Phase별 점진 배포, 컨테이너 메모리 상한, 실측 후 shape 결정(비용 Q-25) |
| R-04 | 신규 9개 서비스 × 병렬 3개 제한 | 일정 지연 | Expansion Phase 순서 유지, 계약 우선, 서비스 골격 템플릿 재사용 |
| R-05 | 공통 계약 드리프트(서비스마다 복사본) | 통합 실패 | platform-common 계약 산출물 + 계약 CI(T-A) |
| R-06 | 독립 리뷰가 GitHub에서 강제되지 않음(Free 플랜) | 품질 저하 | 구현·검토 AI 분리 기록, 사용자 병합 카드 유지 |
| R-07 | 숙의 AI가 비공개 증거·개인정보를 외부 모델로 보냄 | 개인정보 유출 | 절차별 접근 범위, 외부 전송 전 마스킹, 외부 모델 사용 자체를 결정 항목으로(Q-20) |
| R-08 | 실행 요청을 통한 권한 상승(거버넌스로 제재·자산 이전) | 남용 | 승인된 commandType 목록, 대상 서비스가 최종 검증, 플랫폼 제재 명령은 moderation만 발행 |
| R-09 | 순환 의존(commerce↔asset, moderation↔deliberation) | 장애 전파 | 방향별 통신 수단 분리(ARCHITECTURE 5장) |
| R-10 | 진행 중 PR 3건이 리뷰 대기로 슬롯 점유 | 신규 착수 지연 | Wave 0에서 먼저 처리 |
| R-11 | badge-service가 카탈로그 P1 조건으로 잘못 생성될 가능성 | 불필요한 저장소 | ARCHITECTURE 표에서 제외(P1-b 불충족). 카탈로그 정리는 Q-01 |
| R-12 | Kafka 단일 브로커 | 브로커 장애 시 전체 비동기 흐름 중단 | v1 결정 유지(HA 아님 명시), 운영 Topic 보존 기간 내 복구 |
| R-13 | 회수 정책과 음수 정정 제외 결정의 충돌 | 부정 보상 회수 불가 | Q-12 |
| R-14 | 진행 자동화가 E 단계를 추적하지 못함 | 매니저 자동 배정 불가 | T-H(ai-team 스크립트) 전까지 매니저가 수동 배정 |
