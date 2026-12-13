# AI 자원과 Cezar 워크플로 운영

역할별 배정, 계정 분리 및 승인 범위는 [공통 운영 정책](global-instructions.md)을 따른다.

## 자원 사용

- Claude Code와 Codex는 기존 구독, Antigravity는 기존 Google 계정을 사용한다. 미승인 유료 API 키·크레딧·서비스를 추가하지 않고 공급자의 사용 제한을 우회하지 않는다. 예상 밖의 과금·인증 변경은 보고한다.
- 팀 운영 기준은 동시 작업 3개, 추가 모니터링 세션 3개, 대기 세션 유휴 제한 15분, 작업별 메모리 제한 없음, Park 모니터링, 사용량 초기화 후 자동 재개 활성화, 완료 worktree 10개 보존이다. 실제 적용값은 Cezar 설정에서 확인한다. 동일 문제의 자동 수정 최대 횟수는 2회다.
- Cezar Dashboard의 토큰·비용 지표를 참고한다. 제공되지 않는 지표는 미확인으로 기록하며 API 환산 비용과 실제 구독 청구액을 구분한다.
- 구독 한도는 `node scripts/ai-usage.mjs`(`--json`, `--offline`, `--runner`)로 읽기 전용 확인한다. runner별 상태(가용·소진·미확인), 사용률, 초기화 시각, 근거 출처를 출력하며, 한도 초기화 크레딧 사용 같은 쓰기 동작, 인증 파일 읽기, 계정 ID·토큰 출력은 하지 않는다. 2026-12-08 확인 기준 출처는 다음과 같다. 상시 감시나 자동 runner 전환은 하지 않으며 필요할 때 조회한다.
  - Codex(codex-cli 0.174.0): `codex app-server`의 `account/rateLimits/read`로 5시간·주간 사용률과 초기화 시각을 실시간 조회한다. 실패하거나 `--offline`이면 `~/.codex/sessions` 로그의 최신 `token_count.rate_limits` 기록을 기록 시각과 함께 쓴다.
  - Antigravity(agy 1.5.26): `agy usage --json`의 `remaining_fraction`과 `reset_time`으로 모델 그룹별 주간 잔여량을 실시간 조회한다. `~/.gemini/antigravity-cli` 로컬 상태 파일에는 할당량 기록이 없다.
  - Claude Code(2.1.337): 사용률은 미확인이다. `~/.claude/projects` 대화 로그는 한도 거부 시점의 `rate_limit_info`(유형, 초기화 시각)만 남기므로, 초기화 전 거부 기록이 있으면 소진으로, 그 외에는 미확인으로 표시한다. statusline 입력은 설정되어 있지 않고 설정 변경은 전역 변경 승인 대상이다. `/usage`는 대화형 명령이며 OAuth 토큰을 직접 사용하는 조회는 하지 않는다.

## 에이전트 배정과 사용량 균형

- Claude Code, Codex, AGY(Cezar runner `antigravity`)를 상시 배정하는 핵심 에이전트로 운영한다. AGY에도 서비스 설계·구현, 백엔드 개발과 버그 수정·리팩토링, 테스트 작성·실행, 독립 리뷰, 보안·데이터 정합성 검증, API·Kafka 계약 검증, Project-B 기술 검증과 PoC를 맡긴다.
- 공통 운영 정책의 역할별 순위를 출발점으로 삼고, 작업별로 5시간·주간 잔여량과 초기화 예정 시각, 모델의 작업 적합성과 실제 작업 품질, 현재 작업과 대기열, 과거 성공률과 재시도 횟수를 함께 고려한다. AGY는 Gemini 그룹과 Claude 그룹을 각각 확인한다. `node scripts/ai-usage.mjs` 조회 결과와 Cezar 실행 기록을 활용하고, 확인할 수 없는 사용량과 초기화 시각은 미확인으로 기록한다.
- 한도에 도달하기 전에 적합한 에이전트로 작업을 분산한다. 매니저의 조율·의사결정·품질 관리·인수인계에 필요한 사용량을 확보한다. 필요한 개발 작업의 대기 시간을 줄이는 것이 목적이며 사용량 소진 자체를 목표로 삼지 않는다.
- 독립 작업은 범위를 나눠 병렬로 배정한다. 독립 리뷰는 변경을 작성한 runner와 다른 runner에 배정한다. MN56의 무거운 빌드, Testcontainers, E2E 동시 실행 제한과 Test Guard를 준수한다. 기존 승인·보안·추가 과금 금지 정책을 적용한다.

