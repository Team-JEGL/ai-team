$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$before = @(git -C $root status --porcelain=v1)
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
if ($tempRoot.TrimEnd('\', '/') -eq $root -or
    $tempRoot.StartsWith($root.TrimEnd('\', '/') + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw '테스트 임시 폴더는 worktree 밖이어야 합니다.'
}
$fixture = Join-Path $tempRoot ("team-jegl-test-" + [guid]::NewGuid())
$cezar = $env:CEZ_BIN
if (!$cezar -or !(Test-Path -LiteralPath $cezar -PathType Leaf)) { throw 'CEZ_BIN을 설치된 Cezar 경로로 설정하세요.' }

function Assert {
    param([bool]$Condition, [string]$Message)
    if (!$Condition) { throw $Message }
}
function Invoke-Git {
    & git @args
    if ($LASTEXITCODE -ne 0) { throw "fixture Git 실패: $args" }
}
$originalHome = $HOME
# Keep fixture Git commands independent of the invoking Git repository.
$repositoryGitEnv = 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_CONFIG',
    'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS', 'GIT_DIR', 'GIT_GRAFT_FILE',
    'GIT_IMPLICIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_NO_REPLACE_OBJECTS',
    'GIT_OBJECT_DIRECTORY', 'GIT_PREFIX', 'GIT_REPLACE_REF_BASE', 'GIT_SHALLOW_FILE', 'GIT_WORK_TREE'
$envNames = 'CEZ_HOME', 'CEZ_SINGLE_PROJECT', 'TEAMJEGL_STATE_DIR', 'TEAMJEGL_TEST_FIXTURE',
    'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0',
    'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL', 'GIT_CONFIG_NOSYSTEM'
$envNames += $repositoryGitEnv
$originalEnvironment = @{}
foreach ($name in $envNames) { $originalEnvironment[$name] = [Environment]::GetEnvironmentVariable($name) }

try {
    foreach ($name in $repositoryGitEnv) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
    New-Item -ItemType Directory -Path $fixture | Out-Null
    Copy-Item -Path "$root/scripts","$root/config","$root/workflows","$root/skills","$root/policies" -Destination $fixture -Recurse
    $projects = Join-Path $fixture 'projects'
    $catalogPath = Join-Path $fixture 'config/repositories.psd1'
    $catalog = Get-Content $catalogPath -Raw
    $catalog = $catalog.Replace('C:\AI\projects', $projects).Replace('C:\AI\ai-team', (Join-Path $fixture 'team'))
    $catalog = $catalog -replace "('user-service'\s*=\s*@\{ Role = 'backend'; Login = )'42jeelee'", ('$1' + "''")
    Set-Content $catalogPath $catalog
    Import-Module "$root/scripts/TeamJegl.Project.psm1" -Force
    $architecture = Get-TeamJeglSpecification ARCHITECTURE.md
    if (Test-Path -LiteralPath $architecture -PathType Leaf) {
        $names = [regex]::Matches((Get-Content -LiteralPath $architecture -Raw), '(?m)^\|\s*([a-z][a-z-]+)\s*\|') |
            ForEach-Object { $_.Groups[1].Value }
        Assert (!(Compare-Object @($names) @((Get-TeamJeglCatalog).Repositories.Keys))) 'ARCHITECTURE와 카탈로그가 다릅니다.'
    } else { Write-Host 'SKIP: 실제 ARCHITECTURE 대조 (명세 없음)' }
    Import-Module "$fixture/scripts/TeamJegl.Project.psm1" -Force
    $spec = Join-Path $fixture (Get-TeamJeglCatalog).SpecificationDirectory
    New-Item -ItemType Directory -Path $spec -Force | Out-Null
    Assert ((Resolve-TeamJeglAccount "$projects/platform-web") -eq 'ggyaal') '정규 경로 frontend 계정'
    Assert ((Resolve-TeamJeglAccount "$projects/frontend/legacy") -eq 'ggyaal') '기존 경로 frontend 계정'
    Assert ((Resolve-TeamJeglAccount "$projects/web-bff") -eq '42jeelee') '정규 경로 백엔드 계정'
    @'
| Team-JEGL 저장소 | 책임 |
|---|---|
| infrastructure | infra |
| user-service | backend |

| auth-service | separate table |
'@ | Set-Content "$spec/ARCHITECTURE.md"
    @'
| Phase | 작업 | 완료 기준 |
|---|---|---|
| 01 Kafka | compose | 시작, 테스트 |
| 02 Data | DB | 검증 |
'@ | Set-Content "$spec/ROADMAP.md"

    New-Item -ItemType Directory -Path "$fixture/home/.ssh" -Force | Out-Null
    Set-Variable HOME "$fixture/home" -Force
    New-Item -ItemType File -Path "$HOME/.ssh/id_ed25519_jeelee" | Out-Null
    New-Item -ItemType File -Path "$HOME/.ssh/jeelee_github" | Out-Null  # catalog darwin key
    Invoke-Git config --file "$HOME/.gitconfig-jeelee" user.name 42jeelee
    Invoke-Git config --file "$HOME/.gitconfig-jeelee" user.email fixture@example.test
    $env:TEAMJEGL_TEST_FIXTURE = $fixture
    $env:CEZ_HOME = Join-Path $fixture 'cezar-home'
    $env:CEZ_SINGLE_PROJECT = $null
    $env:TEAMJEGL_STATE_DIR = Join-Path $fixture 'progress'
    $env:GIT_CONFIG_GLOBAL = Join-Path $fixture 'git-global'
    $env:GIT_CONFIG_NOSYSTEM = '1'
    foreach ($variable in 'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL') {
        Remove-Item "Env:$variable" -ErrorAction SilentlyContinue
    }
    $env:GIT_CONFIG_COUNT = '0'
    $remote = Join-Path $fixture 'remote'
    Invoke-Git init --quiet --initial-branch=main $remote
    Invoke-Git -C $remote -c user.name=42jeelee -c user.email=fixture@example.test commit --allow-empty -qm fixture
    $env:GIT_CONFIG_KEY_0 = "url.$($remote.Replace('\', '/')).insteadOf"
    $env:GIT_CONFIG_VALUE_0 = 'git@github.com:Team-JEGL/infrastructure.git'

    $env:GIT_CONFIG_COUNT = '1'
    $mock = Join-Path $fixture 'github.ps1'
    @'
$fixture = $env:TEAMJEGL_TEST_FIXTURE
Add-Content "$fixture/github.log" ($args -join ' ')
if ($env:TEAMJEGL_GITHUB_ACCOUNT -cne '42jeelee') { exit 1 }
if ($args[0] -eq 'api') { '42jeelee'; exit 0 }
if ($args[1] -eq 'view') {
    if (($args -join ' ') -ne 'repo view Team-JEGL/infrastructure --json name,visibility') { exit 1 }
    if (Test-Path "$fixture/github-error") { [Console]::Error.WriteLine('authentication failed'); exit 1 }
    if (Test-Path "$fixture/github-created") { '{"name":"infrastructure","visibility":"PRIVATE"}'; exit 0 }
    [Console]::Error.WriteLine("GraphQL: Could not resolve to a Repository with the name 'Team-JEGL/infrastructure'.")
    exit 1
}
if (($args -join ' ') -ne 'repo create Team-JEGL/infrastructure --private --add-readme') { exit 1 }
New-Item -ItemType File "$fixture/github-created" | Out-Null
exit 0
'@ | Set-Content $mock

    $initializer = "$fixture/scripts/Initialize-Project.ps1"
    $parameters = @{ GitHubCommand = $mock; CezarCommand = $cezar; PassThru = $true }
    foreach ($rejected in 'not-in-catalog', 'auth-service', 'user-service') {
        & $initializer -Repository $rejected @parameters | Out-Null
        Assert ($LASTEXITCODE -eq 2 -and !(Test-Path "$fixture/github.log")) "허용 목록/계정 차단: $rejected"
    }
    $infrastructureEntry = "(?m)^([ \t]*'infrastructure'[ \t]*=[ \t]*@\{[^\r\n}]*)(\})"
    Assert ([regex]::IsMatch($catalog, $infrastructureEntry)) '공개 범위 테스트용 infrastructure 카탈로그 항목'
    try {
        Set-Content $catalogPath ($catalog -replace $infrastructureEntry, ('$1' + "; Visibility = 'Internal' " + '$2'))
        $invalid = & $initializer -Repository infrastructure -Apply @parameters
        Assert ($LASTEXITCODE -eq 2 -and
            ($invalid | Where-Object { $_.Step -eq 'catalog' -and $_.Detail -like '*Visibility*' }) -and
            !(Test-Path "$fixture/github.log")) '잘못된 공개 범위는 GitHub 호출 전에 거절'

        Set-Content $catalogPath ($catalog -replace $infrastructureEntry, ('$1' + "; Visibility = 'Public' " + '$2'))
        $publicPreview = & $initializer -Repository infrastructure @parameters
        $publicRemote = $publicPreview | Where-Object Step -eq remote
        Assert ($LASTEXITCODE -eq 0 -and $publicRemote.Status -eq 'planned' -and
            $publicRemote.Command -ceq 'repo create Team-JEGL/infrastructure --public --add-readme') '공개 저장소 dry-run 생성 명령'
        Assert (!(Get-Content "$fixture/github.log" | Where-Object { $_ -like 'repo create *' })) '공개 저장소 dry-run은 GitHub 생성 미호출'
    } finally {
        Set-Content $catalogPath $catalog
    }
    Write-Host 'PASS: 잘못된 공개 범위 사전 차단 및 공개 저장소 생성 계획'
    $preview = & $initializer -Repository infrastructure @parameters
    Assert ($LASTEXITCODE -eq 0) "dry-run 실패: $($preview.Detail -join ' | ')"
    Assert (($preview | Where-Object Step -eq remote).Status -eq 'planned') 'dry-run 생성 계획'
    Assert (!(Test-Path $projects) -and !(Test-Path "$fixture/github-created") -and
        !(Test-Path "$env:CEZ_HOME/config.json")) 'dry-run 파일 및 레지스트리 무변경'
    New-Item -ItemType File "$fixture/github-error" | Out-Null
    $failed = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 4 -and !(Test-Path "$fixture/github-created")) "조회 실패 시 생성 금지: $($failed.Detail -join ' | ')"
    Remove-Item -LiteralPath "$fixture/github-error"

    $applied = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0) "apply 실패: $($applied.Detail -join ' | ')"
    $path = Join-Path $projects infrastructure
    $configFile = Join-Path $path '.ai/cezar/config.json'
    $freshConfig = Join-Path $fixture 'fresh-config.json'
    Copy-Item -LiteralPath $configFile -Destination $freshConfig
    $lifecycleConfig = ([uri](Join-Path (Split-Path $cezar) 'worktree-lifecycle/config.js')).AbsoluteUri
    $validateLifecycle = @'
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const [module, file, original] = process.argv.slice(1);
const { lifecycleConfigFromRaw } = await import(module);
const raw = JSON.parse(readFileSync(file, 'utf8'));
const { config, configured } = lifecycleConfigFromRaw(raw);
assert.equal(configured, true);
assert.deepEqual(config.beforeRemove, []);
if (original) {
    assert.deepEqual(raw, JSON.parse(readFileSync(original, 'utf8')));
} else {
    delete raw.worktreeLifecycle.beforeRemove;
    assert.throws(() => lifecycleConfigFromRaw(raw), /beforeRemove/);
    writeFileSync(file, JSON.stringify(raw));
}
'@
    & node --input-type=module -e $validateLifecycle $lifecycleConfig $configFile
    Assert ($LASTEXITCODE -eq 0) '신규 설정의 Cezar lifecycle 스키마 및 기존 결함 재현'
    $brokenHash = (Get-FileHash $configFile).Hash
    $repaired = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($repaired | Where-Object Step -eq cezar-config).Status -eq 'changed') '기존 lifecycle 설정 복구'
    $configBackups = @(Get-ChildItem -LiteralPath "$path/.ai/cezar/backups" -Directory -Filter 'cezar-config-*' | Get-ChildItem -File)
    Assert ($configBackups.Count -eq 1 -and (Get-FileHash $configBackups[0].FullName).Hash -eq $brokenHash) '기존 config 변경 전 백업'
    & node --input-type=module -e $validateLifecycle $lifecycleConfig $configFile $freshConfig
    Assert ($LASTEXITCODE -eq 0) '복구된 설정의 Cezar lifecycle 스키마 및 기존 설정 보존'
    $configHash = (Get-FileHash $configFile).Hash
    Write-Host 'PASS: 설치된 Cezar lifecycle 스키마로 신규 및 기존 설정 검증'
    $again = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and !($again | Where-Object Status -eq changed)) "재실행 변경: $($again.Detail -join ' | ')"
    Assert ($configHash -eq (Get-FileHash $configFile).Hash) '프로젝트 config 멱등성'

    $sync = "$fixture/scripts/Sync-Workflows.ps1"
    & $sync -ProjectRoot $remote -DryRun
    Assert (!(Test-Path "$remote/.ai")) '직접 dry-run은 설치 디렉터리를 생성하지 않음'
    $workflow = "$path/.ai/cezar/workflows/team-jegl-quick-task.yaml"
    $missing = "$path/.ai/cezar/workflows/team-jegl-qa.yaml"
    $backupRoot = "$path/.ai/cezar/backups"
    $workflowBackups = { @(Get-ChildItem -LiteralPath $backupRoot -Directory -Filter 'workflows-*' -ErrorAction SilentlyContinue | Get-ChildItem -File -Recurse) }
    $originalHash = (Get-FileHash $workflow).Hash
    Add-Content -LiteralPath $workflow -Value '# fixture local edit'
    $editedHash = (Get-FileHash $workflow).Hash
    $preview = & $initializer -Repository infrastructure @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($preview | Where-Object { $_.Step -eq 'workflows' -and $_.Status -eq 'planned' -and $_.Detail -like '[[]DIFF]*' })) '기존 workflow 차이만 있어도 갱신 계획 표시'
    Assert ($editedHash -eq (Get-FileHash $workflow).Hash -and @(& $workflowBackups).Count -eq 0) '차이 dry-run은 설치본과 백업 경로 무변경'
    $updated = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($updated | Where-Object Step -eq workflows).Status -eq 'changed') '누락 없이도 변경 설치본 갱신'
    $backups = @(& $workflowBackups)
    Assert ($backups.Count -eq 1 -and (Get-FileHash $backups[0].FullName).Hash -eq $editedHash) '백업 바이트 일치'
    Assert ((Get-FileHash $workflow).Hash -eq $originalHash) '설치본과 원본 해시 일치'
    Remove-Item -LiteralPath $missing
    $preview = & $initializer -Repository infrastructure @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($preview | Where-Object { $_.Step -eq 'workflows' -and $_.Detail -like '[[]MISSING]*' }) -and !(Test-Path $missing)) '누락 dry-run은 복사 없이 계획 표시'
    $installed = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($installed | Where-Object Step -eq workflows).Status -eq 'changed' -and (Test-Path $missing)) '누락 workflow 설치'
    $again = & $initializer -Repository infrastructure -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and !($again | Where-Object Status -eq changed) -and
        @(& $workflowBackups).Count -eq 1 -and $configHash -eq (Get-FileHash $configFile).Hash) '재적용은 추가 백업과 config 변경 없음'
    Write-Host 'PASS: workflow dry-run 무기록, 차이 백업 및 갱신, 누락 설치, 재실행 멱등성'
    Assert (@(Get-Content "$fixture/github.log" | Where-Object { $_ -like 'repo create *' }).Count -eq 1) '저장소 생성 정확히 한 번'
    Assert ((git -C $path config --local remote.origin.url) -ceq $env:GIT_CONFIG_VALUE_0) '표준 GitHub 원격'
    Invoke-Git -C $path remote set-url origin github-jeelee:Team-JEGL/infrastructure.git
    $normalized = & $initializer -Repository infrastructure -NormalizeRemote -Apply @parameters
    Assert ($LASTEXITCODE -eq 0 -and ($normalized | Where-Object Step -eq origin).Status -eq 'changed') '별칭 선택적 정규화'

    $loader = ([uri](Join-Path (Split-Path $cezar) 'workflows/load.js')).AbsoluteUri
    & node --input-type=module -e 'const [loader, root] = process.argv.slice(1); const {loadWorkflows} = await import(loader); const result = await loadWorkflows(root); const count = result.workflows.filter(w => w.source === "file" && w.name.startsWith("team-jegl-")).length; if (result.issues.length || count !== 7) { console.error(result.issues, count); process.exit(1); }' $loader $path
    Assert ($LASTEXITCODE -eq 0) '설치된 Cezar 로더: workflow 7종'
    $template = ([uri](Join-Path (Split-Path $cezar) 'worktree-lifecycle/templates.js')).AbsoluteUri
    & node --input-type=module -e 'const [template, file, root] = process.argv.slice(1); const {renderLifecycleCommand} = await import(template); const {readFileSync} = await import("node:fs"); const config = JSON.parse(readFileSync(file, "utf8")); const rendered = renderLifecycleCommand(config.worktreeLifecycle.afterCreate[0].command, {root_path: root}); if (config.defaultRunner !== "codex" || !rendered.includes(root) || rendered.includes("{{")) process.exit(1);' $template $configFile $path
    Assert ($LASTEXITCODE -eq 0) '실제 Cezar lifecycle 템플릿 및 기본 runner'
    $forge = ([uri](Join-Path (Split-Path $cezar) 'server/forge/index.js')).AbsoluteUri
    & node --input-type=module -e 'const [forge, url] = process.argv.slice(1); const {forgeKindOfRemote} = await import(forge); if (forgeKindOfRemote(url) !== "github" || forgeKindOfRemote("github-jeelee:Team-JEGL/infrastructure.git") !== null) process.exit(1);' $forge (git -C $path config --local remote.origin.url)
    Assert ($LASTEXITCODE -eq 0) 'Cezar 표준 GitHub 주소 인식 및 SSH 별칭 차이'
    Write-Host 'PASS: 모의 GitHub, 실제 Git/Cezar 격리 등록, GitHub 주소 인식, workflow 7종'

    Import-Module "$fixture/scripts/TeamJegl.Progress.psm1" -Force
    $state = Initialize-ProgressState
    Assert ($state.phases.Count -eq 2 -and $state.phases[1].dependsOn[0] -ceq '01') 'ROADMAP 파싱'
    foreach ($id in 'a', 'b', 'c', 'd', 'e') {
        $phase = if ($id -eq 'e') { '02' } else { '01' }
        $state = Set-ProgressTask -Revision $state.revision -PhaseId $phase -TaskId $id -Changes @{
            title = $id; repository = 'infrastructure'; workflow = 'team-jegl-devops'
        }
    }
    Assert ((Get-ProgressNextActions).dispatch.Count -eq 3) '병렬 상한'
    $revision = $state.revision
    $state = Set-ProgressTask -Revision $revision -PhaseId '01' -TaskId a -Changes @{ status = 'dispatching' }
    Assert ($state.phases[0].tasks[0].assignments -eq 1 -and $state.budget.dailyDispatch.count -eq 1) 'write-ahead/일일 배정 기록'
    $restore = "Import-Module '$fixture/scripts/TeamJegl.Progress.psm1'; (Get-ProgressState).phases[0].tasks[0].status"
    Assert ((& pwsh -NoProfile -Command $restore) -eq 'dispatching') '새 프로세스에서 진행 상태 복원'
    Assert ('a' -notin (Get-ProgressNextActions).dispatch.task.id) '예약 작업 중복 배정 방지'
    $stale = $false
    try { Set-ProgressTask -Revision $revision -PhaseId '01' -TaskId b -Changes @{ status = 'dispatching' } | Out-Null }
    catch { $stale = $_.Exception.Message -match 'revision' }
    Assert $stale '오래된 revision 거절'
    $triage = @{ permission = 'checked'; 'cli-api' = 'checked'; script = 'checked'; reassign = 'checked'; 'independent-work' = 'checked' }
    $state = Add-ProgressBlocker -Revision $state.revision -PhaseId '01' -TaskId a -Reason fixture -Triage $triage -NeedsUser
    $same = Add-ProgressBlocker -Revision $state.revision -PhaseId '01' -TaskId a -Reason fixture -Triage $triage -NeedsUser
    Assert ($same.revision -eq $state.revision -and (Get-ProgressNextActions).needsUser.Count -eq 1) '동일 차단 지문 무변경'
    Assert ((Get-ProgressNextActions).dispatch.Count -eq 3) '독립 작업 계속'
    $doneRejected = $false
    try { Set-ProgressPhase -Revision $state.revision -PhaseId '01' -Status done | Out-Null } catch { $doneRejected = $true }
    Assert $doneRejected '증거 없이 Phase 완료 금지'
    $state = Register-ProgressTick -Revision $state.revision -ObservedState 'unchanged' -NoWork
    $state = Register-ProgressTick -Revision $state.revision -ObservedState 'unchanged' -NoWork
    Assert ($state.lastTick.idle -eq 2) '동일 지문 무동작 횟수'
    foreach ($id in 'a', 'b', 'c', 'd') {
        if ($id -ne 'a') {
            $state = Set-ProgressTask -Revision $state.revision -PhaseId '01' -TaskId $id -Changes @{ status = 'dispatching' }
        }
        $state = Set-ProgressTask -Revision $state.revision -PhaseId '01' -TaskId $id -Changes @{
            status = 'merged'; pr = 10; blocker = $null
        }
    }
    Assert ((Get-ProgressNextActions).verify[0].id -eq '01') '모든 PR 병합 후 Phase 검증'
    $criteria = @($state.phases[0].acceptance | ForEach-Object { @{ text = $_.text; status = 'pass'; evidence = 'fixture' } })
    $state = Set-ProgressPhase -Revision $state.revision -PhaseId '01' -Status done -Acceptance $criteria
    Assert ((Get-ProgressNextActions).dispatch.task.id -eq 'e') 'Phase 완료 후 다음 작업'
    Add-Content "$spec/ROADMAP.md" '검증 참고'
    Assert ((Get-ProgressNextActions -WarningAction SilentlyContinue).dispatch.Count -eq 0) 'ROADMAP 변경 후 차단'
    $state = Update-ProgressRoadmap -Revision $state.revision -WarningAction SilentlyContinue
    Assert ((Get-ProgressNextActions).dispatch.task.id -eq 'e') 'ROADMAP 대조 후 재개'
    Write-Host 'PASS: ROADMAP 상태 복원, 동시 제한, 중복 배정 방지, 차단, Phase 증거 및 다음 Phase'

    $mixed = Initialize-ProgressState -Program 'mixed-roadmap' -Roadmap "$root/docs/common-platfom/ROADMAP.md"
    $expectedIds = @((1..14 | ForEach-Object { '{0:00}' -f $_ })) + @(0..9 | ForEach-Object { "E$_" })
    Assert (($mixed.phases.id -join ',') -ceq ($expectedIds -join ',')) '실제 ROADMAP의 기존 Phase와 Expansion ID 및 순서'
    Assert ($mixed.phases[14].name -eq 'Assessment' -and $mixed.phases[14].dependsOn.Count -eq 0) 'E0 이름과 독립 시작'
    Assert ($mixed.phases[15].dependsOn -ceq 'E0' -and $mixed.phases[15].acceptance[0].text -eq 'user 타인 조회·검색·공개 범위') 'E1 선행 단계와 완료 기준'

    @'
