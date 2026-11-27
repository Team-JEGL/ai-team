$ErrorActionPreference = "Stop"

$gitHubArgs = $args

$author = git config --get user.name

if ($LASTEXITCODE -ne 0) {
    throw "Git author is not configured."
}

switch ($author) {
    "42jeelee" { $account = "42jeelee" }
    "ggyaal"   { $account = "ggyaal" }

    default {
        throw "Unknown Git author: $author"
    }
}

$previousToken = $env:GH_TOKEN
$exitCode = 1

try {
    Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue

    $token = gh auth token --hostname github.com --user $account

    if ($LASTEXITCODE -ne 0 -or !$token) {
        throw "GitHub authentication failed: $account"
    }

    $env:GH_TOKEN = $token

    & gh @gitHubArgs
    $exitCode = $LASTEXITCODE
}
finally {
    if ($null -eq $previousToken) {
        Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue
    }
    else {
        $env:GH_TOKEN = $previousToken
    }
}

exit $exitCode