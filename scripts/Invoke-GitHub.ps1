$ErrorActionPreference = "Stop"

$gitHubArgs = $args
$requested = $env:TEAMJEGL_GITHUB_ACCOUNT
if ($requested -and $requested -cnotin @('42jeelee', 'ggyaal')) {
    throw 'Unknown explicit GitHub account.'
}

$insideRepository = git rev-parse --is-inside-work-tree 2>$null
$author = $null
if ($insideRepository -eq 'true' -or !$requested) {
    $author = git config --get user.name
    if ($LASTEXITCODE -notin @(0, 1)) { throw 'Cannot read the Git author.' }
}
if ($author -and $author -cnotin @('42jeelee', 'ggyaal')) { throw "Unknown Git author: $author" }
if ($requested -and $author -and $requested -cne $author) {
    throw 'The explicit GitHub account differs from the Git author.'
}
$account = if ($author) { $author } else { $requested }
if (!$account) { throw 'Git author is not configured.' }

$previousToken = $env:GH_TOKEN
$exitCode = 1
try {
    $env:GH_TOKEN = $null
    $token = gh auth token --hostname github.com --user $account
    if ($LASTEXITCODE -ne 0 -or !$token) { throw "GitHub authentication failed: $account" }
    $env:GH_TOKEN = $token
    & gh @gitHubArgs
    $exitCode = $LASTEXITCODE
} finally {
    $env:GH_TOKEN = $previousToken
}
exit $exitCode
