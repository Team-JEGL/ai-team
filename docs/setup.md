# Team-JEGL Cezar 설정 (Node.js)

Windows/macOS/Linux 공통 Node.js 20 이상. 기존 PowerShell 스크립트(`scripts/*.ps1`, `*.psm1`, `config/repositories.psd1`)는 Windows 호환용으로 유지한다. Cezar v0.20.0 기존 운영 정책, 계정 분리, 승인 조건은 유지한다.

## 현재 구성

- ai-team의 로컬 `.ai/cezar/config.json`은 `defaultRunner: codex`를 사용한다. 우선순위는 노드 `runner`, 작업 `--runner`, 프로젝트 기본값 순이다. Claude로 구현을 지정하면 Claude 리뷰와 겹칠 수 있으므로 별도 리뷰를 배정한다. 이 기본값은 프로젝트별 설정이다.
- 기존 SSH 별칭 원격(`github-<profile>:` 형식 등)은 Cezar가 GitHub로 인식하지 못해 병합 조회가 409로 실패할 수 있다. 본 체크아웃 원격 변경을 승인한 사용자는 `node scripts/initialize-project.mjs --repository ai-team --normalize-remote`로 계획을 확인하고 `--apply`를 붙여 적용한다.
- Docker Desktop은 관리자 권한·라이선스 검토가 필요하고 Java는 프로젝트 요구 JDK를 사용자 범위 패키지 관리자에서 검토한다.

## Ubuntu Server 실행

Ubuntu에서는 Bash와 Node.js를 사용한다. 전역 NVM 설정을 로드하지 않는 SSH 세션에서도 다음 래퍼로 `AI_TEAM_ROOT`와 실행 경로를 설정할 수 있다. `gh`는 별도로 설치되어 있어야 원격 GitHub 자동화를 실행할 수 있다.

```bash
"$HOME/AI/ai-team/scripts/cezar-ubuntu.sh" --repo "$HOME/AI/ai-team" projects
"$HOME/AI/ai-team/scripts/cezar-ubuntu.sh" --repo "$HOME/AI/ai-team" --no-open
```

Ubuntu 카탈로그는 기존 OpenSSH 계정의 `github_backend`(42jeelee), `github_frontend`(ggyaal) 키 경로를 사용한다. 새 worktree의 작성자와 SSH 설정은 기존 lifecycle 훅이 지정한다. 복사본에서 링크가 끊긴 경우에는 checkout과 Git 관리 디렉터리가 모두 있는지 먼저 대조한다. checkout만 남은 경우 기존 index와 HEAD를 확인할 수 있는 원본 메타데이터를 보관본에서 찾는다.

## 환경

AI_TEAM_ROOT는 전체 AI 폴더를 가리킨다(예: macOS `$HOME/AI`, Windows `C:/AI`). 지정하지 않으면 카탈로그의 `TeamRoot`·`ProjectsRoot`가 현재 OS의 절대 경로일 때(Windows의 `C:\AI\…`) 그 값을, 아니면 ai-team 기본 체크아웃 위치에서 `<체크아웃의 상위 폴더>/ai-team`, `<체크아웃의 상위 폴더>/projects`를 유도한다. 다만 workflow·정책의 `node "$AI_TEAM_ROOT/…"` 명령은 셸 변수이므로 Cezar를 시작하는 환경에 반드시 지정한다. 서비스는 `AI_TEAM_ROOT/projects/<repository>`에 배치한다. 기존 역할별 경로도 계정 해석에서 지원한다. Node, git, gh, bash, ssh 및 사용할 AI CLI를 설치하고 Cezar를 시작하는 프로세스의 PATH에 포함한다. Bash/Zsh 예:

```bash
export AI_TEAM_ROOT="$HOME/AI"
cd "$AI_TEAM_ROOT/ai-team"
npm run verify
npm test
```

Windows PowerShell을 셸로 쓰는 경우 `$env:AI_TEAM_ROOT = 'C:/AI'`로 설정할 수 있으나 자동화에는 PowerShell이 필요 없다. Git Bash에서는 `export AI_TEAM_ROOT='C:/AI'`. workflow·skill·정책에 적힌 `node "$AI_TEAM_ROOT/…"` 명령을 PowerShell에서 직접 실행할 때는 `$AI_TEAM_ROOT`를 `$env:AI_TEAM_ROOT`로 바꿔 쓴다(예: `node "$env:AI_TEAM_ROOT/ai-team/scripts/invoke-github.mjs" api user --jq .login`). PowerShell에서 `$AI_TEAM_ROOT`는 환경 변수가 아닌 빈 PowerShell 변수라 경로가 `/ai-team/…`로 잘못 펼쳐진다.

