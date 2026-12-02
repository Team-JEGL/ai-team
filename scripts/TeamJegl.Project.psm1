function Get-TeamJeglCatalog {
    Import-PowerShellDataFile (Join-Path $PSScriptRoot '../config/repositories.psd1')
}

function Get-TeamJeglSpecification {
    param([Parameter(Mandatory)][string]$Name)
    $catalog = Get-TeamJeglCatalog
    $besideScripts = Join-Path $PSScriptRoot "../$($catalog.SpecificationDirectory)/$Name"
    if (Test-Path -LiteralPath $besideScripts -PathType Leaf) { return (Resolve-Path -LiteralPath $besideScripts).Path }
    Join-Path $catalog.TeamRoot "$($catalog.SpecificationDirectory)/$Name"
}

function Resolve-TeamJeglAccount {
    param([Parameter(Mandatory)][string]$Path)
    $catalog = Get-TeamJeglCatalog
    $root = [IO.Path]::GetFullPath($Path).Replace('\', '/').TrimEnd('/')
    $projects = $catalog.ProjectsRoot.Replace('\', '/')
    $prefix = [regex]::Escape($projects)
    if ($root -eq $catalog.TeamRoot.Replace('\', '/')) { return '42jeelee' }
    if ($root -match "^$prefix/frontend(/|$)") { return 'ggyaal' }
    if ($root -match "^$prefix/(backend|infrastructure)(/|$)") { return '42jeelee' }
    if ($root -match ('^' + $prefix + '/([^/]+)$')) {
        $project = $catalog.Repositories[$Matches[1]]
        if ($project.Login -and $catalog.Accounts.ContainsKey($project.Login)) { return $project.Login }
    }
    throw "결정 필요: Git 계정이 정해지지 않은 경로 $Path"
}

function Get-TeamJeglIdentity {
    param([Parameter(Mandatory)][string]$Login)
    # Same precedence as scripts/lib/worktree-identity.mjs: catalog Identities first, legacy files as fallback.
    $catalog = Get-TeamJeglCatalog
    $profile = $catalog.Accounts[$Login]
    if (!$profile) { throw "결정 필요: Git 계정 $Login" }
    $entry = if ($catalog.Identities) { $catalog.Identities[$profile] } else { $null }
    if (!$entry) { $entry = @{} }
    $platform = if ($IsWindows -or $null -eq $IsWindows) { 'win32' } elseif ($IsMacOS) { 'darwin' } else { 'linux' }
    $keySetting = if ($entry.SshKey -is [string]) { $entry.SshKey } elseif ($entry.SshKey) { $entry.SshKey[$platform] }
    if ($keySetting) {
        $key = if ($keySetting -match '^~([\\/]|$)') { Join-Path $HOME $keySetting.Substring(1).TrimStart('\', '/') } else { $keySetting }
        if (![IO.Path]::IsPathFullyQualified($key)) { throw "SSH 키 경로는 이 OS의 절대 경로 또는 ~ 경로여야 합니다: $keySetting" }
    } else { $key = Join-Path $HOME ".ssh/id_ed25519_$profile" }
    $name = $entry.Name
    $email = $entry.Email
    if (!$name -or !$email) {
        $config = Join-Path $HOME ".gitconfig-$profile"
        if (!(Test-Path -LiteralPath $config -PathType Leaf)) { throw "카탈로그 Identities.$profile에 Name/Email이 없고 $config 도 없습니다." }
        if (!$name) { $name = git config --file $config user.name }
        if (!$email) { $email = git config --file $config user.email }
    }
    if (!(Test-Path -LiteralPath $key -PathType Leaf)) { throw "SSH 키 파일을 찾을 수 없습니다: $key" }
    if ($name -cne $Login) { throw "Git 프로필 작성자가 배정 계정과 다릅니다: $Login" }
    if (!$email) { throw "Git 프로필 이메일이 없습니다: $Login" }
    $keyPath = $key.Replace('\', '/')
    $ssh = if ($platform -eq 'win32') { 'C:/Windows/System32/OpenSSH/ssh.exe' } else { 'ssh' }
    @{
        Name = $name
        Email = $email
        SshCommand = $ssh + ' -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "' + $keyPath + '"'
    }
}

function Write-TeamJeglJson {
    param([string]$Path, [System.Collections.IDictionary]$Value)
    $parent = Split-Path -Parent $Path
    [IO.Directory]::CreateDirectory($parent) | Out-Null
    $temporary = Join-Path $parent ".$([guid]::NewGuid()).tmp"
    try {
        $json = ConvertTo-Json -InputObject $Value -Depth 100
        [IO.File]::WriteAllText($temporary, $json + [Environment]::NewLine)
        [IO.File]::Move($temporary, $Path, $true)
    } finally {
        [IO.File]::Delete($temporary)
    }
}

Export-ModuleMember -Function Get-TeamJeglCatalog, Get-TeamJeglSpecification, Resolve-TeamJeglAccount, Get-TeamJeglIdentity, Write-TeamJeglJson
