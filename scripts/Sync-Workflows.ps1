param([Parameter(Mandatory)][string]$ProjectRoot, [switch]$DryRun)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
$gitRoot = git -C $root rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or (Resolve-Path -LiteralPath $gitRoot).Path -ne $root) { throw 'Specify a Git repository root.' }
$source = Join-Path $PSScriptRoot '../workflows'
$target = Join-Path $root '.ai/cezar/workflows'
$backup = $null
foreach ($workflow in Get-ChildItem -LiteralPath $source -Filter 'team-jegl-*.yaml' -File) {
    $dest = Join-Path $target $workflow.Name
    if (Test-Path -LiteralPath $dest) {
        $same = (Get-FileHash -LiteralPath $dest).Hash -eq (Get-FileHash -LiteralPath $workflow.FullName).Hash
        if ($same) {
            $status = 'SAME'
        } elseif ($DryRun) {
            $status = 'DIFF'
        } else {
            if (!$backup) {
                $backup = Join-Path $root ".ai/cezar/backups/workflows-$(Get-Date -Format 'yyyyMMdd-HHmmss')-$([guid]::NewGuid())"
                [IO.Directory]::CreateDirectory($backup) | Out-Null
            }
            $backupFile = Join-Path $backup $workflow.Name
            [IO.File]::Copy($dest, $backupFile)
            $staged = Join-Path $backup "$($workflow.Name).tmp"
            try {
                [IO.File]::Copy($workflow.FullName, $staged)
                [IO.File]::Move($staged, $dest, $true)
            } finally {
                [IO.File]::Delete($staged)
            }
            $status = 'UPDATED'
            Write-Host "[BACKUP] $backupFile"
        }
    } elseif ($DryRun) {
        $status = 'MISSING'
    } else {
        [IO.Directory]::CreateDirectory($target) | Out-Null
        [IO.File]::Copy($workflow.FullName, $dest)
        $status = 'OK'
    }
    Write-Host "[$status] $dest"
}
