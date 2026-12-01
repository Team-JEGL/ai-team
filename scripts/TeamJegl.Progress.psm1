Import-Module "$PSScriptRoot/TeamJegl.Project.psm1"

function Get-StatePath {
    param([string]$Program)
    if ($Program -notmatch '^[a-z0-9][a-z0-9-]{0,63}$') { throw '잘못된 프로그램 이름입니다.' }
    $folder = if ($env:TEAMJEGL_STATE_DIR) { $env:TEAMJEGL_STATE_DIR } else {
        Join-Path (Get-TeamJeglCatalog).TeamRoot '.ai/team-jegl/progress'
    }
    [IO.Path]::GetFullPath((Join-Path $folder "$Program.json"))
}

function Invoke-StateLock {
    param([string]$Path, [scriptblock]$Operation)
    $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($Path.ToUpperInvariant())))
    $mutex = [Threading.Mutex]::new($false, "TeamJegl.Progress.$hash")
    $held = $false
    try {
        try { $held = $mutex.WaitOne(5000) } catch [Threading.AbandonedMutexException] { $held = $true }
        if (!$held) { throw '진행 상태가 사용 중입니다. 다시 읽고 재시도하세요.' }
        & $Operation
    } finally {
        if ($held) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

function Get-ProgressState {
    param([string]$Program = 'common-platform')
    $path = Get-StatePath $Program
    $state = Get-Content -LiteralPath $path -Raw -ErrorAction Stop | ConvertFrom-Json -AsHashtable
    if ($state.schemaVersion -ne 1 -or $state.program -ne $Program -or
        $state.revision -isnot [ValueType] -or $state.revision -lt 0 -or !$state.roadmap.sha256 -or !$state.phases) {
        throw '진행 상태의 스키마 또는 프로그램이 일치하지 않습니다.'
    }
    $state.roadmapChanged = !(Test-Path -LiteralPath $state.roadmap.path -PathType Leaf) -or
        (Get-FileHash -LiteralPath $state.roadmap.path).Hash -ne $state.roadmap.sha256
    if ($state.roadmapChanged) { Write-Warning 'ROADMAP이 변경되었습니다. 다음 배정 전에 진행 계획을 대조하세요.' }
    return $state
}

function Read-Roadmap {
    param([string]$Roadmap)
    $file = Get-Item -LiteralPath $Roadmap -ErrorAction Stop
    $content = [IO.File]::ReadAllBytes($file.FullName)
    $markdown = [Text.Encoding]::UTF8.GetString($content)
    $legacyRows = [regex]::Matches($markdown, '(?m)^\|\s*(\d{2})\s+([^|\r\n]+)\|\s*([^|\r\n]+)\|\s*([^|\r\n]+)\|')
    $expansionRows = [regex]::Matches($markdown, '(?m)^\|[ \t]*(E[0-9])[ \t]+([^|\r\n]+)\|([^|\r\n]+)\|[ \t]*\r?$')
    if (!$legacyRows.Count -and !$expansionRows.Count) { throw 'ROADMAP Phase 표를 찾을 수 없습니다.' }
    $previous = @()
    $seen = @{}
    $phases = foreach ($row in (@($legacyRows) + @($expansionRows))) {
        $id = $row.Groups[1].Value
        $expansion = $id.StartsWith('E')
        # Existing phases can depend on work in Expansion, so E0 starts its own chain.
        if ($expansion -and $previous -notlike 'E*') { $previous = @() }
        if ($seen.ContainsKey($id)) { throw "중복 Phase: $id" }
        $seen[$id] = $true
        $criteria = if ($expansion) { $row.Groups[3].Value.Trim() } else { $row.Groups[4].Value.Trim() }
        @{
            id = $id
            name = $row.Groups[2].Value.Trim()
            work = if ($expansion) { $null } else { $row.Groups[3].Value.Trim() }
            dependsOn = $previous
            dependencyNote = $null
            status = 'pending'
            tasks = @()
            acceptance = @($criteria -split ',\s+' | ForEach-Object {
                @{ text = $_; status = 'pending'; evidence = $null }
            })
        }
        $previous = @($id)
    }
    @{
        roadmap = @{ path = $file.FullName; sha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($content)) }
        phases = @($phases)
    }
}

function Initialize-ProgressState {
    param([string]$Program = 'common-platform', [string]$Roadmap = (Get-TeamJeglSpecification ROADMAP.md))
    $path = Get-StatePath $Program
    Invoke-StateLock $path {
        if (Test-Path -LiteralPath $path) { return Get-ProgressState -Program $Program }
        $plan = Read-Roadmap $Roadmap
        $state = @{
            schemaVersion = 1
            program = $Program
            revision = 0
            roadmap = $plan.roadmap
            maxParallel = 3
            updatedAt = [DateTimeOffset]::UtcNow.ToString('o')
            phases = $plan.phases
            history = @()
            budget = @{ dailyDispatch = @{ date = ''; count = 0 } }
            lastTick = $null
        }
        Write-TeamJeglJson $path $state
        return $state
    }
}

