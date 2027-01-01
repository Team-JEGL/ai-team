# Decisions — Decision Log

이 파일이 v3 지시의 `DECISION_LOG.md` 역할을 한다(별도 파일 없음). 확정 ADR 색인, v3.0으로 추가·대체된 결정, 이미 사용자가 정한 정책, 제안 상태의 기술 결정, 사용자 결정이 필요한 정책, 변경 이력을 한곳에서 관리한다.

**번호 표기:** Duet 쪽 결정은 `Duet-DNN`으로 적고, `D-V41-NN`과 번호가 겹쳐도 다른 결정이다.

## 확정 ADR 색인
| ID | 결정 |
|---|---|
| 001 | AI 팀 / 공통 플랫폼 / Project-C 분리 |
| 002 | MSA |
| 003 | Polyrepo |
| 004 | Kotlin + Spring Boot + Java 25 |
| 005 | Hexagonal Architecture |
| 006 | React + TypeScript + Vite |
| 007 | TDD + JUnit 6 |
| 008 | GitHub Flow 및 PR 병합 |
| 009 | Spring Security Authorization Server — **V4.1의 Keycloak 표기에도 유지(D-V41-01, 2026-12-01 사용자 확정). Keycloak은 OIDC 연계 후보로만 기록** |
| 010 | OAuth2/OIDC/JWT |
| 011 | 독립 Web BFF |
| 012 | PostgreSQL 서비스별 DB |
| 013 | Redis 선택 사용 |
| 014 | Kafka KRaft |
| 015 | 도메인별 Topic |
| 016 | JSON + CloudEvents |
| 017 | At-least-once + Outbox + Inbox |
| 018 | REST + OpenAPI 계약 우선 |
| 019 | RFC 9457 |
| 020 | UUID v7 |
| 021 | 공통 멀티모듈 |
| 022 | GitHub Packages |
| 023 | Docker Compose |
| 024 | Windows 개발 / OCI 운영 |
| 025 | Development 자동 배포 |
| 026 | Production 사용자 승인 |
| 027 | 독립 Challenge Service |
| 028 | 독립 Badge Service — **v3 ADR 041로 대체(v3 §8, Q-01 확정. 카탈로그 정리는 별도 PR)** |
| 029 | 독립 Reward Service |
| 030 | XP와 게임 재화 독립 — 유지. v3에서는 XP가 reward, 재화가 asset으로 서비스까지 분리됨 |
| 031 | XP 기반 레벨 |
| 032 | 현재 값 + 원장 — 유지. asset Wallet에도 적용 |
| 033 | 웹/이메일 알림 — v3 ADR 046으로 확장 |
| 034 | SSE |
| 035 | S3 호환 Object Storage |
| 036 | 한국어 우선 및 다국어 확장 |
| 037 | platform-web 내부 관리자 — V4.1 §4 "Admin frontend 별도 앱"과 충돌(C-08, Q-34) |

세부 확정 정책은 관련 문서를 참조한다. ADR 번호는 기존 통합 명세의 번호를 유지한다.

## v3.0 결정 (2026-11-30, 사용자 지시 Architecture v3.0)

v3 지시 원문에 따른 결정이다. 근거 절은 v3 원문 번호다. 원문은 ARCHITECTURE, PLATFORM_REQUIREMENTS, ROADMAP, AGENTS에 나눠 그대로 옮겼다.

| ID | 결정 | 근거 | 대체·영향 |
|---|---|---|---|
| 038 | Architecture v3.0을 설계 기준으로 채택. 기존 결과물을 보존하고 확장한다 | §1, §14 | — |
| 039 | 15개 애플리케이션 서비스(web-bff 포함). infrastructure·platform-common·ai-team·프론트 저장소는 별도 | §5 | ARCHITECTURE 3장 |
| 040 | 서비스 분리 7개 기준과 서비스 내부 모듈 구조 | §4 | ARCHITECTURE 6장 |
| 041 | Badge·Achievement·Experience·Level은 reward 소유. badge-service를 만들지 않음 | §5, §8 | ADR 028 대체. 저장소가 없어 이관 비용 없음. v3와 Q-01로 확정. `config/repositories.psd1` 정리는 별도 PR |
| 042 | Item·Inventory·Point Balance는 asset 소유. Item·Inventory·Wallet은 단일 서비스·단일 트랜잭션 경계 | §6.11, §8 | reward POINT 원장 이관(MIGRATION_PLAN 3장) |
| 043 | 토론·재판·거버넌스는 deliberation 단일 엔진 + 템플릿·정책 | §6.9 | — |
| 044 | 공통 참조 모델 PrincipalRef·ParticipationScope·ResourceRef. 거대한 공통 구현 라이브러리 금지 | §7 | EVENT_CONTRACT_PLAN 4.3 |
| 045 | Expansion Roadmap E0~E9. 기존 Phase 번호와 분리 | §11 | ROADMAP |
| 046 | 알림에 Discord·카카오톡 포함(공식 API) | §6.14 | ADR 033 확장, PLATFORM_REQUIREMENTS 0장 |
| 047 | 범위 제외: 실시간 채팅, 일반 DM, 음성·영상 통화, 현금 아이템 거래, 포인트 환전 | §12 | v1 제외 목록 대체 |
| 048 | 초기 AI 연동은 공통 인터페이스·모듈. 독립 AI Gateway는 후속 | §12 | V4.1은 AI Agent 서비스와 Gateway를 Phase 4에 둔다(C-07, Q-33) |

ADR 047의 "포인트 환전" 제외와 V4.1 §7.1의 관계: V4.1도 "현금 환전/실물 화폐 거래 제외", "다른 재화 자동 환전 금지"라고 적었다. 동시에 "환율 및 교환 정책 분리"를 요구한다. 재화 간 교환을 허용할지는 V4.1 §14 미결 항목(재화 교환)이며 Q-36에 포함했다. 그 전까지는 ADR 047을 유지한다.

## Project-B 결정 (2026-12-09)

