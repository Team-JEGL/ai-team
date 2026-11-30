| Q-06 | 확정 2026-11-30 | v3 §3 작업 경로 해석 | **확정:** 현행 `C:AIprojects<repository>` 구조를 유지한다 | — || Q-05 | 확정 2026-11-30 | 닉네임 규칙 (D-B15) | **확정:** 2~20자, 한글·영문·숫자·밑줄만 허용한다. 중복을 허용한다. 변경은 30일에 1회만 할 수 있다 | E1-01 검색 || Q-04 | 확정 2026-11-30 | 프로필 공개 범위 (D-B12 확장) | **확정:** 닉네임, 이미지, 자기소개, 레벨은 로그인 사용자에게 기본 공개한다. 항목별로 PUBLIC·FOLLOWERS·PRIVATE를 설정할 수 있다. 검색 노출을 끌 수 있다. 비로그인 노출은 없다 | E1-01, social Privacy || Q-03 | 확정 2026-11-30 | platform-web 저장소 생성 시점 | **확정:** E1과 함께 생성한다. 계정은 ggyaal | T-G, FE 트랙 || Q-02 | 확정 2026-11-30 | 신규 서비스 저장소 생성 범위와 시점 | **확정:** 해당 Expansion Phase 착수 때 그 서비스 저장소만 비공개로 생성한다. 첫 대상은 social-service와 content-service(E1)다. 계정은 42jeelee | E1-02, E1-04부터 적용 || Q-01 | 확정 2026-11-30 | badge-service 폐지와 reward 흡수 | **확정:** badge-service를 만들지 않고 reward가 흡수한다. `config/repositories.psd1` 카탈로그 정리는 별도 PR로 한다. `badge_db`는 보존한다 | 카탈로그 정리 PR(별도) |# Decisions — Decision Log

이 파일이 v3 지시의 `DECISION_LOG.md` 역할을 한다(별도 파일 없음). 확정 ADR 색인, v3.0으로 추가·대체된 결정, 이미 사용자가 정한 정책, 제안 상태의 기술 결정, 사용자 결정이 필요한 정책, 변경 이력을 한곳에서 관리한다.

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
| 009 | Spring Security Authorization Server |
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
| 037 | platform-web 내부 관리자 |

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
| 048 | 초기 AI 연동은 공통 인터페이스·모듈. 독립 AI Gateway는 후속 | §12 | — |

## 이미 사용자가 정한 정책 (다시 묻지 않음)

