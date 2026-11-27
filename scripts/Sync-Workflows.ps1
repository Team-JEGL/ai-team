param([Parameter(Mandatory)][string]$ProjectRoot, [switch]$DryRun)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
$gitRoot = git -C $root rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or (Resolve-Path -LiteralPath $gitRoot).Path -ne $root) { throw 'Specify a Git repository root.' }
$source = Join-Path $PSScriptRoot '../workflows'
$target = Join-Path $root '.ai/cezar/workflows'
if (!$DryRun) { [IO.Directory]::CreateDirectory($target) | Out-Null }
foreach ($workflow in Get-ChildItem -LiteralPath $source -Filter 'team-jegl-*.yaml' -File) {
    $dest = Join-Path $target $workflow.Name
    if (Test-Path -LiteralPath $dest) {
        $same = (Get-FileHash -LiteralPath $dest).Hash -eq (Get-FileHash -LiteralPath $workflow.FullName).Hash
        $status = if ($same) { 'SAME' } else { 'DIFF' }
    } elseif ($DryRun) {
        $status = 'MISSING'
    } else {
        [IO.File]::Copy($workflow.FullName, $dest)
        $status = 'OK'
    }
    Write-Host "[$status] $dest"
}