Project-B(데스크톱 애플리케이션) 추가에 따른 결정이다. 근거와 영향 분석은 [Project-B ARCHITECTURE_IMPACT](../project-b/ARCHITECTURE_IMPACT.md)와 [ROADMAP 4장](../project-b/ROADMAP.md#4-사용자-결정-필요-항목)에 있다.

| ID | 결정 | 근거 | 대체·영향 | 상태 |
|---|---|---|---|---|
| 049 | **웹과 데스크톱은 동등한 핵심 클라이언트 플랫폼이다.** 공통 인증·API·실시간 이벤트·알림 설계는 특정 클라이언트(브라우저)에 종속되지 않게 한다. 플랫폼별 UI/UX와 기능 차이는 허용하고, 공통 비즈니스 로직은 중복 구현하지 않는다 | 사용자 지시 4.1·4.2, Project-B PB-D-01 | PLATFORM_REQUIREMENTS.md:802의 "웹 우선" 문구를 이 결정이 대체한다(원문은 v1.0 기록으로 남김). 영향 항목은 Project-B ARCHITECTURE_IMPACT A-1~A-8. 구체 변경(데스크톱 공개 클라이언트, web-bff Bearer 경로 등)은 각 서비스 PR에서 계약 리뷰를 거친다. ADR 009(SAS)·ADR 011(독립 Web BFF)은 유지한다 | **확정. 사용자 결정 2026-12-09.** **아키텍처 원칙 변경이므로 수동 승인 대상**이다. 이 결정을 담은 PR과 이후 원칙을 바꾸는 변경은 자동 병합하지 않고 사용자가 직접 검토·승인한다 |

## V4.1 결정 (2026-12-01)

근거 절은 V4.1 지침 원문 번호다. 원문은 README, AGENTS, SERVICE_OWNERSHIP, PLATFORM_REQUIREMENTS, EVENT_CONTRACT_PLAN, ROADMAP, 이 파일에 나눠 옮겼다(README "문서 이름 대응").

| ID | 결정 | 근거 | 상태 |
|---|---|---|---|
| D-V41-01 | **인증 서버는 Spring Authorization Server를 유지한다(ADR 009).** V4.1의 "Keycloak/OIDC 연계"·"Keycloak/OIDC/JWT" 표기는 도입 대상이 아니다. 외부 IdP와 OIDC로 연계할 때의 후보로만 기록한다 | V4.1 §4, ADR 009, auth-service 구현(PR #1·#6·#8·#9) | **확정. 사용자 결정 2026-12-01.** 결정 대기 목록에 두지 않는다 |
| D-V41-02 | V4.1 지침을 최신 설계·실행 지시로 적용한다. 확정 ADR·사용자 결정과 부딪히는 지점은 결정 전까지 기존 결정을 유지하고 아래 "V4.1 충돌 목록"에서 관리한다 | V4.1 §1, §15-1 | 지시 반영 |
| D-V41-03 | 18개 논리 서비스는 소유 경계다. 물리 배포 단위·저장소 수와 같다고 보지 않는다 | V4.1 §4 | 지시 반영. 물리 단위는 Q-28·Q-32 |
| D-V41-04 | 프론트엔드 시작 게이트: `FRONTEND_IMPLEMENTATION_APPROVED = false`, `FIGMA_HANDOFF_STATUS = IN_PROGRESS`, 프론트 Task는 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`. 사용자 명시 응답 없이는 바꾸지 않는다 | V4.1 §3 | 지시 반영. 상태 기록은 AGENTS |
| D-V41-05 | V4.1 §15-3 문서는 기존 파일을 갱신한다(EXPANSION_ROADMAP = ROADMAP.md, DECISION_LOG = 이 파일). 새 파일을 만들지 않는다 | V4.1 §15-1·3 | 반영 |
| D-V41-06 | 기존 Topic·type·봉투 속성 이름은 바꾸지 않는다. V4.1 envelope 필드는 CloudEvents 속성의 논리 이름으로 매핑한다(EVENT_CONTRACT_PLAN 8.1). actorRef 위치와 허용 목록 방식은 Q-29 | V4.1 §11, ADR 016 | **확정(Q-29, 사용자 결정 2026-12-02): CloudEvents 유지 + 매핑.** actorRef 위치·`source` 허용 방식·`adventure.events` 이름은 권장안을 기본으로 봉투 1.2.0 계약 리뷰에서 정한다 |
| D-V41-07 | **Group은 처음부터 community-service에서 시작한다(안 A).** social에는 Group을 구현하지 않는다. #11 social 그룹 계약은 superseded로 표시하고 community 계약으로 옮긴다. PrincipalRef `GROUP`·ResourceRef `group`은 유지한다 | V4.1 §4·§5, C-02 | **확정. 사용자 결정 2026-12-02(Q-27)** |
| D-V41-08 | **platform-web 저장소는 프론트 시작 사용자 승인 때 생성한다.** V4.1 §3 게이트를 유지하고, `FRONTEND_IMPLEMENTATION_APPROVED = true` 전에는 생성하지 않는다. Q-03(E1과 함께 생성)을 대체한다. 계정은 ggyaal | V4.1 §3, C-06b | **확정. 사용자 결정 2026-12-02(Q-31)** |
| D-V41-09 | **공개 모델은 기존 값(Q-04: PUBLIC·FOLLOWERS·PRIVATE)을 유지한다.** V4.1 visibility·audience는 매핑으로 대응하고(PUBLIC → PUBLIC+GLOBAL, FOLLOWERS → RESTRICTED+FOLLOWERS, PRIVATE → PRIVATE(SELF)), 공통 필드는 선택 필드로 추가한다. 기존 enum은 바꾸지 않는다 | V4.1 §5, Q-04, C-06a | **확정. 사용자 결정 2026-12-02(Q-30)** |
| D-V41-10 | **이벤트 형식은 CloudEvents를 유지한다(ADR 016).** V4.1 envelope 필드는 CloudEvents 속성의 논리 이름으로 매핑한다(D-V41-06) | V4.1 §11, ADR 016, C-04 | **확정. 사용자 결정 2026-12-02(Q-29)** |
| D-V41-11 | **팔로우: 공개 계정은 즉시 팔로우, 비공개 계정은 요청·승인.** 차단·뮤트의 세부 효과는 D-V41-16에서 확정했다 | V4.1 §4 Social, Q-07 | **확정. 사용자 결정 2026-12-02(Q-07 팔로우 부분)** |
| D-V41-12 | **V4.1 Phase(0~8)를 ROADMAP Phase 행으로 추가하지 않는다.** E0~E9와 진행 자동화는 그대로 두고, V4.1 순서는 대응표와 Task 선행 관계로 반영한다(ROADMAP 7.1) | V4.1 §12, ai-team #12 | **확정. 사용자 결정 2026-12-02(Q-35)** |
| D-V41-13 | **community-service 저장소는 Community 개발 착수 때 `Team-JEGL/community-service`라는 이름의 공개 저장소로 생성한다.** 생성 시점은 착수 때이며 지금 만들지 않는다. 이 결정의 범위는 community-service이며, 신규 저장소 일반 방침은 D-V41-15를 따른다 | V4.1 §4, Q-02, Q-27(D-V41-07) | **확정. 사용자 결정 2026-12-07(Q-32 community 부분: "착수 시 공개")** |
| D-V41-14 | **예약 ID 없는 Asset fence는 현행 HTTP 확인과 Community O12 정산 이벤트로 유지한다.** 보상 승인 정책은 별도 결정으로 남긴다. 승인 결정과 보상 커밋은 내부 감사에서만 연결하며 HTTP·Kafka·공통 감사 스키마에 필드를 추가하지 않는다. **[2026-12-16 일부 대체: D-V41-77]** 배지·칭호의 공개 전 검수와 개별 지급 범위만 확정한다. | [Asset 예약·정산 계약](../../contracts/common-platform/asset-opening-v0.1.0/README.md), ai-team #25·#31·#32 | **확정. 사용자 결정 2026-12-07.** 그 외 승인 주체·범위, 보상 형태, 감사 조회·보존 정책은 미결 |
| D-V41-15 | **신규 서비스 저장소는 해당 Expansion Phase 착수 때 42jeelee 계정으로 공개 생성하고 Secret scan CI를 필수로 적용한다.** **[2026-12-25 우선 적용: D-V41-121]** 미생성 신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2에 만들지 않으며, 해당 Wave 작업을 시작할 때 **저장소마다 사용자 승인**을 받고 생성한다. **`D-V41-121`이 이 결정의 "Phase 착수 시 Manager 위임"보다 우선한다.** | Q-02, 기존 조직 저장소 10개가 모두 공개이며, GitHub Free 비공개 저장소에서는 브랜치 보호 규칙과 병합 카드를 사용할 수 없다 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** · 2026-12-25 D-V41-121 우선 적용 |
| D-V41-16 | **차단은 관계를 양방향으로 해제하고, 서로 다시 팔로우하거나 상대 프로필을 조회·검색할 수 없게 한다. 차단 사실은 상대에게 통지하지 않는다. 뮤트는 피드에서 숨기는 데만 적용한다.** | Q-07, D-V41-11의 팔로우 정책에 추가. 상호 재팔로우 및 상대 프로필 조회·검색 금지는 양방향 차단에 대한 Engineering Manager의 해석이다 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** |
| D-V41-17 | **Community의 SpaceRole은 OWNER·ADMIN·MEMBER다. 가입 방식은 공간별로 자유 가입·신청 후 승인·초대 전용 중 선택하고, 인원 상한은 설정값으로 둔다.** | Q-08, ai-team PR #11 그룹 계약과 대응, Q-27 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** |
| D-V41-18 | **사용자가 콘텐츠를 등록하고 관리자가 검수한 뒤 공개한다. 외부 API 식별자만 저장하며 외부 API를 호출하지 않는다. 제공자 선택은 비용 확인 후 별도로 결정한다.** **[2026-12-15 일부 대체: D-V41-67·68]** 공급처 확인 시 자동 등록하며 미등재 요청만 AI 또는 관리자가 검증한다. 외부 호출 예외는 약관 검증과 공급처·비용 별도 사용자 승인을 거친 한 곳에 한한다. **[2026-12-24 개정: D-V41-112]** TMDB·MusicBrainz·AniList 세 곳을 비상업 조건으로 동시 개방하며, AniList는 문의 회신 전까지 flag OFF를 유지하고 상세 화면 조회 전용(비저장)으로 둔다. | Q-09, E1-04·E1-05 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** · 2026-12-24 개정 |
| D-V41-19 | **배지 정의의 `max_award_count` 기본값은 1이다. NULL은 무제한이며 N은 모든 출처를 합산하여 사용자·배지당 최대 N회다. 상한에 도달하면 배지만 생략하고 XP와 포인트는 지급한다.** | 사용자 결정(2026-12-10)은 `max_award_count`의 NULL·N 의미와 모든 출처 합산이다. 기본값 1과 상한 도달 시 배지만 생략하고 XP·포인트는 정상 지급하는 처리는 Engineering Manager의 해석이며, 2026-12-10 사용자에게 보고했다. reward-service PR #7 구현 | **확정. 사용자 결정 및 Engineering Manager 해석, 2026-12-10** |
| D-V41-20 | **Social E1-02 팔로우와 Content E1-04 카테고리를 첫 구현 단위로 착수한다. Community는 카탈로그와 인프라 준비를 병행하고 준비 완료 후 구현한다. Asset은 개설권 계약 리뷰부터 시작한다.** | ROADMAP 5장, M2 1단계 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** |
| D-V41-21 | **AMC 개발과 테스트는 mock 모델 어댑터로 먼저 진행한다.** 로컬 모델은 필요할 때 검토한다. 외부 제공자 후보 비교와 선정은 별도로 사용자 승인을 받는다. | [AMC §4](AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요), Q-20·Q-36 | **1단계 확정. 사용자 결정 2026-12-10(“mock으로 먼저 검토”).** 실제 모델·제공자 선정은 미결이다. |
| D-V41-22 | **AMC 감사 무결성은 DB append-only, 권한 분리, 해시 체인으로 보장한다.** | [AMC 감사 로그 무결성](AI_MANAGEMENT_CENTER.md#감사-로그-무결성), PR #50 독립 보안 리뷰 `f456c98b` 후속 지시 | **확정. Engineering Manager 결정 2026-12-10.** 보존기간 만료 시 삭제·익명화와의 정합성은 [AMC-A1 열린 질문](AI_MANAGEMENT_CENTER.md#amc-a1-열린-질문)으로 남긴다. |
| D-V41-23 | **소셜 설정 `followApproval`의 기본값은 `PUBLIC`(즉시 팔로우)이다.** 값은 `PUBLIC`·`PRIVATE`(요청·승인)이며 설정한 적 없는 계정은 `PUBLIC`으로 본다. `PRIVATE`에서 `PUBLIC`으로 바꿀 때 대기 요청의 처리는 D-V41-24를 따른다 | D-V41-11(공개 계정은 즉시 팔로우), Q-07, social-service PR #1 구현이 이미 `PUBLIC`을 기본값으로 사용. [E1 계약 Social 관계 규칙](../../contracts/common-platform/e1-v0.1.0/README.md#social-관계-규칙) | **확정. 사용자 위임(Engineering Manager), 2026-12-11** |
| D-V41-24 | **팔로우 승인 방식을 `PRIVATE`에서 `PUBLIC`으로 바꿔도 기존 대기 요청은 대기 상태를 유지한다.** 계정 주인이 요청을 직접 승인하거나 거절한다 | Q-37 사용자 답변 “유지”, social-service PR #1의 현행 동작 | **확정. 사용자 결정 2026-12-11** |
| D-V41-25 | **E1 social·content outbox는 at-least-once로 전달하며 같은 파티션 키 안에서 최초 발행 순서를 보장한다.** 리스 인계 뒤 이전 워커의 Kafka 전송이 늦게 완료되면 이미 발행한 이벤트가 같은 CloudEvent `id`로 재도착할 수 있다. 모든 소비자는 `id`로 중복을 제거한다. 상태 변경 소비자는 엔터티별 마지막 적용 version(또는 이에 준하는 순번) 이하의 이벤트를 폐기한다. **독립 발생 사실 예외는 `social.group.created.v1` 1종에 적용**한다. 소비자는 `id`로 중복을 제거하며 조회 모델의 그룹 기록이 없을 때만 한 번 삽입할 수 있다. 기존 기록 덮어쓰기는 금지한다. Kafka 트랜잭션 fencing은 도입하지 않는다 | content-service PR #2 리뷰, social-service relay에도 동일한 경계. [E1 이벤트 일반 규칙](../../contracts/common-platform/e1-v0.1.0/README.md#이벤트-일반-규칙) | **확정. Engineering Manager 전달 보장 결정 및 사용자 예외 승인, 2026-12-11** |
| D-V41-26 | **Agent와 Gateway는 단일 `ai-agent-service` 저장소에 두고, 모듈과 실행 진입점을 각각 분리한다. 이번에는 저장소를 생성하지 않는다.** | PR #59, Q-32 | **확정. 사용자 결정 2026-12-13** |
| D-V41-27 | **`auth-service`가 최소 권한 서비스 토큰을 발급한다. 호출 대상별로 `audience`와 `scope`를 제한하고, 발급·폐기 승인 권한은 관리자에게만 부여한다.** | PR #59, Q-36 | **확정. 사용자 결정 2026-12-13** |
| D-V41-28 | **초기 동시 실행 한도는 에이전트당 1이며 분당 호출 한도는 낮게 둔다. 두 한도는 설정으로 관리한다. 허용 행동은 읽기·게시·댓글·팔로우로 제한한다. 감사 로그는 90일 보존하며 Kill Switch는 관리자만 조작할 수 있다.** **[2026-12-15 일부 대체: D-V41-75]** 허용 행동에 검수를 거치는 스카우트 제안만 추가한다. 나머지 제한은 유지한다. **[2026-12-16 보완: D-V41-78]** 자격증 발급 권한은 허용 행동에 포함되지 않는다. | PR #59, Q-36 | **확정. 사용자 결정 2026-12-13** |
| D-V41-29 | **비용 0의 모의 보상은 테스트 전용이며, 격리된 E2E 가상 원장에만 기록한다. 실제 Reward 잔액을 변경하거나 Asset을 발행하지 않는다. 실제 지급 정책은 별도 결정한다.** **[2026-12-25 유지·확장: D-V41-118]** 실재화 이동은 0원 가상 원장으로만 구현하고 기능 flag는 OFF를 유지한다(실제 G 잔액 미변경, 활성화는 별도 사용자 결정). | PR #59, Q-36 | **확정. 사용자 결정 2026-12-13** · 2026-12-25 D-V41-118 유지 확인 |
| E1-D09 | **순번 미부여 상태 변경 12종(content 3·social 9)은 필수 `data.version`을 갖는 v2를 추가한다.** 초대 생성에는 `invitationId`별 버전을 적용한다. 그룹 생성 1종은 D-V41-25의 독립 발생 사실 예외를 적용한다. | [E1 확정 결정](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md#1-확정-결정--값을-계약에-반영함) | **확정. 사용자 승인 2026-12-11** |
| D-B16 | **콘텐츠 관리자 scope `content.review:manage`, `content.category:manage`(2026-12-11)와 `challenge:manage`, `badge:manage`, `ai.agent:admin`, `ai.kill-switch:approve`, `ai.kill-switch:release`(2026-12-14, D-V41-42)는 `HUMAN` 계정(`account_type = 'HUMAN'`)이 `ADMIN` 역할, 이번 인증의 MFA, DB `administrator` 재조회 결과 `true`를 모두 충족할 때만 발급한다.** 하나라도 충족하지 않으면 해당 scope를 빼고 토큰을 발급한다. 세부 역할 분리와 `community.space:admin` 역할 매핑은 미결이다. | auth-service #18·#23, [AUTH_INTERFACE §6](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md#6-권한-매트릭스-d-b16) | **부분 확정. 사용자 결정, 2026-12-11 · 2026-12-14(D-V41-42)** |
| D-V41-30 | **감상 기록과 인증은 `activity-service`(E2-01)가 소유한다.** DB는 `activity_db`이며 토픽은 `activity.record.events`다. `content-service`는 감상 기록과 인증을 소유하지 않는다. Rating, Like, Personal Ranking, Collection은 [SERVICE_OWNERSHIP §1](SERVICE_OWNERSHIP.md#1-데이터-소유권-요약)에 따라 계속 `content-service`가 소유한다. `challenge-service`(E3-02)는 activity 이벤트를 소비해 챌린지 진행을 자동으로 기록한다 | E2-01, E3-02 | **확정. 사용자 결정 2026-12-13** |
| D-V41-31 | **활동 인증은 상태와 수준을 별개 축으로 관리한다.** 상태는 `SELF_REPORTED`, `PENDING`, `VERIFIED`, `NOT_VERIFIED`, `REVIEW_REQUIRED`, `INVALIDATED`다. 수준은 `SELF_REPORTED`, `EVIDENCE_ATTACHED`, `PEER_CONFIRMED`, `EXTERNAL_VERIFIED`다. 최소 수준은 각 소비 도메인이 정한다. 1차는 두 축에서 `SELF_REPORTED`만 생성하며, 다른 enum 값은 계약에 유지한다 | Q-10, V4.1 §9, E2-01 | **확정. 사용자 결정 2026-12-13** |
| D-V41-32 | **E2-01 1차 감상 기록 정책을 확정한다.** 1차는 증빙 없이 `SELF_REPORTED`만 생성한다. 회차별 기록을 허용하고 같은 날 중복을 차단한다. 같은 사용자·콘텐츠·날짜 조합을 멱등키로 사용해 기록을 한 건만 생성하고, 같은 키로 다시 요청하면 기존 기록을 반환한다. 날짜가 다르면 새 회차 기록을 생성한다. 기본 공개 범위는 `PRIVATE`이며 사용자는 `FOLLOWERS` 또는 `PUBLIC`을 선택할 수 있다. 조회에는 social 차단 관계를 반영한다. 대상 콘텐츠의 `APPROVED` 여부는 content 이벤트를 구독해 유지하는 로컬 조회 모델로 판정한다. | E2-01, D-V41-30, D-V41-31, D-V41-09 | **확정. 사용자 결정 2026-12-13** |
| D-V41-42 | **auth P1-06(AI 계정 구분·프로비저닝 및 관리자 scope) 5건을 확정한다.** (1) AI 서비스 클라이언트 ID는 `svc-ai-agent`, `svc-ai-gateway`로 고정한다. (2) 서비스 scope `auth.ai-account:provision`(`aud: auth-service`, `svc-ai-agent` 전용 `client_credentials`)과 내부 API `POST /api/v1/internal/ai-accounts`·`GET /api/v1/internal/ai-accounts/{accountId}`를 확정한다(`provisioningKey` 멱등, 신규 `201 Created`, 재요청 `200 OK`, `HUMAN` 계정은 `404 AUTH_ACCOUNT_NOT_FOUND`). (3) `badge:manage`의 `aud`를 `badge-service`에서 `reward-service`로 변경한다(배지 소유: `reward-service`, #8; `badge.award:read` 등 기존 `badge-service` audience 정리는 별도). (4) AI 계정 프로비저닝은 `auth.account.activated.v1`을 발행하지 않고 동기 흐름으로 처리하며 `AI_PROVISIONED` 이벤트 확장은 하지 않는다. (5) 관리자 scope 5종(`challenge:manage`, `badge:manage`, `ai.agent:admin`, `ai.kill-switch:approve`, `ai.kill-switch:release`)은 모두 D-B16과 같은 조건(`ADMIN` + MFA + DB `administrator = true` + `HUMAN`)으로 발급하며 역할 분리는 필요 시 나중에 결정한다. | auth-service PR #23(P1-06), reward-service PR #8, D-B16, D-V41-27·28, [AUTH_INTERFACE](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md), [scopes.yaml](../../contracts/common-platform/v0.1.0-draft/auth-service/scopes.yaml), [auth-service.openapi.yaml](../../contracts/common-platform/v0.1.0-draft/auth-service/openapi/auth-service.openapi.yaml) | **확정. 사용자 승인 2026-12-14** |
| D-V41-43 | **AI 프로필 내부 API용 서비스 scope `user.ai-profile:write`를 확정한다.** `svc-ai-agent`가 `client_credentials`로 `aud: user-service`의 `user.ai-profile:write`를 발급받으며, 이 단일 scope로 `PUT`·`GET /api/v1/internal/ai-profiles/{userId}`를 모두 허용한다(별도 read scope 없음, `auth.ai-account:provision`(D-V41-42)과 동일 패턴). `badge.award:read` audience 정리는 별도 결정으로 유지한다. | user-service PR #18, D-V41-27, D-V41-42, [AUTH_INTERFACE](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md), [scopes.yaml](../../contracts/common-platform/v0.1.0-draft/auth-service/scopes.yaml) | **확정. 사용자 승인 2026-12-14** |
| D-V41-44 | **사용자 scope `badge.award:read`의 `aud`를 `badge-service`에서 `reward-service`로 변경한다.** 배지 소유권이 `reward-service`(PR #8, ADR 041, Q-01)로 통합되어 `badge:manage`(D-V41-42)와 일치시키며, `scopes.yaml` 3종에서 더 이상 참조되지 않는 `audiences` 항목 `badge-service`를 제거한다(CloudEvents 봉투의 `source=/badge-service` 및 `dataschema` URN은 D-V3-10에 따라 유지). | reward-service PR #8, ADR 041, Q-01, D-V3-10, D-V41-42, [AUTH_INTERFACE](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md), [scopes.yaml](../../contracts/common-platform/v0.1.0-draft/auth-service/scopes.yaml) | **확정. 사용자 승인 2026-12-14** |
| D-V41-45 | **칭호·배지 지급 Kafka 계약을 등록한다.** `title.award.granted.v1`은 `title.award.events`에서 `data.awardId`로 파티셔닝하며, 지급 ID별 `data.version`은 1로 시작한다. user-service는 칭호 장착 시 소유권 확인에 사용한다. `badge.award.granted.v1`은 reward-service가 기존 봉투와 토픽을 사용해 발행한다. 칭호 릴레이는 **needs platform-common 1.5.0** 및 인프라 토픽 등록·프로비저닝이 충족될 때까지 보류한다. 회수·만료·슬롯 확장은 미결이다. **[2026-12-15 갱신]** 회수는 D-V41-59, 만료는 D-V41-60(당분간 영구), 슬롯은 D-V41-54(1슬롯 유지)로 정했다. 이미 등록된 지급 이벤트는 바꾸지 않는다. | [이벤트 카탈로그](../../contracts/common-platform/v0.1.0-draft/platform-common/EVENTS.md#지급-이벤트-발행과-순서-d-v41-45), reward-service #8·#9, E1-D09, D-V3-10 | 계약 등록. 칭호 발행 보류 |
| D-V41-46 | **content-service는 후기 조회 때 social-service의 서비스 간 내부 일괄 조회 API로 팔로우·차단 관계를 확인한다.** 출처는 social-service 하나다. content에 `social.relationship.events` 기반 복사본 테이블(이벤트 프로젝션·조회 모델)은 두지 않는다. 그에 따라 content README의 "이벤트 기반 조회 모델 제안"과 OpenAPI·이벤트 README의 "Social v2 관계 조회 모델 후속 PR" 문구는 이 결정으로 대체한다. 입력은 열람자 1명과 작성자 목록(최대 100, 기술 한도이며 정책이 아니다)이다. 출력은 작성자별 `following`(ACTIVE 팔로우)과 `blocked`(어느 한쪽이라도 차단, 방향 비노출)다. 확인하지 못하면 fail-closed로 FOLLOWERS 후기와 차단 여부가 불확실한 후기를 숨긴다(user-service `SpaceAccessPort` 선례). user-service의 FOLLOWERS 조회 모델(`social.relationship.events` 소비)은 이 결정의 대상이 아니며 그대로 둔다. | Q-07, D-V41-16, 사용자 결정 2026-12-15, [내부 관계 조회 계약](../../contracts/common-platform/e1-v0.1.0/social-service/INTERNAL_RELATIONSHIP_LOOKUP.md) |  **확정. 사용자 결정 2026-12-15** |
| D-V41-47 | **Q-07 차단 효과를 content 후기 조회까지 확장한다. 두 사용자 중 어느 한쪽이라도 차단하면 서로의 후기를 조회 결과(상세·목록·집계)에서 숨긴다.** 차단 사실 자체는 응답에 드러내지 않는다. 숨긴 후기는 존재하지 않는 후기와 같은 응답(상세 404 `CONTENT_REVIEW_NOT_FOUND`, 목록·집계는 제외)이며, 누가 누구를 차단했는지 알 수 있는 오류 코드·필드·개수 차이를 만들지 않는다. 차단 만료·보존 기간 등 새 정책은 정하지 않는다(미결 유지). | Q-07, D-V41-16, 사용자 결정 2026-12-15, [content 후기 조회 규칙](../../contracts/common-platform/e1-v0.1.0/content-service/REVIEW_VISIBILITY.md) | **확정. 사용자 결정 2026-12-15** |
| D-V41-48 | **서비스 scope `social.relationship.internal:read`(`kind: service`, `aud: social-service`)를 등록하고 새 클라이언트 `svc-content`에만 부여한다.** `client_credentials`로 발급하며 사용자 토큰으로는 호출할 수 없다. 사용자 scope `social.relationship:read`(내 관계 조회)와 이름이 겹치지 않도록 `.internal`을 붙였다. 당시 허용 대상은 `svc-content`였으며, D-V41-50에서 `svc-activity`를, D-V41-91에서 `svc-user`를 추가한다. | D-V41-46, D-V41-42·43, 사용자 승인 2026-12-15, [AUTH_INTERFACE](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md), [scopes.yaml](../../contracts/common-platform/e1-v0.1.0/auth-service/scopes.yaml) | **확정. 사용자 승인 2026-12-15** |
| D-V41-91 | **서비스 scope `social.relationship.internal:read`(`kind: service`, `aud: social-service`, `client_credentials`)의 허용 대상에 새 클라이언트 `svc-user`를 추가한다.** 목적은 user-service의 FOLLOWERS 공개 범위 판정이다. D-V41-46이 그대로 두었던 user-service의 이벤트 기반 FOLLOWERS 조회 모델(`social.relationship.events` 소비) 대신 내부 동기 조회를 사용한다. 관계 조회가 실패하거나 응답이 불완전하면 공개하지 않는다(fail-closed). `svc-content`·`svc-activity` 등 다른 클라이언트의 권한은 바꾸지 않는다. 번호는 기록 순서(D-V41-90 다음)를 따르며, D-V41-48을 확장하므로 그 아래에 둔다. | D-V41-48·50 확장, user-service 이슈 #8, auth-service PR #31, [AUTH_INTERFACE](../../contracts/common-platform/v0.1.0-draft/auth-service/AUTH_INTERFACE.md), [scopes.yaml](../../contracts/common-platform/e1-v0.1.0/auth-service/scopes.yaml), [내부 관계 조회](../../contracts/common-platform/e1-v0.1.0/social-service/INTERNAL_RELATIONSHIP_LOOKUP.md) | **확정. 사용자 승인 2026-12-23** |
| D-V41-104 | **Q-07 차단 효과를 user-service 프로필에 적용한다. 어느 쪽이 차단했든(양방향) 서로의 프로필을 숨긴다.** 타인 프로필 조회(`getPublicProfile`)와 프로필 이미지 조회(`getProfileImage`)는 없는 사용자를 조회할 때와 같은 응답(404 `USER_PROFILE_NOT_FOUND`, 이미지도 `PROFILE_IMAGE_NOT_FOUND`가 아니다)이며 상태 코드·본문·헤더가 같다(요청마다 달라지는 `traceId`·`instance` 값 제외). 존재 확인과 차단 판정은 같은 예외 경로로 404를 낸다. 응답 시간으로도 구별할 수 없게, 본인 조회가 아니면 없는 사용자여도 social 조회를 1회 수행하고 같은 총 시간 예산을 적용한다(content `REVIEW_VISIBILITY.md` §5와 같은 방식). 두 조회와 검색의 응답에는 `Cache-Control: no-store`를 준다. 검색(`searchProfiles`)에서도 제외한다. 검색은 숨긴 항목을 빼고 짧은 페이지를 허용하며, 커서는 마지막으로 훑은 후보를 기준으로 한 불투명(인증 암호화) 값이라 숨긴 후보를 식별할 수 없다. 후보가 100명을 넘어 social을 나눠 부를 때 호출 횟수는 차단 결과와 무관하다. social 조회에 실패한 묶음의 후보에는 아래 장애 규칙을 적용한다(PUBLIC 닉네임 후보는 PUBLIC 항목만 담아 남기고 FOLLOWERS 닉네임 후보는 뺀다). 일부 묶음만 실패한 경우와 모든 묶음이 실패한 경우가 같다. 차단 여부와 방향은 드러내지 않는다. 본인 조회는 영향을 받지 않는다. 차단 확인은 social 내부 관계 일괄 조회의 `blocked`로 하며, `svc-user`의 기존 scope 용도(D-V41-91)를 차단 확인까지 넓힌다(새 scope·클라이언트·계정 없음, auth 카탈로그 문구 갱신). 채널 프로필 조회·멤버 목록과 여러 사용자 프로필 일괄 조회가 추가될 때도 같은 규칙을 적용한다. **social 조회가 실패하거나 응답이 불완전하면 `PUBLIC` 항목은 그대로 보여 주고 `FOLLOWERS` 항목은 계속 숨긴다(fail-closed).** **알려진 한계:** 장애가 이어지는 동안에는 차단 관계여도 `PUBLIC` 항목이 조회·검색될 수 있다. 콘텐츠 후기(D-V41-46·47)와 감상 기록(D-V41-50)은 확인 실패 시 `PUBLIC`까지 모두 숨기지만(fail-closed), 프로필은 장애 하나로 모든 타인 프로필이 사라지지 않도록 `PUBLIC` 항목만 유지한다. 번호는 기록 순서(D-V41-103 다음)를 따르며, Q-07 관련 결정이므로 D-V41-91 아래에 둔다. | Q-07, D-V41-16(상대 프로필 조회·검색 금지)의 프로필 적용, D-V41-46·47·50·91, [user OpenAPI](../../contracts/common-platform/e1-v0.1.0/user-service/openapi/user-service.openapi.yaml), [내부 관계 조회 §5](../../contracts/common-platform/e1-v0.1.0/social-service/INTERNAL_RELATIONSHIP_LOOKUP.md#5-호출자-동작-fail-closed) | **확정. 사용자 결정 2026-12-24** |
| D-V41-49 | **E2-01 감상 기록 API의 audience를 `activity-service`로 등록한다.** 사용자 scope `activity.record:read`(조회)와 `activity.record:write`(생성·정정)는 `web-bff`에만 부여한다. Project-B 데스크톱 클라이언트의 부여 여부는 해당 클라이언트 등록 시 별도로 승인받는다. | [E2-01 인증 계약](../../contracts/common-platform/activity-v0.1.0-draft/README.md#e2-01-감상-기록-api-인증), activity-service PR #1 (`626ea94`) | **확정. 사용자 승인 2026-12-15** |
| D-V41-50 | **Q-07 양방향 숨김을 감상 기록 조회에도 적용한다.** 어느 한쪽이라도 차단했거나 타인 기록의 관계 확인에 실패하면 숨기고, 응답에서 숨김 사유를 드러내지 않는다. 기존 social 내부 일괄 조회의 `social.relationship.internal:read`(`aud: social-service`, `client_credentials`) 허용 대상에 `svc-activity`를 추가한다. | D-V41-32 및 D-V41-46~48 확장, [감상 기록 조회 가시성](../../contracts/common-platform/activity-v0.1.0-draft/README.md#e2-01-감상-기록-조회-가시성) | **확정. 사용자 승인 2026-12-15** |
| D-V41-51 | 공식 서비스명은 꺌(ggyaal), 공식 도메인은 `ggyaal.com`으로 확정한다. Common Platform 명칭 유지, CDS→GDS만 적용(2026-12-15 사용자 결정)에 따라 플랫폼 및 저장소(`platform-common`) 명칭은 Common Platform을 유지하고 디자인 시스템만 Ggyaal Design System(GDS)으로 변경한다. **2026-12-15 프로필 꾸미기 정책 확정 때 사용자가 “Common Platform” 유지를 다시 확인했다.** | [브랜드 정책](BRAND.md), [명칭 이전 계획](BRAND_MIGRATION.md) | **확정. 사용자 결정 2026-12-15** |

## 디자인 개편 정책 결정 (2026-12-14)

이 기록의 승인 범위는 정책 결정이다. 제품 프론트엔드 착수는 [기존 승인 게이트](AGENTS.md#프론트엔드-승인-상태-v41-3-기록)를 따른다.

| ID | 결정 | 근거 | 영향 서비스 | 결정일 |
|---|---|---|---|---|
| D-V41-33 | Hero, 위젯 테마, 장식, 발광, 일러스트는 대표 배지가 단독으로 담당한다. 칭호는 닉네임 아래의 글자 스타일(`text_style_key`)만 지정하며, 칭호의 `theme_key`와 `ornament_key`는 nullable로 예약한다. **[2026-12-15 일부 대체: D-V41-52]** “대표 배지 단독”과 “칭호는 글자 스타일만”이라는 역할 제한은 자산별 효과 선언으로 바뀐다. 사용자가 따로 고르지 않았을 때의 기본값으로는 이 결정을 유지한다. | [PR #66 §6.3 U-01](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 배지와 칭호의 스타일 충돌을 방지한다. | `reward-service`, `user-service`, 향후 Web·Project-B | 2026-12-14, 사용자 승인 |
| D-V41-34 | 정규화한 `profile_badge_slot` 스키마를 사용하고 상한은 1슬롯으로 고정한다. `slot_index=0`, `badgeSlotCount=1`, `primarySlotIndex=0`으로 두며 같은 배지는 중복 장착할 수 없다. 추가 슬롯 수·해금 조건·비용은 Q-26/Q-36 확정 시 `asset-service` Entitlement와 연계한다. **[2026-12-15 유지 확인: D-V41-54]** 1슬롯을 유지한다. `primarySlotIndex=0`은 기본 효과 제공자를 뜻하며, 사용자의 효과별 선택은 D-V41-52·53을 따른다. | [PR #66 §6.3 U-02](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 장착 모델을 미결인 경제 정책과 분리한다. | `user-service`, `web-bff`, 후속 `asset-service` | 2026-12-14, 사용자 승인 |
| D-V41-35 | 글로벌 프로필을 상속하고 `CHANNEL` 단위로 `display_name`, `avatar`, `bio`의 선택적 override를 허용한다. `INHERIT`(상속)와 `CLEAR`(명시적 비움)를 구분한다. 배지·칭호의 채널별 장착은 동일한 `scope` 키로 확장할 수 있게 두고 feature flag로 제어한다. `CREW`와 `TEAM`은 C1-P01까지 제외한다. 채널 닉네임에는 Q-05 허용 문자를 재사용하되 길이는 2~20자를 유지하고 30일 변경 쿨다운은 채널별로 적용한다. | [PR #66 §6.3 U-03](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 글로벌 기본값을 유지하면서 채널별 표현과 접근 범위를 지원한다. | `user-service`, `community-service`, `web-bff` | 2026-12-14, 사용자 승인 |
| D-V41-36 | 장착은 지급 인스턴스의 `awardId`를 참조한다. 회수·만료·비활성 시 자동 장착 해제하고 Default 테마로 전환한다. 비공개 배지는 타인의 카드에서 배지와 테마 모두 Default로 표시하고, 본인 Home에서는 보유권 기준으로 테마를 유지한다. `ProfileFieldVisibility.representativeBadge`를 추가하고 기본값은 로그인 사용자 한정 `PUBLIC`으로 두며 `FOLLOWERS`와 `PRIVATE`을 선택할 수 있다(D-B12(대표 배지 공개) 해소). 타인 배지 이력과 완료 이력의 공개 여부는 미결로 남긴다. `badge.award.revoked.v1`은 Q-12 확정 시 승격한다. **[2026-12-15 보완: D-V41-56·59·60·64]** 비공개 효과와 히든 칭호의 타인 카드 규칙을 추가한다. 배지·칭호 회수 정책이 확정되어 회수 이벤트 승격 조건이 충족됐다. 만료는 당분간 발생하지 않는다. 타인의 배지·칭호 컬렉션 공개는 D-V41-64로 확정했고, 챌린지 완료 이력의 공개 여부만 미결로 남는다. 나머지는 그대로다. | [PR #66 §6.3 U-04](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 지급 단위별 권리를 확인하고 테마를 통한 비공개 배지 노출을 막는다. | `reward-service`, `user-service` | 2026-12-14, 사용자 승인 |
| D-V41-37 | 배지 테마는 본인 Home 위젯과 해당 프로필 카드 영역에만 적용한다. 앱 Shell·채널·탐색은 Default를 유지한다. `appearanceMode`(`LIGHT`·`DARK`·`SYSTEM`)는 `user-service` preferences에 서버 저장한다. 위젯 공개 설정은 서버에, 본인 배치·숨김은 클라이언트 로컬에 저장한다. 수동 테마 override는 만들지 않는다. **[2026-12-15 일부 대체: D-V41-53]** 장착한 자산 안에서 효과를 고르거나 끄는 것은 이 금지의 예외다. 자유로운 색상·테마 지정은 계속 금지한다. 적용 영역과 저장 위치는 그대로다. | [PR #66 §6.3 U-05](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 카드의 테마 적용을 해당 영역에 한정하고 모드 설정을 기기 간 동기화한다. | `user-service`, 향후 Web·Project-B | 2026-12-14, 사용자 승인 |
| D-V41-38 | E2-01 활동 기록 건수를 먼저 제공하고 `PB-D-05/06`과 PR #48 승인 후 Presence를 통합한다. 목표 달성률의 분모는 기간 내 종료된 목표(완료+미달성)이며 진행 중 건수는 따로 표기한다. 활동 분야 레이더는 승인된 콘텐츠의 상위 카테고리별 건수를 0~100으로 상대 정규화하고 원시 건수도 함께 표시한다. 취향 6축은 별도로 유지한다. 반복 챌린지는 `Asia/Seoul` 00:00에 초기화한다(Q-16). | [PR #66 §6.3 U-06](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 활동 건수와 접속 시간의 산정 기준을 구분하고 진행 중 목표가 달성률에 섞이지 않도록 한다. | `activity-service`, `challenge-service`, `community-service`, `web-bff` | 2026-12-14, 사용자 승인 |
| D-V41-39 | `theme_key` 논리 키로 최신 GDS 토큰을 추적한다. `appearance_version`은 캐시 무효화에만 사용하고 폐기된 키는 `default`로 전환한다. 정적 버전 매니페스트로 관리하며 DB 테이블을 만들지 않는다. **[2026-12-15 범위 명확화: D-V41-55]** DB 테이블 금지는 색상·에셋 카탈로그에 적용한다. 수집품별 효과 조합과 게시 이력은 `reward_db`에 저장한다. `appearance_version`의 의미와 최신 GDS 추적은 그대로다. | [PR #66 §6.3 U-07](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 접근성·대비·다크모드 개선을 일관되게 반영한다. | `reward-service`, `user-service`, `web-bff`, GDS | 2026-12-14, 사용자 승인 |
| D-V41-40 | D-V41-21/29를 유지한다. P1~P2는 Mock과 0원 E2E 가상 원장만 사용한다. 시각 자산은 프로필 이미지 정책(5MB, magic-byte 검증)을 따르며 관리자가 등록한 투명 PNG/WebP와 정제된 벡터만 허용한다. 사용자 임의 SVG와 외부 URL은 금지한다. 유료 모델·예산·실보상은 별도 승인 대상으로 남긴다. | [PR #66 §6.3 U-08](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 비용과 실제 재화에 영향을 주지 않는 범위에서 검증하고 시각 자산의 입력 경계를 제한한다. | `ai-agent-service`, `reward-service`, `asset-service`, 향후 `adventure-service` | 2026-12-14, 사용자 승인 |
| D-V41-41 | ADR 047을 유지한다. 헤더와 우편함의 ‘쪽지·추천서’ 진입점은 `social-service` 범용 추천서(E4-02)로 연결한다. 일반 DM은 범위에서 제외한다. | [PR #66 §6.3 U-09](https://github.com/Team-JEGL/ai-team/blob/dfcdd7008167795ba49ec7fd69baf680c6c4b78c/docs/common-platfom/DESIGN_HANDOFF_GAP_2026-12.md#63-미확정-정책-상세-사용자-의사결정discord-질문용). 기존 메시징 범위와 추천서 계약을 유지한다. | `social-service`, `notification-service` | 2026-12-14, 사용자 승인 |

- 구현 사실 기록(새 결정 번호 없음): ACTIVE 배지 정의 목록(`GET /api/v1/badges`)은 비인증 공개다. 사용자별 보유 배지(`GET /api/v1/badges/me`)는 `reward:read` 사용자 JWT가 필요하다. 근거: `reward-service` PR #8(P1-02).

## 프로필 꾸미기·컬렉션 정책 결정 (2026-12-15)

사용자가 [설계 문서](PROFILE_APPEARANCE_COLLECTION_DESIGN.md)의 질문 15개를 확정했다. 아래 “질문”의 Q1~Q15는 그 문서의 번호이며, 이 파일의 Q-01~Q-37과 다르다. 제품 프론트엔드 착수는 [기존 승인 게이트](AGENTS.md#프론트엔드-승인-상태-v41-3-기록)를 따른다.

| ID | 결정 | 질문 | 기존 결정과의 관계 | 상태 |
|---|---|---|---|---|
| D-V41-52 | **배지와 칭호는 자산별로 지원 효과를 선언하고, 같은 효과의 제공자는 사용자가 하나만 선택한다.** 선택하지 않았을 때의 기본값은 지금과 같다. 글자 스타일은 칭호, 나머지 효과는 0번 슬롯 배지가 제공한다. | Q1 A | D-V41-33의 역할 제한을 대체한다. 기본값은 유지한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-53 | **장착한 자산이 제공하는 효과 안에서 선택과 끄기를 허용한다.** 자유로운 색상·테마 지정은 계속 금지한다. | Q2 A | D-V41-37 “수동 테마 override 금지”의 예외를 추가한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-54 | **배지 슬롯은 일단 1개를 유지한다.** 최대 슬롯 수, 해금 조건, 비용, 슬롯이 줄 때의 처리는 경제 정책(Q-26·Q-36)과 함께 나중에 정한다. | Q3 C | D-V41-34를 유지한다. 슬롯 확장은 계속 미결이다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-55 | **색상·에셋 카탈로그는 정적 매니페스트로 관리하고, 수집품별 효과 조합과 게시 이력은 DB에 저장한다.** | Q4 A | D-V41-39의 DB 테이블 금지 범위를 카탈로그로 한정한다. 장착이 최신 게시본을 따르는 것은 이 결정의 확정 내용이 아니라 D-V41-39에서 유도한 설계 원칙이다(설계 5.2절) | **확정. 사용자 결정 2026-12-15** |
| D-V41-56 | **효과가 비공개인 배지를 장착하면 타인에게는 배지만 보이고 비공개 효과는 기본 스타일로 표시한다. 히든 칭호는 타인에게 숨긴다.** **[2026-12-30 대체: D-V41-132]** | Q5 A | D-V41-36을 보완한다. 비공개 배지 규칙은 그대로다 | **확정. 사용자 결정 2026-12-15** · 2026-12-30 D-V41-132 대체 |
| D-V41-57 | **획득 목표로 등록한 수집품의 조건이 비공개가 되면 목표는 유지하고 조건과 진행률만 숨긴다.** 히든으로 바뀐 수집품은 목록과 개수에서 제외한다. 다시 공개되면 복구한다. | Q6 A | 신규 | **확정. 사용자 결정 2026-12-15** |
| D-V41-58 | **동시에 등록할 수 있는 획득 목표는 5개다.** 이 값은 설정으로 관리한다. | Q7 A | 신규 | **확정. 사용자 결정 2026-12-15** |
| D-V41-59 | **배지·칭호 회수는 근거 ID를 필수로 하는 관리자 회수로 한다.** 이력을 보존하고 본인 컬렉션에 “회수됨”을 표시한다. 완료된 획득 목표는 유지한다. | Q8 A | Q-12·D-B10의 배지·칭호 부분을 확정한다. D-V41-36의 자동 장착 해제와 기본 테마 전환을 함께 적용한다. XP·포인트 회수는 Q-12에 남긴다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-60 | **배지와 칭호는 당분간 모두 영구다.** 유효기간과 만료 이벤트를 만들지 않는다. | Q9 A | D-V41-45의 만료 미결을 정리한다. D-V41-36의 만료 처리 규칙은 나중에 만료를 도입할 때 적용한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-61 | **애니메이션·입자 끄기는 기기별로 저장하고 OS의 움직임 감소 설정을 우선한다.** | Q10 A | 신규. D-V41-37의 `appearanceMode` 서버 저장은 그대로다. 프론트엔드 착수 승인이 아니다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-62 | **AI의 배지·칭호 초안 생성은 지금 허용하지 않는다.** | Q11 A | D-V41-75로 확장된 D-V41-28에도 배지·칭호 초안 생성은 포함되지 않으며 D-V41-42의 사람 관리자 전용 조건을 유지한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-63 | **사용자 scope `reward.collection-goal:write`와 서비스 scope `reward.award.internal:read`의 등록을 승인한다.** 앞의 것은 획득 목표 등록·해제에만 쓴다. 뒤의 것은 user-service 전용 클라이언트가 장착 중인 지급 상태를 확인할 때만 쓴다. 두 용도와 호출 주체 밖으로 넓히려면 다시 승인받는다. | Q12 A | 신규. **승인 사실만 기록하며 아직 `scopes.yaml`에 등록하지 않았다.** 등록은 설계 11.2절 D1에서 한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-64 | **타인에게 내 배지·칭호 컬렉션을 공개할지는 사용자가 선택하며 기본은 본인만이다.** 히든 수집품은 설정과 관계없이 항상 제외한다. | Q13 B | D-B12 잔여 중 타인 배지 이력 부분을 확정하고 칭호까지 적용한다. 챌린지 완료 이력의 공개는 미결로 남긴다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-65 | **배지 등급 없이 시작한다.** **[2026-12-16 대체: D-V41-76]** 출시부터 배지 희귀도를 표시한다. | Q14 A | D-B07의 초기 방침을 확정한다. 등급을 도입할 때 이름과 단계를 정한다 | **확정. 사용자 결정 2026-12-15** |
| D-V41-66 | **획득 목표와 효과 설정의 보존·탈퇴 처리는 기존 보류를 유지한다.** 익명화가 가능한 구조만 준비한다. | Q15 A | Q-14·D-B13을 그대로 유지한다 | **확정. 사용자 결정 2026-12-15** |

## 꺌 신규 기획 정책 (2026-12-15)

[신규 기획 질문 9건](GGYAAL_EXPANSION.md)에 대한 사용자 답변 “모두 추천안으로 수행”을 반영한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-67 | 공급처에서 확인한 콘텐츠는 자동 등록하고 공급처에 없는 요청만 AI 또는 관리자가 검증한다. | D-V41-18의 관리자 전수 검수를 대체한다. D-V41-32의 로컬 조회 모델과 `APPROVED` 요건은 유지하며 자동 승인도 반영한다. | 확정. 사용자 결정 2026-12-15 |
| D-V41-68 | 외부 API 연동은 약관을 검증한 공급처 한 곳부터 허용한다. **[2026-12-24 개정: D-V41-112]** TMDB·MusicBrainz·AniList 세 곳을 비상업 조건으로 동시 개방한다(AniList는 문의 회신 전까지 flag OFF, 상세 화면 조회 전용·비저장). | D-V41-18의 외부 호출 금지에 한정된 예외다. 연결 전에 공급처 선택과 비용을 사용자에게 별도로 승인받는다. | 확정. 사용자 결정 2026-12-15 · 2026-12-24 개정 |
| D-V41-69 | 중요 보상 인증에는 검증된 퀴즈 또는 공식 기록을 인정한다. **[2026-12-16 보완: D-V41-77]** 개별 지급 자동화에도 중요 보상 인증은 유지한다. | D-V41-31에 따라 최소 수준은 소비 도메인이 정한다. 1차 자기신고 범위는 유지한다. | 확정. 사용자 결정 2026-12-15 |
| D-V41-70 | 서버에는 실시간 상태와 동의한 일별 합계만 저장한다. 보존 기간을 승인받기 전에는 저장을 시작하지 않는다. **[2026-12-30 한정 예외: D-V41-129]** 모임 운영자(`OWNER`)와 부운영자(`ADMIN`)의 마지막 접속 날짜 1개(`YYYY-MM-DD`)만 별도 동의 없이 저장하고 안내문에 고지한다(시각·이력 미저장, `D-V41-124` 90일 삭제 유지). | PB-D-05의 1단계 미제공과 PB-D-06의 기기 내 처리 원칙을 이 범위에서만 완화한다. 원 세션은 저장하지 않는다. | 확정. 사용자 결정 2026-12-15 · 2026-12-30 D-V41-129 한정 예외 추가 |
| D-V41-71 | 모임은 커뮤니티 공간 밖에서도 개설할 수 있다. 공간 연결은 선택이다. | 모임은 독립 ID를 유지한다. | 확정. 사용자 결정 2026-12-15 |
| D-V41-72 | 추방 심의 개설부터 투표까지 계속 재적한 비당사자만 투표한다. **[2026-12-24 보완: DC-06]** 추방·제재는 7인 무작위 배심이 판정하고(Duet-D25, Q-19), 30% 정족수는 일반 모임 안건에만 쓴다(Duet-D24). 15명 미만 모임은 상위 채널 배심 풀을 쓰며, 공간 미연결 독립 모임은 운영자 모더레이션으로 처리한다(Duet-D27). | 투표 시점의 재적 여부만으로는 부족하다. | 확정. 사용자 결정 2026-12-15 · 2026-12-24 보완 |
| D-V41-73 | 소명 후 의결하고 항소 절차가 끝난 뒤 집행한다. | 모임 추방과 플랫폼 제재를 구분한다. | 확정. 사용자 결정 2026-12-15 |
| D-V41-74 | 계약 미납을 방지하기 위해 보수 전액을 선예치하고 위약금은 예치분까지만 차감한다. | 예치분을 넘어 잔액에서 추가 차감하지 않는다. 금액 예시는 운영 기준이 아니다. | 확정. 사용자 결정 2026-12-15 |
| D-V41-75 | 검수를 거치는 스카우트 제안만 추가한다. 고용 실행과 재화 이동은 계속 차단한다. **[2026-12-16 보완: D-V41-78]** 기관 AI는 발급자 명의로만 표시한다. **[2026-12-24 보완: DC-01·DC-02]** 서버가 지급과 운영자가 승인한 의뢰 카탈로그 게시를 실행하고, 기관 AI는 고용주·발주자 명의 표시와 안내 글 작성만 수행한다. | D-V41-28의 읽기·게시·댓글·팔로우 허용 목록만 확장한다. 실행 한도·감사·Kill Switch는 유지한다. | 확정. 사용자 결정 2026-12-15 · 2026-12-24 보완 |

## 배지 희귀도·보상 지급·자격증 발급 (2026-12-16)

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-76 | 출시부터 배지 희귀도를 표시한다. 미획득 히든 항목은 희귀도와 희귀도별 개수로도 존재가 드러나지 않아야 한다. **[2026-12-24 보완]** 희귀도 5단계(일반·고급·희귀·영웅·전설, Duet-D06)와 배지·칭호 모두 적용을 확정했다. **[2026-12-24 해소: D-V41-113]** 공개 배지·칭호의 희귀도는 미획득자를 포함해 모두에게 표시하며, "획득자에게만 보이는 희귀도" 안은 채택하지 않는다. | D-V41-65의 무등급 출시 방침을 대체한다. | 확정. 사용자 결정 2026-12-16 · 2026-12-24 보완 |
| D-V41-77 | 배지·칭호 정의와 조건은 공개 전에 사람이 검수한다. 조건을 충족한 개별 지급은 관리자 승인 없이 자동으로 처리한다. | D-V41-14의 승인 범위를 구체화한다. D-V41-69의 중요 보상 인증은 유지한다. | 확정. 사용자 결정 2026-12-16 |
| D-V41-78 | 서버가 자격증 발급 여부를 판정하고 발급한다. 기관 AI는 발급자 명의로만 표시하며 발급 권한은 없다. 정지와 박탈은 심의 절차를 거친다. **[2026-12-24 확장: DC-01]** 기관 AI 명의 표시를 고용주·발주자 명의로 넓히는 해석을 승인한다(실제 지급은 서버가 수행하며 Q-36·D-V41-29·commerce 저장소 승인 뒤에 진행). | D-V41-28·75의 허용 행동은 그대로 유지한다. | 확정. 사용자 결정 2026-12-16 · 2026-12-24 확장 |

## 생성 이미지 전달 방식 (2026-12-22)

AI로 생성한 그림을 수집·검수해 사용자에게 전달하는 방식이다. infrastructure 설계안을 기준안으로 승인했다. 이 공개 문서에는 결정과 원칙만 적는다. 버킷 이름, 계정 식별자, 토큰, 서명 URL, 내부 호스트와 경로는 적지 않는다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-79 | 생성 이미지 전달 설계안을 기준안으로 승인한다. 버킷·토큰·DNS·수명 주기 규칙 같은 실제 리소스는 단계마다 사용자 승인을 따로 받고 만든다. | 이 결정은 전달 경로만 정한다. 생성 호출의 비용·예산 승인 범위는 넓히지 않는다(D-V41-21·40 유지). | 확정. 사용자 결정 2026-12-22 |
| D-V41-80 | 운영 이미지 저장소는 Cloudflare R2(S3 호환)를 쓴다. | ADR 035(S3 호환 Object Storage)와 충돌하지 않는다. INFRASTRUCTURE의 운영 OCI S3 호환 계획에서 **생성 이미지 저장만** 달라진다. 그 밖의 운영 객체 저장과 로컬·CI의 SeaweedFS는 그대로다. 사용자 프로필 이미지(user-service)는 대상이 아니다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-81 | 공개 이미지 도메인은 `img.ggyaal.com`이다. R2 커스텀 도메인과 Cloudflare 캐시로 제공하고 `r2.dev` 공개 주소는 쓰지 않는다. | D-V41-51(`ggyaal.com`)의 하위 도메인이다. INFRASTRUCTURE의 "도메인/DNS 미결정" 중 공개 이미지 도메인만 정한다. 공개 이미지는 Nginx 외부 진입점을 거치지 않는다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-82 | 그림의 수집·검수·공개는 새 `media-service`가 맡는다. 재화·아이템 도메인인 asset-service와 분리한다. | asset-service 책임(ARCHITECTURE 6장 신설 근거)은 바꾸지 않는다. 저장소 생성 시점은 Q-02·D-V41-121(Wave 2 미생성, 해당 Wave 착수 시 저장소별 사용자 승인)을 따른다. 소유권은 SERVICE_OWNERSHIP에 반영했다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-83 | 금지 요청 검사 등 자동 검사를 통과한 그림만 관리자 승인을 받아 공개한다. 양이 늘면 다시 정한다. **[2026-12-24 예외 추가: D-V41-111]** "작은 삽화"에 한해 자동 검사 통과 시 공개를 허용하고, 나머지 그림은 관리자 승인을 유지한다("작은 삽화" 기준 초안은 Wave 4 `DL-M01` 착수 시 확정하며 그때까지 초안 상태를 유지한다 — `D-V41-120`). | D-V41-77의 사람 검수 원칙과 같은 방향이다. 일반 그림의 자동 공개는 계속 허용하지 않는다. | 확정. 사용자 결정 2026-12-22 · 2026-12-24 예외 추가 · 2026-12-25 D-V41-120 확정 시점 지정 |
| D-V41-84 | 공개 사본은 WebP 1024·512·256 세 크기로 만든다. 메타데이터를 제거하고 다시 인코딩한 뒤 AI 생성 표시 XMP를 넣는다. 원본 PNG는 공개하지 않는다. 공개 객체 키는 추측할 수 없는 무작위 토큰으로 만든다. | D-V41-40(관리자 등록 시각 자산의 입력 경계)과 별개다. 생성 이미지의 공개 산출물 형식만 정한다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-85 | 핫링크 방지는 `Cross-Origin-Resource-Policy: same-site`만 쓴다. Referer 기반 차단은 하지 않는다. | — | 확정. 사용자 결정 2026-12-22 |
| D-V41-86 | 생성 측 이미지 API의 서명 URL 유효 시간은 300초를 유지하며, media-service가 새 그림을 가져올 때만 쓴다. media-service에서 MN56으로 가는 연결은 Cloudflare Tunnel과 Access로 보호한다. | 내부 포트 인터넷 공개 금지(INFRASTRUCTURE 네트워크 원칙)를 유지한다. 서명 URL은 브라우저에 주지 않는다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-87 | 반려 그림은 30일 뒤 삭제한다. 생성 원본은 자동 삭제하지 않는다(재생성에 필요하고 용량이 아직 작다). 삭제 규칙은 적용 직전에 다시 사용자 승인을 받는다. | D-V41-79의 단계별 승인과 같은 원칙이다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-88 | AI 생성 표시는 UI 라벨과 XMP로 한다. C2PA는 나중에 다룬다. | 생성 서비스가 원본 PNG에 C2PA로 보이는 청크(caBX)를 이미 넣고 있다. **[2026-12-22 추가 결정]** 비공개 사본에는 생성 원본의 caBX 청크를 그대로 보존한다. 공개 사본만 D-V41-84에 따라 메타데이터를 지우고 XMP로 AI 표시를 다시 넣으므로, 이 청크는 공개 사본에 남지 않는다. | 확정. 사용자 결정 2026-12-22. C2PA 적용은 미결 |
| D-V41-89 | 비공개 그림과 승인 대기 그림은 브라우저 → web-bff → media-service 경로로만 제공한다. media-service가 소유·검수 권한을 확인한 뒤 비공개 버킷에서 읽어 응답하고, 응답에 `Cache-Control: no-store`를 붙인다. | 공개 정책 검사는 데이터를 소유한 서비스가 한다는 원칙(SERVICE_OWNERSHIP V4.1 절)을 따른다. 공개 도메인과 CDN 캐시는 쓰지 않는다. | 확정. 사용자 결정 2026-12-22 |
| D-V41-90 | LoRA, 학습 데이터, 원본 그림은 비공개 버킷에만 둔다. 이미지 생성은 외부 생성 서비스(fal)에서만 하고 MN56에서는 추론하지 않는다. | 개발 서버 자원 원칙(MN56 가드)과 맞는다. 외부 생성 호출의 비용 승인은 D-V41-79처럼 이 결정으로 넓히지 않는다. | 확정. 사용자 결정 2026-12-22 |

## Community 1차 계약 결정 (2026-12-23)

Community 1차 착수 전 계약(C0, `community-v0.2.0`)에 반영할 사용자 결정이다. 근거 계약은 [community-v0.2.0](../../contracts/common-platform/community-v0.2.0/README.md)이다. web-bff 중계 시점(C3에서 함께)과 `community.space:admin` 발급 조건(기존 관리자 조건으로 가정, D-B16 확정 대기)은 이번 범위 밖으로 표시만 하고 결정 번호를 매기지 않았다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-92 | Community 1차 공간 개설 경로는 GLOBAL 아래 CREW를 `PERMISSION`으로 여는 것뿐이다. 플랫폼 관리자 위임 CHANNEL 개설과 개설권 경로(OPENING_FLOW O4~O14)는 2차로 표시한다. 2차 경로는 계약에 남기고 1차 서비스는 feature flag(기본 OFF)로 막는다(409 `COMMUNITY_OPENING_METHOD_NOT_ALLOWED`). | D-V41-14(Asset fence 표현)와 C1-P05·C1-P06은 그대로다. CHANNEL 위임은 D-B16, 개설권은 Asset 계약 구현 이후다. 계약 표시는 operation별 `x-phase`와 [PHASES](../../contracts/common-platform/community-v0.2.0/PHASES.md) | 확정. 사용자 결정 2026-12-23 |
| D-V41-93 | 공간 역할의 권한은 다음과 같다. OWNER는 모든 권한을 가진다. ADMIN은 정책 변경과 OWNER 이전을 뺀 관리(초대, 가입 승인, 내보내기, MEMBER 역할 변경)를 한다. MEMBER는 조회와 탈퇴만 한다. GLOBAL 아래 CREW 개설은 로그인 사용자 누구나 할 수 있고, 사용자당 개설 수 상한은 설정값으로 둔다. | D-V41-17(Q-08)의 잔여 세부(역할→권한 매핑, CREW 개설 허용 대상)를 정한다. ADMIN의 내보내기·역할 변경은 MEMBER인 대상에만, 공간 정보 수정·종료·보관은 OWNER만으로 계약에 반영했다(계약 해석, [ROLES](../../contracts/common-platform/community-v0.2.0/ROLES.md)). 상한 수치는 운영 설정이다 | 확정. 사용자 결정 2026-12-23 |
| D-V41-94 | Q-07 차단 관계를 공간 초대와 가입에 반영한다. 초대 발송·수락과 가입 신청 승인 때 social 내부 관계 일괄 조회로 두 사용자 사이의 차단을 확인하고, 차단이면 대상이 없는 것과 같은 응답으로 거부한다. 차단 방향과 차단 사실은 드러내지 않는다. | D-V41-16(상대 프로필 조회·검색 금지)과 같은 방향이며 D-V41-46의 조회 API와 fail-closed 원칙을 쓴다. 관계를 확인하지 못하면 초대·승인을 하지 않는다. OPEN 공간의 즉시 가입과 같은 공간 기존 구성원 사이의 차단은 이 결정의 범위가 아니다 | 확정. 사용자 결정 2026-12-23 |
| D-V41-95 | 새 서비스 클라이언트 `svc-community`에 서비스 scope `social.relationship.internal:read`(`aud: social-service`, `client_credentials`)를 허용한다. 용도는 D-V41-94의 차단 확인뿐이다. | D-V41-48·50의 허용 대상을 넓힌다. 다른 클라이언트의 권한은 바꾸지 않는다. `community-v0.2.0`의 `scopes.yaml`에 계약 초안으로 기록했고, auth-service 실제 등록과 e1·draft 카탈로그·social 내부 조회 문서 갱신은 auth C3 PR에서 한다 | 확정. 사용자 승인 2026-12-23 |
| D-V41-96 | 공간 초대는 7일 뒤 만료된다. 기간은 설정값(`community.invitation.ttl`)으로 바꿀 수 있다. 만료된 초대를 수락하면 409 `COMMUNITY_INVITATION_NOT_PENDING`이다. | 공간 초대에 한해 E1-D04(초대 만료 기간 미정)를 정한다. 설정 변경은 이미 보낸 초대의 만료 시각을 바꾸지 않는다 | 확정. 사용자 결정 2026-12-23 |
| D-V41-97 | Community 계약의 확정 반영은 새 폴더 `community-v0.2.0`에 한다. 승인된 `community-v0.1.0`은 그대로 둔다. community 이벤트 스키마를 platform-common `common-contracts`로 승격하는 일은 2차다. | v0.2.0은 봉투 참조를 platform-common 배포본 1.5.0으로 정리했다. 1차 서비스는 계약 폴더의 이벤트 스키마를 서비스 저장소 `contracts/`로 옮겨 쓴다(D-V3-11) | 확정. 사용자 결정 2026-12-23 |

## Asset 1차 계약 범위 (2026-12-23)

asset-service 1차 계약 `asset-core-v0.1.0`(A0)의 범위다. 착수 계획의 AD1~AD6을 사용자가 결정했다. 계약은 [asset-core-v0.1.0](../../contracts/common-platform/asset-core-v0.1.0/README.md)에 반영했고 구현은 별도 작업이다. AD7(`asset.reservation.changed.v1`의 common-contracts 승격)은 이번 결정에 포함하지 않는다. 계약에는 "승격 예정, 미결"로만 적었다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-98 | **다중 재화 지갑은 서비스 전용 내부 발행·차감·잔액 조회 API까지 계약에 넣는다.** 사용자 토큰으로는 호출할 수 없고, 서비스 scope `asset.wallet:issue`·`asset.wallet:debit`·`asset.wallet:read` 초안을 두되 허용 클라이언트는 정하지 않는다. 멱등 키, 사유 코드, 원인 참조, 감사, 가용·예약 잔액 분리, 음수 잔액 금지(동시성), 차감 부족 오류 `ASSET_INSUFFICIENT_BALANCE`를 정의한다. flag `asset.wallet.internal-api` 기본 OFF, 재화 ID는 `tmp-` 임시 식별자다. POINT 이관·상점·거래는 범위 밖이다. **[2026-12-25 갱신: D-V41-116·118]** 기본 재화의 정식 표시 이름은 **G**로 확정하고(내부 `POINT` 유지), MN56의 임시 `tmp-` 재화 데이터는 이관하지 않고 `DL-AS01a` 진행 시 별도 확인 후 폐기한다(`D-V41-116`). 실재화 이동은 0원 가상 원장·flag OFF를 유지하며 활성화는 별도 사용자 결정으로 한다(`D-V41-118`). | **착수 계획의 추천안((a) 테이블·불변식만)과 다르게 (b)로 결정했다.** 발행 권한·쿼터(**Q-36**)와 재화 정식 명칭(**Q-26**)은 계약 작성 시점 미결로 표시했다(허용 목록 비움, 쿼터 코드 예약, 임시 ID). **2026-12-25 `D-V41-116`으로 Q-26 기본 재화 표시 이름 `G`와 MN56 `tmp-` 폐기 방침을 확정했고(`DL-AS01a` 진행 시 별도 확인 후 실제 폐기), `D-V41-118`로 실재화 이동은 0원 가상 원장·flag OFF 유지를 확정했다**([asset-core 미결 표시](../../contracts/common-platform/asset-core-v0.1.0/README.md#미결-표시)). E6-01 다중 재화 불변식과 ADR 047(환전 제외)을 유지한다. 실제 지급 정책은 D-V41-29·118대로 별도 결정이다. | 확정. 사용자 결정 2026-12-23 · 2026-12-25 D-V41-116·118 갱신 |
| D-V41-99 | 개설권 발급은 관리자 전용 `POST /api/v1/admin/items/grants`로 한다. flag `asset.admin-item-grant` 기본 OFF이며 MN56에서만 켠다. 사유 코드가 필수이고 V41-C2 감사를 남긴다. | Q-36 발행권과 겹치는 운영 발행 정책은 미결로 남는다. `asset.item:grant` 발급 조건 후보는 D-V41-42 관리자 scope와 같고 역할 매핑은 D-B16이다. | 확정. 사용자 결정 2026-12-23 |
| D-V41-100 | 개설권 예약 만료는 1차에 없다. `expiresAt`은 null로 두고 구조만 유지한다. | 만료 값과 자동 해제는 Q-36에 남는다. asset-opening의 "값이 있으면 노출" 규칙과 맞는다. | 확정. 사용자 결정 2026-12-23 |
| D-V41-101 | [2026-12-27 보완: D-V41-123] 확정된 예약의 보상(O9→O14) 요청은 1차에 항상 202 `APPROVAL_PENDING`을 돌려준다. Community는 O9를 유지하고 운영 확인 대상으로 남긴다. | D-V41-14의 보상 승인 정책 유보와 Q-36·C1-P05를 따른다. asset-opening의 200 COMPENSATED 경로는 계약에 남기되 승인 정책 결정 전에는 쓰지 않는다. | 확정. 사용자 결정 2026-12-23 |
| D-V41-102 | Stack(수량형) 아이템은 1차에서 제외하고 개체형만 다룬다. User Lock(`POST`·`DELETE /api/v1/me/inventory/{itemId}/lock`)은 포함한다. | 사용자 해제는 자기 잠금만 지우고 예약(System Lock)은 유지한다(E6-01 잠금 규칙). 확정 재검증의 잠금 거부를 시험할 근거가 된다. | 확정. 사용자 결정 2026-12-23 |
| D-V41-103 | 사용자 인벤토리 API는 조회(GET)만 1차에 포함한다. | 인벤토리 화면은 Figma 승인 전까지 차단(E6-04). web-bff 중계는 GET만 대상이다. | 확정. 사용자 결정 2026-12-23 |

## 배지 공개 보상 확인과 정의 code (2026-12-24)

공개 챌린지의 배지 보상으로 숨김·INACTIVE·미출시 배지가 쓰이지 않게 하는 결정이다. 공개 카탈로그 노출 기준(ACTIVE·`condition_visibility` PUBLIC·`launch_flag`)은 reward-service PR #15가 구현했다. 계약은 [배지·칭호 정의 노출과 배지 공개 보상 확인](../../contracts/common-platform/v0.1.0-draft/reward-service/BADGE_DEFINITION_EXPOSURE.md)에 반영했고, 내부 확인 API·`code` 열·미출시 지급 제한(필수)·challenge 확인 구현과 auth-service 실제 등록은 별도 작업이다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-105 | 새 서비스 scope `reward.badge:verify`(`kind: service`, `aud: reward-service`, `client_credentials`)를 만들고 허용 클라이언트는 새 클라이언트 `svc-challenge` 하나로 한다. 용도는 challenge-service가 공개 챌린지를 생성·게시할 때 배지 보상이 공개 보상으로 쓸 수 있는지 확인하는 것뿐이다. | 기존 `reward.point:debit`을 재사용하지 않는다(재사용하면 challenge-service에 포인트 차감 권한이 생긴다). 다른 클라이언트의 권한은 바꾸지 않는다. auth 카탈로그(`v0.1.0-draft`·`e1-v0.1.0`·`community-v0.2.0` `scopes.yaml`, `AUTH_INTERFACE.md`)에 기록했다. 승인본 `community-v0.1.0`은 고치지 않고, 루트 검증 스크립트가 고정 사본과 현재 e1의 차이로 이 두 항목만 허용한다(D-V41-97) | **확정. 사용자 결정 2026-12-24** |
| D-V41-106 | reward 내부 API `GET /api/v1/internal/badge-reward-eligibility/{badgeId}`는 `200 {"badgeId", "eligible"}`를 돌려준다. ACTIVE이고 `condition_visibility`가 PUBLIC이며 `launch_flag`가 켜진 정의만 `eligible: true`다. 숨김·INACTIVE·미출시·없는 ID는 모두 같은 `eligible: false`이며 404를 쓰지 않고 사유를 구분하지 않는다. 응답에는 `Cache-Control: no-store`를 준다. | 결정 당시 경로는 `/api/v1/badge-reward-eligibility/{badgeId}`였으나 서비스 전용 API를 `/api/v1/internal/` 아래에 두는 기존 관례(user·social·asset)에 맞췄다. 판정 조건은 공개 목록 `GET /api/v1/badges`의 노출 조건과 같다. 형식이 잘못된 UUID는 400 `VALIDATION_FAILED` | **확정. 사용자 결정 2026-12-24** |
| D-V41-107 | challenge-service는 공개 챌린지를 생성·게시할 때 모든 배지 보상(숨은 보상 포함)을 D-V41-106 API로 확인하고, 하나라도 `false`이면 거부한다. reward 장애·타임아웃·401/403이면 거부한다(fail-closed). 거부 응답은 숨은 배지와 없는 배지를 구분하지 않는다. | 오류 코드·상태 코드는 challenge 구현 PR에서 계약에 적는다. 게시 뒤 배지 상태가 바뀌는 경우는 범위 밖이다 | **확정. 사용자 결정 2026-12-24** |
| D-V41-108 | reward의 `badge_definition`과 `title_definition`에 테이블마다 고유한 `code`(예: BXX, TXX)를 둔다. 카탈로그 시드(코드 목록, HIDDEN 여부, 조건)는 공개 저장소에 넣지 않고 운영에서 정의를 등록할 때 함께 넣는다. "공개 보상 목록에 HIDDEN 배지가 들어가면 빌드 실패" 검사는 code 목록만 쓰는 비공개 검증으로 두며, 공개 저장소에는 규칙의 존재만 적는다. | `code`는 공개 응답에 넣지 않는다(일련번호의 빈 번호로 숨은 정의가 드러나지 않게, 계약 해석). 기존 행의 값 채우기와 제약 추가 순서는 reward 구현 PR에서 정한다 | **확정. 사용자 결정 2026-12-24** |
| D-V41-109 | 숨은(HIDDEN) 배지는 Adventure 숨은 퀘스트 엔진과 SYSTEM 지급으로만 나간다. 그래서 공개 챌린지 정의에 보이는 배지 ID는 노출돼도 된다. | D-V41-107의 확인으로 공개 챌린지 보상에는 공개 보상으로 확인된 배지만 들어간다 | **확정. 사용자 결정 2026-12-24** |
| D-V41-110 | 미출시(`launch_flag = false`) 배지는 일반 지급 경로로 줄 수 없다. 일반 지급은 챌린지 완료, 이벤트 소비자 같은 자동 지급이다. 운영자가 SYSTEM 지급으로 주는 경우만 허용하며, 관리자 수동 지급은 SYSTEM 지급에 해당한다. 이번 reward 구현에서 반드시 반영한다. | 현재 배지 지급 경로는 `launch_flag`를 보지 않는다. reward-service 코드 기준으로 `CHALLENGE_COMPLETION`·`LEVEL_INCREASE` 출처는 거부하고, 관리자 수동 지급이 쓰는 `ADMIN_GRANT` 출처(`GrantBadge.grant`, HTTP 엔드포인트는 아직 없음)만 허용한다. 미출시 검사는 `launch_flag`만 보며 공개 보상 판정(ACTIVE·PUBLIC·출시)을 다시 쓰지 않는다. 출시된 숨은 배지는 Adventure 숨은 퀘스트 엔진으로 지급할 수 있고, 숨김이면서 미출시인 배지는 SYSTEM(`ADMIN_GRANT`) 지급으로만 준다. Adventure 엔진을 포함한 자동 지급 경로는 `ADMIN_GRANT` 출처를 빌려 쓰지 않는다(빌리면 미출시 검사가 우회된다). 자동 지급이 미출시 배지를 만나면 예외 없이 그 배지만 건너뛰고, 같은 이벤트의 XP·포인트와 다른 보상은 정상 처리·커밋한다(재시도·DLT 없음). 건너뛴 건은 배지 ID만으로 로그·지표에 남기고 `code`는 쓰지 않는다. **소급하지 않는다(사용자 결정 2026-12-24)**: 나중에 출시해도 건너뛴 이벤트로 다시 지급하지 않고, 필요하면 운영자가 SYSTEM 지급으로 개별 처리한다. 보류 테이블·일괄 작업은 두지 않는다([§6](../../contracts/common-platform/v0.1.0-draft/reward-service/BADGE_DEFINITION_EXPOSURE.md#6-미출시-배지-지급-d-v41-110)) | **확정. 사용자 결정 2026-12-24** |

## 꺌 랩 결정에 따른 D-V41 예외·개정 (2026-12-24)

꺌 연구·콘텐츠 랩 결정(2026-12-24) 중 기존 D-V41 결정에 예외를 두거나 순서를 개정하는 항목을 별도 번호로 기록한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-111 | **"작은 삽화"만 자동 검사를 통과하면 공개한다.** 나머지 그림은 `D-V41-83`에 따라 관리자 승인을 유지한다. **"작은 삽화" 기준 초안(Wave 4 `DL-M01` 착수 시 확정, 그때까지 초안 유지 — `D-V41-120`):** ① **크기:** 공개 사본 최대 변 512px 이하(256·512 WebP 사본 한정, 1024 대형 일러스트 제외) 및 파일 용량 500KB 이하. ② **종류:** 세계관 문서·안내·소품·아이콘·장면 보조용 소형 삽화에 한정(메인 일러스트·캐릭터 공식 초상화·배지/칭호 시각 자산·대표 배너 제외). ③ **자동 검사 항목:** 금지 요청·NSFW/폭력/혐오/불법 콘텐츠 자동 분류, 매직 바이트·포맷·해상도·용량 검증, 메타데이터 제거·WebP 재인코딩·AI 생성 표시 XMP 삽입(`D-V41-84`·`88`), 무작위 공개 키 발급, 허용된 내부 생성 출처 검증(하나라도 실패·불확실하면 fail-closed로 관리자 승인 대기열 회부). ④ **공개 뒤 내리는 절차:** 사용자 신고 또는 운영자·모더레이터 감지 시 즉시 비공개 전환(공개 객체 제거·Cloudflare 캐시 즉시 퍼지), 사유 코드·근거 ID 기록 및 V41-C2 감사 로그 보존, 반려 그림 보관 규칙(`D-V41-87`, 30일 뒤 삭제) 적용 및 필요 시 동일 요청 재공개 차단. | `D-V41-83`(자동 공개 금지)의 한정 예외(`DC-04`). 신규 `media-service` 저장소 생성 승인(`Q-02`·`D-V41-121`) 및 Wave 4 `DL-M01` 착수 시 "작은 삽화" 기준 초안 사용자 확정(`D-V41-120`) 뒤 자동 공개 경로를 구현한다. | **사용자 결정(2026-12-24)** · 작은 삽화 기준 초안 **Wave 4 `DL-M01` 착수 시 확정(D-V41-120, 2026-12-25)** |
| D-V41-112 | **외부 데이터 공급처는 TMDB, MusicBrainz, AniList 세 곳을 동시에 연다.** AniList는 문의 회신을 받을 때까지 `flag OFF`를 유지하며(`Duet-D18`), 상세 화면에서 조회만 하고 저장하지 않는다. 세 공급처 모두 비상업 조건을 지킨다(`Duet-D15`). | `D-V41-68`의 "약관 검증 공급처 한 곳부터" 순서를 개정하고(`DC-05`), `D-V41-18`·`32`에 AniList 상세 화면 비저장 조회 예외를 둔다. Spotify는 출시 제외(`Duet-D16`). | **사용자 결정(2026-12-24)** |

## 공개 배지·칭호 희귀도 표시 범위 (2026-12-24)

`D-V41-76`·`Duet-D06`에서 미결로 남긴 "획득자에게만 보이는 희귀도" 표시를 정한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-113 | **공개(ACTIVE·PUBLIC·출시) 배지와 칭호의 희귀도는 아직 얻지 않은 사용자를 포함해 모두에게 표시한다.** "획득자에게만 표시" 안은 채택하지 않는다. 근거: ① 조건이 비공개인 항목은 공개 목록에 나오지 않으므로 희귀도 표시로 노출되는 문제가 없다(`D-V41-106` 참고). ② reward 계약에서 `rarity`가 required이므로, 나중에 감추려면 호환되지 않는 변경이 필요하다. | `D-V41-76`의 미결 항목을 해소한다. 미획득 히든 항목의 희귀도·희귀도별 개수 비노출(`D-V41-76`)은 그대로 유지한다. 관련: `D-V41-76`, `Duet-D06`, reward-service PR #17, ai-team PR #99 | **확정. 사용자 결정 2026-12-24** |

## AI 유저 표시 방식과 안내소 교대 기본값 (2026-12-24)

AI 유저가 정체 질문을 받았을 때의 AI 표시 방식과 안내소 KST 교대 기본값을 확정한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-114 | **AI 유저의 AI 표시 방식:** 유저가 진지하게 AI인지 묻거나 확인을 원하면, AI 유저는 캐릭터 말투를 유지한 채 AI임을 바로 밝힌다. 농담이나 역할극 속 질문에는 캐릭터로 답해도 된다. 프로필의 AI 표시는 숨기지 않으며, 사람이라고 주장하지 않는다. | AI 계정 구분과 공개 AI 표기 결정(`D-V41-42`·`D-V41-43`, `AMC-R4` 공개 AI 표기) 및 `Duet-D03`(프로필 AI·GOD 태그)·`Duet-D04`(대화 속 흠 연출 범위)와 함께 적용한다. 프로필의 공개 AI 표시는 숨기지 않고 항상 유지한다 | **확정. 사용자 결정 2026-12-24** |
| D-V41-115 | **안내소 교대 기본값:** 마을 시계는 KST 하나이고 네 구간(새벽·낮·노을·밤)으로 나뉜다. 새벽은 밤 근무자가, 노을은 낮 근무자가 이어서 맡으며 교대 시각은 07시와 19시 KST다. 이 교대 시각과 배치는 설정값이므로 바꿀 수 있다. | `Duet-D75`(안내소 교대와 KST 마을 시계 4구간: 06~07 새벽, 07~18 낮, 18~19 노을, 19~06 밤)의 기본 담당 배치와 교대 시각을 확정한다. `D-V41-38`(KST 기준)과 정합하며, 근무자 역할은 낮 근무자·밤 근무자로 설정한다. 관련: `Duet-D75`, ai-agent-service PR #5 | **확정. 사용자 결정 2026-12-24** |

## Wave 2 승인 결정 (2026-12-25)

Wave 2 착수 전 보류·대기 중이던 경제·보존·저장소·병행 착수 정책 7건을 2026-12-25 사용자가 확정했다. 각 결정의 구현 반영 계획은 [꺌 랩 구현 계획](DUET_LAB_IMPLEMENTATION_PLAN.md)에 함께 정리한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-116 | **기본 재화의 정식 표시 이름은 `G`로 확정한다.** 내부 식별자 값은 `POINT` 그대로 유지한다(`Duet-D01`, BFF `pointBalance` 유지). MN56의 임시 `tmp-` 재화 데이터는 이관하지 않고 폐기하며, 실제 폐기는 `DL-AS01a`를 진행할 때 별도 확인을 받은 뒤 실행한다. | `Q-26`(재화 정식 명칭 부분 확정, `D-B02` 해소)·`D-V41-98`(MN56 `tmp-` 데이터 이관/폐기 방침 확정)·`Duet-D01`·`Duet-D21`·`DL-AS01a`·`DL-AS01c`. 아이템 희귀도 체계·운영 상점 가격·배지 슬롯 확장(`D-V41-54`)은 `Q-26` 미결로 유지한다. | **확정. 사용자 결정 2026-12-25** (MN56 `tmp-` 실제 폐기는 `DL-AS01a` 진행 시 별도 확인 후 실행) |
| D-V41-117 | **거래 수수료는 5%를 걷어 소각한다.** 경매 규칙(경매 기간, 마감 연장, 입찰 단위)은 지금 정하지 않고 **Wave 3**에서 정한다. | `Q-23`(거래 수수료 5% 소각 확정, 경매 규칙은 Wave 3로 보류)·`Duet-D37`(대회 상품 지급 수수료 5%)·`Duet-D30`(유저 간 의뢰 수수료 5%)·`Duet-D21`(재화 회수)·`DL-AS01b`·`DL-CH01`·`DL-CO01c`. | **부분 확정. 사용자 결정 2026-12-25** (경매 규칙은 Wave 3에서 결정) |
| D-V41-118 | **실재화 이동은 0원 가상 원장으로만 한다.** 기능 flag는 **OFF**로 두며 실제 `G` 잔액은 움직이지 않는다. 기능을 켜서 실재화 이동을 활성화하려면 새로 사용자 결정을 받아야 한다. | `Q-36`(실재화 이동 부분 — 0원 가상 원장·flag OFF 유지, 활성화 별도 결정)·`D-V41-29`·`D-V41-40`·`D-V41-98`(`asset.wallet.internal-api` 기본 OFF)·`DC-01`·`Duet-D11`·`Duet-D20`·`Duet-D26`·`Duet-D30`·`Duet-D36`~`D39`·`DL-A01`·`DL-AS01b`·`DL-CM01`·`DL-CH01`·`DL-D01a`·`DL-CO01b`·`DL-CO01c`. | **확정. 사용자 결정 2026-12-25** (실제 `G` 이동 flag ON은 별도 사용자 결정 필요) |
| D-V41-119 | **개인정보 보존 기간(`Q-14`)은 보류를 유지한다.** **[2026-12-29 일부 대체: D-V41-124]** 계정·본인 글·접속 기록의 기간은 확정했다. 나머지 보류와 아래 내용은 유지한다. `DL-AI02`(AI·유저 쌍 인상)는 기능 flag **OFF** 상태로 완료한다. 보존 기간은 **Wave 3(`DL-D01b`·`DL-D01c`) 전**에 다시 정한다. | `Q-14`·`D-B13`·`D-V41-66`·`D-V41-70`·`Duet-D05`(인상 보고, 옵트인·철회 즉시 삭제·Q-14 전 flag OFF)·`Duet-D31`(꺌 신문 법정 기록란, Q-14 이후)·`Duet-D47`(재판 제재 증거 보존)·`DL-AI02`·`DL-D01b`·`DL-D01c`. | **확정(보류 유지). 사용자 결정 2026-12-25** (Wave 3 `DL-D01b`·`DL-D01c` 전 재결정) · 2026-12-29 D-V41-124 일부 대체 |
| D-V41-120 | **`D-V41-111`의 "작은 삽화" 기준은 Wave 4 `DL-M01`을 시작할 때 정한다.** 그때까지는 `D-V41-111`의 초안 상태를 유지한다. | `D-V41-111`·`D-V41-83`(나머지 그림 관리자 승인 유지)·`DC-04`(확인 필요 #5)·`Q-02`(`media-service` 저장소 생성은 `D-V41-121` 개별 승인)·`DL-M01`. | **확정(초안 유지). 사용자 결정 2026-12-25** (Wave 4 `DL-M01` 착수 시 기준 확정) |
| D-V41-121 | **신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2에 만들지 않는다.** 해당 Wave 작업을 시작할 때 **저장소마다 사용자 승인**을 받고 생성한다. **이 결정은 `D-V41-15`의 "Phase 착수 시 Manager 위임"보다 우선한다.** | `Q-02`·`Q-32` 갱신. **`D-V41-15`보다 우선**한다(해당 6개 저장소에 대해 Engineering Manager 위임 생성 대신 저장소별 사용자 승인 필수). 관련: `D-V41-15`·`D-V41-82`·`Duet-D13`·`Duet-D25`~`D35`·`Duet-D40`~`D42`·`Duet-D47`·세계관 기본·확인 필요 #5(`DL-S01`, `DL-D01a`~`c`, `DL-CO01a`~`c`, `DL-AD01`, `DL-M01`). | **확정. 사용자 결정 2026-12-25** (`D-V41-15`에 우선) |
| D-V41-122 | **Community 1차(`C1`)와 Asset 1차(`A1`)는 두 저장소를 연결하는 즉시 Wave 2와 병행해 시작한다.** 동시 진행 작업은 **3개까지**로 제한한다. | `D-V41-13`·`D-V41-92`~`97`(Community 1차 `C1`), `D-V41-98`~`103`(Asset 1차 `A1`), `Q-02`·`Q-32`(저장소 연결 후 즉시 착수), `Duet-D01`·`Duet-D21`~`D24`·`Duet-D26`·`Duet-D30`·`Duet-D37`~`D38`(Wave 0 `C1`·`A1`과 Wave 2 `DL-CM01`·`DL-AS01a`~`c` 연계). | **확정. 사용자 결정 2026-12-25** |

## V4.1 개설권 보상 결정 (2026-12-27)

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-123 | **보상 정책: 확정 후 재판정. 보상 사유: 최초 사유 유지.** 확정과 보상을 같은 예약에서 직렬화한다. 최초 유효 요청의 본문 지문을 보상 키에 고정한다. RESERVED의 409 `ASSET_COMPENSATION_PRECONDITION_FAILED`는 시점 판정으로 결과 저장·승인 건·원장 효과·성공 감사·이벤트가 없다. 확정 커밋 뒤 같은 키·본문은 1차에 202, RELEASED의 같은 409는 확정 거절로 저장·재현한다. | D-V41-101 보완(asset-service PR #3에서 발견). 다른 본문은 확정 전후 모두 422다. 202는 최종 결과로 저장하지 않고 재시도 시 기존 승인 대기 건(예약당 최대 1건)만 확인한다. 다른 확정 거부의 재현과 Q-36·C1-P05 유보는 유지한다. | 확정. 사용자 결정 2026-12-27 |

## 개인정보 보관 기간 부분 확정 (2026-12-29)

노션 소통판 R-17의 보관 기간을 사용자가 본인 결정으로 확인했다. 아래 세 가지만 확정하고 나머지는 `Q-14` 보류로 남긴다. 이 기록은 삭제 실행이나 탈퇴·삭제 기능 구현의 승인이 아니다. 기능은 설계 제안과 사용자 승인을 거친다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-124 | ① **계정:** 탈퇴하면 즉시 이용을 차단하고, 백업을 포함해 30일 안에 삭제한다. ② **본인이 쓴 글:** 30일 안에 삭제한다. 다른 사람이 단 답글은 유지한다. ③ **접속 기록:** 90일 뒤 삭제한다. | `D-V41-119`의 "보존 기간 전체 보류"를 이 세 가지에 한해 대체한다. **계속 보류:** 그 밖의 데이터 보관 기간(획득 목표·효과 설정 `D-V41-66`, 재판·제재 증거 `Duet-D47`, 감사 기록 `Q-36` 등). `DL-AI02`는 기능 flag **OFF**를 유지한다. `D-V41-70`의 접속 통계(일별 합계) 저장 시작 조건과 `D-V41-28`의 AI 감사 로그 90일은 바꾸지 않는다. **미해결 충돌:** `D-B13`(탈퇴 후 데이터 처리 보류)과 증거·원본 보존 요구가 위 삭제 기한과 겹칠 때 무엇을 우선할지는 정하지 않았다. 사용자 결정 전에는 어느 쪽으로도 해석하지 않는다. | **부분 확정. 사용자 확인 2026-12-29** (나머지 보류, `D-B13` 충돌은 사용자 결정 필요) |

## 런칭 기념 배지(Duet-D07) 첫 기록 조건 (2026-12-30)

`Duet-D07`(런칭 기념 배지, 공개 조건: 정식 출시일부터 14일 안에 가입하고 첫 기록)의 감상 기록 판정 기준을 확정한다. 아래 사용자 결정에 따른 설계 판단으로, 14일 안에 가입한 사용자의 유효 감상 기록이 기한 안에 하나라도 있으면 조건을 만족하므로 `activity-service`에 별도의 첫 기록 필드·새 이벤트·유일 제약 테이블은 지금 만들지 않는다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-125 | **런칭 기념 배지(`Duet-D07`)는 가입과 첫 감상 기록 모두 정식 출시일부터 14일 안에 있어야 한다. 기록 기한은 사용자가 입력한 `viewedOn`이 아니라 서버의 `recordedAt`으로 판정한다.** | `Duet-D07`·`D-V41-30`·`D-V41-32` 보완. 정식 출시일·14일 경계 시간대·가입 시각 기준(가입 신청 vs 계정 활성화)은 `DL-R03` 착수 전에 정한다. **설계 판단(사용자 결정이 아님):** 14일 안에 가입한 사용자의 유효 감상 기록이 기한 안에 하나라도 있으면 조건을 만족하므로(`reward-service` `D-V41-19` `max_award_count = 1`), `activity-service`에 첫 기록 필드·새 이벤트·유일 제약 테이블은 지금 만들지 않는다. [Activity 계약](../../contracts/common-platform/activity-v0.1.0-draft/README.md) | **확정. 사용자 결정 2026-12-30** |
| D-V41-126 | **런칭 기념 배지(`Duet-D07`)의 감상 기록으로 `SELF_REPORTED`를 인정하고, `PRIVATE`를 포함한 모든 공개 범위(`PRIVATE`·`FOLLOWERS`·`PUBLIC`)를 인정한다.** | `Duet-D07`·`D-V41-31`(최소 인증 수준은 소비 도메인이 정함)·`D-V41-32`(기본 공개 범위 `PRIVATE`) 보완. 자기신고(`SELF_REPORTED`) 기록을 인정한다는 사용자 결정에 따라 이 배지는 `D-V41-69`의 중요 보상 인증 대상으로 보지 않는다. 타인 조회·공개 집계에서의 비공개 가시성 규칙(`D-V41-32`·`D-V41-50`)은 그대로 유지한다. [Activity 계약](../../contracts/common-platform/activity-v0.1.0-draft/README.md) | **확정. 사용자 결정 2026-12-30** |

## Asset 주간 지표 주 경계와 G 정수 단위 확정 (2026-12-30)

Wave 2 `DL-AS01a`(`asset-core-v0.2.0`) 구현 전 필수 미결이던 두 항목(`AS02-D02`, `AS02-D04`)을 2026-12-30 사용자가 확정했다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-127 | **발행·회수 주간 지표의 한 주는 월요일 0시, 한국 시간(`Asia/Seoul`)에 시작한다.** 반열린 구간 `[월요일 00:00:00 Asia/Seoul, 다음 주 월요일 00:00:00 Asia/Seoul)`을 UTC로 변환해 집계한다. | `Duet-D21`(발행·회수 주간 지표) 세부 확정(`AS02-D02` 해소). `D-V41-38`(반복 챌린지 `Asia/Seoul` 00:00)·`D-V41-115`(안내소 KST 기준)과 정합하며 DST가 없어 주 길이가 항상 168시간이다. 반영: [asset-core-v0.2.0](../../contracts/common-platform/asset-core-v0.2.0/WEEKLY_METRICS.md) | **확정. 사용자 결정 2026-12-30** |
| D-V41-128 | **기본 공통 재화 `G`(`POINT`)는 정수만 사용하며 `1G`가 최소 단위다(`precision = 0`).** 5% 거래 수수료(`D-V41-117`)의 끝자리 처리(올림·내림·반올림)는 `DL-AS01b`에서 정한다. | `D-V41-98`(고정 정밀도 정수 최소 단위)·`D-V41-116`(기본 재화 표시 `G`·내부 `POINT`) 보완(`AS02-D04` 해소). `V1__asset_core.sql` `currency_definition.precision` 기본값 `0` 및 `reward-service` `POINT` 정수 원장(`DL-AS01c` 1:1 백필)과 일치한다. 반영: [asset-core-v0.2.0](../../contracts/common-platform/asset-core-v0.2.0/README.md) | **확정. 사용자 결정 2026-12-30** (5% 수수료 끝자리 처리는 `DL-AS01b`에서 결정) |

## Community 거버넌스 승계·투표 확정 결정 (2026-12-30, DL-CM01)

`DL-CM01`(`community-v0.3.0`) 독립 검토에서 확인된 운영자·부운영자 접속 날짜 저장 예외, 자동 교체된 이전 운영자 역할, 일반 안건 투표 분모·유권자 범위를 확정한다.

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-129 | **[사용자 결정]** 운영자(`OWNER`)와 부운영자(`ADMIN`)의 마지막 접속 날짜 1개(`YYYY-MM-DD`)만 별도 동의 없이 저장하고 안내문에 고지한다. 시각·세션·이력은 저장하지 않는다. 승계 개시일로 마지막 접속 시기를 대략 짐작할 수 있는 점은 받아들이고 개시일을 무작위로 늦추지 않는다. 대신 승계가 시작되면 구성원이 접속 시기를 대략 짐작할 수 있다는 점을 운영자·부운영자 고지에 넣는다. **[설계 해석]** 접속 기록 90일 삭제(`D-V41-124`)를 유지하며, 공급이 지연·중단·재동기화 미완료이거나 대상자가 확인되지 않은 상태이면 승계를 시작·진행하지 않는다. 값이 없다는 사실만으로 교체하지 않고, 정상 공급이 대상자별로 관측을 끝낸 14일 이상 미접속만 인정하며 확정 직전에 다시 조회한다. 이를 위해 접속과 무관한 관측 시작일·공급 확인일·임명 회차 번호를 역할이 유지되는 동안만 둔다. 수집 시작 전 안내문 고지와 수집 제어 flag가 선행된다. | **`D-V41-70`의 한정 예외**로 기록한다. 접속·활동 통계(실시간 상태·동의한 일별 합계) 저장 시작 조건은 그대로 두고, `Duet-D22` 14일 미접속 자동 승계와 적격 부운영자 판정에 한해 `OWNER`·`ADMIN`의 일 단위 마지막 접속 날짜 1개(덮어쓰기)만 저장한다. 전체 계정 저장이나 이벤트 이력은 본 결정 범위 밖이다. [community-v0.3.0](../../contracts/common-platform/community-v0.3.0/README.md) | **확정. 사용자 결정 2026-12-30** |
| D-V41-130 | **[사용자 결정]** 자동 승계와 선출 승계(`ELECTED`)로 교체된 이전 운영자는 모두 일반 멤버(`MEMBER`)로 강등한다. 기존 수동 `OWNER` 이전 규칙(`D-V41-93`, `ADMIN` 강등)은 유지한다. | 기존 수동 `OWNER` 이전 규칙(`D-V41-93`, `ROLES.md` 3장, `MembershipService.kt:75`의 이전 `OWNER`→`ADMIN` 강등)은 그대로 유지한다. 장기 미접속으로 자동 승계되거나 선출 승계(`ELECTED`)로 새 운영자가 뽑힌 경우 모두 이전 운영자를 `MEMBER`로 강등하며 새 운영자가 필요 시 다시 `ADMIN`으로 임명할 수 있다. `Duet-D22` 보완. [community-v0.3.0](../../contracts/common-platform/community-v0.3.0/SUCCESSION_AND_VOTING.md) | **확정. 사용자 결정 2026-12-30** |
| D-V41-131 | **[사용자 결정]** 일반 모임 안건 투표 정족수 30%의 분모는 최근 30일 안에 그 모임에서 활동한 구성원이다. 투표는 개설 시점 재적자 모두 가능하고 그 표(비활동 구성원의 표 포함)도 정족수에 포함한다. **[설계 해석]** 정족수 분모는 안건 개설 시점(`openedAt`)에 스냅샷 고정하며, 투표 시점에도 계속 재적(`ended_at IS NULL`)해야 하고 개설 이후 신규 가입자는 투표 대상에서 제외한다. | `Duet-D24`·`DC-06`·`D-V41-72` 보완. 30% 정족수는 일반 모임 안건에만 적용하며 추방·제재(7인 배심·독립 모임 운영자 모더레이션)와 분리한다. [community-v0.3.0](../../contracts/common-platform/community-v0.3.0/SUCCESSION_AND_VOTING.md) | **확정. 사용자 결정 2026-12-30** |

## 배지·칭호 정의 공개 범위의 프로필 표시 (2026-12-30)

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-132 | 배지와 칭호는 같은 공개 범위 규칙을 따른다. 정의가 공개인 항목은 다른 사용자에게 그대로 표시한다. 그 밖의 항목은 프로필 상세에서 공통 가림 표시로만 나타내며 응답에 식별자, 이름, 스타일, 테마, 사유를 넣지 않는다. 공개 범위를 확인할 수 없는 정의, 미출시 정의, 분류 전 정의도 같은 표시를 쓴다. 그 밖의 항목은 검색과 채널 프로필에서 미장착과 같게 응답한다. 소유자의 전시 설정이 먼저 적용되며, 소유자가 전시 설정으로 숨긴 항목에는 가림 표시도 하지 않는다. 본인에게는 자기 항목이 모두 보인다. | D-V41-56을 대체한다. D-V41-36의 소유자 전시 설정과 D-V41-64의 컬렉션 규칙은 유지한다. | **확정. 사용자 결정 2026-12-30** |

## 공식 모임 3종 운영과 내부 정책 조회 (2026-12-30)

| ID | 결정 | 기존 결정과의 관계·적용 범위 | 상태 |
|---|---|---|---|
| D-V41-133 | **[사용자 결정]** 신규 환영·도서관 낭독회·운영자 학교는 `SYSTEM` 소유로 하고 운영 시드로 최초 개설한다. 자유 가입을 허용하고 서버가 운영 설정으로 정보를 관리한다. 별도 인간 관리자가 없어 모임 내 직접 강퇴는 제한된다. `social-service`의 공식 정책 조회에는 기존 권한을 재사용하고 호출 가능한 서비스를 제한한다. **[사용자 결정 2026-12-31]** 공식 정책 조회는 모임이 `ACTIVE`일 때만 성공한다. 담당 AI로 등록돼 있고 현재 모임 멤버인 AI만 게시할 수 있다. 담당 AI에게는 일반 회원 권한·투표권·관리 권한이 없는 전용 멤버십을 최초 운영 시드로 부여하고, 제외 후 자동 복구하지 않는다. 등록·제외·복구는 플랫폼 관리자가 처리하고 감사 기록을 남긴다. 회원 목록에는 AI 표시를 붙여 노출하되 회원 수와 정원에서는 제외한다. **[기존 결정 유지]** AI는 관리 권한 없이 공지·안내만 게시한다(`Duet-D23`·`D-V41-28`). **[미결]** AI 계정 식별 방법. | `Duet-D23`·`D-V41-28` 보완. [community-v0.3.0 §1](../../contracts/common-platform/community-v0.3.0/DECISIONS_PENDING.md)의 `CM03-D10` 중 소유 주체와 조회 scope를 확정한다. 같은 항목의 AI 계정 식별은 확정하지 않는다. 일반 모임 개설 규칙(`D-V41-92`)은 유지한다. | **사용자 결정 2026-12-30, 2026-12-31 보완. 미적용** |

**사용자 선택 원문(2026-12-30, 사회 서비스 권한부터는 2026-12-31).** 선택지 이름과 당시 표시된 설명이다.

| 질문 | 선택 | 선택지 설명 |
|---|---|---|
| 모임 소유 | SYSTEM 소유 | 서버가 소유하고 인간 운영자가 관리합니다. 담당자 변경에 영향을 받지 않습니다. |
| 최초 개설 | 운영 시드 | 사전에 정의한 데이터로 초기 생성하며 별도 개설 API가 필요 없습니다. |
| 일상 운영 | 자유 가입·서버 관리 | 자유 가입을 허용하고 운영 설정으로 정보를 관리합니다. 별도 인간 관리자가 없어 모임 내 직접 강퇴는 제한됩니다. |
| 조회 권한 | 기존 권한 재사용 | 기존 조회 권한을 재사용하고 호출 가능한 서비스를 제한합니다. 신규 권한이 필요 없습니다. |
| 권한 할당 | 제한적 권한 할당 승인 | 신규 scope 없이 기존 권한을 할당하고 공식 모임 정책 조회 호출자를 svc-social로 제한합니다. 운영 배포는 별도 승인입니다. |
| 사회 서비스 권한 | 공식 모임 조회만 허용 | 기존 access-decisions API 호출을 차단하는 설계를 먼저 마련합니다. |
| 모임 상태 | ACTIVE일 때만 조회 성공 | 운영 중인 공식 모임만 조회에 성공합니다. 새 API나 권한이 필요 없으며 확인 실패 시 게시하지 않습니다. |
| AI 게시 권한 | 담당 AI 등록과 멤버십 모두 필요 | 등록된 AI이면서 현재 모임 멤버인 경우에만 게시합니다. 탈퇴하거나 제외되면 게시할 수 없습니다. |
| AI 멤버십 | 전용 멤버십 부여 | 최초 운영 시드로 부여하고 일반 회원 권한, 투표권, 관리 권한은 제외합니다. 제외 후 자동 복구되지 않습니다. |
| AI 관리 | 플랫폼 관리자 | 플랫폼 관리자가 명시적으로 처리하고 감사 기록을 남깁니다. |
| AI 표시 | 회원 목록에 AI 표시(권장안 아님) | 회원 목록에 AI 표시를 붙여 노출하되 회원 수와 정원에서는 제외합니다. |

첫 답변의 설명에는 "인간 운영자가 관리"가 있으나, 일상 운영은 이를 따로 물은 후속 답변(서버 관리, 별도 인간 관리자 없음)을 따른다.

**`DL-A01` 한정 승인(미적용).**
- **[사용자 승인]** 서비스 클라이언트 `svc-social` 등록과 기존 `community.access:check` 할당을 승인한다. 공식 정책 내부 조회(`getSpaceOfficialPolicyInternal`)의 호출자는 `svc-social`로 제한한다. 신규 scope는 만들지 않으며 운영 배포는 별도 승인을 받는다.
- **[설계 판단, 사용자 선택지에 없음]** 이 내부 조회는 `client_credentials` 토큰만 허용하고 `acr`가 포함된 토큰은 거부한다. 호출을 더 좁히는 구현 보안 조건이다.
- **[사용자 결정 2026-12-31]** `svc-social`에는 공식 모임 정책 조회만 허용하고 기존 `POST /api/v1/access-decisions`(`decideSpaceAccess`) 호출은 차단한다. 아래 차단 설계와 검증 기준을 충족하기 전에는 `community.access:check`를 할당하지 않는다.
- **차단이 필요한 이유.** 같은 scope가 `access-decisions`도 연다. `community-service` `main`(`317b936`)은 이 경로에서 scope와 `svc-*` 서비스 토큰 여부만 검사하고 호출 서비스를 특정하지 않는다. 지금 상태로 할당하면 `svc-social`이 임의의 사용자·공간·행동에 대한 접근 판정을 조회할 수 있다.
- **승인 근거의 한계.** 2026-12-30 할당 승인은 이 차단을 전제로만 유효하며 `access-decisions` 호출을 승인한 것이 아니다. 계약이 `social-service`를 `decideSpaceAccess`의 예정 소비자로 적은 부분은 이 결정에 맞춰 고쳐야 한다.
- 다른 scope(신규 `community.official-policy:read` 포함)·ACL 변경과 배포는 승인 범위 밖이다. 이번 변경은 문서 기록이며 클라이언트 등록·권한 할당·호출 제한 적용·운영 시드 실행을 포함하지 않는다. 계약에 남은 차이는 [후속 동기화 목록](../../contracts/common-platform/community-v0.3.0/DECISIONS_PENDING.md#계약-동기화-대기-번호-있는-미결-20건에-미포함)에 둔다.

### `svc-social` 권한 할당 선행조건 (미구현)

**차단 설계 [설계 판단].** `community-service`가 scope 검사에 더해 경로별 허용 클라이언트 목록을 검사한다. 두 경로가 같은 scope를 쓰므로 scope만으로는 구분할 수 없다. 목록에 없는 호출자는 거부한다.

| 경로 | 허용 클라이언트 |
|---|---|
| `getSpaceOfficialPolicyInternal` | `svc-social` |
| `POST /api/v1/access-decisions` | 초기 목록은 비워 둔다. `svc-social`은 넣지 않으며, 다른 서비스는 해당 작업에서 별도 승인을 받아 추가한다. |

**검증 기준.** 할당 전에 `community-service`와 `auth-service`의 자동 테스트로 모두 확인한다.

| # | 조건 | 기대 결과 |
|---|---|---|
| 1 | scope를 가진 `svc-social` 토큰으로 `access-decisions` 호출(공식·일반 모임, 여러 사용자·행동) | 모두 403, 판정 내용 미노출 |
| 2 | 같은 토큰으로 `ACTIVE` 공식 모임의 내부 정책 조회 | 200 |
| 3 | 같은 토큰으로 `ACTIVE`가 아닌 공식 모임(`DRAFT`·`SCHEDULED`·`CLOSED`·`ARCHIVED`), 일반 모임, 없는 공간의 내부 정책 조회 | 조회 실패(사용자 결정). 서로 구분되지 않는 404로 응답(설계 제안) |
| 4 | scope를 가진 다른 `svc-*` 토큰으로 내부 정책 조회 | 403 |
| 5 | 사용자·관리자 토큰, `acr` 포함 토큰, scope 없는 토큰으로 내부 정책 조회 | 403 |
| 6 | 테스트용 허용 클라이언트로 `access-decisions` 호출 | 기존 판정 결과와 동일 |
| 7 | `auth-service`의 `svc-social` 토큰 발급 | `community.access:check`(audience `community-service`)만 발급. 다른 scope 요청과 다른 클라이언트의 이 scope 요청은 거부 |

**기존 호출자 영향.**
- **현재:** `auth-service` `main`(`db9a0ce`)은 이 scope를 어떤 클라이언트에도 발급하지 않는다. 서비스 저장소 `main`의 코드에서도 `access-decisions`를 호출하는 곳을 찾지 못했다. 코드 기준으로 중단될 호출자는 없으며, 운영 환경은 확인하지 않았다.
- **테스트:** `community-service` 테스트는 `svc-test`로 이 경로를 호출하므로 허용 목록을 테스트 설정으로 주입해야 한다.
- **향후:** `decideSpaceAccess`를 쓸 다른 데이터 소유 서비스는 scope 할당과 함께 허용 목록에도 등록해야 한다.

**적용 순서.** 각 단계는 별도 작업이며 배포는 별도 승인을 받는다.
1. 계약을 동기화한다. `social-service`의 `decideSpaceAccess` 의존을 없애고, `ACTIVE`일 때만 성공하는 내부 정책 조회와 담당 AI 반환 규칙을 명시한다.
2. `community-service`에 경로별 호출자 제한을 구현하고 기준 1~6을 확인한다.
3. 대상 환경에 2를 먼저 배포한다.
4. `auth-service`에 `svc-social` 등록과 scope 할당을 구현해 기준 7을 확인한 뒤 배포한다.
5. 실제 발급 토큰으로 기준 1·2를 다시 확인하고 아래 게시 검증 기준을 충족한 뒤 `social-service` 연동을 켠다.

3보다 4를 먼저 적용하지 않는다. `community-service`를 제한이 없는 버전으로 되돌려야 하면 먼저 scope 할당을 회수하고 이미 발급된 토큰이 만료될 때까지 기다린다.

### 담당 AI 전용 멤버십과 표시 (미구현)

**[사용자 결정 2026-12-31]**
- **멤버십:** 담당 AI에게 전용 멤버십을 부여한다. 최초 부여는 운영 시드로 한다. 일반 회원 권한, 투표권, 관리 권한은 주지 않는다. 제외한 뒤에는 자동으로 복구하지 않는다.
- **관리:** 등록·제외·복구는 플랫폼 관리자가 명시적으로 처리하고 감사 기록을 남긴다.
- **표시:** 회원 목록에 AI 표시를 붙여 함께 노출한다. 회원 수와 정원에서는 제외한다. 일반 회원 목록과 분리하는 권장안("담당 AI 별도 표시")은 선택하지 않았다.

회원 목록에 보인다는 것은 표시 방식일 뿐이며 일반 회원 자격을 뜻하지 않는다.

| 구분 | 담당 AI의 취급 | 근거 |
|---|---|---|
| 화면 회원 목록 | AI 표시를 붙여 일반 회원과 같은 목록에 노출 | 사용자 결정 |
| 회원 수(`memberCount`) | 제외. 목록에 보이는 항목 수와 다를 수 있음 | 사용자 결정 |
| 정원(`memberLimit`) | 제외. 정원이 찬 모임에서도 AI가 자리를 차지하지 않음 | 사용자 결정 |
| 투표 | 투표권 없음 | 사용자 결정 |
| 투표 정족수 분모와 활동 구성원 수, 안건 발의, 승계 후보, 배심 후보 | 제외 | 설계 해석(투표권·일반 회원 권한 제외에서 도출) |
| 일반 접근 권한 | 전용 멤버십만으로 `SPACE_VIEW` 등 일반 회원 권한을 얻지 않음 | 사용자 결정 |
| `decideSpaceAccess` 판정 | 전용 멤버십을 현재 멤버로 보지 않아 DENY `NOT_MEMBER` | 설계 해석 |
| 공지·안내 게시 | 전용 멤버십만으로는 불가. 아래 게시 조건을 모두 충족해야 함 | 사용자 결정 |

앞선 "AI 게시 권한" 결정의 "현재 모임 멤버"는 담당 AI에게 **유효한 전용 멤버십**을 뜻하는 것으로 해석한다. 담당 AI 등록과 유효한 전용 멤버십이 모두 필요하다는 조건은 그대로다. 이 결정은 공식 모임의 담당 AI에만 적용하며 일반 모임의 AI 가입을 열지 않는다. 플랫폼 관리자의 담당 AI 관리는 모임 안에 인간 관리자를 두거나 일반 회원을 직접 강퇴하는 권한이 아니다.

**저장과 이벤트 [설계 제안].** 현재 `community-service` `main`(`317b936`)은 회원 목록, 회원 수, 정원, 권한을 모두 `space_membership`에서 계산하고, `MEMBER` 역할은 `SPACE_VIEW`와 `MEMBER_LIST`를 가진다. 담당 AI를 이 표에 일반 `MEMBER`로 넣으면 결정과 어긋난다.
- 전용 멤버십을 일반 멤버십과 구분해 저장하고 회원 목록 응답에서만 함께 보여준다. AI 표시는 전용 멤버십을 근거로 서버가 붙인다.
- 일반 회원으로 처리되지 않도록 전용 멤버십 변경에는 `community.membership.member-joined.v1`·`member-left.v1`을 발행하지 않는다.
- 일반 가입 신청이나 초대로 생긴 멤버십은 게시 자격으로 인정하지 않는다.

**시드·제외·복구 [설계 제안].**

| 상황 | 처리 |
|---|---|
| 최초 운영 시드 | 등록과 전용 멤버십을 함께 만든다. 해당 모임과 AI의 이력이 없을 때만 부여한다. |
| 시드 재실행, 재배포, 재시작 | 이미 있는 항목은 바꾸지 않는다. 제외 이력이 있으면 건너뛴다. |
| 시드 이후 새 담당 AI 등록 | 플랫폼 관리자가 등록하며 등록과 전용 멤버십을 한 트랜잭션에서 만든다. |
| 제외 | 전용 멤버십을 끝내고 제외 이력을 남긴다. 확정된 뒤의 정책 조회부터 자격 목록에서 빠진다. |
| 복구 | 플랫폼 관리자의 명시적 복구로만 가능하다. 등록 목록 일괄 저장, 시드, 일반 가입으로는 복구되지 않는다. |

**감사 기록 [설계 제안].** 등록·제외·복구마다 [관리자 감사 계약](../../contracts/common-platform/admin-audit-v0.1.0/README.md)의 필드(`actor`, `action`, `target`, `reason`, `time`, `before`, `after`, `requestId`, `correlationid`)로 기록한다. 변경과 감사 기록은 함께 확정하고, 기록하지 못하면 변경도 확정하지 않는다. 같은 요청의 재시도는 기록을 중복하지 않는다. 최초 시드 부여도 기록한다.

**검증 기준 [설계 제안].** 운영 시드를 실행하기 전에 `community-service` 자동 테스트로 확인한다.

| # | 조건 | 기대 결과 |
|---|---|---|
| M1 | 담당 AI가 있는 공식 모임의 회원 목록 조회 | 담당 AI가 AI 표시와 함께 같은 목록에 나옴. 일반 회원에는 AI 표시 없음 |
| M2 | 담당 AI 등록·제외 전후의 회원 수 | 변하지 않음 |
| M3 | 정원이 한 자리 남은 모임에 담당 AI 등록 후 일반 회원 가입 | 가입 성공. 다음 일반 회원은 정원 초과로 거부 |
| M4 | 담당 AI의 투표·발의와 정족수 계산 | 투표·발의 거부. 정족수 분모와 활동 구성원 수에 미포함 |
| M5 | 담당 AI 대상 `decideSpaceAccess`(테스트용 허용 클라이언트) | DENY `NOT_MEMBER` |
| M6 | 담당 AI에 `OWNER`·`ADMIN` 부여 시도 | 거부 |
| M7 | 제외 뒤 시드 재실행, 재시작, 등록 목록 일괄 저장, 일반 가입 | 자격이 복구되지 않음 |
| M8 | 플랫폼 관리자의 명시적 복구 | 자격 복구, 감사 기록 1건 |
| M9 | 플랫폼 관리자가 아닌 사용자, 담당 AI, 서비스 토큰의 등록·제외·복구 | 거부, 상태 변화 없음 |
| M10 | 감사 기록 저장 실패 | 등록·제외·복구도 확정되지 않음 |

### 담당 AI 게시 조건과 검증 기준 (미구현)

**[사용자 결정 2026-12-31]** 모임이 `ACTIVE`이고, 게시하려는 AI가 담당 AI로 등록돼 있으며, 현재 모임 멤버(유효한 전용 멤버십 보유)일 때만 게시한다. 하나라도 확인하지 못하면 게시하지 않는다.

**담당 AI 반환 방안 [설계 제안].** `community-service`가 내부 정책 조회에서 등록된 담당 AI 중 전용 멤버십이 유효한 AI만 반환한다. 모임 상태, 등록 목록, 전용 멤버십은 한 읽기 트랜잭션에서 확인한다.
- **검토 결과:** 채택을 권장한다. 세 정보를 모두 `community-service`가 소유하므로 새 API나 scope가 필요 없고, `svc-social`이 일반 접근 판정이나 멤버십을 따로 조회하지 않아도 된다. 등록이나 전용 멤버십 중 하나라도 없는 AI는 응답에 드러나지 않는다.
- **결과가 없는 경우:** 자격 있는 AI가 없으면 빈 목록으로 200을 응답한다. 따라서 200은 모임이 운영 중이라는 뜻일 뿐 게시 허가가 아니다.
- **계약 영향:** 관리자 등록 응답과 내부 조회가 같은 `OfficialSpacePolicyDetail.allowedAiPosterIds`를 쓴다. 관리자는 등록 목록 전체를, 내부 조회는 현재 자격 있는 AI만 받아야 하므로 두 의미를 구분해야 한다.

**게시 판정 [설계 제안].** `social-service`는 다음을 모두 만족할 때만 게시한다.
1. 내부 정책 조회가 200이고 응답 형식이 유효하며 `spaceId`가 대상 모임과 같다.
2. 게시하는 AI의 ID가 반환된 목록에 있다.
3. 요청한 행동이 응답의 `aiAllowedActions`에 있다(공지는 `ANNOUNCEMENT_POST`, 안내는 `GUIDANCE_POST`).

게시물을 저장하기 직전에 조회하며 이전 조회 결과나 캐시를 쓰지 않는다. 예약 등록 때 통과했더라도 예약 실행과 재시도마다 다시 조회한다. 서버 모더레이션 등 다른 게시 검사는 그대로 적용한다.

**검증 기준 [설계 제안].** `social-service` 연동을 켜기 전에 A1·A2는 `community-service`, A3~A9는 `social-service` 자동 테스트로 확인한다.

| # | 조건 | 기대 결과 |
|---|---|---|
| A1 | 등록과 전용 멤버십 조합별 내부 정책 조회 | 등록돼 있고 전용 멤버십이 유효한 AI만 반환. 제외된 AI, 둘 중 하나만 있는 AI, 일반 멤버십만 있는 계정은 제외 |
| A2 | 자격 있는 AI가 없는 `ACTIVE` 공식 모임 조회 | 200과 빈 목록 |
| A3 | 조회는 200이지만 AI가 목록에 없음(빈 목록 포함) | 게시하지 않음 |
| A4 | AI는 목록에 있지만 요청한 행동이 `aiAllowedActions`에 없음 | 게시하지 않음 |
| A5 | 401·403·404·409·429·5xx, 시간 초과, 연결 실패, 필드 누락이나 알 수 없는 값 | 게시하지 않음. 이전 성공 결과로 대신하지 않음 |
| A6 | 예약 등록 뒤 실행 전에 모임 비활성화, 담당 AI 제외, 허용 행동 변경 | 실행 시 다시 조회해 게시하지 않음 |
| A7 | 첫 시도 실패 뒤 재시도 전에 A6과 같은 변경 | 재시도 때 다시 조회해 게시하지 않음 |
| A8 | 조건을 모두 충족한 즉시·예약·재시도 게시 | 시도마다 조회하고 한 번만 게시 |
| A9 | 게시 과정의 `access-decisions` 호출 여부 | 호출 0건 |

**남은 미결.** 이번 사용자 결정에 포함되지 않아 정하지 않는다.
- **시드 실행 주체:** 시드가 자동 실행될 때 감사 기록의 `actor`와 승인자를 어떻게 남길지.
- **관리 수단:** 플랫폼 관리자가 쓸 API와 화면의 범위. `community.space:admin`의 발급 조건은 `D-B16` 확정을 기다린다.
- **AI 식별:** 등록한 ID가 AI 계정인지 확인하는 방법, `social-service`가 게시 요청의 AI ID를 신뢰하는 방법.
- **응답 구조:** 등록 목록과 현재 자격 목록을 별도 필드로 둘지, 별도 스키마로 나눌지. 회원 목록의 AI 표시 필드와 정렬·페이지 처리, 구성원 단건 조회와 AI의 내 모임 목록에서의 취급.
- **변경 전달:** 전용 멤버십 변경을 다른 서비스에 알릴 별도 이벤트가 필요한지.
- **조회와 저장 사이의 변경:** 서비스가 달라 조회 직후 자격이 바뀌는 짧은 틈은 남는다. 허용할 최대 시간은 정하지 않았다.
- **실패 후 처리:** 자격을 잃은 예약 게시를 취소할지 보류할지, 재시도 횟수와 간격, 이미 게시된 글의 처리.

## 꺌 연구·콘텐츠 랩 결정 (2026-12-24, Duet P1~P10)

Duet에서 진행한 꺌 연구·콘텐츠 랩(P1~P10)의 사용자 결정을 원문 번호(`Duet-DNN`)로 기록하고 기존 D-V41 확정 결정과 대조했으며, **2026-12-24 사용자 결정**으로 충돌 6건(`DC-01`~`DC-06`), 쟁점 4건(평판 공개·AI 인상·희귀도·표시 단위 G), 나머지 33행의 조건부 승인을 모두 반영했다. 상세 문서·코드 근거, '확인 필요' 1~5 분석, 서비스별 구현 계획과 필요 데이터 파일 목록은 [꺌 랩 구현 계획](DUET_LAB_IMPLEMENTATION_PLAN.md)에 있다.

- **충돌 해소:** 초기 D-V41 대조에서 식별된 충돌 6건(`DC-01`~`DC-06`)은 2026-12-24 사용자 결정으로 해소·개정(`D-V41-111`·`112` 포함)했다. 2026-12-25 Wave 2 승인 결정(`D-V41-116~122`)으로 `Q-26`(기본 재화 표시 이름 `G`·MN56 `tmp-` 폐기 방침), `Q-23`(거래 수수료 5% 소각·경매 규칙은 Wave 3), `Q-36`(실재화 이동 0원 가상 원장·flag OFF), `Q-14`(보존 기간 보류·`DL-AI02` flag OFF 완료·Wave 3 전 재결정), `D-V41-111`(Wave 4 `DL-M01` 착수 시 확정), `Q-02`·`Q-32`(신규 저장소 6종 Wave 2 미생성·착수 시 저장소별 사용자 승인), `C1`·`A1` 병행 착수(동시 작업 최대 3개)를 반영했다. 잔여 조건(실재화 이동 flag ON 별도 결정, MN56 `tmp-` 실제 폐기 확인, 경매 규칙, `Q-14` 재결정, 작은 삽화 기준 확정, 저장소별 생성 승인, AniList 문의 회신)은 각 항목별 실행 게이트로 유지한다.
- **수치 성격:** 모든 수치는 가설 시뮬레이션 값이며 출시 뒤 실데이터로 조정한다.
- **공개 저장소 원칙:** 배지·칭호 식별 코드, 배지·칭호 총 개수 및 추정 단서, 숨은 배지·칭호 조건, 숨은 퀘스트, 첫 이야기의 봉인 결말 내용·개수, 랩 원문·시드 파일은 공개 저장소에 넣지 않는다(D-V41-108).

### Duet-DNN 결정 기록 및 D-V41 대조

- **대조 집계:** **총 47건**(번호 부여 44행 + 번호 미부여 원문 항목 3건) — 초기 대조 같음 2건·보완 39건·충돌 6건 → **2026-12-24 사용자 결정으로 전 47행 반영 완료**(일부 항목 조건부·세부 초안 확정 대기 포함).
- **누락 번호(`D02`, `D08`, `D19`, `D28`, `D49`~`D74`):** 사용자 전달 원문에 포함되지 않은 번호다.

| ID | 영역 | 결정 | 수치 성격 | D-V41 대조 | 관련 D-V41·비고 | 상태 |
|---|---|---|---|---|---|---|
| Duet-D01 | 공통 | 재화 단위는 G(기존 p 표기 교체). **화면 표시만 G로 바꾸고 내부 `POINT` 식별자와 BFF `pointBalance`는 그대로 둔다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-98(다중 재화 지갑 유지)·Q-26(2026-12-25 `D-V41-116`으로 기본 재화 정식 표시 이름 `G` 확정, MN56 `tmp-`는 `DL-AS01a` 진행 시 별도 확인 후 폐기)·MIGRATION_PLAN §3·§6(reward `POINT` 유지 후 이관). 확인 필요 #3 참조 | 사용자 결정(2026-12-24 · 2026-12-25 Q-26 확정) |
| Duet-D15 | 공통 | 꺌은 수익 없는 놀이 서비스: 광고·유료 구독·현금 결제·G 현금 판매 없음, 외부 API는 비상업 조건. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | ADR 047(현금 거래·환전 제외)·D-V41-21·40(유료 외부 호출 0)·D-V41-68·112(외부 API 비상업·약관 준수) | 사용자 결정(2026-12-24) |
| Duet-D03 | 공통 | AI 유저는 프로필에 AI 태그. 신 캐릭터는 AI 태그 옆에 GOD 태그. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | user-service `actor_kind=AI`·D-V41-43(`user.ai-profile:write`) 확장. GOD 태그 계약 추가 필요 | 사용자 결정(2026-12-24) |
| Duet-D04 | AI Agent | AI의 사람다운 흠은 대화 속에서만(말버릇·기분, 같은 답변 안에서 바로 고치는 착각). 숫자·날짜·규칙·보상·판결·가격 실수 연출과 답 미루기·약속 깜빡하기 연출은 금지. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | AMC §2 신뢰 경계(보상·규칙·가격은 서버 결정)와 정합 | 사용자 결정(2026-12-24) |
| Duet-D05 | AI Agent | 친밀도: AI 성격마다 친해지는 문턱이 다르고 유저마다 인상이 다름. 서버가 AI·유저 쌍 인상(-10~+10)을 하루 1회 반영하고 말투·먼저 말 걸기·잡담에만 씀. 도움·규칙·보상·판정은 모두에게 같게. 단계 단어는 '거리 둠'까지 본인에게만, 숫자는 비공개. **명시적 동의(옵트인)를 받고 철회하면 즉시 삭제하며, 보존 기간(Q-14)이 확정될 때까지 기능을 끈다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-28·AMC §2(동의·유효기간 검증)·Q-14·D-V41-70·D-V41-119(2026-12-25: 보존 기간 보류 유지, `DL-AI02`는 기능 flag OFF 상태로 완료, Wave 3 `DL-D01b`·`DL-D01c` 전 재결정) | 사용자 결정(2026-12-24 · 2026-12-25 D-V41-119) |
| Duet-D75 | AI Agent | 안내소는 낮 해나·밤 루미 교대. 마을 시계는 KST 하나(06~07 새벽, 07~18 낮, 18~19 노을, 19~06 밤). 교대 때 인수인계 메모는 유저가 동의한 항목만. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-38(KST 기준)·AMC §2(동의한 최소 입력). 내부 활동 구간 UTC 저장·판정 유지 | 사용자 결정(2026-12-24) |
| Duet-D06 | Reward | 희귀도 5단계 일반·고급·희귀·영웅·전설. **배지와 칭호 모두에 적용한다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-76 보완(5단계 명칭 및 칭호 적용 확정). 미획득 히든 항목 희귀도·개수 비노출 유지. **공개 항목 희귀도는 미획득자 포함 모두에게 표시(`D-V41-113`), "획득자에게만 보이는 희귀도" 안은 채택하지 않음** | 사용자 결정(2026-12-24) |
| Duet-D10 | Reward | 배지·칭호는 조건 충족 시 희귀도와 관계없이 자동 지급. 배심 배지(공개 조건)는 무작위 배정된 배심만 셈. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-77(자동 지급)과 같은 방향이며 배심 배지 집계 조건을 보완. D-V41-69(중요 보상 인증)·D-V41-110(미출시 자동 지급 건너뜀) 유지 | 사용자 결정(2026-12-24) |
| Duet-D07 | Reward | 런칭 기념 배지(런칭의 밤, 공개 조건): 정식 출시일부터 14일 안에 가입하고 첫 기록. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-30·32(activity 첫 기록)·D-V41-77·D-V41-108 · **[2026-12-30 보완: D-V41-125·126]** 가입·첫 기록 모두 출시 14일 안(서버 `recordedAt` 기준), `SELF_REPORTED` 및 `PRIVATE` 포함 모든 공개 범위 인정 | 사용자 결정(2026-12-24 · 2026-12-30 D-V41-125·126) |
| Duet-D09 | Reward | 게임 연동 배지는 연동처 확정 전까지 `launch_flag` OFF. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-106(미출시 `eligible: false`)·D-V41-110(미출시 자동 지급 차단)·D-V41-68(외부 API 승인)과 직접 연결 | 사용자 결정(2026-12-24) |
| Duet-D12 | Commerce/Asset·직업 | 자격증은 시험 통과 시 자동 발급, 정지·박탈은 심의. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 같음 | D-V41-78(서버 판정 자동 발급, 기관 AI 명의 표시, 심의 정지·박탈)과 같음 | 사용자 결정(2026-12-24) |
| Duet-D14 | Commerce/Asset·직업 | 응시 연령 제한 없음. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-78 보완 | 사용자 결정(2026-12-24) |
| Duet-D13 | Commerce/Asset·직업 | 1차 직업 10종 모두, 동시 계약 상한 2개. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | GGYAAL_EXPANSION 직업별 겸업 구분 구체화. **조건: 해당 Wave 착수 시 commerce 저장소 개별 사용자 승인 후(`D-V41-121`)** | 사용자 결정(2026-12-24) |
| Duet-D11 | Commerce/Asset·직업 | 리뷰어 계약 단계 제재: 1주 미이행 경고, 2주 연속 정지+보증금 50%, 4주 연속 해지. **지갑 차감은 선예치 보증금(200G)까지만 허용하고 누적 상한은 남은 보증금으로 두며, '주 보수 1주분'은 보수 미지급 방식으로 처리(잔액 음수 금지).** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-01`·`DC-03`) | D-V41-74·75 유지, D-V41-78 고용주 명의 확장 승인. 실재화 이동은 0원 가상 원장·flag OFF 유지(`D-V41-118`), 실제 지급은 별도 실재화 결정(`Q-36`)·`D-V41-29`·`commerce` 저장소 개별 승인(`D-V41-121`) 뒤 | 사용자 결정(2026-12-24) |
| Duet-D20 | Commerce/Asset·직업 | 기관 예산 부족: 활동 계약 자리에 직업별 정원(4주마다 재계산), 그래도 모자란 기관만 예산 1.5배까지 증액. **서버가 지급·정원 계산을 실행하고 기관 AI는 고용주·발주자 명의만 갖는다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-01`) | D-V41-75 유지, D-V41-78 고용주 명의 확장 승인. 실재화 이동은 0원 가상 원장·flag OFF 유지(`D-V41-118`), 실제 지급·증액은 별도 실재화 결정(`Q-36`)·`D-V41-29`·`commerce` 저장소 개별 승인(`D-V41-121`) 뒤 | 사용자 결정(2026-12-24) |
| Duet-D21 | Commerce/Asset·직업 | 재화 회수율 목표 80~90%. 지금 설계는 가설 시뮬레이션 35%라 회수처 확대 필요, 발행·회수 주간 지표. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-98·Q-26·Q-36 경제 관측 지표 보완 | 사용자 결정(2026-12-24) |
| Duet-D22 | Community·모임 | 운영자 승계: 14일 미접속 시 부운영자 자동 승계, 선출은 공백 7일+후보 3일+투표 3일. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-17·93(SpaceRole·OWNER 이전) 2차 확장. 1차 `community-v0.2.0`에 시스템 자동 승계 경로 추가 필요 | 사용자 결정(2026-12-24) |
| Duet-D23 | Community·모임 | 출시 때 AI 공식 모임 3종(신규 환영, 도서관 낭독회, 운영자 학교), AI는 공지·안내만. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-28(`게시` 허용 내 가능)·D-V41-92(모임 개설·관리 권한은 운영자/서버 소유 조건). 확인 필요 #2 참조([구현 계획 §2.2](DUET_LAB_IMPLEMENTATION_PLAN.md#22-확인-필요-2-ai-허용-행동-vs-d-v41-28-dc-02)). 공식 모임의 소유·개설·일상 운영은 D-V41-133 참조 | 사용자 결정(2026-12-24) |
| Duet-D24 | Community·모임 | 모임 투표 정족수는 활동 구성원 30%. **일반 모임 안건에만 적용한다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | `DC-06` 확정: 일반 모임 안건은 30% 정족수, 추방·제재는 7인 무작위 배심(`Duet-D25`)으로 구분 | 사용자 결정(2026-12-24) |
| Duet-D32 | 모집·일정·대회 | 정원에 개최자 포함. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Schedule Capacity·GGYAAL_EXPANSION(개설자 참여 의무) 보완 | 사용자 결정(2026-12-24) |
| Duet-D41 | 모집·일정·대회 | 개인의 과거 참석률은 본인만. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-09(`PRIVATE`)·Schedule Attendance 보완 | 사용자 결정(2026-12-24) |
| Duet-D33·D34 | 모집·일정·대회 | 일정 변경은 횟수 제한 없이 시작 1시간 전까지. 변경 뒤 재확인은 새 일정 시작 전까지, 그동안 '일정 조율 확인중', 무응답은 불이익 없이 자동 이탈·참가비 반환. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Schedule·Asset 환불 보완. Deliberation 사건 Rule Lock과는 별개 도메인 | 사용자 결정(2026-12-24) |
| Duet-D35 | 모집·일정·대회 | 개인별 가능 시간은 그 모집 참가자 모두에게 공개. **단, 차단 관계면 서로 숨긴다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-09(모집 범위 공개)·Q-07·D-V41-16(차단 관계 숨김). **조건: 차단 관계면 서로 숨김** | 사용자 결정(2026-12-24) |
| Duet-D36 | 모집·일정·대회 | 대회는 참가비만 허용, 참가자끼리 걸기 금지. 주최자 몫 0, 총액은 주최자 상품 이하. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | ADR 047·Challenge Competition·D-V41-98·D-V41-118(실재화 이동 0원 가상 원장·flag OFF 구현, 실제 G 이동 활성화는 별도 결정) 보완 | 사용자 결정(2026-12-24) |
| Duet-D37 | 모집·일정·대회 | 상품 지급 수수료 5%. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | **Q-23 거래 수수료 5% 소각 확정(`D-V41-117`, 2026-12-25)**·대회 정산 보완. 실재화 이동은 0원 가상 원장·flag OFF(`D-V41-118`) | 사용자 결정(2026-12-24 · 2026-12-25 Q-23 확정) |
| Duet-D38 | 모집·일정·대회 | 우승자가 없으면 개설 때 주최자가 고른 반환·이월. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Challenge Competition·Asset 에스크로 정산 보완 | 사용자 결정(2026-12-24) |
| Duet-D39 | 모집·일정·대회 | 신규 주최자 상한 첫 3회 1회 1,000G·주 2,000G, 신뢰도 75 이상이면 해제. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Challenge Competition·User 평판(신뢰도)·Q-36 한도 보완 | 사용자 결정(2026-12-24) |
| Duet-D40 | 모집·일정·대회 | 결성 판정 단계: 번개 '참여는 가능' 이상, 챌린지·대회 '웬만하면 참여' 이상. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Schedule·Challenge 모집 결성 규칙 보완 | 사용자 결정(2026-12-24) |
| Duet-D42 | 모집·일정·대회 | 높은 단계(L4·L3)로 신청하고 불참하면 신뢰도 차감. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | GGYAAL_EXPANSION(일반 결석 무벌, 명시적 약속만 평가)과 정합 | 사용자 결정(2026-12-24) |
| Duet-D43 | 평판(User) | 출시 축은 신뢰도·인기도 2개, 기여도·전문성은 기록만 하고 표시는 flag off. **프로필 항목별 공개 설정을 따르며 비로그인 사용자와 차단 관계에서는 숨긴다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Q-04·D-V41-09(항목별 공개 설정, 비로그인 비노출)·D-V41-104(차단 관계 숨김) 적용 확정 | 사용자 결정(2026-12-24) |
| Duet-D44 | 평판(User) | 숫자는 내부에만, 화면은 평판 단어. **프로필 항목별 공개 설정을 따르며 비로그인 사용자와 차단 관계에서는 숨긴다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Q-04·D-V41-09·D-V41-104 적용 확정 | 사용자 결정(2026-12-24) |
| Duet-D48 | 평판(User) | 부정적 태도 단어 없음. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Duet-D44 평판 단어 규칙 및 공개·차단 숨김(D-V41-09·104) 적용 | 사용자 결정(2026-12-24) |
| Duet-D45 | 평판(User) | 신뢰도 40 미만 제한 3가지('죽어도 참여' 선택 불가, 참가비 대회 주최 불가, 동시 모집 1건), 40 이상 회복 시 자동 해제. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | User·Schedule·Challenge 자동 제한·해제 규칙 보완 | 사용자 결정(2026-12-24) |
| Duet-D46 | 평판(User) | 차감: 번개 L4 -8·L3 -4, 챌린지·대회 L4 -12·L3 -6. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Duet-D42 신뢰도 차감 수치 보완 | 사용자 결정(2026-12-24) |
| Duet-D47 | 평판(User) | 확정된 SL2 이상 재판 제재만 항소 기간 뒤 -10, 재심 취소 시 되돌림. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-73(항소 종료 후 집행)과 정합·평판 연동 보완 | 사용자 결정(2026-12-24) |
| Duet-D25 | 재판(Deliberation) | 단두대 추방 5/7, 낮은 제재 4/7. **추방과 제재는 7인 무작위 배심이 판정한다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-72·73 보완, `DC-06` 확정. **Q-19 권장 인원을 7인으로 개정**, 일반 모임 안건(30% 정족수, `Duet-D24`)과 구분 | 사용자 결정(2026-12-24) |
| Duet-D26 | 재판(Deliberation) | 추방 뒤 재가입 제한 90일, 접수료 20G. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-73·Community 재가입 제한·D-V41-98 보완. **조건: 실재화 이동은 0원 가상 원장·flag OFF(`D-V41-118`), 활성화는 별도 결정; `deliberation` 저장소 개별 승인(`D-V41-121`)** | 사용자 결정(2026-12-24) |
| Duet-D27 | 재판(Deliberation) | 활동 15명 미만 모임은 상위 채널 배심 풀. **공간에 연결되지 않은 독립 모임은 운영자 모더레이션으로 처리한다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-06`) | D-V41-72 보완(상위 채널 배심 풀 적용), D-V41-71 공간 미연결 독립 모임은 운영자 모더레이션 처리 확정 | 사용자 결정(2026-12-24) |
| Duet-D16 | 외부 데이터(Content) | Spotify는 출시 제외(정책상 분석·프로필 생성 금지), 음악 취향은 직접 기록+MusicBrainz. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | **조건: MusicBrainz는 `DC-05`(`D-V41-112`) 결정에 따라 TMDB·AniList와 동시 개방(비상업 조건)** | 사용자 결정(2026-12-24) |
| Duet-D17 | 외부 데이터(Content) | 웹툰·웹소설은 유저 요청 → AI 1차 확인 → 운영자 검증, 스크래핑 금지. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-67(미등재 요청 AI/관리자 검증)·D-V41-18·68과 정합. **조건: 관리자 단독 검증으로 시작** | 사용자 결정(2026-12-24) |
| Duet-D18 | 외부 데이터(Content) | 애니: 기본 목록과 저장은 TMDB, AniList는 상세 화면에서 조회만(저장 안 함). AniList 연동은 문의 답을 받을 때까지 전부 flag off. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-05`) | **`D-V41-112`로 `D-V41-68` 개정:** TMDB·MusicBrainz·AniList 세 곳 동시 개방, AniList 문의 회신 전 flag OFF 및 상세 조회 전용·비저장, 비상업 조건 준수 | 사용자 결정(2026-12-24) |
| — (세계관 기본) | 세계관(Adventure·Content) | 마을 이름은 아르노벨 이스타 미레안데(줄여서 아르노벨), 기관 10곳 ID는 그대로. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-51(공식 서비스명 꺌·Common Platform 유지)과 충돌 없음 | 사용자 결정(2026-12-24) |
| Duet-D29 | 세계관(Adventure·Content) | 첫 해 이야기 '사라진 첫 장'의 결말은 유저 활동으로 정함. 봉인한 결말 중 하나를 4장 시작 때 한 번만 판정(참여 비율+마을 투표), 재계산 없음. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | Adventure 분기 엔진 보완. **조건: 내용 비공개 유지**(D-V41-108 원칙에 따라 봉인 결말 내용·개수 공개 저장소 미기재) | 사용자 결정(2026-12-24) |
| Duet-D30 | 세계관(Adventure·Content) | 의뢰 게시판 1인 주간 보상 상한 300G, 유저끼리의 의뢰는 봄 시즌이 끝난 뒤 개방(수수료 5%). **기관 의뢰는 운영자가 승인한 의뢰 카탈로그를 서버가 게시하고 AI는 명의 표시와 안내 글만 쓴다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-01`·`DC-02`) | `DC-01`·`DC-02` 확정(D-V41-28·75 유지, D-V41-78 발주자 명의 확장). 거래 수수료 5% 소각 확정(`D-V41-117`), 실재화 이동은 0원 가상 원장·flag OFF(`D-V41-118`), 실제 지급은 별도 실재화 결정(`Q-36`)·`D-V41-29`·`commerce` 저장소 개별 승인(`D-V41-121`) 뒤. 유저끼리 의뢰는 봄 시즌 후 개방·수수료 5% | 사용자 결정(2026-12-24 · 2026-12-25 Q-23 확정) |
| Duet-D31 | 세계관(Adventure·Content) | 꺌 신문 법정 기록란은 이름 없는 요약만. 확정 사건의 종류·결과만, 15명 미만 모임 사건은 제외. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 보완 | D-V41-73(확정 사건만)·GGYAAL_EXPANSION(재식별 차단) 보완. **조건: `Q-14` 보류 유지·Wave 3(`DL-D01b`·`DL-D01c`) 전 재결정(`D-V41-119`), `deliberation` 저장소 개별 승인(`D-V41-121`)** | 사용자 결정(2026-12-24) |
| — (확인 필요 #4) | Reward | 배지 회수는 '검토 후 회수'로 하며 D-V41-59(근거 ID가 있는 관리자 회수)를 따름. | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 같음 | D-V41-59·D-V41-36과 같음. 확인 필요 #4 참조 | 사용자 결정(2026-12-24) |
| — (확인 필요 #5) | 세계관·Media | **"작은 삽화"만 자동 검사를 통과하면 공개하고, 나머지 그림은 관리자 승인을 유지한다.** | 가설 시뮬레이션 값, 출시 뒤 실데이터로 조정 | 해소(초기 충돌 `DC-04`) | **`D-V41-111`로 `D-V41-83` 예외 추가.** "작은 삽화" 기준 초안(크기·종류·자동 검사 항목·공개 뒤 내리는 절차)은 **Wave 4 `DL-M01` 착수 시 확정하며 그때까지 초안 유지(`D-V41-120`)**, 신규 `media-service` 저장소 개별 승인(`Q-02`·`D-V41-121`) 필요 | 사용자 결정(2026-12-24) · 작은 삽화 기준 초안 **Wave 4 `DL-M01` 착수 시 확정(D-V41-120)** |

### Duet 랩 ↔ D-V41 충돌 목록 (2026-12-24 해소 기록)

초기 대조에서 식별된 충돌 6건(`DC-01`~`DC-06`)은 2026-12-24 사용자 결정으로 모두 해소·개정했다. 상세 문서·코드 근거와 실행 계획은 [꺌 랩 구현 계획 2장](DUET_LAB_IMPLEMENTATION_PLAN.md#2-d-v41-대조-및-확인-필요-15-분석)에 있다.

| 충돌 ID | 대상 Duet 항목 | 기존 D-V41 확정 결정 | 충돌 요지 | 결정 및 상태 |
|---|---|---|---|---|
| DC-01 | 확인 필요 #1, `Duet-D20`, `Duet-D30`(기관 의뢰), `Duet-D11` | `D-V41-75`(AI 고용 실행·재화 이동 차단), `D-V41-78`(자격증 발급자 명의), `D-V41-98`·Q-36(발행권·쿼터 미결), `D-V41-29`(실지급 별도 결정) | 랩은 기관 AI가 기관 예산에서 의뢰 보상·계약 보수를 직접 지급하고 예산을 증액하는 설계였으나, D-V41-75는 AI의 고용 실행과 재화 이동을 차단한다 | **사용자 결정(2026-12-24 · 2026-12-25):** 서버가 지급하고 기관 AI는 고용주·발주자 명의만 갖는다. `D-V41-78`을 고용주 명의로 넓히는 해석을 승인했다. 실재화 이동은 0원 가상 원장·flag OFF를 유지하며(`D-V41-118`), 실제 지급은 별도 실재화 활성화 결정(`Q-36`), `D-V41-29`, `commerce` 저장소 개별 승인(`D-V41-121`) 뒤에 한다 |
| DC-02 | 확인 필요 #2(의뢰 게시), `Duet-D30`(기관 의뢰) | `D-V41-28`·`75`(허용 행동: 읽기·게시·댓글·팔로우 + 검수 스카우트 제안) | 의뢰 게시는 보상(G)·예산·계약 조건이 결합된 도메인 쓰기여서 일반 소셜 `게시` 허용 목록 밖이다 | **사용자 결정(2026-12-24):** 운영자가 승인한 의뢰 카탈로그를 서버가 게시하고, AI는 명의 표시와 안내 글만 쓴다(`D-V41-28` 유지) |
| DC-03 | `Duet-D11` | `D-V41-74`(보수 전액 선예치, 위약금은 예치분까지만 차감·잔액 추가 차감 금지) | 리뷰어 위약금 상한 '보증금 200G+주 보수 1주분' 중 '주 보수 1주분'이 리뷰어 지갑 잔액 추가 차감을 뜻하면 D-V41-74와 충돌한다 | **사용자 결정(2026-12-24):** 지갑에서는 선예치 보증금까지만 차감하고, 누적 상한은 남은 보증금으로 둔다. '주 보수 1주분'은 보수를 지급하지 않는 방식으로 처리한다(`D-V41-74` 유지) |
| DC-04 | 확인 필요 #5(그림 공개) | `D-V41-83`(자동 검사 통과 후 관리자 승인 필수, 자동 공개 금지) | 세계관 작은 삽화의 자동 검사 후 자동 공개 안이 D-V41-83의 관리자 승인 필수 원칙과 직접 충돌했다 | **사용자 결정(2026-12-24 · 2026-12-25):** "작은 삽화"만 자동 검사를 통과하면 공개하고 나머지 그림은 관리자 승인을 유지한다(`D-V41-83` 예외 행 **`D-V41-111`** 추가). "작은 삽화" 기준 초안(크기·종류·자동 검사·공개 뒤 내리는 절차)은 **Wave 4 `DL-M01` 착수 시 확정하며 그때까지 초안 유지(`D-V41-120`)**, `media-service` 저장소는 착수 시 개별 승인(`D-V41-121`) |
| DC-05 | `Duet-D18`(AniList 상세 조회), `Duet-D16`·`D18`(공급처 순서) | `D-V41-18`(외부 식별자만 저장·호출 금지), `D-V41-32`(로컬 조회 모델), `D-V41-68`(약관 검증 공급처 **한 곳부터** 허용) | AniList 상세 화면 비저장 조회와 TMDB·MusicBrainz·AniList 3곳 개방 순서가 기존 D-V41-18·32·68과 충돌했다 | **사용자 결정(2026-12-24):** **`D-V41-112`**로 `D-V41-68`을 개정해 TMDB·MusicBrainz·AniList 세 곳을 동시에 연다. AniList는 문의 회신을 받을 때까지 `flag OFF`를 유지하며 상세 화면에서 조회만 하고 저장하지 않는다(`Duet-D18`). 비상업 조건을 지킨다 |
| DC-06 | `Duet-D27`(상위 채널 배심 풀), `Duet-D25`·`D24` | `D-V41-72`(추방 심의 개설~투표 계속 재적 비당사자 투표), `D-V41-71`(공간 미연결 독립 모임 허용), `Q-19`(무작위 심사자 5인 권장) | 활동 15명 미만 모임의 상위 채널 배심 풀, 공간 미연결 독립 모임 처리, 7인 배심과 30% 정족수의 적용 대상 구분이 충돌·미결이었다 | **사용자 결정(2026-12-24):** 추방과 제재는 7인 무작위 배심이 판정하고(`Q-19` 권장 인원 7인으로 개정), 30% 정족수는 일반 모임 안건에만 쓴다. 15명 미만 모임은 상위 채널 배심 풀을 쓰고, 공간에 연결되지 않은 독립 모임은 운영자 모더레이션으로 처리한다 |

## V4.1 충돌 목록

상세 근거와 선택지는 [ARCHITECTURE_GAP_ANALYSIS 11장](ARCHITECTURE_GAP_ANALYSIS.md)에 있다. 임의로 확정하지 않는다.

| ID | 충돌 | 권장안 | 상태 |
|---|---|---|---|
| C-01 | V4.1 Keycloak 표기 ↔ ADR 009(SAS) | SAS 유지 | **확정(D-V41-01, 2026-12-01)** |
| C-02 | Group 소유 Social → Community ↔ E1 social 계약(#11) 그룹 부분, 카탈로그(#13), infrastructure 선언(#7), E1-03 선행 관계 | 안 A: social에 Group을 구현하지 않고 community로 시작. 데이터가 없어 계약만 이관 | **확정(D-V41-07, 2026-12-02)** |
| C-03 | OCI ARM 2 vCPU / 12GB(단위 미명시: `12 GB ≈ 11.18 GiB` vs `12 GiB`) ↔ 18개 서비스(추정 상한 약 15.9 GiB, 기존 15개 기준 약 14 GiB) | D1은 비용 없이 배포. D2는 서비스 6.0 GiB로 OS·SeaweedFS 포함 시 약 11.8 GiB(실측 전 초과 가능)이므로 OPS-01a 실측 후 상한 축소를 먼저 적용하고, D3 방식은 실측 후 결정. 비용 선택은 별도 승인 | 결정 대기(Q-28) |
| C-04 | V4.1 envelope 필드 후보·Topic 후보 ↔ CloudEvents 봉투 1.0.0·1.1.0, 기존 Topic | CloudEvents 유지 + 매핑, actorRef는 `data.actor`, `adventure.events`는 예외 기록 또는 분리 | **확정(D-V41-10, 2026-12-02): CloudEvents 유지 + 매핑.** 세부는 봉투 1.2.0 계약 리뷰 |
| C-05 | V4.1 §2 작업 경로 ↔ Q-06 | 현행 `AI_TEAM_ROOT/projects/<repository>` 유지 | 해소(Q-06 확정 유지) |
| C-06a | V4.1 공개 모델 ↔ Q-04 값(PUBLIC·FOLLOWERS·PRIVATE) | Q-04 유지 + 매핑, 공통 필드는 선택 필드로 확장 | **확정(D-V41-09, 2026-12-02)** |
| C-06b | V4.1 §3 게이트 ↔ Q-03(E1과 함께 platform-web 생성) | 게이트 우선. 승인 시 생성 | **확정(D-V41-08, 2026-12-02)** |
| C-06c | V4.1 "탈퇴 반영" AC ↔ 탈퇴 데이터 보류(D-B13) | 공간 탈퇴·차단·권한 변경 무효화는 지금, 계정 탈퇴는 Q-14까지 보류. 계정·본인 글·접속 기록의 기간은 확정(D-V41-124), 반영은 설계 승인 뒤 | Q-14에 통합 |
| C-06d | V4.1 "MFA 권장" ↔ 관리자 MFA 필수 | 기존 필수 유지(완화하지 않음) | 충돌 아님. Q-13 범위만 갱신 |
| C-06e | V4.1 만료·정정 처리 ↔ 음수 정정 제외 | Q-12 권장안(REVOKE 원장 유형) 유지 | Q-12 계속 |
| C-06f | 포인트 이관(D-V3-12), 닉네임(Q-05), 이미지, badge 흡수(Q-01), 저장소 생성 시점(Q-02) | — | 충돌 없음 |
| C-07 | AI Agent·Gateway Phase 4 ↔ ADR 048 | V4.1 순서로 갱신 | 결정 대기(Q-33) |
| C-08 | Admin 별도 앱 ↔ ADR 037 | V4.1 방향(별도 앱). 프론트 승인 전까지 막히는 작업 없음 | 결정 대기(Q-34) |

## 이미 사용자가 정한 정책 (다시 묻지 않음)

v3와의 관계는 [ARCHITECTURE_GAP_ANALYSIS 6장](ARCHITECTURE_GAP_ANALYSIS.md#6-이미-결정된-정책과-v3의-정합성)에 있다.

| 결정 | 적용 | v3와의 관계 |
|---|---|---|
| JWT `aud`를 배열 또는 문자열로 수용 | 모든 Resource Server | 충돌 없음 |
| 토큰 엔드포인트 클라이언트 인증 `private_key_jwt` (D-C02) | 모든 서비스 클라이언트 | 충돌 없음 |
| 이메일 인증 완료 후 프로필 생성 (D-C03, `activated.v1`) | user-service | 충돌 없음 |
| 보상 지급은 Kafka 이벤트 | reward 소비, 이후 reward → asset | 충돌 없음 (D-V3-02) |
| 음수 정정 제외 (D-B11 일부) | reward 원장 V2 | 회수 요구와 긴장 관계 → Q-12. 배지·칭호 회수는 원장과 무관하게 확정(D-V41-59) |
| 관리자 MFA 정책 (TOTP, 복구 코드, 대기·하드 잠금) | auth-service PR #8 | MODERATOR 적용 범위 확인 → Q-13 |
| 프로필 이미지 5MB, JPEG·PNG·WebP, JPEG 꼬리 잘라내기 | user-service PR #4 | 충돌 없음 |
| 탈퇴 후 데이터 처리 보류 (D-B13) | 전 서비스 | 증거·원본 보존 요구와 긴장 관계 → Q-14. 계정·본인 글·접속 기록의 기간은 D-V41-124로 확정했으며, D-B13과의 충돌은 미해결이다 |
| P0 결정 Q-01~Q-06 (2026-11-30) | badge 흡수, 저장소 생성 시점, platform-web 생성, 프로필 공개 범위, 닉네임 규칙, 작업 경로 | 충돌 없음. 내용은 아래 사용자 결정 표. V4.1과의 관계는 "V4.1 충돌 목록"(Q-03·Q-04는 C-06) |
| 인증 서버 유지: Spring Authorization Server(ADR 009), Keycloak은 OIDC 연계 후보로만 기록 (2026-12-01) | auth-service | V4.1 C-01 해소(D-V41-01) |
| V4.1-P0 결정 (2026-12-02): Group은 Community로 시작, platform-web은 프론트 승인 때 생성, 공개 모델 기존 값 유지, CloudEvents 유지, 팔로우(공개 즉시·비공개 승인), V4.1 Phase 행 추가 안 함 | community·social·user·content·platform-web·이벤트 계약·ROADMAP | C-02·C-04·C-06a·C-06b 해소(D-V41-07~12). Q-07은 팔로우 부분만 확정 |

## 기술 결정 제안 (D-V3, 리뷰에서 승인 또는 변경)

확정 스택·서비스 경계 안의 선택이다. 2026-11-28 계약 초안의 D-C 항목은 그대로 유효하다(`DECISIONS_PENDING.md`). 아래는 v3 때문에 새로 생긴 항목이다.

| ID | 제안 | 대안 |
|---|---|---|
| D-V3-01 | 공통 참조 모델은 JSON Schema 산출물로만 공유하고 Kotlin 타입 공유는 강제하지 않는다 | platform-common에 Kotlin 값 타입 제공(종속 증가) |
| D-V3-02 | reward → asset 지급은 `reward.grant.events`(비동기). commerce → asset 예약·확정·해제는 동기 REST + 멱등 키 | 모두 이벤트 기반 Saga(경매·구매 즉시 응답이 어려움) |
| D-V3-03 | 숙의 실행 요청은 `deliberation.execution.requested.v1` + 대상 서비스가 공개한 commandType 허용 목록 | 대상별 REST 호출(결합·권한 위임 위험) |
| D-V3-04 | 알림 Topic은 초안의 `notification.delivery.events` 유지. v3 후보 `notification.events`는 채택 보류 | v3 이름으로 변경(아직 생산자 없음) |
| D-V3-05 | DLT는 소비자별 `<topic>.<consumer-group>.dlt` (reward 구현 방식). 초안 D-C16 대체 | `<topic>.dlt` 공유 |
| D-V3-06 | `schedule.events`는 `<domain>.<aggregate>.events` 규칙의 예외로 v3 이름을 그대로 쓴다 | `schedule.entry.events` |
| D-V3-07 | 그룹·전체 참여 완료는 `challenge.participation.completed.v2`를 추가하고, 개인 참여는 v1과 v2를 함께 발행 | v1에 선택 필드 추가(그룹 완료 시 userId 필수 위반) |
| D-V3-08 | asset 원장 `UNIQUE(origin, origin_key)`, 레거시 항목 `UNIQUE(legacy_entry_id)`, 그리고 MIGRATION_PLAN 3.4의 결정적 키 | 이벤트 ID 기반 중복 제거만 |
| D-V3-12 | **포인트 이관은 쓰기 중지 전환을 기본안으로 한다**(Manager 설계 결정, 2026-11-30). POINT 쓰기 전체를 단일 전환 상태로 막고, 지급 이벤트는 Kafka에 보류한다. 원장 전체를 백필하고 대사 0건을 확인한 뒤, 같은 응답 형식으로 조회를 전환하고 asset 쓰기를 개시한다. 롤백은 개시 전까지만 가능하다. **전제: 운영 배포·운영 데이터 없음. 이 전제가 깨지면 다시 결정한다**(MIGRATION_PLAN 3.2) | 무중단 이중 운영(DUAL·EVENT_ONLY). 비동기 지연, 공유 상태, 롤백 재생 문제로 복잡도가 높다 |
| D-V3-09 | 서비스당 DB 연결 풀 상한 5(개발 3), 서비스 수 증가 시 PgBouncer 검토 | 서비스별 기본값 10 |
| D-V3-10 | `badge.award.events` Topic·type과 **봉투 식별자(`source=/badge-service`, badge-service `dataschema` URN)를 유지**하고 배포 주체만 reward-service로 바꾼다. 현재 notification 소비자가 이 두 값을 정확히 검사하기 때문이다(EVENT_CONTRACT_PLAN 4.1-4) | `source=/reward-service`로 변경. 이 경우 notification이 두 값을 모두 받도록 먼저 배포하고 양쪽 계약 테스트를 통과시켜야 함 |
| D-V3-11 | 신규 서비스 계약 위치는 각 저장소 `contracts/{openapi,events}` | 저장소마다 다른 위치(현행 GAP-13) |

## 사용자 결정이 필요한 정책

P0 항목 Q-01~Q-06은 2026-11-30 사용자가 확정했다. V4.1-P0 항목 Q-27·Q-29·Q-30·Q-31·Q-35와 Q-07 팔로우 부분은 2026-12-02 사용자가 확정했다(D-V41-07~12). 확정 내용은 표에 그대로 적었다. 남은 항목의 우선순위는 P1(해당 Expansion Phase 착수 전), P2(후반 Phase)다. **[비용]** 표시는 비용이 생길 수 있는 선택이다. 권장안은 제안일 뿐 확정이 아니다. 결정 전에는 값 없이 구조만 예약한다(AGENTS).

| ID | 우선 | 결정할 것 | 권장안 | 막히는 작업 |
|---|---|---|---|---|
| Q-01 | 확정 2026-11-30 | badge-service 폐지와 reward 흡수 | **확정:** badge-service를 만들지 않고 reward가 흡수한다. `config/repositories.psd1` 카탈로그 정리는 별도 PR로 한다. `badge_db`는 보존한다 | 카탈로그 정리 PR(별도) |
| Q-02 | **변경 확정. 사용자 위임(Engineering Manager), 2026-12-10(6종 외 유지) · 미생성 6종은 사용자 결정 2026-12-25 (`D-V41-121`이 `D-V41-15`의 Manager 위임에 우선)** | 신규 서비스 저장소 생성 범위와 시점 | **기존(D-V41-15, 2026-12-10):** 해당 Expansion Phase 착수 때 42jeelee 계정으로 공개 생성하고 Secret scan CI를 필수로 적용한다. **[2026-12-25 사용자 결정, D-V41-121 — D-V41-15에 우선]** 미생성 신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2에 만들지 않으며, 해당 Wave 작업을 시작할 때 **저장소마다 사용자 승인**을 받고 생성한다. Community C1·Asset A1은 두 저장소를 연결하는 즉시 Wave 2와 병행 착수한다(동시 작업 최대 3개, `D-V41-122`). | 해당 Wave 착수 시 저장소별 사용자 승인 |
| Q-03 | ~~확정 2026-11-30~~ **Q-31로 대체 확정 2026-12-02** | platform-web 저장소 생성 시점 | ~~확정: E1과 함께 생성한다. 계정은 ggyaal~~ **V4.1 §3 프론트 게이트에 따라 대체(Q-31 확정, 2026-12-02). 프론트 시작 사용자 승인(`FRONTEND_IMPLEMENTATION_APPROVED = true`) 전까지 저장소를 생성하지 않는다(`BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`). 계정은 ggyaal 유지** | T-G, FE 트랙 |
| Q-04 | 확정 2026-11-30 · D-B12(대표 배지 공개) 해소 2026-12-14 | 프로필 공개 범위 (D-B12 확장) | **확정:** 닉네임·이미지·자기소개·레벨은 로그인 사용자에게 기본 공개한다. 항목별로 PUBLIC·FOLLOWERS·PRIVATE를 설정할 수 있고, 검색 노출을 끌 수 있다. 비로그인 사용자에게는 노출하지 않는다. 대표 배지를 공개 설정에 추가한다(D-V41-36, D-B12(대표 배지 공개) 해소). ~~타인 배지 이력과 완료 이력의 공개 여부는 미결이다.~~ 타인의 배지·칭호 컬렉션은 사용자가 공개를 선택하고 기본은 본인만이다(D-V41-64, 2026-12-15). 평판 공개도 프로필 항목별 공개 설정을 따르며 비로그인 사용자와 차단 관계에서는 숨긴다(Duet-D43·D44·D48, D-V41-09·104, 2026-12-24). 챌린지 완료 이력의 공개 여부는 미결이다. | E1-01, social Privacy |
| Q-05 | 확정 2026-11-30 | 닉네임 규칙 (D-B15) | **확정:** 일반 사용자 신규·변경 시 2~10자, 한글·영문·숫자·밑줄만 허용한다. 중복을 허용한다. 30일에 한 번 변경할 수 있다. R-20(2027-01-02)에서 상한을 조정했다. 기존 장문은 조회·생략·동일 값 재전송 시 보존한다. 검색어·채널 표시명·AI 닉네임은 2~20자를 유지한다. 신규 자동 생성은 `u_`와 소문자 16진수 8자리다 | E1-01 검색 |
| Q-06 | 확정 2026-11-30 | v3 §3 작업 경로 해석 | **확정:** 현행 `AI_TEAM_ROOT/projects/<repository>` 구조를 유지한다 | — |
| Q-07 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** | 팔로우·차단·뮤트 정책 | 공개 계정 즉시 팔로우, 비공개 계정 요청·승인(D-V41-11). 차단은 관계를 양방향으로 해제하고, 서로 다시 팔로우하거나 상대 프로필을 조회·검색할 수 없게 한다(재팔로우·조회·검색 금지는 Engineering Manager 해석. 프로필 부분은 2026-12-24 사용자 확정, D-V41-104). 차단 사실은 상대에게 통지하지 않는다. 뮤트는 피드에서 숨기는 데만 적용한다(D-V41-16). **content 후기 조회: 어느 한쪽이라도 차단하면 서로의 후기를 숨기고 차단 사실은 드러내지 않는다. 확인은 social 내부 일괄 조회 API로 하며 확인하지 못하면 숨긴다(D-V41-46·47·48, 결정됨 2026-12-15)**. 감상 기록 조회에도 양방향 숨김과 확인 실패 시 숨김을 적용한다(D-V41-50). **user-service 프로필(2026-12-24 사용자 확정): 어느 한쪽이라도 차단하면 서로의 프로필을 없는 사용자와 같은 응답으로 숨기고 검색에서 뺀다. 본인 조회는 영향 없음. social 확인 실패 시 `PUBLIC` 항목은 유지하고 `FOLLOWERS` 항목은 숨긴다. 장애 중에는 차단 관계여도 `PUBLIC` 항목이 보일 수 있다(알려진 한계, D-V41-104, 결정됨 2026-12-24)**. | — |
| Q-08 | **확정. 사용자 위임(Engineering Manager), 2026-12-10** | Community 기본 역할과 가입 방식 | Community의 SpaceRole은 OWNER·ADMIN·MEMBER다. 가입 방식은 공간별로 자유 가입·신청 후 승인·초대 전용 중 선택하고, 인원 상한은 설정값으로 둔다. #11 그룹 계약과 대응한다(D-V41-17). 역할→권한 매핑과 GLOBAL 아래 CREW 개설 대상은 D-V41-93, 1차 개설 범위는 D-V41-92다(2026-12-23) | — |
| Q-09 | **사용자 결정 2026-12-15 · 2026-12-24 개정** | 콘텐츠 등록·검수 및 외부 API 제공자 **[비용 가능]** | D-V41-18 중 전수 검수는 D-V41-67로 대체하고, 외부 호출은 D-V41-112(D-V41-68 개정)에 따라 TMDB·MusicBrainz·AniList 세 곳을 비상업 조건으로 동시 개방한다(AniList는 문의 회신 전 flag OFF 및 상세 조회 전용·비저장). | AniList flag ON은 문의 회신 후 |
| Q-10 | **확정. 사용자 결정 2026-12-13** | 활동 인증 상태·수준 체계 | 상태 6종과 수준 4단계를 별개 축으로 관리한다. 최소 수준은 소비 도메인이 정하며, 1차는 `SELF_REPORTED`만 생성한다(D-V41-31) | E2-01 |
| Q-11 | P1 | 계정 이용 제한·정지 집행 | 정지하면 세션 즉시 폐기 + 신규 토큰 발급 차단. 이미 발급된 JWT는 15분 만료(즉시 폐기는 기술 검증 미완) | E7-03, T-F |
| Q-12 | P1 · **배지·칭호 회수 확정 2026-12-15** | 보상 회수 정책 (D-B10)과 "음수 정정 제외"의 관계 | 음수 정정은 계속 쓰지 않음. 회수는 별도 REVOKE 원장 유형으로 하고 근거(제재·판결 ID) 필수. 포인트는 asset 동결 후 운영자 승인 차감. XP 회수 여부는 따로 결정. 장착 해제와 Default 전환은 D-V41-36에서 확정했다. ~~회수 정책은 미결이며 `badge.award.revoked.v1` 승격은 Q-12 확정에 따른다.~~ **배지·칭호 회수는 확정했다(D-V41-59):** 근거 ID 필수 관리자 회수, 이력 보존, 본인 컬렉션 “회수됨” 표시. 회수 이벤트 계약은 후속 PR에서 승격한다. XP·포인트 회수는 미결이다. | E3-04 회수, E7 |
| Q-13 | P1 | 제재를 승인하는 운영 역할(MODERATOR 등)에 MFA 필수 적용 | 제재·자산 조치 권한이 있는 모든 운영 역할에 관리자 MFA 정책을 그대로 적용 | E7-00 |
| Q-14 | P1 · **부분 확정 2026-12-29 (`D-V41-124`), 나머지 보류 (`D-V41-119`)** | 탈퇴 데이터 보류의 해제 시점 (증거·원본 보존과 충돌) | E7 착수 전에 결정. 그 전까지 신규 서비스는 익명화가 가능한 구조만 갖춤. 획득 목표와 효과 설정도 같은 보류를 따른다(D-V41-66). **[2026-12-25 사용자 결정, D-V41-119]** 보존 기간은 보류를 유지한다. `DL-AI02`는 기능 flag OFF 상태로 완료하고, **Wave 3(`DL-D01b`·`DL-D01c`) 전**에 다시 정한다. **[2026-12-29 사용자 확인, D-V41-124]** 계정(즉시 차단, 백업 포함 30일 안에 삭제), 본인이 쓴 글(30일 안에 삭제, 다른 사람의 답글 유지), 접속 기록(90일 뒤 삭제)은 확정했다. 나머지 기간과 D-B13 충돌은 미결이며 `DL-AI02`는 OFF를 유지한다. | E7-01, Wave 3(`DL-D01b`·`DL-D01c`) 전 재결정(`DL-AI02`는 flag OFF 완료) |
| Q-15 | P1 | 게시글·댓글 범위 경계 | 일반 게시판은 계속 제외. 숙의 의견·질문·반론과 활동 피드만 포함 | E4·E5 범위 |
| Q-16 | P1 · 초기화 기준 확정 2026-12-14 | 반복 챌린지 초기화 시각·시간대 (D-B09) | Asia/Seoul 00:00 기본, 챌린지별 설정으로 확장 **확정(D-V41-38):** 반복 챌린지는 `Asia/Seoul` 00:00에 초기화한다. 챌린지별 설정 확장은 미결이다. | E3-02 |
| Q-17 | P1 | 포인트 이관 전환(C1~C6)을 **운영 환경에서 실행**하게 될 경우의 승인과 시점. 현재 전제(운영 데이터 없음)에서는 개발 환경에서 실행하며 승인이 필요 없다. C0 준비와 리허설도 승인 없이 진행한다 | E6-01 완료와 MIGRATION_PLAN 3.6 리허설 통과 후, 운영 상점 개방 전 | 운영 실행 시 E6-02, E6-03 |
| Q-18 | P1 | 그룹 챌린지 보상 분배 기본 정책 | 기여도 비례 개인 지급 + 최소 기여 기준. 그룹 지갑은 후속 | E3-01, E3-04 |
| Q-19 | P2 · **배심 인원 7인 확정 2026-12-24** | 재판 정책 값(최소 소명 기간, 심사자 선정, 항소 횟수) | 소명 72시간, 무작위 심사자 7인(Duet-D25·DC-06 사용자 결정 2026-12-24) + 이해관계 배제, 항소 1회 | E7-02 |
| Q-20 | P2 | 숙의 AI의 외부 모델 사용 여부, 제공자, 월 예산 **[비용]** | E5 초기에는 공통 인터페이스와 요약만. 외부 모델에는 공개 자료만 보내고 비공개 증거·개인정보는 보내지 않음. 월 예산 상한을 먼저 정함. 숙의 범위는 그대로 두고 AMC 공통 게이트는 Q-33·Q-36 및 [AMC §4](AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요) 참조 | E5-04, AMC-G2·G3 |
| Q-21 | P2 · 디자인 시각 자산 부분 확정 2026-12-14 | 숙의 첨부·콘텐츠 이미지 파일 정책 | 이미지는 프로필 정책 준용, 문서는 PDF 10MB. 디자인 시각 자산의 크기·검증·입력 형식은 D-V41-40에서 확정했다. 라이선스와 일반 첨부 정책은 별도 검토한다. | E5-02, E1-05 |
| Q-22 | P2 | 카카오톡·Discord 연동 **[비용]** | Discord(Bot·Webhook, 무료)를 먼저. 카카오 알림톡은 비용·사업자 요건 확인 후 | E9-02 |
| Q-23 | P2 · **거래 수수료 5% 소각 확정 2026-12-25 (`D-V41-117`)** | 수수료율, 경매 기간, 입찰 단위, 종료 연장 | **확정(D-V41-117, 2026-12-25):** 거래 수수료는 **5%를 걷어 소각**한다(`Duet-D37`·`Duet-D30`). **보류:** 경매 규칙(기간, 마감 연장, 입찰 단위)은 **Wave 3**에서 정한다(기존 권장안: 경매 24시간~7일, 마감 5분 전 입찰 시 5분 연장, 입찰 단위 현재가의 5%). | E6-03, E8-01 (경매 규칙은 Wave 3에서 결정) |
| Q-24 | P2 | GitHub Team 전환(필수 리뷰·보호 규칙) **[비용]** | 보류 유지(병합 카드 운영). 저장소가 늘어나는 E1 이후 재검토 | 없음(R-06) |
| Q-25 | P1 | OCI 운영 서버 자원 확인과 증설 **[비용 가능]** | 현재 shape(OCPU·메모리·디스크)를 먼저 제공받아 E1 개발 배포 전에 검증 | OPS-01, E9 |
| Q-26 | P2 · **기본 재화 정식 표시 이름(`G`)·MN56 `tmp-` 폐기 방침 확정 2026-12-25 (`D-V41-116`)** | 아이템 희귀도 체계, 운영 상점 가격, 재화 정식 명칭(D-B02) | **확정(D-V41-116, 2026-12-25):** 기본 재화의 정식 표시 이름은 **`G`**이며 내부 값 `POINT`(`Duet-D01`)는 유지한다. MN56의 임시 `tmp-` 재화 데이터는 이관하지 않고 폐기하며, 실제 폐기는 `DL-AS01a` 진행 시 별도 확인을 받은 뒤 수행한다(`D-V41-98` 갱신). **미결 유지:** 아이템 희귀도 체계, 운영 상점 가격, 배지 슬롯 확장 조건·비용(`D-V41-54`)은 E6 착수 전 별도 경제 설계 문서로 결정한다. | E6(상점·아이템 희귀도·슬롯 확장); MN56 `tmp-` 실제 폐기는 `DL-AS01a` 진행 시 별도 확인 |
| Q-27 | **확정 2026-12-02** | Group을 Social에서 Community로 옮기는 방식(C-02) | **확정(D-V41-07):** 안 A. social에 Group을 구현하지 않고 community-service로 시작한다. #11 그룹 계약은 superseded로 표시하고 community 계약으로 옮긴다. PrincipalRef `GROUP`·ResourceRef `group`은 유지한다. 데이터가 없어 이관 비용이 없다(MIGRATION_PLAN 5장) | E1-03 대체 작업, E2-02, E3-01, E4-02, E5-01, V41-C1 승인 |
| Q-28 | V4.1-P1 (D2 배포 전) | 12GB(`12 GB = 11.18 GiB` vs `12 GiB`) 기준 물리 배포 방식(C-03) **[비용 선택 포함]** | D1은 비용 없이 배포. D2는 실측 전 초과 가능(OS·SeaweedFS 포함 약 11.8 GiB)이므로 OPS-01a 실측 후 상한 축소를 먼저 적용. D2 부족 시 또는 D3 전에 물리 통합 배포 / 선택 서비스 flag 기동 / **[비용]** 증설·Object Storage 대체 중에서 고른다 | D2(실측 후 확인), D3 배포 |
| Q-29 | **확정 2026-12-02** (세부는 봉투 1.2.0) | envelope 매핑과 actorRef 위치, 봉투 `source` 허용 목록 방식, `adventure.events` 이름(C-04) | **확정(D-V41-10): CloudEvents 유지 + 매핑(EVENT_CONTRACT_PLAN 8.1).** 아래 세부는 권장안이며 봉투 1.2.0 계약 리뷰에서 정한다: actorRef는 `data.actor`(PrincipalRef + actorKind). 허용 목록 대신 패턴 + 서비스 목록 대조 테스트. `adventure.events`는 D-V3-06과 같은 예외로 기록 | 봉투 1.2.0, V41-C1 이벤트, 신규 생산자 |
| Q-30 | **확정 2026-12-02** | 공개 모델 매핑(C-06a): Q-04 값과 V4.1 visibility·audience·policyVersion | **확정(D-V41-09):** 기존 값(Q-04) 유지. PUBLIC → PUBLIC+GLOBAL, FOLLOWERS → RESTRICTED+FOLLOWERS, PRIVATE → PRIVATE(SELF). 공통 필드는 선택 필드로 추가 | V41-C1 승인, E1-05, 공개 백필(MIGRATION_PLAN 6장) |
| Q-31 | **확정 2026-12-02** | Q-03(E1과 함께 platform-web 생성)과 V4.1 프론트 게이트(C-06b) | **확정(D-V41-08):** 게이트 우선. 저장소는 프론트 시작 사용자 승인 때 생성한다. 승인 전 생성 금지 | T-G(프론트 승인까지 차단 유지) |
| Q-32 | V4.1-P1 (**community·AI 부분 확정** · 2026-12-25 `D-V41-121`: 미생성 6종 Manager 위임 → 저장소별 사용자 승인) | 신규 논리 서비스 community·adventure·ai-agent의 저장소 생성 시점과 이름 | **community 확정(D-V41-13):** Community 개발 착수 때 `Team-JEGL/community-service`를 공개 저장소로 생성한다. **AI 확정(D-V41-26, 2026-12-13):** 단일 `ai-agent-service` 저장소에 Agent와 Gateway의 모듈과 실행 진입점을 각각 두며, 이번에는 생성하지 않는다. **adventure의 생성 시점과 이름은 미결**이다. 신규 저장소의 공개 범위와 필수 CI는 Q-02(D-V41-15)를 따른다(공개 생성·Secret scan CI 의무 유지). **[2026-12-25 사용자 결정, D-V41-121 — D-V41-15의 Manager 위임에 우선]** 미생성 신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2에 만들지 않으며, 해당 Wave 작업을 시작할 때 Manager 위임 대신 **저장소마다 사용자 승인**을 받고 생성한다(각 저장소 이름은 착수 승인 시 확정). Community C1·Asset A1은 두 저장소를 연결하는 즉시 Wave 2와 병행 착수한다(동시 작업 최대 3개, `D-V41-122`). | V41-CM1(community), V41-ADV1, V41-AI1 (미생성 6종은 해당 Wave 착수 시 저장소별 사용자 승인) |
| Q-33 | V4.1-P1 (Phase 4 전) | ADR 048 변경: AI Gateway·AI Agent를 V4.1 Phase 4에 둠(C-07). 월 예산 **[비용]** | V4.1 순서로 갱신. Phase 4의 1차 구현은 Mock Provider만 사용한다(D-V41-21, PR #59). 실제 모델·제공자 선정 및 유료 호출 활성화는 미결이다. 현재 운영 예산은 보류하고 유료 외부 호출은 0으로 유지한다. 실제 예산 금액은 실측 후 사용자 승인을 받는다 | V41-AI1, E5-04 |
| Q-34 | V4.1-P2 (프론트 승인 전) | ADR 037 변경: Admin 프론트를 별도 앱으로(C-08) | V4.1 방향(별도 Admin 앱, Admin API는 BFF 내부 모듈) | Admin Console 계획 |
| Q-35 | **확정 2026-12-02** | V4.1 Phase(0~8)를 ROADMAP Phase 행으로 추가할지 | **확정(D-V41-12):** 추가하지 않는다. E0~E9와 진행 자동화는 그대로 두고, V4.1 순서는 대응표와 Task 선행 관계로 반영한다(ROADMAP 7.1) | 없음 |
| Q-36 | V4.1-P1~P2 (**AI 1차 정책·실재화 0원 가상 원장 한정 부분 확정**) | V4.1 §14 미결 상세 정책(채널 직속 팀·상위 가입, 공개 기본값·외부 공유, 보존기간, Discord 동기화, 중요도 단계·알림 시간·상속 순서, 재화 발행권·교환·만료·정산, 개설권 소모·거래·양도, 귀속·잠금 예외, 보상량·희귀도·확률, 능력·퀴즈 평가 기준, 취향 축·가중치, 콘텐츠 라이선스, 실제 AI 모델·비용, AI 1차 승인 범위 밖의 호출·행동 및 관리자 승인 정책) | 각 항목을 해당 V4.1 Phase 착수 전에 결정한다. 그 전에는 `x-pending-decision`과 feature flag로 격리한다. 추천 기본값을 운영 확정 정책으로 쓰지 않는다(V4.1 §14). AMC 개발·테스트는 Mock Provider만 사용한다(D-V41-21). AI 1차 서비스 토큰, 운영 제어, 격리된 E2E 모의 보상은 D-V41-27~29에 확정했다. **[2026-12-25 사용자 결정, D-V41-118]** 실재화 이동은 **0원 가상 원장으로만** 구현하며 기능 flag는 OFF를 유지한다(실제 `G` 잔액 미변경). 기능을 켜려면 새로 사용자 결정을 받아야 한다. AI의 배지·칭호 초안 생성은 허용하지 않는다(D-V41-62). 배지 슬롯 확장은 Q-26과 함께 정한다(D-V41-54). 실제 모델·제공자, 유료 외부 API 활성화는 미결이며 운영 예산 금액·키 관리 계층은 Q-33과 연계한다. D-B13 관련 감사 보존기간 만료 시 삭제·익명화와 append-only·해시 체인의 정합성은 [AMC-A1 계약의 열린 질문](AI_MANAGEMENT_CENTER.md#amc-a1-열린-질문)이다. 숙의 적용은 Q-20, 승인 범위·감사 보존 및 미결 출처는 [AMC §4](AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요) 참조 | 각 Phase, AMC-G2·G3·A1·O1; 실재화 이동 flag ON은 별도 결정 |
| Q-37 | **확정 2026-12-11** | 팔로우 승인 방식을 `PRIVATE`에서 `PUBLIC`으로 바꿀 때 대기 중인 팔로우 요청의 처리 | **유지(D-V41-24).** 계정 주인이 직접 승인하거나 거절한다 | E1-02, [Social 관계 규칙](../../contracts/common-platform/e1-v0.1.0/README.md#social-관계-규칙) |

**V4.1로 바뀐 기존 항목**

| ID | 변경 |
|---|---|
| Q-07 | V4.1 Social 책임(팔로우·관계)과 같다. 팔로우 부분은 2026-12-02 확정(D-V41-11). 차단·뮤트는 2026-12-10 확정(D-V41-16) |
| Q-08 | 대상이 social Group에서 community SpaceRole(CREW/TEAM)로 바뀐다(Q-27 확정 2026-12-02). SpaceRole·공간별 가입 방식·인원 상한은 2026-12-10 확정(D-V41-17). 역할→권한 매핑·CREW 개설 대상은 2026-12-23 확정(D-V41-93) |
| Q-10 | V4.1 §9 인증 상태 6종과 Q-10 인증 수준 4단계를 별개 축으로 병행하기로 확정했다(D-V41-31, 2026-12-13). |
| Q-13 | 적용 대상을 V4.1 §10 운영 역할(운영자·유저·콘텐츠·AI·이벤트·경제·신고·감사)로 넓혀 정한다. 기존 관리자 MFA 필수 정책은 낮추지 않는다 |
| Q-14 | V4.1 "탈퇴 반영" AC(C-06c)를 포함한다. 결정 전에는 계정 탈퇴 반영 AC를 "보류"로 표시한다. D-V41-124로 기간 일부를 확정했지만 탈퇴·삭제 기능 설계 승인 전까지 이 표시를 유지한다 |
| Q-15 | V4.1 §4가 Social 책임에 게시글·댓글을 명시했다. 권장안을 "게시글·댓글 포함(공간 공개 정책 적용), 실시간 채팅·DM은 계속 제외(ADR 047)"로 갱신한다. 일반 게시판 형태의 세부 범위는 결정 대상 |
| Q-20 | 숙의의 외부 모델 정책은 Q-33·Q-36 및 [AMC §4](AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요)의 공통 운영 결정을 전제로 한다 |
| Q-33 | AMC-G1~G3·U1·U2, V41-AI1 및 E5-04의 배치·착수와 운영 예산에 적용한다. 실제 운영 예산 금액은 사용자 승인을 받는다. 배치 결정 후 관리형 KMS·자체 Vault·자체 envelope를 평가하며 유료 키 관리 계층은 사용자 승인 대상이다. Q-20·Q-36과 [AMC §4](AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요) 참조 |
| Q-25 | V4.1이 OCI ARM 2 vCPU / 12GB를 기준으로 제시했다(서버 직접 확인 전). Q-28과 함께 확인한다 |

**먼저 정해야 할 정책 (V4.1 적용 순서).** 1~6은 2026-12-02 확정됐다. 남은 항목은 7부터다.

| 순서 | 항목 | 이유 | 상태 |
|---|---|---|---|
| 1 | Q-27 Group 이관 방식 | E1 그룹과 그 뒤 4개 작업의 선행이다. 저장소·카탈로그·infrastructure 변경 방향이 정해진다 | 확정 2026-12-02(Community로 시작) |
| 2 | Q-31 platform-web 생성 시점 | 프론트 게이트와 기존 확정 결정이 직접 충돌한다 | 확정 2026-12-02(프론트 승인 때 생성) |
| 3 | Q-30 공개 모델 매핑 | user(E1-01 확장)·content·community 계약이 같은 공개 계약을 써야 한다 | 확정 2026-12-02(기존 값 유지) |
| 4 | Q-29 envelope·Topic | community 이벤트 계약과 봉투 1.2.0 전에 필요하다 | 확정 2026-12-02(CloudEvents 유지). 세부는 1.2.0 |
| 5 | Q-07 팔로우 정책 | E1-02 social Relationship의 정책 차단이다 | 팔로우 2026-12-02, 차단·뮤트 2026-12-10 확정(D-V41-11·16) |
| 6 | Q-35 로드맵 번호 처리 | 권장안대로면 추가 작업이 없다 | 확정 2026-12-02(추가하지 않음) |
| 7 | Q-28 배포 방식 | D2 배포 전까지. OPS-01a 실측 결과를 보고 정한다 | 대기 |
| 8 | Q-32, Q-33, Q-34, Q-36 | 해당 Phase 착수 전 | Q-32 community·AI 저장소 범위 확정(D-V41-13·26) 및 미생성 6개 저장소는 Wave 2 미생성·해당 Wave 착수 시 저장소별 사용자 승인 확정(D-V41-121). Q-36 AI 1차 정책 부분 확정(D-V41-27~29) 및 실재화 이동 0원 가상 원장·flag OFF 유지 확정(D-V41-118). Q-33 운영 예산 보류 및 유료 외부 호출 0 유지. 나머지는 대기 |

기존 "미확정 비즈니스 정책"(아래)과 계약 초안의 D-B01~D-B16도 계속 유효하다. 위 표와 겹치는 항목은 Q 번호를 따른다.

## 미확정 비즈니스 정책 (v1.0)
플랫폼 명칭, 도메인, 재화 명칭, 활동별 XP/재화 지급량, 레벨별 필요 XP 및 초기 최대 레벨, 재화 소비처, 배지 등급 명칭, 반복 챌린지 초기화 시간/시간대, 보상 회수·정정, 프로필 공개 범위, 개인정보 보존 기간, 관리자 권한 매트릭스.

위 목록은 v1.0 당시 기록이다. 2026-12-16 기준으로 배지는 출시부터 희귀도를 표시하고(D-V41-76, D-B07), 배지·칭호 회수(D-V41-59, D-B10 일부)와 타인 컬렉션 공개(D-V41-64, D-B12 일부)는 확정했다. 2026-12-25 기준으로 기본 재화의 정식 표시 이름 `G`(D-V41-116, Q-26·D-B02)와 거래 수수료 5% 소각(D-V41-117, Q-23)을 확정했으며, 개인정보 보존 기간(Q-14·D-B13)은 Wave 3(`DL-D01b`·`DL-D01c`) 전까지 보류를 유지한다(D-V41-66·119). 2026-12-29 기준으로 계정·본인 글·접속 기록의 기간만 확정했다(D-V41-124).

## 기술 검증 필요
Spring Boot 4/Security 7/Kotlin/Java 25 및 JUnit 6/MockK/Kover/ktlint/detekt 호환성, HTTP Interface/Resilience4j, GitHub 플랜/브랜치 보호/독립 리뷰/Packages/운영 승인, Windows Self-hosted Runner, OCI ARM64 이미지 및 CPU/메모리/디스크 수용량, Kafka 운영 보안, 소셜 제공자 요건, 이메일 제공자 및 비용, MinIO 라이선스/배포, OCI Object Storage 비용/API, JWT 즉시 폐기 및 Refresh Token 재사용 감지, 백업 주기/복구 목표, Timeout/Retry/Circuit Breaker 수치.

v3 추가 검증: 15개 JVM 서비스의 실측 메모리(INFRASTRUCTURE 자원 예산은 추정치), PostgreSQL `max_connections`와 연결 풀, `pg_trgm` 설치 권한, 외부 AI 모델의 데이터 처리 조건, 카카오 메시지 API 요건. 로컬 Object Storage는 이미 SeaweedFS로 구현돼 MinIO 라이선스 검증은 운영 선택 시에만 필요하다.

## 변경 관리
```
Decision ID:
Current Decision:
Proposed Change:
Reason:
Alternatives:
Impact:
Migration Plan:
Approval Status:
```
확정 결정은 사용자 승인 없이 변경하지 않는다. 실제 구현 상태와 설계 확정 상태는 별개다. 기존 저장소, GitHub 권한, Cezar 및 OCI 상태는 착수 전 검증한다.

## 변경 이력

| 날짜 | 변경 | 근거 |
|---|---|---|
| 2026-11-28 | v1.0.0 명세(ADR 001~037) | 통합 명세 |
| 2026-11-28 | 계약 초안 v0.1.0-draft와 D-B·D-C·P 목록 | 계약 작업 c5a31a0c |
| 2026-11-30 | v3.0 결정 038~048, ADR 028 대체, D-V3, Q-01~Q-26 | Expansion Phase 0 Assessment |
| 2026-11-30 | 독립 리뷰(Codex, 02eb37d) 반영: D-V3-10 봉투 식별자 유지, 포인트 이관 호환 API·워터마크·롤백 조건, Q-01·Q-17 범위 축소 | PR #8 리뷰 |
| 2026-11-30 | 재검토(208b3b7) 반영: 포인트 이관을 쓰기 중지 전환으로 변경(D-V3-12), Q-17 갱신, 계약 초안 해시를 원본·정제본으로 분리 | PR #8 재검토 |
| 2026-11-30 | 사용자 P0 결정 Q-01~Q-06 확정 반영 | 사용자 결정 |
| 2026-12-01 | V4.1 반영: D-V41-01~06, 충돌 목록 C-01~C-08, Q-27~Q-36, 기존 Q 항목 갱신, 프론트 게이트 상태. C-01(인증 서버 SAS 유지, Keycloak은 OIDC 연계 후보)은 사용자 확정. PR #14 검토 반영(프론트 게이트 충돌 문구 정비·Q-03 보류 표시, T-C 승인 근거 정정, D2 산식 6.0 GiB 및 GB/GiB·SeaweedFS 정합화) | V4.1 지침, 사용자 결정 2026-12-01, PR #14 독립 검토 `2f7fec12` |
| 2026-12-02 | V4.1-P0 사용자 결정 반영: D-V41-07~12 추가, Q-27·Q-29·Q-30·Q-31·Q-35 확정, Q-07 팔로우 부분 확정, Q-03은 Q-31로 대체, C-02·C-04·C-06a·C-06b 확정 | 사용자 결정 2026-12-02 |
| 2026-12-07 | Q-32 community 부분 확정: D-V41-13 추가(Community 개발 착수 때 `Team-JEGL/community-service`를 공개로 생성). adventure·ai-agent와 Q-02 일반 방침은 그대로다 | 사용자 결정 2026-12-07 |
| 2026-12-07 | D-V41-14 추가. Asset fence 표현 유지, 보상 승인 정책 유보, 승인과 효과의 내부 감사 연결 확정 | 사용자 결정 2026-12-07 |
| 2026-12-09 | ADR 049 추가: 웹·데스크톱 동등 원칙(Project-B PB-D-01). 아키텍처 원칙 변경이므로 수동 승인 대상으로 표시 | 사용자 결정 2026-12-09 |
| 2026-12-10 | AI Management Center의 Q-20·Q-33·Q-36 영향과 미결 출처를 연결했다. 매니저가 외부 비용 없는 DB append-only·권한 분리·해시 체인 방식을 채택했다. 모델·제공자, 운영 예산 금액, 유료 외부 API 활성화와 키 관리 계층은 미결이다 | PR #50, 독립 보안 리뷰 f456c98b 후속 지시 |
| 2026-12-10 | M2 1단계 결정 D-V41-15~20 추가. Q-02 변경, Q-07·Q-08 확정, Q-09 초기 정책 확정 및 제공자 보류, 배지 지급 상한과 착수 순서 기록 | 사용자 결정 및 Engineering Manager 해석, 2026-12-10 |
| 2026-12-10 | AMC mock 우선 결정(D-V41-21)과 감사 무결성 결정(D-V41-22)을 기록했다. 운영 예산은 보류하고 유료 외부 호출은 0으로 유지한다. | 사용자 결정 및 PR #50 리뷰 후속 |
| 2026-12-11 | E1 첫 구현 단위 후속: D-V41-23(`followApproval` 기본값 `PUBLIC`) 추가, Q-37(비공개→공개 전환 시 대기 요청 처리) 등록. E1 계약에 Category 상위 오류·순환·없는 key(형식 오류 포함 404)·`names` 병합·MFA·목록 규칙과 reason `BLOCKED` 관계 해제 이벤트의 알림 금지(D-V41-16)를 명시했다. 카테고리 이벤트는 E1-D08(미정)으로만 기록했다 | content-service PR #1, social-service PR #1, Engineering Manager 위임 |
| 2026-12-11 | Q-37 대기 요청 유지(D-V41-24)와 E1 social·content outbox 전달 보장 및 소비자 의무(D-V41-25)를 확정했다 | 사용자 결정(Q-37), Engineering Manager 결정(content-service PR #2 리뷰) |
| 2026-12-11 | E1-D09의 v2 순번 계약과 D-V41-25의 독립 발생 사실 예외를 확정했다 | 사용자 승인 |
| 2026-12-11 | D-B16 부분 확정. 콘텐츠 관리자 scope 2종의 발급 조건을 확정했다 | 사용자 결정(auth-service #18) |
| 2026-12-13 | D-V41-26~29를 추가하고 Q-32·Q-33·Q-36을 갱신했다. AI 1차 저장소 구조, 서비스 토큰, 운영 제어, 테스트 전용 모의 보상을 기록했다 | PR #59 사용자 승인 |
| 2026-12-13 | 감상 기록·인증 소유권과 챌린지 자동 진행(D-V41-30), Q-10 인증 상태·수준(D-V41-31), E2-01 1차 감상 기록 정책(D-V41-32)을 확정했다 | 사용자 결정 |
| 2026-12-14 | 디자인 개편 정책 D-V41-33~41을 추가하고 Q-04·Q-12·Q-16·Q-21을 갱신했다 | 사용자 승인(U-01~U-09), PR #66·#67 |
| 2026-12-14 | #66·#67 후속 정리: D-B12 해소 범위를 대표 배지 공개로 한정(타인 배지 이력·완료 이력 공개는 미결), Q-04·Q-12·Q-21 문장 구분 정리, `GET /api/v1/badges` 비인증 공개 구현 사실 기록(새 결정 번호 없음) | PR #66·#67 리뷰 nit, reward-service PR #8 리뷰 nit 6 |
| 2026-12-14 | auth P1-06 확정 결정 5건(D-V41-42)을 추가하고 D-B16 행 및 auth 계약(`scopes.yaml`, `auth-service.openapi.yaml`, `AUTH_INTERFACE.md`)을 갱신했다 | 사용자 승인 2026-12-14, auth-service PR #23 |
| 2026-12-14 | `user.ai-profile:write` 서비스 scope 결정(D-V41-43)을 추가하고 auth 계약(`scopes.yaml` 3종, `AUTH_INTERFACE.md`)을 갱신했다 | 사용자 승인 2026-12-14, user-service PR #18 |
| 2026-12-14 | `badge.award:read` audience 변경 결정(D-V41-44)을 추가하고 auth 계약(`scopes.yaml` 3종, `AUTH_INTERFACE.md`)을 갱신하며 미사용 `badge-service` audience를 제거했다 | 사용자 승인 2026-12-14, reward-service PR #8, D-V41-42 |
| 2026-12-14 | 칭호·배지 지급 이벤트 계약(D-V41-45)과 칭호 발행 선행 조건을 기록했다. | reward-service PR #8·#9, E1-D09 |
| 2026-12-15 | social 내부 관계 일괄 조회 API·Q-07 차단 효과(content 후기)·서비스 scope `social.relationship.internal:read`(D-V41-46~48)를 기록하고 Q-07을 갱신했다. social·auth·content 계약을 추가·갱신했다 | 사용자 결정 2026-12-15 |
| 2026-12-15 | 감상 기록 사용자 scope와 audience(D-V41-49), Q-07 양방향 숨김 및 `svc-activity` 서비스 scope 부여(D-V41-50)를 등록했다. | 사용자 승인 2026-12-15 |
| 2026-12-15 | 꺌 브랜드 정책(D-V41-51)을 등록하고, Common Platform 명칭 유지 및 CDS→GDS만 적용하도록 확정했다. | 사용자 결정 2026-12-15 |
| 2026-12-15 | 프로필 꾸미기·컬렉션 정책 15건(D-V41-52~66)을 추가했다. D-V41-33·34·36·37·39·45에 대체·유지 범위를 표시하고 Q-04·Q-12·Q-14·Q-26·Q-36과 D-B07·D-B10·D-B12 상태를 갱신했다. Common Platform 명칭 유지를 다시 확인했다(D-V41-51) | 사용자 결정 2026-12-15, PR #80 |
| 2026-12-15 | 꺌 신규 기획 정책 9건(D-V41-67~75)을 추가하고 D-V41-18·28의 일부 대체 범위와 Q-09를 갱신했다. | 사용자 결정 2026-12-15, PR #82 |
| 2026-12-16 | D-V41-76~78 추가. D-V41-65의 출시 방침을 변경하고 D-V41-14·69의 검수·지급 구분과 D-V41-28·75의 발급 권한 경계를 명시했다. | 사용자 결정 2026-12-16 |
| 2026-12-22 | 생성 이미지 전달 방식 D-V41-79~90 추가. 운영 생성 이미지 저장소를 R2로 정하고(OCI 계획에서 이미지 저장만 변경), 공개 도메인 `img.ggyaal.com`, `media-service` 신설(asset-service와 분리), 검수·공개 사본·보관·내부 경로 원칙을 기록했다. INFRASTRUCTURE·SERVICE_OWNERSHIP·ARCHITECTURE에 반영했다 | 사용자 결정 2026-12-22, infrastructure 생성 이미지 전달 설계안 |
| 2026-12-23 | D-V41-91 추가. `social.relationship.internal:read` 허용 대상에 `svc-user`를 추가하고(FOLLOWERS 공개 범위 판정, fail-closed) auth 계약(`scopes.yaml` 3종, `AUTH_INTERFACE.md`)과 social 내부 관계 조회 계약(문서·OpenAPI)을 갱신했다. 다른 클라이언트는 바꾸지 않았다 | 사용자 승인 2026-12-23, user-service 이슈 #8, auth-service PR #31 |
| 2026-12-23 | Community 1차 계약 결정 D-V41-92~97 추가(1차 개설 경로, 역할→권한·CREW 개설 상한, 초대·승인의 차단 확인과 `svc-community`의 social 조회 권한, 초대 만료 7일, `community-v0.2.0` 새 폴더). Q-08 행에 D-V41-92·93을 연결했다 | 사용자 결정 2026-12-23, `community-v0.2.0` |
| 2026-12-23 | Asset 1차 계약 범위 D-V41-98~103 추가. 지갑 내부 발행·차감 API 포함(D-V41-98)은 착수 계획 추천안과 다른 결정이며 Q-26·Q-36은 미결로 유지했다. `asset-core-v0.1.0` 계약을 추가했다 | 사용자 결정 2026-12-23 |
| 2026-12-24 | D-V41-95의 클라이언트 이름을 병합 전에 `svc-community`로 정했다(최근 서비스 클라이언트 `svc-content`·`svc-activity`·`svc-user`와 같이 접미사 없음). 결정 내용과 번호는 바꾸지 않았다 | 사용자 결정 2026-12-24, PR #91 검토 |
| 2026-12-24 | D-V41-104 추가. Q-07 차단 효과를 user-service 프로필 조회·검색에 적용(양방향, 없는 사용자와 같은 응답, 본인 영향 없음)하고, social 확인 실패 시 `PUBLIC` 항목 유지·`FOLLOWERS` 숨김과 그 알려진 한계를 기록했다. Q-07 행, user OpenAPI(`getPublicProfile`·`searchProfiles`·`getProfileImage`의 Q-07 미확정 표기를 확정으로), e1 `DECISIONS_PENDING.md`, social 내부 관계 조회 문서를 갱신했다 | 사용자 결정 2026-12-24 |
| 2026-12-24 | PR #93 독립 검토 반영: D-V41-104에 이미지 차단 응답(`USER_PROFILE_NOT_FOUND`), 같은 예외 경로와 응답 시간 예산, `Cache-Control: no-store`, 검색 페이지·커서·묶음 호출 규칙, 채널 프로필·일괄 조회 적용을 더했다. auth 카탈로그(`e1-v0.1.0`·`v0.1.0-draft` `scopes.yaml`, `AUTH_INTERFACE.md`)의 `svc-user` 용도에 차단 확인을 추가했다(scope·클라이언트·계정 변경 없음). Q-07 행에 프로필 부분 사용자 확정을 표시했다 | PR #93 독립 검토 |
| 2026-12-24 | PR #93 재검토 반영: D-V41-104 검색 규칙을 고쳤다. social 조회에 실패한 묶음의 후보에는 일부 실패여도 장애 규칙(PUBLIC 유지, FOLLOWERS 제외)을 적용하고, 커서는 마지막으로 훑은 후보 기준으로 확정했다. 승인본 `community-v0.1.0`은 수정하지 않는다(D-V41-97). 루트 검증 스크립트가 v0.1.0을 승인 당시 e1 scope 카탈로그 고정 사본(`.github/contract-ci/fixtures/`)으로 검사하고, 고정 사본과 현재 e1이 `clients[].description` 외에는 같은지 따로 확인한다. `community-v0.2.0` `scopes.yaml`의 `svc-user` 설명은 e1과 같은 문구로 맞췄다(동결 대상 아님). `INTERNAL_RELATIONSHIP_LOOKUP.md`에 `svc-community` 허용은 auth C3 PR에서 추가할 예정임을 적었다 | PR #93 재검토 |
| 2026-12-24 | 배지 공개 보상 확인과 정의 code 결정 D-V41-105~110 추가. 서비스 scope `reward.badge:verify`와 클라이언트 `svc-challenge`를 auth 카탈로그(`v0.1.0-draft`·`e1-v0.1.0`·`community-v0.2.0` `scopes.yaml`, `AUTH_INTERFACE.md`)에 추가하고, reward OpenAPI에 내부 확인 API(`/api/v1/internal/` 관례에 맞춘 경로), badge OpenAPI에 공개 목록 노출 기준과 정의 `code`·`launchFlag` 필드를 반영했다. 루트 검증 스크립트는 승인본 `community-v0.1.0`의 고정 사본과 현재 e1의 차이로 이 두 항목을 허용한다. 카탈로그 코드 목록·HIDDEN 여부·조건은 넣지 않았다 | 사용자 결정 2026-12-24 |
| 2026-12-24 | PR #94 독립 검토 반영: D-V41-110을 확정했다(미출시 배지는 SYSTEM 지급만 허용, 관리자 수동 지급은 SYSTEM 지급, 자동 지급 거부, 이번 reward 구현 필수). badge·web-bff 공개 배지 목록을 reward-service PR #15의 커서 페이지로 맞추고, 관리자 생성 응답 `AdminBadge`에 `code`·`launchFlag`를 넣고 요청의 `launchFlag`를 선택(기본 true)으로 바꿨다. 예시 코드를 자리표시자로 바꾸고, 검증 스크립트가 허용 항목을 기대값과 정확히 비교하게 했다 | 사용자 결정 2026-12-24, PR #94 독립 검토 |
| 2026-12-24 | PR #94 재검토 반영: D-V41-110에 미출시 판정과 숨김의 관계(`launch_flag`만 판정, 출시된 숨은 배지는 Adventure 엔진 지급 가능, 숨김·미출시는 SYSTEM만, 자동 지급의 `ADMIN_GRANT` 차용 금지)와 자동 지급에서 미출시 배지를 건너뛰는 처리(예외·재시도·DLT 없음, 배지 ID만 기록)를 적었다. 소급 지급하지 않는다 | 사용자 결정 2026-12-24, PR #94 재검토 |
| 2026-12-24 | 꺌 연구·콘텐츠 랩(P1~P10) 결정(`Duet-DNN` 44행 + 미부여 3건) 및 2026-12-24 사용자 결정 반영: 충돌 6건(`DC-01`~`DC-06`)을 해소·개정하고 `D-V41-111`(작은 삽화 자동 검사 공개 예외, 기준 초안 사용자 확정 필요)·`D-V41-112`(TMDB·MusicBrainz·AniList 동시 개방, `D-V41-68` 개정)를 추가했다. `D-V41-18`·`68`·`72`·`75`·`76`·`78`·`83`, `Q-04`·`Q-09`·`Q-19`(권장 인원 7인)를 갱신하고, 평판 공개·AI 인상(옵트인·철회 즉시 삭제·Q-14 전 OFF)·희귀도(배지·칭호 적용, 획득자 히든 표시는 미결)·표시 단위 G(화면 표시만 G, 내부 `POINT`·BFF `pointBalance` 유지) 및 나머지 33행 조건부 승인을 반영했다. 배지·칭호 코드·총 개수·숨은 조건·봉인 결말 내용 및 개수는 기재하지 않았으며, 구현 계획은 [DUET_LAB_IMPLEMENTATION_PLAN.md](DUET_LAB_IMPLEMENTATION_PLAN.md)에 기록했다 | 사용자 결정(2026-12-24), 꺌 연구·콘텐츠 랩 결과 전달 |
| 2026-12-24 | D-V41-113 추가: 공개(ACTIVE·PUBLIC·출시) 배지·칭호의 희귀도는 미획득자를 포함해 모두에게 표시하고 "획득자에게만 표시" 안은 채택하지 않았다. `D-V41-76`·`Duet-D06`의 미결 표기, 구현 계획(`DUET_LAB_IMPLEMENTATION_PLAN.md`)과 `v0.1.0-draft/DECISIONS_PENDING.md`의 D-B07 행을 해소로 바꿨다. PR #96 검토 nit을 반영했다: 확인 필요 #5 행 상태 칸에 "작은 삽화 기준 초안 사용자 확정 필요"를 적고, `D-V41-18`·`68`·`72`·`75` 상태 칸에 2026-12-24 개정·보완 날짜를 달고, `D-V41-75` 보완 문구에 "운영자가 승인한" 한정어를 넣었다 | 사용자 결정 2026-12-24, PR #96 검토, reward-service PR #17, ai-team PR #99 |
| 2026-12-24 | D-V41-114(AI 유저의 AI 표시 방식)·D-V41-115(안내소 교대 기본값, KST 4구간·07/19시 교대·설정값)를 추가했다. D-V41-113 근거 ①의 참조를 `D-V41-110`에서 `D-V41-106`으로 정정하고, `BADGE_DEFINITION_EXPOSURE.md`와 `reward-service.openapi.yaml` 설명에 남아 있던 "획득자에게만 보이는 희귀도 표시는 미결" 문구를 D-V41-113 해소(공개 희귀도는 모두에게 표시)로 정리했다 | 사용자 결정 2026-12-24, Duet-D03·D04·D75, ai-agent-service PR #5, ai-team PR #99·#100 |
| 2026-12-25 | Wave 2 승인 결정 `D-V41-116~122`를 추가하고 기존 결정(`D-V41-15`·`29`·`82`·`83`·`98`·`111`), Duet 대조표·충돌 목록, 정책 표(`Q-02`·`Q-14`·`Q-23`·`Q-26`·`Q-32`·`Q-36`), [DUET_LAB_IMPLEMENTATION_PLAN.md](DUET_LAB_IMPLEMENTATION_PLAN.md) 및 `v0.1.0-draft/DECISIONS_PENDING.md`(`D-B02`·`D-B13`)를 갱신했다. `D-V41-116`(Q-26: 기본 재화 정식 표시 이름 `G`, 내부 `POINT` 유지, MN56 `tmp-`는 `DL-AS01a` 진행 시 별도 확인 후 폐기), `D-V41-117`(Q-23: 거래 수수료 5% 소각 확정, 경매 규칙은 Wave 3), `D-V41-118`(Q-36: 실재화 이동 0원 가상 원장 한정·flag OFF 유지, 활성화 별도 결정), `D-V41-119`(Q-14: 보존 기간 보류 유지, `DL-AI02` flag OFF 완료, Wave 3 `DL-D01b`·`DL-D01c` 전 재결정), `D-V41-120`(`D-V41-111` 작은 삽화 기준은 Wave 4 `DL-M01` 착수 시 확정, 그때까지 초안 유지), `D-V41-121`(Q-02·Q-32: 미생성 신규 저장소 6종은 Wave 2 미생성, 해당 Wave 착수 시 저장소별 사용자 승인, `D-V41-15`에 우선), `D-V41-122`(Community C1·Asset A1은 두 저장소 연결 즉시 Wave 2와 병행 착수, 동시 작업 최대 3개) | 사용자 결정 2026-12-25, Wave 2 승인 결정 |
| 2026-12-27 | D-V41-123에 확정 후 재판정·최초 사유 유지와 해제 후 확정 거절 재현을 명시하고 D-V41-101의 1차 202 적용 범위를 확정된 예약으로 한정했다. | 사용자 결정 2026-12-27, asset-service PR #3 |
| 2026-12-29 | D-V41-124 추가: 계정·본인 글·접속 기록의 보관 기간을 확정하고 `D-V41-119`·`Q-14`를 부분 확정으로 바꿨다. 나머지 기간의 보류와 `DL-AI02` flag OFF는 유지하고 `D-B13` 충돌은 미해결로 남겼다. ROADMAP, 구현 계획, `v0.1.0-draft/DECISIONS_PENDING.md`의 어긋나는 문구를 맞췄다 | 사용자 확인 2026-12-29, 노션 소통판 R-17 |
| 2026-12-30 | D-V41-125(런칭 기념 배지 `Duet-D07` 가입·첫 감상 기록 모두 출시 14일 안, 서버 `recordedAt` 판정)·D-V41-126(`SELF_REPORTED` 및 `PRIVATE` 포함 모든 공개 범위 인정)을 추가하고 `Duet-D07` 행과 `activity-v0.1.0-draft` 계약·스키마·예시·검사기에 반영했다 | 사용자 결정 2026-12-30, ai-team PR #120 |
| 2026-12-30 | D-V41-127(발행·회수 주간 지표 한 주 시작: 월요일 0시 `Asia/Seoul`, `AS02-D02` 해소)·D-V41-128(기본 재화 `G`/`POINT` 정수만 사용, `1G` 최소 단위 `precision = 0`, 5% 수수료 끝자리 처리는 `DL-AS01b`에서 결정, `AS02-D04` 해소)를 추가하고 `asset-core-v0.2.0` 계약·스키마·예시·검사기에 반영했다 | 사용자 결정 2026-12-30, ai-team PR #121 |
| 2026-12-30 | D-V41-129~131 추가(`DL-CM01`·`community-v0.3.0`) 및 사용자 결정·설계 해석 구분: `D-V41-129`(운영자·부운영자 마지막 접속 날짜 1개만 별도 동의 없이 저장·안내문 고지, 시각·이력 미저장, `D-V41-70`의 한정 예외; 승계 개시일로 접속 시기를 짐작할 수 있는 점은 수용하고 고지에 포함; 90일 삭제·안전 정지·장기 미접속 확인과 미확인의 구별은 설계 해석), `D-V41-130`(자동 승계와 선출 승계로 교체된 이전 운영자는 모두 `MEMBER`로 강등, 수동 이전 기존 규칙 유지), `D-V41-131`(일반 안건 정족수 30% 분모는 최근 30일 모임 내 활동 구성원, 투표는 개설 시점 재적자 모두 가능하며 그 표도 정족수에 포함; `openedAt` 스냅샷·투표 시점 재적·이후 가입자 제외는 설계 해석). `D-V41-70` 행에 `D-V41-129` 예외를 연결했다 | 사용자 결정 2026-12-30, ai-team PR #122 독립 검토·재검토 반영 |
| 2026-12-30 | D-V41-132(배지·칭호 정의 공개 범위의 프로필 표시 규칙, D-V41-56 대체)를 추가하고 정의 공개 상태 전달 이벤트·OpenAPI 초안에 반영했다 | 사용자 결정 2026-12-30 |
| 2026-12-30 | D-V41-133 추가. CM03-D10의 소유 주체·조회 scope 확정과 DL-A01 한정 승인 기록(미적용). 사용자 선택, 설계 판단, 계약 제안을 구분 | 사용자 결정 2026-12-30, ai-team PR #124 |
| 2026-12-31 | DL-A01 한정 승인에 `svc-social`의 `access-decisions` 호출 차단을 할당 선행조건으로 추가(미구현·미적용) | 사용자 결정 2026-12-31, ai-team PR #124 |
| 2026-12-31 | D-V41-133 보완: 공식 정책 조회는 `ACTIVE`일 때만 성공, AI 게시는 담당 AI 등록과 현재 멤버십 모두 필요. 게시 검증 기준은 설계 제안으로, AI 가입 방식 등은 미결로 구분(미구현·미적용) | 사용자 결정 2026-12-31, ai-team PR #124 |
| 2026-12-31 | D-V41-133 보완: 담당 AI 전용 멤버십(최초 시드, 자동 복구 없음), 플랫폼 관리자의 등록·제외·복구와 감사 기록, 회원 목록 AI 표시(회원 수·정원 제외). 앞 행의 AI 가입 방식 미결을 해소(미구현·미적용) | 사용자 결정 2026-12-31, ai-team PR #124 |

## V4.1 Decision Log 원문 (2026-12-01)

V4.1 지침 14절 원문이다. 제목 수준만 낮췄다. 미결 항목은 위 Q-36으로 관리한다.

### 14. Decision Log — 확정 방향과 미결 상세 정책

확정 요구 방향: 채널 계층, 공개/비공개와 범위, 권한/아이템/AI 채널 개설, 임시 채널, 통합 일정 및 개인 중요도 수정, 다중 재화와 아이템 분리, 권한 아이템, 교환 불가, 사용자 잠금/해제, AI 유저/리워드/인증/퀘스트/관리자 운영 기능, 프론트 시작 사용자 승인.

미결: 채널 직속 팀/상위 가입 규칙, 공개 기본값 및 외부 공유, 보존기간, Discord 동기화, 중요도 단계/알림 시간/상속 순서, 재화 발행권/교환/만료·정산, 개설권 소모·거래·양도, 아이템 귀속 및 잠금 예외, 보상량/희귀도/확률, 능력/퀴즈 평가 기준, 취향 축/가중치, 콘텐츠 라이선스, AI 모델·비용/빈도, 관리자 승인 범위, 상세 API/event/DB 스키마. 추천 기본값을 운영 확정 정책으로 가장하지 않는다. 특히 재화 발행, 강제 자산 변경, 접근권한 확대, 운영 비용은 별도 승인 정책 확인.
