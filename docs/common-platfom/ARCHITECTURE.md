# Architecture — v3.0

이 파일이 v3 지시의 `COMMON_PLATFORM_ARCHITECTURE_V3.md` 역할을 한다(별도 파일을 만들지 않음). 문서 이름 대응은 [README](README.md#문서-이름-대응)에 있다.

- 상태: Architecture v3.0 설계 기준(2026-11-30, Expansion Phase 0 Assessment). v1.0.0의 원칙과 스택은 v3와 충돌하지 않는 범위에서 유지한다.
- v3 원문 중 아키텍처 절(§4·§7·§8·§9·§10)은 아래 1장에, §5는 [SERVICE_OWNERSHIP](SERVICE_OWNERSHIP.md) 0장에 그대로 옮겼다. 기능 요구(§2·§6·§12)는 [PLATFORM_REQUIREMENTS](PLATFORM_REQUIREMENTS.md), 로드맵(§11)은 [ROADMAP](ROADMAP.md), 실행 규칙(§13)은 [AGENTS](AGENTS.md)에 있다.
- 서비스별 책임·데이터·API·Topic은 [SERVICE_OWNERSHIP](SERVICE_OWNERSHIP.md), 이벤트는 [EVENT_CONTRACT_PLAN](EVENT_CONTRACT_PLAN.md), 현재 구현과의 차이는 [ARCHITECTURE_GAP_ANALYSIS](ARCHITECTURE_GAP_ANALYSIS.md)를 본다.

## 1. v3.0 설계 기준 (원문)

### 4. 아키텍처 원칙

- Domain-driven Microservice Architecture
- Modular Architecture within each service
- Event-driven Architecture
- Database ownership per service
- API-first and Contract-first development
- Test-driven Development
- Backward-compatible migration

기능마다 독립 서비스를 생성하지 않는다.

서비스 분리 여부는 다음 기준으로 판단한다.

1. 도메인 책임
2. 데이터 소유권
3. 트랜잭션 일관성
4. 변경 응집도
5. 서비스 간 의존성
6. 독립 확장 필요성
7. 운영 비용

각 서비스 내부 기능은 독립 모듈로 구성한다. 추후 필요할 경우 별도의 서비스로 분리할 수 있어야 한다.

다른 서비스의 데이터베이스에 직접 접근하지 않는다.

> v3 원문 §5(최종 서비스 구성)는 [SERVICE_OWNERSHIP 0장](SERVICE_OWNERSHIP.md#0-v3-최종-서비스-구성-원문)으로 옮겼다. 이 파일의 `| 이름 |` 행은 `tests/project-automation.test.mjs`와 `tests/Test-ProjectAutomation.ps1`이 카탈로그와 대조하므로 3장 저장소 표에만 둔다.

### 7. 공통 참조 모델

개인 및 그룹을 공통 소유 주체와 참여 주체로 지원한다.

PrincipalRef:

- type: USER, GROUP, SYSTEM
- id: UUID

ParticipationScope:

- INDIVIDUAL
- GROUP
- GLOBAL

ResourceRef:

- namespace
- type
- id

ResourceRef는 서비스 간 리소스 참조를 위한 계약이다.

새로운 외부 프로젝트가 추가되더라도 기존 서비스 전체의 Enum을 수정할 필요가 없도록 확장 가능하게 설계한다.

리소스 존재 여부, 접근 권한 및 실행 가능 여부는 해당 도메인에서 검증한다.

공통 계약을 관리하되 모든 서비스가 거대한 공통 구현 라이브러리에 종속되지 않도록 한다.

### 8. 데이터 소유권

| Data | Source of Truth |
|---|---|
| Account, Authentication | Auth |
| User Profile | User |
| Relationship, Letter | Social |
| Group(CommunitySpace CREW/TEAM), Membership, Invitation | Community (D-V41-07. v3 원문은 Social 소유였으나 superseded) |
| Content, Rating, Personal Ranking | Content |
| System Recommendation | Recommendation |
| Activity Record | Activity |
| Challenge, Competition, Progress | Challenge |
| Schedule, Attendance | Schedule |
| Procedure, Document, Resolution | Deliberation |
| Report, Investigation, Sanction | Moderation |
| Item, Inventory, Point Balance | Asset |
| Order, Trade, Auction | Commerce |
| Badge, Experience, Level | Reward |
| Notification | Notification |

다른 서비스에서 필요한 데이터는 API, 이벤트 또는 조회 모델을 사용한다.

### 9. Event Architecture

기존 Kafka 도메인별 Topic 구조를 유지한다.

Topic 후보:

- auth.account.events
- user.profile.events
- social.relationship.events
- ~~social.group.events~~ (superseded: Group은 community-service 소유로 확정, `community.space.events`·`community.membership.events`로 대체. D-V41-07)
- social.recommendation.events
- content.catalog.events
- content.preference.events
- activity.record.events
- challenge.participation.events
- challenge.competition.events
- schedule.events
- deliberation.procedure.events
- deliberation.resolution.events
- moderation.report.events
- moderation.sanction.events
- asset.transaction.events
- commerce.transaction.events
- commerce.auction.events
- reward.grant.events
- notification.events

위 명칭은 신규 계약 설계 후보이며 기존 Topic을 임의로 변경하지 않는다.

필수 정책:

- Transactional Outbox
- Inbox
- Idempotency
- Event Versioning
- Retry
- Dead Letter Queue
- Correlation ID
- Causation ID
- Audit Trail

이벤트 소비자는 중복 이벤트와 순서 변경 가능성을 고려한다.

분산 작업은 재시도, 상태 추적 및 실패 복구를 지원한다.

### 10. 기술 스택

- Backend: Kotlin, Spring Boot
- Frontend: React, TypeScript, Vite
- Database: PostgreSQL
- Migration: Flyway
- Event Backbone: Kafka
- Authentication: OAuth 2.0, OIDC, JWT
- Cache: Redis when required
- File Storage: S3-compatible Object Storage
- Testing: TDD, Testcontainers
- CI/CD: GitHub Actions
- Deployment: Docker, Nginx
- Design: Figma
- Documentation: Notion and GitHub

기존 서비스의 실제 Java, Kotlin, Spring Boot, Gradle 버전은 저장소 설정을 기준으로 유지한다.

불필요한 기술 스택 변경은 하지 않는다.

## 2. v1.0에서 유지하는 원칙

MSA, Polyrepo, Hexagonal Architecture, 서비스별 데이터 소유권, REST 동기 통신, Kafka 비동기 통신, Eventual Consistency, 독립 빌드·테스트·배포, 점진적 확장. 서비스 간 DB 직접 접근 금지. v3 §4의 Domain-driven Microservice, 서비스 내부 모듈화, Contract-first, Backward-compatible migration을 여기에 더한다.

서비스 내부는 v3 §6의 Modules 목록을 패키지 단위 모듈로 둔다. 모듈끼리는 같은 서비스 안에서도 상대 모듈의 테이블을 직접 쓰지 않고 모듈의 application 포트로만 호출한다. 이렇게 해야 나중에 모듈을 별도 서비스로 분리할 수 있다(v3 §4).

## 3. 저장소 및 책임

이 표는 global-instructions의 P1-b 판정에 쓰이고, `tests/project-automation.test.mjs`(Node)와 `tests/Test-ProjectAutomation.ps1`(Windows PowerShell)이 `config/repositories.psd1`의 저장소 목록과 **정확히 일치하는지** 검사한다. 마일스톤 2 착수 준비로 `social-service`, `content-service`, `community-service`, `asset-service`에 공개 생성(`Visibility = Public`)을 명시했다. 실제 생성은 사용자가 42jeelee 계정으로 실행하며, 필수 CI에 비밀정보 스캔을 포함한다(Q-02 변경, 2026-12-10). `platform-web`(ggyaal)은 V4.1 §3 프론트 게이트에 따라 **프론트 시작 사용자 승인(`FRONTEND_IMPLEMENTATION_APPROVED = true`) 때 생성하며, 승인 전에는 생성하지 않는다**(Q-31 확정 2026-12-02, DECISIONS D-V41-08. 기존 Q-03 "E1과 함께 생성"을 대체).

| Team-JEGL 저장소 | 책임 | v3 상태 | 저장소 현황 (2026-11-30) |
|---|---|---|---|
| ai-team | AI 개발팀 관리 (별개 프로젝트) | 유지 | 있음 |
| infrastructure | 통합 인프라 및 운영 | 유지 | 있음 |
| platform-common | 공통 기술 라이브러리 + 공통 계약 산출물 | 유지 | 있음 |
| auth-service | 계정, 인증, 토큰, 권한, 외부 계정 연결, 이용 제한·정지 집행 | Existing | 있음 |
| user-service | 프로필, 환경설정, 공개 범위, 사용자 검색 | Extend | 있음 |
| challenge-service | 챌린지, 대결, 참여, 진행, 기여, 결과 | Extend | 있음 |
| reward-service | 배지, 업적, 경험치, 레벨, 보상 지급 결정 | Extend | 있음 |
| notification-service | 웹 알림, 이메일, SSE, 예약 알림, 외부 메신저 | Extend | 있음 |
| web-bff | 웹 세션, OAuth 클라이언트, API 조합 | Extend | 있음 |
| social-service | 관계, 추천서, 소셜 피드, 프라이버시 (그룹·초대는 community-service로 이동, D-V41-07) | New | 없음 |
| content-service | 콘텐츠 카탈로그, 평점, 개인 순위, 컬렉션 | New | 없음 |
| community-service | 커뮤니티 공간, 멤버십, 가입, 초대 | New | 없음 |
| asset-service | 아이템, 인벤토리, 지갑, 포인트 원장 | New | 없음 |
| activity-service | 활동 기록과 인증 | New | 없음 |
| ai-agent-service | Agent와 AI Gateway를 별도 모듈과 실행 진입점으로 운영 (D-V41-26) | New | 없음 |
| platform-web | 사용자 및 관리자 UI (프론트엔드 저장소) | 유지 | 없음 |

**v3 계획 서비스 (저장소 생성 전, 카탈로그 미등록).** 아래 5개는 v3 §5로 확정된 서비스이고, `media-service`는 2026-12-22 사용자 결정(D-V41-82)으로 추가했다. Q-02(2026-12-10 변경)에 따라 해당 Expansion Phase 착수 때 그 서비스 저장소의 공개 생성을 카탈로그에 명시한다. 생성에 앞서 `config/repositories.psd1` 항목과 위 저장소 표의 행을 같은 PR에서 함께 추가한다. 그때까지는 이름을 백틱으로 표기해 P1-b 판정과 `tests/project-automation.test.mjs`·`tests/Test-ProjectAutomation.ps1`의 카탈로그 대조 대상에서 뺀다.

| 계획 서비스 | 책임 | v3 상태 | 저장소 현황 (2026-11-30) |
|---|---|---|---|
| `recommendation-service` | 시스템 추천 | New | 없음 |
| `schedule-service` | 통합 일정과 참석 | New | 없음 |
| `deliberation-service` | 범용 절차·숙의·재판·거버넌스 | New | 없음 |
| `moderation-service` | 신고, 조사, 제재 결정 | New | 없음 |
| `commerce-service` | 상점, 거래, 경매, 정산 | New | 없음 |
| `media-service` | AI 생성 그림 수집·검수·공개 (D-V41-82, 2026-12-22 추가) | New | 없음 |

`badge-service`는 v1.0 표에 있었지만 v3 §5에 없다. v3 §8이 Badge를 Reward 소유로 정했으므로 이 표에서 뺐다. 저장소는 만들어진 적이 없다. Q-01(2026-11-30 확정)에 따라 PR #10에서 카탈로그 항목을 제거했으며 `badge_db`는 보존한다([DECISIONS](DECISIONS.md)).

로컬 경로와 계정은 [ARCHITECTURE_GAP_ANALYSIS 7장](ARCHITECTURE_GAP_ANALYSIS.md#7-작업-경로와-계정-매핑)을 따른다. 현행 경로는 `AI_TEAM_ROOT/projects/<repository>`다. 백엔드·인프라·ai-team은 42jeelee, 프론트엔드(platform-web)는 ggyaal이며 에이전트와 GitHub 신원은 별개다.

## 4. 연결 구조

```mermaid
flowchart LR
  Browser --> Nginx
  Nginx --> Web[platform-web]
  Nginx --> BFF[web-bff]
  Nginx --> Auth[auth-service OP]
  BFF -->|REST 사용자 토큰| Domain[도메인 서비스 13개]
  Domain -->|Outbox → Kafka| Kafka[(Kafka KRaft)]
  Kafka --> Domain
  Domain --> PG[(PostgreSQL 서비스별 DB)]
  BFF --> Redis[(Redis 세션)]
  Domain -.필요 시.-> OS[(S3 호환 Object Storage)]
```

PostgreSQL 단일 인스턴스에 서비스별 DB와 접근 계정을 분리한다. 현재 `infrastructure`가 만드는 DB는 auth_db, user_db, reward_db, challenge_db, badge_db, notification_db 6개다. 신규 서비스 DB 추가 절차는 [MIGRATION_PLAN 2장](MIGRATION_PLAN.md#2-인프라-db와-topic-추가)에 있다. BFF 세션은 Redis를 사용한다(구현됨).

## 5. 서비스 의존성 그래프

실선은 동기 REST이며 화살표는 "호출하는 쪽 → 호출받는 서비스" 방향이다. 점선은 Kafka 이벤트이며 화살표는 "발행 서비스 → 구독 서비스", 즉 이벤트가 흐르는 방향이다. 점선의 라벨은 이벤트 종류다. 모든 도메인 서비스는 auth-service의 JWKS로 토큰을 검증하므로 auth 의존은 그리지 않았다.

```mermaid
flowchart TB
  BFF[web-bff] --> USER & SOCIAL & COMMU[community] & CONTENT & REC & ACT & CHAL & SCHED & DELIB & MOD & ASSET & COM & REW & NOTI & MEDIA[media]
  AUTH[auth] -. account .-> USER
  USER -. profile .-> SOCIAL
  CONTENT -. catalog .-> ACT
  ACT -. activity .-> CHAL & REC & SCHED
  SOCIAL -. relationship .-> CHAL & SCHED & DELIB & REC
  COMMU -. community.space/community.membership .-> CHAL & SCHED & DELIB & REC & SOCIAL
  CONTENT -. preference .-> REC
  CHAL -. participation/competition .-> REW & SCHED & NOTI & REC
  DELIB -. resolution 실행 요청 .-> SCHED & CHAL & SOCIAL & COMMU & MOD & ASSET & COM
  MOD -. trial 요청 .-> DELIB
  MOD -. sanction .-> AUTH & SOCIAL & COMMU & CONTENT & ASSET & COM & CHAL
  REW -. reward.grant .-> ASSET
  COM -->|예약·확정 REST| ASSET
  ASSET -. asset.transaction .-> COM & NOTI
  SCHED -. schedule .-> NOTI
  SOCIAL & COMMU & DELIB & MOD & COM & REW -. 알림 대상 이벤트 .-> NOTI
```

V4.1 갱신(2026-12-02, D-V41-07): 그룹(공간)·멤버십 이벤트의 발행자는 Social이 아니라 Community다(`community.space.events`, `community.membership.events`). Social은 관계(`social.relationship.events`)와 추천서만 발행한다. `social.group.events`는 superseded다.

2026-12-22 추가(D-V41-82·89): web-bff → media-service는 비공개·승인 대기 그림 조회 경로다. 공개 사본은 `img.ggyaal.com`에서 바로 제공되므로 이 경로를 거치지 않는다.

순환 구조는 두 곳이다. 각 방향의 통신 수단을 다르게 정해 결합을 끊는다.

- commerce ↔ asset: commerce → asset은 예약·확정·해제를 동기 REST로 호출한다. 즉시 결과가 필요하기 때문이다. asset → commerce는 `asset.transaction.events`로만 알린다.
- moderation ↔ deliberation: moderation은 재판 개시를 실행 요청 이벤트로 보낸다. deliberation은 평결을 `deliberation.resolution.events`로 발행한다. 제재 결정과 집행은 moderation과 각 소유 서비스가 맡는다(v3 §6.10).

## 6. 서비스 경계 결정 근거 (v3 §4 기준, §13 규칙 16)

| 결정 | 근거 (v3 §4의 7개 기준 중 해당 항목) |
|---|---|
| social-service 신설 | 관계·그룹은 user 프로필과 변경 주기가 다르다(변경 응집도). 그룹 권한은 challenge·schedule·deliberation이 공통으로 참조한다(서비스 간 의존성). 소유 데이터: Relationship, Group, Letter. **V4.1 갱신(2026-12-02, D-V41-07): Group은 community-service 소유로 확정됐다. social 소유 데이터는 Relationship, Letter다** |
| content-service 신설 | 카탈로그와 취향 데이터는 다른 도메인과 트랜잭션을 공유하지 않는다(트랜잭션 일관성). 외부 API 연동 부하를 따로 확장할 수 있다(독립 확장) |
| recommendation-service 신설 | 읽기 전용 조회 모델과 계산 부하가 원본 도메인과 다르다(독립 확장). 원본 데이터를 소유하지 않는다 |
| activity-service 신설 | 활동 인증은 content·challenge·schedule이 공통으로 쓰는 사실 기록이다. 각 도메인의 판정 로직과 분리한다(도메인 책임) |
| schedule-service 신설 | 여러 도메인의 일정을 한 캘린더로 제공한다. 원본 상태는 각 도메인이 판단한다 |
| deliberation-service 신설 (토론·재판 통합) | 같은 절차 엔진을 템플릿과 정책만 달리해 쓴다(v3 §6.9). 재판 필수 정책은 템플릿 정책으로 강제한다 |
| moderation-service 신설 | 신고·조사·제재 결정은 플랫폼 전역 권한이 필요하다. 일반 거버넌스 권한과 분리한다 |
| asset-service 신설 (Item·Inventory·Wallet 단일 서비스) | 포인트와 아이템 교환을 하나의 ACID 트랜잭션으로 처리해야 한다(트랜잭션 일관성, v3 §6.11) |
| commerce-service 신설 | 주문·입찰·정산 상태는 자산 이동과 수명이 다르다. 최종 이동은 asset 트랜잭션에 위임한다 |
| badge-service 미생성, reward 흡수 | v3 §8이 Badge를 Reward 소유로 정했다. 저장소가 없어 이관 비용이 없다. v3 지시로 확정됐고 ADR 028을 대체한다. Q-01로 확정됐다. 남은 일은 카탈로그 정리 PR이다 |
| media-service 신설 (2026-12-22, D-V41-82) | 그림 수집·검수·공개는 재화·아이템 원장과 트랜잭션을 공유하지 않고 수명 주기(검수 대기·반려 삭제)와 저장소(R2)가 다르다(도메인 책임, 독립 확장). asset-service는 재화·아이템만 맡는다 |
| 포인트 원장 reward → asset 이관 | v3 §8이 Point Balance를 Asset 소유로 정했다. 절차는 [MIGRATION_PLAN 3장](MIGRATION_PLAN.md#3-포인트-원장-reward--asset-이관) |
| AI Gateway 미분리 | v3 §12에 따라 deliberation 내부 모듈(AI Agent)과 공통 인터페이스로 시작한다 |

## 7. 기술 스택 (v1.0 유지, 실제 버전)

v3 §10에 따라 저장소 설정의 실제 버전을 기준으로 유지한다. 2026-11-30 origin/main 기준 값이다.

| 항목 | 실제 값 | 근거 |
|---|---|---|
| Java | toolchain 25 | 각 서비스 `build.gradle.kts`의 `jvmToolchain(25)` |
| Kotlin | 2.4.21 | 6개 서비스 `build.gradle.kts`, platform-common `gradle/libs.versions.toml` |
| Spring Boot | 4.2.0 | 위와 같음 |
| Gradle Wrapper | 9.7.0 (auth-service만 9.9.2) | 각 `gradle/wrapper/gradle-wrapper.properties`, auth-service PR #5 |
| 영속 계층 | Spring JDBC (`spring-boot-starter-jdbc`), Flyway SQL | 6개 서비스 모두 JPA 미사용. v1.0의 "Spring Data JPA"와 다르다 → GAP-11 |
| Kafka | 4.3.1 KRaft 단일 브로커 | infrastructure `compose.yaml`, PR #2·#6 |
| PostgreSQL / Redis | 18.7 / 8.10.3 | infrastructure `compose.data.yaml` |
| Object Storage (로컬·CI) | SeaweedFS 4.55 (MinIO 아님) | infrastructure PR #5 → GAP-12 |
| Object Storage (운영, 생성 이미지) | Cloudflare R2, 공개 도메인 `img.ggyaal.com` (그 밖의 운영 저장은 OCI 계획 유지) | DECISIONS D-V41-80·81 (2026-12-22) |
| 메일 (로컬·CI / 운영) | Mailpit / Resend | infrastructure PR #5, notification-service README |

프론트엔드 스택(React, TypeScript, Vite 등)은 v1.0 기준을 유지한다. platform-web 저장소가 없어 실제 버전은 미확인이다.

## 8. 공통 라이브러리와 공통 계약

platform-common은 Gradle 멀티모듈이다. 현재 모듈은 common-bom, common-core(UUID v7), common-web(RFC 9457), common-kafka(CloudEvents 코덱, 재시도·DLT 설정), common-test다. 기술 코드만 공유하고 도메인 모델, 비즈니스 로직, Entity, Repository, 서비스별 DTO와 DB 구조는 공유하지 않는다.

v3 §7("거대한 공통 구현 라이브러리 종속 금지")에 따라 다음과 같이 정한다.

- 공통 계약은 JSON Schema와 OpenAPI 컴포넌트 산출물로 배포한다. 여기에는 CloudEvent 봉투, Problem, PrincipalRef, ResourceRef, ParticipationScope가 포함된다. 서비스는 스키마로 계약을 검증하며 Kotlin 타입 공유를 강제하지 않는다. 이는 계약 초안 P1·D-C11을 이어받은 것이다.
- 구현 모듈(common-web, common-kafka 등)은 선택해서 쓴다. 현재 6개 서비스는 platform-common에 의존하지 않는다. 이 상태와 Phase 03 완료 기준의 차이는 GAP-03이다.
- GitHub Packages, SemVer, BOM과 Version Catalog 원칙은 유지한다. 서비스별 API·이벤트 계약은 각 서비스 저장소의 `contracts/`가 원본이다.

## 9. V4.1 반영 메모 (2026-12-01)

- V4.1 서비스 구성(18개 논리 서비스)과 소유권 원문은 [SERVICE_OWNERSHIP](SERVICE_OWNERSHIP.md)의 V4.1 절에 있다. 논리 서비스는 물리 배포 단위와 같지 않다.
- V4.1 기술 기준의 "Keycloak/OIDC/JWT" 표기: 인증 서버는 Spring Authorization Server를 유지한다(ADR 009, D-V41-01, 2026-12-01 사용자 확정). Keycloak은 OIDC 연계 후보로만 기록한다.
- 그 밖의 기술 기준(Kotlin/Spring Boot, PostgreSQL/Flyway, Kafka, React/TypeScript/Vite, Docker/Nginx, GitHub Actions, TDD/Testcontainers)은 7장과 같다. 실제 버전은 7장 기준이다.
