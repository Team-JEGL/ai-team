# Project-B PoC 측정 스크립트 (Windows PowerShell 5.1 / PowerShell 7). macOS·Linux는 measure.sh.
#
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 build   # 빌드 시간·번들 크기 → results\builds-*.csv
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run     # 기동 시간, 상태별 RSS·CPU → results\runtime-*.csv
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 all
#
# 측정 상태와 CSV 열은 measure.sh와 같다.
#   main_idle → background_idle(control hide-main) → popup_shown(/notify, 창 닫힌 상태)
# RSS = 프로세스 트리(앱 + WebView2/Electron 하위 프로세스) WorkingSet64 합계.
# private_mb_avg 열에 PrivateMemorySize64 합계도 함께 남긴다(작업 관리자 '메모리' 열에 가까움).
param(
  [ValidateSet('build', 'run', 'all')][string]$Mode = 'run',
  [string[]]$Stacks = @('electron', 'tauri'),
  [int]$Runs = 3,
  [int]$Settle = 10,
  [int]$SampleSecs = 20,
  [double]$Interval = 1,
  [string]$ElectronBin = '',
  [string]$TauriBin = '',
  [string]$MockUrl = 'http://127.0.0.1:8787'
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Ts = Get-Date -Format 'yyyyMMdd-HHmmss'
$Results = Join-Path $Root 'results'
New-Item -ItemType Directory -Force -Path $Results | Out-Null
$RuntimeCsv = Join-Path $Results "runtime-$env:COMPUTERNAME-$Ts.csv"
$BuildCsv = Join-Path $Results "builds-$env:COMPUTERNAME-$Ts.csv"
$env:POC_ROOT = $Root
$env:POC_MOCK_URL = $MockUrl
$env:NODE_ENV = 'development'
$OsVersion = (Get-CimInstance Win32_OperatingSystem | ForEach-Object { "$($_.Caption) $($_.Version)" })
$Arch = $env:PROCESSOR_ARCHITECTURE
$Cores = [Environment]::ProcessorCount

function Log($m) { Write-Host "[$(Get-Date -Format HH:mm:ss)] $m" }
function Q($s) { '"' + ($s -replace '"', '""') + '"' }
function NowMs { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }

function Get-Bin($stack) {
  $a = if ($Arch -eq 'ARM64') { 'arm64' } else { 'x64' }
  switch ($stack) {
    'electron' { if ($ElectronBin) { $ElectronBin } else { Join-Path $Root "electron\out\poc-electron-win32-$a\poc-electron.exe" } }
    'tauri' { if ($TauriBin) { $TauriBin } else { Join-Path $Root 'tauri\target\release\poc-tauri.exe' } }
  }
}

# ---------- 프로세스 트리 ----------
function Get-TreePids([int]$rootPid) {
  $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId
  $children = @{}
  foreach ($p in $all) {
    if (-not $children.ContainsKey([int]$p.ParentProcessId)) { $children[[int]$p.ParentProcessId] = New-Object System.Collections.ArrayList }
    [void]$children[[int]$p.ParentProcessId].Add([int]$p.ProcessId)
  }
  $result = New-Object System.Collections.ArrayList
  $queue = New-Object System.Collections.Queue
  $queue.Enqueue($rootPid)
  while ($queue.Count -gt 0) {
    $cur = $queue.Dequeue()
    if ($result.Contains($cur)) { continue }
    [void]$result.Add($cur)
    if ($children.ContainsKey($cur)) { foreach ($c in $children[$cur]) { if ($c -ne $cur) { $queue.Enqueue($c) } } }
  }
  return $result
}

function Measure-State([int]$rootPid) {
  $pids = Get-TreePids $rootPid
  $cpu0 = @{}
  foreach ($id in $pids) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p) { $cpu0[$id] = $p.TotalProcessorTime.TotalSeconds } }
  $t0 = NowMs
  $n = 0; $sum = 0.0; $max = 0.0; $psum = 0.0; $count = 0
  $end = (Get-Date).AddSeconds($SampleSecs)
  while ((Get-Date) -lt $end) {
    $tot = 0.0; $priv = 0.0; $cnt = 0
    foreach ($id in (Get-TreePids $rootPid)) {
      $p = Get-Process -Id $id -ErrorAction SilentlyContinue
      if ($p) { $tot += $p.WorkingSet64; $priv += $p.PrivateMemorySize64; $cnt++ }
    }
    $n++; $sum += $tot; $psum += $priv; if ($tot -gt $max) { $max = $tot }; $count = $cnt
    Start-Sleep -Milliseconds ([int]($Interval * 1000))
  }
  $t1 = NowMs
  $cpu = 0.0
  foreach ($id in $cpu0.Keys) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p) { $cpu += $p.TotalProcessorTime.TotalSeconds - $cpu0[$id] } }
  [pscustomobject]@{
    Samples = $n; Procs = $count
    RssAvg = if ($n) { $sum / $n / 1MB } else { 0 }
    RssMax = $max / 1MB
    PrivAvg = if ($n) { $psum / $n / 1MB } else { 0 }
    # 코어 1개 = 100% 기준(measure.sh와 동일). 전체 CPU 대비 값은 cores 열로 환산한다.
    CpuPct = if ($t1 -gt $t0) { $cpu / (($t1 - $t0) / 1000) * 100 } else { 0 }
  }
}

