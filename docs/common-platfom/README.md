# Common Platform
버전 3.0.0 + V4.1 반영 · 2026-12-01 · Team-JEGL (v1.0.0 · 2026-11-28 기반). V4.1은 문서 반영 단계이고 구현·배포 완료를 뜻하지 않는다.

공통 플랫폼 개발 기준 문서. AI 개발팀 구축 및 Project-C는 별개 프로젝트다. Architecture v3.0을 설계 기준으로 쓴다. 이 폴더(`docs/common-platfom/`, 철자는 카탈로그 `SpecificationDirectory`와 일치)는 2026-11-30 Expansion Phase 0 Assessment에서 처음으로 Git에 추적됐다.

브랜드 표기와 이름의 유래는 [브랜드 정책](BRAND.md), 영향 조사와 후속 승인 항목은 [명칭 이전 계획](BRAND_MIGRATION.md)을 참고한다.

## 읽는 순서
1. [AGENTS](AGENTS.md) — 작업 및 승인 정책, v3 실행 규칙
2. [PLATFORM_REQUIREMENTS](PLATFORM_REQUIREMENTS.md) — 기능 범위(v3 원문 포함)
3. [ARCHITECTURE](ARCHITECTURE.md) — v3 구조, 의존성 그래프, 기술 스택
4. [SERVICE_OWNERSHIP](SERVICE_OWNERSHIP.md) — 서비스별 책임·데이터·Topic
5. [EVENT_CONTRACT_PLAN](EVENT_CONTRACT_PLAN.md) — 이벤트·API 계약 변경 계획
6. [DEVELOPMENT_STANDARDS](DEVELOPMENT_STANDARDS.md) — 구현 및 검증 규칙
7. [SECURITY](SECURITY.md) — 인증 및 보안
8. [INFRASTRUCTURE](INFRASTRUCTURE.md) — 운영, 배포, 자원 예산
9. [MIGRATION_PLAN](MIGRATION_PLAN.md) — DB·포인트 원장 이관

별도 설계 초안은 [E6-01 Asset 구조 설계](E6-01_ASSET_DESIGN.md), [프로필 꾸미기·컬렉션 갭 분석과 설계](PROFILE_APPEARANCE_COLLECTION_DESIGN.md), [꺌 랩 결정 대조 및 구현 계획](DUET_LAB_IMPLEMENTATION_PLAN.md)에서 확인할 수 있다.
10. [ARCHITECTURE_GAP_ANALYSIS](ARCHITECTURE_GAP_ANALYSIS.md) — 현재 구현 상태와 v3 차이
11. [ROADMAP](ROADMAP.md) — 기존 Phase + Expansion Roadmap, Task, 병렬 계획
12. [DECISIONS](DECISIONS.md) — 결정 로그와 사용자 결정 목록

## 문서 이름 대응

v3 §14가 요구한 문서 7개 가운데 같은 역할의 기존 파일이 있는 것은 새로 만들지 않고 기존 파일을 갱신했다.

| v3 §14 요구 문서 | 실제 파일 | 처리 |
|---|---|---|
| COMMON_PLATFORM_ARCHITECTURE_V3.md | ARCHITECTURE.md | 갱신. 기능 원문은 PLATFORM_REQUIREMENTS.md에 있음 |
| ARCHITECTURE_GAP_ANALYSIS.md | ARCHITECTURE_GAP_ANALYSIS.md | 신규 |
| SERVICE_OWNERSHIP.md | SERVICE_OWNERSHIP.md | 신규(v1 ARCHITECTURE의 저장소 책임 표를 대체) |
| EVENT_CONTRACT_PLAN.md | EVENT_CONTRACT_PLAN.md | 신규(기술 규칙은 DEVELOPMENT_STANDARDS 유지) |
| MIGRATION_PLAN.md | MIGRATION_PLAN.md | 신규 |
| EXPANSION_ROADMAP.md | ROADMAP.md | 갱신(기존 Phase 표는 그대로 둠) |
| DECISION_LOG.md | DECISIONS.md | 갱신 |

v3 원문은 줄이거나 바꾸지 않고 절 단위로 나눠 옮겼다. §1·§14는 이 README, §2·§6·§12는 PLATFORM_REQUIREMENTS, §3·§13은 AGENTS, §4·§7·§8·§9·§10은 ARCHITECTURE, §5는 SERVICE_OWNERSHIP, §11은 ROADMAP에 있다.

