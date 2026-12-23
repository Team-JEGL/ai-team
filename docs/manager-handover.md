# Engineering Manager 인수인계 절차

Manager 모델이나 세션이 바뀌어도(Codex → Claude 등) 같은 상태에서 이어서 일하기 위한 절차다. 대화 기록, 모델 메모리, Cezar 세션 재개는 맥락의 원본으로 쓰지 않는다. **원본은 이 저장소의 문서, GitHub 상태, Cezar run 목록이다.** 인수자는 아래 순서대로 읽고 확인한 뒤 [현재 상태 스냅샷](status/current.md)을 갱신하고 업무를 이어간다.

## 1. 맥락의 원본

| 정보 | 원본 | 비고 |
| --- | --- | --- |
| 운영 정책·승인 경계·자동 병합 조건 | [policies/global-instructions.md](../policies/global-instructions.md) | 홈 Cezar `systemPrompt`와 다르면 더 엄격한 쪽 |
| runner 배정·workflow·사용량 확인 | [policies/usage.md](../policies/usage.md) | |
| 매니저 루프·병합 대행·차단 처리 | [docs/autonomous-operations.md](autonomous-operations.md) | |
| 공통 플랫폼 요구사항·아키텍처·결정 | [docs/common-platfom/](common-platfom/README.md) (`SpecificationDirectory`, 철자 그대로) | DECISIONS.md가 확정 결정의 원본 |
| 저장소·계정·기본 runner 카탈로그 | [config/repositories.psd1](../config/repositories.psd1) | |
| 진행 상태(Phase·Task·예약) | `node scripts/progress.mjs` → `<TeamRoot>/.ai/team-jegl/progress/common-platform.json` | 2026-12-08 기준 **파일 없음**(아래 4절) |
| 현재 상태 요약(사람이 읽는 스냅샷) | [docs/status/current.md](status/current.md) | 이 절차로 관리 |
| 실제 PR·CI·이슈 | GitHub(래퍼 읽기 전용 조회) | 문서보다 우선 |
| 실제 Task 상태 | Cezar run 목록(cockpit API, `cez runs list`) | 문서보다 우선 |

문서와 실제 상태가 다르면 **실제 상태(GitHub, Cezar run)를 따르고 문서를 고친다.**

## 2. 인수 체크리스트

순서대로 수행한다. 각 항목은 읽기 전용이다. 결과는 [현재 상태 스냅샷](status/current.md)에 반영한다.

