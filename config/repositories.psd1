@{
    Organization = 'Team-JEGL'
    TeamRoot = 'C:\AI\ai-team'
    ProjectsRoot = 'C:\AI\projects'
    SpecificationDirectory = 'docs/common-platfom'
    Accounts = @{ '42jeelee' = 'jeelee'; ggyaal = 'ggyaal' }
    # Per-profile Git identity. A missing value falls back to the legacy rule:
    # Name/Email from ~/.gitconfig-<profile>, key ~/.ssh/id_ed25519_<profile>.
    # SshKey: per platform (win32, darwin, linux); '~' is the user's home. Emails are GitHub noreply.
    Identities = @{
        jeelee = @{ Name = '42jeelee'; Email = '108860070+42jeelee@users.noreply.github.com'; SshKey = @{ darwin = '~/.ssh/jeelee_github'; linux = '~/.ssh/github_backend' } }
        ggyaal = @{ Name = 'ggyaal'; Email = '72740806+ggyaal@users.noreply.github.com'; SshKey = @{ darwin = '~/.ssh/ggyaal_github'; linux = '~/.ssh/github_frontend' } }
    }
    Repositories = @{
        'ai-team'              = @{ Role = 'ai-team'; Login = '42jeelee'; Runner = 'codex'; Create = $false }
        'infrastructure'       = @{ Role = 'infrastructure'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'platform-common'      = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'auth-service'         = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'user-service'         = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'reward-service'       = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'challenge-service'    = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'notification-service' = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'web-bff'              = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'social-service'       = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'content-service'      = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'activity-service'     = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'ai-agent-service'     = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'community-service'    = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'asset-service'        = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true; Visibility = 'Public' }
        'platform-web'         = @{ Role = 'frontend'; Login = 'ggyaal'; Runner = 'antigravity'; Create = $true }
    }
}