### V4.1 (2026-12-01)

V4.1 지침 15절 3번이 요구한 문서도 같은 방식으로 기존 파일을 갱신했다. 새 파일은 만들지 않았다.

| V4.1 §15 요구 문서 | 실제 파일 | 처리 |
|---|---|---|
| ARCHITECTURE_GAP_ANALYSIS.md | ARCHITECTURE_GAP_ANALYSIS.md | 9장 이후 추가: 2026-12-01 저장소·PR·CI, V4.1 차이, 충돌 C-01~C-06, PR 영향, 진행 가능·차단 작업 |
| SERVICE_OWNERSHIP.md | SERVICE_OWNERSHIP.md | V4.1 원문(§4)과 18개 논리 서비스 ↔ 저장소 대응 |
| EVENT_CONTRACT_PLAN.md | EVENT_CONTRACT_PLAN.md | V4.1 원문(§11)과 봉투·Topic 호환 대조(8장) |
| MIGRATION_PLAN.md | MIGRATION_PLAN.md | Group→Community, 공개·공간 백필(5장 이후) |
| EXPANSION_ROADMAP.md | ROADMAP.md | V4.1 원문(§12·§13), V4.1 Phase ↔ E Phase 대응, 첫 병렬 묶음, 프론트 차단 Task |
| DECISION_LOG.md | DECISIONS.md | V4.1 결정(D-V41, 2026-12-02 확정 D-V41-07~12 포함), 충돌 목록, V4.1 결정 항목(Q-27~) |
| 프론트 승인 상태 기록 | AGENTS.md | 2026-12-25 23:20 KST 사용자 직접 승인: `FRONTEND_IMPLEMENTATION_APPROVED = true (1차 범위 한정)`, `FIGMA_HANDOFF_STATUS` 1차 범위는 구현 기준 확정·나머지 `IN_PROGRESS`, 1차 범위 밖 화면은 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지(ROADMAP 7.4). 이전(2026-12-01): `false`, `IN_PROGRESS`, 전체 `BLOCKED` |

V4.1 원문 위치: 머리말·§1·§2·§15는 이 README 끝, §3은 AGENTS, §4는 SERVICE_OWNERSHIP, §5~§10은 PLATFORM_REQUIREMENTS, §11은 EVENT_CONTRACT_PLAN, §12·§13은 ROADMAP, §14는 DECISIONS. 원문은 줄이거나 바꾸지 않았고 제목 수준만 낮췄다.

**적용 원칙.** V4.1은 최신 지시다. 다만 이미 확정된 ADR과 사용자 결정과 부딪히는 지점은 임의로 고치지 않는다. 그런 지점은 [DECISIONS](DECISIONS.md)의 "V4.1 충돌 목록"에 근거와 권장안을 적었고, 사용자가 결정하기 전까지 기존 결정을 유지한다. 2026-12-01 사용자가 C-01(인증 서버)을 확정했다. Spring Authorization Server를 유지하고, Keycloak은 OIDC 연계 후보로만 기록한다. Notion(V4.1·V3·로드맵)과 Figma는 이번 작업에서 접근하지 않았으므로 **미확인**이다. 이 문서 세트는 지침 문서를 기준으로 한다.

## 최초 실행 지시 (v1.0)
Engineering Manager는 기존 저장소 및 구현 상태를 확인하고 Phase 01 Kafka Infrastructure부터 시작한다. 완료된 작업은 반복하지 않는다. 의존성을 분석하여 작업을 분배하고 테스트, 리뷰, PR 생성까지 진행한다. 승인된 범위에서 반복 확인을 최소화하며, 차단된 작업과 독립적인 작업은 계속 진행한다. 운영 배포는 사용자 승인 없이 실행하지 않는다. Phase별 결과와 미해결 사항을 추적한다.

권장 설치 위치: `AI_TEAM_ROOT/ai-team/docs/common-platform/`(Windows 기본 `C:\AI`). 실제 위치와 카탈로그는 `docs/common-platfom/`이며 철자를 바꾸지 않는다(GAP-20).

## Architecture v3.0 지시 (원문)