function Update-ProgressState {
    param([string]$Program, [int]$Revision, [string]$Event, [scriptblock]$Change)
    $path = Get-StatePath $Program
    Invoke-StateLock $path {
        $state = Get-ProgressState -Program $Program
        if ($state.revision -ne $Revision) { throw '진행 상태 revision이 변경되었습니다. 최신 상태를 다시 읽으세요.' }
        & $Change $state
        [void]$state.Remove('roadmapChanged')
        $state.revision++
        $state.updatedAt = [DateTimeOffset]::UtcNow.ToString('o')
        $state.history = @(($state.history + @{ at = $state.updatedAt; event = $Event }) | Select-Object -Last 200)
        Write-TeamJeglJson $path $state
        return $state
    }
}

function Get-StatePhase {
    param($State, [string]$PhaseId)
    $phase = $State.phases | Where-Object id -eq $PhaseId
    if (!$phase) { throw "알 수 없는 Phase: $PhaseId" }
    return $phase
}

function Set-ProgressTask {
    param(
        [string]$Program = 'common-platform',
        [Parameter(Mandatory)][int]$Revision,
        [Parameter(Mandatory)][string]$PhaseId,
        [Parameter(Mandatory)][string]$TaskId,
        [Parameter(Mandatory)][hashtable]$Changes
    )
    $statuses = @('planned', 'dispatching', 'running', 'pr_open', 'awaiting_merge', 'merged', 'failed', 'blocked')
    $active = @('dispatching', 'running', 'pr_open', 'awaiting_merge')
    Update-ProgressState $Program $Revision "task $TaskId" {
        param($state)
        $phase = Get-StatePhase $state $PhaseId
        if ($phase.status -eq 'done') { throw '완료 Phase를 다시 연 뒤 작업을 변경하세요.' }
        $task = $phase.tasks | Where-Object id -eq $TaskId
        $created = !$task
        if ($created) {
            if ($state.phases.tasks | Where-Object id -eq $TaskId) { throw "중복 작업 ID: $TaskId" }
            $task = @{
                id = $TaskId; status = 'planned'; fixAttempts = 0; assignments = 0
                dependsOn = @(); blocker = $null; runId = $null; branch = $null; pr = $null
            }
        }
        $allowed = 'title', 'repository', 'workflow', 'runner', 'reviewer', 'runId', 'branch', 'pr',
            'status', 'fixAttempts', 'assignments', 'dependsOn', 'blocker'
        $previousStatus = $task.status
        $previousAssignments = $task.assignments
        foreach ($key in $Changes.Keys) {
            if ($key -notin $allowed) { throw "알 수 없는 작업 필드: $key" }
            $task[$key] = $Changes[$key]
        }
        if (!$task.title -or !$task.repository -or !$task.workflow -or $task.status -notin $statuses) { throw '작업에 title, repository, workflow 및 유효한 status가 필요합니다.' }
        if ($task.fixAttempts -lt 0 -or $task.fixAttempts -gt 2 -or $task.assignments -lt 0 -or $task.assignments -gt 3) {
            throw '자동 수정은 2회, 재배정을 포함한 배정은 3회까지입니다. 추가 조치가 필요하면 작업을 blocked로 기록하세요.'
        }
        if ($task.status -in $active -and $previousStatus -notin $active) {
            if ($task.status -ne 'dispatching') { throw '작업 실행에 앞서 dispatching 예약을 기록하세요.' }
            if ($state.roadmapChanged -or $phase.status -in @('blocked', 'done', 'verifying')) { throw '현재 Phase의 작업을 시작할 수 없습니다.' }
            $ready = $state.phases | Where-Object status -eq done
            $merged = $state.phases.tasks | Where-Object status -eq merged
            if (($phase.dependsOn | Where-Object { $_ -notin $ready.id }) -or
                ($task.dependsOn | Where-Object { $_ -notin $merged.id })) { throw '선행 작업이 완료되지 않았습니다.' }
            $others = @($state.phases.tasks | Where-Object { $_.id -ne $TaskId -and $_.status -in $active })
            if ($others.Count -ge 3) { throw '동시 진행 슬롯 3개가 사용 중입니다.' }
        }
        if ($task.status -eq 'dispatching' -and $previousStatus -ne 'dispatching') {
            if ($previousStatus -ne 'planned' -or $previousAssignments -ge 3) { throw '배정 가능한 planned 작업이 필요합니다.' }
            $today = [DateTime]::UtcNow.ToString('yyyy-MM-dd')
            if (!$state.budget) { $state.budget = @{} }
            if ($state.budget.dailyDispatch.date -ne $today) {
                $state.budget.dailyDispatch = @{ date = $today; count = 0 }
            }
            if ($state.budget.dailyDispatch.count -ge 12) { throw 'UTC 기준 하루 배정 상한 12건에 도달했습니다.' }
            $state.budget.dailyDispatch.count++
            $task.assignments = $previousAssignments + 1
        } elseif ($task.assignments -ne $previousAssignments) {
            throw '배정 횟수는 dispatching 예약 시 자동으로 기록됩니다.'
        }
        if ($task.status -in @('pr_open', 'awaiting_merge', 'merged') -and $task.pr -le 0) { throw 'PR 번호를 기록하세요.' }
        $task.updatedAt = [DateTimeOffset]::UtcNow.ToString('o')
        if ($created) { $phase.tasks += $task }
    }
}

