# Service Ownership — v3.0

v3 §5(15개 서비스)와 §8(데이터 소유권)을 서비스별 책임·DB·API·Topic으로 풀어 쓴 문서다. 원문 표는 [ARCHITECTURE 1장](ARCHITECTURE.md#1-v30-설계-기준-원문)에 있다. 이 문서는 v1.0 ARCHITECTURE의 "저장소 및 책임" 표를 대체한다.

표기 규칙
- 분류: 유지(기존 구현·계약을 그대로 둠), 변경(기존 구현에 v3 기능 추가 또는 책임 이동), 신규.
- "현재 구현"은 2026-11-30 각 저장소 origin/main 기준이다. 미병합 PR은 "진행 중"으로 적는다.
- Topic 이름은 [EVENT_CONTRACT_PLAN](EVENT_CONTRACT_PLAN.md)의 확정·후보 구분을 따른다.
- 권장 에이전트는 구현/검토 순서다. 근거는 `policies/global-instructions.md`의 역할 순위다(Backend: Codex > Claude, Reviewer: Claude > Codex, Frontend: Antigravity).

## 0. v3 최종 서비스 구성 (원문)

### 5. 최종 서비스 구성

총 15개의 애플리케이션 서비스로 구성한다. Web BFF를 포함하며 인프라 및 프론트엔드 저장소는 별도로 관리한다.

| Service | Status |
|---|---|
| auth-service | Existing |
| user-service | Extend |
| social-service | New |
| content-service | New |
| recommendation-service | New |
| activity-service | New |
| challenge-service | Extend |
| schedule-service | New |
| deliberation-service | New |
| moderation-service | New |
| asset-service | New |
| commerce-service | New |
| reward-service | Extend |
| notification-service | Extend |
| web-bff | Extend |

기존 ai-team, infrastructure, platform-common 저장소를 유지한다.

## 1. 데이터 소유권 요약

| 데이터 | 소유 서비스 (Source of Truth) | DB | 다른 서비스의 사용 방식 |
|---|---|---|---|
| Account, Authentication, Session, MFA | auth | auth_db | JWT claim, `auth.account.events` |
| User Profile, Preference, Visibility | user | user_db | REST(BFF), `user.profile.events` |
| Relationship, Block/Mute, ~~Group, Membership, Invitation~~, Recommendation Letter | social | social_db (신규) | REST, `social.*.events` (v3 원문 보존. Group·Membership·Invitation은 D-V41-07에 따라 community 소유, `community.*.events`) |
| Content, Category, Tag, Rating, Like, Personal Ranking, Collection | content | content_db (신규) | REST, `content.*.events` |
| System Recommendation, 추천용 조회 모델 | recommendation | recommendation_db (신규) | REST |
| Activity Definition, Activity Record, Verification | activity | activity_db (신규) | `activity.record.events` |
| Challenge, Competition, Participation, Progress, Contribution, Result | challenge | challenge_db | REST, `challenge.*.events` |
| Schedule, Attendance, Reminder 정의 | schedule | schedule_db (신규) | REST, `schedule.events` |
| Procedure, Template, Document, Submission, Vote, Resolution, Execution | deliberation | deliberation_db (신규) | REST, `deliberation.*.events` |
| Report, Case, Investigation, Evidence 보존본, Sanction 결정 | moderation | moderation_db (신규) | `moderation.*.events` |
| Item Definition, Inventory, Wallet(Point Balance), Reservation, Asset Ledger | asset | asset_db (신규) | REST(예약·확정), `asset.transaction.events` |
| Order, Listing, Trade, Auction, Bid, Settlement, Price History | commerce | commerce_db (신규) | REST, `commerce.*.events` |
| Badge, Achievement, Experience, Level, Reward Grant 결정 | reward | reward_db | REST, `reward.*`, `badge.award.events` |
| Notification, Delivery, 수신 정책 | notification | notification_db | REST, SSE |
| 웹 세션 | web-bff | Redis | — |

v3 §8 표에 없는 항목(Block/Mute, Achievement, Reservation, 수신 정책)은 v3 §6 모듈 목록으로 판단해 배치했다. 각 도메인의 사용자 데이터 탈퇴 처리는 사용자 결정(탈퇴 데이터 보류)에 따라 설계만 예약한다. 모든 신규 테이블은 사용자를 `user_id` 또는 PrincipalRef로만 참조해 나중에 익명화할 수 있게 한다.

## 2. 서비스별 책임

### auth-service — Existing (유지 + 연동 추가)
- 현재 구현: 가입·이메일 인증, Argon2id, 로그인 잠금, Spring Authorization Server(OAuth2/OIDC, JWKS), Refresh 회전·재사용 감지, 세션 목록·폐기, OP 로그아웃, 관리자 TOTP MFA. 근거는 PR #1·#6·#8과 Flyway V1~V6이다.
- 발행 중: `auth.account.events` / `auth.account.activated.v1`. 계약 초안의 `registered.v1`과 `withdrawn.v1`은 코드에 없다.
- v3 추가: 외부 계정 연결(소셜 로그인, 기존 Phase 04c, 미구현), 계정 이용 제한·정지 집행(`moderation.sanction.events` 소비 → 로그인·토큰 발급 차단, 기존 세션 폐기).
- 유지: 현재 API(`/api/v1/accounts`, `/api/v1/email-verifications`, `/api/v1/sessions`, OIDC 엔드포인트), 토큰 claim과 aud 문자열·배열 수용.
- 권장 에이전트: Codex / Claude.

### user-service — Extend
- 현재 구현: 활성화 이벤트로 프로필 생성, `GET/PATCH /api/v1/profiles/me`, locale·timeZone 설정, S3 이미지 어댑터. 근거는 PR #1~#3이다.
- 진행 중: PR #4. 이미지 업로드·조회 API를 추가한다. 5 MiB, JPEG·PNG·WebP를 지원하고 JPEG는 첫 EOI까지만 저장한다. V2 마이그레이션 `image_id`를 포함한다. CI는 성공했고 리뷰는 아직 없다.
- v3 추가: 다른 사용자 프로필 조회, 사용자 검색, 공개 범위 설정, 레벨·배지 요약 조회 모델(reward 이벤트 소비).
- 변경: `profile.level`과 `profile.total_experience` 컬럼은 원본이 아니라 reward 이벤트의 조회 모델로 재정의한다(컬럼 유지, v3 §6.2·§8).
- 권장 에이전트: Codex / Claude.

### social-service — New
- 모듈: Relationship, ~~Group, Invitation~~, Recommendation Letter, Social Feed, Privacy (v3 §6.3 원문 보존. Group·Invitation은 D-V41-07에 따라 community로 이동).
- **V4.1 갱신(2026-12-02, D-V41-07):** Group·Invitation(그룹 초대)은 community-service 소유로 확정됐다. social에는 구현하지 않는다. 아래 v3 목록의 그룹 항목은 기록으로만 남긴다("V4.1 대응" 장 참조).
- 발행: `social.relationship.events`, ~~`social.group.events`~~(superseded), `social.recommendation.events`.
- 소비: `user.profile.events`(표시용 요약), `moderation.sanction.events`(그룹·추천서 제한).
- 제공 API: 그룹 멤버십·역할 조회. challenge, schedule, deliberation이 권한을 판단할 때 쓴다. 지연을 허용하는 경우에는 이벤트 조회 모델을 쓴다.
- 권장 에이전트: Codex / Claude.

### content-service — New
- 모듈: Catalog, Category·Tag, Search, External Source, Review(등록 검수), Rating·Like, Ranking(개인·카테고리·사용자 정의), Collection, Interest.
- 발행: `content.catalog.events`, `content.preference.events`.
- 카테고리는 데이터(테이블)로 관리하고 Enum으로 고정하지 않는다(v3 §6.4 확장성).
- 권장 에이전트: Codex / Claude.

### recommendation-service — New
- 원본 데이터를 소유하지 않는다. 추천 결과와 추천용 조회 모델만 소유한다.
- 소비: content, activity, social(허용된 관계), challenge, deliberation 이벤트. 초기에는 규칙 기반이다.
- 권장 에이전트: Codex / Claude.

### activity-service — New
- 모듈: Definition(측정 단위), Record, Verification(수동·외부 API, 수준·출처), Statistics, Correction, History, Dedup.
- 발행: `activity.record.events`. 활동 대상은 ResourceRef로 참조한다.
- 활동의 유효성 판단과 반영은 소비 도메인이 한다(v3 §6.6).
- 권장 에이전트: Codex / Claude.

### challenge-service — Extend
- 현재 구현: COMPLETION 유형, CUMULATIVE 유형(SYSTEM_EVENT 진행만 허용, 입력 어댑터 없음), RECURRING 거부(D-B09), 개인 참여, 완료 Outbox. 근거는 PR #1과 `domain/Challenge.kt`다.
- 발행 중: `challenge.participation.events` / `challenge.participation.completed.v1`(보상 스냅샷 포함).
- 진행 중: PR #2. MVC form filter를 비활성화한다. CI는 성공했고 리뷰는 아직 없다.
- v3 추가: ParticipationScope(INDIVIDUAL·GROUP·GLOBAL), 공동 목표 정책, Contribution, Competition 모듈(대결 유형·측정 방식), Result, Governance Integration(deliberation), Activity 이벤트 기반 진행.
- 발행 추가: `challenge.competition.events`.
- 권장 에이전트: Codex / Claude.

### schedule-service — New
- 모듈: Calendar Entry(개인·그룹·공식·서비스 연동), Recurrence, Attendance, Capacity, Visibility, Reminder.
- 소비: challenge·competition·content·social·deliberation 이벤트로 서비스 연동 일정을 만든다. 원본 상태는 원본 도메인이 판단한다.
- 발행: `schedule.events`. notification이 예약 알림에 쓴다.
- 권장 에이전트: Codex / Claude.

### deliberation-service — New
- 모듈: v3 §6.9 Core Modules 17개. 구조는 Procedure Engine + Template + Policy + Execution Integration이다.
- 발행: `deliberation.procedure.events`, `deliberation.resolution.events`(실행 요청 포함, 승인된 commandType만 허용).
- AI Agent 모듈은 내부 공통 인터페이스로 둔다. 외부 모델 사용 여부와 비용은 Q-20이다.
- 문서 첨부는 Object Storage를 쓴다. 이미지·파일 정책은 별도로 정한다.
- 권장 에이전트: 설계 Claude / 구현 Codex / 검토 Claude(설계자와 다른 세션).

### moderation-service — New
- 모듈: Report, Triage(중복·악성), Investigation, Case, Evidence Preservation, Trial Request, Sanction Decision, Appeal, Trust Policy, Audit.
- 발행: `moderation.report.events`, `moderation.sanction.events`. 제재 집행은 auth, social, content, asset, commerce, challenge가 각자 한다.
- 권장 에이전트: Codex / Claude.

### asset-service — New
- 모듈: Item Catalog, Inventory, Wallet, Asset Transaction, Reservation, Ledger. 하나의 DB 트랜잭션 경계에서 처리한다.
- 소비: `reward.grant.events`(POINT·ITEM 지급), `moderation.sanction.events`(자산 동결).
- 제공 API: commerce용 예약·확정·해제(멱등 키 필수).
- 발행: `asset.transaction.events`.
- 포인트 원장 이관은 [MIGRATION_PLAN 3장](MIGRATION_PLAN.md#3-포인트-원장-reward--asset-이관)을 따른다.
- 권장 에이전트: Codex / Claude. 동시성·원장 검증은 QA를 Antigravity에 추가 배정한다.

### `media-service` — New (2026-12-22 추가)
- 책임: AI 생성 그림의 수집·검수·공개. 재화·아이템 도메인인 asset-service와 분리한다(D-V41-82).
- 수집: 생성 측 이미지 API의 300초 서명 URL로 새 그림을 가져온다. MN56 연결은 Cloudflare Tunnel과 Access를 쓴다(D-V41-86).
- 검수: 자동 검사(금지 요청 검사 등)를 통과한 그림만 관리자 승인 후 공개한다(D-V41-83).
- 공개: WebP 1024·512·256 사본을 메타데이터 제거·재인코딩·AI 표시 XMP 삽입 후 무작위 토큰 키로 R2 공개 버킷에 올린다. 제공 도메인은 `img.ggyaal.com`이다(D-V41-80·81·84·88).
- 비공개·승인 대기 그림: web-bff를 거친 요청만 받아 소유·검수 권한을 확인하고 `no-store`로 응답한다(D-V41-89).
- 보관: 반려 그림 30일 후 삭제, 생성 원본은 자동 삭제하지 않는다(D-V41-87).
- 저장소 생성 시점은 Q-02 방식(착수 때 공개 생성)을 따른다.

### commerce-service — New
- 모듈: Shop, Marketplace, Exchange, Auction, Gift, Transfer, Order, Settlement, Price History, Transaction History.
- 수수료·경매 기간·입찰 단위·종료 연장은 설정 데이터로 둔다(값은 Q-23).
- 발행: `commerce.transaction.events`, `commerce.auction.events`.
- 권장 에이전트: Codex / Claude.

### reward-service — Extend
- 현재 구현: `reward_account`(EXPERIENCE·POINT 잔액), `reward_ledger_entry`(XP_GRANT, POINT_CREDIT, POINT_DEBIT, 양수만 허용), `POST /api/v1/point-debits`(허용 클라이언트 기본값 없음), 레벨 정책 설정 주입, `challenge.participation.completed.v1` 소비. 근거는 PR #1·#2·#4와 V1~V3이다.
- 발행: 없음. README에 "지급 결과 이벤트 발행 후속"이라고 적혀 있다.
- v3 변경: Badge·Achievement 모듈 추가(badge-service 흡수). 포인트·아이템 지급은 결정만 하고 `reward.grant.events`로 asset에 전달한다. 기존 POINT 원장은 이관한다.
- 유지: XP·레벨 원장과 API, `badge.award.events` Topic 이름과 봉투 식별자(`source=/badge-service`). 배포 주체만 reward로 바뀐다(EVENT_CONTRACT_PLAN 4.1-4).
- 권장 에이전트: Codex / Claude.

### notification-service — Extend
- 현재 구현: `POST /api/v1/emails`, 웹 알림 목록·미읽음·읽음, SSE. 소비하는 Topic은 `challenge.participation.events`, `badge.award.events`, `reward.level.events`다. 뒤의 두 Topic은 아직 생산자가 없다. 근거는 PR #1~#3과 V1~V4다.
- 진행 중: PR #4. SSE 연결 상한을 둔다. 2026-11-30 조회 시 CI가 진행 중이었다.
- v3 추가: 예약 알림, 수신 정책, Discord·카카오톡, 신규 카테고리(추천서, 일정, 대결, 토론, 재판, 거래, 경매). `web_notification.category` CHECK 제약 변경이 필요하며 절차는 MIGRATION_PLAN 4장에 있다.
- 권장 에이전트: Codex / Claude.

### web-bff — Extend
- 현재 구현: OIDC 로그인, Redis 세션, CSRF, 로그아웃, 본인 프로필 프록시. 근거는 PR #1·#2다.
- v3 추가: 통합 대시보드, 캘린더, 피드, 챌린지, 그룹, 숙의, 인벤토리·지갑, 상점·경매장, 알림 조합 API. 도메인 로직은 두지 않는다.
- 권장 에이전트: Codex / Claude. **V4.1 §3 게이트(ROADMAP 7.4)에 따라 `platform-web` 저장소 생성·화면 구현은 사용자 승인 전까지 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`이다. 승인 전에는 서버 측 BFF API·OpenAPI·DTO·계약 테스트만 먼저 진행한다.** (v3 원문: 화면 계약은 platform-web(Antigravity, ggyaal 계정)과 함께 정한다.)

## V4.1 아키텍처 및 서비스 소유권 (원문, 2026-12-01)

V4.1 지침 4절 원문이다. 제목 수준만 낮췄다. 현재 저장소·v3 서비스와의 대응과 충돌(Keycloak 표기, Group 이동, 자원)은 바로 아래 "V4.1 대응" 절에 있다.

### 4. 아키텍처 및 서비스 소유권 (18개 논리 서비스)

| 서비스 | 책임 |
| --- | --- |
| Auth | 인증, 계정, 플랫폼 권한, Keycloak/OIDC 연계 |
| User | 인간/AI 공개 프로필, 개인 설정, 데이터 종류별 공개 기본값 |
| Community | ALL/Channel/Crew/Team, 멤버십, 역할, 권한, 공간 정책, 외부 연동 |
| Social | 팔로우, 관계, 추천서, 피드, 게시글, 댓글 |
| Content | 콘텐츠 카탈로그, 좋아요, 평가, 후기, 컬렉션, 순위 |
| Recommendation | 분야별/통합 취향, 유사도, 시스템 추천 |
| Activity | 활동 기록, 인증, 문제은행, 평가, 능력 프로필 |
| Challenge | 개인/그룹 목표, 참여, 진행, 공동 챌린지, 대결 |
| Schedule | 시간 기반 일정, 참석, 반복, 통합 캘린더, 개인 중요도 |
| Deliberation | 토론, 재판, 의결, 제안, 모집, 절차 및 문서 |
| Moderation | 신고, 조사, 제재, 항소 |
| Asset | 다중 재화 Wallet, 아이템/인벤토리, 귀속·잠금, 권한 아이템, 원장 |
| Commerce | 상점, 판매, 거래, 교환, 선물, 경매, 정산 요청 |
| Reward | 칭호, 배지, XP, 레벨, 보상 정책 및 지급 이력 |
| Notification | 알림, 예약, 수신 정책, 외부 메시지 |
| Adventure | 이벤트 조건/조우, 퀘스트, 선택지 및 분기 |
| AI Agent | AI 유저, 역할, 기억, 실행 큐, 모델 Gateway, 비용 |
| Web BFF | 화면별 API 통합, 관리자 API 모듈, 권한 연동 |

Title→Reward, Item/Inventory/Wallet/Entitlement→Asset, Taste→Recommendation, Verification/Assessment/Skill→Activity, Event/Quest→Adventure, AI Gateway→AI Agent, Group→Community. Privacy/Calendar/Admin은 별도 논리 서비스 추가 없이 기존 도메인 및 공통 계약으로 구현. Admin frontend는 별도 앱, Admin API는 BFF 내부 모듈로 시작. 도메인별 데이터 소유권 유지. 논리 서비스 개수와 물리 배포 개수는 동일하지 않다. 기존 OCI ARM 2 vCPU / 12GB 기준으로 부하 측정 후 단계별 배포; 전체 JVM 동시 구동을 가정하지 않는다.

기술 기준: Kotlin/Spring Boot, PostgreSQL/Flyway, Kafka, React/TypeScript/Vite, Keycloak/OIDC/JWT, Docker/Nginx, GitHub Actions, TDD/Testcontainers. 기존 실제 버전 및 계약 우선 확인. Redis/Object Storage는 필요에 따라 사용.

## V4.1 대응 (2026-12-01)

V4.1의 18개 논리 서비스를 현재 저장소와 v3 서비스에 대응시켰다. **논리 서비스는 소유 경계다. 저장소·배포 단위가 1:1이라는 뜻이 아니다**(V4.1 §4). 물리 배포 단위는 Q-28(자원), 신규 저장소 생성 시점은 Q-02 방식과 Q-32로 정한다. 근거와 충돌 분석은 [ARCHITECTURE_GAP_ANALYSIS 10~11장](ARCHITECTURE_GAP_ANALYSIS.md)에 있다.

| V4.1 논리 서비스 | 현재 저장소 / v3 서비스 | 상태(2026-12-01) | V4.1로 바뀌는 책임 | 관련 결정 |
|---|---|---|---|---|
| Auth | auth-service | 구현(SAS, PR #1·#6·#8·#9) | "Keycloak/OIDC 연계" 표기는 OIDC 연계 후보로만 기록한다. **인증 서버는 Spring Authorization Server 유지(ADR 009, 2026-12-01 확정)**. 플랫폼 권한(운영 역할)은 E7-00 | D-V41-01, D-B16, Q-13 |
| User | user-service | 구현(프로필·설정·이미지·프로필 이벤트) | 인간/AI 공개 프로필, 데이터 종류별 공개 기본값. AI 사용자 프로필(actorKind) 확장 | Q-04, Q-05, Q-30 |
| Community | **없음(신규)**. v3에서는 social의 Group 모듈 | 2026-12-07 기준: **계약 승인·병합**(V41-C1, `community-v0.1.0`, ai-team #24 `840ef90`). #11 social 그룹 부분은 superseded 대상이다. **저장소 생성·서비스 구현은 아직 안 했다**(저장소는 D-V41-13에 따라 Community 개발 착수 때 공개 생성) | ALL/Channel/Crew/Team 공간, 멤버십, 역할, 권한, 공간 정책, 외부 연동. Group 소유 이동 | Q-27(확정 D-V41-07), Q-08, Q-32(community 부분 확정 D-V41-13: 착수 때 공개 생성) |
| Social | social-service(카탈로그 등록, 저장소 없음) | 계약 초안(#11) | 팔로우·관계·추천서·피드 + **게시글·댓글**. Group은 Community로 이동 | Q-07(팔로우 확정 D-V41-11, 차단·뮤트 확정 D-V41-16), Q-15, Q-27(확정) |
| Content | content-service(카탈로그 등록, 저장소 없음) | 계약 초안(#11) | 카탈로그·좋아요·평가·후기·컬렉션·순위. 공통 공개 계약 필드 반영 | Q-09, Q-30 |
| Recommendation | recommendation-service(신규, 미착수) | — | 분야별/통합 취향, 유사도, 6축 후보(미확정) | — |
| Activity | activity-service(신규, 미착수) | — | 활동 기록·인증 + **문제은행·평가·능력 프로필** | Q-10(재정리) |
| Challenge | challenge-service | 구현(개인 참여·완료) | 그룹 챌린지·대결은 V4.1 Phase 6 | Q-16, Q-18 |
| Schedule | schedule-service(신규, 미착수) | — | 통합 캘린더 + **개인 중요도 override**, sourceRef+occurrenceKey 투영 | — |
| Deliberation | deliberation-service(신규, 미착수) | — | 토론·재판·의결·제안·모집 | Q-19, Q-20 |
| Moderation | moderation-service(신규, 미착수) | — | 신고·조사·제재·항소 | Q-14 |
| Asset | asset-service(신규, 미착수) | — | Wallet → **다중 재화**, 아이템/인벤토리, **귀속·잠금, 권한 아이템(Entitlement)**, 원장 | D-V3-12, Q-26, Q-36 |
| Commerce | commerce-service(신규, 미착수) | — | 상점·판매·거래·교환·선물·경매·정산 요청 | Q-23 |
| Reward | reward-service | 구현(XP·레벨·POINT 원장, XP·레벨 이벤트 발행) | 배지 + **칭호**(사용자 간 부여 flag OFF). POINT는 Asset으로 이관 | Q-01, Q-12 |
| Notification | notification-service | 구현(이메일·웹 알림·SSE) | 예약·수신 정책·외부 메시지 | Q-22 |
| Adventure | **없음(신규)** | — | 이벤트 조건/조우, 퀘스트, 선택지·분기 | Q-32 |
| AI Agent | **없음(신규)**. v3는 공통 인터페이스(ADR 048) | — | AI 유저, 역할, 기억, 실행 큐, 모델 Gateway, 비용 | Q-33, Q-20 **[비용]** |
| Web BFF | web-bff | 구현(OIDC 로그인·세션·본인 프로필 프록시) | 화면별 API 통합 + **Admin API 모듈**(별도 Admin 앱은 FE 게이트 차단) | Q-34 |

**v3 서비스 중 이름이 그대로인 15개**는 위 표의 Community, Adventure, AI Agent를 뺀 나머지다. badge-service는 계속 만들지 않는다(Q-01). infrastructure, platform-common, ai-team은 V4.1에서도 별도 저장소다. 프론트엔드 저장소(사용자 앱·Admin 앱)는 V4.1 §3 게이트 승인 전에는 만들지 않는다.

**V4.1 밖의 신설 서비스.** 아래 서비스는 V4.1의 18개 논리 서비스와 v3의 15개 서비스에 포함되지 않는다. 2026-12-22 사용자 결정으로 따로 추가했다. 위 표와 개수 문장은 V4.1 기준 그대로 둔다.

| 논리 서비스 | 저장소 / 서비스 | 상태(2026-12-22) | 책임 | 관련 결정 |
|---|---|---|---|---|
| Media | `media-service`(신규, 미착수) | — | AI 생성 그림 수집·검수·공개, 공개 사본 생성, 비공개·승인 대기 그림 제공. 재화·아이템(asset)과 분리 | D-V41-79~90 |

**데이터 소유권 변경 요약(1장 표 대비).**
- Group·Membership·Invitation은 community 소유로 확정됐다(Q-27, 사용자 결정 2026-12-02, DECISIONS D-V41-07). social에는 Group을 구현하지 않는다. 1장 표는 v3 기록으로 남기고, 소유는 이 장을 따른다.
- Title은 reward가 소유한다.
- 다중 재화의 CurrencyDefinition·WalletBalance·Reservation, 권한 아이템, 귀속·잠금은 asset이 소유한다.
- 문제은행·평가·능력 추정은 activity가 소유한다.
- 일정 중요도 override는 schedule이 소유한다.
- AI 사용량·예산은 ai-agent가 소유한다.
- AI 생성 그림(원본·공개 사본·검수 상태)은 media가 소유한다(D-V41-82, 2026-12-22). asset은 재화·아이템만 소유하며 그림을 소유하지 않는다. 사용자 프로필 이미지는 계속 user가 소유한다.
- 이벤트·퀘스트 정의와 인스턴스는 adventure가 소유한다.
- 공개 정책 검사는 데이터를 소유한 각 서비스가 한다(V4.1 §5, BFF·UI 숨김으로 대체 금지).
