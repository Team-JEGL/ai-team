# Roadmap — 기존 Phase + Expansion Roadmap (v3.0)

[꺌 신규 기획 비교와 단계별 백로그](GGYAAL_EXPANSION.md) — 통합 E2E부터 시작하는 의존 순서와 정책 결정 지점. 기존 Phase 번호와 승인 조건을 유지한다.

이 파일이 v3 지시의 `EXPANSION_ROADMAP.md` 역할을 한다(별도 파일 없음). 1장의 기존 Phase 표는 `scripts/TeamJegl.Progress.psm1`의 `Read-Roadmap`이 읽는다. 이 함수는 `| 두 자리 숫자 이름 |`로 시작하는 행을 Phase로 인식하므로, **다른 표의 행은 두 자리 숫자로 시작하지 않게 한다**(Expansion은 `E0`~`E9`). 이 파일을 바꾸면 해시가 달라진다. 진행 파일이 생긴 뒤에는 `Update-ProgressRoadmap`으로 대조한다(현재 진행 파일은 없음, GAP-19).

V4.1(2026-12-01) 반영: V4.1 실행 로드맵 원문은 6장, V4.1 Phase와 기존 번호의 대응·첫 병렬 묶음·프론트 차단 Task는 7장에 있다. V4.1 Phase는 Phase 행으로 추가하지 않았다(7.1). 1~5장의 v3 내용은 기록으로 남긴다. 2026-12-01 실제 진행 상태는 [ARCHITECTURE_GAP_ANALYSIS 9.4](ARCHITECTURE_GAP_ANALYSIS.md)에 있다. Wave 0, T-0, T-A, T-B, T-C, T-D, T-E, T-H는 병합됐다.

## 1. 기존 Phase (v1.0, 번호 유지)
공통 플랫폼 독립 Phase. AI 개발팀 구축과 Project-C는 제외. 기존 구현을 확인하고 완료된 작업은 반복하지 않는다. 모든 단계에 해당 CI/리뷰/보안 기준을 적용한다.

| Phase | 작업 | 완료 기준 |
|---|---|---|
| 01 Kafka | KRaft, UI, Compose, 볼륨, Health Check, 설정 및 문서 | 실행/UI, Produce/Consume, 내부/호스트 연결, 재시작 영속성, Secret 검사, CI/PR 승인 |
| 02 Data | PostgreSQL, Redis, DB/계정 분리, 백업 스크립트 | 정상 실행, 접근 분리, 영속성, 백업 복구 |
| 03 Foundation | platform-common, 멀티모듈, Packages, CI, 계약 검증 | 빌드/테스트, 패키지 배포 및 소비, 필수 검사, 버전 호환성 |
| 04 Auth | 가입, OAuth/OIDC, 소셜 연동, JWT/JWKS, MFA, 세션, 이벤트 | 로그인/토큰/연동, 세션 폐기 및 재사용 대응, 관리자 MFA, 이벤트 중복 대응 |
| 05 User | 프로필, 설정, 이미지, 계정 이벤트, 탈퇴 연동 | 생성/중복 방지, 조회/수정, 접근 권한 |
| 06 Web | BFF, React/Vite, 세션, 레이아웃, 가입/로그인/프로필, i18n | 웹 인증, 브라우저 토큰 미저장, 프로필, E2E |
| 07 Reward | XP, 레벨, 재화, 원장, 관리자 조정, 이벤트 | 레벨 산정, 적립/차감, 중복·동시성·원장 일치·순환 방지 |
| 08 Challenge | 유형, 참여, 진행, 기간, 완료 이벤트, 보상 | 유형별 완료, 기간, 중복 완료/보상 방지, Reward 연동 |
| 09 Badge | 정의, 자동/수동 지급, 회수, 등급, 숨김, 중복 정책 | 지급, 중복/노출 정책, 프로필 및 챌린지/레벨 이벤트 연동 |
| 10 Notification | 웹 알림, 이메일, SSE, 읽음, 이벤트 | 생성/조회, SSE 재연결, 이메일, 중복 및 접근 검증 |
| 11 Admin | 계정, 챌린지, 배지, XP/재화, 레벨, 권한, 감사 | 기능별 권한, 일반 사용자 차단, 감사, MFA |
| 12 Operations | Nginx, HTTPS, Secret, 모니터링, Discord, 배포, 백업 | HTTPS, 포트 차단, 알림, 배포/롤백, 복구 |
| 13 Integration | E2E, 보안, 성능, 동시성, 장애 복구, OCI 자원 | 핵심 흐름, 일관성, 중복 방지, 권한, 자원, 출시 차단 결함 해결 |
| 14 Production | OCI 배포, 도메인, 최종 보안, 운영 문서 | 사용자 승인, Health Check, 핵심 흐름, 모니터링, 백업/롤백, 인수인계 |

Phase 04 이전에 최소 이메일 전달 기능을 확보하고 Phase 10에서 통합한다. 이미지 기능 이전에 Object Storage를 확보한다. 각 단계에서 지속 검증한다.

핵심 통합 흐름: 회원가입 → 프로필 생성 → 챌린지 참여/완료 → XP·재화 지급 → 레벨 산정 → 배지 지급 → 알림 → 프로필 반영.

## 2. Expansion Roadmap (v3.0 원문)

### 11. 개발 로드맵

기존 Phase 번호와 구분하여 Expansion Roadmap으로 관리한다.

#### Expansion Phase 0 — Assessment

- 기존 저장소 및 PR 검토
- 현재 구현 상태 확인
- 기존 API 및 이벤트 계약 검토
- Architecture v3.0 Gap Analysis
- 데이터 마이그레이션 계획
- 의존성 그래프
- 신규 Task 및 Workflow 구성

#### Expansion Phase 1 — Community & Content

- User Service 확장
- Social Service
- Content Service
- 그룹 및 팔로우
- 콘텐츠 카탈로그

#### Expansion Phase 2 — Activity & Schedule

- Activity Service
- Schedule Service
- Notification 연동
- 통합 캘린더

#### Expansion Phase 3 — Challenge & Competition

- 개인, 그룹, 전체 챌린지
- 공동 목표 및 기여도
- 개인 및 그룹 대결
- 활동 이벤트 연동

#### Expansion Phase 4 — Preference & Recommendation

- 개인 콘텐츠 순위
- 컬렉션
- 범용 추천서
- Recommendation Service
- 기본 취향 분석

#### Expansion Phase 5 — Deliberation

- 범용 절차 엔진
- 예약 진행
- 참여자 모집
- 문서 및 의견 제출
- 투표 및 결론
- 일정 및 챌린지 실행 연동
- AI 참여 및 요약

#### Expansion Phase 6 — Economy

- Asset Service
- Reward Service 연동
- 아이템 및 인벤토리
- 포인트 원장
- 운영 상점
- 사용자 교환 및 선물

#### Expansion Phase 7 — Moderation & Trial

- 신고 시스템
- 사건 및 조사 관리
- 재판 템플릿
- 증거 및 소명
- 평결 및 항소
- 제재 연동

#### Expansion Phase 8 — Advanced Features

- 사용자 거래 시장
- 경매 및 입찰
- 거래 시세
- 공동체 거버넌스
- 고급 숙의 템플릿
- 고급 추천

#### Expansion Phase 9 — Integration

- 전체 서비스 통합 검증
- 운영 환경 검증
- 성능 및 보안 검증
- 외부 메신저 연동
- Project-C 연동 계약

각 Phase는 기본 의존성을 나타낸다.

독립적으로 개발 가능한 작업은 병렬로 진행한다.

Web BFF와 프론트엔드는 각 Phase의 백엔드 작업과 병렬로 진행한다.

> **V4.1 §3에 따라 바로 위 문장의 프론트엔드 부분은 무효다(2026-12-01).** 기준은 7.4와 [AGENTS "프론트엔드 승인 상태"](AGENTS.md)다. 서버 측 Web BFF API·OpenAPI·DTO·계약 테스트만 백엔드와 병렬로 진행한다. 사용자용 화면과 Admin Console UI는 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`이다. 사용자가 범위를 명시해 승인하기 전에는 시작하지 않는다. 백엔드 계약 승인은 프론트 승인이 아니다. 위 문장은 v3 원문이므로 지우지 않고 남긴다.

### 2.1 Expansion Phase 완료 기준

| ID | 완료 기준 (이 기준을 모두 충족해야 다음 Phase의 필수 선행으로 인정) |
|---|---|
| E0 Assessment | 이 문서 세트 병합, Wave 0 PR 처리, P0 결정(Q-01~Q-06) 회신 — 2026-11-30 확정 |
| E1 Community & Content | user 타인 조회·검색·공개 범위, social 팔로우·차단, community 그룹(공간)·초대(D-V41-07), content 카탈로그·카테고리·검색·검수, 각 서비스 계약 테스트·CI, BFF·웹 화면, 프로필 이벤트 발행 |
| E2 Activity & Schedule | 활동 기록·인증·중복 방지·정정, 일정·반복·참석·타임존, 예약 알림, 통합 캘린더 BFF·웹 |
| E3 Challenge & Competition | 개인·그룹·전체 챌린지, 공동 목표 정책, 기여도, 대결 5유형·측정 방식, Activity 이벤트 진행, reward 배지·XP 지급과 결과 이벤트 |
| E4 Preference & Recommendation | 개인·카테고리·사용자 정의 순위, 컬렉션, 범용 추천서(모든 발송 조합·복수 리소스·수신 정책), 규칙 기반 추천 |
| E5 Deliberation | 템플릿 버전 고정, 예약 진행, 단계·전이, 참여자 모집, 문서·제출·버전, 투표·결론(소수 의견 포함), 실행 요청(schedule·challenge), AI 요약(정책 Q-20 반영) |
| E6 Economy | asset 아이템·인벤토리·지갑·예약·원장(ACID), 포인트 이관 C0~C6(쓰기 중지 전환), 운영 상점, 교환·선물, 중복·음수·복제 방지 동시성 테스트 |
| E7 Moderation & Trial | 신고·조사·사건, 재판 템플릿 필수 정책, 증거·소명, 평결·항소, 제재 승인(운영자 MFA)과 소유 서비스 집행 |
| E8 Advanced Features | 거래 시장, 경매·입찰·연장, 시세, 공동체 거버넌스, 고급 숙의 템플릿, 고급 추천 |
| E9 Integration | 전체 통합 E2E, 운영 환경(OCI) 검증, 성능·보안·동시성·장애 복구, Discord·카카오톡, Project-C 연동 계약 |

**V4.1 §3 적용(2026-12-01).** 위 완료 기준의 웹 화면 항목(E1 "BFF·웹 화면", E2 "통합 캘린더 BFF·웹" 등)은 다음처럼 나눈다.
- 서버 측 BFF 부분은 그대로 완료 기준이다.
- 웹 화면 부분은 프론트 시작 사용자 승인 전에는 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`로 표시한다. 이 상태가 다음 Phase의 백엔드 작업을 막지 않는다.
- 화면 작업을 시작하거나 위임하는 근거로 쓰지 않는다.

