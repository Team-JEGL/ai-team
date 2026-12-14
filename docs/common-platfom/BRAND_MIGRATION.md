# 꺌 명칭 이전 계획

[브랜드 정책](BRAND.md) · D-V41-51 · 2026-12-15

## 실행 순서와 전환 조건

1. 1단계에서 ai-team 산문을 갱신하고 계약 검증을 통과시킨다. 다른 저장소 산문은 아래 변경 목록을 바탕으로 승인 후 저장소별 PR로 진행한다.
2. social, auth, content, activity 열린 PR의 계약·권한·빌드 변경을 먼저 안정화한다. 각 PR이 병합 또는 종료되고 최신 기본 브랜치로 빌드와 계약 테스트가 통과한 직후를 첫 후보로 잡는다. 쌓이는 기능 PR 전체를 일괄 동결할 필요는 없으며, 이름을 바꾸는 표면과 겹치는 저장소에만 전환 창을 합의한다.
3. 사용자가 승인한 B 항목을 의존성이 낮은 표시명부터 처리한다. 외부 소비자가 있는 패키지와 운영 엔드포인트는 먼저 호환 경로를 구축한다. 기존 소비자, 오래된 배포와 재시도 작업을 확인 후 전환한다.
4. 호환 기간은 아래 최소 제안과 소비자 확인을 함께 적용한다. 배포·빌드·이벤트 소비 또는 로그인에 회귀가 발생하면 해당 항목의 구 경로를 복구하고, 의존 서비스 전체를 함께 검증한다. 구 경로 제거는 별도 승인 시점이다.

## 영향 목록

A는 산문 변경 묶음, B는 동일한 전환 절차를 공유하는 식별자 묶음, C는 일반 용도의 공통 요소다. 동일 문자열이 다른 역할로 쓰이면 역할별로 분리한다. 근거는 저장소 루트 상대 경로 기준이다.

### ai-team

| 분류 | 대상 | 대표 근거 |
| --- | --- | --- |
| A | 플랫폼·GDS 문서 및 Project-B 연동 설명, 에이전트 지침, 상태 문서 | `docs/common-platfom/README.md:1`, `docs/common-platfom/AGENTS.md:108`, `docs/project-b/REQUIREMENTS.md:88`, `docs/status/current.md:16` |
| B | 문서·계약 경로, 파일명, 카탈로그 및 상대 링크, 검증기와 GitHub Actions workflow/job 식별자·표시명 | `config/repositories.psd1:5`, `scripts/verify-common-platform-contracts.mjs:7`, `.github/workflows/common-platform-contracts.yml:1`, `.github/contract-ci/package.json:2` |
| B | 자동화 진행 상태의 program ID `common-platform`과 그에 따른 상태 파일명, Node·PowerShell 기본 인자 | `scripts/lib/progress.mjs:3`, `scripts/lib/progress.mjs:5`, `scripts/TeamJegl.Progress.psm1:28` |
| C | JVM Class Data Sharing 약어 CDS | `docs/common-platfom/INFRASTRUCTURE.md:83`, `docs/common-platfom/ARCHITECTURE_GAP_ANALYSIS.md:319` |

## 식별자 이전안 (B)

작업량은 구현·검증 기준 엔지니어 일수의 초기 추정치다. 운영 승인 대기, 호환 유지 기간, 외부 소비자 일정은 별도다.

| 대상과 후보 | 영향·작업 순서 | 호환과 롤백 | 작업량 및 승인 |
| --- | --- | --- | --- |
| 문서·계약 경로와 CI: `docs/ggyaal-platform/`, `contracts/ggyaal-platform/`, `ggyaal-platform-contracts.yml`. **유지 권장**, 기존 상대 경로와 외부 링크 및 필수 체크를 유지하면 표시명 변경과 독립적으로 검증 가능 | ai-team, 계약 사용하는 서비스, 카탈로그, GitHub Actions 순으로 참조를 목록화. 이전 시 새 위치를 준비하고 구 링크 연결 후 검증기·카탈로그 갱신, 마지막에 필수 체크 전환 | 계약 경로 복제 대신 같은 원본으로 해석되는 호환 경로를 선행 검증. 2개 릴리스 이상 구 링크 보존. 체크 이름 변경 실패 시 기존 workflow/job과 필수 체크 조합으로 복원 | 2–4일. 경로 이전과 필수 체크 전환 승인 |
| 진행 상태 program ID: `ggyaal-platform`. **유지 권장**, 현재 기본값으로 작성한 상태의 리비전·진행 이력을 보존 | ai-team Node·PowerShell 도구와 실행자. 승인 시 기존 상태 스냅샷을 확보하고 작업자 쓰기를 잠시 멈춘 뒤 ID 별칭과 같은 원본 상태를 검증하고 읽기·쓰기 한 곳으로 전환 | 2개 릴리스에서 구·신 CLI ID를 단일 저장 경로에 매핑. 오류 시 별칭과 기본값 원복, 전환 중 쓰기 내역을 복구 후 재개 | 2–3일. 상태 백업·쓰기 중지·별칭 종료 승인 |
