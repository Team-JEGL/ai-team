# Common Platform 디자인 개편 P0 갭 분석 (2026-12)

> **대체 예정:** 광장 V3(데스크톱 우선, 장소 카드 홈, 전체 페이지 방식)로 바뀔 예정입니다. 확정 전까지 참고용입니다.

- **작성일:** 2026-12-14 (KST, 독립 리뷰 반영 갱신 · PR #66/#67 병합 후 후속 PR 상태 반영)
- **기준 문서:** `Common_Platform_Design_Handoff.md` (2026-12-14) 및 사용자 디자인 개편 지침
- **조사 기준:** `Team-JEGL` 전체 서비스 저장소 최신 GitHub `main` 브랜치, 열린 PR, Flyway 마이그레이션, 도메인 엔티티, OpenAPI/컨트롤러, Kafka 이벤트 스키마, `ai-team` 결정 이력 및 Figma MCP 읽기 점검 결과
- **기존 문서 참조(무수정 링크):**
  - [DECISIONS.md](./DECISIONS.md)
  - [SERVICE_OWNERSHIP.md](./SERVICE_OWNERSHIP.md)
  - [PLATFORM_REQUIREMENTS.md](./PLATFORM_REQUIREMENTS.md)
  - [EVENT_CONTRACT_PLAN.md](./EVENT_CONTRACT_PLAN.md)
  - [ROADMAP.md](./ROADMAP.md)
  - [E6-01_ASSET_DESIGN.md](./E6-01_ASSET_DESIGN.md)
  - [AI_MANAGEMENT_CENTER.md](./AI_MANAGEMENT_CENTER.md)
  - [AI_AGENT_GATEWAY_MOCK_DESIGN.md](./AI_AGENT_GATEWAY_MOCK_DESIGN.md)
  - [community-v0.1.0 DECISIONS_PENDING.md](../../contracts/common-platform/community-v0.1.0/DECISIONS_PENDING.md)
  - [Project-B REQUIREMENTS.md](../project-b/REQUIREMENTS.md) · [Project-B ROADMAP.md](../project-b/ROADMAP.md) · [web-bff-desktop.openapi.draft.yaml](../project-b/contracts/web-bff-desktop.openapi.draft.yaml)

> [!IMPORTANT]
> **최우선 규칙 (프론트엔드 개발 착수 미승인 및 범위 제한)**
> - Web 및 Project-B 제품 프론트엔드(UI 컴포넌트, 페이지 구현, 디자인 코드 변환)는 **미승인 상태**이며, 사용자 명시 승인 전까지 착수하지 않는다(`D-V41-04`, `D-V41-08`, `PB-D-07`).
> - Figma MCP는 **읽기와 분석 전용**으로만 사용하며 파일·컴포넌트·Variables·GDS 라이브러리를 수정하지 않는다.
> - 본 문서 및 Design Handoff에 기재된 테이블·컬럼·API·이벤트 이름은 **설계 후보**이며, 실제 서비스 코드·DB·계약 변경은 승인된 후속 PR에서 수행한다.
> - Project-C(Creature World)는 별개 프로젝트로 유지하며 광장(Plaza) 표현과 혼합하지 않는다.

---

## 1. Figma MCP 및 Notion 접근 점검 결과

### 1.1 Figma MCP 점검 (AGY 실행 환경 기준, 읽기 전용)

| 점검 항목 | 호출 도구 / 대상 | 결과 | 확인 내용 및 제약 사항 |
|---|---|---|---|
| **인증 확인** | `whoami` | **성공** | Figma MCP 인증 상태 및 대상 파일 읽기 접근 가능 여부 확인 완료(공개 저장소이므로 계정·팀 식별자·플랜·역할 세부 정보는 생략). |
| **GDS 메타데이터** | `get_metadata` (`jZtrjRWTaVPMJJLrWI72qL`) | **성공** | 최상위 페이지 2개 확인: `0:1` (`01. Foundations`), `11:2` (`02. Components`). 하위 노드 조회 정상:<br>- `165:1535` (`04 / Coordinated themes · Default relationships`): `Default` 포함 **24개 테마 전체** 확인(`Default`, `Red`, `Rose`, `Pink`, `Fuchsia`, `Orange`, `Amber`, `Yellow`, `Lime`, `Green`, `Emerald`, `Teal`, `Cyan`, `Sky`, `Blue`, `Indigo`, `Periwinkle`, `Violet`, `Purple`, `Lavender`, `Brown`, `Stone`, `Slate`, `Neutral`).<br>- `173:1565` (`Profile / Badge exterior style samples`): 대표 배지 5종(`Default/Starlight`, `Sky/Cloud`, `Emerald/Dragon`, `Amber/Amber halo`, `Violet/Violet ward`)의 Wide/Compact 카드 샘플 확인. |
| **Client 메타데이터** | `get_metadata` (`xZMKb0yBz5NefJ8ZK9DTeg`) | **성공** | 최상위 페이지 5개 확인: `0:1` (`00. Sitemap & Planning`), `232:21167` (`01. Desktop`), `232:21168` (`02. Mobile`), `232:21169` (`03. Admin Console`), `232:21170` (`04. Local Components`). `01. Desktop` 내 13개 주요 섹션(`Home`, `Profile`, `Settings`, `Authentication`, `Friends`, `Channels & groups`, `Adventure`, `Shared navigation / Global & channel`, `Shared / User profile card overlays`, `Profile / Shared modal flows`, `Profile / Widget privacy and layout`, `Badge theme samples / Desktop`, `Plaza`) 구조 확인. |
| **Variables·토큰** | `get_variable_defs` (GDS `165:1535`, `173:1565` / Client `1:31`, `33:1490`) | **조건부 성공** | - **구체적 프레임/섹션 노드 ID 지정 시 성공:** `var(--color-brand-primary): #a3c3eb`, `var(--color-brand-secondary): #b8b5d9`, `var(--color-brand-accent): #eeeea9`, `surface/feature`, `color/palette/{blue,sky,emerald,amber,violet}/*`, `hero/fontFamily`, `spacing/radius` 및 다국어 텍스트 변수 정상 반환.<br>- **페이지/캔버스 ID(`0:1`, `11:2`, `232:21167`) 호출 시 오류:** `You currently have nothing selected. You need to select a layer first before using this tool.` — 도구 규약상 구체적 프레임/섹션 `nodeId`가 필수.<br>- **범위 제약:** `get_variable_defs`는 지정 노드에 실제 바인딩된 변수만 반환하므로, 24개 테마 × Light/Dark(48조합) 전체 Collection/Mode 정의를 일괄 추출하려면 추후 프론트 승인 시점(P3)에 별도 토큰 export 파이프라인 또는 읽기 전용 검사 절차가 필요. |
| **게시된 라이브러리** | `get_libraries` (CDS, Client 양쪽) | **성공** | 두 파일 모두 `libraries_added_to_file`에 팀 게시 라이브러리 **`Common Design System`** (`source: "team"`)이 정상 구독된 상태로 조회됨(커뮤니티 UI 키트 8종 병기). |

- **운영 참고:** 본 점검은 AGY 실행 환경의 `figma_figma` MCP 연결 기준이다. Claude Code, Codex 등 다른 runner에서 Figma 디자인을 직접 조회하려면 각 runner 실행 환경에도 동일한 `figma_figma` MCP 인증·연결이 설정되어 있는지 별도 확인이 필요하다.

### 1.2 Notion 접근 점검

- **결과:** **접근 불가**
- **근거:** 현재 실행 환경에 설정된 MCP 서버는 `figma_figma` 단일 항목뿐이며, Notion MCP 서버·Notion CLI·Notion API 환경 변수가 모두 미구성 상태다.
- **조치:** 기존 AI 팀 Notion 프로젝트 허브의 Common Platform 페이지는 본 작업에서 직접 갱신하지 않았으며, 매니저 또는 사용자가 그대로 반영할 수 있도록 [§8 Notion 반영용 요약](#8-notion-프로젝트-허브-반영용-요약)을 함께 작성했다.

---

## 2. 저장소별 실제 구현 현황 및 열린 PR 조사

2026-12-14 KST 기준 `Team-JEGL` 전체 관련 저장소의 GitHub 원격 `main` HEAD SHA와 열린 PR을 `invoke-github.mjs`로 직접 조회하고, Flyway·엔티티·OpenAPI/컨트롤러·이벤트 스키마를 검증했다.

> **조사 후 병합 (2026-12-14):** 아래 표의 HEAD SHA와 구현 기준선은 조사 시점 기준이다. 이후 `platform-common` #8(`c57be1be`, 봉투 `1.4.0` `activity` 전용, P1-01), `reward-service` #8(`849ce216`, P1-02), `user-service` #16(`b943778c`, P1-03), `content-service` #6(`720713ef`, E4-01), `ai-team` #65·#66·#67이 `main`에 병합되었다. 열린 PR 열은 병합 결과를 반영했다.

### 2.1 저장소별 최신 `main` HEAD · 열린 PR · 구현 기준선

| 저장소 | 최신 GitHub `main` HEAD SHA | 로컬 클론 상태 | 열린 PR | Flyway / DB 현황 | 구현 기준선 요약 |
|---|---|---|---|---|---|
| `user-service` | `280f4a49` | 일치 | **0건** (열린 이슈 5건 `#8~#12`; 조사 후 `#16` P1-03 병합) | `V1~V6` (`profile`, `profile_inbox`, `profile_outbox`, `profile_reward_inbox`, `profile_growth`, `profile_search_budget`) | 본인/공개 프로필·검색·프라이버시·이미지(S3 바이트 프록시) 구현. **`representativeBadgeId`는 하드코딩 `null`이며 PATCH 시 `null`이면 통과(no-op), 형식이 틀리면 `400 VALIDATION_FAILED`, 유효한 UUIDv7 문자열이면 `409 USER_REPRESENTATIVE_BADGE_NOT_OWNED` 반환(소유권 검증 미해소)**(`Profiles.kt:43`, `ProfilePatch.kt:38-42`). `badge.award.granted.v1` 소비자·칭호·채널 프로필·`appearanceMode`·`actor_kind` 전무. `FOLLOWERS` 공개는 소셜 미연동으로 현재 `PRIVATE` 동작(Issue #8). |
| `reward-service` | `745d1216` | 일치 | **0건** (조사 후 `#8` P1-02 병합) | `V1~V6` (`reward_account`, `reward_ledger_entry`, `reward_inbox`, `reward_completion`, `outbox_event`, `badge_award`, `badge_definition`) | XP/포인트 원장·레벨 정책 설정 주입·`badge_definition(id, max_award_count)`·`badge_award(awardId, badge_id, user_id, tier, visibility, source_type, source_id, award_sequence, granted_at)`·`badge.award.granted.v1` 발행 완료(**D-V3-10 호환: `source=/badge-service`, `partitionkey=awardId`**). **시각 메타데이터·회수/만료·배지 조회 HTTP API·칭호 모델 전무.** |
| `asset-service` | `1b37bcc1` | 일치 | **0건** | **없음** | **빈 저장소** (`README.md`, `secret-scan.yml` 2개 파일만 존재). `E6-01_ASSET_DESIGN.md` 및 `asset-opening-v0.1.0` 계약 초안만 `ai-team`에 존재. |
| `community-service` | `2d42cd27` | 일치 | **0건** | **없음** | **빈 저장소** (`README.md`, `secret-scan.yml` 2개 파일만 존재). `community-v0.1.0` OpenAPI(21 paths)/이벤트 8종 계약만 `ai-team`에 승인·병합됨(`#24`). |
| `social-service` | `b6c3a86a` | 2커밋 뒤처짐 | **0건** | `V1~V5` (`follow_relationship`, `relationship_block`, `relationship_mute`, `social_settings`, `relationship_outbox`, `known_users`, `relationship_event_version`) | 팔로우·승인·차단·뮤트·설정 16개 `/api/v1/me/**` API 및 `social.relationship.events` **v2**(`version` 포함) 발행 완료. OpenAPI 내 `/api/v1/groups/**`는 `D-V41-07`로 `community-service` 이관(superseded), `RecommendationLetterReserved`(E4-02)는 예약만 존재. **서비스 간 차단/팔로우 내부 조회 API 미구현.** |
| `content-service` | `fd1a1246` | 4커밋 뒤처짐 | **0건** (`#6` E4-01 병합 완료, `720713ef`) | 조사 시점 `main`: `V1~V7` (`category` 12종 시드, `outbox_event`, `content`, `content_registration_key`, `content_review_key`, `content_external_id`)<br>**PR #6 병합**: `V8~V9` (`content_like`, `content_user_review`, `visibility`) | 카테고리 12종(`movie`, `animation`, `series`, `music`, `game`, `book`, `sport`, `exercise`, `education`, `travel`, `experience`, `custom`), 카탈로그·검수·태그·검색·외부ID 구현. `GET /contents/{id}/children` 미구현, 기록관/도감 수집 모델 없음. PR #6의 `FOLLOWERS` 후기는 소셜 미연동으로 작성자 전용 처리(후속 `V10+`에서 연동)(`Preference.kt:77`). |
| `activity-service` | `d8ad8a8e` | 일치 | **0건** | **없음** | **빈 저장소** (`README.md`, `secret-scan.yml`). `ai-team`에 `D-V41-30~32` 확정 및 `activity-v0.1.0-draft`(봉투 `1.4.0-proposed`: **`activity`만 포함**)만 존재. 봉투 `1.4.0`은 `platform-common` #8로 병합되었다. |
| `challenge-service` | `4b76fabf` | 일치 | **0건** | `V1__challenge.sql` (6개 테이블: `challenge`, `participation`, `completion`, `completion_outbox`, `progress_inbox`, `idempotency_request`) | 개인 참여·완료·게시·`challenge.participation.completed.v1` 구현. `RECURRING` 거부, `GROUP/GLOBAL` 미지원, `CLOSED` 전환 API·`ends_at` SQL 컬럼·Kafka `activity` 소비자·`joined/expired` 이벤트·집계 API·`TITLE/ITEM` 보상·`challenge:manage` auth 등록 미구현. |
| `ai-agent-service` | `fae8dbcd` | 일치 | **0건** | **없음** | **빈 저장소** (`README.md`, `secret-scan.yml`). `D-V41-26~29` 확정 및 `ai-gateway.openapi.yaml` (`mock:fixture-v1`) 초안만 존재. |
| `notification-service` | `afab561e` | 일치 | **0건** | `V1~V4` (`delivery_inbox`, `email_request`, `web_notification`) | 이메일 + 웹 알림 목록·미읽음 수·단건 읽음·SSE(`Last-Event-ID`, 15초 ping) 구현. `web_notification.category`는 3종(`CHALLENGE_COMPLETED`, `BADGE_AWARDED`, `LEVEL_INCREASED`) 고정, `WebNotificationEvents.kt:285`가 `badge.award.granted.v1`의 `source=/badge-service` 엄격 검증. **쪽지/추천서와 완전 분리.** |
| `web-bff` | `c4802ce6` | 2커밋 뒤처짐 | **0건** | 없음 (Redis 세션·락) | 쿠키(`__Host-session`)·CSRF·ETag·`no-store` 기반 프로필(2)·소셜(12)·콘텐츠(4) 중계 구현. **`/api/v1/me`·Home 통합·알림/SSE·보상·챌린지·타인 프로필·Project-B Bearer 경로 미구현.** `ProfileSessionLock`이 모든 세션 요청에 배타 락을 걸고 동시 요청 시 `503` 반환. |
| `auth-service` | `d3cb1b1a` | 뒤처짐 (`#22` 병합 반영 전) | **1건** (`#11` Gradle Wrapper 9.9.3; `#22` Kotlin 2.5.0 병합 완료) | `V1~V8` (`account`, `oauth2_authorization`, `op_login`, `mfa_recovery_code`, `activation_outbox`, `backchannel_logout_outbox`) | SAS OIDC·세션·관리자 MFA 구현. `auth.account.{registered,activated}.v1`만 발행(**로그인/세션 Kafka 이벤트 0건**, `lastActiveAt`은 토큰 발급 시각). `account.email`/`password_hash` NOT NULL, `svc-ai-agent`·`challenge:manage`·`badge:manage` scope 미등록. |
| `platform-common` | `00acb032` | 일치 | **0건** (`#8` 병합 완료: 봉투 `1.4.0`에 `activity`만 추가, `ai-agent`는 별도 계약 후 이후 버전) | — (조사 시점 `common-contracts:1.3.0` → `#8` 병합으로 `1.4.0`) | `PrincipalRef(USER\|GROUP\|SYSTEM)`, `ParticipationScope(INDIVIDUAL\|GROUP\|GLOBAL)`, `ResourceRef`, **`ResourcePublication 1.0.0`**(`GLOBAL/CHANNEL/CREW/TEAM/SELF/FOLLOWERS/CUSTOM`), `CloudEvent 1.3.0`(10개 서비스: `auth,user,social,content,community,asset,challenge,reward,badge,notification`), `UUIDv7`, `ProblemDetails` 완비. **`activity`는 PR #8 병합으로 봉투 `1.4.0`에 등록되었고, `ai-agent`는 미등록이다(별도 계약을 거쳐 이후 버전에 추가).** `user-service`/`reward-service`/`content-service`는 아직 Gradle 의존성 미연결. |
| `ai-team` | `d0af9f18` | 뒤처짐 (`#63` 병합 반영 전) | **3건** (`#61`, `#48`, `#46`; `#63`·`#65`·`#66`·`#67` 병합 완료) | 계약·문서 저장소 | `#48`(Draft, `USER_PRESENCE_AND_HOME_ACTIVITY.md`, Handoff §9과 정면 중첩), `#46`/`#61`(Project-B PoC, 병합 금지). 병합 완료: `#63`(E4-01 좋아요·후기 계약), `#65`(AGY 핵심 운영 원칙), `#66`(본 문서), `#67`(`D-V41-33~41` 디자인 개편 정책 결정 기록). |

> **미생성 논리 저장소 확인:** `Team-JEGL` 조직에 `schedule-service`, `adventure-service`, `recommendation-service`, `platform-web` 저장소는 아직 생성되지 않았다(`Q-31`, `Q-32`).

### 2.2 교차 서비스 핵심 검증 포인트 (코드에서 확인된 중요 제약)

1. **`badge.award.granted.v1` 호환 규약 (`D-V3-10`):** `reward-service`는 `badge.award.events` 토픽에 `source="/badge-service"`, `dataschema="urn:team-jegl:contracts:badge-service:event:badge.award.granted.v1"`, `partitionkey=awardId`로 발행하며, `notification-service` (`WebNotificationEvents.kt:285`)가 이 값을 엄격 검증 중이다. 향후 `user-service` 소비자도 동일 `source`/`dataschema`를 수용하고, 파티션 키가 `userId`가 아닌 `awardId`임을 전제로 **비순서 멱등 Read Model**로 설계해야 한다.
2. **`web-bff` `ProfileSessionLock` 병렬 충돌 리스크:** 현재 `ProfileSessionLock.kt`는 모든 `SESSION_TOKEN_REQUEST`에 세션 단위 Redis 배타 락을 걸고 동시 요청 시 대기 없이 `503 DEPENDENCY_UNAVAILABLE`를 반환한다. Home 다중 위젯 병렬 호출이나 알림 SSE(`/api/v1/notification-stream`) 중계 시 즉시 장애가 나므로, P2에서 **토큰 갱신 전용 락 분리 + Home 조합 API + SSE 락 예외** 설계가 필수다.
3. **`social-service` Group 계약 vs `community-service`:** `social-service` OpenAPI에 `/api/v1/groups/**`가 남아 있으나 `D-V41-07`(`Q-27`)으로 `community-service` 이관이 이미 확정(`community-v0.1.0` PR #24 병합)되었다. `community-service`가 단일 쓰기 소유자다.
4. **일반 쪽지(DM) vs 범용 추천서 (`ADR 047`):** `notification-service`는 알림 통지 전용으로 메시지와 분리되어 있다. Handoff §10의 "쪽지·추천서" 중 **범용 추천서**는 `social-service` E4-02(`RecommendationLetterReserved`)로 기획되어 있으나, **일반 쪽지(DM)**는 `ADR 047`에서 명시적으로 범위 제외되어 있다.

---

## 3. Design Handoff §4~§13 항목별 분류 표 (단일 소유권 · 의존성 · PR 충돌)

원칙: **동일 도메인 데이터의 쓰기 원본(Source of Truth)은 반드시 1개 서비스만 소유**하며, 타 서비스는 API 조회 또는 Kafka Read Model(Projection)로만 참조한다.

| Handoff 절 / 항목 | 분류 | 단일 쓰기 원본 소유자 | 주요 참조·소비 서비스 | 핵심 의존성 | 진행 중 PR 충돌 여부 |
|---|---|---|---|---|---|
| **§4.1 배지 시각 메타데이터** (`badge_appearance`: `theme_key`, `icon_asset_ref`, `glow_style_key`, `ornament_key`, `hero_art_key`, `border_style_key`, `typography_key`, `appearance_version`) | **확장** | `reward-service` (`ADR 041`, `Q-01`, `V4.1 §4/§8`; `asset-service` 이관 계획 없음) | `user-service`, `web-bff` | `reward-service` `V7+` additive migration, 시각 자산 참조 규약(`ResourceRef`) | 없음 (`reward-service` 열린 PR 0건) |
| **§4.1 배지 지급 이력·중복·보유 조회·회수/만료** (`awardId` vs `badgeId`, `max_award_count`) | **재사용 + 확장** | `reward-service` | `user-service`, `notification-service` | 기존 `badge_award`/`badge_definition` 재사용 + 보유 배지/정의 조회 HTTP API 신규 + 회수/만료(`D-B10`/`Q-12`) 정책 확정 후 확장 | 없음 |
| **§4.2 대표 배지 장착·전시 슬롯·409 해소** (`profile_equipment`, `profile_badge_slot`, 1슬롯 상한) | **신규 + 확장** | 장착 상태: `user-service`<br>(지급 원본: `reward-service`, 추후 추가 슬롯 해금권 Entitlement: `asset-service`) | `web-bff` | `user-service` `badge.award.granted.v1` 소비자(`D-V3-10` 호환) + 소유권 Read Model + `ETag`/`If-Match` + 기존 `representativeBadgeId` 0번 슬롯 호환 어댑터 | 없음 (`user-service` 열린 PR 0건; 단 Issue #8/#10 연계) |
| **§5 칭호 정의·지급·스타일 메타데이터** (`title_id`, `names`, `text_style_key`, `title_award`) | **신규** | `reward-service` (`V4.1 §4/§8` `Title→Reward`) | `user-service`, `web-bff` | 칭호 지급 이벤트(`reward.grant.events` 또는 전용 이벤트), 사용자 간 부여는 V4.1 §13 AC 기준 feature flag OFF 유지 | 없음 |
| **§5 칭호 장착 및 표시 우선순위** (`equipped_title_ref`) | **신규** | `user-service` | `web-bff` | `reward-service` 칭호 소유권 Read Model, `D-V41-33`(역할 분리 고정, PR #67 병합) | 없음 |
| **§6 GDS 24종 테마 카탈로그 및 `appearance_mode`** | **확장(서버) + 정적 매니페스트(공통)** | 사용자 설정(`appearanceMode`): `user-service`<br>테마 토큰/팔레트: 공통 GDS 버전 매니페스트(DB 미저장) | Web, Project-B, `web-bff` | `user-service` `preferences` 확장(`locale`/`timeZone` 호환 유지), `D-V41-37`·`D-V41-39`(PR #67 병합) | 없음 |
| **§7 글로벌 프로필 & 공개 범위** | **재사용 + 확장** | `user-service` | `web-bff`, `social-service`, `community-service` | 기존 `profile` + V4 공개 모델 재사용 + `ResourcePublication 1.0.0` 정합 + `actor_kind` + `ProfileFieldVisibility.representativeBadge`(`D-V41-36`, D-B12(대표 배지 공개) 해소) + Issue #8(`FOLLOWERS` social 연동)·#10(`imageUrl`) 해결 | 없음 |
| **§7 채널/크루/팀 공간 및 멤버십 (`ALL` 포함)** | **신규** | `community-service` (`D-V41-07/Q-27`) | `user-service`, `web-bff`, `challenge-service` | `community-v0.1.0` 계약 기반 `community-service` 부트스트랩. `ALL`=`GLOBAL`은 멤버십 행과 이벤트가 없는 공용 공간([community-v0.1.0 DECISIONS_PENDING.md](../../contracts/common-platform/community-v0.1.0/DECISIONS_PENDING.md), DB 채널 row 미생성). `social-service` `/api/v1/groups/**` 계약은 deprecated 처리 | 없음 (`community-service` 열린 PR 0건) |
| **§7 채널별 프로필 오버라이드** (`channel_profile`, `profile_scope_ref`) | **신규** | 프로필 표현: `user-service`<br>(멤버십/공개 상한 검증: `community-service`) | `web-bff` | `community-service` 멤버십/접근판정 API 또는 이벤트 소비, `D-V41-35`(상속/비움·채널 override 범위, PR #67 병합) | 없음 |
| **§7·§12 프로필/피드 소셜 차단·팔로우 연동** | **확장** | `social-service` (원본) + 소비자 Read Model | `user-service`, `community-service`, `content-service` | `social.relationship.events` v2 소비 projection 또는 내부 조회 API 패턴 통일 | 없음 (`content-service` PR #6 병합 완료; 후기 `FOLLOWERS` 가시성 연동은 후속 `V10+`) |
| **§8 프로필 카드·장착 API & 성장 진행률** | **확장** | `user-service` (프로필/장착), `reward-service` (레벨 정책/배지·칭호 목록) | `web-bff` (Web `/api/v1/*` + Desktop `/api/desktop/v1/*`) | `user-service` `growth`에 `nextLevelRequiredTotalExperience` 반영(`reward-service` 레벨 정책 확정 `D-B05` 연계), 공개 DTO vs 본인 DTO 분리 | 없음 |
| **§9 Home 접속·활동량 위젯** | **신규** | `activity-service` 내 분리 `Presence/Usage` 모듈 후보(`PB-D-05` 승인 전제) | `web-bff` | E2-01 원장과 완전 분리(`D-V41-38`), `PB-D-05/06` 및 PR #48 vs Handoff §9 단일화 필수 | **`ai-team` PR #48 (HIGH 충돌/중첩)** |
| **§9 Home 목표 달성률 위젯** | **확장 + 신규** | `challenge-service` (1차 챌린지 원본) / 추후 `adventure-service`(퀘스트) | `web-bff` | `challenge.ends_at` SQL 컬럼, `CLOSED` 전환, 기간별 집계 API(또는 `joined`/`expired` 이벤트), `D-V41-38`(종료 목표 분모·`Q-16` 초기화 기준, PR #67 병합) | 없음 |
| **§9 Home 활동 분야 레이더** | **재사용 + 신규** | 카테고리 원본: `content-service` (12종 시드 재사용)<br>활동 집계: `activity-service` (E2-01) | `web-bff` | `activity-service` E2-01 구축 + `content.catalog.events` 소비, `D-V41-38`(상위 카테고리 상대 정규화+원시 건수, 취향 6축과 분리) | 없음 |
| **§9·§10.1 캘린더 / 다가오는 일정** | **신규** | `schedule-service` (`D-V3-06`, 저장소 미생성) | `challenge-service`, `community-service`, `web-bff` | `schedule-service` 저장소 생성(`Q-32`), `sourceRef+occurrenceKey` 멱등 투영, 시스템 중요도 vs 개인 override(`Q-36`) | 없음 |
| **§9 Home 채널 소식 피드** | **신규** | `community-service` (채널 피드 조회 모델) | `web-bff`, `social-service`(차단 필터) | `community-service` 부트스트랩 + 채널 이벤트 소비 + `social` 차단 반영 | 없음 |
| **§9·§10.2 AI 추천 및 기간 한정 AI 유저** | **신규** | AI 실행/수명주기: `ai-agent-service` (`D-V41-26`)<br>시스템 추천: `recommendation-service`(미생성)<br>조우 규칙: `adventure-service`(미생성) | `user-service`(공통 프로필), `reward-service`, `web-bff` | Mock 우선(`D-V41-21`, `D-V41-40`), `platform-common` 봉투 `ai-agent` 등록(PR #8은 `activity` 전용 `1.4.0`으로 병합, `ai-agent`는 별도 계약을 거쳐 이후 버전), `user-service`/`auth-service` AI 호환 확장, `world_encounter`는 후속 Phase | 없음 (`platform-common` PR #8 병합 완료; `ai-agent` 봉투 등록은 후속 PR) |
| **§10 모험(Adventure) 통합 & 광장(Plaza) 탐색** | **재사용 + 확장** | 기존 각 도메인 서비스 (`challenge`, `content`, `asset`, `schedule`, `community`) + `adventure-service`(신규) | `web-bff` | `platform-common` `ResourceRef 1.0.0` 재사용 + 표시 계약 `ActivitySummary` 정의, 도메인 테이블 강제 통합 금지. 정적 광장 8메뉴는 DB 미생성 | 없음 (`content-service` PR #6 V8~V9/OpenAPI 병합 완료, 후속은 `V10+`. `ai-team` PR #63 병합 완료) |
| **§10 헤더 알림(SSE) vs 쪽지·추천서** | **재사용(알림) + 신규(추천서)** | 알림: `notification-service`<br>범용 추천서: `social-service` (E4-02)<br>(일반 DM은 `ADR 047`·`D-V41-41` 제외 확정) | `web-bff` | `notification-service` `category` 확장·전체 읽음 API + `web-bff` SSE 락 분리. `social-service` 추천서 E4-02 구현(`D-V41-41`) | 없음 |
| **§8·§9·§12 `web-bff` 통합 중계 & Project-B Bearer 경로** | **확장** | 조합/세션 전용 (원본 테이블 없음): `web-bff` | Web, Project-B | `ProfileSessionLock` 개선, `/api/v1/me`·Home 조합·미중계 소셜/콘텐츠/보상/알림/챌린지 라우트 추가, `/api/desktop/v1/*` Bearer 경로(`PB-D-02`, `D-B2-01~10`) 구현 | 없음 (`web-bff` 열린 PR 0건) |
| **§12·§13 공통 계약 (`ResourceRef`, `ResourcePublication`, CloudEvents)** | **재사용 + 확장** | `platform-common` | 전 서비스 | `ResourceRef`/`PrincipalRef`/`ResourcePublication 1.0.0` 재사용 + CloudEvent 봉투 **`1.4.0`**(`platform-common` PR #8로 `activity` 전용 병합, `ai-team` PR #62의 `1.4.0-proposed`와 일치; `ai-agent`는 별도 계약을 거쳐 이후 버전) + 서비스별 Gradle 의존성 연결 | 없음 (`platform-common` PR #8 병합 완료) |

---

## 4. Activity 중복 확인 (`activity-service` E2-01 vs 기존 접속·활동 통계)

### 4.1 판정 요약

- **물리적 코드 중복:** 현재 `activity-service`(`d8ad8a8e`)는 빈 스캐폴드이므로 코드·DB 레벨 중복은 아직 발생하지 않았다.
- **설계·요구사항 계층 중복 및 충돌 (HIGH):** `E2-01 감상·활동 기록 원장(D-V41-30~32)`과 `ai-team Draft PR #48(USER_PRESENCE_AND_HOME_ACTIVITY.md)` 및 `Design Handoff §9(Home 접속·활동량 위젯)` 사이에 **데이터 원천·단위·공개 범위·기간이 정면으로 겹치고 어긋나 있다.**
- **`auth-service` 세션 오용 금지:** `auth-service`(`d3cb1b1a`)는 로그인·세션 Kafka 이벤트를 전혀 발행하지 않으며, `LoginSessions.kt:185`의 `lastActiveAt`도 `greatest(access_token_issued_at, refresh_token_issued_at)`(토큰 회전 시각)일 뿐 실제 체류·활동 시각이 아니므로 접속·활동 통계 원본으로 사용할 수 없다.

### 4.2 3축 정밀 대조

| 비교 항목 | A. Activity Core (E2-01, 확정) | B. User Presence / Usage (PR #48 Draft) | C. Design Handoff §9 (Home 위젯 후보) | 충돌·중복 분석 |
|---|---|---|---|---|
| **근거** | `D-V41-30~32`, `activity-v0.1.0-draft` (PR #60, #62) | `ai-team` PR #48 (`USER_PRESENCE_AND_HOME_ACTIVITY.md`), Project-B `A-5`/`PB-D-05`/`PB-D-06` | `Common_Platform_Design_Handoff.md` §9 (`activity_daily_summary`, `activity_category_summary`) | — |
| **데이터 성격** | **도메인 행위 사실 원장** (콘텐츠 감상 기록·인증 6상태×4수준, 향후 문제은행·평가·능력 프로필) | **동의 기반 접속·추정 활성 시간 텔레메트리** (heartbeat 60s, Redis TTL 120~180s, AFK 5분, 다중 기기 구간 합집합, 트레이 상주 제외) | Home 접속·활동량 차트 + 활동 분야 레이더 | **원장 혼입 위험:** Handoff §9의 단일 `activity_daily_summary`에 A(사실 기록)와 B(접속 텔레메트리)를 함께 적재하면 PR #48의 *"검증 활동 원장과 엄격 분리"* 원칙 위반 및 Challenge(`E3-02`)·보상 오염 위험. |
| **지표 단위** | 활동 건수·회차·인증 상태/수준 | **시간(분/시간)** + 연속 접속 일수 + 웹/데스크톱 이용 비중 | `count_value` (원안 단위 미정 → `D-V41-38` 1차 기준: E2-01 활동 건수) | **1차 기준 확정(`D-V41-38`):** Home 접속·활동량은 1차로 E2-01 활동 건수를 제공한다. PR #48(시간 기반) Presence 지표는 `PB-D-05/06`·PR #48 승인 후 통합한다(잔여 미결). |
| **조회 범위 (`scope`)** | 본인 + 공개 설정(`PRIVATE`/`FOLLOWERS`/`PUBLIC`) + social 차단 | **본인(`SELF`) 전용** (타인 공개·전체 집계·관리자 통계는 별도 승인 전 금지) | **`scope` = 전체(`GLOBAL`) / 개인(`ME`)** | **공개 범위 충돌:** 플랫폼 전체(`GLOBAL`) 접속·활동량 그래프는 PR #48에 없으며 익명 집계·별도 승인 요건 필요. |
| **기간 옵션** | — | **7일 / 30일 / 6개월(월별)** | **7일 / 30일** | 기간 옵션 불일치(6개월 포함 여부 정합화 필요). |
| **Kafka 이벤트** | `activity.record.events` (`created/verified/corrected.v1`) → Challenge E3-02 입력 | **heartbeat Kafka 발행 금지** (Redis TTL + 제한적 PG 집계) | 기존 이벤트/집계 활용 | heartbeat는 절대 `activity.record.events`로 흘려보내지 않음. |

### 4.3 권장 분리 경계 (중복 방지 아키텍처)

신규 독립 서비스는 추가하지 않되(`PB-D-05` 방향 준용), `activity-service` 내부에서 두 영역을 **테이블·도메인 모델·이벤트·동의 정책까지 완전히 분리**한다.

1. **`activity-service / record` 모듈 (E2-01, `P1-01` 봉투 `1.4.0` 병합으로 착수 가능):** `activity_record`, `activity_verification`, `activity_category_summary`(승인 콘텐츠 12종 카테고리별 사실 활동 집계; `recommendation-service`의 취향 레이더 6축과 분리) 및 `activity.record.events` 토픽 전담.
2. **`activity-service / presence` 모듈 (`PB-D-05/06` 및 PR #48 정합화 승인 후 착수):** Redis TTL(실시간 기기/탭 상태) + 별도 PG 테이블(`presence_consent`, `usage_session_interval`, `usage_daily_summary`)로 접속·추정 활성 시간과 플랫폼 비중 전담. heartbeat Kafka 발행 금지, 동의 철회 시 독립 삭제 가능, 미기록·미동의를 `0`으로 표시하지 않음.

---

## 5. AI 유저 공통 계약 호환성 확인 (복제 모델 금지 검증)

### 5.1 판정 요약

- **결론: 가능하며, AI 전용 프로필·배지·칭호 복제 모델을 생성하면 안 된다.**
- **아키텍처·데이터 모델 근거:**
  - `platform-common` `PrincipalRef 1.0.0`의 `type` enum은 `["USER", "GROUP", "SYSTEM"]`이며 별도 `AI_USER` 타입이 없다. 기존 설계([SERVICE_OWNERSHIP.md](./SERVICE_OWNERSHIP.md), [AI_MANAGEMENT_CENTER.md](./AI_MANAGEMENT_CENTER.md) §2, [AI_AGENT_GATEWAY_MOCK_DESIGN.md](./AI_AGENT_GATEWAY_MOCK_DESIGN.md) §1~2)에서도 AI 유저에게 일반 유저와 동일한 **UUIDv7 `user_id`**를 부여하고 `user-service` 공통 프로필 + `reward-service` 공통 배지/칭호 계약을 재사용하도록 확정되어 있다.
  - `user_db.profile`, `reward_db.reward_account`/`badge_award`, `challenge_db.participation` 모두 `user_id uuid` 단일 키이며 `auth_db`에 대한 cross-DB FK가 없다.

### 5.2 실제 코드에서 발견된 6가지 구현 걸림돌 및 호환 해결책

동일 계약을 실제로 작동시키기 위해 P1~P2에서 해소해야 할 구체적 코드 장벽 6건은 다음과 같다.

| # | 서비스 / 파일 근거 | 현재 코드 제약 | 호환 해결 방향 (복제 모델 없이 확장) |
|---|---|---|---|
| **1** | `auth-service`: `V1__accounts.sql`, `AccountHttp.kt`, `ActivationOutbox.kt:82,86`, `OAuthConfiguration.kt:195-198` | `account.email`·`password_hash`가 `NOT NULL`, 가입 API는 `web-bff` 전용, `activationReason="EMAIL_VERIFIED"` 하드코딩, `svc-ai-agent` 서비스 scope 미등록. | `account_type(HUMAN\|AI_AGENT)` 추가 및 AI 계정 이메일·비밀번호 nullable + 직접 로그인 차단 제약, `svc-ai-agent` SAS 최소 권한 토큰(`D-V41-27`) 및 멱등 내부 프로비저닝 API 추가, `activationReason=AI_PROVISIONED` 확장. |
| **2** | `user-service`: `ActivationConsumer.kt:26-44`, `Profiles.kt:68-106` | `profile` 생성 진입점이 Kafka `auth.account.activated.v1` 소비 하나뿐이라 AI 승인 후 *"프로필 준비 전 실행 차단"*을 동기 검증·초기화할 내부 경로가 없음. | `auth.account.activated.v1` 기반 생성 흐름은 재사용하되, `svc-ai-agent` 전용 내부 프로필 초기화·준비 상태 조회 API 추가. |
| **3** | `user-service`: `ProfileSecurity.kt:151-168`, `Profiles.kt:207-222` | `UserTokenValidator`가 JWT `sub`의 UUIDv7 형식을 강제하므로 SAS `client_credentials` 서비스 토큰(`sub="svc-ai-agent"`)이 `401`로 거부됨. 또한 닉네임 변경 30일 쿨다운이 일괄 적용됨. | 내부 AI 프로필 관리 경로(`/api/v1/internal/ai-profiles/{userId}` 등)에 서비스 토큰 보안 체인(`user.ai-profile:write`)을 분리하고, 승인된 설정 버전 기반 업데이트 규칙 적용. |
| **4** | `user-service`: `V1~V6`, `Profiles.kt`, `ProfilePrivacy.kt` | `profile` 테이블·`publicView()`·검색 응답에 AI 식별 속성이 없어 AMC-R4 필수 요건인 **공개 AI 표기**가 불가함. | `profile`에 서버 전용 `actor_kind varchar(16) not null default 'HUMAN' check (actor_kind in ('HUMAN','AI'))` additive 컬럼 추가(일반 사용자 PATCH 불변), `Profile`/`publicView`/검색 DTO에 노출. |
| **5** | `reward-service` (`V5__badge_award.sql`), `challenge-service` (`Security.kt:135-139`) | `reward-service` 칭호 테이블 미구현 및 `badge_award.source_type` 3종 고정(`CHALLENGE_COMPLETION`, `LEVEL_INCREASE`, `ADMIN_GRANT`). `challenge-service` `isUser()`가 인간 로그인 클레임(`sid`, `roles`)을 강제함. | 배지·칭호·장착 모두 동일 `user_id` 키로 인간·AI 공용 유지. `source_type`에 AI/이벤트 출처 수용(실제 보상은 `D-V41-29` 기준 별도 승인 전 0원 E2E 가상 원장 전용). AI의 도메인 행동 토큰은 `D-V41-27`/`28` 규약에 맞춰 서비스별 검증 정비. |
| **6** | `platform-common`: `cloudevent-envelope-1.3.0.schema.json`, `cloudevent-envelope-1.4.0.schema.json` | `1.4.0`(PR #8 병합)은 `activity`만 추가했으며 허용 서비스 목록에 `ai-agent` 미등록, `Q-29` `data.actor{principal, actorKind}` 세부 미확정. | `ai-agent`는 별도 이벤트 계약 승인을 거쳐 `1.4.0` 이후 버전 봉투에 추가(또는 Q-29 패턴 전환)하고 `actorKind` 선택 확장을 확정. |

- **기간 한정 AI 유저 (`active` ↔ `offline`, 기록 보존):** [AI_AGENT_GATEWAY_MOCK_DESIGN.md](./AI_AGENT_GATEWAY_MOCK_DESIGN.md) §2·§4 및 [AI_MANAGEMENT_CENTER.md](./AI_MANAGEMENT_CENTER.md) §2에 이미 `offline` 전환(`ai.agent.offline.v1`), 계정·프로필·이력 보존, 연장 시 기존 계정 재활성화(`ai.agent.reactivated.v1`)가 설계되어 있어 Handoff §10.2와 완전히 정합한다. `world_location`/`world_encounter`는 후속 Phase(`adventure-service`와 경계 정리 후)로 배치한다.

---

## 6. Design Handoff §15 정책 대조 (`DECISIONS.md` · Q 목록)

### 6.1 이미 확정된 정책 (결정 번호만 인용 — 다시 질문하지 않음)

| 영역 | 확정된 결정 번호 | 핵심 확정 내용 (요약) |
|---|---|---|
| **배지·칭호 소유권 및 지급 상한** | `ADR 041`, `Q-01`, `D-V3-10`, `D-V41-19`, V4.1 §4/§8 | 배지·칭호 단일 소유=`reward-service`(Asset 이관 없음), `badge.award.granted.v1` `source=/badge-service` 유지, `max_award_count`(기본 1/NULL 무제한), 사용자 간 칭호 부여는 구조만 구현·UI/API feature flag OFF. |
| **프로필 공개·닉네임·차단/뮤트** | `Q-04`, `Q-05`, `D-V41-09`(`Q-30`), `D-V41-11`, `D-V41-16`(`Q-07`), `D-V41-23`, `D-V41-24`(`Q-37`) | 4항목 로그인 기본 공개·비로그인 차단·`ResourcePublication` 매핑, 닉네임 일반 사용자 신규·변경 시 2~10자·중복허용·30일 쿨다운, 차단 시 관계 양방향 해제·재팔로우 및 상대 프로필 조회·검색 금지·**차단 사실을 상대에게 통지하지 않음**·뮤트는 피드 숨김 전용, `followApproval` 기본 `PUBLIC`·전환 시 대기 요청 유지. |
| **공간/커뮤니티 소유 및 역할** | `D-V41-07`(`Q-27`), `D-V41-13`, `D-V41-17`(`Q-08`), [community-v0.1.0 DECISIONS_PENDING.md](../../contracts/common-platform/community-v0.1.0/DECISIONS_PENDING.md) | `community-service` 단일 소유(`social` 그룹 superseded), `OWNER/ADMIN/MEMBER` 3역할·가입 3방식·인원 상한. `GLOBAL`(=`ALL`)은 멤버십 행과 이벤트가 없음(로그인 사용자 전체, 근거: `community-v0.1.0/DECISIONS_PENDING.md` `GLOBAL 멤버십`). |
| **Activity E2-01 소유·인증·기록** | `D-V41-30`, `D-V41-31`(`Q-10`), `D-V41-32` | `activity-service` 감상 기록·인증 소유, 상태 6종×수준 4단계(1차 `SELF_REPORTED`), `(user, content, date)` 멱등키, 기본 `PRIVATE`, social 차단 반영. |
| **AI 1차 운영·보안·Mock·감사** | `D-V41-21`, `D-V41-22`, `D-V41-26`, `D-V41-27`, `D-V41-28`, `D-V41-29` | Mock 우선(유료 호출 0), DB append-only+해시체인 감사, 단일 `ai-agent-service`(Agent/Gateway 분리), SAS 최소권한 토큰, 동시성 1·기본 4행동(읽기·게시·댓글·팔로우)과 검수 대상 스카우트 제안(D-V41-75)·감사 90일·Kill Switch 관리자 전용, 0원 E2E 가상 보상 전용. |
| **일반 DM 제외 / 웹·데스크톱 동등 / 프론트 게이트** | `ADR 047`, `ADR 049`(`PB-D-01`), `PB-D-02`(`D-B2-01~10`), `D-V41-04`, `D-V41-08`(`Q-31`) | 실시간 채팅·일반 DM 제외(범용 추천서 E4-02 별도), 웹·데스크톱 동등 + `web-bff` Bearer `/api/desktop/v1/*` 분리, 프론트 착수 사용자 승인 게이트 유지. |

### 6.2 Handoff §15 8개 항목 및 추가 발견 대조 요약표

> **2026-12-14 업데이트:** 사용자가 §6.3의 권장안 `U-01`~`U-09`를 모두 승인했으며, 해당 결정은 D-V41-33~41 (PR #67 병합)로 `DECISIONS.md`에 기록되었다. 아래 표는 승인된 결정 번호와 여전히 미결로 남아 있는 기존/후속 항목을 구분해 표시한다.

| # | Handoff §15 항목 | 판정 (2026-12-14 기준) | 확정 결정 번호 (D-V41-33~41, PR #67 병합 포함) | 잔여 미결 ID (후속 Phase / 별도 승인) |
|---|---|---|---|---|
| **§15-1** | 대표 배지와 칭호의 스타일 충돌 | **확정 (`U-01` → `D-V41-33`)** | `ADR 041`, `Q-01`, V4.1 §4/§8, **`D-V41-33`**(PR #67) | 없음. 역할 제한은 `D-V41-52`로 일부 대체, 출시부터 배지 희귀도 표시(`D-V41-76`, 2026-12-16) |
| **§15-2** | 추가 배지 전시 슬롯 | **1차 확정 (`U-02` → `D-V41-34`)** | **`D-V41-34`**(PR #67: 정규화 테이블 + 1슬롯 상한 + 중복 장착 금지) | `Q-26`, `Q-36`, `D-B06`(추가 슬롯 수·해금·비용). 1슬롯 유지 재확인(`D-V41-54`, 2026-12-15) |
| **§15-3** | 채널별 장착/칭호(및 채널 프로필) | **1차 확정 (`U-03` → `D-V41-35`)** | `D-V41-07`, `D-V41-09`, `D-V41-17`, `Q-05`, **`D-V41-35`**(PR #67) | `C1-P01`(CREW/TEAM), `C1-P02`(종료·보존), `C1-P04`(공개 기본값) |
| **§15-4** | 배지 회수/만료/비활성 및 공개 | **장착·공개 확정 (`U-04` → `D-V41-36`)** | `D-V41-19`, `Q-04`, `D-V41-09`, `D-V41-16`, **`D-V41-36`**(PR #67, `D-B12` 대표 배지 공개 해소) | `C1-P04`. 회수 정책(`D-V41-59`)과 타인 컬렉션 공개(`D-V41-64`)는 2026-12-15 확정. `badge.award.revoked.v1` 계약 승격은 후속 작업 |
| **§15-5** | 개인화 적용 범위 | **확정 (`U-05` → `D-V41-37`)** | `ADR 049`, `D-V41-04`, **`D-V41-37`**(PR #67) | 없음. 장착 자산 안의 효과 선택은 `D-V41-53`으로 허용(2026-12-15) (제품 프론트 착수는 기존 게이트 `D-V41-04` 유지) |
| **§15-6** | 지표 계산·피드 | **1차 기준 확정 (`U-06` → `D-V41-38`)** | `D-V41-30~32`, `D-V41-16`, **`D-V41-38`**(PR #67, `Q-16` 초기화 기준 포함) | `PB-D-05`, `PB-D-06`, `ai-team` PR #48(Presence 통합·`scope=전체`), 챌린지별 초기화 설정(`Q-16` 잔여), 피드 보존·유형(`C1-P02`, `Q-36`) |
| **§15-7** | 테마 버전 | **확정 (`U-07` → `D-V41-39`)** | **`D-V41-39`**(PR #67) | 없음. DB 저장 범위는 `D-V41-55`로 명확화(2026-12-15) |
| **§15-8** | AI 방문자 및 자산 | **P1~P2·시각자산 확정 (`U-08` → `D-V41-40`)** | `D-V41-21`, `D-V41-22`, `D-V41-26~29`, **`D-V41-40`**(PR #67, `Q-21` 디자인 시각 자산 부분 확정) | `Q-20`, `Q-21`(라이선스·일반 첨부), `Q-26`, `Q-32`(`adventure-service`), `Q-33`, `Q-36`, `C1-P06`, `D-B13` |
| **추가 발견** | 쪽지(DM) vs 추천서(E4-02) 경계 | **확정 (`U-09` → `D-V41-41`)** | `ADR 047`, **`D-V41-41`**(PR #67: 일반 DM 제외 유지, E4-02 추천서 연결) | 없음 |

### 6.3 정책 결정 상세 — 확정 (사용자 승인 2026-12-14, D-V41-33~41 (PR #67 병합))

> 아래 `U-01`~`U-09`는 최초 분석 시 미확정 후보로 정리되었으나, **2026-12-14 사용자가 모든 권장안을 승인**하여 D-V41-33~41 (PR #67 병합)로 `DECISIONS.md`에 정식 기록되었다. 배경·선택지·영향 근거를 보존하되 각 항목의 상태를 **확정**으로 갱신한다.

#### [U-01 / §15-1] 대표 배지와 칭호의 스타일 충돌 — **확정 (`D-V41-33`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A) 역할 분리 고정** 채택 — Hero/위젯 테마·장식·발광·일러스트는 대표 배지 단독, 칭호는 닉네임 하단 텍스트 스타일(`text_style_key`)만 담당하며 `theme_key`/`ornament_key`는 nullable 예약.
- **검토 당시 상황:** 배지·칭호 모두 `reward-service` 단일 소유로 확정되었으나, 시각 메타데이터와 장착 모델이 미구현 상태이며 둘 다 Hero 배경/글꼴/테두리/장식을 지정할 때의 우선순위가 없었다.
- **선택지:**
  1. **(A) 역할 분리 고정 (승인):** Hero/위젯 테마·장식·발광·일러스트는 **대표 배지 단독**, 칭호는 **닉네임 하단 텍스트 스타일(`text_style_key`)만** 담당(칭호의 `theme_key`/`ornament_key`는 nullable 예약).
  2. **(B) 배지 우선 + 칭호 보완:** 충돌 시 대표 배지가 우선하고 배지가 비운 속성만 칭호가 채움.
  3. **(C) 사용자 선택 우선순위:** 유저가 Hero 스타일 원천(배지 vs 칭호)을 토글.
- **영향:** `reward-service` 배지/칭호 정의 DTO, `user-service` `appearance` 합성 로직, 추후 Web/Project-B Hero 렌더러.

#### [U-02 / §15-2] 추가 배지 전시 슬롯 및 중복 장착 — **확정 (`D-V41-34`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A) P1 정규화 스키마 + 1슬롯 상한 고정** 채택 — `profile_badge_slot`(`slot_index=0`, `badgeSlotCount=1`, `primarySlotIndex=0`, 동일 배지 중복 장착 금지). 추가 슬롯 수·해금 조건·비용은 `Q-26`/`Q-36` 확정 시 `asset-service` Entitlement와 연계(잔여 미결 유지).
- **검토 당시 상황:** `user-service`는 단일 `representativeBadgeId`만 가지며 경제 정책(`Q-26`, `Q-36`, `D-B06`)과 `asset-service` Entitlement 구현이 미완료였다.
- **선택지:**
  1. **(A) P1 정규화 스키마 + 1슬롯 상한 고정 (승인):** `profile_badge_slot(slot_index=0, badgeSlotCount=1, primarySlotIndex=0, 동일 배지 중복 장착 금지)`만 먼저 구축하고, 추가 슬롯 최대 수·해금 조건·비용은 `Q-26`/`Q-36` 확정 시 `asset-service` Entitlement로 연계.
  2. **(B) 지금 최대 슬롯 수(예: 3개)와 레벨/상점 해금 규칙을 일괄 확정.**
- **영향:** `user-service` 장착 테이블(`profile_equipment`/`profile_badge_slot`), `asset-service` Entitlement(후속), `web-bff` 프로필 응답.

#### [U-03 / §15-3] 채널별 프로필 및 장착(배지·칭호) 독립 범위 — **확정 (`D-V41-35`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A)** 채택 — 글로벌 프로필 상속 + `CHANNEL` 단위 `display_name`/`avatar`/`bio` 선택적 override(`INHERIT` vs `CLEAR` 구분), 채널별 배지·칭호 장착은 동일 `scope` 키로 확장 가능하게 두고 feature flag 제어, `CREW`/`TEAM`은 `C1-P01`까지 제외, 채널 닉네임은 `Q-05` 허용 문자 재사용(길이는 2~20자 유지) 및 30일 쿨다운 채널별 적용. (`GLOBAL`은 [community-v0.1.0 DECISIONS_PENDING.md](../../contracts/common-platform/community-v0.1.0/DECISIONS_PENDING.md) 기준 멤버십 행과 이벤트가 없는 공용 공간)
- **검토 당시 상황:** `user-service`는 글로벌 `profile`만 존재하고 `community-service`는 빈 저장소였다.
- **선택지:**
  1. **(A) 글로벌 상속 + `CHANNEL` 단위 선택적 override (승인):** 1차로 `display_name`/`avatar`/`bio` override + 명시적 `INHERIT` vs `CLEAR` 구분을 구현하고, 채널별 배지/칭호 독립 장착은 동일 `scope` 키로 확장 가능하게 두되 feature flag로 제어. `CREW`/`TEAM` override는 `C1-P01`까지 제외.
  2. **(B) 채널 프로필은 닉네임·아바타·소개만 override, 배지·칭호는 글로벌 고정.**
  3. **(C) 채널별 완전 독립 프로필(상속 없음).**
- **영향:** `user-service`(`channel_profile`, 상속 해석 조회 모델), `community-service` 멤버십/접근 판정 연동, `web-bff` 채널 컨텍스트 조회.

#### [U-04 / §15-4] 배지 회수/만료/비활성 · 공개 범위(`D-B10`/`D-B12`) · 테마 유지 · 참조 단위 — **확정 (`D-V41-36`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(C1) + (A1) + (B1)** 및 `ProfileFieldVisibility.representativeBadge` 추가 채택 — `awardId` 참조, 회수·만료·비활성 시 자동 장착 해제 + Default 전환, 비공개 배지는 타인 카드 Default / 본인 Home 테마 유지, 대표 배지 공개 기본값은 로그인 사용자 한정 `PUBLIC`(`FOLLOWERS`/`PRIVATE` 선택, `D-B12` 대표 배지 공개 해소). 단, 배지 회수 정책(`Q-12`)과 `badge.award.revoked.v1` 승격 및 타인 전체 배지 이력 공개 범위는 잔여 미결 유지.
- **검토 당시 상황:** `reward-service` `badge_award`에 회수/만료 컬럼·이벤트가 없고(`D-B10`/`Q-12` 미결), `PublicProfile.representativeBadgeId`는 `D-B12` 미결로 미노출이었다.
- **선택지:**
  1. **장착 참조 단위:** (C1) **`awardId`(지급 인스턴스 참조, 승인)** vs (C2) `badgeId`(정의 참조).
  2. **회수/만료/비활성 시:** (A1) **자동 장착 해제 + Default 테마 fallback (승인)** vs (A2) 경고 표시 후 수동 해제 대기.
  3. **비공개(숨김) 배지와 테마:** (B1) **타인 카드에서는 배지·테마 모두 Default로 숨김(정보 유출 차단), 본인 Home에서는 보유권 기준으로 테마 유지 (승인)** vs (B2) 숨김 배지는 장착 불가.
  4. **공개 설정 (`D-B12`):** `ProfileFieldVisibility`에 `representativeBadge` 추가(기본 `PUBLIC`, 로그인 사용자 한정, `FOLLOWERS`/`PRIVATE` 선택, **승인**).
- **영향:** `reward-service` 배지 조회/회수 이벤트, `user-service` 소유권 Read Model·자동 해제·공개 DTO 필터링.

#### [U-05 / §15-5] 개인화 적용 범위 및 설정 동기화 — **확정 (`D-V41-37`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A1) + (B1) + (C1)** 채택 — 배지 테마는 본인 Home 위젯과 해당 프로필 카드 영역 한정(앱 Shell·채널·탐색은 Default 유지), `appearanceMode(LIGHT|DARK|SYSTEM)`은 `user-service` `preferences` 서버 저장, 위젯 공개는 서버·본인 배치/숨김은 클라이언트 로컬, 수동 테마 override 미신설.
- **검토 당시 상황:** `user-service` `preferences`는 `locale`, `timeZone`만 저장하며, 타인 카드 열기로 뷰어 전체 테마가 바뀌지 않는 점만 확정되어 있었다.
- **선택지:**
  1. **배지 테마 범위:** (A1) **본인 Home 위젯 + 해당 프로필 카드(타인이 내 카드 열 때 내 카드 영역 한정)에만 적용, 앱 Shell/채널/탐색은 Default 유지 (승인)** vs (A2) 앱 Shell 전체에 본인 배지 테마 적용.
  2. **`appearanceMode` 저장:** (B1) **`user-service` `preferences`에 `appearanceMode(LIGHT|DARK|SYSTEM)` 서버 저장(다기기 동기화, 승인)** vs (B2) 클라이언트 로컬 저장만.
  3. **Home 위젯 레이아웃/숨김:** (C1) **공개 설정은 서버, 본인 배치/숨김은 클라이언트 로컬 우선 (승인)** vs (C2) 서버 저장.
- **영향:** `user-service` `Preferences` OpenAPI/DB 확장, Web/Project-B 공통 응답.

#### [U-06 / §15-6] Home 지표 계산 · PR #48 통합 · 피드 범위 — **확정 (`D-V41-38`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A2 선행 → `PB-D-05/06`·PR #48 승인 후 A1 통합) + (B1) + (C1)** 및 `Q-16` 반복 챌린지 `Asia/Seoul 00:00` 초기화 기준 채택. (`PB-D-05/06`·PR #48 Presence 통합, 챌린지별 초기화 설정 확장, 피드 보존/유형은 잔여 미결 유지)
- **검토 당시 상황:** `ai-team` PR #48(시간 기반, 본인 `SELF`, 7일/30일/6개월, `PB-D-05/06`)과 Handoff §9(`count_value`, `scope=전체/개인`, 7일/30일)가 정면 중첩되어 있었고 `challenge-service`는 목표 달성률 집계 API와 `joined`/`expired` 이벤트가 없었다.
- **선택지:**
  1. **접속·활동량:** (A1) PR #48 기준으로 통합(본인 `SELF` 시간 기반, `activity-service` 분리 `Presence/Usage` 모듈, `scope=전체`는 익명 집계 별도 승인 후 확장) vs (A2) **1차로 E2-01 활동 기록 건수만 먼저 제공하고 Presence는 `PB-D-05/06`·PR #48 승인 후 통합 (승인)**.
  2. **목표 달성률 분모:** (B1) **기간 내 종료(완료+미달성) 목표를 분모로 하고 진행 중 수는 별도 표기 (승인)** vs (B2) 전체 참여(진행 중 포함)를 분모로 계산.
  3. **활동 분야 레이더:** (C1) **E2-01 승인 콘텐츠 상위 카테고리별 건수(0~100 상대 정규화 + 원시 건수 병기), 취향 6축과 분리 (승인)**.
- **영향:** `activity-service` 모듈 분리, `challenge-service` 집계 API/이벤트, `community-service` 피드, `web-bff` Home 조합 API.

#### [U-07 / §15-7] 테마 버전 추적 및 카탈로그 관리 방식 — **확정 (`D-V41-39`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A)** 채택 — `theme_key` 논리 키로 최신 GDS 토큰 추적, `appearance_version`은 캐시 무효화 전용, 폐기 키 `default` fallback, 정적 버전 매니페스트(DB 테이블 미신설).
- **검토 당시 상황:** 테마 카탈로그·버전 정책이 기존 문서·코드에 전무했다.
- **선택지:**
  1. **(A) 논리 키(`theme_key`) 기준 최신 GDS 토큰 자동 추적 + `appearance_version`은 캐시 무효화용 + 폐기 키는 `default` fallback + 정적 버전 매니페스트(DB 테이블 미생성) (승인).**
  2. **(B) 장착 시점 `token_version` 영구 고정 및 서버 DB 카탈로그 관리.**
- **영향:** `reward-service` `appearance_version`, `user-service`/BFF `appearance.tokenVersion`, 공통 GDS 패키지.

#### [U-08 / §15-8] AI 방문자 잔여 운영 정책 및 시각 자산 정책 — **확정 (`D-V41-40`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A)** 채택 — `D-V41-21/29` 유지(P1~P2는 Mock + 0원 E2E 가상 원장 전용), 시각 자산은 프로필 이미지 정책(5MB, magic-byte 검증) 준용 및 관리자 등록 투명 PNG/WebP·정제 벡터만 허용(사용자 임의 SVG/외부 URL 금지). 유료 모델·예산·실보상·라이선스·일반 첨부·`adventure-service`는 기존 미결(`Q-20/21/26/32/33/36`, `C1-P06`, `D-B13`)로 남김.
- **검토 당시 상황:** AI 1차 범위(`D-V41-21/22/26~29`)는 이미 확정되어 있었으나 P1~P2 검증 경계와 시각 자산 허용 기준이 정리되지 않았었다.
- **선택지:**
  1. **(A) 기존 `D-V41-21/29` 유지(P1~P2는 Mock + 0원 E2E 가상 원장만 검증), 시각 자산은 프로필 이미지 정책(5MB, magic-byte 검증) 준용 + 관리자 등록 투명 PNG/WebP 및 정제 벡터만 허용(사용자 임의 SVG/외부 URL 금지) (승인).**
  2. **(B) 지금 실제 외부 AI 모델·운영 예산·실보상 확률까지 일괄 확정.**
- **영향:** `ai-agent-service`, `adventure-service`(미생성), `reward-service`/`asset-service` 자산 참조 검증.

#### [U-09 / 추가 발견] Handoff §10 '쪽지·추천서'와 `ADR 047`(일반 DM 제외) 경계 — **확정 (`D-V41-41`, 사용자 승인 2026-12-14, PR #67)**
- **확정 결과:** 권장안 **(A) `ADR 047` 유지** 채택 — 헤더/우편함의 '쪽지·추천서' 진입점은 `social-service` 범용 추천서(E4-02)로 연결하며 일반 DM은 범위 제외 유지.
- **검토 당시 상황:** `ADR 047`은 실시간 채팅과 일반 DM을 명시적으로 범위 제외했고, `social-service` OpenAPI에는 범용 추천서(`RecommendationLetterReserved`, E4-02)만 예약되어 있었다.
- **선택지:**
  1. **(A) `ADR 047` 유지 (승인):** 헤더/우편함의 '쪽지·추천서' 진입점을 `social-service` 범용 추천서(E4-02)로 구현(일반 DM 미구현).
  2. **(B) `ADR 047` 개정 승인:** 비실시간 단방향/양방향 일반 쪽지(DM)를 별도 도메인 기능으로 신규 추가.
- **영향:** `social-service` E4-02 범위, 차단·스팸·보존 정책, `notification-service` 도착 통지 연계.

---

## 7. P1 · P2 작업 패키지 제안 (작은 PR 단위)

에이전트 운영 원칙(Claude Code · Codex · AGY 3종 모두 핵심 구현·테스트·독립 리뷰에 적극 배정, 구현자와 독립 리뷰어 runner 분리, MN56 Test Guard 및 동시 무거운 빌드 제한 준수)과 기존 작업 큐(`ai-team` PR #48 진행 중; `platform-common` PR #8, `reward-service` PR #8, `user-service` PR #16, `content-service` PR #6, `auth-service` PR #22, `ai-team` PR #63·#67은 병합 완료)와의 비충돌 순서를 반영해 분할했다.

### 7.1 P1 작업 패키지 (배지·칭호·테마·프로필·AI 호환·채널 기반)

> **P1 첫 PR 3개 (`P1-01`, `P1-02`, `P1-03`)는 서로 저장소·스키마 범위가 완전히 상호 배타적이며 모두 병합되었다. `P1-01`은 `platform-common` PR #8(`activity` 전용 봉투 `1.4.0`), `P1-02`는 `reward-service` PR #8, `P1-03`은 `user-service` PR #16이다. `P1-02`·`P1-03`은 2026-12-14 승인된 정책 D-V41-33~41 (PR #67 병합)을 기준으로 구현했다.**

| 패키지 ID | PR 단위 목표 및 핵심 변경 | 담당 저장소 | 선행 조건 | 권장 Runner (구현 / 독립 리뷰) | 비고 · 충돌 관리 |
|---|---|---|---|---|---|
| **P1-01** *(첫 PR #1, 병합 완료)* | **공통 CloudEvent 봉투 `1.4.0` 및 계약 정합화:** `cloudevent-envelope-1.4.0.schema.json` 추가 및 `common-contracts:1.4.0` 준비. *(범위: `platform-common` PR #8은 `activity`만 추가한 `1.4.0`으로 병합되어 `ai-team` PR #62의 `1.4.0-proposed`와 일치한다. `ai-agent`는 별도 계약을 거쳐 이후 버전에 추가한다)* | `platform-common` (+ `ai-team` 계약 정합화) | `D-V41-30`, `D-V41-26` (`platform-common` PR #8 병합으로 `activity` 전용 범위 확정) | **Claude** / 독립 리뷰: **AGY** | `platform-common` PR #8 병합(`c57be1be`)으로 E2-01(`activity-service`) 착수 선행 게이트 해소. AI Agent용 `ai-agent` 봉투 등록은 별도 계약 후 후속 버전 PR. |
| **P1-02** *(첫 PR #2, 병합 완료)* | **배지 시각 메타데이터 및 보유 배지 조회 API:** `V7__badge_appearance.sql` (`badge_definition` 확장 또는 `badge_appearance`: `appearance_version`, `theme_key`, `icon_asset_ref`, `glow_style_key`, `ornament_key`, `hero_art_key`, `border_style_key`, `typography_key`, `names`, `status`) + `GET /api/v1/badges`, `GET /api/v1/badges/me` (cursor) + 테스트 | `reward-service` | `ADR 041`, `Q-01`, **`D-V41-33`**, **`D-V41-39`**, **`D-V41-40`** (2026-12-14 승인, `ai-team` PR #67 병합) | **Codex** / 독립 리뷰: **Claude** | `reward-service` PR #8 병합(`849ce216`). HEX/CSS/Figma node ID 저장 금지. `badge.award.granted.v1` `D-V3-10` 호환 유지. |
| **P1-03** *(첫 PR #3, 병합 완료)* | **대표 배지 소유권 Read Model · 슬롯 장착(1슬롯) · 409 해소 · 설정/AI 컬럼 확장:** `badge.award.granted.v1` 소비자(`source=/badge-service`, `partitionkey=awardId` 비순서 멱등), `profile_badge_ownership`, `profile_equipment`, `profile_badge_slot`(상한 1, `slot_index=0`, `awardId` 참조), 기존 `PATCH /api/v1/profiles/me` `representativeBadgeId` 409 해소 어댑터, `preferences.appearance_mode` 및 `profile.actor_kind`(`HUMAN\|AI`) additive migration | `user-service` | 기존 `badge.award.granted.v1` 계약, **`D-V41-34`**, **`D-V41-36`**, **`D-V41-37`** (2026-12-14 승인, `ai-team` PR #67 병합) | **AGY** / 독립 리뷰: **Claude** | `user-service` PR #16 병합(`b943778c`). `D-V41-34`(1슬롯 고정·중복 금지)·`D-V41-36`(`awardId` 참조)·`D-V41-37`(`appearanceMode` 서버 저장) 기준 구현. |
| **P1-04** | **칭호 정의·지급 이력 및 이벤트 계약:** `title_definition`(`names`, `text_style_key`, `appearance_version`), `title_award`, 보유 칭호 조회 API(`GET /api/v1/titles/me`), 칭호 지급 이벤트 발행 (사용자 간 칭호 부여는 V4.1 §13 AC 기준 flag OFF) | `reward-service` | `P1-02` 병합, **`D-V41-33`** | **Codex** / 독립 리뷰: **AGY** | `V8+` 순차 마이그레이션으로 `P1-02`와 충돌 방지. |
| **P1-05** | **칭호 장착 · 공개 프로필 카드 확장 · 기존 이슈 정비:** `user-service` 칭호 소유권 Read Model + `equipped_title_ref` 장착, 공개 프로필 카드 DTO(`appearance`, `equipment`, `growth`, `actorKind`) 및 `ProfileFieldVisibility.representativeBadge`(`D-V41-36`, `D-B12`(대표 배지 공개) 해소), Issue #8(`FOLLOWERS` 연동 기반)·#10(`imageUrl` 통일) 정리 | `user-service` | `P1-02`, `P1-03`, `P1-04`, **`D-V41-33`**, **`D-V41-36`** (PR #67 병합) | **AGY** / 독립 리뷰: **Codex** | `user.profile.updated.v1` T-E 개인정보 비포함 유지. |
| **P1-06** | **AI 유저 계정 프로비저닝 및 관리자/서비스 Scope 확장:** `auth_db` `account_type(HUMAN\|AI_AGENT)`, `svc-ai-agent` SAS 최소 권한 토큰·내부 프로비저닝 API(`D-V41-27`), `challenge:manage`·`badge:manage` 관리자 scope 등록(`D-B16`) | `auth-service` | `D-V41-27`, `D-B16` (`auth-service` PR #22 병합 완료) | **Claude** / 독립 리뷰: **Codex** | 남은 열린 PR `#11`(Gradle Wrapper)과 도메인 스키마(`V9+`) 충돌 없음. |
| **P1-07** | **`user-service` AI 내부 프로필 경로 + `community-service` 부트스트랩(공간·멤버십):** (a) `user-service` `svc-ai-agent` 보안 체인 분리·내부 AI 프로필 API, (b) `community-service` `community-v0.1.0` 기반 공간(`CHANNEL`/`CREW`/`TEAM` + `GLOBAL` 공용규칙)·멤버십·`decideSpaceAccess` 구현 | `user-service` (PR 1), `community-service` (PR 1 — 병렬 가능) | (a) `P1-03`, `P1-06` / (b) 없음(`community-v0.1.0` 승인 완료) | (a) **AGY** / 리뷰 **Claude**<br>(b) **Codex** / 리뷰 **AGY** | `social-service` `/api/v1/groups/**` 계약과 이중 구현 금지. |
| **P1-08** | **채널별 프로필 오버라이드(`channel_profile`):** `(user_id, channel_id)` 오버라이드 테이블, 상속(`INHERIT`) vs 명시적 비움(`CLEAR`) 해석 조회 모델, `community-service` 멤버십/공개 상한 검증 | `user-service` | `P1-05`, `P1-07(community)`, **`D-V41-35`** (PR #67 병합) | **Claude** / 독립 리뷰: **AGY** | 채널 탈퇴/종료 정책(`C1-P02`)은 잔여 미결이므로 정책 키 예약. |

### 7.2 P2 작업 패키지 (Home 통계 · 일정 · 채널 피드 · 탐색/추천서 · AI Mock · BFF 통합)

| 패키지 ID | PR 단위 목표 및 핵심 변경 | 담당 저장소 | 선행 조건 | 권장 Runner (구현 / 독립 리뷰) | 비고 · 충돌 관리 |
|---|---|---|---|---|---|
| **P2-01** | **`activity-service` E2-01 감상 기록·인증 코어 및 활동 분야 집계:** `activity_record`/`activity_verification` (`D-V41-30~32`), `content.catalog.events` 소비(승인 콘텐츠 로컬 조회 모델), `activity.record.events` 발행, `activity_category_summary`(12종 카테고리 레이더, `D-V41-38`) | `activity-service` | `P1-01`(봉투 `1.4.0`, 병합 완료), **`D-V41-38`** | **Codex** / 독립 리뷰: **Claude** | Presence 테이블·토픽과 엄격 분리. |
| **P2-02** | **`challenge-service` E3-02 자동 진행 · 마감 컬럼 · 목표 달성률 집계:** `ends_at` SQL 컬럼 추출, `CLOSED` 전환, `activity.record.created.v1` Kafka 소비자, 기간별 목표 달성률 집계 API(또는 `joined`/`expired` 이벤트) | `challenge-service` | `P1-06`(`challenge:manage`), `P2-01`, **`D-V41-38`** (PR #67 병합) | **AGY** / 독립 리뷰: **Codex** | 1차 `CHALLENGE` 유형 기준, `activity_type` 확장 슬롯 예약. |
| **P2-03** | **소셜 내부 관계/차단 조회 패턴 통일 & E4-02 범용 추천서:** (a) 서비스 간 차단/팔로우 조회 패턴 확정(`social.relationship.events` v2 소비 또는 내부 조회 API) 및 `content-service` PR #6(병합 완료) 후기 `FOLLOWERS` 연동(`V10+`), (b) `social-service` `RecommendationLetter` E4-02 구현 | `social-service`, `content-service` (별도 PR) | `content-service` PR #6 병합 완료 (`ai-team` PR #63 병합 완료), **`D-V41-41`** (`ADR 047` 유지 확정, PR #67 병합) | **Claude** / 독립 리뷰: **AGY** | `content-service` PR #6이 사용한 `V8~V9` 다음 `V10+`부터 사용. |
| **P2-04** | **채널 소식 피드 조회 모델:** `community-service` 채널 피드(`channel_feed_item`) + `ALL`/가입 채널 cursor 필터 + `social` 차단 반영 | `community-service` | `P1-07(community)`, `P2-03` | **Codex** / 독립 리뷰: **AGY** | 비공개 채널 데이터 유출 차단 테스트 필수. |
| **P2-05** | **`activity-service` Presence/Usage 분리 모듈 (Home 접속·활동량):** 동의 모델(`presence_consent`), Redis TTL heartbeat, 다중 기기 구간 합집합, 일/월 집계 API | `activity-service` | `ai-team` **PR #48** 정합화 및 `PB-D-05`/`PB-D-06` 승인 (`D-V41-38` 전제) | **AGY** / 독립 리뷰: **Claude** | E2-01 원장/토픽과 분리, heartbeat Kafka 발행 금지. |
| **P2-06** | **통합 캘린더/일정 (`schedule-service`) 및 알림 확장:** `schedule-service` 생성(`Q-32` 승인 후)·`sourceRef+occurrenceKey` 멱등 투영 + `notification-service` 신규 `category` 확장·전체 읽음 API | `schedule-service`(신규), `notification-service` | `Q-32` 저장소 승인, `P2-02` | **Claude** / 독립 리뷰: **Codex** | 알림과 쪽지/추천서 분리 유지. |
| **P2-07** | **`ai-agent-service` AMC-G1 Mock 구현:** `ai-agent` + `ai-gateway` (`mock:fixture-v1`, 비용 0), 90일 append-only+해시체인 감사(`D-V41-22`), Kill Switch, 기간 한정 `active`↔`offline` 수명주기 | `ai-agent-service` | `P1-01`(단, `ai-agent` 봉투 등록은 별도 계약 후 이후 버전), `P1-06`, `P1-07(user AI)`, **`D-V41-40`** | **Codex** / 독립 리뷰: **Claude** | `D-V41-21`/`D-V41-29`/`D-V41-40` 준수(유료 호출 0, 실보상 0). |
| **P2-08** | **`web-bff` 세션 락 개선 · Home/프로필 통합 · SSE 중계 · Project-B Bearer 경로:** `ProfileSessionLock` 토큰 갱신 전용 락 분리 및 SSE 예외 처리, `/api/v1/me`·Home 조합(`degraded[]` 부분 실패 격리)·알림/보상/챌린지 중계, `/api/desktop/v1/*` Bearer 경로(`PB-D-02`, `D-B2-01~10`) | `web-bff` | `P1-02`, `P1-03`, `P1-05`, `P2-01~04` (단계별 분할 PR 권장) | **AGY** / 독립 리뷰: **Claude** | 쿠키/CSRF/ETag/`no-store` 유지, 브라우저 토큰 노출 금지. |

### 7.3 승인 대기 후속 단계 (착수 보류)

- **P3 (Web & Project-B 제품 프론트엔드):** Figma Client/GDS 정리 완료 및 **사용자의 명시적 프론트엔드 착수 승인** 이후 진행 (`D-V41-04`, `D-V41-08`, `PB-D-07`). GDS 원본 토큰·컴포넌트 기준으로 구현하며 Figma Client 임시 마스터/Override 복제 금지.
- **후속 Phase (광장 동적 조우 `world_location`/`world_encounter` · 실유료 AI 모델 · 실보상):** `adventure-service` 저장소 승인(`Q-32`) 및 AI 운영 비용·경제 정책(`Q-20`/`Q-26`/`Q-33`/`Q-36`) 별도 승인 후 진행.

---

## 8. Notion 프로젝트 허브 반영용 요약

> 본 실행 환경에서는 Notion 접근 권한이 없어(**접근 불가**) 기존 AI 팀 프로젝트 허브의 Common Platform 페이지를 직접 수정하지 못했다. 아래 요약과 본 문서(PR #66) 링크를 기존 Common Platform 페이지에 추가(신규/중복 페이지 생성 금지)해 반영할 수 있다.

- **확정된 디자인·기획 변경:** Hero/프로필 카드 공통화, 대표 배지(5종 샘플 기준 시각 메타데이터·1슬롯 우선/확장 가능), 24종 GDS 조화형 테마 + Light/Dark(48조합), 칭호 장착, 글로벌/채널별 프로필, Home 6종 위젯, 모험/광장 탐색 통합, Web/Project-B 공통 계약 유지(Project-C 분리).
- **기존 구현 대비 핵심 갭:**
  - `user-service` 대표 배지 소유권 Read Model·1슬롯 장착·`appearanceMode`·`actorKind`는 P1-03(`user-service` PR #16) 병합으로 반영. 칭호/채널 프로필은 미구현.
  - `reward-service` 배지 시각 메타데이터·배지 조회 HTTP API는 P1-02(`reward-service` PR #8) 병합으로 반영. 칭호·회수/만료는 미구현.
  - `asset-service`·`community-service`·`activity-service`·`ai-agent-service` 4개 저장소는 빈 스캐폴드 상태.
  - `platform-common` `1.3.0`에 `ResourcePublication 1.0.0` 반영 완료. 봉투 `1.4.0`은 `platform-common` PR #8로 `activity`만 추가해 병합(`ai-team` PR #62의 `1.4.0-proposed`와 일치). `ai-agent`는 별도 계약을 거쳐 이후 버전에 추가.
  - `web-bff` `ProfileSessionLock` 503 충돌 해소 및 `/api/v1/me`·Home·SSE·Project-B Bearer 경로 추가 필요.
- **단일 소유권 확정:** 배지·칭호 = `reward-service`(`ADR 041`, `Q-01`), 프로필·장착·채널 표시 오버라이드 = `user-service`, 아이템/재화/해금권 = `asset-service`, 공간·멤버십·채널 피드 = `community-service`(`D-V41-07`), 감상 원장(E2-01) 및 분리 Presence 모듈 = `activity-service`, 알림 = `notification-service`, 추천서(E4-02) = `social-service`.
- **진행 중 PR 충돌 주의:** `ai-team` PR #48(Home 접속/활동량 요구사항 중첩). *(병합 완료: `ai-team` PR #63·#66·#67, `platform-common` PR #8(`activity` 전용 `1.4.0`), `reward-service` PR #8, `user-service` PR #16, `content-service` PR #6(Flyway V8~V9/OpenAPI), `auth-service` PR #22)*
- **현재 상태:** P0 갭 분석 완료(PR #66 병합) · 정책 `U-01`~`U-09` 사용자 승인 완료(D-V41-33~41 (PR #67 병합)) · P1-01(`platform-common` PR #8, `activity` 전용 `1.4.0`)·P1-02(`reward-service` PR #8)·P1-03(`user-service` PR #16) 병합 완료 · `content-service` PR #6 병합 완료 · **프론트엔드(P3) 미승인 대기**.
