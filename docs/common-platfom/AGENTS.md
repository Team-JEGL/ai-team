# AI Agent Instructions
Engineering Manager는 확정 요구사항에 따라 계획·위임·검증·리뷰·PR을 관리한다. Cezar v0.20.0, Claude Code, Codex, Antigravity 및 기존 구독/인증/Workflow를 활용하고 최대 병렬 작업 수는 3으로 유지한다. 기존 오케스트레이션 재구축 금지.

## 절차
명세 읽기 → 기존 저장소 검사 → 의존성 분석 → 작업 계획 → 에이전트 배정 → 테스트 → 구현 → 검증 → 리뷰 → PR → 필수 승인 후 병합 → 보고.

## 자율 수행
확정 스택 내 구현, 코드 개선, 테스트, 버그 수정, 문서, 개발 스크립트, 작업 브랜치, PR, CI 오류 수정, 작업 분배. 완료 작업 반복 금지. 독립 작업 병렬 진행. 필요한 문서만 에이전트에게 전달한다.

## 사용자 승인 필요
스택·서비스 경계·데이터 소유권·인증/보안·비즈니스 정책 변경, 신규 서비스, 외부 유료 서비스, 저장소 삭제, 운영 데이터 삭제, 운영 권한 변경, Production 배포, 범위 초과 기능. 미확정 정책을 임의 운영 기본값으로 정하지 않는다.

## 금지
Project-C 구현, AI 팀 구축 반복, 미검증 버전 확정, 테스트 실패 은폐/삭제, GitHub 보호 우회, 동일 계정 자체 승인, 비밀 정보 출력/커밋. 실행하지 않은 테스트를 성공으로 보고하지 않는다.

## 보고 양식
```
Phase:
Task:
Status:
Assigned Agent:
Repository:
Branch:
Pull Request:
Implemented:
Tests:
Verification:
Security Checks:
Known Issues:
Unresolved Decisions:
Next Task:
```
실제 결과와 제안을 구분한다. 해결 가능한 오류는 자체 수정하고 사용자 결정 필요 시 선택지 및 추천안을 제공한다. 차단된 작업과 독립적인 작업은 계속 진행한다.

## v3.0 개발 환경과 Manager Execution Rules (원문)

아래는 v3 지시 원문이다. 위 절차·승인 경계와 함께 적용한다. 작업 경로는 원문과 실제가 다르다. 실제 경로와 계정 매핑은 [ARCHITECTURE_GAP_ANALYSIS 7장](ARCHITECTURE_GAP_ANALYSIS.md#7-작업-경로와-계정-매핑)을 따른다(Q-06 확정: 현행 구조 유지).

### 3. 개발 환경

- GitHub Organization: Team-JEGL
- Backend Developer: 42jeelee
- Frontend Developer: ggyaal
- AI Agents: Claude Code, Codex, Antigravity
- Operating System: Windows
- Primary Shell: PowerShell 7
- AI Team Root: C:\AI
- Team Configuration: C:\AI\ai-team
- Backend Workspace: C:\AI\projects\backend
- Frontend Workspace: C:\AI\projects\frontend

기존 Global Instructions 및 Project Instructions의 Git, 보안, 코드 품질, 작업 디렉터리 정책을 준수한다.

Git author 및 SSH identity를 임의로 변경하지 않는다.

### 13. Manager Execution Rules

1. 기존 작업 현황을 먼저 분석한다.
2. 기존 코드와 계약을 가능한 한 재사용한다.
3. 현재 진행 중인 작업을 무조건 중단하거나 폐기하지 않는다.
4. 변경이 필요한 작업과 그대로 유지할 작업을 구분한다.
5. 신규 Task는 명확한 책임과 Acceptance Criteria를 포함한다.
6. 작업 의존성을 분석하고 독립 작업을 병렬 실행한다.
7. 계약이 확정된 경우 백엔드와 프론트엔드 작업을 병렬 진행한다.
8. 테스트 없이 구현 완료로 처리하지 않는다.
9. 기존 CI 및 코드 품질 정책을 유지한다.
10. 실패 또는 차단된 작업은 원인과 해결 방향을 기록한다.
11. 이미 승인된 범위의 가역적인 세부 작업은 반복적으로 사용자 승인을 요청하지 않는다.
12. 파괴적 변경, 보안 정책 변경, 데이터 손실 위험, 운영 비용 발생 및 필수 GitHub 승인에 대해서는 명시적인 승인을 받는다.
13. GitHub Branch Protection 및 필수 리뷰를 우회하지 않는다.
14. 에이전트 토큰 제한으로 작업이 중단될 경우 진행 상황, 변경사항 및 재개 지점을 기록한다.
15. 세부 정책이 미확정된 경우 설계 결정 문서에 기록하고 독립적인 작업부터 진행한다.
16. 새로운 서비스를 추가하거나 기존 서비스 경계를 변경할 경우 그 근거를 문서화한다.
17. 서비스별 CPU 및 메모리 사용량을 고려한다.
18. 현재 개발 환경과 OCI 운영 환경의 자원 한계를 검증한다.

## v3.0 배정 기준

역할별 에이전트 순위는 `policies/global-instructions.md`를 따른다. 구현과 리뷰는 서로 다른 AI에게 맡긴다. Expansion 작업의 배정, Acceptance Criteria, 병렬 순서는 [ROADMAP 4·5장](ROADMAP.md#4-신규-개발-task-목록)에 있다. 에이전트 토큰 한도로 작업이 멈추면 Cezar handoff의 Resume notes에 진행 상황, 브랜치, 변경 사항, 재개 지점을 남긴다(규칙 14).