1. [ ] 지시 확인: 전역 지시, 프로젝트 지시(Cezar `systemPrompt`), `policies/` 두 파일. 인계 지시문과 확정 결정(DECISIONS.md)이 충돌하면 결정을 유지하고 **확인 필요 항목**으로 기록한다(예: Keycloak 표기 ↔ D-V41-01).
2. [ ] 이전 스냅샷 확인: `docs/status/current.md`의 기준 시각, 진행 중 Task, 승인 대기, 다음 계획을 읽는다.
3. [ ] 프로젝트 목록: `cez projects`, 카탈로그, `repo list`.
4. [ ] Task 상태: 프로젝트별 run 목록에서 `running`·`waiting`·`failed`·최근 `done`을 확인한다. **매니저 교대 점검 중에는 실행 중인 run을 유지하고 같은 범위를 중복 배정하지 않는다.** 사용량 한도로 같은 작업을 인계할 때는 [5절의 원본 중지 절차](#5-사용량-한도-시-runner-재배정)를 따른다. `waiting`이 오래된 run은 원인(`error`)만 기록하고 정리는 사용자 판단으로 넘긴다.
5. [ ] GitHub: 저장소별 열린 PR(draft 여부, HEAD, CI, mergeable), 열린 이슈, main HEAD.
6. [ ] 승인·응답 대기: 병합 대행 요청 대상 PR, `gate.human` 대기, 사용자 결정 대기(DECISIONS.md의 Q 목록), Figma 게이트.
7. [ ] runner 가용성: `node scripts/ai-usage.mjs`. 소진 runner가 있으면 5절 절차.
8. [ ] 운영 서비스: 7절 명령으로 Discord 봇·Cezar·Cloudflare Tunnel·Docker 상태.
9. [ ] 스냅샷 갱신: `docs/status/current.md`를 갱신하고 PR로 올린다. 확인하지 못한 항목은 **미확인**으로 남긴다.
10. [ ] 인수 보고: 사용자에게 한국어로 보고한다(스냅샷 요약, 승인 필요 항목, 미확인 항목).

## 3. 확인 명령

모두 읽기 전용이다. `AI_TEAM_ROOT=$HOME/AI`를 먼저 지정한다. GitHub는 반드시 래퍼를 쓴다(`gh auth switch` 금지).

~~~bash
export AI_TEAM_ROOT="$HOME/AI"
GH="node $AI_TEAM_ROOT/ai-team/scripts/invoke-github.mjs"

# 프로젝트와 저장소
node "$CEZ_BIN" projects                                   # cockpit 등록 프로젝트
$GH repo list Team-JEGL --limit 50 --json name,visibility,pushedAt

# 저장소별 열린 PR·이슈·main HEAD
for r in ai-team infrastructure platform-common auth-service user-service reward-service \
         challenge-service notification-service web-bff ai-team-discord-bot; do
  echo "## $r"
  $GH pr list -R Team-JEGL/$r --state open --json number,title,isDraft,headRefName,updatedAt
  $GH issue list -R Team-JEGL/$r --state open --json number,title
  $GH api repos/Team-JEGL/$r/commits/main --jq '.sha[0:7]'
done

# 특정 PR의 병합 판정 입력(HEAD, CI, mergeable)
$GH pr view <n> -R Team-JEGL/<repo> \
  --json headRefOid,isDraft,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup

# Cezar run(프로젝트별). `cez runs list`는 현재 cockpit 기본 프로젝트만 보여 준다.
curl -s "$CEZ_API_URL/api/v1/projects"
curl -s "$CEZ_API_URL/api/v1/p/<project-id>/runs"         # id, status, runner, workflow, title, branch, error

# 진행 파일
node scripts/progress.mjs get                              # 파일이 없으면 오류. init은 아래 4절 참고
node scripts/progress.mjs next --summary

# runner 사용량
node scripts/ai-usage.mjs                                  # --json, --offline, --runner codex,claude,agy

# 운영 서비스(읽기 전용, 재시작·설정 변경 금지)
systemctl --user show ai-team-discord-bot cezar -p Id,ActiveState,SubState,ActiveEnterTimestamp,NRestarts
systemctl show cloudflared docker -p Id,ActiveState,SubState,ActiveEnterTimestamp,NRestarts
readlink -f ~/.local/share/ai-team-discord-bot/current     # 배포 릴리스 = 커밋 SHA
journalctl --user -u ai-team-discord-bot --since '24 hours ago' -q | grep -ciE 'error|fail|exception'
~~~

주의:

- 로컬 체크아웃의 `main`은 fetch하지 않으면 오래된 값이다. 원격 상태는 래퍼로 조회한다.
- 서비스 로그 본문, 환경 파일, `token-file`, `~/.codex`·`~/.claude` 인증 파일은 열람·출력하지 않는다. 로그는 건수나 상태만 본다.
- Docker 소켓은 현재 사용자 권한이 없어 `docker ps`가 거부된다. 컨테이너 목록은 미확인으로 기록하고 권한 변경은 하지 않는다.

## 4. 상태 문서 갱신 규칙

### docs/status/current.md

- **언제**: Manager 교대 시, PR 병합·Phase 완료 등 마일스톤 후, 사용자 결정 발생·해소 시, runner 소진·복구 시. 루프마다 쓰지 않는다(같은 내용 반복 금지).
- **무엇을**: 프로젝트별 진행, runner별 역할과 현재 작업, 열린 PR·이슈·브랜치·worktree, 승인 대기, 현재 이슈, 다음 계획, 미확인 항목.
- **어떻게**:
  - 맨 위에 기준 시각(KST)과 확인한 Manager·run ID를 적는다.
  - 모든 사실에 근거(PR 번호, HEAD SHA, run ID, 명령)를 붙인다. 근거가 없으면 **미확인**이라고 쓴다. 추측하지 않는다.
  - 전체를 덮어쓴다(스냅샷). 과거 이력은 git 기록과 아래 문서가 보존한다.
  - ai-team 저장소의 작업 브랜치에서 PR로 반영한다(main 직접 push 금지). 문서 PR은 quick-task로 게시한다.
- **누가**: 현재 Manager. 다른 Task는 자신의 결과를 report와 PR로 남기고, 스냅샷은 Manager가 합친다(동시 수정 충돌 방지).

### 다른 문서와의 분담

| 정보 | 갱신 위치 |
| --- | --- |
| 확정된 기술 결정·사용자 결정 | `docs/common-platfom/DECISIONS.md` (결정 ID, 근거, 날짜) |
| 사용자 요구사항·확정 기획 | `docs/common-platfom/PLATFORM_REQUIREMENTS.md`, 신규 프로젝트는 승인 후 별도 명세 폴더 |
| Phase·Task 진행 | `progress.mjs`(진행 파일) + ROADMAP 진행 표(Phase 완료 PR) |
| 구현·저장소 현황의 상세 기록 | `docs/common-platfom/ARCHITECTURE_GAP_ANALYSIS.md` 9장 |
| 운영 절차·정책 변경 | `docs/`, `policies/` (정책 파일 변경은 수동 승인 대상) |
| 지금 상태의 요약 | `docs/status/current.md` |

### 진행 파일(.ai/team-jegl/progress)

`scripts/lib/progress.mjs`의 경로는 `TEAMJEGL_STATE_DIR` 또는 카탈로그 `TeamRoot` 아래 `.ai/team-jegl/progress/common-platform.json`이다. 카탈로그의 `TeamRoot`는 Windows 값(`C:\AI\ai-team`)이므로 Linux에서는 경로를 확인한 뒤 사용한다. 2026-12-08 기준 진행 파일이 없어 [자율 운영](autonomous-operations.md)의 120분 루프는 진행 파일 없이 GitHub·run 대조로 운영되고 있다. `progress.mjs init`은 상태 파일을 만드는 쓰기 동작이므로, 도입은 경로 확인과 함께 별도 Task로 결정한다(스냅샷의 다음 계획에 기록).

## 5. 사용량 한도 시 runner 재배정

배정 기준은 [에이전트 배정과 사용량 균형](../policies/usage.md#에이전트-배정과-사용량-균형), 인계 절차는 [Cezar v0.20.0 배정과 재개](../policies/usage.md#cezar-v0200-배정과-재개)를 따른다. 상시 감시나 자동 전환은 하지 않는다.

1. **감지**: run이 `usage limit`, `quota reached`, `rate limit` 오류로 실패하거나 배정 전 점검이 필요하면 `node scripts/ai-usage.mjs`를 실행한다. 상태는 `가용`·`소진`·`미확인`이며 초기화 시각을 함께 기록한다. Claude는 사용률을 확인할 수 없으므로(미확인) 최근 거부 기록과 초기화 시각만 본다.
2. **보존 및 원본 중지**: 원래 run의 브랜치, worktree, 커밋, handoff를 보존한다. 사용량 한도로 같은 작업을 인계하려면 원래 run을 중지하고, 초기화 후 자동 재개 대상에서 제외됐는지 확인한 뒤 새 run을 배정한다. 2026-12-13 social #4에서는 한도로 실패한 원래 run이 자동 재개되어 같은 작업이 두 번 실행됐다.
3. **대체 runner 선택**: 가용한 runner 중 작업 적합성, 잔여 사용량과 초기화 시각, 현재 큐와 실행 이력을 고려해 선택한다. 같은 PR의 구현 runner와 리뷰 runner는 달라야 한다(독립 리뷰). 대체 결과 구현과 리뷰가 같은 runner가 되면 리뷰는 초기화를 기다리거나 다른 가용 runner로 넘긴다.
4. **재배정**: Graph workflow는 자동 runner 전환이 없다. 새 Task를 `--runner <대체>`로 만들고, 목표에 기존 브랜치·PR·handoff 경로와 "인계"를 명시한다(예: 제목 `… (Claude 인계)`). **노드에 runner가 고정된 workflow**는 `--runner`가 그 노드에 적용되지 않는다(`step.runner ?? taskBackend`). 예: `team-jegl-quick-task`의 `qa` 노드는 `runner: codex` 고정이라 Codex 소진 중 실패한다. 이 경우 고정 노드가 없는 workflow·agent 구성으로 같은 검증을 배정하거나 초기화까지 보류한다. workflow 파일 변경은 정책·workflow 변경이므로 수동 승인 대상이다.
5. **대안이 없으면**: 해당 작업만 `blocked`로 기록하고(사유, 초기화 시각, 재개 조건) 다른 독립 작업을 계속한다. 유료 플랜·크레딧 추가는 비용 승인 대상이므로 제안만 한다.
6. **기록**: 스냅샷의 runner 표와 현재 이슈에 소진 runner, 초기화 시각, 재배정한 run을 반영한다.

## 6. 교대 시 하지 않는 일

- 실행 중 run의 중단·취소, 같은 범위의 중복 배정
- PR 병합, `gh pr merge`, 승인 API 호출(병합은 사용자가 수행)
- 서비스 재시작, 설정·환경 파일 변경, 비밀값 열람·출력
- 오래된 worktree·브랜치 정리(삭제는 사용자 승인 대상)
- 확정 결정의 재논의(충돌은 확인 필요 항목으로 기록만 한다)

## 7. 운영 서비스 위치

| 서비스 | 단위 | 위치 |
| --- | --- | --- |
| Cezar cockpit | `systemctl --user` `cezar.service` | WorkingDirectory `~/AI/ai-team`, API `CEZ_API_URL`(기본 `http://127.0.0.1:4321`) |
| Discord 봇 | `systemctl --user` `ai-team-discord-bot.service` | `~/.local/share/ai-team-discord-bot/current` → `releases/<커밋 SHA>`. 저장소 Team-JEGL/ai-team-discord-bot, 개발 체크아웃 `~/AI/tools/ai-team-discord-bot` |
| Cloudflare Tunnel | system `cloudflared.service` | 토큰 파일은 열람 금지 |
| Docker | system `docker.service` | 소켓 권한 없음(목록 미확인) |
