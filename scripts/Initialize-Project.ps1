param(
    [Parameter(Mandatory)][string]$Repository,
    [switch]$Apply,
    [switch]$NormalizeRemote,
    [switch]$PassThru,
    [string]$GitHubCommand = "$PSScriptRoot/Invoke-GitHub.ps1",
    [string]$CezarCommand = $env:CEZ_BIN
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
Import-Module "$PSScriptRoot/TeamJegl.Project.psm1"
$results = [Collections.Generic.List[object]]::new()

function Add-Result {
    param([string]$Step, [string]$Status, [string]$Detail, [string]$Command = '')
    $results.Add([pscustomobject]@{ Step = $Step; Status = $Status; Detail = $Detail; Command = $Command })
}

function Get-Origin {
    $gitRoot = git -C $path rev-parse --show-toplevel 2>$null
    if ($LASTEXITCODE -ne 0 -or !$gitRoot -or (Resolve-Path -LiteralPath $gitRoot).Path -ne (Resolve-Path -LiteralPath $path).Path) {
        throw "대상 경로가 Git 저장소 루트가 아닙니다: $path"
    }
    $gitDir = git -C $path rev-parse --absolute-git-dir
    $commonDir = git -C $path rev-parse --path-format=absolute --git-common-dir
    if ($LASTEXITCODE -ne 0 -or $gitDir -ne $commonDir) { throw '프로젝트의 기본 체크아웃을 지정해야 합니다.' }
    $origin = @(git -C $path config --local --get-all remote.origin.url)
    $repoPattern = [regex]::Escape($slug)
    if ($origin.Count -ne 1 -or $origin[0] -notmatch "^(?:(?:git@)?(?:github\.com|github-(?:jeelee|ggyaal)):|(?:https|ssh)://(?:git@)?github\.com/)$repoPattern(?:\.git)?$") {
        throw "origin이 배정된 저장소와 일치하지 않습니다: $slug"
    }
    return $origin[0]
}

function Invoke-Cezar {
    # Node emits UTF-8, including the registration marker in projects list.
    $previousEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
        $output = & node $CezarCommand @args 2>&1
        if ($LASTEXITCODE -ne 0) { throw "Cezar 명령 실패: $output" }
        return $output
    } finally {
        [Console]::OutputEncoding = $previousEncoding
    }
}

function Invoke-TeamGitHub {
    $previous = $env:TEAMJEGL_GITHUB_ACCOUNT
    # The caller can be an ai-team worktree while initializing a frontend project.
    Push-Location -LiteralPath ([IO.Path]::GetTempPath())
    try {
        $env:TEAMJEGL_GITHUB_ACCOUNT = $project.Login
        & pwsh -NoProfile -NonInteractive -File $GitHubCommand @args 2>&1
    } finally {
        $env:TEAMJEGL_GITHUB_ACCOUNT = $previous
        Pop-Location
    }
}

