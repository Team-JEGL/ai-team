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
| GAP-16 | platform-web | 저장소 없음 | gh 조회 | ~~E1과 함께 생성(Q-03 확정, ggyaal)~~ **V4.1 §3 게이트 유지, 프론트 승인 때 생성(Q-31 확정 2026-12-02). 프론트 시작 사용자 승인 전 생성·착수 금지(`BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`, ROADMAP 7.4)** |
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
| 백엔드 작업 경로 | `AI_TEAM_ROOT/projects/backend` | 저장소별 `AI_TEAM_ROOT/projects/<repository>`(infrastructure, platform-common, auth, user, notification, reward, challenge, web-bff). `AI_TEAM_ROOT/projects/backend`는 빈 폴더이고 Git 저장소가 아님 | 현행 유지 권장. `policies/global-instructions.md`가 "공통 플랫폼은 역할과 관계없이 `AI_TEAM_ROOT/projects/<repository>`"로 정했고 `config/repositories.psd1`의 `ProjectsRoot`도 같다. 옮기면 Cezar 등록과 worktree가 깨진다 |
| 프론트엔드 작업 경로 | `AI_TEAM_ROOT/projects/frontend` | 빈 폴더, Git 저장소 아님. platform-web 저장소 없음 | platform-web 생성 시 `AI_TEAM_ROOT/projects/platform-web` 권장(카탈로그 방식) |
| 팀 설정 | `AI_TEAM_ROOT/ai-team` | 같음 | — |
| GitHub 계정 | 백엔드 42jeelee, 프론트 ggyaal | 카탈로그: ai-team·infrastructure·platform-common·서비스 = 42jeelee, platform-web = ggyaal. 이번 worktree 작성자 `42jeelee`, 배정 계정용 SSH 설정, 래퍼 로그인 `42jeelee` 확인 | 신규 9개 서비스 저장소도 42jeelee. 카탈로그 등록은 저장소 생성 승인 시 함께 한다 |
| 에이전트 | Claude Code, Codex, Antigravity | 카탈로그 기본 runner: 백엔드 codex, 프론트 antigravity | 구현과 검토는 다른 AI가 맡는다(ROADMAP 5장) |