# ---------- 모의 서버 ----------
$MockProc = $null
function Test-Mock { try { Invoke-RestMethod "$MockUrl/healthz" -TimeoutSec 2 | Out-Null; $true } catch { $false } }
function Start-Mock {
  if (Test-Mock) { return }
  $port = ([uri]$MockUrl).Port
  $env:POC_MOCK_PORT = "$port"
  $script:MockProc = Start-Process -FilePath 'node' -ArgumentList "`"$Root\mock-server\server.mjs`"" -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $Results "mock-$Ts.log") -RedirectStandardError (Join-Path $Results "mock-$Ts.err.log")
  for ($i = 0; $i -lt 50; $i++) { if (Test-Mock) { return }; Start-Sleep -Milliseconds 100 }
  throw '모의 서버 기동 실패'
}
function Get-Json($path) { Invoke-RestMethod "$MockUrl$path" -TimeoutSec 5 }

# ---------- run ----------
function Invoke-RunOne($stack, $run) {
  $bin = Get-Bin $stack
  if (-not (Test-Path $bin)) { Log "실행 파일 없음: $bin (build 먼저)"; return }
  Get-Json '/poc/mark?name=launch' | Out-Null
  $app = Start-Process -FilePath $bin -PassThru -RedirectStandardOutput (Join-Path $Results "app-$stack-$run-$Ts.log") -RedirectStandardError (Join-Path $Results "app-$stack-$run-$Ts.err.log")
  $startup = $null
  for ($i = 0; $i -lt 600; $i++) {
    $s = Get-Json '/poc/status'
    if ($s.startupMs.PSObject.Properties.Name -contains $stack) { $startup = $s.startupMs.$stack; break }
    if ($app.HasExited) { Log "$stack 앱이 바로 종료됨"; return }
    Start-Sleep -Milliseconds 100
  }
  Log "$stack run $run`: 기동 $startup ms"
  foreach ($state in 'main_idle', 'background_idle', 'popup_shown') {
    if ($state -eq 'background_idle') { Get-Json '/control?action=hide-main' | Out-Null }
    if ($state -eq 'popup_shown') { Get-Json "/notify?title=measure&id=m-$run&ttlMs=$((($SampleSecs + $Settle + 10) * 1000))" | Out-Null; Start-Sleep -Seconds 3 }
    else { Start-Sleep -Seconds $Settle }
    Log "  $state 표본 수집 ${SampleSecs}s"
    $m = Measure-State $app.Id
    $line = @(
      (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'), (Q 'Windows'), (Q $OsVersion), $Arch, 'windows', $stack, $run, $state,
      $startup, $m.Samples, $m.Procs, ('{0:N1}' -f $m.RssAvg -replace ',', ''), ('{0:N1}' -f $m.RssMax -replace ',', ''),
      ('{0:N2}' -f $m.CpuPct -replace ',', ''), (Q "settle=${Settle}s sample=${SampleSecs}s interval=${Interval}s cores=$Cores private_mb_avg=$('{0:N1}' -f $m.PrivAvg -replace ',', '')")
    ) -join ','
    Add-Content -Path $RuntimeCsv -Value $line -Encoding UTF8
  }
  Get-Json '/control?action=close-popup' | Out-Null
  Get-Json '/control?action=quit' | Out-Null
  if (-not $app.WaitForExit(10000)) { Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue }
  # 남은 하위 프로세스 정리
  Start-Sleep -Seconds 2
}

function Invoke-Run {
  Start-Mock
  if (-not (Test-Path $RuntimeCsv)) {
    Set-Content -Path $RuntimeCsv -Encoding UTF8 -Value 'measured_at,os,os_version,arch,session,stack,run,state,startup_ms,samples,proc_count,rss_mb_avg,rss_mb_max,cpu_pct_avg,conditions'
  }
  for ($r = 1; $r -le $Runs; $r++) { foreach ($s in $Stacks) { Invoke-RunOne $s $r } }
  Log "결과: $RuntimeCsv"
}

# ---------- build ----------
function Get-Size($path) {
  if (-not (Test-Path $path)) { return $null }
  $item = Get-Item $path
  if ($item.PSIsContainer) { (Get-ChildItem $path -Recurse -File | Measure-Object Length -Sum).Sum } else { $item.Length }
}
function Invoke-Timed($stack, $step, [scriptblock]$block) {
  $t0 = NowMs
  $rc = 0
  $global:LASTEXITCODE = 0
  try { & $block *>> (Join-Path $Results "build-$Ts.log"); if ($LASTEXITCODE) { $rc = $LASTEXITCODE } } catch { $rc = 1; Add-Content (Join-Path $Results "build-$Ts.log") $_ }
  $sec = ((NowMs) - $t0) / 1000
  Add-Content -Path $BuildCsv -Encoding UTF8 -Value ("{0},{1},{2},{3},{4},{5:N1},exit={6},," -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'), (Q $OsVersion), $Arch, $stack, $step, $sec, $rc)
  Log "$stack $step`: $([int]$sec)s (exit $rc)"
}
function Add-Artifact($stack, $path) {
  $b = Get-Size $path
  if ($null -ne $b) {
    Add-Content -Path $BuildCsv -Encoding UTF8 -Value ("{0},{1},{2},{3},size,,,{4},{5}" -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'), (Q $OsVersion), $Arch, $stack, (Q ($path.Replace("$Root\", ''))), $b)
  }
}
function Invoke-Build {
  Set-Content -Path $BuildCsv -Encoding UTF8 -Value 'measured_at,os_version,arch,stack,step,seconds,result,artifact,bytes'
  Invoke-Timed ui npm_install { npm --prefix "$Root\ui" ci --include=dev --no-audit --no-fund }
  Invoke-Timed ui vite_build { $env:NODE_ENV = 'production'; npm --prefix "$Root\ui" run build; $env:NODE_ENV = 'development' }
  Add-Artifact ui "$Root\ui\dist"
  if ($Stacks -contains 'electron') {
    Invoke-Timed electron npm_install { npm --prefix "$Root\electron" ci --include=dev --no-audit --no-fund }
    if (-not (Test-Path "$Root\electron\node_modules\electron\path.txt")) { Invoke-Timed electron binary_download { node "$Root\electron\node_modules\electron\install.js" } }
    Remove-Item -Recurse -Force "$Root\electron\out" -ErrorAction SilentlyContinue
    Invoke-Timed electron package { npm --prefix "$Root\electron" run package }
    foreach ($d in (Get-ChildItem "$Root\electron\out" -Directory)) {
      Add-Artifact electron $d.FullName
      Compress-Archive -Path $d.FullName -DestinationPath "$($d.FullName).zip" -Force
      Add-Artifact electron "$($d.FullName).zip"
    }
  }
  if ($Stacks -contains 'tauri') {
    Invoke-Timed tauri npm_install { npm --prefix "$Root\tauri" ci --include=dev --no-audit --no-fund }
    Invoke-Timed tauri release_build { npm --prefix "$Root\tauri" run build }
    Add-Artifact tauri "$Root\tauri\target\release\poc-tauri.exe"
    foreach ($f in (Get-ChildItem "$Root\tauri\target\release\bundle" -Recurse -File -Include *.msi, *.exe -ErrorAction SilentlyContinue)) { Add-Artifact tauri $f.FullName }
  }
  Log "결과: $BuildCsv"
}

try {
  switch ($Mode) {
    'build' { Invoke-Build }
    'run' { Invoke-Run }
    'all' { Invoke-Build; Invoke-Run }
  }
} finally {
  if ($MockProc -and -not $MockProc.HasExited) { Stop-Process -Id $MockProc.Id -Force }
}