| ID | 완료 기준 |
|---|---|
| E0 Assessment | 검토, 승인 |
| E1 Community | 검증 |
| E1-01 | service | task | condition |
| E2 Other table | unrelated | extra |
'@ | Add-Content "$spec/ROADMAP.md"
    $preserved = Get-ProgressState -WarningAction SilentlyContinue
    Assert ($preserved.roadmapChanged -and $preserved.phases.Count -eq 2) '기존 진행 파일은 명시적 대조 전까지 그대로 읽힘'
    $rejected = $false
    try { Update-ProgressRoadmap -Revision $state.revision -WarningAction SilentlyContinue | Out-Null }
    catch { $rejected = $_.Exception.Message -like 'Phase 추가·삭제·재정렬*' }
    Assert ($rejected) '명시적 요청 없는 단계 추가 차단'
    $state = Update-ProgressRoadmap -Revision $state.revision -AddExpansionPhases -WarningAction SilentlyContinue
    $reloaded = Get-ProgressState
    Assert (($reloaded.phases.id -join ',') -ceq '01,02,E0,E1' -and !$reloaded.roadmapChanged) 'Expansion 추가 및 이후 읽기'
    Assert ($reloaded.schemaVersion -eq 1 -and $reloaded.revision -eq ($preserved.revision + 1)) '진행 파일 스키마 및 revision 호환'
    Assert (($reloaded.phases[0..1] | ConvertTo-Json -Depth 30 -Compress) -ceq
        ($preserved.phases | ConvertTo-Json -Depth 30 -Compress)) '기존 단계·작업·검증 증거 보존'
    Write-Host 'PASS: Expansion 단계 읽기 및 기존 진행 파일 대조'
} finally {
    Set-Variable HOME $originalHome -Force
    foreach ($name in $envNames) {
        if ($null -eq $originalEnvironment[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
        else { [Environment]::SetEnvironmentVariable($name, $originalEnvironment[$name]) }
    }
    if (Test-Path -LiteralPath $fixture) {
        $resolved = (Resolve-Path -LiteralPath $fixture).Path
        if ((Split-Path -Parent $resolved) -ne $tempRoot.TrimEnd('\', '/') -or
            (Split-Path -Leaf $resolved) -notlike 'team-jegl-test-*') { throw '임시 폴더 검증 실패' }
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
    $after = @(git -C $root status --porcelain=v1)
    Assert (($before -join [Environment]::NewLine) -ceq ($after -join [Environment]::NewLine)) '테스트 실행 중 worktree 파일 변경'
}
