param([Parameter(Mandatory)][string]$ProjectRoot)

$ErrorActionPreference = 'Stop'
Import-Module "$PSScriptRoot/TeamJegl.Project.psm1"

$identity = Get-TeamJeglIdentity (Resolve-TeamJeglAccount $ProjectRoot)

function Set-GitValue {
    param([string]$Scope, [string]$Key, [string]$Value)
    $current = git config $Scope --get $Key
    if ($LASTEXITCODE -eq 0 -and $current -ceq $Value) { return }
    git config $Scope $Key $Value
    if ($LASTEXITCODE -ne 0) { throw "Git 설정 실패: $Scope $Key" }
}

Set-GitValue --local extensions.worktreeConfig true
Set-GitValue --worktree user.name $identity.Name
Set-GitValue --worktree user.email $identity.Email
Set-GitValue --worktree core.sshCommand $identity.SshCommand

Write-Host "[OK] Git and SSH identity: $($identity.Name)"
