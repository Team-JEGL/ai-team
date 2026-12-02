param([Parameter(Mandatory)][string]$ProjectRoot)

# Compatibility shim: the implementation is scripts/configure-worktree.mjs (macOS/Linux/Windows).
# New Cezar hooks call the Node script directly; see docs/setup.md.
$ErrorActionPreference = 'Stop'
# Pass PowerShell's $HOME so callers (and tests) that redirect it keep using the same profiles.
$previousHome = $env:TEAMJEGL_HOME
try {
    $env:TEAMJEGL_HOME = $HOME
    & node "$PSScriptRoot/configure-worktree.mjs" --project-root $ProjectRoot
    if ($LASTEXITCODE -ne 0) { throw "worktree Git/SSH 설정 실패: $ProjectRoot" }
} finally {
    $env:TEAMJEGL_HOME = $previousHome
}