## 3. 기존 Phase 04부터 14까지의 이관

기존 번호(01~14)는 1장 표에 그대로 남긴다. 아래 표는 각 Phase에 남은 작업이 Expansion Roadmap의 어디로 가는지를 보여 준다. 기존 Phase는 새 Expansion 작업이 모두 끝나야 완료로 판정한다.

| 기존 Phase | 남은 작업 (ARCHITECTURE_GAP_ANALYSIS 2.3) | 이관 위치 |
|---|---|---|
| Phase 03 Foundation | 공통 계약 배포, 패키지 배포·소비, common-security, 계약 CI | Wave 1 T-A → E1 선행. common-security는 E1 신규 서비스 골격에서 필요할 때 |
| Phase 04 Auth | 외부 계정 연결(소셜) | E1 (E1-07). 실제 앱 등록은 사용자 조치 |
| Phase 04 Auth | 일반 사용자 선택 MFA 확인, Back-Channel Logout(D-C19), `registered.v1` | E1 백로그 (E1-08) |
| Phase 04 Auth | 관리자 역할 부여·roles claim | E7 착수 전 (D-B16과 함께, E7-00) |
| Phase 04 Auth | `withdrawn.v1`·탈퇴 연동 | 보류(사용자 결정). 계정·본인 글·접속 기록의 보관 기간은 확정(D-V41-124). 탈퇴·삭제 기능은 설계 승인 뒤 재개하며 나머지는 Q-14에서 결정 |
| Phase 05 User | 이미지 API | Wave 0 (user-service PR #4) |
| Phase 05 User | 프로필 이벤트, 레벨 조회 모델 | Wave 2 T-E |
| Phase 05 User | 타인 조회·검색·공개 범위 | E1 (E1-01) |
| Phase 06 Web | BFF 조합, platform-web | E1부터 각 Phase의 서버 측 BFF 트랙(E*-BFF). **FE 병행 트랙과 platform-web은 V4.1 §3에 따라 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`**(7.4) |
| Phase 07 Reward | 결과 이벤트 발행 | Wave 1 T-B |
| Phase 07 Reward | 관리자 조정 | E7 착수 전 (D-B16, 음수 정정 제외 유지) |
| Phase 07 Reward | 포인트 | E6 (이관) |
| Phase 08 Challenge | 게시 API, 시스템 이벤트 진행, 반복형(D-B09) | E3 |
| Phase 09 Badge | 배지 전체 | E3 (reward Badge 모듈) |
| Phase 10 Notification | SSE 상한 | Wave 0 (notification-service PR #4) |
| Phase 10 Notification | 예약 알림·수신 정책·신규 카테고리 | E2 (이후 각 Phase에서 카테고리 추가) |
| Phase 10 Notification | Discord·카카오톡 | E9 |
| Phase 11 Admin | 관리 API·화면 | 각 E Phase의 관리 기능(서버 측 Admin API) + E7. 권한 매트릭스 D-B16 필수. **관리 화면(Admin Console UI)은 V4.1 §3에 따라 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`** |
| Phase 12 Operations | Nginx·HTTPS·Secret·모니터링·배포·백업 | OPS 횡단 트랙(E1~E9 병행), 완료 검증은 E9 |
| Phase 13 Integration | 통합·보안·성능·OCI 자원 | E9 |
| Phase 14 Production | OCI 배포 | E9 이후 별도 게이트. 기존 번호를 유지하고 사용자 승인 필수 |

## 4. 신규 개발 Task 목록

### 4.1 입력 계약의 고정 (버전·위치)

현재 계약 입력은 두 가지다. 작업은 아래에 고정한 버전만 입력으로 쓴다. 입력이 바뀌면 새 버전을 만들고 이 표를 고친다.

| 입력 | 버전 | 현재 위치 | 저장소 포함 여부 |
|---|---|---|---|
| 계약 초안(봉투, Problem, 서비스별 OpenAPI·이벤트 스키마·예시, `tools/validate-contracts.mjs`) | `v0.1.0-draft` (2026-11-28). 원본 고정값: 아래 명령의 SHA-256 `221ba3b58e141cfb5ddde7b7ea0dce742b0f7940852fac7ec2782dcd5dfb3684` | `.ai/cezar/artifacts/c5a31a0c-5d1f-4f94-a576-58e5194b9fdc/contracts/` (Git 미추적, `.ai/`는 ignore 대상) | **포함한다.** T-0에서 ai-team `contracts/common-platform/v0.1.0-draft/`로 옮긴다. `tools/last-run-output.txt`(실행 로그)는 빼고, `VERIFICATION.md`의 로컬 사용자 경로는 `<yaml-dist-path>`로 바꾼다. 비밀과 로컬 설정 파일은 포함하지 않는다 |
| v3 공통 참조 모델 | `v0` = [EVENT_CONTRACT_PLAN 4.3](EVENT_CONTRACT_PLAN.md#43-공통-참조-모델-v3-7-스키마-초안)의 스키마 (이 PR) | 이 문서 세트 | T-A가 `platform-common/common-contracts`에 `1.0.0`으로 확정 |

고정값 확인 명령(계약 폴더 안에서 실행): `find . -type f ! -name last-run-output.txt | sort | xargs sha256sum | sha256sum`. 검증은 두 번에 나눈다.

1. **원본 검증.** T-0은 이관 전에 원본 폴더에서 위 명령을 실행해 원본 고정값과 일치함을 보인다.
2. **정제본 검증.** `VERIFICATION.md`의 경로를 치환하면 전체 해시가 원본과 달라진다. 그래서 T-0은 다음 둘을 기록한다.
   - 치환하지 않은 나머지 파일 각각의 SHA-256이 원본과 같음
   - 정제본 전체의 새 고정값

   이후 작업은 정제본 고정값을 입력으로 쓴다. 정제본 고정값은 T-0 PR에서 확정해 이 표에 추가한다.

### 4.2 작업 표

ID 규칙: `T-*`는 지금 시작할 수 있는 작업, `E<n>-<nn>`은 해당 Phase 작업이다. 저장소가 없는 서비스의 작업은 해당 Phase 착수 때 그 서비스 저장소를 공개로 생성하고 Secret scan CI를 필수로 적용한다(Q-02, D-V41-15).

공통 완료 기준(모든 구현 작업):
- TDD 테스트를 추가한다.
- 기존 CI를 통과한다(ktlint, detekt, Kover 80%, Secret 스캔).
- 생산자·소비자 계약 테스트를 둔다.
- 구현 AI와 다른 AI의 리뷰를 기록한다.
- PR 본문에 검증 결과를 적는다.

"계약 인계점"은 그 작업이 다음 작업에 넘기는 고정 산출물이다.

| ID | 저장소 | 작업 | 선행 (필수) | 핵심 완료 기준 | 계약 인계점 | workflow |
|---|---|---|---|---|---|---|
| T-0 | ai-team | 계약 초안 `v0.1.0-draft` 이관 | — | 4.1 고정값 일치, 검증 스크립트 PASS·FAIL 0 출력 첨부, 로컬 경로·로그 제외 | `contracts/common-platform/v0.1.0-draft/` | team-jegl-quick-task |
| T-A | platform-common | 공통 계약 산출물 모듈 | T-0 | 5장 Wave 1 참조 | `common-contracts` 1.0.0 스키마와 `$id` | team-jegl-feature |
| T-B | reward-service | XP·레벨 결과 이벤트 Outbox 발행 | T-0 | 5장 Wave 1 참조 | `reward.experience.granted.v1`, `reward.level.increased.v1` 발행 | team-jegl-feature |
| T-C | ai-team (계약) | E1 계약 초안: user 확장, social, content | 작성: T-0. **최종 검증·승인: T-A 병합** | 5장 Wave 1 참조. **완료(2026-12-01): #11 병합, Codex `893495cb` 독립 재검토 승인, T-A 1.0.0 기준 검증 PASS** | `contracts/common-platform/e1-v0.1.0/` | team-jegl-complex-feature |
| T-D | infrastructure | 멱등 DB·계정 프로비저닝, Topic·DLT 선언 목록 | — | 기존 볼륨에 신규 DB 추가 재실행 테스트, 기존 6개 DB 무변경, CI 스모크 | Topic·DB 선언 파일 | team-jegl-devops |
| T-E | user-service | 프로필 이벤트 발행, 레벨·XP 조회 모델 | T-B | `user.profile.created/updated.v1` 생산자 테스트, reward 이벤트 재수신 멱등 | `user.profile.events` | team-jegl-feature |
| T-F | auth-service | `account_restriction` 골격 | Q-11 | E7로 연기 가능 | — | (E7) |
| T-G | platform-web | **`BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4, Q-31)**. 승인 때 저장소 생성(ggyaal, Q-31 확정 2026-12-02로 Q-03 대체), 앱 골격, 로그인·프로필 화면 (화면 목록·API 요구사항 문서만 사전 작성 허용) | 프론트 시작 사용자 승인 | 승인 범위 내 화면·Vitest·Playwright (Mock 기반 화면 구현도 승인 전 금지) | — | team-jegl-feature |
| T-H | ai-team | 진행 자동화의 E 단계 추적 | — | `Read-Roadmap`이 01~14와 E0~E9를 함께 읽고 기존 진행 파일 호환 | — | team-jegl-feature |
| E1-01 | user-service | 타인 프로필 조회, 검색, 공개 범위 | T-C 승인 — **충족**(ai-team #11 HEAD `270c46a`, Codex 독립 재검토 `893495cb` 승인, T-A 1.0.0 기준 검증 PASS, 2026-12-01) | 공개 범위별 노출 테스트(Q-04 확정값: 로그인 사용자 기본 공개, 항목별 3단계, 검색 노출 끄기, 비로그인 차단), 닉네임 규칙(Q-05 확정값) 검증, 기존 `/profiles/me` 회귀 없음 | user OpenAPI 확장 | team-jegl-feature |
| E1-02 | social-service | 저장소 골격 + Relationship | T-A, T-C 승인, T-D, Q-07 확정(D-V41-11·16) | 팔로우부터 착수(공개 계정 즉시, 비공개 계정 요청·승인, 맞팔로우). 차단은 양방향 관계 해제, 상호 재팔로우·프로필 조회·검색 금지(재팔로우·조회·검색 금지는 Engineering Manager 해석), 상대 통지 없음. 뮤트는 피드에서만 숨김 | `social.relationship.events` | team-jegl-complex-feature |
| E1-03 | community-service(신규, D-V41-07로 social에서 재배정) | CommunitySpace(CREW/TEAM)·Membership·SpaceRole·Invitation. social에는 Group을 구현하지 않는다 | V41-C1 승인, community 저장소 생성(Q-32 community 부분 확정 D-V41-13: 착수 때 공개 생성), 카탈로그·인프라 준비 완료, Q-08 확정(D-V41-17) | OWNER·ADMIN·MEMBER, 공간별 자유 가입·신청 승인·초대 전용, 설정 가능한 인원 상한, 역할 권한, 초대와 추천 구분, PrincipalRef `GROUP`·ResourceRef `group` 호환 | `community.space.events`·`community.membership.events`, 멤버십 조회 API (`social.group.events`는 superseded) | team-jegl-feature |
| E1-04 | content-service | 저장소 골격 + Catalog·Category·Tag·Search·External ID | T-A, T-C 승인, T-D | 카테고리부터 착수, 카테고리 데이터 확장(코드 변경 없이 추가), 외부 API 식별자 저장. D-V41-68의 연동 조건 충족 전에는 호출 금지(Q-09) | `content.catalog.events` | team-jegl-complex-feature |
| E1-05 | content-service | 등록·검수, 상하위 관계, 공개 설정 | E1-04, Q-09(D-V41-67·68) | 첫 활동 때 공급처 확인 콘텐츠 자동 등록·승인, 공급처에 없는 요청만 AI 또는 관리자 검증, 비공개 접근 차단. 약관을 검증한 한 곳부터 연결하며 공급처 선택과 비용은 연결 전 사용자 별도 승인 | — | team-jegl-feature |
| E1-06 | web-bff / platform-web | 프로필·팔로우·그룹·콘텐츠 조합 API와 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E1-01·02·03·04 계약 (T-G는 화면 부분에만 선행) | 부분 실패 처리, CSRF, E2E | BFF OpenAPI E1 | team-jegl-feature |
| E1-07 | auth-service | 외부 계정 연결(Google·Kakao·Discord) | 외부 앱 등록 | 소유권 양쪽 인증, 이메일 자동 병합 금지 | — | team-jegl-complex-feature |
| E1-08 | auth-service | 일반 MFA 확인, Back-Channel Logout, `registered.v1` | — | D-C19 반영, 세션 폐기 전파 테스트 | `auth.account.registered.v1` | team-jegl-feature |
| E2-01 | activity-service | 정의·기록·수동 인증·중복 방지·정정·이벤트 | E1-04, Q-10 | 동일 활동 중복 거부, 정정 이력 보존 | `activity.record.events` | team-jegl-complex-feature |
| E2-02 | schedule-service | 일정·반복·종일·참석·인원·타임존·공개 범위 | E1-03 | 타임존·DST 경계, 인원 초과 동시성 | `schedule.events`, commandType `schedule.create-entry` | team-jegl-complex-feature |
| E2-03 | notification-service | 예약 알림, 수신 정책, 카테고리 확장(V5) | E2-02 | 수신 거부 존중, 직전 버전 롤백 절차 | — | team-jegl-feature |
| E2-04 | activity-service | 외부 API 인증 | E2-01, 제공자 결정 | 인증 수준·출처 기록 | — | team-jegl-feature |
| E2-05 | web-bff / platform-web | 통합 캘린더, 다가오는 일정 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E2-02 (T-G는 화면 부분에만 선행) | 일·주·월 조회, 타임존 표시 | BFF OpenAPI E2 | team-jegl-feature |
| E3-01 | challenge-service | ParticipationScope·PrincipalRef 참여(V2), 공동 목표 정책, 기여도 | E1-03 | 4개 공동 목표 정책, v1·v2 병행 발행(아래) | `challenge.participation.completed.v2`, commandType `challenge.create`·`challenge.request-change` | team-jegl-complex-feature |
| E3-02 | challenge-service | Activity 이벤트 진행 입력, 게시 API, 반복형 | E2-01, Q-16 | 활동 재수신 멱등, 도메인 유효성 검증 | — | team-jegl-feature |
| E3-03 | challenge-service | Competition 모듈, `challenge.competition.events` | E3-01 | 5유형·6측정 방식 판정 테스트 | `challenge.competition.events` | team-jegl-complex-feature |
| E3-04 | reward-service | Badge·Achievement, `badge.award.events` 발행, `reward.grant.events`(XP·BADGE) | T-B | **badge 봉투 호환 테스트**(EVENT_CONTRACT_PLAN 4.1-4), 모든 출처를 합산한 사용자·배지별 `max_award_count`(사용자 결정), 기본값 1 및 상한 도달 시 배지만 생략하고 XP·포인트 정상 지급(Engineering Manager 해석). 출처는 DECISIONS D-V41-19 참조 | `badge.award.granted.v1`, `reward.grant.issued.v1` | team-jegl-feature |
| E3-05 | web-bff / platform-web | 챌린지·대결 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E3-01, E3-03 (T-G는 화면 부분에만 선행) | 개인·그룹·전체 참여 화면 | BFF OpenAPI E3 | team-jegl-feature |
| E4-01 | content-service | 좋아요·평점·순위·컬렉션·관심 | E1-04 | 순위 재정렬 동시성 | `content.preference.events` | team-jegl-feature |
| E4-02 | social-service | 범용 추천서 (그룹 멤버십은 community API 사용, D-V41-07) | E1-03, T-A | 개인·그룹 4개 조합, 복수 ResourceRef, 그룹 명의 실행자 기록, 수신 정책, 수신만으로 가입·참석 확정 안 됨 | `social.recommendation.events` | team-jegl-complex-feature |
| E4-03 | recommendation-service | 저장소 + 규칙 기반 추천, 취향 일치율 | E4-01, E2-01, E1-02 | 허용된 관계만 사용, 비공개 데이터 제외 | 추천 API | team-jegl-complex-feature |
| E4-04 | web-bff / platform-web | 콘텐츠 순위·컬렉션·추천서·추천 피드 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E4-01, E4-02, E4-03 계약 (T-G는 화면 부분에만 선행) | 추천서 보낸·받은 목록, 읽음·반응 | BFF OpenAPI E4 | team-jegl-feature |
| E5-01 | deliberation-service | 절차 엔진·템플릿 버전·단계·전이·예약 진행 | E1-03 | 진행 중 절차의 템플릿 버전 고정 | `deliberation.procedure.events` | team-jegl-complex-feature |
| E5-02 | deliberation-service | 참여자·역할·모집, 문서·제출·버전·접근 권한 | E5-01, Q-21 | 본 진행 전 제출, 원본 보존 | — | team-jegl-complex-feature |
| E5-03 | deliberation-service | 토론·투표·결론·소수 의견, 실행 요청 | E5-02, **E2-02**(schedule commandType), **E3-01**(challenge commandType) | 등록되지 않은 commandType 거부, 실행 상태 추적 | `deliberation.resolution.events` | team-jegl-complex-feature |
| E5-04 | deliberation-service | AI 참여·요약, 공통 Gateway 인터페이스 사용 | E5-03, AMC-G1 계약. 외부 호출은 AMC-G3 및 Q-20 승인 | AI 의견 구분, 외부 전송 범위 검증, AI 중단·제어 저장소 장애 중 일반 숙의 절차 계속 진행 | — | team-jegl-complex-feature |
| E5-05 | web-bff / platform-web | 숙의 목록·진행·문서 제출·투표 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E5-02, E5-03 계약 (T-G는 화면 부분에만 선행) | 역할별 화면 권한 | BFF OpenAPI E5 | team-jegl-feature |
| E6-01 | asset-service | 저장소 + Item·Inventory·Wallet·Reservation·Ledger | T-A, T-D | 중복 지급·결제·판매, 복제, 음수 잔액 방지 동시성 테스트 | asset API, `asset.transaction.events` | team-jegl-complex-feature |
| E6-02 | reward-service / asset-service | 포인트 이관 C0~C6(쓰기 중지 전환) | E6-01, E3-04, MIGRATION_PLAN 3.8 미해결 항목 결정. 운영 실행 시에만 Q-17 | MIGRATION_PLAN 3.6 리허설 전 항목 통과, C4 대사 0건, 3.5-B·C 통과 | 호환 조회·차감 API | team-jegl-complex-feature |
| E6-03 | commerce-service | 저장소 + Shop·Order·Gift·Exchange·Transfer | E6-02 C6 완료 | 예약→확정 원자성, 실패 시 해제 | `commerce.transaction.events` | team-jegl-complex-feature |
| E6-04 | web-bff / platform-web | 인벤토리·지갑·상점 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E6-01, E6-03 계약 (T-G는 화면 부분에만 선행) | 잔액·이력·구매 흐름 E2E | BFF OpenAPI E6 | team-jegl-feature |
| E7-00 | auth-service | 역할 부여·roles claim, MODERATOR MFA | D-B16, Q-13 | 역할 변경 시 세션 폐기 | roles claim | team-jegl-feature |
| E7-01 | moderation-service | 저장소 + 신고·조사·사건·증거 보존 | E7-00, Q-14 | 신고 횟수만으로 제재 안 함 | `moderation.report.events` | team-jegl-complex-feature |
| E7-02 | deliberation / moderation | 재판 템플릿 필수 정책, 소명, 평결, 항소 | E5-03, E7-01, Q-19 | 일반 사용자가 필수 정책 제거 불가 | `moderation.sanction.events` | team-jegl-complex-feature |
| E7-03 | 각 소유 서비스 | 제재 집행 | E7-01 | 소유 서비스별 집행·해제 | — | team-jegl-feature × 서비스 |
| E7-04 | web-bff / platform-web | 신고·사건·재판·제재 관리 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E7-01, E7-02 계약, E7-00 (T-G는 화면 부분에만 선행) | 운영자 MFA·권한별 화면 | BFF OpenAPI E7 | team-jegl-feature |
| E8-01 | commerce-service | Marketplace·Auction·Bid·연장·Price History | E6-03, Q-23 | 마감 경합, 연장 정책 | `commerce.auction.events` | team-jegl-complex-feature |
| E8-02 | deliberation-service | 공동체 거버넌스·고급 템플릿 | E5-03 | 일반 권한으로 제재·강제 이전 불가 | — | team-jegl-feature |
| E8-03 | recommendation-service | 고급 추천 | E4-03, 데이터 축적 | 오프라인 평가 지표 | — | team-jegl-feature |
| E8-04 | web-bff / platform-web | 거래 시장·경매장·시세·거버넌스 화면 (서버 측 BFF API·OpenAPI는 진행 가능, 화면은 차단) | **화면: 프론트 시작 사용자 승인 — `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(V4.1 §3, 7.4)**. BFF API: E8-01, E8-02 계약 (T-G는 화면 부분에만 선행) | 입찰·마감 표시 E2E | BFF OpenAPI E8 | team-jegl-feature |
| E9-01 | 전체 | 통합 E2E·성능·보안·장애 복구·OCI 자원 검증 | E1~E8 | 핵심 흐름, 실측 자원표 갱신 | — | team-jegl-qa |
| E9-02 | notification-service | Discord·카카오톡 연동 | Q-22 | 공식 API, 수신 동의 | — | team-jegl-feature |
| E9-03 | ai-team (계약) | Project-C 연동 계약 | T-A | ResourceRef namespace `project-c` | Project-C 계약 | team-jegl-complex-feature |
| OPS-01 | infrastructure | Nginx·HTTPS·Secret·모니터링·백업 복구 검증·자원 상한 | T-D | 포트 차단, 자원 실측 | — | team-jegl-devops |

**v1·v2 병행 발행 기준(E3-01).** 같은 개인 완료에 대해 v1과 v2가 함께 나가는 기간에도 reward 지급과 notification 알림은 각각 한 번만 일어나야 한다. 이를 위해 두 이벤트에 같은 `completionId`를 둔다. 소비자는 type이 아닌 비즈니스 키(`completionId`·보상 종류, 알림은 카테고리·`completionId`)로 중복을 막는다. 다음 경우를 테스트한다.
- v1만 아는 소비자
- v2만 아는 소비자
- 두 type을 모두 구독한 소비자

## 5. 담당 에이전트와 병렬 실행 계획

배정 원칙은 `policies/global-instructions.md`를 따른다.
- 백엔드 구현: Codex(1순위)
- 설계와 리뷰: Claude
- 프론트엔드: Antigravity(ggyaal 계정). **V4.1 §3에 따라 사용자 승인 범위 안에서만 배정한다. 승인 전에는 프론트 Task를 위임하지 않는다**

구현과 리뷰는 같은 AI에게 맡기지 않는다. 동시 실행은 3개다. `docs/autonomous-operations.md`에 따르면 PR 대기 작업도 슬롯을 차지한다.

### Wave 0 — 진행 중 작업 마무리 (중단·폐기하지 않음)

| 작업 | 리뷰 담당 | 완료 조건 |
|---|---|---|
| user-service PR #4 (이미지 API) | 구현 runner와 다른 AI | HEAD `95d55b6` CI success, 독립 리뷰 approve, 사용자 병합 카드 |
| notification-service PR #4 (SSE 상한) | 위와 같음 | 최신 HEAD CI success, 독립 리뷰, 병합 카드 |
| challenge-service PR #2 (form filter) | 위와 같음 | CI success, 독립 리뷰, 병합 카드 |
| ai-team T-0 (계약 초안 이관) | Codex | Wave 0와 함께 처리. 작은 문서 이관이므로 슬롯이 비는 즉시 실행 |

### Wave 1 — 첫 번째 병렬 개발 묶음 (동시 3개)

선정 기준은 다음 세 가지다.
- 저장소가 이미 있다.
- 입력 계약이 4.1에 고정돼 있다.
- 사용자 결정 대기가 없다.

T-0 병합 뒤 Wave 0 슬롯이 비는 순서대로 시작한다.

**선행 관계 (병렬 작성과 최종 검증을 구분)**

| 작업 | 착수 조건 | 최종 검증·병합 조건 |
|---|---|---|
| T-A | T-0 병합 | 단독 |
| T-B | T-0 병합 | 단독 |
| T-C | T-0 병합. T-A와 동시에 작성한다. ResourceRef·PrincipalRef는 4.1의 `v0` 스키마를 그대로 복사해 쓴다 | **T-A 병합 후** T-A 1.0.0 스키마로 다시 검증하고 PASS해야 승인한다. 둘이 다르면 T-C가 T-A에 맞춘다 |

**T-A · platform-common 공통 계약 산출물** — 구현 Codex, 리뷰 Claude
- 범위: 새 모듈 `common-contracts`(리소스 전용). JSON Schema 2020-12로 다음을 정의하고, valid·invalid 예시와 검증 테스트를 함께 둔다.
  - CloudEvent 봉투: T-0의 `platform-common/schemas/cloudevent-envelope.schema.json`과 기존 `common-kafka/src/test/resources/contracts/` 봉투를 통합한다.
  - Problem Details
  - PrincipalRef, ParticipationScope, ResourceRef: 4.1의 `v0`
- Acceptance Criteria:
  1. 다섯 스키마마다 valid 예시 2개 이상, invalid 예시 2개 이상이 있다. `./gradlew build`에서 networknt 검증기(이미 Version Catalog에 있음)로 통과와 거부를 검증한다.
  2. ResourceRef가 새 namespace·type 값(예: `project-c`/`creature`)을 스키마 변경 없이 받는다는 테스트가 있다.
  3. Kotlin 도메인 타입, Entity, 서비스별 DTO를 추가하지 않는다(v3 §7).
  4. 기존 모듈 API와 테스트는 바뀌지 않고 Foundation CI가 success다.
  5. 각 스키마 `$id`에 버전 `1.0.0`을 포함하고, README에 소비 방법을 적는다. GitHub Packages 실제 배포는 권한과 자격 증명이 확인된 경우에만 한다. 확인되지 않으면 미실행으로 보고한다.

**T-B · reward-service 결과 이벤트 발행** — 구현 Codex, 리뷰 Claude
- 범위:
  - 지급과 같은 트랜잭션에서 Outbox를 기록하고 Polling Relay로 발행한다.
    - `reward.experience.events`: `reward.experience.granted.v1`
    - `reward.level.events`: `reward.level.increased.v1`
  - 스키마는 T-0의 `reward-service/events/`를 `contracts/events/`로 복사해 쓴다.
  - POINT 이벤트(`reward.point.credited.v1`)는 만들지 않는다.
- Acceptance Criteria:
  1. 원장 반영이 롤백되면 Outbox 행도 남지 않음을 통합 테스트로 보인다.
  2. 재발행해도 같은 CloudEvent `id`를 유지한다. `partitionkey`는 사용자 ID, `causationid`는 원인 완료 이벤트의 id다. `correlationid`를 그대로 전달한다.
  3. 발행 이벤트가 T-0 스키마를 통과한다. notification-service `f8da7ad`의 `WebNotificationEvents.kt` 검증 규칙도 통과한다(`source=/reward-service`, `dataschema` URN, `subject=user-level/<userId>`). 픽스처 `level-increased.json`과 같은 형태다.
  4. 다단계 레벨 상승은 이벤트 1건(previousLevel→newLevel)으로 낸다. 레벨 정책이 설정되지 않았으면 레벨 이벤트를 내지 않는다.
  5. Flyway는 V4 추가만 하고 V1~V3는 그대로 둔다. Reward CI가 success다.

**T-C · E1 계약 초안 (user 확장, social, content)** — 작성 Claude(Architect), 리뷰 Codex
- 범위:
  - T-0 형식을 따른다(OpenAPI 3.1 자체 완결, 이벤트 스키마와 예시, `x-pending-decision`).
  - 대상: user-service 확장, social-service(Relationship·Group·Invitation 최소 범위. 작성 당시 원문 보존. Group·Invitation 부분은 D-V41-07에 따라 superseded, community 계약으로 이전), content-service(Catalog·Category·Tag·Search·등록 검수).
  - 산출 위치는 ai-team `contracts/common-platform/e1-v0.1.0/`이다. 저장소가 생기면 각 저장소 `contracts/`로 옮긴다.
- Acceptance Criteria:
  1. T-0의 `tools/validate-contracts.mjs`로 검증해 PASS, FAIL 0이다. 실행 출력을 첨부한다. 최종 검증은 T-A 1.0.0 스키마를 기준으로 한다.
  2. 기존 user API·이벤트에 비호환 변경이 없다.
  3. Q-04(공개 범위)·Q-05(닉네임 규칙)는 이 계약에 반영했다. Q-07·Q-08·Q-09는 이 계약 작성 당시 구조만 예약했다. Q-07(팔로우·차단·뮤트)과 Q-09(등록·검수 및 외부 식별자 저장 정책)는 후속 계약에 반영하고, Q-08은 Community 계약에 반영한다. Q-09 제공자 선택은 비용 확인 후 별도로 결정한다(D-V41-11·16~18).
  4. 추천과 초대를 구분하고, 그룹 명의 행위의 실제 실행자 필드를 둔다(v3 §6.3).
  5. 리뷰어가 v3 §6.2~§6.4 항목별 대응표를 확인한다.

### Wave 2 이후 (슬롯이 비는 순서)

| 순서 | 작업 | 구현 / 리뷰 | 비고 |
|---|---|---|---|
| 1 | T-D infrastructure 프로비저닝 | Codex / Claude | 계약 불필요 |
| 2 | T-E user 프로필 이벤트·레벨 조회 모델 | Codex / Claude | T-B 병합 후 |
| 3 | T-H 진행 자동화 E 단계 지원 | Codex / Claude | ai-team |
| 4 | E1-02(팔로우), E1-04(카테고리) | Codex / Claude | T-C 승인(2026-12-01 충족) 및 social·content 공개 저장소 생성 후 첫 구현에 병행 착수(D-V41-15·20) |
| 5 | ~~T-G, E1-06~~ **V4.1 §3에 따라 무효(2026-12-01).** T-G와 E1-06 화면은 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(7.4, Q-31). E1-06의 서버 측 BFF API만 진행할 수 있다 | Codex / Claude (BFF API) | 원래 내용: "Antigravity / Claude, E1과 함께 platform-web 생성(Q-03 확정) 후 백엔드와 병행". 화면과 platform-web 생성은 프론트 시작 사용자 승인 후 |

M2 1단계 착수 순서(D-V41-20)에 따라 Social의 팔로우와 Content의 카테고리를 먼저 구현한다. Community 카탈로그와 인프라 준비는 병행하고 준비 완료 후 Community 구현에 착수한다. Asset은 [개설권 계약](../../contracts/common-platform/asset-opening-v0.1.0/README.md) 리뷰부터 시작한다.

~~BFF·FE 병행 트랙은 E1-06, E2-05, E3-05, E4-04, E5-05, E6-04, E7-04, E8-04다. 각 작업은 해당 Phase 백엔드 계약이 승인되면 Mock으로 시작한다.~~ **V4.1 §3에 따라 무효(2026-12-01).** 이 작업들의 화면 부분은 백엔드 계약 승인으로 시작하지 않는다. Mock 기반 화면 구현도 프론트 구현이므로 시작하지 않는다. 사용자가 범위와 Figma 프레임을 명시해 승인한 범위만 시작한다(7.4, AGENTS "프론트엔드 승인 상태"). 같은 작업의 서버 측 BFF API·OpenAPI·DTO·계약 테스트는 해당 Phase 백엔드 계약이 승인되면 진행한다. 실서비스 E2E는 백엔드 병합 뒤, 화면 E2E는 프론트 승인 뒤에 한다(v3 §11, §13 규칙 7 중 프론트 부분은 V4.1 §3으로 대체).

Expansion Phase 사이에서도 선행이 충족된 작업은 다음 Phase 것이라도 빈 슬롯에 당겨 쓴다. 같은 저장소의 작업은 디렉터리가 겹치지 않을 때만 병렬로 돌린다.

### 작업 의존성 그래프

실선은 필수 선행이다. 점선은 "작성은 병행하고 최종 검증만 선행"이다. 이 그래프는 4.2 표의 "선행 (필수)" 열과 같다. 사용자 결정(Q) 선행은 표에만 적었다.

```mermaid
flowchart LR
  W0[Wave 0 진행 중 PR 3건] --> TA & TB & TC
  T0[T-0 계약 초안 이관] --> TA & TB & TC
  TA[T-A 공통 계약] -.최종 검증.-> TC
  TA --> E102 & E104 & E601 & E402
  TB[T-B reward 이벤트] --> TE[T-E user 조회 모델] & E304[E3-04 badge·grant]
  TC[T-C E1 계약]:::gate --> E101[E1-01 user 확장] & E102[E1-02 social] & E104[E1-04 content]
  TD[T-D 프로비저닝] --> E102 & E104 & E601 & OPS[OPS-01]
  E102 --> E103[E1-03 group]
  E103 --> E202[E2-02 schedule] & E301[E3-01 challenge scope] & E501[E5-01 deliberation] & E402[E4-02 letters]
  E104 --> E105[E1-05] & E201[E2-01 activity] & E401[E4-01 preference]
  E201 --> E302[E3-02 activity 진행] & E204[E2-04]
  E401 & E201 & E102 --> E403[E4-03 recommendation]
  E301 --> E303[E3-03 competition]
  E202 --> E203[E2-03 notification 예약]
  E501 --> E502[E5-02] --> E503[E5-03 결론·실행]
  E202 & E301 --> E503
  E503 --> E504[E5-04 AI] & E702 & E802[E8-02 거버넌스]
  AMCG1[AMC-G1 Gateway 계약] --> E504
  AMCG3[AMC-G3 예산·대사 및 Q-20 승인] -.외부 호출.-> E504
  E601[E6-01 asset] --> E602[E6-02 포인트 이관]:::gate --> E603[E6-03 commerce] --> E801[E8-01 auction]
  E304 --> E602
  E700[E7-00 역할·MFA] --> E701[E7-01 moderation] --> E702[E7-02 trial] & E703[E7-03 집행]
  E403 --> E803[E8-03]
  TG[T-G platform-web] --> E106[E1-06] & E205[E2-05] & E305[E3-05]
  E101 & E102 & E103 & E104 --> E106
  E202 --> E205
  E301 & E303 --> E305
  E401 & E402 & E403 --> E404[E4-04 FE]
  E502 & E503 --> E505[E5-05 FE]
  E601 & E603 --> E604[E6-04 FE]
  E701 & E702 & E700 --> E704[E7-04 FE]
  E801 & E802 --> E804[E8-04 FE]
  E106 & E205 & E305 & E404 & E505 & E604 & E704 & E804 & E803 & E504 & E703 & E203 & E302 & E105 & E204 --> E9[E9 통합]:::gate --> P14[Phase 14 Production]:::gate
  GATE[프론트 시작 사용자 승인 — V4.1 §3]:::gate -.화면 부분 선행.-> TG & E106 & E205 & E305 & E404 & E505 & E604 & E704 & E804
  classDef gate fill:#fde68a,stroke:#b45309
```

## 6. V4.1 실행 로드맵과 Acceptance Criteria (원문, 2026-12-01)

V4.1 지침 12·13절 원문이다. 제목 수준만 낮췄다. V4.1 Phase 번호(0~8)는 기존 Phase(01~14)·Expansion(E0~E9)과 다른 번호 체계다. 대응은 7장에 있다.

### 12. 실행 로드맵 (기존 AI Team Phase와 별도)

| Phase | 주요 백엔드 작업 |
| --- | --- |
| 0 | 현황/갭 분석, 기존 계약·PR/CI·배포·데이터 검증, 의존성 및 migration 계획 |
| 1 | 기존 Auth/User/Challenge/Reward 안정화, Community/Privacy 계약, Admin 인증/감사/feature flags |
| 2 | Community, Social, Content, Activity, Schedule, Notification 기반 및 문제은행/인증 |
| 3 | Reward 칭호, Asset 원장 이전, 다중 재화, 인벤토리/권한 아이템/귀속/잠금, Commerce 기본 |
| 4 | AI Gateway 사용량/예산/큐, AI 유저 생성·테스트, 정보관 |
| 5 | Adventure 규칙/퀘스트, 임시 채널/아이템 변화 E2E, 이벤트 제작 API |
| 6 | Recommendation, 취향/능력 조회, 그룹 챌린지/대결, 모두의 비서 |
| 7 | Deliberation/Moderation, 판사/변호사, 경매·시세 |
| 8 | 동적 AI 이벤트, 고급 인증, Project-C 계약, 통합 성능/보안/비용 검증 |

각 Phase에서 Admin API/BFF 계약 병행. 사용자 및 관리자 프론트엔드는 별도 트랙으로 계획하되 승인 전 실행 금지. 기존 챌린지/배지 MVP를 지연시키지 않도록 의존성 단위 출시. 상세 정책이 막힌 부분은 feature flag 또는 미정 인터페이스로 격리하고 독립 작업 우선.

### 13. 필수 Acceptance Criteria

- 다른 채널/크루/팀 리소스 ID 직접 조회 거부; ALL/검색/추천/첨부/캐시/알림/AI/외부 연동 누출 방지; 탈퇴·권한 변경 반영; 플랫폼/채널 관리자 권한 격리.
- 개설권 중복 소모 없음, 생성 실패 시 자산 보존, 임시 채널 종료 후 획득 보상 유지 및 비공개 자료 접근 보호.
- 공용 일정과 개인 중요도 격리, 초기화/반복 회차/원본 수정·취소/알림 중복 테스트.
- 다중 재화 잔액/원장 일치, 재화별 범위 및 발행 권한, 이중 지급/음수 방지, 아이템 구매·교환 원자성.
- 교환 불가 아이템은 잠금 해제 후에도 불가. 잠금된 아이템 판매/선물/교환/경매/소모/변환 거부, 일괄 처리 제외. 사용자 해제가 시스템 예약을 풀지 않음. 동시 판매/변환 및 stack 일부 잠금 우회 방지.
- AI 보상 중복 방지, 권한 초과/예산 초과 차단, 샌드박스 실지급 금지, 예산 소진 시 핵심 기능 유지.
- 인증 실패와 부정행위 판정 구분, 문항 무효/재채점, 인증 조건 미충족 보상 제외. 퀘스트 버전 고정 및 분기 동시성.
- 사용자 간 칭호 부여 API/UI 기본 OFF. 관리자 고위험 작업 승인·감사. Figma 미승인 상태에서 프론트 실행/커밋이 발생하지 않음.

## 7. V4.1 적용 계획 (2026-12-01)

### 7.0 AI Management Center 에픽과 작업

[설계·대조표](AI_MANAGEMENT_CENTER.md)와 [추가 요구사항](PLATFORM_REQUIREMENTS.md#ai-management-center-추가-요구사항)을 따른다. V41-AI1과 Phase 4의 기존 AI Gateway/AI 유저 항목을 아래 작업으로 상세화한다. Q-35에 따라 기존 Phase 행을 사용한다. AMC-G1에서 제공자 추상화와 mock 모델 어댑터를 먼저 마련한다. 이를 후속 AMC 개발·테스트의 선행 조건으로 삼는다(D-V41-21). 실제 착수·물리 배치·저장소는 Q-33/Q-32와 기존 신규 저장소 방침(D-V41-15), 유료 실행은 설계 §4의 승인에 각각 따른다.

| 에픽 | 작업 | 선행 | 완료 기준 |
| --- | --- | --- | --- |
| Gateway (AMC-R1/R3) | AMC-G1 공통 API/이벤트 계약, 제공자 추상화와 mock 모델 어댑터 | 공통 API·이벤트 규약 | 제공자 추상화를 통해 mock으로 모델/사용량/제어 계약의 성공·거절·호환성 예시와 계약 테스트 검증 |
| Gateway | AMC-G2 카탈로그·자격 증명·라우팅 | AMC-G1, AMC-A1, 실제 키 관리 계층은 Q-33 결정 후 | 키 암호화·마스킹·교체·폐기 및 서버 권한 테스트. 장애/Rate Limit·Fallback의 호환성/데이터 정책/승인 우회 차단 |
| Gateway | AMC-G3 예산·예약·대사·집계 | AMC-G2, AMC-A1 | 동시 상한 경쟁에서 초과 출발 0, 중복 정산 방지, 미확정 청구 대사, 이미지와 기간별 통계·경보 검증 |
| 거버넌스 (AMC-R5/R6/R8) | AMC-A1 승인·감사·권한 계약 | V41-C2, E7-00 역할·MFA 계약, Q-36 관련 운영 정책은 구현 전에 승인 | 버전/해시 고정, 승인/거절/수정/최종검수, 무권한/교차 범위/자기 승인·검수자 겸임 거부/승인 철회·로그 민감정보 테스트. V41-C2 공백을 내부 계약으로 보완하고 DB UPDATE/DELETE 권한 거부, 저장소 관리 권한 분리, 조회 허용·거부 감사, 해시 체인의 변경·삭제·재정렬 및 체크포인트까지의 꼬리 절단 탐지 검증(D-V41-22). 보존기간 만료 시 삭제·익명화의 정합성은 [AMC-A1 계약의 열린 질문](AI_MANAGEMENT_CENTER.md#amc-a1-열린-질문)으로 검토 |
| Runtime (AMC-R2/R4) | AMC-U1 공통 프로필·AI 설정·수명주기 | AMC-G1, AMC-A1, User 계약 | 승인 전 프로비저닝 차단, 중복 생성 방지, 활동 종료와 PAUSE 분리, 승인 롤백 검증 |
| Runtime | AMC-U2 큐·제어·재개 | AMC-U1, AMC-G1 | 일곱 범위, Kill Switch와 워커 경쟁, 해제 자기 승인·이전 세대 승인 재사용 거부, 만료·미승인 재개 차단, 장애 재시작, AI 제어 저장소 장애 중 일반 유저 경로 검증. 게시물·멘션·이벤트 인젝션이 지시·영속 기억·공개 게시·도구 호출을 바꾸지 못하는 회귀 테스트 |
| 보상 (AMC-R5) | AMC-T1 범용 트리거와 지급 연결 | AMC-U2, AMC-A1, E3-04/E3-04a·V41-R1 및 E6-01/E6-02의 지원 지급 계약, Adventure가 소유한 이벤트 계약, 공용 일정 연동에는 E2-02·V41-S1 | 병행 발행·응답 유실·재전달·부분 실패·버전 변경에도 지급과 성공 감사 각각 1회, 샌드박스 실지급 0, 대기 보상의 재개·승인 만료·권한 검증. 인젝션·조작된 모델 출력의 무권한 보상 및 수량 변경 거부 회귀 테스트 |
| 운영 인수 (AMC-R1~R8) | AMC-O1 서버 Admin API·복구 훈련 | AMC-G3, AMC-T1 | 권한 매트릭스·직접 호출 거부·감사 대사 검증. 실제 서비스 역할의 UPDATE/DELETE 거부와 조회 감사, 동시 추가·백업 복구 후 해시 체인 검증 및 변조 경보 확인. 큐/DLQ·비밀 저장소·공급자·원장 장애 복구에서 중복·누락 방지 및 일반 유저 경로 확인 |
| 운영 인수 | AMC-O2 11개 화면 정보 구조 및 승인 후 UI | 정보 구조는 AMC 설계 §3. 구현은 AMC-O1 계약과 V4.1 §3 사용자 승인 프레임 | 메뉴/권한/상태/데이터 요구사항 확인. UI 구현은 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` |

구현 시 실패 테스트를 먼저 작성하고, 변경된 HEAD의 계약·통합·복구 테스트 증거를 남긴다. 독립 리뷰와 보안 검토에서 관리자 권한, 비밀, 금액/동시성, 중단·재개와 감사의 차단 조건을 검증한다. 승인된 모델/제공자·운영 예산·유료 활성화 결정과 현재 승인된 디자인 프레임을 각각 기록한다.

### 7.1 번호 체계와 진행 자동화

V4.1 Phase는 **새 Phase 행으로 추가하지 않는다.**
- 1장의 기존 Phase 표(01~14)와 2.1의 E0~E9 표는 `Read-Roadmap`이 읽는다. `tests/Test-ProjectAutomation.ps1`은 실제 ROADMAP의 Phase ID가 01~14, E0~E9 순서인지 검사한다.
- V4.1 Phase를 새 행으로 넣으면 자동화 상태와 테스트 기대값이 바뀐다.
- V4.1 §1은 "기존 실행 규칙은 유지하되 신규 설계와 충돌하는 순서는 본 문서로 갱신"이라고 했다. 그래서 순서는 아래 대응표와 Task 선행 관계(4.2, 7.3~7.5)로 반영한다.
- 이 방식은 사용자가 2026-12-02 확정했다(Q-35, DECISIONS D-V41-12: 단계 표를 추가하지 않음). 이 장의 표는 행이 두 자리 숫자나 `E<숫자> `로 시작하지 않게 썼다.

| V4.1 Phase | 기존 E Phase·Task 대응 | 순서 변화 |
|---|---|---|
| Phase 0 현황·갭 분석 | E0(완료) + 이 문서 갱신(V4.1 Assessment) | — |
| Phase 1 기존 Auth/User/Challenge/Reward 안정화, Community/Privacy 계약, Admin 인증/감사/feature flags | E1-01, E1-08, E3-04a(배지), V41-C1, V41-C2, E7-00(역할·roles claim, 결정 후) | E7-00과 감사 계약이 E7에서 Phase 1로 당겨진다 |
| Phase 2 Community, Social, Content, Activity, Schedule, Notification 기반, 문제은행/인증 | E1-02~E1-05, community(신규), E2-01~E2-04, V41-AC1(문제은행) | Group은 E1-03(social)에서 community로 바뀐다(Q-27 확정 2026-12-02) |
| Phase 3 Reward 칭호, Asset 원장 이전, 다중 재화, 인벤토리/권한 아이템/귀속/잠금, Commerce 기본 | V41-R1(칭호), E6-01(확장), E6-02, E6-03 | 경제(E6)가 챌린지 확장(E3-01·E3-03)보다 앞선다 |
| Phase 4 AI Gateway 사용량/예산/큐, AI 유저 생성·테스트, 정보관 | V41-AI1~2를 7.0에서 상세화한다. E5-04의 AI 요약은 공통 Gateway 인터페이스를 사용한다 | 서비스 배치·착수는 ADR 048 변경(Q-33) 결정 후 |
| Phase 5 Adventure 규칙/퀘스트, 임시 채널/아이템 변화 E2E, 이벤트 제작 API | 신규(V41-ADV1~2) | — |
| Phase 6 Recommendation, 취향/능력 조회, 그룹 챌린지/대결, 모두의 비서 | E4-01~E4-03, E3-01~E3-03 | 그룹 챌린지·대결이 v3보다 늦어진다 |
| Phase 7 Deliberation/Moderation, 판사/변호사, 경매·시세 | E5-01~E5-03, E7-01~E7-03, E8-01 | — |
| Phase 8 동적 AI 이벤트, 고급 인증, Project-C 계약, 통합 성능/보안/비용 검증 | E8-02, E8-03, E9-01, E9-03 | — |

V4.1 §12의 "기존 챌린지/배지 MVP를 지연시키지 않도록 의존성 단위 출시"에 따라, Phase 경계를 기다리지 않는다. 선행이 충족된 Task는 빈 슬롯에 먼저 넣는다(5장 규칙 유지).

### 7.2 Task 선행 관계 변경 (V4.1 반영, 2026-12-02 결정 반영)

| Task | v3 선행 | V4.1 반영 후 |
|---|---|---|
| E1-03 그룹 | E1-02, Q-08 | **community-service로 재배정 확정**(Q-27, 2026-12-02). 선행: V41-C1 승인, community 공개 저장소 생성, 카탈로그·인프라 준비 완료. SpaceRole·가입 방식·인원 상한 확정(Q-08, D-V41-17) |
| E2-02, E3-01, E4-02, E5-01 | E1-03 | community 멤버십 조회 API(위 E1-03 대체 작업) |
| E6-01 asset | T-A, T-D | + V4.1 §7 구조(다중 재화·잠금·귀속·Entitlement) 설계 PR. 미결 수치·정책은 미정 인터페이스로 격리한다 |
| E3-04 reward | T-B | E3-04a(배지·`badge.award.events`)와 V41-R1(칭호, 사용자 간 부여 flag OFF)로 나눈다 |
| T-G platform-web | — | **BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL**(7.4) |

### 7.3 V4.1 첫 병렬 묶음 (동시 3개)

선정 기준은 v3 Wave 1과 같다(저장소 있음, 입력 계약 고정, 사용자 결정 대기 없음). 여기에 V4.1 Phase 1 우선을 더했다. 각 Task는 소유 도메인, 의존성, AC, 테스트, 리뷰, CI, migration/rollback, 변경 파일을 PR에 기록한다(V4.1 §2).

구현과 리뷰는 서로 다른 AI가 맡는다. 진행 상태(ARCHITECTURE_GAP_ANALYSIS 9.3): platform-common #5(봉투 1.1.0)는 cezar task `135fc67b`·`2456d9f8` 독립 리뷰 후 2026-12-03 병합됐다(`a90da95`). B-1의 user-service #6은 cezar task `f4aedbfa` 독립 리뷰 후 2026-12-02 병합됐다(`99cc03a`). 두 PR 모두 GitHub 리뷰 기록이 아닌 cezar task 리뷰다.

**B-1 · E1-01 user-service 타인 프로필 조회·검색·공개 범위** — 구현 Codex, 리뷰 Claude
- 소유 도메인: User. 의존: T-C 계약(#11 user 0.2.0-draft) — **승인 충족**(PR #11 HEAD `270c46a`, Codex 태스크 `893495cb` 독립 재검토 승인, 2026-12-01 병합). platform-common `common-contracts` 1.0.0(`d59dc34`) 기준 재검증은 T-0 검증기 PASS 292 / FAIL 0, `check-e1` PASS 118 / FAIL 0이다(PR #14에서 재실행). Q-04·Q-05는 확정이다. 변경 파일: user-service `src/`, 새 Flyway 버전 파일, `contracts/`.
- Acceptance Criteria:
  1. `GET /api/v1/profiles/{userId}`와 `GET /api/v1/profiles?query=`가 #11 user OpenAPI를 통과한다(계약 테스트).
  2. 공개 범위 테스트(Q-04): 로그인 사용자 기본 공개, 항목별 PUBLIC·FOLLOWERS·PRIVATE, 검색 노출 끄기, 비로그인 요청 거부. FOLLOWERS 항목은 팔로우 관계 조회 수단(social)이 생기기 전까지 **본인 외에는 노출하지 않는다**(V4.1 §5 "불확실하면 거부").
  3. 다른 사용자의 PRIVATE 항목이 ID 직접 조회, 검색 결과, 캐시 응답 어디에서도 나오지 않는다(V4.1 §13 첫 항목 중 user 해당분).
  4. 닉네임 규칙(Q-05): 일반 사용자 신규·변경 시 2~10자, 허용 문자, 중복 허용, 30일 제한 시 409 `USER_NICKNAME_CHANGE_TOO_SOON`.
  5. 기존 `/api/v1/profiles/me`와 `user.profile.*` 이벤트에 회귀가 없다. 이미 적용된 Flyway 파일은 고치지 않고 새 버전만 추가한다(Expand 전용, 직전 이미지 재배포로 롤백 가능).
  6. V4.1 공개 계약 필드(`homeSpaceRef`, `audienceScopeRef`, `policyVersion`)는 이 Task에서 API에 노출하지 않는다. Q-30은 2026-12-02 "기존 값(Q-04) 유지 + 매핑, 공통 필드는 선택 필드"로 확정됐으므로 노출은 다음 user 계약 버전에서 한다. 저장 구조는 나중에 컬럼을 추가해 확장할 수 있게 둔다.
  7. User Service CI success(ktlint, detekt, Kover 80%, Secret 스캔)와 독립 리뷰 기록.

**B-2 · OPS-01a 서비스 자원 실측과 컨테이너 상한** — 구현 Codex, 리뷰 Claude
- 소유 도메인: infrastructure. 의존: T-D(병합). 변경 파일: infrastructure의 개발용 Compose overlay·측정 스크립트·CI 워크플로, `docs/`.
- Acceptance Criteria:
  1. D1 서비스 6개(auth, user, challenge, reward, notification, web-bff)와 인프라에 대해 컨테이너 메모리 상한과 JVM 옵션(`MaxRAMPercentage` 등)을 개발용 overlay로 둔다. 기존 Compose 기본 동작은 바뀌지 않는다.
  2. CI(GitHub Actions)에서 각 서비스의 기동 시간, idle RSS, 스모크 요청 후 RSS를 측정한다. 결과 표를 CI 아티팩트로 남긴다. 측정 환경(x86 runner)을 명시하고, ARM(OCI) 실측은 미실행으로 보고한다.
  3. 측정값과 INFRASTRUCTURE 자원 예산 추정치를 비교한 표를 PR 본문에 적는다. D2 적재 가능 여부(12GB 기준)를 판정한다.
  4. 운영 배포, OCI 설정 변경, 비용이 생기는 작업은 하지 않는다. GitHub Actions는 비공개 저장소에서 플랜의 무료 분(minutes)을 소모한다. 착수 전에 남은 분과 한도 초과 시 과금 여부를 확인한다. 측정 워크플로는 수동 실행(`workflow_dispatch`)이나 PR 한정으로 두고, 예상 소모 분을 PR에 적는다. 한도를 넘을 가능성이 있으면 실행하지 않고 보고한다 **[비용 가능]**.
  5. Infrastructure CI success와 독립 리뷰 기록.

**B-3 · V41-C1 Community/Privacy 계약 초안** — 작성 Claude(Architect), 리뷰 Codex
- 소유 도메인: Community(계약), 공통 공개 계약(platform-common 변경 요청). 의존: common-contracts 1.0.0. **Q-27(Community로 시작)·Q-30(기존 값 유지 + 매핑)은 2026-12-02 확정됐다. 작성·독립 리뷰 후 승인한다**(T-C와 같은 방식). 변경 파일: ai-team `contracts/common-platform/community-v0.1.0/`.
- Acceptance Criteria:
  1. T-0 형식(OpenAPI 3.1 자체 완결, 이벤트 스키마·valid/invalid 예시)이고, T-0 검증기와 보조 검사가 PASS, FAIL 0이다. 실행 출력을 첨부한다.
  2. V4.1 §5 항목별 대응표가 있다.
     - CommunitySpace(type, parentId, rootChannelId, ownerRef, status DRAFT/SCHEDULED/ACTIVE/CLOSED/ARCHIVED, policyVersion), Membership, SpaceRole, Permission, SpacePolicy, ExternalBinding
     - 개설권 흐름(Asset 예약 → Community 생성 대기 → Asset 확정 → 활성화, 실패 시 해제, 같은 요청 재처리 안전)
  3. #11 social 그룹 계약(superseded 대상)의 기능(역할, 가입 방식, 가입 신청, 초대, 그룹 명의 실행자 기록)을 100% 대응시킨다. PrincipalRef `GROUP`과 ResourceRef `group`을 계속 받는다.
  4. 공통 공개 계약(ownerRef, homeSpaceRef, visibility, audienceScopeRef, policyVersion)과 Q-04 매핑(C-06a)을 platform-common 변경 요청 문서로 낸다. platform-common은 고치지 않는다.
  5. 미결 정책(채널 직속 팀·상위 가입 규칙, 보존기간, Discord 동기화, 공개 기본값)은 `x-pending-decision`으로 구조만 예약한다. 값을 정하지 않는다.
  6. V4.1 §13 첫 항목을 계약 테스트 목록으로 적는다. 대상은 다른 채널·크루·팀 리소스의 ID 직접 조회 거부, ALL·검색·추천·첨부·캐시·알림·AI·외부 연동 누출 방지, 권한 변경 반영, 플랫폼·채널 관리자 권한 격리다.

**슬롯이 비면 다음 순서로 넣는다.** 모두 결정 대기가 없다.
1. E1-08 auth 안정화
2. E3-04a reward 배지 모듈(봉투 호환 테스트 4.1-4)
3. V41-C2 Admin 감사·feature flag 공통 계약
4. web-bff 서버 측 user 확장 프록시 API(B-1 계약 기준. 화면은 만들지 않음)

### 7.4 프론트엔드 Task — 차단 상태

V4.1 §3에 따라 아래 Task는 모두 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`이다. *(2026-12-25 1차 범위 해제: T-G·E1-06의 1차 승인 범위는 해제됐다. 아래 주석과 해제 표 참고)* 계획만 둔다. agent나 workflow에 위임하지 않는다. 같은 Task의 서버 측 BFF API·OpenAPI·DTO·계약 테스트 부분은 차단 대상이 아니다. 현재 상태 기록은 [AGENTS "프론트엔드 승인 상태"](AGENTS.md)에 있다.

| Task | 차단되는 부분 | 진행 가능한 부분 |
|---|---|---|
| T-G | platform-web 저장소 생성, 앱 골격, 로그인·프로필 화면 *(2026-12-25 1차 범위 해제, 아래 표)* | 화면 목록·API 요구사항 문서 |
| E1-06 | 프로필·팔로우·그룹·콘텐츠 화면 *(2026-12-25 1차 범위 해제, 아래 표)* | BFF 조합 API·OpenAPI |
| E2-05 | 통합 캘린더 화면 | BFF API |
| E3-05 | 챌린지·대결 화면 | BFF API |
| E4-04 | 순위·컬렉션·추천서·추천 피드 화면 | BFF API |
| E5-05 | 숙의 화면 | BFF API |
| E6-04 | 인벤토리·지갑·상점 화면 | BFF API |
| E7-04 | 신고·사건·재판·제재 관리 화면 | BFF API |
| E8-04 | 거래 시장·경매장·시세·거버넌스 화면 | BFF API |
| Admin Console | 별도 Admin 앱 전체(V4.1 §10) | BFF 내부 Admin API 모듈 |

해제 조건: 사용자가 승인할 화면 범위와 Figma 프레임 `node-id` 링크를 명시적으로 준다. 승인된 범위만 해제한다(V4.1 §3.3). T-G의 저장소 생성 시점은 Q-31로 확정됐다(2026-12-02): 게이트를 유지하고 프론트 승인 때 생성한다. 승인 전에는 생성하지 않는다(Q-03 대체).

> **2026-12-25 1차 범위 해제.** 사용자가 2026-12-25 23:20 KST에 프론트 1차를 직접 승인했다(cezar Manager 채팅). 위 "모두 `BLOCKED`" 문장과 표는 1차 승인 범위만큼 해제되고, 나머지는 그대로 차단이다. 화면·`node-id`·디자인 기준 버전("프론트 1차 착수 기준 · 2026-12-25")·범위 밖 목록은 [AGENTS "1차 승인 범위"](AGENTS.md)에 있다.

**1차 승인으로 해제되는 Task와 범위 (2026-12-25)**

| Task | 해제되는 범위 | 계속 차단되는 범위 |
|---|---|---|
| T-G | platform-web 저장소 생성(ggyaal, D-V41-08·Q-31), 앱 골격·CI(Secret scan 포함), 토큰 변환, 앱 틀(AppShell·Header·Navigation, 전체·채널 메뉴, 채널 선택 창, 한/영, 라이트/다크), 인증 4장(로그인·회원가입·비밀번호 찾기·오류) | 모바일 화면 |
| E1-06 | 내 프로필·방문자 프로필과 창(공개 범위·편집·공개 설정·방문자 행동·팔로워·팔로잉·유저 프로필 카드), AI·GOD 태그, 축복 장식, 광장 V3 콘텐츠 상세와 헤더 검색 | 홈, 광장 V3 나머지 장소, 모험, 채널, 설정 페이지, 그룹 화면, 프로필의 위젯 공개·배치·장비·진열·꾸미기 창, 검색 전용 페이지 |
| E2-05·E3-05·E4-04·E5-05·E6-04·E7-04·E8-04 | 없음 | 화면 전체(`BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지) |
| Admin Console | 없음 | 전체. Q-34 미결 |

보관 섹션 "보관 · 2026-12-24 정리"(`430:39588`) 안의 프레임은 구현 대상이 아니다.

**1차 진행 순서.** 동시 작업은 최대 3개(D-V41-122). 백엔드 Wave 2 작업은 멈추지 않는다.

- ① 승인 기록 문서 PR(ai-team)
- ② platform-web 생성과 앱 골격·CI
- ③ 토큰 변환과 앱 틀(헤더·내비·한/영·라이트/다크)
- ④ 화면→라우트→컴포넌트→API 매핑 표와 로그인 위치 제안 → 사용자 선택
- ⑤ 인증 4장
- ⑥ 내 프로필·방문자·창들(필요한 BFF 보강 포함)
- ⑦ 콘텐츠 상세와 헤더 검색
- ⑧ E2E와 독립 검토

**1차 완료 기준(요약).**

- 각 PR은 build·lint·Vitest·Secret scan 통과와 독립 검토 기록을 남긴다.
- Playwright E2E는 로그인 → 내 프로필 조회·수정(언어·테마 저장 포함) → 다른 유저 프로필 방문·팔로우·차단 → 콘텐츠 검색·상세 조회를 다룬다. 로컬 또는 CI의 mock issuer·테스트 컨테이너로 실행한다.
- 화면마다 Figma 프레임과 나란히 비교한 스크린샷(라이트·다크, 한·영)을 남긴다.
- 로딩·빈·오류 상태, 키보드 이동·포커스·대비(WCAG 2.1 AA)를 확인한다.
- 차단 관계와 비공개 항목이 화면과 응답 어디에도 새지 않는지 확인한다.
- 마지막에 구현 요약, 바꾼 컴포넌트, API 연동 내역, 디자인과 다른 점, 남은 한계를 한 번에 보고한다.

### 7.5 V4.1로 새로 생기는 Task (계획, 미착수)

| ID | 저장소 | 작업 | 선행 | 핵심 완료 기준 |
|---|---|---|---|---|
| V41-C1 | ai-team(계약) | Community/Privacy 계약 | — (Q-27·Q-30 확정 2026-12-02, 독립 리뷰 후 승인) | 7.3 B-3 |
| V41-C2 | ai-team(계약) | Admin 감사 기록·feature flag 공통 계약 | — | 감사 필드(actor/target/reason/time/before-after/requestId), 민감 원문 최소화, flag 기본 OFF 규칙 |
| OPS-01a | infrastructure | 자원 실측·컨테이너 상한 | T-D | 7.3 B-2 |
| E3-04a | reward-service | 배지 모듈·`badge.award.events` 발행 | T-B | EVENT_CONTRACT_PLAN 4.1-4 봉투 호환 테스트 |
| V41-R1 | reward-service | 칭호(TITLE), 대표 칭호, 사용자 간 부여 구조(flag OFF) | E3-04a | 사용자 간 칭호 부여 API 기본 OFF 테스트(V4.1 §13) |
| V41-CM1 | community-service(신규) | 공간·멤버십·역할·정책 | V41-C1 승인, Q-27(확정), 저장소 생성(Q-32 community 부분 확정 D-V41-13: 착수 때 `Team-JEGL/community-service` 공개 생성) | V4.1 §13 접근 AC |
| V41-AC1 | activity-service | 문제은행·평가·능력 추정 | E2-01 | 인증 실패와 부정행위 구분, 문항 무효·재채점(V4.1 §13) |
| V41-S1 | schedule-service | 개인 중요도 override·투영 고유키 | E2-02 | 공용 일정과 개인 중요도 격리, 반복 회차, 알림 중복(V4.1 §13) |
| V41-A1 | asset-service | 다중 재화·Entitlement·User/System Lock·귀속 | E6-01 설계 | V4.1 §13 자산 AC 전부 |
| V41-AI1 | ai-agent-service(신규) | AI Gateway 사용량·예산·kill switch | 7.0 AMC-G1~G3 및 Kill Switch의 AMC-U2. 배치·착수 Q-33, 신규 저장소 Q-32, 외부 유료 경로 Q-20/Q-36 | 예산 소진 시 핵심 기능 유지, 동시 예약·차단·대사 검증 |
| V41-AI2 | AI Agent 논리 영역 | AI 유저·공통 Runtime·큐 | 7.0 AMC-A1·U1·U2. 신규 저장소가 필요하면 Q-32 | 승인 후 프로필 연결, 활동 기간·중단·재개, 큐 중복 차단 |
| V41-ADV1 | adventure-service(신규) | 이벤트·퀘스트 규칙 엔진 | Q-32, V41-A1 | 퀘스트 버전 고정, 분기 동시성, 확률 재추첨 금지 |

신규 저장소는 Q-02(D-V41-15)에 따라 해당 Phase 착수 때 42jeelee 계정으로 공개 생성하고 Secret scan CI를 필수로 적용한다. Community는 Q-32(D-V41-13)에 따라 개발 착수 때 `Team-JEGL/community-service`로 생성한다. adventure·ai-agent의 생성 시점과 이름은 Q-32 미결이다.

### 2026-12-10 후속 요구사항 — 사용자 접속·활동 통계

[접속·활동 통계 및 홈 위젯](USER_PRESENCE_AND_HOME_ACTIVITY.md) 추가. E2-01에 연계한 Presence/Usage 책임·개인정보·계약 설계, BFF/집계 구현, E2-05에 연계한 홈 위젯 설계 및 Figma 승인 후 화면 구현, Project-B B6 공통 계약 연동을 후속 작업 후보로 등록한다. 기존 Phase 번호 및 선행 조건은 변경하지 않는다. 문서 병합으로 D-V41-38의 PR #48 승인 조건은 충족되지만, Presence 작업은 PB-D-05/06·보존 기간·문서 §5 항목의 정책 결정 후 매니저가 배정한다.
