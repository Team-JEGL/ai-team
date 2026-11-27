param([Parameter(Mandatory)][string]$ProjectRoot)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
$gitRoot = git -C $root rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or (Resolve-Path -LiteralPath $gitRoot).Path -ne $root) { throw 'Specify a Git repository root.' }
$source = Join-Path $PSScriptRoot '..\workflows'
$target = Join-Path $root '.ai\cezar\workflows'
New-Item -ItemType Directory -Force $target | Out-Null
Get-ChildItem -LiteralPath $source -Filter 'team-jegl-*.yaml' -File | ForEach-Object {
    $dest = Join-Path $target $_.Name
    if (Test-Path -LiteralPath $dest) { Write-Host "[SKIP] $dest (already exists)"; return }
    Copy-Item -LiteralPath $_.FullName -Destination $dest
    Write-Host "[OK] $dest"
}