경로는 `AI_TEAM_ROOT`(전체 AI 폴더, [설정](../setup.md#환경)) 기준으로 적는다. 조사 당시(2026-11-30) 값은 Windows 팀 표준 위치였고, `config/repositories.psd1`의 `TeamRoot`·`ProjectsRoot` 설정값도 같은 구조다.

v3 §3의 경로 표기는 역할 구분으로 해석한다. 실제 배치는 현행 `AI_TEAM_ROOT/projects/<repository>`를 유지한다(Q-06, 2026-11-30 확정).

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

---

# V4.1 Assessment (2026-12-01)

V4.1 지침 15절 1·2번 산출물이다. 기준 시점은 2026-12-01이다. 근거는 다음과 같다.
- GitHub PR·CI: `scripts/Invoke-GitHub.ps1` 래퍼로 읽기만 했다. 로그인은 42jeelee로 확인했다.
- 9장 진행 기록 갱신(2026-12-04 KST, 조회는 2026-12-03 15:10 UTC 무렵. 9장의 '2026-12-04'는 KST 날짜이고, 그 밖의 시각은 UTC다): Node 래퍼 `scripts/invoke-github.mjs`(42jeelee)로 `gh pr view`·`gh issue view`·`gh run list`·`gh repo list`를 읽기만 해서 확인했다. 10·12·13장은 이 확인으로 바뀐 상태 칸만 고쳤다.
- ai-team 문서와 계약: `origin/main` `2b3533b`.
- infrastructure 선언 파일: GitHub API로 `main`의 파일을 읽었다.

이번 작업에서 서비스 코드는 고치지 않았다. 저장소를 만들지 않았고 Figma도 편집하지 않았다. Notion 페이지 3개(Architecture V4.1, V3, 기존 Cezar 로드맵)와 Figma 파일 2개에는 접근하지 않았다. 그 내용은 **미확인**이며, 지침 문서 본문을 기준으로 했다. 아래에서 "계약 초안"·"문서"는 계획 단계라는 뜻이다. 구현 완료를 뜻하지 않는다.

## 9. 저장소·PR·CI 현황 (2026-12-01, 진행 기록 2026-12-04 갱신)

### 9.1 저장소 목록

`gh repo list Team-JEGL` 결과는 ai-team, infrastructure, platform-common, auth-service, user-service, notification-service, reward-service, challenge-service, web-bff 9개다. 작성 당시(2026-12-01)에는 모두 비공개였고, 2026-12-04 조회에서는 9개 모두 public이다(`visibility` PUBLIC). 전환 시각은 확인 필요. React 저장소(platform-web 등)와 social-service, content-service 저장소는 **없다**. social·content는 카탈로그에 등록만 됐다(ai-team #13, `Create = $true`). `config/repositories.psd1:19`의 `platform-web`도 기존 설정상 `Create = $true`로 남아 있으나 자동 실행 경로는 없으며, V4.1 §3 게이트 승인 전에는 `Initialize-Project.ps1 -Apply`로 생성하지 않는다(후속 카탈로그 PR에서 `$false` 전환 검토, AGENTS "프론트엔드 승인 상태").

### 9.2 main HEAD와 CI

| 저장소 | main HEAD (최신 CI 기준) | 최신 main CI | 11-30 이후 병합된 PR |
|---|---|---|---|
| ai-team | `688af13` (2026-12-04 갱신, 작성 당시 `2b3533b`) | main 대상 워크플로 실행 기록 없음(`gh run list` 빈 결과). 저장소 검사는 `npm test`(Node 테스트) | #8 v3 문서, #9 T-0, #10 badge 카탈로그 정리, #11 T-C E1 계약, #12 T-H 진행 자동화, #13 E1 카탈로그, #14 V4.1 갭 분석(`1301f58`), #15 자동 병합 정책 문서화(`c2ae9df`), #17 worktree identity 훅 Node 이전(`862d900`), #19 PowerShell 자동화 Node 이전(`17c7801`, stacked PR #18 변경분 재반영), #20 migration 변환 안전성 보강(`cd65b5d`), #21 공개 저장소 비밀값 검사 결과 문서(`688af13`) |
| infrastructure | `7fe2ebc` | Infrastructure checks success, mail/storage checks success | #7 T-D 멱등 DB 프로비저닝(9개 DB), Topic·DLT 선언(`config/kafka/topic-contracts.json`) |
| platform-common | `a90da95` (2026-12-04 갱신, 작성 당시 `d59dc34`) | Foundation CI success | #4 T-A `common-contracts` 1.0.0, #5 CloudEvent 봉투 1.1.0(`a90da95`, 2026-12-03) |
| auth-service | `543b4ac` | Auth service CI success | #8 관리자 TOTP MFA, #9 미바인딩 인가 거부·세션 폐기 검증 |
| user-service | `ad9adfd` (2026-12-04 갱신, 작성 당시 `1ea3c23`) | User Service CI success | #4 프로필 이미지 API, #5 T-E 프로필 이벤트 발행·reward 성장 조회 모델, #6 E1-01 프로필 조회·검색·공개 범위(`99cc03a`, 2026-12-02), #14 닉네임 검색 최소 길이·요청 한도 적용(`ad9adfd`, 2026-12-03, 이슈 #7 종결) |
| notification-service | `afab561` | Notification CI success | #5 SSE 연결 한도, #6 SSE 복구 문서·재시도 응답(#4는 닫힘, #5로 대체) |
| reward-service | `48d47be` | Reward CI success | #5 T-B XP·레벨 결과 이벤트 Outbox 발행 |
| challenge-service | `d79abfb` | Challenge CI success | #2 MVC form filter 비활성화(`d79abfb`). 참고: #1 참여·완료 핵심 구현(`1c5c7d8`)은 11-29 병합으로 이 칸 기준일 이전이다 |
| web-bff | `5dd7962` | Web BFF CI success | 없음(11-29 이후 변경 없음) |

### 9.3 열린 PR

| PR | HEAD | 내용 | CI | 리뷰 |
|---|---|---|---|---|
| ai-team #16 | 이 PR | 진행 기록 갱신(이 9장). 2026-12-04 최신 main 반영 | main 대상 워크플로 없음. `npm test` 로컬 통과 | 독립 리뷰 진행 |
| user-service #15 | `123161b`(push가 계속되는 중) | 자동 닉네임 개선과 프로필 회귀 테스트 보강(2026-12-03 15:07 UTC 생성) | 이전 HEAD `fe860a9`는 Build/test/quality·Secret scan success였다. 최신 HEAD의 CI 결과는 확인 필요(재조회 시 실행 중) | 없음(reviewDecision 빈 값) |

다른 저장소에는 열린 PR이 없다(2026-12-04 재조회).

**2026-12-07 추가(V41-C1).** ai-team #24(Community/Privacy 계약 community-v0.1.0)는 2026-12-07 06:55 UTC에 squash 병합됐다(`840ef90`). GitHub 리뷰 기록(reviews)은 비어 있다. 독립 리뷰는 cezar task `971199c3`가 했고, 최종 HEAD `4220f8f`를 승인했다. 병합 시점(`840ef90`)의 계약 폴더는 `4220f8f`와 같다(그 뒤의 문서 변경은 별도). 병합 커밋 기준 재검증 결과는 T-0 249/0, 보조 검사 212/0, `check-opening-matrix` 37/0, `npm test` 31/31이다. 같은 날 V41-C2(#25, `6004bfd`)도 병합됐다(이 절에서는 다루지 않음). 2026-12-02 기록의 열린 PR 2건은 모두 병합됐다: platform-common #5(`a90da95`, 2026-12-03 11:30 UTC), user-service #6(`99cc03a`, 2026-12-02 13:23 UTC). 두 PR 모두 GitHub 리뷰 기록(reviews)은 비어 있다. 독립 리뷰는 GitHub 밖에서 cezar task로 수행됐다: platform-common #5는 `135fc67b`(하위 호환·계약·CI)와 `2456d9f8`(민감 정보), user-service #6은 `f4aedbfa`. GitHub 리뷰 기록이 아닌 cezar task 리뷰다. 작업 지시에서 "열린 PR"로 적은 ai-team #11·#12·#13은 2026-12-01 12:36(UTC)에 이미 병합됐다. 아래 영향 분석은 병합된 상태를 기준으로 한다.

### 9.4 v3 Wave의 실제 진행 (ROADMAP 5장 대비)

| 작업 | 상태 | 근거 |
|---|---|---|
| Wave 0 (user #4, notification SSE, challenge #2, T-0) | 완료 | 위 표 |
| challenge 참여·완료 핵심 | 완료·병합됨 | challenge-service #1(`1c5c7d8`, 2026-11-29), #2(`d79abfb`, 2026-11-30). main CI success |
| T-A 공통 계약 1.0.0 | 완료 | platform-common #4 |
| T-B reward 결과 이벤트 | 완료 | reward #5. Topic 선언에서 `reward.level.events`·`reward.experience.events`가 `producer-implemented` |
| T-C E1 계약 | 완료·병합됨. Codex 태스크 `893495cb`가 HEAD `270c46a`를 독립 재검토해 승인(2026-12-01 12:24 UTC)했고, T-A 1.0.0(`d59dc34`) 기준 검증(PASS 292/118, FAIL 0)도 통과했다. `e1-v0.1.0/README.md` 상태 표기를 실제 상태로 갱신했다 | ai-team #11(병합 `30e9f99`), PR #14 재검증 |
| T-D 프로비저닝 | 병합됨. 최신 main CI(`7fe2ebc`) success | infrastructure #7 |
| T-E user 프로필 이벤트 | 완료 | user #5 |
| T-H 진행 자동화 E 단계 | 완료 | ai-team #12. 자동화가 Node로 이전된 뒤(#17·#19·#20) `tests/project-automation.test.mjs`(`npm test`)가 실제 ROADMAP의 01~14·E0~E9를 검사한다. 기존 `tests/Test-ProjectAutomation.ps1`도 저장소에 남아 있다 |
| T-G platform-web | **미착수. V4.1 §3 게이트로 차단** | 저장소 없음(9.1) |
| E1-01 (V4.1 B-1) | **완료·병합됨**(2026-12-04 갱신) | user-service #6(`99cc03a`, 2026-12-02 병합). 후속 수정 #14(`ad9adfd`, 2026-12-03 병합)로 닉네임 검색 최소 길이·요청 한도를 적용했고, 후속 이슈 #7은 같은 시각 종결(COMPLETED)됐다. user-service main CI(`ad9adfd`) success. 구현 중 에이전트 사용 한도로 한 번 중단·재개됐다(2026-12-02 기록). 후속 개선 #15는 열려 있다(9.3) |
| E1-02~E1-08 | 미착수 | social·content 저장소 미생성, 코드 없음 |

진행 파일 `.ai/team-jegl/progress/common-platform.json`은 이 worktree에 없다. 운영 진행 상태는 Cezar 쪽 상태 디렉터리 기준이며, 이번 작업에서는 확인하지 않았다.

## 10. V4.1과 현재 설계(v3)·구현의 차이

| ID | V4.1 | 현재 (v3 문서·코드) | 영향 |
|---|---|---|---|
| G41-01 | 18개 논리 서비스. 논리 서비스 수와 물리 배포 수는 다르다(§4) | 15개 애플리케이션 서비스, 서비스 = 저장소 = 배포 단위(ADR 039) | Community, Adventure, AI Agent 3개 추가. 물리 배포 단위는 별도로 정해야 한다(C-03) |
| G41-02 | Group은 Community 소유(§4, §5) | Group·Membership·Invitation은 social 소유(SERVICE_OWNERSHIP 1장). E1 social 계약(#11)에 그룹 API와 이벤트 5종이 있다 | C-02 |
| G41-03 | Auth "Keycloak/OIDC 연계", 기술 기준 "Keycloak/OIDC/JWT"(§4) | ADR 009 Spring Authorization Server. auth-service가 OAuth2/OIDC AS·JWKS·MFA를 구현 | C-01. 2026-12-01 사용자 확정: SAS 유지, Keycloak은 OIDC 연계 후보 |
| G41-04 | 공통 공개 계약: ownerRef, homeSpaceRef, visibility(PUBLIC/PRIVATE/RESTRICTED), audienceScopeRef, policyVersion(§5) | Q-04 확정값은 항목별 PUBLIC·FOLLOWERS·PRIVATE. E1 user 계약이 이 값을 반영. 공간(space) 개념 없음 | C-06a. 매핑과 추가 필드로 확장할 수 있다 |
| G41-05 | Social: 피드·게시글·댓글 포함(§4) | Q-15(미결) 권장안은 "일반 게시판 제외, 숙의 의견과 활동 피드만" | Q-15 권장안을 V4.1 방향으로 갱신해야 한다(DECISIONS) |
| G41-06 | Asset: 다중 재화·권한 아이템·귀속·잠금(§7) | v3 asset은 단일 POINT Wallet·Item·Inventory. 미착수 | 신규 범위. asset 원장 설계(E6-01) 전에 반영한다. 포인트 이관 방식(D-V3-12)은 V4.1 §7.1 요구(백필·대사·cutover·롤백, 활성 원본 1개)와 맞다 |
| G41-07 | Reward: 칭호(TITLE) 추가, 사용자 간 칭호 부여는 feature flag OFF(§8) | reward에 배지 미구현, 칭호 없음 | E3-04 범위 확장 |
| G41-08 | Activity: 문제은행·평가·능력 프로필, 인증 상태 6종(§9) | Q-10 권장안은 인증 수준 4단계(SELF_REPORTED, EVIDENCE_ATTACHED, PEER_CONFIRMED, EXTERNAL_VERIFIED) | Q-10을 V4.1 상태 모델에 맞춰 다시 정리해야 한다. 상태와 수준은 서로 다른 축일 수 있다 |
| G41-09 | Schedule: 개인 중요도 override, sourceRef+occurrenceKey 투영(§6) | v3 schedule은 일정·반복·참석. 중요도 없음 | E2-02 범위 확장 |
| G41-10 | Adventure 서비스(이벤트·퀘스트, §8) | 없음 | 신규. V4.1 Phase 5 |
| G41-11 | AI Agent 서비스와 AI Gateway(사용량·예산·kill switch, §10) | ADR 048 "초기 AI 연동은 공통 인터페이스·모듈, 독립 AI Gateway는 후속". Q-20 미결 | C-07 **[비용]** |
| G41-12 | Admin frontend는 별도 앱, Admin API는 BFF 내부 모듈, 운영 역할 구분, MFA 권장(§4, §10) | ADR 037 "platform-web 내부 관리자". auth는 `administrator` boolean만 있음(GAP-07) | C-08. Admin UI는 §3 게이트로 차단 |
| G41-13 | 이벤트 envelope 필드 후보(§11) | CloudEvents 1.0 봉투(common-contracts 1.0.0, 1.1.0은 platform-common #5로 2026-12-03 병합) | C-04 |
| G41-14 | Topic 후보 `community.*`, `adventure.events`, `ai.agent.events`(§11) | 선언 파일에 없음. `social.group.events`가 candidate로 선언됨. `community.*` 이벤트 계약은 V41-C1로 승인·병합됐다(2026-12-07). 선언 반영은 아직 안 했다 | C-04, EVENT_CONTRACT_PLAN 8장 |
| G41-15 | 프론트 시작 게이트(§3) | v3 ROADMAP은 FE 트랙을 백엔드와 병행(T-G, E*-FE). Q-03은 "E1과 함께 platform-web 생성" | 모든 FE Task 차단(ROADMAP 7.4). Q-03과의 관계는 C-06 |
| G41-16 | 자원 기준 OCI ARM 2 vCPU / 12GB(§4) | INFRASTRUCTURE 자원 예산: 운영 상한 약 14 GiB(15개 서비스 기준), OCI shape 미확인(Q-25) | C-03 |
| G41-17 | Privacy·Calendar·Admin은 별도 서비스 없이 기존 도메인과 공통 계약으로 구현(§4) | v3 social에 Privacy 모듈이 있음 | 공개 정책 검사는 각 데이터 소유 서비스가 한다. 공통 공개 계약 스키마가 필요하다(platform-common 후속) |
| G41-18 | Challenge 그룹 챌린지·대결은 V4.1 Phase 6, Asset 원장 이전·다중 재화는 Phase 3(§12) | v3는 E3(챌린지·대결)이 E6(경제)보다 앞 | 순서가 바뀐다. ROADMAP 7장 대응표 |

## 11. V4.1 충돌 목록 (근거와 권장안)

충돌은 임의로 확정하지 않는다. "결정 대기" 항목은 [DECISIONS](DECISIONS.md)의 "V4.1 충돌 목록"과 Q 번호로 관리한다.

### C-01 인증 서버: Keycloak 표기와 ADR 009 — **확정(2026-12-01)**

- 근거: V4.1 §4의 Auth 책임은 "Keycloak/OIDC 연계", 기술 기준은 "Keycloak/OIDC/JWT"다. 기존 ADR 009는 Spring Security Authorization Server다. auth-service는 SAS로 OIDC AS·JWKS·Refresh 회전·세션 폐기·관리자 TOTP MFA를 이미 구현했다(PR #1·#6·#8·#9, V1~V6). 사용자는 앞서 "기존 설계 유지"를 결정했다.
- 결정: 사용자가 2026-12-01에 확정했다. **Spring Authorization Server를 유지한다(ADR 009).** V4.1의 Keycloak 표기는 도입 대상이 아니다. OIDC 연계 후보로만 기록한다(DECISIONS D-V41-01).
- 영향: 없음. auth-service 코드·계약·토큰 claim은 그대로다. V4.1 §4의 OIDC 연계 요구는 현 구현의 OIDC 표준 엔드포인트로 충족한다. 외부 IdP(Keycloak 포함) 연계가 실제로 필요해지면 그때 별도로 결정한다.

### C-02 Group 소유: Social → Community — **확정(2026-12-02, 안 A)**

- 결정: 사용자가 2026-12-02에 **Community로 시작(안 A)**을 확정했다(DECISIONS D-V41-07, Q-27). 아래 근거·선택지는 기록으로 남긴다.

- 근거: V4.1 §4 "Group→Community". §5에는 "기존 Group 데이터/ID 계약을 보존하며 Social에서 Community로 점진 이전. 기존 데이터를 임의 GLOBAL로 공개하지 않는다"라고 적혀 있다(V4.1 원문 보존 인용. 처리는 D-V41-07에 따라 처음부터 Community로 시작).
- 현재 상태
  - **구현과 데이터는 없다.** social-service 저장소가 없고 그룹 테이블과 운영 데이터도 없다(Group은 D-V41-07로 community 소유).
  - **계약 초안만 있다.** ai-team #11(`contracts/common-platform/e1-v0.1.0/social-service/`)에 들어 있는 그룹 관련 계약(superseded 대상)은 다음과 같다.
    - 그룹 API: `/api/v1/groups`, `/api/v1/me/groups`, `/groups/{groupId}`, members, join-requests, invitations, `/api/v1/me/invitations`
    - `social.group.events` 5종: created, member-joined, member-left, role-changed, invitation-created (superseded 대상)
    - Q-08 예약 구조(`GroupRoleKey`, `joinPolicy`, `memberLimit`)
    - `ActorContext.authority{groupId, role}`
  - **공통 계약은 GROUP을 그대로 둔다.** common-contracts 1.0.0의 PrincipalRef `GROUP`, ResourceRef `type=group`은 V4.1 §11("기존 PrincipalRef(USER/GROUP/SYSTEM) … 계약 유지")에 따라 유지된다.
- 영향 범위
  - 카탈로그(ai-team #13): `social-service`가 `Create = $true`로 등록됐다. `community-service` 항목은 없다.
  - infrastructure #7: 프로비저닝 DB 9개에 `community`가 없다. Topic 선언에서 `social.group.events`는 `candidate`다.
  - 로드맵
    - (확정 전 영향 기록, superseded) E1-03(social Group)은 E2-02 schedule, E3-01 challenge scope, E4-02 추천서, E5-01 deliberation의 선행이다.
    - (확정 전 영향 기록, superseded) E1 완료 기준(2.1)에 "social … 그룹·초대"가 있었다. 2026-12-02 community로 갱신했다.
    - challenge V2의 GROUP 참여 주체도 그룹 소유 서비스의 멤버십 조회 API에 의존한다.
- 선택지

  | 안 | 내용 | 장점 | 단점 |
  |---|---|---|---|
  | A **(권장)** | social에는 Group을 구현하지 않는다. 그룹 기능은 처음부터 community-service(CommunitySpace type CREW/TEAM, Membership, SpaceRole)로 구현한다. #11의 그룹 계약은 "출시 전 대체(superseded)"로 표시하고 community 계약 초안으로 옮긴다. `groupId`는 CommunitySpace ID와 같은 UUID v7 공간에 둔다. PrincipalRef `GROUP`·ResourceRef `group`은 계속 받는다(`type=group`은 CREW/TEAM 공간의 별칭) | 구현·데이터가 없어 이관 비용이 0이다. 이중 쓰기와 백필이 생기지 않는다 | community-service 저장소·DB·Topic이 새로 필요하다(Q-02 방식의 사용자 승인 대상). E1-03 이후 작업이 community 계약을 기다린다 |
  | B | #11대로 social에 Group을 구현한 뒤 나중에 community로 옮긴다(호환 API, 백필, 대사, 이벤트 병행 발행) | 계약이 이미 병합돼 있다 | 곧 옮길 코드를 만든다. 이관 비용과 위험이 커진다 |
  | C | 논리 서비스는 community로 두되, 초기 물리 배포는 social-service 저장소 안의 별도 모듈·스키마로 한다. 이후 분리한다 | 자원 절약(C-03) | 서비스 경계와 DB 소유가 흐려진다. 나중에 분리하는 이관이 필요하다 |

- 안 A의 이관 방법: 데이터 이관은 필요 없다. 대신 계약을 정리한다(MIGRATION_PLAN 5장).
  1. #11 social 계약의 그룹 부분은 `x-status: superseded` 표시와 함께 남긴다. 계약은 버전 폴더이므로 지우지 않는다.
  2. community 계약 초안에서 그룹 API를 공간 API로 다시 정의한다. 기존 경로 `/api/v1/groups/**`를 호환 경로로 둘지는 계약 리뷰에서 정한다.
  3. Topic은 `community.space.events`·`community.membership.events`로 한다. `social.group.events`는 선언 파일에서 `superseded`로 바꾼다. 발행된 적이 없어 소비자를 옮길 필요는 없다.
  4. 카탈로그에 `community-service`를 추가하고, infrastructure 프로비저닝 목록에 `community` DB를 추가한다. 둘 다 별도 PR이며 저장소 생성 승인 뒤에 한다.
- 이번 작업은 계약 파일·카탈로그·infrastructure를 고치지 않았다. 결정이 확정됐으므로(2026-12-02) 후속 PR에서 위 순서로 진행한다.

### C-03 자원: OCI ARM 2 vCPU / 12GB와 18개 서비스 — 결정 대기(Q-28)

- 근거
  - V4.1 §4: "기존 OCI ARM 2 vCPU / 12GB 기준으로 부하 측정 후 단계별 배포; 전체 JVM 동시 구동을 가정하지 않는다."
  - 단위 참고: 지침은 `12GB`로 적혀 있어 십진 `12 GB`(약 `11.18 GiB`)인지 이진 `12 GiB`(`12,288 MiB`)인지 단위가 명시되지 않았다(OCI Ampere A1은 보통 `GiB` 단위 할당). 아래 표는 서비스·인프라 추정을 `GiB`로 합산하고, 두 기준을 함께 판정한다.
  - 기존 추정(INFRASTRUCTURE 자원 예산, 실측 아님): 15개 서비스 메모리 상한 합 약 8.6 GiB, 운영 인프라 약 5.5 GiB(SeaweedFS `0.5 GiB` 포함 시; OCI Object Storage 사용 시 `0.5 GiB` 제외), 합계 약 14 GiB, 평시 상주 10~11 GiB.
  - shape 값 2 vCPU / 12GB는 지침에 적힌 사용자 제공값이다. **이번 작업에서 서버에 접근해 확인하지는 않았다.** OCI ARM의 OCPU와 vCPU 대응도 미확인이다.
- 계산 (추정, 같은 근거)
  - 18개 서비스 상한 합 ≈ 8.6 GiB + community 512 MiB + adventure 640 MiB + ai-agent 640 MiB ≈ **10.4 GiB**.
  - 여기에 인프라 5.5 GiB를 더하면 ≈ **15.9 GiB**다. 12GB에 들어가지 않는다.
  - CPU 상한 합은 9.5 이상이다. 2 vCPU에서 JVM 18개를 동시에 기동하면 기동 시간과 GC 경합이 커진다.
- 단계별 배포안 (비용 없음, 스택 변경 없음). 수치는 모두 추정이며 OPS-01a 실측 후 고친다. 아래 인프라 `≈ 4.3 GiB`에는 SeaweedFS(`0.5 GiB`)가 빠져 있다(Kafka 1.5, PostgreSQL 2.0, Redis 0.25, Nginx 0.06, Prometheus만 0.5). 비용 없는 SeaweedFS를 운영에 포함하면 인프라는 `≈ 4.8 GiB`다.

  | 단계 | 대상 (V4.1 Phase) | 서비스 | 서비스 상한 합 | 인프라 (SeaweedFS 0.5 제외 / 포함) | 합계 (OS 약 1 GiB 포함 시) | 판정 |
  |---|---|---|---|---|---|---|
  | D1 | 현재 MVP (Phase 1) | auth(768), user(512), challenge(512), reward(512), notification(640), web-bff(512) | `3,456 MiB` (`≈ 3.4 GiB`) | `≈ 4.3 GiB` / `≈ 4.8 GiB` | `≈ 7.7~8.2 GiB` (OS 포함 `≈ 8.7~9.2 GiB`) | `11.18 GiB`(12 GB)·`12 GiB` 모두 여유 |
  | D2 | Phase 2 | D1 + community(512), social(512), content(640), activity(512), schedule(512) | `6,144 MiB` (`6.0 GiB`) | `≈ 4.3 GiB` / `≈ 4.8 GiB` | `≈ 10.3~10.8 GiB` (OS 포함 `≈ 11.3~11.8 GiB`) | **실측 전 초과 가능.** OS·SeaweedFS 포함 `≈ 11.8 GiB`로 십진 12 GB(`≈ 11.18 GiB`)를 넘고, `12 GiB` 기준도 여유가 거의 없다. OPS-01a 실측으로 상한 축소(작은 서비스 384 MiB 등)와 최소 모니터링 유지가 필수다 |
  | D3 | Phase 3 이후 | D2 + asset, commerce, 이후 AI Agent, Adventure, Recommendation, Deliberation, Moderation | 10 GiB 이상 | `≈ 4.3 GiB` / `≈ 4.8 GiB` | 14 GiB 이상 | **12GB 초과.** 아래 선택이 필요하다 |

- D3(및 D2 한계 도달) 초과 시 선택지
  - (a) 실측 기반 상한 축소: SerialGC, `MaxRAMPercentage`, CDS·AOT 캐시. 비용은 없지만 효과는 실측 전에는 알 수 없다.
  - (b) 물리 통합 배포: 부하가 낮은 논리 서비스 여러 개를 하나의 배포 단위로 묶는다. 데이터 소유(스키마·DB 계정)는 분리한 채로 둔다. V4.1 §4 "논리 서비스 개수와 물리 배포 개수는 동일하지 않다"에 맞는 방향이다. 다만 ADR 002·003(MSA·Polyrepo)의 배포 단위 해석이 바뀌므로 **사용자 결정**이 필요하다.
  - (c) 선택 기능 서비스(AI Agent, Adventure, Recommendation)는 feature flag로 끄거나 필요할 때만 기동한다.
  - (d) **[비용]** OCI shape 증설이나 추가 인스턴스. Always Free 한도 안에서 가능한지는 미확인이다. 한도를 넘으면 과금된다(Q-25).
  - (e) **[비용 가능]** 비용 없는 운영 SeaweedFS(`0.5 GiB`, 포함 시 인프라 `4.8 GiB`) 대신 OCI Object Storage를 쓰면 그 `0.5 GiB`를 줄여 `4.3 GiB` 쪽으로 낮춘다. 무료 한도를 넘으면 과금된다.
- 권장안: D1은 비용 없이 진행한다. D2는 실측 전 초과 가능성이 있으므로 D2 배포 전에 OPS-01a로 실측하고 결과에 따라 (a)를 먼저 적용한다. D2 실측 후에도 부족하거나 D3 전에 (b)·(c)·(d)·(e) 중에서 사용자가 정한다. **비용이 생기는 (d)·(e)는 별도 승인 없이 진행하지 않는다.**

### C-04 이벤트 envelope와 Topic 이름 — **확정(2026-12-02, CloudEvents 유지)**

- 결정: 사용자가 2026-12-02에 **CloudEvents 유지 + 매핑**을 확정했다(DECISIONS D-V41-10, Q-29). actorRef 위치, `source` 허용 방식, `adventure.events` 이름은 아래 권장안을 기본으로 봉투 1.2.0 계약 리뷰에서 정한다.

- 근거: V4.1 §11은 envelope 후보 필드로 eventId, type, schemaVersion, occurredAt, actorRef, subjectRef, correlationId, causationId, payload를 나열했다. 또 "Kafka 도메인별 토픽, 기존 명칭 조사 전 변경 금지"라고 했다.
- 현재 봉투
  - 1.0.0: ADR 016 JSON + CloudEvents. platform-common `common-contracts` 1.0.0(main)이다. 필수 속성은 `specversion, id, source, type, subject, time, datacontenttype, dataschema, partitionkey, data`이고 `correlationid`·`causationid`·`traceparent`는 확장 속성이다.
  - 1.1.0: platform-common #5(2026-12-03 병합, `a90da95`, 9.3)로 main에 들어갔다. `source`·`type` 허용 목록에 social·content만 추가한다.
  - 운영 소비자: notification `WebNotificationEvents`는 `source`·`dataschema`가 정확히 일치하는지 검사한다(EVENT_CONTRACT_PLAN 4.1-4).
- 대조 결과는 [EVENT_CONTRACT_PLAN 8장](EVENT_CONTRACT_PLAN.md)에 있다. 요약하면 다음과 같다.
  - V4.1 후보 9개 중 7개(eventId, type, occurredAt, subjectRef, correlationId, causationId, payload)는 기존 CloudEvents 속성과 의미가 같고 이름만 다르다.
  - schemaVersion은 `type`의 `.vN`과 `dataschema` URN으로 이미 표현된다.
  - actorRef만 봉투 수준의 대응이 없다. 지금은 일부 이벤트의 `data`(E1 social `ActorContext`)에만 있다.
- 권장안
  - CloudEvents 봉투(1.0.0·1.1.0)를 유지한다. V4.1 필드명은 논리 이름으로 쓰고 매핑표로 관리한다.
    - CloudEvents 확장 속성 이름은 소문자 영숫자만 허용하므로 camelCase를 속성 이름으로 그대로 쓸 수 없다.
    - 이름을 바꾸면 운영 코드가 있는 3개 Topic의 생산자·소비자가 모두 깨진다.
  - actorRef는 둘 중 하나로 정한다(Q-29).
    - 봉투 1.2.0에 **선택** 확장 속성 `actorref`(PrincipalRef + actorKind)를 추가한다.
    - `data.actor`를 표준 필드로 둔다.
  - 1.1.0(#5)은 그대로 진행해도 V4.1과 충돌하지 않는다. 다만 V4.1 신규 생산자(community, activity, schedule, asset, adventure, ai-agent 등)가 생길 때마다 허용 목록을 고쳐야 한다. 허용 목록을 유지할지 `^/[a-z]+(-[a-z]+)*-service$` 패턴으로 바꿀지도 Q-29에서 정한다.
  - Topic: 기존 이름은 바꾸지 않는다. V4.1 후보 중 `activity.record.events`, `asset.transaction.events`, `reward.grant.events`, `schedule.events`는 기존 후보와 같다. `community.*`, `adventure.events`, `ai.agent.events`는 신규 후보다. `adventure.events`는 `<domain>.<aggregate>.events` 규칙의 예외가 된다. D-V3-06(`schedule.events`)과 같은 예외로 기록할지 다른 이름을 쓸지 정해야 한다.

### C-05 작업 경로 — 기존 결정 유지 (충돌 해소됨)

V4.1 §2는 backend `AI_TEAM_ROOT/projects/backend`, frontend `AI_TEAM_ROOT/projects/frontend`라고 적었다. 사용자 결정 Q-06(2026-11-30)에 따라 현행 `AI_TEAM_ROOT/projects/<repository>` 구조를 유지한다. 근거는 7장과 같다.
- `policies/global-instructions.md`
- `config/repositories.psd1`의 `ProjectsRoot`
- Cezar 등록과 worktree 보존

V4.1의 경로 표기는 역할 구분으로 해석한다. 추가 결정은 필요 없다.

### C-06 기존 사용자 결정과 V4.1

| 기존 결정 | V4.1 관련 절 | 판단 | 상태 |
|---|---|---|---|
| Q-04 프로필 공개 범위: 로그인 사용자 기본 공개(닉네임·이미지·자기소개·레벨), 항목별 PUBLIC·FOLLOWERS·PRIVATE, 검색 노출 끄기, 비로그인 비노출 | §5 visibility(PUBLIC/PRIVATE/RESTRICTED) + audience(GLOBAL/…/SELF, FOLLOWERS/CUSTOM). 기본값 제안은 닉네임·이미지·대표 칭호·레벨 GLOBAL | **(C-06a) 표현 차이.** 기본값 방향은 같다(GLOBAL ≈ 로그인 사용자 전체). 매핑 제안: Q-04 PUBLIC → PUBLIC+GLOBAL, FOLLOWERS → RESTRICTED+FOLLOWERS, PRIVATE → PRIVATE(SELF). 자기소개는 V4.1 기본값 목록에 없으므로 Q-04 값(로그인 공개)을 유지한다. 비로그인 비노출과 검색 노출 끄기는 V4.1에 없는 추가 제한이다. V4.1 "공개 상한을 임의 확대하지 않음"과 맞다. E1 user 계약(#11)의 enum은 바꾸지 않고 `homeSpaceRef`·`audienceScopeRef`·`policyVersion`을 선택 필드로 추가해 확장한다 | **확정(Q-30, 2026-12-02): 기존 값(Q-04) 유지 + 매핑**(D-V41-09) |
| Q-05 닉네임 규칙(일반 사용자 신규·변경 시 2~10자, 한글·영문·숫자·밑줄, 중복 허용, 30일 1회 변경) | §5 닉네임 GLOBAL, "정책 내 사용자 변경 가능" | 충돌 없음. Q-05가 그 "정책"이다 | 유지 |
| D-V3-12 포인트 이관 쓰기 중지 전환 | §7.1 "백필, 대사, cutover, 롤백 계획 우선. 활성 잔액 원본이 둘이 되지 않도록" | 충돌 없음. 쓰기 중지 전환에서는 활성 원본이 한 순간도 둘이 되지 않는다. V4.1 다중 재화 때문에 이관 대상 POINT를 공통 재화 `P`(CurrencyDefinition)에 매핑하는 단계가 추가된다(MIGRATION_PLAN 6장) | 유지 |
| 관리자 MFA(TOTP, 복구 코드, 대기·하드 잠금) 필수 | §10 "최소 권한 RBAC, MFA 권장" | 충돌 없음. 기존 필수 정책이 더 강하다. "권장"이라는 이유로 완화하지 않는다. Q-13(운영 역할 MFA)은 V4.1 운영 역할 구분(운영자·유저·콘텐츠·AI·이벤트·경제·신고·감사)에 맞춰 적용 범위를 다시 정한다 | 유지. Q-13 범위 갱신 |
| 프로필 이미지 5MB·JPEG·PNG·WebP·JPEG 꼬리 잘라내기 | §5 프로필 이미지 GLOBAL 기본, §4 Object Storage 필요 시 사용 | 충돌 없음 | 유지 |
| 음수 정정 제외 | §7.1 "음수 잔액 및 이중 지급 방지", §7.4 "강제 정책상 처리(만료/정정 등)는 별도 정책과 감사", §8 "부분 실패 재개 및 보상 처리" | 직접 충돌은 없다. 다만 V4.1의 만료·정정·회수 요구는 Q-12와 같은 긴장 관계에 있다. Q-12 권장안(REVOKE 원장 유형, 근거 필수, 동결 후 승인 차감)을 V4.1 "별도 정책과 감사"로 연결한다 | 유지. Q-12 계속 |
| 탈퇴 데이터 처리 보류(D-B13) | §5 "탈퇴/차단/권한 변경 즉시 또는 안전한 무효화", §13 AC "탈퇴·권한 변경 반영" | **긴장.** 계정 탈퇴 이벤트(`auth.account.withdrawn.v1`)가 보류 상태라 "탈퇴 반영" AC를 지금은 충족할 수 없다. 권장: 공간 탈퇴(멤버십 해제)·차단·권한 변경의 접근 무효화는 지금 구현한다. 계정 탈퇴 반영은 Q-14 결정까지 "보류"로 표시하고 구조만 둔다 | 결정 대기(Q-14에 통합) |
| Q-01 badge 흡수 | §4 Reward가 배지 소유 | 충돌 없음 | 유지 |
| Q-02 저장소는 해당 Phase 착수 때 생성 | §4 18개 논리 서비스 | 충돌 없음. community·adventure·ai-agent에도 같은 방식을 적용한다. 물리 통합 배포(C-03 b)를 택하면 저장소 수가 줄 수 있다 | 유지. 신규 3개는 Q-32. community만 2026-12-07 확정됐다(D-V41-13, 착수 때 공개 생성). adventure·ai-agent는 미결이다 |
| Q-03 platform-web은 E1과 함께 생성 | §3 프론트 시작 게이트. §1 "본 문서의 승인 게이트는 일반적인 자동 진행 지시보다 우선" | **충돌.** 저장소 생성과 앱 골격은 프론트 구현 착수이므로 게이트 승인 전에는 하지 않는다 | **확정(Q-31, 2026-12-02): 게이트 유지, 프론트 승인 때 생성**(D-V41-08). Q-03 대체 |
| Q-06 작업 경로 | §2 | C-05 | 유지 |

### C-07 AI Gateway 시점 (ADR 048)

ADR 048은 "독립 AI Gateway는 후속"이라고 정했다. V4.1은 AI Agent 서비스에 Gateway를 두고 Phase 4에 배치했다. V4.1이 최신 지시이므로 Phase 4로 갱신하자고 제안한다. ADR 변경이므로 승인을 받는다(Q-33). 외부 모델 비용(월 5만원 목표, 10만원 상한은 후보)은 **[비용]**이며, 실제 요금과 부하를 측정한 뒤 운영자가 확정한다(V4.1 §10).

### C-08 Admin 프론트 분리 (ADR 037)

ADR 037은 "platform-web 내부 관리자"다. V4.1 §4는 "Admin frontend는 별도 앱, Admin API는 BFF 내부 모듈"이다. Admin UI는 §3 게이트로 차단돼 있어 지금 막히는 작업은 없다. 프론트 승인 시점까지 정하면 된다(Q-34).

## 12. 열린·최근 PR의 V4.1 영향

| PR | 상태 | V4.1 영향 | 조치 |
|---|---|---|---|
| ai-team #11 E1 계약(user, social, content) | 병합(2026-12-01, `30e9f99`) | user: Q-04·Q-05 반영분은 유지하고, V4.1 공개 계약 필드는 선택 필드 추가로 확장한다(C-06a). social relationship(팔로우·차단·뮤트)은 V4.1 Social 책임과 같다. **social 그룹 부분은 C-02 확정(2026-12-02, D-V41-07)에 따라 superseded 대상이다.** content: V4.1 §5의 `homeSpaceRef`·`visibility`·`audienceScopeRef`를 반영해야 한다. HEAD `270c46a`는 Codex `893495cb` 독립 재검토 승인을 받았고 T-A 1.0.0 기준 검증(PASS 292/118, FAIL 0)을 통과했다. `e1-v0.1.0/README.md` 상태 표기도 실제 상태로 갱신했다 | 계약 본문은 이번에 고치지 않는다. Q-27·Q-30이 확정됐으므로(2026-12-02) 다음 계약 버전(또는 community 계약)으로 갱신한다. Q-07 팔로우 확정값(공개 즉시·비공개 승인)도 다음 계약 버전에서 `followApproval` 값으로 반영한다 |
| ai-team #12 T-H 진행 자동화 | 병합 | ROADMAP의 E0~E9 행을 읽는다. V4.1 Phase(0~8)를 새 행으로 추가하면 자동화 Phase 목록과 테스트 기대값(01~14, E0~E9)이 바뀐다 | V4.1 Phase는 E 행으로 추가하지 않고 ROADMAP 7장에 대응표로만 둔다(Q-35 확정 2026-12-02). 문서 갱신 후 `tests/Test-ProjectAutomation.ps1`을 다시 실행해 확인했다(PR 본문) |
| ai-team #13 E1 카탈로그 | 병합 | social·content는 `Create = $true`이고 community는 없다 | 안 A가 확정됐으므로(2026-12-02) community-service 추가 PR을 낸다(저장소 생성은 Q-32). social은 relationship 범위로 그대로 유효하다 |
| ai-team #24 V41-C1 Community/Privacy 계약 | 병합(2026-12-07, `840ef90`). 독립 리뷰 cezar task `971199c3`가 HEAD `4220f8f`를 승인했다(9.3) | V41-C1 승인 조건을 충족했다. community 계약이 #11 그룹 계약을 대체한다(superseded). 봉투 1.2.0과 `resource-publication` 1.0.0은 platform-common 변경 **요청**일 뿐이며 반영·배포되지 않았다. 개설권 흐름은 Asset 의존 계약(OPENING_FLOW 3장)에 기대지만 asset 계약(V41-A1)과 구현은 없다 | platform-common 1.2.0·공통 공개 계약 PR, infrastructure `community.*` Topic·DB PR, 카탈로그 community-service 항목(저장소는 D-V41-13에 따라 Community 개발 착수 때 공개 생성), V41-A1 리뷰에서 의존 계약을 대조하고 CT-27~CT-29 실행. Q-08과 미결 정책값은 그대로 둔다 |
| platform-common #5 봉투 1.1.0 | 병합(2026-12-03, `a90da95`). main CI success. 독립 리뷰는 cezar task(9.3) | 충돌 없음(추가만 함). 신규 생산자가 생길 때마다 허용 목록 확장이 다시 필요하다. actorRef는 다루지 않는다 | Q-29(CloudEvents 유지, 2026-12-02 확정)의 세부는 1.2.0에서 반영한다 |
| infrastructure #7 T-D | 병합. 최신 main CI(`7fe2ebc`) success | 프로비저닝 DB에 community·adventure·ai-agent가 없다. Topic 선언에 V4.1 신규 후보가 없다 | Q-27·Q-29 확정(2026-12-02)에 따라 선언 추가 PR. 프로비저닝이 멱등이라 DB를 추가할 수 있다 |

## 13. 진행 가능한 작업과 차단 작업 (2026-12-01)

### 13.1 지금 진행 가능 (사용자 결정 대기 없음, 기존 저장소, 백엔드·계약)

| 작업 | 저장소 | 근거 |
|---|---|---|
| ~~platform-common #5 독립 리뷰와 병합 카드~~ | platform-common | 완료: 2026-12-03 병합(`a90da95`, 9.2). 독립 리뷰는 cezar task `135fc67b`·`2456d9f8`(GitHub 리뷰 기록이 아닌 cezar task 리뷰, 9.3) |
| ~~E1-01 user 타인 조회·검색·공개 범위~~ | user-service | 완료: user-service #6·#14 병합(9.4). #6 독립 리뷰는 cezar task `f4aedbfa`(GitHub 리뷰 기록이 아닌 cezar task 리뷰, 9.3). 착수 근거: T-C 승인 충족(#11 HEAD `270c46a` Codex `893495cb` 독립 재검토 승인, T-A 1.0.0 검증 PASS 292/118), Q-04·Q-05 확정. V4.1 확장 필드는 선택 필드로 예약한다 |
| E1-08 auth 안정화(일반 MFA 확인, Back-Channel Logout, `registered.v1`) | auth-service | V4.1 Phase 1 "Auth 안정화". 결정 불필요 |
| E3-04a reward Badge 모듈과 `badge.award.events` 발행(봉투 호환) | reward-service | T-B 완료. V4.1 §8 Reward 소유. 칭호(TITLE)는 별도 Task로 분리한다(정책 미결) |
| OPS-01a 서비스별 메모리·기동 시간 실측과 컨테이너 상한 | infrastructure | C-03 해소에 필요. 비용 없음, 운영 배포 없음 |
| ~~V41-C1 Community/Privacy 계약 초안 작성~~ | ai-team(계약) | 완료: ai-team #24 병합(2026-12-07, `840ef90`). 독립 리뷰 cezar task `971199c3`가 HEAD `4220f8f`를 승인했다(GitHub 리뷰 기록이 아닌 cezar task 리뷰, 9.3). platform-common 변경 요청(봉투 1.2.0, `resource-publication` 1.0.0)은 반영·배포되지 않았다. Asset 연동은 V41-A1 대기다 |
| V41-C2 Admin 감사 기록·feature flag 공통 계약 초안 | ai-team(계약) | V4.1 Phase 1. 감사 필드는 V4.1 §10에 있다(actor/target/reason/time/before-after/requestId). 권한 매트릭스(D-B16)는 예약만 한다 |
| BFF 서버 측 API 계약(user 확장 프록시) | web-bff | V4.1 §3.2 허용(서버 측 BFF, OpenAPI). E1-01 계약을 따른다 |

### 13.2 차단

| 작업 | 차단 원인 | 해소 조건 |
|---|---|---|
| T-G platform-web, E1-06·E2-05·E3-05·E4-04·E5-05·E6-04·E7-04·E8-04의 화면 부분, Admin Console UI | `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3) | 사용자 명시 승인. AGENTS "프론트엔드 승인 상태" |
| E1-03 그룹(→ community), community-service 저장소, community DB·Topic | Q-27 확정(2026-12-02, Community로 시작). V41-C1 승인은 충족됐다(2026-12-07, #24 `840ef90`). 저장소는 Q-32 community 부분이 확정됐다(2026-12-07, D-V41-13). Community 개발 착수 때 `Team-JEGL/community-service`를 공개로 생성하며, 아직 만들지 않았다. 역할 실제 값(Q-08, ROADMAP 4.2 E1-03 선행)은 미결이고, 계약에는 구조만 있다 | Community 개발 착수(저장소 생성·카탈로그·DB·Topic 연결). E1-03 완료에는 Q-08도 필요하다 |
| E1-02 social Relationship | Q-07 팔로우 부분 확정(2026-12-02, 공개 즉시·비공개 승인). 차단·뮤트 세부 효과는 확정(D-V41-16). social 저장소 생성은 Q-02로 승인된 범위지만 이번 작업은 만들지 않는다 | Q-07 차단·뮤트 세부 효과는 D-V41-16 참조 |
| E1-04·E1-05 content | content 저장소 생성(Q-02 승인 범위). E1-05는 Q-09가 필요. 공개 계약은 Q-30 확정(기존 값 유지 + 매핑) | 저장소 생성 착수, Q-09 결정 |
| E3-01 challenge 그룹·전체 참여, E2-02 schedule, E4-02, E5-01 | E1-03(→ community, Q-27 확정) | community 계약(V41-C1) 승인은 충족됐다(2026-12-07). 남은 조건은 community 멤버십 조회 API 구현(E1-03, 착수 때 저장소 생성)이다 |
| E7-00 auth 역할·roles claim(V4.1 Phase 1 Admin 인증) | D-B16 권한 매트릭스, Q-13 | 결정 후 |
| E6-01 asset(다중 재화 포함) | V4.1 §7 세부 정책 미결(재화 발행권·교환·만료), Q-26 | 착수는 V4.1 Phase 3. 미결 정책은 미정 인터페이스로 격리 |
| AI Agent·Adventure 서비스 | Q-33(ADR 048), Q-32(저장소), Q-20 **[비용]** | 결정 후 |
| D3 배포 | Q-28 | OPS-01a 실측 후 결정 |

첫 병렬 묶음(동시 3개)과 Acceptance Criteria는 [ROADMAP 7.3](ROADMAP.md#73-v41-첫-병렬-묶음-동시-3개)에 있다.