v3와의 관계는 [ARCHITECTURE_GAP_ANALYSIS 6장](ARCHITECTURE_GAP_ANALYSIS.md#6-이미-결정된-정책과-v3의-정합성)에 있다.

| 결정 | 적용 | v3와의 관계 |
|---|---|---|
| JWT `aud`를 배열 또는 문자열로 수용 | 모든 Resource Server | 충돌 없음 |
| 토큰 엔드포인트 클라이언트 인증 `private_key_jwt` (D-C02) | 모든 서비스 클라이언트 | 충돌 없음 |
| 이메일 인증 완료 후 프로필 생성 (D-C03, `activated.v1`) | user-service | 충돌 없음 |
| 보상 지급은 Kafka 이벤트 | reward 소비, 이후 reward → asset | 충돌 없음 (D-V3-02) |
| 음수 정정 제외 (D-B11 일부) | reward 원장 V2 | 회수 요구와 긴장 관계 → Q-12 |
| 관리자 MFA 정책 (TOTP, 복구 코드, 대기·하드 잠금) | auth-service PR #8 | MODERATOR 적용 범위 확인 → Q-13 |
| 프로필 이미지 5MB, JPEG·PNG·WebP, JPEG 꼬리 잘라내기 | user-service PR #4 | 충돌 없음 |
| 탈퇴 후 데이터 처리 보류 (D-B13) | 전 서비스 | 증거·원본 보존 요구와 긴장 관계 → Q-14 |
| P0 결정 Q-01~Q-06 (2026-11-30) | badge 흡수, 저장소 생성 시점, platform-web 생성, 프로필 공개 범위, 닉네임 규칙, 작업 경로 | 충돌 없음. 내용은 아래 사용자 결정 표 |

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

P0 항목 Q-01~Q-06은 2026-11-30 사용자가 확정했다. 확정 내용은 표에 그대로 적었다. 남은 항목의 우선순위는 P1(해당 Expansion Phase 착수 전), P2(후반 Phase)다. **[비용]** 표시는 비용이 생길 수 있는 선택이다. 권장안은 제안일 뿐 확정이 아니다. 결정 전에는 값 없이 구조만 예약한다(AGENTS).

| ID | 우선 | 결정할 것 | 권장안 | 막히는 작업 |
|---|---|---|---|---|
| Q-01 | P0 | `config/repositories.psd1`에 남은 badge-service 항목(`Create = $true`) 정리 확인. Badge의 reward 소유는 v3 §8로 확정됐으므로 다시 묻지 않는다 | 별도 ai-team PR로 카탈로그 항목 제거(설정 변경이므로 승인 후). `badge_db`는 삭제하지 않고 보존 | 잘못된 자동 생성 위험(R-11) |
| Q-02 | P0 | 신규 9개 서비스 저장소 생성의 승인 범위와 시점 | Phase 착수 때 해당 서비스만 생성(E1: social, content). 비공개, 42jeelee, 카탈로그 등록 PR과 함께 | E1-02, E1-04 이후 전부 |
| Q-03 | P0 | platform-web 저장소 생성 시점 | E1과 함께 생성(ggyaal, Antigravity) | T-G, 모든 FE 트랙 |
| Q-04 | P0 | 프로필 공개 범위 (D-B12 확장: 타인 조회·검색·비로그인 노출) | 닉네임·이미지·자기소개·레벨은 로그인 사용자에게 기본 공개. 항목별 PUBLIC·FOLLOWERS·PRIVATE 설정. 검색 노출 끄기 지원. 비로그인 노출 없음 | E1-01, social Privacy |
| Q-05 | P0 | 닉네임 규칙 (D-B15) | 2~20자, 한글·영문·숫자·밑줄, 중복 허용(검색 결과에 프로필 이미지·자기소개로 구분), 변경은 30일에 1회 | E1-01 검색 |
| Q-06 | P0 | v3 §3 작업 경로(`backend`/`frontend`)의 해석 | 현행 `C:\AI\projects\<repository>` 유지. v3 표기는 역할 구분으로 해석 | 없음(확인용) |
| Q-07 | P1 | 팔로우 정책 | 공개 계정은 즉시 팔로우, 비공개 계정은 요청·승인. 차단하면 양방향 관계 해제, 뮤트는 피드에서만 숨김 | E1-02 |
| Q-08 | P1 | 그룹 기본 역할과 가입 방식 | OWNER·ADMIN·MEMBER. 가입 방식은 그룹별 선택(자유·신청 승인·초대 전용). 인원 상한은 설정값 | E1-03 |
| Q-09 | P1 | 콘텐츠 등록 권한·검수, 외부 API 제공자 **[비용 가능]** | 사용자 등록 허용 + 관리자 검수 후 공개. 초기에는 외부 식별자 저장만 하고, 외부 API 제공자는 약관·비용 확인 후 선택 | E1-05 |
| Q-10 | P1 | 활동 인증 수준 체계 | SELF_REPORTED, EVIDENCE_ATTACHED, PEER_CONFIRMED, EXTERNAL_VERIFIED 4단계. 소비 도메인이 최소 수준을 정함 | E2-01 |
| Q-11 | P1 | 계정 이용 제한·정지 집행 | 정지하면 세션 즉시 폐기 + 신규 토큰 발급 차단. 이미 발급된 JWT는 15분 만료(즉시 폐기는 기술 검증 미완) | E7-03, T-F |
| Q-12 | P1 | 보상 회수 정책 (D-B10)과 "음수 정정 제외"의 관계 | 음수 정정은 계속 쓰지 않음. 회수는 별도 REVOKE 원장 유형으로 하고 근거(제재·판결 ID) 필수. 포인트는 asset 동결 후 운영자 승인 차감. XP 회수 여부는 따로 결정 | E3-04 회수, E7 |
| Q-13 | P1 | 제재를 승인하는 운영 역할(MODERATOR 등)에 MFA 필수 적용 | 제재·자산 조치 권한이 있는 모든 운영 역할에 관리자 MFA 정책을 그대로 적용 | E7-00 |
| Q-14 | P1 | 탈퇴 데이터 보류의 해제 시점 (증거·원본 보존과 충돌) | E7 착수 전에 결정. 그 전까지 신규 서비스는 익명화가 가능한 구조만 갖춤 | E7-01 |
| Q-15 | P1 | 게시글·댓글 범위 경계 | 일반 게시판은 계속 제외. 숙의 의견·질문·반론과 활동 피드만 포함 | E4·E5 범위 |
| Q-16 | P1 | 반복 챌린지 초기화 시각·시간대 (D-B09) | Asia/Seoul 00:00 기본, 챌린지별 설정으로 확장 | E3-02 |
| Q-17 | P1 | 포인트 이관 전환(C1~C6)을 **운영 환경에서 실행**하게 될 경우의 승인과 시점. 현재 전제(운영 데이터 없음)에서는 개발 환경에서 실행하며 승인이 필요 없다. C0 준비와 리허설도 승인 없이 진행한다 | E6-01 완료와 MIGRATION_PLAN 3.6 리허설 통과 후, 운영 상점 개방 전 | 운영 실행 시 E6-02, E6-03 |
| Q-18 | P1 | 그룹 챌린지 보상 분배 기본 정책 | 기여도 비례 개인 지급 + 최소 기여 기준. 그룹 지갑은 후속 | E3-01, E3-04 |
| Q-19 | P2 | 재판 정책 값(최소 소명 기간, 심사자 선정, 항소 횟수) | 소명 72시간, 무작위 심사자 5인 + 이해관계 배제, 항소 1회 | E7-02 |
| Q-20 | P2 | 숙의 AI의 외부 모델 사용 여부, 제공자, 월 예산 **[비용]** | E5 초기에는 공통 인터페이스와 요약만. 외부 모델에는 공개 자료만 보내고 비공개 증거·개인정보는 보내지 않음. 월 예산 상한을 먼저 정함 | E5-04 |
| Q-21 | P2 | 숙의 첨부·콘텐츠 이미지 파일 정책 | 이미지는 프로필 정책 준용, 문서는 PDF 10MB | E5-02, E1-05 |
| Q-22 | P2 | 카카오톡·Discord 연동 **[비용]** | Discord(Bot·Webhook, 무료)를 먼저. 카카오 알림톡은 비용·사업자 요건 확인 후 | E9-02 |
| Q-23 | P2 | 수수료율, 경매 기간, 입찰 단위, 종료 연장 | 수수료 5%(포인트 소각), 경매 24시간~7일, 마감 5분 전 입찰 시 5분 연장, 입찰 단위는 현재가의 5% | E6-03, E8-01 |
| Q-24 | P2 | GitHub Team 전환(필수 리뷰·보호 규칙) **[비용]** | 보류 유지(병합 카드 운영). 저장소가 늘어나는 E1 이후 재검토 | 없음(R-06) |
| Q-25 | P1 | OCI 운영 서버 자원 확인과 증설 **[비용 가능]** | 현재 shape(OCPU·메모리·디스크)를 먼저 제공받아 E1 개발 배포 전에 검증 | OPS-01, E9 |
| Q-26 | P2 | 아이템 희귀도 체계, 운영 상점 가격, 재화 정식 명칭(D-B02) | E6 착수 전 별도 경제 설계 문서로 결정 | E6 |

기존 "미확정 비즈니스 정책"(아래)과 계약 초안의 D-B01~D-B16도 계속 유효하다. 위 표와 겹치는 항목은 Q 번호를 따른다.

## 미확정 비즈니스 정책 (v1.0)
플랫폼 명칭, 도메인, 재화 명칭, 활동별 XP/재화 지급량, 레벨별 필요 XP 및 초기 최대 레벨, 재화 소비처, 배지 등급 명칭, 반복 챌린지 초기화 시간/시간대, 보상 회수·정정, 프로필 공개 범위, 개인정보 보존 기간, 관리자 권한 매트릭스.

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
