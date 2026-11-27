$ErrorActionPreference = "Stop"

$source = Join-Path $PSScriptRoot "..\skills"
$target = Join-Path $HOME ".agents\skills"

if (!(Test-Path $source)) {
    throw "Source skills directory not found."
}

New-Item -ItemType Directory -Force $target | Out-Null

$skills = Get-ChildItem $source -Directory
$count = 0

foreach ($skill in $skills) {
    $skillFile = Join-Path $skill.FullName "SKILL.md"

    if (!(Test-Path $skillFile)) {
        Write-Host "[SKIP] $($skill.Name)" -ForegroundColor Yellow
        continue
    }

    $destination = Join-Path $target "team-jegl-$($skill.Name)"

    New-Item -ItemType Directory -Force $destination | Out-Null

    Copy-Item `
        -Path "$($skill.FullName)\*" `
        -Destination $destination `
        -Recurse `
        -Force

    $installedFile = Join-Path $destination "SKILL.md"
    $content = Get-Content $installedFile -Raw

    $content = $content -replace `
        '(?m)^name:\s*[^\r\n]+', `
        "name: team-jegl-$($skill.Name)"

    Set-Content $installedFile $content -Encoding utf8

    Write-Host "[OK] team-jegl-$($skill.Name)" -ForegroundColor Green

    $count++
}

Write-Host "`nSynced $count skills." -ForegroundColor Cyan