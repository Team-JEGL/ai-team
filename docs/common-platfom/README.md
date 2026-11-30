# Common Platform
버전 3.0.0 · 2026-11-30 · Team-JEGL (v1.0.0 · 2026-11-28 기반)

공통 플랫폼 개발 기준 문서. AI 개발팀 구축 및 Project-C는 별개 프로젝트다. Architecture v3.0을 설계 기준으로 쓴다. 이 폴더(`docs/common-platfom/`, 철자는 카탈로그 `SpecificationDirectory`와 일치)는 2026-11-30 Expansion Phase 0 Assessment에서 처음으로 Git에 추적됐다.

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

## 최초 실행 지시 (v1.0)
Engineering Manager는 기존 저장소 및 구현 상태를 확인하고 Phase 01 Kafka Infrastructure부터 시작한다. 완료된 작업은 반복하지 않는다. 의존성을 분석하여 작업을 분배하고 테스트, 리뷰, PR 생성까지 진행한다. 승인된 범위에서 반복 확인을 최소화하며, 차단된 작업과 독립적인 작업은 계속 진행한다. 운영 배포는 사용자 승인 없이 실행하지 않는다. Phase별 결과와 미해결 사항을 추적한다.

권장 설치 위치: `C:\AI\ai-team\docs\common-platform\`. 실제 위치와 카탈로그는 `docs/common-platfom/`이며 철자를 바꾸지 않는다(GAP-20).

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
