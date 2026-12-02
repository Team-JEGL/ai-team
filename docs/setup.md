# Team-JEGL Cezar 설정

## 현재 구성

- Windows PowerShell 7과 Cezar v0.20.0을 사용한다. 점검 `d778646a`에서 Claude Code 2.1.332(Claude Pro 로그인), Codex 0.172.0(ChatGPT 로그인), agy 1.5.18 설치를 확인했다. agy 로그인과 실행은 미확인이다.
- 공통 플랫폼 프로젝트는 명세의 `C:\AI\projects\<repository>`에 배치한다. 기존 역할별 경로도 계정 해석에서 지원한다.
- ai-team의 로컬 `.ai/cezar/config.json`은 `defaultRunner: codex`를 사용한다. 우선순위는 노드 `runner`, 작업 `--runner`, 프로젝트 기본값 순이다. Claude로 구현을 지정하면 Claude 리뷰와 겹칠 수 있으므로 별도 리뷰를 배정한다. 이 기본값은 프로젝트별 설정이다.
- 설치본 7개는 PR #1 브랜치의 원본과 바이트가 일치한다. 로컬·원격 `main`은 아직 PR 적용 전 커밋 `56b74ae`이며 설치본과 7개 모두 다르다.

## 프로젝트 초기화

기본 실행은 읽기 전용 계획을 출력한다. 운영 정책 P1·P1-b·P2 적용 후 명시적으로 -Apply를 붙이면 승인된 비공개 저장소 확인·생성, SSH clone, 프로젝트별 Git 설정과 Cezar 등록을 진행한다. ARCHITECTURE.md가 없거나 저장소 표와 카탈로그의 교집합에 속하지 않으면 중단한다. 초기화는 현재 저장소에서 제공하는 스크립트의 버전을 사용하고, 설치 훅은 본 체크아웃의 스크립트를 참조한다.

```powershell
pwsh -NoProfile -File scripts/Initialize-Project.ps1 -Repository infrastructure
pwsh -NoProfile -File scripts/Test-DevEnvironment.ps1 -Require git,gh,pwsh,node,bash -Json
pwsh -NoProfile -File tests/Test-ProjectAutomation.ps1
```

결과 코드는 성공 0, 카탈로그·계정 결정 2, 사전 조건 3, 적용 또는 검증 실패 4다. 실패 이후 단계는 중단하고 이전에 완료한 단계는 재실행 시 확인한다. 기본 실행은 workflow 누락과 차이를 계획에 표시한다. `-Apply`는 누락 파일을 설치하고, 차이가 있는 설치본은 백업한 뒤 갱신한다. 홈 skill은 누락·차이를 보고하며 승인된 관리자가 기존 Sync-Skills.ps1을 실행한다. Docker Desktop은 관리자 권한·WSL2·라이선스 검토가 필요하고 Java 25는 기존 사용자 범위 패키지 관리자에서 검토할 수 있다. 도구 검사는 PATH와 파일 버전 정보를 출력한다.

기존 SSH 별칭 원격은 Cezar가 GitHub로 인식하지 못해 병합 조회가 409로 실패할 수 있다. 본 체크아웃 원격 변경을 승인한 사용자는 Initialize-Project.ps1 -Repository ai-team -NormalizeRemote로 계획을 확인하고 -Apply를 붙여 적용한다. 사전 검증은 Bash가 설치되어 있고 Cezar 프로세스의 PATH에서 해석되는지 확인해야 한다.

자율 진행·매니저 연결·병합 정책은 [자율 운영 절차](autonomous-operations.md)를 참고한다.

## 새 프로젝트 수동 절차