## 프로젝트 초기화

기본 실행은 읽기 전용 계획이다. P1/P1-b/P2와 명세/카탈로그 승인 교집합을 유지한다. `CEZ_BIN`은 설치된 Cezar의 **Node 엔트리포인트 파일**의 절대 경로다(기존 Cezar 환경이 이미 제공하면 그대로 사용). 실제 파일을 확인한 뒤 설정한다. `--cezar-command`로도 명시 가능하다.

```bash
node scripts/initialize-project.mjs --repository infrastructure
node scripts/test-dev-environment.mjs --require git,gh,node,bash,ssh --json
node scripts/initialize-project.mjs --repository infrastructure --apply
```

결과 코드 0 성공, 2 카탈로그/계정 결정, 3 사전 조건, 4 적용/검증 실패. `--apply`는 승인된 저장소 확인·생성, clone, 작업트리 Git 설정, 프로젝트별 Cezar 설정/워크플로우 설치, Git/SSH 원격 HEAD 검증, 등록을 실행한다. 홈 skill 동기화는 별도 승인 후 실행한다. `--normalize-remote`는 기존 SSH 별칭 origin을 표준 GitHub 주소로 바꾸는 옵션이며 승인 후 계획을 확인하고 적용한다.

## 새 프로젝트 수동 절차

1. 승인된 저장소를 명세 경로에 배치한다. Git Bash를 실행하는 `bash.exe`가 **Cezar 프로세스의 PATH**에 있어야 한다. `where.exe bash`로 확인하고 PATH 변경 후 Cezar를 재시작한다. 찾을 수 없으면 lifecycle에서 `spawn bash ENOENT`가 발생한다.
2. 저장소를 Cezar에 등록한다. 실행 중인 cockpit의 프로젝트 추가 기능이나 `node "$CEZ_BIN" projects add "<저장소 절대경로>"`를 사용한다.
3. 프로젝트 로컬 `.ai/cezar/config.json`의 `worktreeLifecycle.afterCreate`에 고유 `id`와 다음 `command`를 지정한다. `root_path`는 프로젝트 루트로 치환되고 작업 디렉터리는 새 worktree다. Cezar는 모든 OS에서 이 명령을 `bash -c`로 실행하고 `{{ root_path }}`를 직접 따옴표 처리하므로 따옴표로 감싸지 않는다. ai-team 위치는 `<AI>/projects/<repository>` 기준 상대 경로라서 macOS(`~/AI`)와 Windows(`C:/AI`)에서 같은 문자열을 쓴다. `node`가 Cezar 프로세스의 PATH에 있어야 한다.

   ```text
   node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}
   ```

   ai-team 저장소 자신은 `node {{ root_path }}/scripts/configure-worktree.mjs --project-root {{ root_path }}`를 쓴다. 스크립트는 카탈로그로 계정을 정하고 worktree 범위 Git 설정(`user.name`, `user.email`, `core.sshCommand`)만 바꾼다. 작성자와 SSH 키는 `config/repositories.psd1`의 `Identities.<profile>`에서 읽는다. 카탈로그 원본은 psd1 하나다. `config/repositories.json`은 저장소에 두지 않으며, 로컬에 남아 있으면 psd1과 값이 완전히 같을 때만 읽고 다르면 실패한다. `Name`, `Email`(GitHub noreply), 플랫폼별 `SshKey`(`win32`, `darwin`, `linux` 중 하나, 또는 모든 OS 공통 문자열)를 둘 수 있다. 키 경로의 `~`는 사용자 홈으로 펼치고, 결과는 그 OS의 절대 경로여야 한다(Windows는 `C:\...` 또는 UNC). 값이 없는 항목만 기존 규칙(`~/.gitconfig-<profile>`의 `user.name`/`user.email`, `~/.ssh/id_ed25519_<profile>`)을 쓴다. 현재 카탈로그는 macOS 키(`SshKey.darwin`)와 Linux 키(`SshKey.linux`, `~/.ssh/github_backend` 및 `~/.ssh/github_frontend`)를 지정하므로 Windows는 기존 키 이름을 그대로 쓴다. 이메일은 카탈로그 값이 우선이라 Windows에서도 noreply 주소로 커밋된다. 키가 파일로 존재하지 않거나 작성자가 배정 계정과 다르면 아무것도 쓰기 전에 실패한다. `Get-TeamJeglIdentity`(PowerShell)도 같은 순서를 따른다. 카탈로그의 `TeamRoot`·`ProjectsRoot`가 현재 OS의 절대 경로가 아니면 ai-team 기본 체크아웃 위치에서 `<AI>/ai-team`, `<AI>/projects`를 유도한다. `AI_TEAM_ROOT`(AI 폴더)를 지정하면 그 값을 우선한다.

   기존 설정의 `pwsh.exe ... Configure-Worktree.ps1` 훅은 다음 명령으로 바꾼다. 해당 훅의 `command`만 바꾸고 `id`와 다른 키는 유지하며, 중복 identity 훅은 제거한다. 교체 대상은 예전 단일 명령(`pwsh[.exe] -NoProfile [-NonInteractive] -File <…>/Configure-Worktree.ps1 -ProjectRoot {{ root_path }}`, `node <…>/configure-worktree.mjs --project-root {{ root_path }}`)과 정확히 일치하는 경우뿐이다. `... Configure-Worktree.ps1 ... && npm ci` 같은 복합 명령은 바꾸지 않고 `[WARN]`으로 알리므로 직접 고친다. 적용 전 원본을 `.ai/cezar/backups/worktree-hooks-<시각>/config.json`에 백업한다.

   스크립트는 잠금 없이 읽고-고치고-쓴다. 그 사이 Cezar가 같은 config를 저장하면 한쪽 변경이 사라질 수 있다. 그러니 실행 중이거나 시작 중인 task가 없을 때 적용하고, 적용 직후 `--dry-run`을 다시 실행해 `[SAME]`인지 확인한다.

   `--all`의 대상은 ai-team(`TeamRoot`)과 카탈로그에 있는 `<ProjectsRoot>/<repository>`뿐이다. 예전 역할별 경로(`projects/backend/*`, `projects/frontend/*`)는 `--project-root`로 지정한다. ai-team 자신에 `.ai/cezar/config.json`이 없으면 `[MISSING]`으로 표시되며 정상이다.

   ```bash
   node scripts/update-worktree-hooks.mjs --all --dry-run        # [PLAN]/[SAME]/[MISSING]/[NO-HOOK]만 출력, 파일 무변경
   node scripts/update-worktree-hooks.mjs --all                  # 적용
   node scripts/update-worktree-hooks.mjs --project-root <경로>  # 저장소 하나만 (반복 가능)
   ```

   `node scripts/initialize-project.mjs --apply`와 `Initialize-Project.ps1 -Apply`도 같은 명령을 써 넣고, 예전 단일 훅은 같은 방식으로 교체한다. 복합 훅은 `warning` 결과만 남긴다. 기존 config를 바꿀 때는 `.ai/cezar/backups/cezar-config-<시각>-<guid>/config.json`에 먼저 백업한다. `Initialize-Project.ps1`과 `Test-ProjectAutomation.ps1`은 여전히 PowerShell 7이 필요하며 Windows 기준으로 검증되어 왔다. macOS·Linux에서는 Node 스크립트(`scripts/*.mjs`)만 지원한다. `Configure-Worktree.ps1`은 Node 스크립트를 호출하는 호환용 래퍼다. 검증: `npm test`(`tests/*.test.mjs` 전체, `CEZ_BIN`을 설정하면 Cezar 템플릿 렌더러로도 확인).