$step = 'catalog'
$exitCode = 2
$mutex = $null
$locked = $false
try {
    $catalog = Get-TeamJeglCatalog
    $name = $Repository.ToLowerInvariant()
    $project = $catalog.Repositories[$name]
    $architecture = Get-TeamJeglSpecification ARCHITECTURE.md
    if (!$project -or !(Test-Path -LiteralPath $architecture -PathType Leaf)) {
        throw '저장소가 카탈로그에 없거나 승인된 ARCHITECTURE.md를 찾을 수 없습니다.'
    }
    $table = [regex]::Match((Get-Content -LiteralPath $architecture -Raw), '(?m)^\|\s*Team-JEGL 저장소\s*\|[^\r\n]*\r?\n(?:^\|[^\r\n]*\r?\n?)+').Value
    if ($table -notmatch ('(?m)^\|\s*' + [regex]::Escape($name) + '\s*\|')) {
        throw "ARCHITECTURE.md 저장소 표에 없습니다: $name"
    }
    if (!$project.Login -or !$catalog.Accounts.ContainsKey($project.Login)) { throw "결정 필요: $name Git 계정" }
    $visibility = if ($project.ContainsKey('Visibility')) { $project.Visibility } else { 'Private' }
    if ($visibility -isnot [string] -or $visibility -cnotin @('Public', 'Private')) {
        throw "카탈로그 Visibility 값은 Public 또는 Private여야 합니다: $name"
    }
    $visibilityFlag = "--$($visibility.ToLowerInvariant())"
    $path = if ($name -eq 'ai-team') { $catalog.TeamRoot } else { Join-Path $catalog.ProjectsRoot $name }
    $slug = "$($catalog.Organization)/$name"
    $canonical = "git@github.com:$slug.git"
    Add-Result $step ok "$slug → $path ($($project.Login))"

    $step = 'tools'
    $exitCode = 3
    $tools = & "$PSScriptRoot/Test-DevEnvironment.ps1" -Require git,gh,pwsh,node,bash
    if ($LASTEXITCODE -ne 0) { throw "필수 도구 누락: $(($tools | Where-Object { $_.Required -and !$_.Found }).Name -join ', ')" }
    if (!$CezarCommand -or !(Test-Path -LiteralPath $CezarCommand -PathType Leaf)) { throw '설치된 Cezar 엔트리포인트(CEZ_BIN)를 지정하세요.' }
    Add-Result $step ok '필수 도구 확인'
    foreach ($tool in $tools | Where-Object { !$_.Found }) {
        Add-Result $step warning "$($tool.Name): $($tool.InstallClass) / $($tool.Suggestion)"
    }

    $step = 'identity'
    $identity = Get-TeamJeglIdentity $project.Login
    $GitHubCommand = (Resolve-Path -LiteralPath $GitHubCommand).Path
    $login = @(Invoke-TeamGitHub api user --jq .login)
    if ($LASTEXITCODE -ne 0 -or $login.Count -ne 1 -or $login[0] -cne $project.Login) {
        throw "래퍼의 GitHub 로그인이 배정 계정과 일치하지 않습니다: $($project.Login)"
    }
    Add-Result $step ok $project.Login

    $exitCode = 4
    $step = 'local'
    if ($Apply) {
        $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($path.ToUpperInvariant())))
        $mutex = [Threading.Mutex]::new($false, "TeamJegl.Project.$hash")
        try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
        if (!$locked) { throw "같은 프로젝트의 초기화가 진행 중입니다: $path" }
    }
    $existing = Test-Path -LiteralPath $path
    $origin = if ($existing) { Get-Origin }
    if ($origin) {
        $currentAuthor = git -C $path config --get user.name
        if ($LASTEXITCODE -notin @(0, 1) -or ($currentAuthor -and $currentAuthor -cne $project.Login)) {
            throw "기존 Git 작성자가 배정 계정과 일치하지 않습니다: $($project.Login)"
        }
    }
    if ($Apply -and $env:CEZ_SINGLE_PROJECT -eq '1') { throw 'Cezar 다중 프로젝트 모드가 필요합니다.' }

    $step = 'remote'
    $lookup = @(Invoke-TeamGitHub repo view $slug --json 'name,visibility')
    if ($LASTEXITCODE -ne 0) {
        if (($lookup -join ' ') -notmatch ('Could not resolve to a Repository with the name [''"]' + [regex]::Escape($slug) + '[''"]')) {
            throw "GitHub 저장소 조회 실패: $slug"
        }
        if (!$project.Create -or $existing) { throw "저장소 누락 또는 접근 불가: $slug" }
        $createArgs = @('repo', 'create', $slug, $visibilityFlag, '--add-readme')
        if ($Apply) {
            Invoke-TeamGitHub @createArgs | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "저장소 생성 실패: $slug ($visibility)" }
        }
        $status = if ($Apply) { 'changed' } else { 'planned' }
        Add-Result $step $status "저장소 생성 ($visibility)" ($createArgs -join ' ')
    } else {
        $repositoryInfo = ($lookup -join [Environment]::NewLine) | ConvertFrom-Json
        if ($repositoryInfo.name -ine $name -or !$repositoryInfo.visibility) { throw '예상과 다른 GitHub 저장소 응답입니다.' }
        $status = if ($repositoryInfo.visibility -ceq $visibility.ToUpperInvariant()) { 'ok' } else { 'warning' }
        Add-Result $step $status "$slug (현재 $($repositoryInfo.visibility), 카탈로그 $visibility)"
    }

    $step = 'clone'
    if ($existing) {
        Add-Result $step ok $path
    } elseif ($Apply) {
        [IO.Directory]::CreateDirectory((Split-Path -Parent $path)) | Out-Null
        & git -c "core.sshCommand=$($identity.SshCommand)" clone $canonical $path
        if ($LASTEXITCODE -ne 0) { throw "clone 실패: $slug" }
        $origin = Get-Origin
        Add-Result $step changed $path
    } else {
        Add-Result $step planned $path "git clone $canonical"
    }

    $step = 'git-config'
    $configured = $existing -and
        (git -C $path config --local --get extensions.worktreeConfig) -eq 'true' -and
        (git -C $path config --worktree --get user.name) -ceq $identity.Name -and
        (git -C $path config --worktree --get user.email) -ceq $identity.Email -and
        (git -C $path config --worktree --get core.sshCommand) -ceq $identity.SshCommand
    if ($configured) {
        Add-Result $step ok 'worktree Git/SSH 설정 확인'
    } elseif ($Apply) {
        Push-Location -LiteralPath $path
        try { & "$PSScriptRoot/Configure-Worktree.ps1" -ProjectRoot $path } finally { Pop-Location }
        Add-Result $step changed 'worktree Git/SSH 설정 적용'
    } else {
        Add-Result $step planned 'worktree Git/SSH 설정 적용'
    }

    $step = 'origin'
    if ($origin -match '^(?:git@github\.com:|(?:https|ssh)://(?:git@)?github\.com/)') {
        Add-Result $step ok 'GitHub 호스트 확인'
    } elseif ($origin -and $NormalizeRemote) {
        if ($Apply) {
            git -C $path remote set-url origin $canonical
            if ($LASTEXITCODE -ne 0) { throw 'origin 정규화 실패' }
            Add-Result $step changed $canonical
        } else { Add-Result $step planned $canonical }
    } elseif ($origin) { Add-Result $step warning 'SSH 별칭은 Cezar GitHub 연동에 사용되지 않습니다. -NormalizeRemote로 계획을 확인하세요.' }

    $step = 'cezar-config'
    $configPath = Join-Path $path '.ai/cezar/config.json'
    $configExists = Test-Path -LiteralPath $configPath
    $config = if ($configExists) { Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json -AsHashtable } else { [ordered]@{} }
    if ($config -isnot [Collections.IDictionary]) { throw '프로젝트 Cezar 설정은 JSON 객체여야 합니다.' }
    $before = ConvertTo-Json -InputObject $config -Depth 100 -Compress
    if (!$config.Contains('defaultRunner')) { $config.defaultRunner = $project.Runner }
    if (!$config.Contains('systemPrompt')) {
        $policy = Get-Content -Raw -LiteralPath "$PSScriptRoot/../policies/global-instructions.md"
        $roadmap = Get-TeamJeglSpecification ROADMAP.md
        $config.systemPrompt = "$policy" + [Environment]::NewLine + "## 프로젝트" + [Environment]::NewLine + "$slug / $($project.Role) / $($project.Login) / $roadmap"
    }
    if (!$config.Contains('worktreeLifecycle')) { $config.worktreeLifecycle = [ordered]@{} }
    if ($config.worktreeLifecycle -isnot [Collections.IDictionary]) { throw 'worktreeLifecycle은 객체여야 합니다.' }
    if (!$config.worktreeLifecycle.Contains('beforeRemove')) { $config.worktreeLifecycle.beforeRemove = @() }
    # Cezar runs hooks with bash on every OS; a path relative to {{ root_path }} avoids C:/ or /Users/ literals.
    $relativeTeam = [IO.Path]::GetRelativePath($path, $catalog.TeamRoot).Replace('\', '/')
    if ($relativeTeam -eq '.') { $relativeTeam = '' }
    if ($relativeTeam -notmatch '^[A-Za-z0-9._/-]*$' -or $relativeTeam -match '^[A-Za-z]:') { throw "ai-team 상대 경로를 훅에 쓸 수 없습니다: $relativeTeam" }
    $hookScript = if ($relativeTeam) { "$relativeTeam/scripts/configure-worktree.mjs" } else { 'scripts/configure-worktree.mjs' }
    $hook = "node {{ root_path }}/$hookScript --project-root {{ root_path }}"
    $hooks = @($config.worktreeLifecycle.afterCreate | Where-Object { $null -ne $_ })
    # Only exact single legacy commands are rewritten (same regex as LEGACY_EXACT_HOOK in
    # scripts/lib/worktree-identity.mjs); compound commands are reported and left unchanged.
    $legacyExact = '^(?:pwsh(?:\.exe)? -NoProfile (?:-NonInteractive )?-File [''"]?[^\s''"]*Configure-Worktree\.ps1[''"]? -ProjectRoot \{\{ root_path \}\}|node "?[^\s"]*configure-worktree\.mjs"? --project-root "?\{\{ root_path \}\}"?)$'
    $identityHooks = @($hooks | Where-Object { "$($_.command)" -match 'Configure-Worktree\.ps1|configure-worktree\.mjs' })
    $replaceable = @($identityHooks | Where-Object { $normalized = ("$($_.command)" -replace '\s+', ' ').Trim(); $normalized -ceq $hook -or $normalized -match $legacyExact })
    foreach ($compound in @($identityHooks | Where-Object { $_ -notin $replaceable })) {
        Add-Result $step warning "복합 identity 훅은 바꾸지 않음(수동 확인 필요) $($compound.id): $($compound.command)"
    }
    if (!$identityHooks.Count) {
        if ($hooks.Count -ge 32) { throw 'Cezar afterCreate 훅이 32개 한도에 도달했습니다.' }
        $config.worktreeLifecycle.afterCreate = $hooks + @{ id = [guid]::NewGuid().ToString(); command = $hook }
    } elseif ($replaceable.Count -and ($replaceable.Count -gt 1 -or $replaceable[0].command -cne $hook)) {
        # Legacy pwsh.exe/C:/AI hook: keep the first entry's id, rewrite its command, drop duplicates.
        $replaceable[0].command = $hook
        $config.worktreeLifecycle.afterCreate = @($hooks | Where-Object { $_ -notin $replaceable -or [object]::ReferenceEquals($_, $replaceable[0]) })
    }
    $after = ConvertTo-Json -InputObject $config -Depth 100 -Compress
    if ($before -ceq $after) {
        Add-Result $step ok $configPath
    } elseif ($Apply) {
        $backupNote = ''
        if ($configExists) {
            # Same layout as Sync-Workflows.ps1 and update-worktree-hooks.mjs backups.
            $backupDir = Join-Path $path ".ai/cezar/backups/cezar-config-$(Get-Date -Format 'yyyyMMdd-HHmmss')-$([guid]::NewGuid())"
            [IO.Directory]::CreateDirectory($backupDir) | Out-Null
            Copy-Item -LiteralPath $configPath -Destination (Join-Path $backupDir 'config.json')
            $backupNote = " (백업: $backupDir)"
        }
        Write-TeamJeglJson $configPath $config
        Add-Result $step changed "$configPath$backupNote"
    } else { Add-Result $step planned $configPath }

    $step = 'workflows'
    $workflowPreview = if (Test-Path -LiteralPath $path) { & "$PSScriptRoot/Sync-Workflows.ps1" -ProjectRoot $path -DryRun 6>&1 }
    $workflowChanges = @($workflowPreview | Where-Object { "$_" -match '^\[(MISSING|DIFF)\]' })
    if (!(Test-Path -LiteralPath $path) -or $workflowChanges.Count) {
        $detail = '누락 workflow 설치 및 변경된 설치본 백업 후 갱신'
        if ($Apply) {
            & "$PSScriptRoot/Sync-Workflows.ps1" -ProjectRoot $path
            Add-Result $step changed $detail
        } else {
            Add-Result $step planned $detail
            foreach ($line in $workflowChanges) { Add-Result $step planned "$line" }
        }
    } else { Add-Result $step ok 'workflow 파일 확인' }

    $step = 'skills'
    foreach ($skill in Get-ChildItem -LiteralPath "$PSScriptRoot/../skills" -Directory) {
        $source = Join-Path $skill.FullName 'SKILL.md'
        $installed = Join-Path $HOME ".agents/skills/team-jegl-$($skill.Name)/SKILL.md"
        $desired = ((Get-Content -LiteralPath $source -Raw) -replace '(?m)^name:\s*[^\r\n]+', "name: team-jegl-$($skill.Name)").TrimEnd()
        if (!(Test-Path -LiteralPath $installed) -or (Get-Content -LiteralPath $installed -Raw).TrimEnd() -cne $desired) {
            Add-Result $step warning "skill 동기화 필요: team-jegl-$($skill.Name)" 'Sync-Skills.ps1'
        } else { Add-Result $step ok "team-jegl-$($skill.Name)" }
    }

    $step = 'verify'
    if ($Apply) {
        $actualAuthor = git -C $path var GIT_AUTHOR_IDENT
        if ($LASTEXITCODE -ne 0 -or $actualAuthor -cnotlike "$($identity.Name) <$($identity.Email)> *" -or
            (git -C $path config --get core.sshCommand) -cne $identity.SshCommand) {
            throw '적용 후 Git 작성자/SSH 검증 실패'
        }
        # Verify the assigned SSH account even when an existing origin uses HTTPS or an alias.
        git -C $path -c "core.sshCommand=$($identity.SshCommand)" ls-remote --exit-code $canonical HEAD | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'GitHub SSH를 통한 HEAD 조회 실패' }
        Add-Result $step ok 'Git 작성자, SSH 설정 및 원격 HEAD 확인'
    } else { Add-Result $step skipped 'SSH 원격 HEAD 검증은 -Apply에서 실행' }

    $step = 'cezar-register'
    if ($env:CEZ_SINGLE_PROJECT -eq '1') {
        Add-Result $step warning '단일 프로젝트 모드에서는 등록할 수 없습니다.'
    } else {
        $registry = Invoke-Cezar projects list
        $pattern = '^\s+✓.+\s{2,}' + [regex]::Escape($path) + '(?:\s{2,}\[[^\]]*\])?\s*$'
        if ($registry -match $pattern) {
            Add-Result $step ok '이미 등록됨'
        } elseif ($Apply) {
            Invoke-Cezar projects add $path | Out-Null
            if (!(Invoke-Cezar projects list | Where-Object { $_ -match $pattern })) { throw 'Cezar 등록 후 목록에서 프로젝트를 확인하지 못했습니다.' }
            Add-Result $step changed $path
        } else { Add-Result $step planned $path 'cez projects add' }
    }
    Add-Result 'manager' skipped '매니저 전체 연결 설정은 docs/autonomous-operations.md 참조'
    $exitCode = 0
} catch {
    Add-Result $step $(if ($exitCode -eq 2) { 'decision' } else { 'failed' }) $_.Exception.Message
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    if ($mutex) { $mutex.Dispose() }
}
if ($PassThru) { $results.ToArray() } else { $results | Format-Table -Wrap -AutoSize | Out-Host }
exit $exitCode
