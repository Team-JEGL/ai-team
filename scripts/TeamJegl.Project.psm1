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
    $profile = (Get-TeamJeglCatalog).Accounts[$Login]
    if (!$profile) { throw "결정 필요: Git 계정 $Login" }
    $config = Join-Path $HOME ".gitconfig-$profile"
    $key = Join-Path $HOME ".ssh/id_ed25519_$profile"
    if (!(Test-Path -LiteralPath $config -PathType Leaf) -or !(Test-Path -LiteralPath $key -PathType Leaf)) {
        throw "기존 Git 프로필 또는 SSH 키를 찾을 수 없습니다: $profile"
    }
    $name = git config --file $config user.name
    if ($LASTEXITCODE -ne 0 -or $name -cne $Login) { throw "Git 프로필 작성자가 배정 계정과 다릅니다: $Login" }
    $email = git config --file $config user.email
    if ($LASTEXITCODE -ne 0 -or !$email) { throw "Git 프로필 이메일이 없습니다: $Login" }
    $keyPath = $key.Replace('\', '/')
    @{
        Name = $name
        Email = $email
        SshCommand = 'C:/Windows/System32/OpenSSH/ssh.exe -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "' + $keyPath + '"'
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
