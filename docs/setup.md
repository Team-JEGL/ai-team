# Team-JEGL Cezar 설정

## 현재 구성

- Windows PowerShell 7과 Cezar v0.20.0을 사용한다. 점검 `d778646a`에서 Claude Code 2.1.332(Claude Pro 로그인), Codex 0.172.0(ChatGPT 로그인), agy 1.5.18 설치를 확인했다. agy 로그인과 실행은 미확인이다.
- `C:\AI\projects\backend`, `C:\AI\projects\frontend`는 현재 비어 있다. Git 작성자와 SSH 로그인은 백엔드·ai-team용 `42jeelee`와 프론트엔드용 `ggyaal`을 확인했다.
- `C:\AI\projects\infrastructure` 폴더는 아직 없다. 이 경로와 하위 경로는 백엔드·ai-team과 동일한 `jeelee` Git 설정과 SSH 키를 사용한다.
- ai-team의 로컬 `.ai/cezar/config.json`은 `defaultRunner: codex`를 사용한다. 우선순위는 노드 `runner`, 작업 `--runner`, 프로젝트 기본값 순이다. Claude로 구현을 지정하면 Claude 리뷰와 겹칠 수 있으므로 별도 리뷰를 배정한다. 이 기본값은 프로젝트별 설정이다.
- 설치본 7개는 PR #1 브랜치의 원본과 바이트가 일치한다. 로컬·원격 `main`은 아직 PR 적용 전 커밋 `56b74ae`이며 설치본과 7개 모두 다르다.

## 새 프로젝트 최소 절차

1. 승인된 저장소를 해당 역할 폴더 아래에 배치한다. Git Bash를 실행하는 `bash.exe`가 **Cezar 프로세스의 PATH**에 있어야 한다. `where.exe bash`로 확인하고 PATH 변경 후 Cezar를 재시작한다. 찾을 수 없으면 lifecycle에서 `spawn bash ENOENT`가 발생한다.
2. 저장소를 Cezar에 등록한다. 실행 중인 cockpit의 프로젝트 추가 기능이나 기존 바이너리의 `node "$env:CEZ_BIN" projects add "<저장소 절대경로>"`를 사용한다.
3. 프로젝트 로컬 `.ai/cezar/config.json`의 `worktreeLifecycle.afterCreate`에 고유 `id`와 다음 `command`를 지정한다. `root_path`는 프로젝트 루트로 치환되고 작업 디렉터리는 새 worktree다.

   ```text
   pwsh.exe -NoProfile -NonInteractive -File C:/AI/ai-team/scripts/Configure-Worktree.ps1 -ProjectRoot {{ root_path }}
   ```

4. `pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot "<저장소 절대경로>"`를 실행한다. 기존 설치 파일은 `[SKIP]`한다. 갱신할 때는 백업·비교 후 승인된 원본을 반영한다. 구현 기본값이 필요하면 프로젝트별로 설정한다.
5. 첫 작업의 worktree에서 `git var GIT_AUTHOR_IDENT`, worktree의 SSH 설정과 GitHub SSH 로그인, `pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 api user --jq .login`을 기대 계정과 대조한 뒤 게시한다. 계정이 다르면 중단한다. 키·토큰은 출력하지 않는다.

## 작업 시작 지시와 제한

매니저 작업의 `systemPrompt`는 프로젝트의 `systemPrompt`를 대체한다(Cezar `dist/managers/engine.js`, `dist/workflows/run.js`). 매니저가 작업을 만들거나 작업별 프롬프트를 지정할 때 아래 문장을 **작업 본문**에 넣는다. 적용 중인 정책 버전의 본문에 접근할 수 없다면 작업을 시작하기 전에 정책을 작업 본문에 첨부한다.

> 작업 시작 전에 ai-team의 `policies/global-instructions.md`를 읽고 적용한다. ai-team worktree에서는 그 worktree의 파일을, 다른 저장소에서는 같은 머신의 `C:/AI/ai-team/policies/global-instructions.md`를 사용한다. 중앙 체크아웃에 적용할 정책 버전이 없거나 파일에 접근할 수 없으면 작업 본문에 첨부된 정책을 사용한다. 둘 다 없으면 진행을 멈추고 알린다.

- Cezar의 `discoverSkills`는 `~/.agents/skills`를 포함한다. workflow의 `skill:`로 선택한 본문은 Claude에도 시스템 프롬프트로 전달된다(`dist/skills.js`, `dist/workflows/run.js`, `dist/core/claude-cli-runner.js`). Claude CLI 단독 탐색과 구분하며, workflow 실행 테스트는 미실행이다. 홈 설정 변경은 필요 없다.
- 검증 커밋 동일성, 병합·main push 금지, 독립 review·qa 읽기 전용은 에이전트 지시문 수준이다. 래퍼도 Git 작성자에 따라 계정을 선택하므로 래퍼의 로그인 대조는 작성자 대조를 반복하는 성격이며, SSH 인증 확인은 별도다.
- Antigravity는 verdict 누락 시 재요청 없이 해당 노드가 실패한다. 실제 실행, 사용량 통합 조회, 원격 접속, 자동 실행은 미확인 또는 보류 상태다.
