# macOS 이전 가이드 (Node.js 자동화)

ai-team 자동화를 PowerShell 없이 Node.js(20 이상)로 실행한다. 기존 PowerShell 스크립트(`scripts/*.ps1`, `*.psm1`, `tests/Test-ProjectAutomation.ps1`)와 카탈로그 `config/repositories.psd1`은 Windows 호환용으로 그대로 유지한다. 카탈로그 원본은 psd1 하나이며 Node도 같은 파일을 읽는다(`scripts/lib/worktree-identity.mjs`의 `loadCatalog`). `config/repositories.json`은 저장소에 두지 않는다. 로컬에 남아 있으면 psd1과 값이 완전히 같을 때만 읽고, 다르면 실패한다.

| PowerShell (Windows) | Node.js (공통) |
|---|---|
| `Invoke-GitHub.ps1` | `scripts/invoke-github.mjs` |
| `Initialize-Project.ps1` | `scripts/initialize-project.mjs` |
| `Sync-Workflows.ps1` | `scripts/sync-workflows.mjs` |
| `Sync-Skills.ps1` | `scripts/sync-skills.mjs` |
| `Test-DevEnvironment.ps1` | `scripts/test-dev-environment.mjs` |
| `TeamJegl.Progress.psm1` | `scripts/progress.mjs`, `scripts/lib/progress.mjs` |
| `Configure-Worktree.ps1` | `scripts/configure-worktree.mjs` (PR #17) |
| `tests/Test-ProjectAutomation.ps1` | `tests/project-automation.test.mjs`, `tests/worktree-hook.test.mjs` |
| (없음) | `scripts/migrate-local.mjs`(기존 Windows 설정 이전), `scripts/update-worktree-hooks.mjs`(PR #17) |

## 1. 준비

Windows와 Mac 모두 Cezar 및 실행 중인 에이전트를 종료한다. Node.js 20+, git, gh, bash, ssh와 Claude Code, Codex, agy, Cezar를 설치한다. npm 의존성 설치는 필요 없다.

```bash
export AI_TEAM_ROOT="$HOME/AI"
cd "$AI_TEAM_ROOT/ai-team"
npm test
npm run verify
```

Windows Git Bash에서는 `export AI_TEAM_ROOT='C:/AI'`.

## 2. 프로젝트 설정과 Worktree 이전

```bash
npm run migrate                                   # 조회만 한다
npm run migrate -- --apply --repair-worktrees     # 실제 적용
```

두 번째 명령은 기존 프로젝트의 Cezar `systemPrompt`와 설치된 workflow의 `C:/AI`·PowerShell 호출을 변환하고, `git worktree repair`로 기존 worktree 연결을 복구한다. identity 훅은 PR #17 규칙을 따른다. 예전 단일 명령만 `node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}`로 바꾸고 복합 명령은 `[WARN]`만 출력한다. 변경 파일과 Git 연결 메타데이터는 `$AI_TEAM_ROOT/backups/node-migration-*/`에 백업한다. 실행 중인 작업이 없어야 한다. 기존 run 기록과 task 본문은 바꾸지 않고, `git worktree prune/remove`, reset, clean은 실행하지 않는다. 원본의 Windows 경로가 남은 상태에서 Cezar를 먼저 실행하지 않는다. workflow·skill·정책에 적힌 `node "$AI_TEAM_ROOT/…"` 명령을 PowerShell에서 직접 실행할 때는 `$env:AI_TEAM_ROOT`로 바꿔 쓴다([설정](setup.md#환경) 참조). 이 마이그레이션이 변환한 명령에는 `$AI_TEAM_ROOT` 대신 절대 경로가 들어간다. 줄 끝 백틱(`` ` ``)으로 다음 줄에 이어지는 호출과 따옴표가 같은 줄에서 닫히지 않은 호출은 변환하지 않고 `[WARN]`으로 알리므로 직접 고친다. 인라인 코드(`` ` ``) 밖 일반 문장에서 Invoke-GitHub 호출 뒤에 아포스트로피가 오면(예: `… Invoke-GitHub.ps1 pr view 1 (don't call gh directly)`) 닫히지 않은 작은따옴표로 보고 변환하지 않는다. 이전 버전은 이런 문장도 변환했다. 호출을 인라인 코드로 감싸면 변환된다. 훅만 바꿀 때는 [설정](setup.md)의 `update-worktree-hooks.mjs` 절차를 쓴다.

## 3. GitHub 계정, SSH, 커밋 이메일

`gh auth login --hostname github.com`을 두 계정(42jeelee, ggyaal)으로 각각 실행하고 `gh auth status`로 확인한다. 작성자 이름·이메일과 SSH 키는 카탈로그 `Identities`가 정한다. 커밋 이메일은 GitHub noreply 주소(`<id>+<login>@users.noreply.github.com`)로 통일한다. macOS 키 경로는 카탈로그 `Identities.<profile>.SshKey.darwin` 값을 따른다. 카탈로그에 값이 없는 항목만 예전 규칙(`~/.gitconfig-<profile>`, `~/.ssh/id_ed25519_<profile>`)을 쓴다. 원본 PC의 개인 키를 무분별하게 복사하지 말고 새 키를 GitHub에 등록하거나 안전하게 이전한다.

```bash
cd "$AI_TEAM_ROOT/ai-team"
npm run migrate -- --apply --git-identity
git var GIT_AUTHOR_IDENT
node scripts/invoke-github.mjs api user --jq .login
```

`--git-identity`는 프로젝트와 연결 worktree의 기존 작성자가 배정 계정과 다르면 중단한다. 각 repo·worktree의 로컬 Git 설정을 백업한 뒤 worktree 범위 설정만 바꾼다. 전역 Git 설정과 원격 URL은 바꾸지 않는다. 결과를 확인한 뒤에만 원격 게시 작업을 시작한다.

## 4. Cezar 홈 설정

`~/.cezar`는 ai-team 저장소에 포함되지 않으므로 별도로 이전한다. Cezar 실행 전에 `~/.cezar/config.json`, `managers.json`, Manager `state.json`의 등록 프로젝트 경로, 실행 파일 경로, 운영체제 지침, 저장된 job 프롬프트를 검토한다. 프로젝트는 `~/AI/...`의 실제 절대 경로로 연결하고 Global Instructions는 `policies/global-instructions.md`의 Node 호출법을 반영한다. 매니저 예약 작업은 `docs/autonomous-operations.md`의 Node.js 예시로 바꾼다. `chat.ndjson`과 과거 실행 기록은 일괄 치환하지 않는다. 홈 skill 설치는 관리자 승인 후 `npm run sync:skills`로 한다. `AI_TEAM_ROOT`를 설정한 터미널에서 Cezar를 실행한다.

## 5. 검증 범위

- macOS에서 `node --test tests/*.test.mjs` 전체(Node 자동화, worktree 훅, 카탈로그 단일 원본 검사) 통과를 확인했다. 실제 Git 로컬 저장소와 모의 GitHub/Cezar를 쓴다.
- 이 저장소의 실행 환경에는 PowerShell(`pwsh`)이 없어 `tests/Test-ProjectAutomation.ps1`과 `.ps1` 스크립트는 이번 변경에서 실행하지 않았다. Windows에서 별도로 확인해야 한다.
- 실제 서비스 저장소에 `migrate-local.mjs --apply`나 `update-worktree-hooks.mjs --all`을 적용한 결과, Manager 승인 카드와 AI 세션 복원은 아직 검증하지 않았다.
- 역사적 명세 문서(ARCHITECTURE_GAP_ANALYSIS, DECISIONS 등)에는 당시의 PowerShell 명령이 기록으로 남아 있다. 당시 Windows 작업 경로는 `AI_TEAM_ROOT` 기준 표기로 바꿨다. 새 실행 명령은 setup.md와 이 문서를 따른다.