1. 승인된 저장소를 명세 경로에 배치한다. Git Bash를 실행하는 `bash.exe`가 **Cezar 프로세스의 PATH**에 있어야 한다. `where.exe bash`로 확인하고 PATH 변경 후 Cezar를 재시작한다. 찾을 수 없으면 lifecycle에서 `spawn bash ENOENT`가 발생한다.
2. 저장소를 Cezar에 등록한다. 실행 중인 cockpit의 프로젝트 추가 기능이나 기존 바이너리의 `node "$env:CEZ_BIN" projects add "<저장소 절대경로>"`를 사용한다.
3. 프로젝트 로컬 `.ai/cezar/config.json`의 `worktreeLifecycle.afterCreate`에 고유 `id`와 다음 `command`를 지정한다. `root_path`는 프로젝트 루트로 치환되고 작업 디렉터리는 새 worktree다. Cezar는 모든 OS에서 이 명령을 `bash -c`로 실행하고 `{{ root_path }}`를 직접 따옴표 처리하므로 따옴표로 감싸지 않는다. ai-team 위치는 `<AI>/projects/<repository>` 기준 상대 경로라서 macOS(`~/AI`)와 Windows(`C:/AI`)에서 같은 문자열을 쓴다. `node`가 Cezar 프로세스의 PATH에 있어야 한다.

   ```text
   node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}
   ```

   ai-team 저장소 자신은 `node {{ root_path }}/scripts/configure-worktree.mjs --project-root {{ root_path }}`를 쓴다. 스크립트는 카탈로그로 계정을 정하고 worktree 범위 Git 설정(`user.name`, `user.email`, `core.sshCommand`)만 바꾼다. 작성자와 SSH 키는 `config/repositories.psd1`(또는 `repositories.json`)의 `Identities.<profile>`에서 읽는다. `Name`, `Email`(GitHub noreply), 플랫폼별 `SshKey`(`win32`, `darwin`, `linux` 중 하나, 또는 모든 OS 공통 문자열)를 둘 수 있다. 키 경로의 `~`는 사용자 홈으로 펼치고, 결과는 그 OS의 절대 경로여야 한다(Windows는 `C:\...` 또는 UNC). 값이 없는 항목만 기존 규칙(`~/.gitconfig-<profile>`의 `user.name`/`user.email`, `~/.ssh/id_ed25519_<profile>`)을 쓴다. 현재 카탈로그는 macOS만 키를 지정(`~/.ssh/jeelee_github`, `~/.ssh/ggyaal_github`)하므로 Windows는 기존 키 이름을 그대로 쓴다. 이메일은 카탈로그 값이 우선이라 Windows에서도 noreply 주소로 커밋된다. 키가 파일로 존재하지 않거나 작성자가 배정 계정과 다르면 아무것도 쓰기 전에 실패한다. `Get-TeamJeglIdentity`(PowerShell)도 같은 순서를 따른다. 카탈로그의 `TeamRoot`·`ProjectsRoot`가 현재 OS의 절대 경로가 아니면 ai-team 기본 체크아웃 위치에서 `<AI>/ai-team`, `<AI>/projects`를 유도한다. `AI_TEAM_ROOT`(AI 폴더)를 지정하면 그 값을 우선한다.

   기존 설정의 `pwsh.exe ... Configure-Worktree.ps1` 훅은 다음 명령으로 바꾼다. 해당 훅의 `command`만 바꾸고 `id`와 다른 키는 유지하며, 중복 identity 훅은 제거한다. 교체 대상은 예전 단일 명령(`pwsh[.exe] -NoProfile [-NonInteractive] -File <…>/Configure-Worktree.ps1 -ProjectRoot {{ root_path }}`, `node <…>/configure-worktree.mjs --project-root {{ root_path }}`)과 정확히 일치하는 경우뿐이다. `... Configure-Worktree.ps1 ... && npm ci` 같은 복합 명령은 바꾸지 않고 `[WARN]`으로 알리므로 직접 고친다. 적용 전 원본을 `.ai/cezar/backups/worktree-hooks-<시각>/config.json`에 백업한다.

   스크립트는 잠금 없이 읽고-고치고-쓴다. 그 사이 Cezar가 같은 config를 저장하면 한쪽 변경이 사라질 수 있다. 그러니 실행 중이거나 시작 중인 task가 없을 때 적용하고, 적용 직후 `--dry-run`을 다시 실행해 `[SAME]`인지 확인한다.

   `--all`의 대상은 ai-team(`TeamRoot`)과 카탈로그에 있는 `<ProjectsRoot>/<repository>`뿐이다. 예전 역할별 경로(`projects/backend/*`, `projects/frontend/*`)는 `--project-root`로 지정한다. ai-team 자신에 `.ai/cezar/config.json`이 없으면 `[MISSING]`으로 표시되며 정상이다.

   ```bash
   node scripts/update-worktree-hooks.mjs --all --dry-run        # [PLAN]/[SAME]/[MISSING]/[NO-HOOK]만 출력, 파일 무변경
   node scripts/update-worktree-hooks.mjs --all                  # 적용
   node scripts/update-worktree-hooks.mjs --project-root <경로>  # 저장소 하나만 (반복 가능)
   ```

   `Initialize-Project.ps1 -Apply`도 같은 명령을 써 넣고, 예전 단일 훅은 같은 방식으로 교체한다. 복합 훅은 `warning` 결과만 남긴다. 기존 config를 바꿀 때는 `.ai/cezar/backups/cezar-config-<시각>-<guid>/config.json`에 먼저 백업한다. `Initialize-Project.ps1`과 `Test-ProjectAutomation.ps1`은 여전히 PowerShell 7이 필요하며 Windows 기준으로 검증되어 왔다. macOS에서 지원하는 경로는 Node 스크립트(`configure-worktree.mjs`, `update-worktree-hooks.mjs`)뿐이다. `Configure-Worktree.ps1`은 Node 스크립트를 호출하는 호환용 래퍼다. 검증: `node --test tests/worktree-hook.test.mjs`(`CEZ_BIN`을 설정하면 Cezar 템플릿 렌더러로도 확인).

