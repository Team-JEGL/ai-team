# 공통 플랫폼 자율 운영

카탈로그의 SpecificationDirectory에서 ARCHITECTURE.md, ROADMAP.md, AGENTS.md, DEVELOPMENT_STANDARDS.md, INFRASTRUCTURE.md를 찾는다. 명세 폴더가 이동하면 config/repositories.psd1의 해당 값만 갱신한다. 초기화는 [설정 절차](setup.md)를 따른다.

## 매니저 연결과 점검

- 사용자가 Cezar에서 Engineering Manager를 열고 설정의 프로젝트 연결을 전체 프로젝트로 저장한다. 설치된 API에서 같은 설정은 PATCH /api/v1/workspace/managers/:id의 JSON 본문 {"projects":"all"}이다. 이 선택은 이후 등록하는 프로젝트에도 적용되고 매니저에게 연결된 모든 프로젝트의 작업 배정 범위를 부여한다.
- 작업공간 동시 실행 값은 3이다. 진행 모듈도 예약·실행·PR 대기 작업에 슬롯 3개를 적용한다.
- 매니저가 만든 작업은 결과 보고 시 후속 턴을 연다. 병합 후 별도 후속 턴이 필요하거나 기존 후속 턴이 실패하면 사용자 승인으로 저장 job을 운영할 수 있다. 먼저 cez manager job list로 team-jegl-roadmap-tick이 있는지 확인한다. 새 제안은 cez manager job add --name team-jegl-roadmap-tick --every 120 "<아래 프롬프트>"로 한 번만 올린다. 주기 점검(cronMinutes)은 매니저 설정에서 사용자가 필요에 따라 선택한다.
- 설계 승인은 complex-feature/devops의 gate.human에서 한 번 받는다. 게시 이후의 일반 PR은 PR마다 사용자 승인을 받지 않고 [자동 병합 정책](../policies/global-instructions.md#자동-병합-정책)으로 판정한다. 사용자 승인 필수 사항에 해당하는 PR만 병합 전에 승인을 받는다. 현재 workflow는 게시 agent에서 래퍼를 사용한다. github.wait-ci 사용 시 Cezar가 인식하는 GitHub 원격과 유효 PR 번호가 필요하다. 필수 CI 검증에는 래퍼로 조회한 실제 PR의 현재 HEAD 검사 결과를 기록한다.

## 매니저 루프와 120분 job 프롬프트

> 정책과 저장소 카탈로그를 적용한다. scripts/TeamJegl.Progress.psm1을 import하고 Get-ProgressNextActions -Summary로 상태를 요약한다. 최초에는 Initialize-ProgressState를 한 번 실행한다. 매니저 작업 목록과 승인된 래퍼의 읽기 전용 PR 조회로 예약·run·브랜치·PR 상태를 대조한다. 작업 ID순으로 정렬한 run ID, 상태, PR 번호, HEAD, 리뷰·필수 CI·병합 상태를 Register-ProgressTick의 ObservedState에 넘기고 할 일이 없으면 -NoWork를 준다. 이전 지문과 같고 할 일이 없으면 한 줄로 종료한다. 무동작 횟수 12에서 주기 완화나 중지를 한 번 제안한다. 작업 배정 전에는 상태 파일에 dispatching을 먼저 기록한다. 재시작 후 기존 예약은 제목 태그로 확인하고 확인이 불충분하면 보존한다. 이 문서의 의존성·수정 한도·자동 병합 판정 규칙을 적용한다.

1. 진행 파일은 본 ai-team 체크아웃의 .ai/team-jegl/progress/common-platform.json에 저장한다. Cezar run과 handoff는 작업 안의 재개에 사용한다. 실제 run·PR과 파일이 다르면 최신 증거를 읽어 상태를 맞춘다. Antigravity는 같은 세션 재개를 전제로 하지 않고 기존 브랜치·인계에서 이어진 작업을 배정한다.
2. ROADMAP의 Phase와 완료 기준을 불러오고, 초기에는 이전 Phase를 선행으로 둔다. 의존 변경은 Set-ProgressPhase -DependsOn 및 -DependencyNote로 근거를 남긴다. Get-ProgressNextActions의 plan으로 초기 업무를 구체화한다. 범위, 저장소, 선행 작업 ID, workflow, runner와 검증 기준을 기록한다. ROADMAP 변경 시 배정을 보류하고 Phase 계획을 검토한 후 Update-ProgressRoadmap으로 해시를 갱신한다. Phase 추가·삭제·재정렬은 진행 파일을 백업하고 이행 계획을 세운다.
3. Get-ProgressNextActions의 dispatch 후보를 최신 revision으로 한 건씩 예약한다. status=dispatching 예약이 배정 시도를 카운트한다. 첫 시도 제목은 예를 들어 [cp:01-a#1] Kafka 구성이다. 예약 후 `cez manager task create --project <id> --title "[cp:01-a#1] Kafka 구성" --workflow <workflow> --runner <runner> "<objective>"`로 시작하고 run ID를 기록한다. 실제 배정에서는 해당 예약의 태그를 제목에 넣는다. 모델 선택은 Auto이며 --model은 생략한다. 역할별 우선순위는 정책을 따르고 구현과 리뷰는 가능한 한 독립 runner에 배정한다.
4. 예약 뒤 세션이 끊겼다면 먼저 cez manager tasks --json에서 같은 태그를 찾는다. 일치하면 그 run을 기록한다. 조회 오류나 상태 불일치가 있으면 예약을 보존한다. 실제로 실행이 생성되지 않았음을 확인한 때만 계획 상태로 되돌려 다음 시도를 검토한다. 자동 수정은 같은 문제당 2회, 재배정을 포함한 배정은 3회, 일일 배정은 UTC 기준 12건이다. 상한에 닿은 미해결 작업은 차단 사유를 남긴다.
5. PR마다 현재 HEAD 기준으로 자동 병합 조건 7개를 판정하고 각 조건의 증거(리뷰 verdict와 runner, 검사 결과 또는 `CI 미구성`과 QA 증거, 보호 규칙 상태 또는 `보호 규칙 미적용(플랜 제한)`, mergeable, 선행 작업)를 ObservedState와 보고에 남긴다. CI 실패·리뷰 반려·충돌은 수정 작업을 자동 배정하고 새 HEAD로 다시 판정한다. 모두 충족하고 승인 필수 사항이 아니면 Squash and Merge 대상이다. Cezar 0.20.0에서는 매니저와 task가 병합할 수 없으므로 병합 가능 PR을 awaiting_merge로 두고 판정 결과와 함께 한 번에 묶어 사용자에게 병합 수행을 요청한다. 병합 카드는 GitHub가 병합 가능으로 판정하는 저장소에서만 제안하고, Free 비공개 저장소처럼 같은 원인과 HEAD로 실패한 카드는 다시 제안하지 않는다. 아래 체크리스트로 병합을 확인한다. Phase의 모든 PR이 병합되고 ROADMAP 완료 기준별 검증 증거가 있을 때 Set-ProgressPhase -Status done으로 완료를 기록한다. 다음 루프에서 선행 Phase를 충족한 후속 작업을 선택한다. Production은 별도 사용자 승인이 필요하다.

### 병합 후 체크리스트

- 래퍼로 원격 PR의 `MERGED` 상태와 병합 커밋 SHA를 확인해 기록하고 진행 상태를 merged로 갱신한다.
- 열린 종속 PR은 갱신된 base와 각 PR의 최신 HEAD를 기준으로 선행 조건, 충돌, 독립 리뷰, 필수 CI·테스트 및 보호 규칙을 다시 확인한다. 증거가 부족한 조건은 미충족으로 기록하고 필요한 재검증을 배정한다.
- 선행 조건이 충족된 후속 작업을 같은 루프에서 배정한다.

~~~powershell
Import-Module ./scripts/TeamJegl.Progress.psm1
$state = Initialize-ProgressState
$state = Set-ProgressTask -Revision $state.revision -PhaseId '01' -TaskId '01-a' -Changes @{
    title = 'Kafka 구성'; repository = 'infrastructure'; workflow = 'team-jegl-devops'; runner = 'codex'
}
Get-ProgressNextActions
~~~

## 차단 처리

현재 권한으로 해결 가능한지, 기존 CLI·API·workflow·skill이 해결 가능한지, 프로젝트 스크립트를 쓸 수 있는지, 독립 에이전트 재배정이 가능한지, 다른 독립 작업을 계속할 수 있는지 차례로 확인한다. Add-ProgressBlocker에 permission, cli-api, script, reassign, independent-work별 확인 결과와 사유를 기록한다. HEAD가 있으면 -HeadSha를 함께 기록한다. 동일 사유와 HEAD의 차단은 상태나 사용자 결정이 달라질 때까지 자동으로 재시도하지 않는다. 사용자 결정이 필요한 경우에만 -NeedsUser를 기록하고 실제 선택지와 재개 조건을 한 카드로 묶는다. 의존 작업은 보류하고 나머지 자동화는 계속한다.

| 제약 | 적용 방법 |
| --- | --- |
| 신규 프로젝트·저장소·홈 설정 | P1·P1-b·P2는 정책 PR 병합 후 적용한다. 다른 경로, 공개 범위 변경 및 홈 skill 동기화는 승인 경계를 따른다. |
| Cezar 매니저 병합 | 0.20.0의 매니저는 승인 카드 제안만 할 수 있고 task는 병합이 금지된다. 카드는 Free 비공개 저장소에서 실행에 실패했다. 조건을 충족한 PR은 사용자가 병합하며, 실행 수단 확보 전까지 이 차단은 permission·cli-api 확인 결과와 함께 한 번 기록한다. SSH 별칭 origin은 GitHub 인식 실패 원인이므로 setup.md의 원격 정규화 절차를 따른다. |
| 필수 CI·브랜치 보호 부재 | 공통 운영 정책의 판정 기준을 적용해 `CI 미구성`, `보호 규칙 미적용(플랜 제한)`을 기록하고 대체 증거로 판정한다. |
| 병합 이벤트·저장 job·주기 점검 | 매니저의 작업 완료 후속 턴과 승인받은 120분 job을 사용한다. |
| Runner 전환 | Graph의 차단 노드는 인계와 브랜치를 보존해 다음 순위 runner로 재배정한다. |
| 관리자 권한·추가 비용·보안·운영 | 영향과 변경안을 기록한 다음 사용자 결정을 기다린다. |

## GitHub Auto Merge 별도 검토

승인된 GitHub 래퍼의 읽기 전용 호출 api orgs/Team-JEGL --jq '.plan.name' 결과가 free였다. GitHub Free 조직의 비공개 저장소는 GitHub Auto Merge와 필수 리뷰·상태 검사 보호 규칙을 지원하지 않는다. GitHub Team으로 변경하면 이 기능들을 검토할 수 있다. 공개 표시 요금은 사용자당 월 USD 4이며 실제 청구액은 좌석과 계약·세금 조건에 따른다. [Auto Merge 지원 범위](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-auto-merge-for-pull-requests-in-your-repository) · [보호 규칙 지원 범위](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches) · [GitHub 요금](https://github.com/pricing)

별도 도입을 승인한다면 조직 관리자는 먼저 Team 좌석 비용을 확인한다. 저장소 관리자는 main의 PR 필수, 작성자 외 독립 승인 1건 이상, 새 커밋 시 오래된 승인 무효화, 필수 CI 검사, 리뷰 대화 해결, 보호 규칙 우회 금지를 검토한다. 이후 Settings → General → Pull Requests의 Allow auto-merge와 squash 병합 사용을 별도로 검토한다. 실제 리뷰어 권한과 해당 PR의 요구 조건을 확인해야 하며, 작성자 계정 자체 승인이나 다른 팀 계정 차용은 허용되지 않는다. Team으로 바꿔도 Cezar 0.20.0의 매니저 병합은 사용자 카드 승인을 거치므로 PR별 무승인 병합은 Cezar 기능 또는 별도 승인된 실행 수단이 필요하다. 현재 운영 경로는 Manager의 조건 판정과 사용자의 병합 수행이다.