## 워크플로 선택과 검증

| 워크플로 (`team-jegl-` 접두사) | 용도 | 게시 전 필수 검증 |
| --- | --- | --- |
| quick-task | 간단한 수정과 문서 | QA |
| feature | 일반 기능 | QA, 코드 리뷰 |
| complex-feature | 복잡한 기능과 아키텍처 | 구현 전 설계 승인, QA, 코드·보안 리뷰 |
| bugfix | 결함 재현과 수정 | QA, 코드 리뷰 |
| review | 코드·보안 리뷰 | 읽기 전용 |
| qa | 기능·통합 테스트 | 읽기 전용 |
| devops | 인프라와 CI/CD | 구현 전 설계 승인, QA, 코드·보안 리뷰 |

게시 단계는 필수 검증을 통과한 경로에서만 실행한다. 게시 직전에도 검증에서 기록한 커밋과 현재 HEAD를 대조한다. 증거 부족, 검증 실패, 계정 불일치, 게시 실패가 있으면 현재까지의 결과와 막힌 단계를 보고한다. quick-task에는 자동 수정이나 별도 리뷰 단계를 추가하지 않는다.

## 병합 단계

- 7개 workflow의 모든 노드는 병합하지 않으며 노드 지시의 병합 금지 문구를 유지한다. 게시 workflow 5종(feature, bugfix, quick-task, complex-feature, devops)은 게시 뒤 읽기 전용 `merge_readiness` 노드가 7개 조건의 판정 표를 보고하고 `awaiting_merge`, `needs_user`, `not_ready` 중 하나로 끝난다. 이 판정은 증거일 뿐이며, 병합은 workflow가 끝난 뒤 Manager가 [자동 병합 정책](global-instructions.md#자동-병합-정책)의 조건을 PR 현재 HEAD 기준으로 판정하는 별도 단계다. 자동 병합을 실행하는 workflow 노드, 스크립트, GitHub Action은 두지 않는다.
- quick-task 게시 경로에는 리뷰 노드가 없다. 독립 리뷰 조건을 위해 게시된 PR에 다른 runner의 team-jegl-review 작업을 배정하고 그 verdict를 같은 HEAD의 증거로 쓴다. feature·bugfix는 workflow의 코드 리뷰, complex-feature·devops는 코드·보안 리뷰 결과를 쓴다. 리뷰를 수행한 runner가 구현 runner와 같으면 별도 독립 리뷰를 배정한다.
- CI 실패나 리뷰 반려는 같은 브랜치에서 수정 작업을 배정하고, 새 HEAD에 대해 QA와 리뷰를 다시 받는다. 같은 문제의 자동 수정은 2회까지다.
- 병합 후 래퍼로 PR의 `MERGED` 상태와 병합 커밋 SHA를 확인한다. 확인한 뒤 진행 상태를 갱신하고 후속 작업을 시작한다. 이미 열린 종속 PR은 병합된 base와 현재 HEAD를 기준으로 의존성, 충돌, 리뷰, 필수 CI·테스트 및 보호 규칙을 다시 판정한다.
- Dependabot PR은 team-jegl-qa(읽기 전용)로 PR 브랜치의 빌드·테스트를, team-jegl-review로 변경 내용·호환성·보안 영향을 확인한 뒤 일반 PR과 같은 조건으로 판정한다. 주요 버전 변경이 승인된 프로젝트 요구사항 또는 아키텍처의 중대한 변경에 해당하면 사용자 승인 필수 사항으로 처리한다.
- Cezar 0.20.0의 현재 실행 수단: 매니저의 `cez manager merge`는 사용자가 승인하는 카드를 제안할 뿐이고(설치본 `dist/managers/prompts.js`), 매니저가 만든 task에는 병합 금지 시스템 프롬프트가 고정된다(`dist/managers/engine.js`의 `MANAGER_TASK_SYSTEM_PROMPT`). 카드 실행은 `dist/server/forge/github.js`의 `mergePullRequest`가 병합 가능 상태를 다시 조회한 뒤 `PUT repos/<owner>/<repo>/pulls/<n>/merge`를 호출하는 구조이며, GitHub Free 비공개 저장소에서는 실행에 실패했다. 실패 원인은 2026-12-02 조사에서 코드로 확인했다. 보호 규칙 조회가 플랜 제한(HTTP 403)으로 거부되어 `rules-unknown`이 되고, 카드는 `overrideRules` 없이 실행되어 409로 실패한다([대체 병합 경로](../docs/autonomous-operations.md#병합-카드-실패-원인과-대체-병합-경로)). 실행 수단이 마련되기 전에는 병합을 사용자가 수행한다.

## Cezar v0.20.0 배정과 재개

- Graph agent에 지정한 `runner`가 작업 생성의 `--runner`보다 우선한다. 노드에 runner가 없으면 작업 runner를, 작업 runner도 없다면 프로젝트 기본 runner를 사용한다. 설치 구현의 `dist/workflows/run.js`에서 `taskBackend`와 `step.runner ?? taskBackend`를 확인했다.
- Graph의 고정 runner와 역할별 기본값을 확인하고 [에이전트 배정과 사용량 균형](#에이전트-배정과-사용량-균형)에 따라 작업을 배정한다. 작업 runner를 상속하는 구현·수정 노드는 작업 생성 시 선택한 runner를 사용한다. 고정 리뷰 노드가 작성 runner와 같으면 다른 runner에 독립 리뷰를 배정하고 실제 리뷰 결과를 확인한다.
- `antigravity`는 설치된 runner 목록에 있고 `dist/core/runner-factory.js`에 실행 분기가 있다. 노드 스키마의 runner 목록 허용과 실제 계정의 가용성을 구분한다. `run.js`의 `RESUMABLE_BACKENDS`에는 Antigravity가 없으므로 당시 세션의 재개를 전제로 배정하지 않는다.
- 사용량 한도로 인계할 때는 기존 브랜치, worktree, 커밋, 인계 기록을 보존한다. 원래 작업을 중지하고 동일 변경의 병행 실행이나 초기화 후 자동 재개가 일어나지 않도록 중지 상태를 확인한 뒤, 가용하고 작업에 적합한 runner와 승인된 계정을 선택한다. 설치 v0.20.0의 `fallbackFailure`는 Graph Workflow를 자동 runner 전환에서 제외하고, 구형 단계형 워크플로에서도 마지막 단계 등의 조건을 적용한다. 대체 에이전트가 필요한 Graph 노드는 인계와 변경사항을 확인하고 수동으로 배정한다. 지원되는 초기화 후 재개는 runner 간 자동 전환과 별개다. 매니저 자동 전환은 미확인이다. 가용 대안이 없으면 중단하고 보고한다.
- `gate.human`은 `timeoutMs`를 설정할 때만 `timeout` 포트가 생긴다(`dist/workflows/graph.js`). complex-feature와 devops 설계 gate는 기존처럼 승인 또는 거절을 기다린다. 승인 범위는 설계와 실행 범위이며 운영 배포는 별도 승인이 필요하다.
- `github.draft-pr`는 `dist/workflows/run.js`에서 `createDraftPr`를 호출하며 `dist/server/forge/github.js`에서 `gh`를 직접 실행한다. Team-JEGL의 worktree 작성자 기반 계정 선택 래퍼를 경유하지 않으므로, 팀 워크플로의 게시에는 래퍼를 사용하는 agent 노드를 둔다. agent 지시는 운영 통제 수단이며 권한을 강제하는 보안 경계로 간주하지 않는다.

## 설치본 동기화

추적 원본은 `workflows/team-jegl-*.yaml`이다. 설치본은 각 프로젝트의 Git에서 제외된 `.ai/cezar/workflows/`에 있으며 Cezar는 그 디렉터리에서 로드한다. `scripts/sync-workflows.mjs`은 `--dry-run`에서 파일과 폴더를 쓰지 않고 `[SAME]`, `[DIFF]`, `[MISSING]`을 표시한다. 적용하면 누락 파일을 설치하고, 차이가 있는 설치본은 프로젝트의 `.ai/cezar/backups/workflows-*/`에 백업한 뒤 갱신한다. 원본과 설치본 각각을 설치된 Cezar 로더로 검증하고 파일 해시나 diff로 일치 여부를 확인한다. 홈에 쓰는 `node scripts/sync-skills.mjs` 실행은 전역 변경 승인 절차를 따른다.