4. `pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot "<저장소 절대경로>"`를 실행한다. 먼저 `-DryRun`을 붙여 `[SAME]`, `[DIFF]`, `[MISSING]`을 확인한다. 적용하면 누락 파일을 설치하고, 차이가 있는 설치본은 `.ai/cezar/backups/workflows-*/`에 백업한 뒤 갱신한다. 구현 기본값이 필요하면 프로젝트별로 설정한다.
5. 첫 작업의 worktree에서 `git var GIT_AUTHOR_IDENT`, worktree의 SSH 설정과 GitHub SSH 로그인, `pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 api user --jq .login`을 기대 계정과 대조한 뒤 게시한다. 계정이 다르면 중단한다. 키·토큰은 출력하지 않는다.

## 작업 시작 지시와 제한

매니저 작업의 `systemPrompt`는 프로젝트의 `systemPrompt`를 대체한다(Cezar `dist/managers/engine.js`, `dist/workflows/run.js`). 매니저가 작업을 만들거나 작업별 프롬프트를 지정할 때 아래 문장을 **작업 본문**에 넣는다. 적용 중인 정책 버전의 본문에 접근할 수 없다면 작업을 시작하기 전에 정책을 작업 본문에 첨부한다.

> 작업 시작 전에 ai-team의 `policies/global-instructions.md`를 읽고 적용한다. ai-team worktree에서는 그 worktree의 파일을, 다른 저장소에서는 같은 머신의 `C:/AI/ai-team/policies/global-instructions.md`를 사용한다. 중앙 체크아웃에 적용할 정책 버전이 없거나 파일에 접근할 수 없으면 작업 본문에 첨부된 정책을 사용한다. 둘 다 없으면 진행을 멈추고 알린다.

- Cezar의 `discoverSkills`는 `~/.agents/skills`를 포함한다. workflow의 `skill:`로 선택한 본문은 Claude에도 시스템 프롬프트로 전달된다(`dist/skills.js`, `dist/workflows/run.js`, `dist/core/claude-cli-runner.js`). Claude CLI 단독 탐색과 구분하며, workflow 실행 테스트는 미실행이다. 홈 설정 변경은 필요 없다.
- 검증 커밋 동일성, workflow 노드의 병합·main push 금지, 독립 review·qa 읽기 전용은 에이전트 지시문 수준이다. 현재 홈 `~/.cezar/config.json`의 전역 `systemPrompt`는 조건을 충족한 PR에 대해 Manager의 자동 병합을 허용한다. 사용자 지시와 홈 전역 지시의 승인 범위가 다르면 더 엄격한 쪽을 적용한다. Cezar 0.20.0에서는 매니저가 승인 카드만 제안할 수 있고, 매니저가 만든 task에는 병합 금지 지시가 고정으로 붙는다(`dist/managers/engine.js`의 `MANAGER_TASK_SYSTEM_PROMPT`). 실행 수단이 마련되기 전에는 병합을 사용자가 수행한다. 래퍼와 SSH 인증 계정은 각각 확인한다.
- Antigravity는 verdict 누락 시 재요청 없이 해당 노드가 실패한다. 실제 실행, 사용량 통합 조회, 원격 접속, 자동 실행은 미확인 또는 보류 상태다.