function Set-ProgressPhase {
    param(
        [string]$Program = 'common-platform',
        [Parameter(Mandatory)][int]$Revision,
        [Parameter(Mandatory)][string]$PhaseId,
        [ValidateSet('pending', 'in_progress', 'verifying', 'done', 'blocked')][string]$Status,
        [hashtable[]]$Acceptance,
        [string[]]$DependsOn,
        [string]$DependencyNote
    )
    $fields = $PSBoundParameters
    Update-ProgressState $Program $Revision "phase $PhaseId $Status" {
        param($state)
        $phase = Get-StatePhase $state $PhaseId
        if ($fields.ContainsKey('DependsOn')) {
            if (!$DependencyNote -or ($DependsOn | Where-Object { $_ -notin $state.phases.id -or $_ -ge $PhaseId })) {
                throw '선행 Phase와 의존성 변경 근거를 확인하세요.'
            }
            $phase.dependsOn = $DependsOn
            $phase.dependencyNote = $DependencyNote
        }
        foreach ($item in $Acceptance) {
            $criterion = $phase.acceptance | Where-Object text -eq $item.text
            if (!$criterion -or $item.status -notin @('pending', 'pass', 'fail') -or
                ($item.status -in @('pass', 'fail') -and !$item.evidence)) {
                throw 'ROADMAP 완료 기준과 상태, 검증 증거를 확인하세요.'
            }
            $criterion.status = $item.status
            $criterion.evidence = $item.evidence
        }
        if ($Status) { $phase.status = $Status }
        if ($phase.status -eq 'done' -and (!$phase.tasks.Count -or
            ($phase.tasks | Where-Object status -ne merged) -or
            ($phase.acceptance | Where-Object { $_.status -ne 'pass' -or !$_.evidence }))) {
            throw 'Phase 완료에는 전체 PR의 병합 기록과 모든 완료 기준의 검증 증거가 필요합니다.'
        }
    }
}

function Add-ProgressBlocker {
    param(
        [string]$Program = 'common-platform',
        [Parameter(Mandatory)][int]$Revision,
        [Parameter(Mandatory)][string]$PhaseId,
        [Parameter(Mandatory)][string]$TaskId,
        [Parameter(Mandatory)][string]$Reason,
        [ValidateSet('auth', 'usage', 'tool', 'decision', 'ci', 'other')][string]$Category = 'other',
        [Parameter(Mandatory)][hashtable]$Triage,
        [string]$HeadSha,
        [switch]$NeedsUser
    )
    foreach ($check in 'permission', 'cli-api', 'script', 'reassign', 'independent-work') {
        if (!$Triage[$check]) { throw "차단 확인 결과를 기록하세요: $check" }
    }
    $fingerprint = Get-ProgressFingerprint "$Reason|$HeadSha"
    $state = Get-ProgressState -Program $Program
    if ($state.revision -ne $Revision) { throw '진행 상태 revision이 변경되었습니다.' }
    $existing = (Get-StatePhase $state $PhaseId).tasks | Where-Object id -eq $TaskId
    if ($existing.status -eq 'blocked' -and $existing.blocker.fingerprint -eq $fingerprint -and
        $existing.blocker.needsUser -eq [bool]$NeedsUser) { return $state }
    Set-ProgressTask -Program $Program -Revision $Revision -PhaseId $PhaseId -TaskId $TaskId -Changes @{
        status = 'blocked'
        blocker = @{
            reason = $Reason; category = $Category; triage = $Triage; fingerprint = $fingerprint
            needsUser = [bool]$NeedsUser; since = [DateTimeOffset]::UtcNow.ToString('o')
        }
    }
}