### 1. 업무 지시

기존 Common Platform 개발 계획을 Architecture v3.0 기준으로 리팩터링한다.

기존 개발 결과물을 폐기하거나 처음부터 다시 개발하지 않는다. 현재 GitHub 저장소, main 브랜치, 미병합 PR, API 계약, 이벤트 계약, 데이터베이스 스키마, 테스트 및 CI 상태를 먼저 검토한다.

검토 결과를 바탕으로 다음 작업을 수행한다.

- 기존 개발 현황 분석
- 신규 요구사항과 기존 구현의 차이 분석
- 아키텍처 및 설계 문서 갱신
- 서비스별 개발 및 마이그레이션 계획 수립
- 서비스 간 의존성 분석
- 개발 Task 및 Workflow 재편성
- 담당 에이전트 분배
- 독립적인 작업의 병렬 개발
- 구현, 테스트, 코드 리뷰 및 통합 검증

Architecture v3.0을 향후 Common Platform의 설계 기준으로 사용한다.

### 14. 최초 수행 작업

Architecture v3.0 적용을 위한 Assessment Task를 우선 생성한다.

결과물:

- 현재 저장소별 구현 상태
- 현재 PR 및 CI 상태
- 기존 설계와 Architecture v3.0의 차이
- 서비스별 유지, 변경, 신규 개발 분류
- 데이터베이스 마이그레이션 계획
- API 및 이벤트 계약 변경 계획
- 서비스 의존성 그래프
- 신규 개발 Task 목록
- 담당 에이전트 및 병렬 실행 계획
- 예상 위험 요소 및 해결 방향
- 추가 결정이 필요한 정책 목록

다음 문서를 ai-team 저장소 내 기존 문서 구조에 맞게 작성한다.

- COMMON_PLATFORM_ARCHITECTURE_V3.md
- ARCHITECTURE_GAP_ANALYSIS.md
- SERVICE_OWNERSHIP.md
- EVENT_CONTRACT_PLAN.md
- MIGRATION_PLAN.md
- EXPANSION_ROADMAP.md
- DECISION_LOG.md

기존 파일이 동일한 역할을 수행하는 경우 중복 문서를 만들지 않고 기존 문서를 갱신한다.

Assessment 이후 계약과 의존성이 명확한 작업부터 개발을 시작한다.

Architecture v3.0의 목적은 기존 개발 결과를 보존하면서 확장 가능하고 일관성 있는 공통 플랫폼으로 발전시키는 것이다.

## v3.0 다음 단계

Expansion Phase 0 결과는 ROADMAP 5장을 따른다. 먼저 진행 중 PR 3건을 마무리하고(Wave 0), 그다음 첫 병렬 묶음 T-A·T-B·T-C를 시작한다. P0 결정(Q-01~Q-06)은 2026-11-30 확정됐다(DECISIONS). 남은 사용자 결정은 P1·P2 항목이다.

## Common Platform V4.1 지침 (원문, 2026-12-01)

아래는 사용자가 전달한 "Common Platform V4.1 — Manager Park 실행 지침 및 통합 변경 명세"의 머리말, 1·2·15절 원문이다. 제목 수준만 한 단계 낮췄고 내용은 줄이거나 바꾸지 않았다. 다른 절의 위치는 위 "문서 이름 대응"의 V4.1 표에 있다.

### Common Platform V4.1 — Manager Park 실행 지침 및 통합 변경 명세

- 작성 기준: 2026-12-01
- 대상: Cezar Manager Park 및 Team-JEGL 개발 에이전트
- 상태: 설계 변경 및 구현 지시. 구현·배포 완료를 의미하지 않는다.
- 최우선 제약: **프론트엔드 구현은 사용자에게 먼저 질문하고 명시적인 시작 승인을 받은 후에만 진행한다.** 현재 Figma 디자인은 미완성이다.

### 1. 참조 자료 및 우선순위

