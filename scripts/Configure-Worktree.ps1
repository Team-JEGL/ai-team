param(
    [Parameter(Mandatory)]
    [string]$ProjectRoot
)

$ErrorActionPreference = "Stop"

$root = $ProjectRoot.Replace('\', '/').TrimEnd('/')

switch -Regex ($root) {
    '^C:/AI/projects/frontend(/|$)' {
        $account = "ggyaal"
        break
    }

    '^C:/AI/projects/backend(/|$)' {
        $account = "jeelee"
        break
    }

    '^C:/AI/ai-team$' {
        $account = "jeelee"
        break
    }

    '^C:/AI/projects/infrastructure(/|$)' {
        $account = "jeelee"
        break
    }

    default {
        throw "Unknown project path: $ProjectRoot"
    }
}

$configFile = "$HOME\.gitconfig-$account"
$identityFile = "$HOME\.ssh\id_ed25519_$account"

if (!(Test-Path $configFile)) {
    throw "Git config not found: $configFile"
}

if (!(Test-Path $identityFile)) {
    throw "SSH key not found: $identityFile"
}

$name = git config --file $configFile user.name
$email = git config --file $configFile user.email

if (!$name -or !$email) {
    throw "Git author configuration is incomplete."
}

function Invoke-Git {
    & git @args

    if ($LASTEXITCODE -ne 0) {
        throw "Git command failed: $args"
    }
}

Invoke-Git config --local extensions.worktreeConfig true
Invoke-Git config --worktree user.name $name
Invoke-Git config --worktree user.email $email

$keyPath = $identityFile.Replace('\', '/')

$sshCommand = "C:/Windows/System32/OpenSSH/ssh.exe -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i `"$keyPath`""

Invoke-Git config --worktree core.sshCommand $sshCommand

Write-Host "[OK] Git identity: $name"
Write-Host "[OK] SSH account: $account"