function Get-ProgressNextActions {
    param([string]$Program = 'common-platform', [switch]$Summary)
    $state = Get-ProgressState -Program $Program
    $active = @($state.phases.tasks | Where-Object { $_.status -in @('dispatching', 'running', 'pr_open', 'awaiting_merge') })
    $merged = @($state.phases.tasks | Where-Object status -eq merged)
    $remaining = [Math]::Max(0, 3 - $active.Count)
    $today = [DateTime]::UtcNow.ToString('yyyy-MM-dd')
    $usedToday = if ($state.budget.dailyDispatch.date -eq $today) { $state.budget.dailyDispatch.count } else { 0 }
    $remaining = [Math]::Min($remaining, [Math]::Max(0, 12 - $usedToday))
    $completed = @($state.phases | Where-Object status -eq done)
    $eligible = @($state.phases | Where-Object {
        $_.status -notin @('done', 'blocked') -and !($_.dependsOn | Where-Object { $_ -notin $completed.id })
    })
    $dispatch = if (!$state.roadmapChanged -and $remaining) {
        $eligible | Where-Object status -ne verifying | ForEach-Object {
            $phase = $_
            foreach ($task in $phase.tasks) {
                if ($task.status -eq 'planned' -and $task.assignments -lt 3 -and
                    !($task.dependsOn | Where-Object { $_ -notin $merged.id })) {
                    @{ phaseId = $phase.id; task = $task }
                }
            }
        } | Select-Object -First $remaining
    }
    $actions = [ordered]@{
        revision = $state.revision
        roadmapChanged = $state.roadmapChanged
        availableSlots = $remaining
        plan = @($eligible | Where-Object { !$state.roadmapChanged -and !$_.tasks.Count })
        dispatch = @($dispatch | Where-Object { $null -ne $_ })
        reconcile = @($active)
        verify = @($eligible | Where-Object { $_.tasks.Count -and !($_.tasks | Where-Object status -ne merged) })
        needsUser = @($state.phases.tasks | Where-Object { $_.status -eq 'blocked' -and $_.blocker.needsUser })
    }
    if ($Summary) {
        return "revision=$($actions.revision) roadmapChanged=$($actions.roadmapChanged) plan=$($actions.plan.Count) dispatch=$($actions.dispatch.Count) verify=$($actions.verify.Count) needsUser=$($actions.needsUser.Count)"
    }
    return $actions
}

function Get-ProgressFingerprint {
    param([string]$InputText)
    [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($InputText)))
}

function Register-ProgressTick {
    param(
        [string]$Program = 'common-platform',
        [Parameter(Mandatory)][int]$Revision,
        [Parameter(Mandatory)][string]$ObservedState,
        [switch]$NoWork
    )
    $fingerprint = Get-ProgressFingerprint $ObservedState
    Update-ProgressState $Program $Revision 'roadmap tick' {
        param($state)
        $unchanged = $state.lastTick.fingerprint -eq $fingerprint
        $idle = if ($NoWork -and $unchanged) { 1 + $state.lastTick.idle } elseif ($NoWork) { 1 } else { 0 }
        $state.lastTick = @{ fingerprint = $fingerprint; idle = $idle; at = [DateTimeOffset]::UtcNow.ToString('o') }
    }
}

function Update-ProgressRoadmap {
    param([string]$Program = 'common-platform', [Parameter(Mandatory)][int]$Revision,
          [string]$Roadmap = (Get-TeamJeglSpecification ROADMAP.md),
          [switch]$AddExpansionPhases)
    $plan = Read-Roadmap $Roadmap
    Update-ProgressState $Program $Revision 'roadmap reconciled' {
        param($state)
        $added = @($plan.phases | Select-Object -Skip $state.phases.Count)
        $retained = @($plan.phases | Select-Object -First $state.phases.Count)
        $canAppendExpansion = $AddExpansionPhases -and $added.Count -gt 0 -and
            !($state.phases.id -like 'E*') -and !($added.id -notlike 'E*')
        if (($state.phases.id -join ',') -ne ($retained.id -join ',') -or
            ($added.Count -gt 0 -and !$canAppendExpansion)) {
            throw 'Phase 추가·삭제·재정렬은 기존 상태를 백업하고 별도 이행 계획으로 처리하세요.'
        }
        foreach ($phase in $state.phases) {
            $new = $plan.phases | Where-Object id -eq $phase.id
            $phase.name = $new.name
            if ($phase.work -cne $new.work -or (($phase.acceptance.text -join ',') -cne ($new.acceptance.text -join ','))) {
                $phase.work = $new.work
                $phase.acceptance = $new.acceptance
                if ($phase.status -eq 'done') { $phase.status = 'in_progress' }
            }
        }
        $state.phases = @($state.phases) + $added
        $state.roadmap = $plan.roadmap
    }
}

Export-ModuleMember -Function Initialize-ProgressState, Get-ProgressState, Set-ProgressTask, Set-ProgressPhase,
    Add-ProgressBlocker, Get-ProgressNextActions, Register-ProgressTick, Update-ProgressRoadmap