1. 본 문서: V4.1 및 이후 논의한 Asset 확장, 프론트엔드 승인 게이트의 최신 지시.
2. [Architecture V4.1 — Notion](https://app.notion.com/p/4290c7f976688112bcfadfb9173fb842?pvs=204): 통합 설계 기준.
3. [Architecture V3 — Notion](https://app.notion.com/p/4280c7f9766881ada6b4da637883acbf?pvs=204): 미변경 도메인 및 기존 숙의 엔진 정책.
4. [기존 Cezar 로드맵](https://app.notion.com/p/4280c7f97668818d94a4d3c10a64dd11?pvs=204): 기존 실행 규칙은 유지하되 신규 설계와 충돌하는 순서는 본 문서로 갱신.
5. [Team-JEGL](https://github.com/Team-JEGL): 실제 구현 및 계약 검증 대상.
6. Figma: 아래 3절 참조. 현재 디자인은 구현 승인 상태가 아니다.

Notion 접근이 없으면 본 문서를 사용하고, 누락된 상세 정책은 추측하여 확정하지 말고 Decision Log에 기록한다. 기존 Global Instructions와 보안/Git 규칙을 유지한다. 본 문서의 승인 게이트는 일반적인 자동 진행 지시보다 우선한다.

### 2. Manager 운영 지침

- Common Platform, Project-C(크리처 및 가상 세계), AI Team(개발 자동화)을 별도 프로젝트로 유지한다.
- 조직 Team-JEGL, backend 42jeelee, frontend ggyaal. Windows / macOS / Linux, 자동화는 Node.js(Windows는 PowerShell 스크립트도 유지). 작업 루트 `AI_TEAM_ROOT/ai-team`, backend `AI_TEAM_ROOT/projects/backend`, frontend `AI_TEAM_ROOT/projects/frontend`.
- Claude Code, Codex, Antigravity는 실제 사용 가능한 runner/model로 배정한다. 모델 이름을 다른 제공자에 강제하지 않는다. Git author 및 SSH identity를 확인하고 전역 Git 설정을 변경하지 않는다.
- 먼저 기존 저장소 main, 열린 PR, CI, API/event 계약, DB migration, 테스트 및 배포 상태를 조사한다. 알려진 저장소: platform-common, infrastructure, auth-service, user-service, challenge-service, reward-service, notification-service, web-bff, ai-team. 최신 목록을 재조회한다. React 저장소는 별도로 확인한다.
- 기존 완료 코드/진행 중 작업을 일괄 폐기하거나 재작성하지 않는다. 기존 계약과 데이터 보존, 점진적 migration 및 롤백 우선. 관련 없는 독립 작업은 병렬 진행한다.
- 각 Task에 소유 도메인, 의존성, Acceptance Criteria, 테스트, 리뷰, CI, migration/rollback, 변경 파일을 기록한다. 승인된 범위의 가역적 백엔드 작업은 반복 질문 없이 진행한다.
- 파괴적 변경, 실데이터 삭제, 운영 배포/비용 발생, 보안 권한 확대, 필수 GitHub 승인 등은 기존 승인 절차를 유지한다. Branch Protection 우회 금지. 토큰 한도/runner 오류/권한 부족 시 원인과 재개 위치 기록, 독립 작업은 계속 진행한다.

### 15. Manager의 첫 산출물 및 실행 요청

1. 본 문서를 현재 프로젝트 지침과 대조하여 최신 확장 기준으로 적용한다. 기존 동일 역할 문서를 갱신하고 불필요한 중복 문서 생성 금지.
2. 기존 저장소 상태, main/PR/CI, 실제 계약, 작업 중인 태스크, 진행 가능/차단 상태를 보고한다.
3. `ARCHITECTURE_GAP_ANALYSIS.md`, `SERVICE_OWNERSHIP.md`, `EVENT_CONTRACT_PLAN.md`, `MIGRATION_PLAN.md`, `EXPANSION_ROADMAP.md`, `DECISION_LOG.md` 및 프론트 승인 상태 기록을 기존 문서 구조에 맞게 갱신한다.
4. 의존성 기반 백엔드 Task/Workflow를 구성하고 기존 승인 범위에서 실행한다. 모든 프론트 구현 태스크는 3절에 따라 차단한다.
5. 프론트 작업 시작 조건에 도달하면 반드시 사용자에게 질문하고, 명시적 승인 범위 안에서만 진행한다. 승인 전 다른 백엔드 작업은 계속한다.
6. 코드 변경/테스트/PR/CI/실제 배포 결과를 구분하여 보고한다. 문서만 작성한 경우 구현 완료라고 표시하지 않는다.
