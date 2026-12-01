@{
    Organization = 'Team-JEGL'
    TeamRoot = 'C:\AI\ai-team'
    ProjectsRoot = 'C:\AI\projects'
    SpecificationDirectory = 'docs/common-platfom'
    Accounts = @{ '42jeelee' = 'jeelee'; ggyaal = 'ggyaal' }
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
        'social-service'       = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'content-service'      = @{ Role = 'backend'; Login = '42jeelee'; Runner = 'codex'; Create = $true }
        'platform-web'         = @{ Role = 'frontend'; Login = 'ggyaal'; Runner = 'antigravity'; Create = $true }
    }
}
