param([string[]]$Require = @(), [switch]$Json, [string]$SearchPath)

$tools = [ordered]@{
    git    = @('user', 'Git for Windows 또는 기존 사용자 범위 패키지 관리자')
    gh     = @('user', 'GitHub CLI 사용자 범위 패키지')
    pwsh   = @('user', 'PowerShell 사용자 범위 패키지')
    node   = @('user', '기존 Node 버전 관리자')
    bash   = @('user', 'Git for Windows의 bash를 Cezar PATH에서 사용')
    docker = @('admin+license', 'Docker Desktop 권한, WSL2 및 라이선스 확인')
    java   = @('user', '기존 Scoop에서 Java 25 배포판 검토')
    claude = @('subscription', '기존 Claude Code 설치 및 구독 재사용')
    codex  = @('subscription', '기존 Codex 설치 및 구독 재사용')
    agy    = @('subscription', '기존 Antigravity 설치 및 계정 재사용')
}
$previousPath = $env:PATH
try {
    if ($PSBoundParameters.ContainsKey('SearchPath')) { $env:PATH = $SearchPath }
    $rows = foreach ($name in ($tools.Keys + $Require | Select-Object -Unique)) {
        $command = Get-Command $name -CommandType Application, ExternalScript -ErrorAction SilentlyContinue | Select-Object -First 1
        [pscustomobject]@{
            Name = $name
            Found = [bool]$command
            Path = $command.Source
            Version = $command.Version
            Required = $name -in $Require
            InstallClass = $tools[$name] | Select-Object -First 1
            Suggestion = $tools[$name] | Select-Object -Skip 1
        }
    }
} finally { $env:PATH = $previousPath }
if ($Json) { ConvertTo-Json -InputObject @($rows) -Depth 4 } else { $rows }
if ($rows | Where-Object { $_.Required -and !$_.Found }) { exit 3 }
exit 0
