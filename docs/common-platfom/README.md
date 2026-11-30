# Common Platform
버전 1.0.0 · 2026-11-28 · Team-JEGL

공통 플랫폼 개발 기준 문서. AI 개발팀 구축 및 Project-C는 별개 프로젝트다.

## 읽는 순서
1. [AGENTS](AGENTS.md) — 작업 및 승인 정책
2. [PLATFORM_REQUIREMENTS](PLATFORM_REQUIREMENTS.md) — 기능 범위
3. [ARCHITECTURE](ARCHITECTURE.md) — 구조와 기술 스택
4. [DEVELOPMENT_STANDARDS](DEVELOPMENT_STANDARDS.md) — 구현 및 검증 규칙
5. [SECURITY](SECURITY.md) — 인증 및 보안
6. [INFRASTRUCTURE](INFRASTRUCTURE.md) — 운영 및 배포
7. [ROADMAP](ROADMAP.md) — 단계별 완료 기준
8. [DECISIONS](DECISIONS.md) — 확정 사항과 미결정 항목

## 최초 실행 지시
Engineering Manager는 기존 저장소 및 구현 상태를 확인하고 Phase 01 Kafka Infrastructure부터 시작한다. 완료된 작업은 반복하지 않는다. 의존성을 분석하여 작업을 분배하고 테스트, 리뷰, PR 생성까지 진행한다. 승인된 범위에서 반복 확인을 최소화하며, 차단된 작업과 독립적인 작업은 계속 진행한다. 운영 배포는 사용자 승인 없이 실행하지 않는다. Phase별 결과와 미해결 사항을 추적한다.

권장 설치 위치: `C:\AI\ai-team\docs\common-platform\`.