4. `node scripts/sync-workflows.mjs --project-root "<저장소 절대경로>"`를 실행한다(Windows PowerShell: `Sync-Workflows.ps1 -ProjectRoot`). 먼저 `--dry-run`을 붙여 `[SAME]`, `[DIFF]`, `[MISSING]`을 확인한다. 적용하면 누락 파일을 설치하고, 차이가 있는 설치본은 `.ai/cezar/backups/workflows-*/`에 백업한 뒤 갱신한다. 구현 기본값이 필요하면 프로젝트별로 설정한다.
5. 첫 작업의 worktree에서 `git var GIT_AUTHOR_IDENT`, worktree의 SSH 설정과 GitHub SSH 로그인, `node "$AI_TEAM_ROOT/ai-team/scripts/invoke-github.mjs" api user --jq .login`(Windows PowerShell: `Invoke-GitHub.ps1`)을 기대 계정과 대조한 뒤 게시한다. 계정이 다르면 중단한다. 키·토큰은 출력하지 않는다.

## 공통 주의

- Cezar 작업별 systemPrompt는 프로젝트 systemPrompt를 대체할 수 있으므로 각 작업에서 중앙 `policies/global-instructions.md`를 읽고 적용하도록 명시한다. AI 팀 worktree는 자체 정책을, 다른 저장소는 중앙 체크아웃 정책을 사용한다. 둘 다 없으면 중단한다.

기존 Cezar 승인 카드와 사용자 승인 경계는 그대로 유지한다. 실제 Cezar 로더/라이브 실행은 이전 머신에서 검증 필요. [자율 운영 절차](autonomous-operations.md) 및 [macOS 이전](migration-macos.md)을 참고한다.
