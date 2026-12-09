# Project-B PoC 측정 스크립트 (Windows PowerShell 5.1 / PowerShell 7). macOS·Linux는 measure.sh. 사용법은 poc\project-b\README.md.
#
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 build    # 빌드 시간, 설치 파일(NSIS·MSI·Squirrel Setup.exe)·번들 크기
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run      # 기동 시간, 상태별 RAM·CPU(M-1), G-1 자동 확인, G-5 권한 대조
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 update   # M-2: Tauri NSIS 업데이트, Electron Squirrel.Windows 업데이트
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 all      # build + run
#   powershell -ExecutionPolicy Bypass -File measure\measure.ps1 report -OutDir results\<디렉터리>
#
# 측정 상태, 레코드 형식(raw.ndjson), 결과 파일(result.json, result.md, checklist.md)은 measure.sh와 같다.
# RAM = 프로세스 트리(앱 + WebView2/Electron 하위 프로세스) WorkingSet64 합계. Private bytes 합계(private_mb_avg)도 함께 남긴다.
param(
  [ValidateSet('build', 'run', 'update', 'all', 'report')][string]$Mode = 'run',
  [string[]]$Stacks = @('electron', 'tauri'),
  [int]$Runs = 3,
  [int]$Settle = 10,
  [int]$SampleSecs = 20,
  [double]$Interval = 1,
  [string]$ElectronBin = '',
  [string]$TauriBin = '',
  [string]$MockUrl = 'http://127.0.0.1:8787',
  [ValidateSet('https', 'http-poc')][string]$UpdateTransport = 'https',
  [int]$BuildJobs = 2,
  [string]$OutDir = ''
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Here = $PSScriptRoot
$Ts = Get-Date -Format 'yyyyMMdd-HHmmss'
if (-not $OutDir) { $OutDir = Join-Path $Root "results\$env:COMPUTERNAME-$Ts" }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path
$Raw = Join-Path $OutDir 'raw.ndjson'
$env:POC_ROOT = $Root
$env:POC_MOCK_URL = $MockUrl
$env:NODE_ENV = 'development'
$env:CARGO_BUILD_JOBS = "$BuildJobs"
$OsInfo = Get-CimInstance Win32_OperatingSystem
$OsVersion = "$($OsInfo.Caption) $($OsInfo.Version)"
$Arch = $env:PROCESSOR_ARCHITECTURE
$Cores = [Environment]::ProcessorCount
$Utf8 = New-Object System.Text.UTF8Encoding $false

function Log($m) { Write-Host "[$(Get-Date -Format HH:mm:ss)] $m" }
function NowMs { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
function Emit($obj) {
  $line = if ($obj -is [string]) { $obj } else { $obj | ConvertTo-Json -Compress -Depth 10 }
  [IO.File]::AppendAllText($Raw, $line + "`n", $Utf8)
}
function MockQ { node "$Here\mockq.mjs" $MockUrl @args; return $LASTEXITCODE -eq 0 }
function MockOut { $o = node "$Here\mockq.mjs" $MockUrl @args; if ($LASTEXITCODE -eq 0) { return ($o -join "`n") } else { return $null } }
function Wait-Until([int]$secs, [scriptblock]$cond) {
  $end = (Get-Date).AddSeconds($secs)
  while ((Get-Date) -lt $end) { if (& $cond) { return $true }; Start-Sleep -Milliseconds 500 }
  return $false
}
function Ver($exe) { try { (& $exe @args 2>$null | Select-Object -First 1) } catch { '-' } }

function Emit-Env {
  Emit ([ordered]@{
      kind = 'env'; mode = $Mode; host = $env:COMPUTERNAME; os = 'Windows'; os_version = $OsVersion; arch = $Arch; session = 'windows'
      cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name; mem_gb = [int]($OsInfo.TotalVisibleMemorySize / 1MB)
      started_at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
      tools = [ordered]@{ node = (Ver node -v); npm = (Ver npm -v); rustc = (Ver rustc -V); cargo = (Ver cargo -V); powershell = "$($PSVersionTable.PSVersion)" }
      settings = [ordered]@{ runs = $Runs; settle_s = $Settle; sample_s = $SampleSecs; interval_s = $Interval; cores = $Cores; update_transport = $UpdateTransport }
    })
  $cl = Join-Path $OutDir 'checklist.md'
  if (-not (Test-Path $cl)) { Copy-Item (Join-Path $Here 'CHECKLIST.md') $cl }
}

function Get-Bin($stack) {
  $a = if ($Arch -eq 'ARM64') { 'arm64' } else { 'x64' }
  switch ($stack) {
    'electron' { if ($ElectronBin) { $ElectronBin } else { Join-Path $Root "electron\out\poc-electron-win32-$a\poc-electron.exe" } }
    'tauri' { if ($TauriBin) { $TauriBin } else { Join-Path $Root 'tauri\target\release\poc-tauri.exe' } }
  }
}

# ---------- 프로세스 트리 ----------
function Get-AllProcs { Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine }
function Get-TreePids([int]$rootPid, $all) {
  if (-not $all) { $all = Get-AllProcs }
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
  # 렌더러·웹뷰 프로세스: Electron 렌더러와 WebView2(msedgewebview2.exe) 렌더러 모두 --type=renderer
  $all = Get-AllProcs
  $tree = Get-TreePids $rootPid $all
  $procs = $all | Where-Object { $tree -contains [int]$_.ProcessId }
  $rend = @($procs | Where-Object { $_.CommandLine -match '--type=renderer' }).Count
  [pscustomobject]@{
    Samples = $n; Procs = $count; Renderers = $rend; Names = (($procs | ForEach-Object { $_.Name }) -join ';')
    RssAvg = if ($n) { $sum / $n / 1MB } else { 0 }
    RssMax = $max / 1MB
    PrivAvg = if ($n) { $psum / $n / 1MB } else { 0 }
    # 코어 1개 = 100% 기준(measure.sh와 동일).
    CpuPct = if ($t1 -gt $t0) { $cpu / (($t1 - $t0) / 1000) * 100 } else { 0 }
  }
}

# ---------- 모의 서버 ----------
$script:MockProc = $null
function Test-Mock { try { Invoke-RestMethod "$MockUrl/healthz" -TimeoutSec 2 | Out-Null; $true } catch { $false } }
function Start-Mock([switch]$Strict) {
  if (Test-Mock) {
    if (-not $Strict) { return }
    throw '이미 떠 있는 모의 서버가 있다. 업데이트 시험은 이 스크립트가 띄운 서버(피드·HTTPS 포함)가 필요하니 그 서버를 끄고 다시 실행한다.'
  }
  $env:POC_MOCK_PORT = "$(([uri]$MockUrl).Port)"
  $script:MockProc = Start-Process -FilePath 'node' -ArgumentList "`"$Root\mock-server\server.mjs`"" -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $OutDir "mock-$Ts.log") -RedirectStandardError (Join-Path $OutDir "mock-$Ts.err.log")
  for ($i = 0; $i -lt 50; $i++) { if (Test-Mock) { return }; Start-Sleep -Milliseconds 100 }
  throw '모의 서버 기동 실패'
}
function Get-Json($path) { Invoke-RestMethod "$MockUrl$path" -TimeoutSec 5 }
function Ctl($action) { try { Get-Json "/control?action=$action" | Out-Null } catch { } }

$script:App = $null
function Start-App($bin, $log) {
  $env:POC_CLOSE_MODE = 'hide'
  $script:App = Start-Process -FilePath $bin -PassThru -RedirectStandardOutput $log -RedirectStandardError "$log.err"
}
function Stop-App {
  Ctl 'close-popup'; Ctl 'quit'
  if ($script:App -and -not $script:App.WaitForExit(10000)) { Stop-Process -Id $script:App.Id -Force -ErrorAction SilentlyContinue }
  $script:App = $null
  Start-Sleep -Seconds 2
}

# ---------- run ----------
function Measure-One($stack, $run, $state, $startup) {
  Log "  $state 표본 수집 ${SampleSecs}s"
  $m = Measure-State $script:App.Id
  Emit ([ordered]@{
      kind = 'runtime'; measured_at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'); stack = $stack; run = $run; state = $state
      startup_ms = $startup; samples = $m.Samples; proc_count = $m.Procs; renderer_procs = $m.Renderers
      rss_mb_avg = [math]::Round($m.RssAvg, 1); rss_mb_max = [math]::Round($m.RssMax, 1); private_mb_avg = [math]::Round($m.PrivAvg, 1)
      cpu_pct_avg = [math]::Round($m.CpuPct, 2); procs = $m.Names
    })
}
function G1-Check($stack, $run, $state, $id) {
  $ok = Wait-Until 10 { MockQ popup $id }
  Emit ([ordered]@{ kind = 'g1'; stack = $stack; run = $run; state = $state; notification_id = $id; popup_rendered = [bool]$ok })
  Log "  G-1 $state 상태 SSE → 팝업: $ok"
}

function Invoke-RunOne($stack, $run) {
  $bin = Get-Bin $stack
  if (-not (Test-Path $bin)) { Log "실행 파일 없음: $bin (build 먼저)"; Emit ([ordered]@{ kind = 'error'; stack = $stack; message = "실행 파일 없음: $bin" }); return }
  Get-Json '/poc/reset' | Out-Null
  Get-Json '/poc/mark?name=launch' | Out-Null
  Start-App $bin (Join-Path $OutDir "app-$stack-$run.log")
  $startup = $null
  for ($i = 0; $i -lt 600; $i++) {
    $v = MockOut startup $stack
    if ($v) { $startup = [int]$v; break }
    if ($script:App.HasExited) { Log "$stack 앱이 바로 종료됨"; Emit ([ordered]@{ kind = 'error'; stack = $stack; message = '앱이 바로 종료됨' }); return }
    Start-Sleep -Milliseconds 100
  }
  Log "$stack run $run`: 기동 $startup ms"
  $ttl = ($SampleSecs + $Settle + 15) * 1000

  Start-Sleep -Seconds $Settle; Measure-One $stack $run 'main_idle' $startup
  Ctl 'hide-main'; Start-Sleep -Seconds $Settle; Measure-One $stack $run 'tray_hidden' $startup
  Get-Json "/notify?title=measure-hidden&id=h-$stack-$run&ttlMs=$ttl" | Out-Null
  G1-Check $stack $run 'hidden' "h-$stack-$run"; Start-Sleep -Seconds 1; Measure-One $stack $run 'popup_hidden' $startup
  Ctl 'close-popup'
  Ctl 'destroy-main'; Start-Sleep -Seconds $Settle; Measure-One $stack $run 'tray_destroyed' $startup
  Get-Json "/notify?title=measure-destroyed&id=d-$stack-$run&ttlMs=$ttl" | Out-Null
  G1-Check $stack $run 'destroyed' "d-$stack-$run"; Start-Sleep -Seconds 1; Measure-One $stack $run 'popup_destroyed' $startup
  Ctl 'close-popup'

  if ($run -eq 1) {
    Log '  G-5 대조(메인 창 → 팝업 → 클릭 이동)'
    Ctl 'g5-selftest'
    if (Wait-Until 40 { MockQ g5 $stack }) { Emit (MockOut g5 $stack) }
    else { $env:FINAL = '1'; $o = node "$Here\mockq.mjs" $MockUrl g5 $stack; Remove-Item Env:FINAL; if ($o) { Emit ($o -join '') }; Log '  G-5 결과 일부 누락' }
  }
  Stop-App
}

function Invoke-Run {
  Start-Mock
  for ($r = 1; $r -le $Runs; $r++) { foreach ($s in $Stacks) { Invoke-RunOne $s $r } }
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
  try { & $block *>> (Join-Path $OutDir 'build.log'); if ($LASTEXITCODE) { $rc = $LASTEXITCODE } } catch { $rc = 1; Add-Content (Join-Path $OutDir 'build.log') $_ }
  $sec = ((NowMs) - $t0) / 1000
  Emit ([ordered]@{ kind = 'build'; stack = $stack; step = $step; seconds = [math]::Round($sec, 1); exit = $rc })
  Log "$stack $step`: $([int]$sec)s (exit $rc)"
  return ($rc -eq 0)
}
function Add-Artifact($stack, $label, $path) {
  $b = Get-Size $path
  if ($null -ne $b) { Emit ([ordered]@{ kind = 'size'; stack = $stack; label = $label; artifact = $path.Replace("$Root\", ''); bytes = [long]$b }) }
}
function Invoke-Build {
  Invoke-Timed ui npm_install { npm --prefix "$Root\ui" ci --include=dev --no-audit --no-fund } | Out-Null
  Invoke-Timed ui vite_build { $env:NODE_ENV = 'production'; npm --prefix "$Root\ui" run build; $env:NODE_ENV = 'development' } | Out-Null
  Add-Artifact ui bundle "$Root\ui\dist"
  if ($Stacks -contains 'electron') {
    Invoke-Timed electron npm_install { npm --prefix "$Root\electron" ci --include=dev --no-audit --no-fund } | Out-Null
    if (-not (Test-Path "$Root\electron\node_modules\electron\path.txt")) { Invoke-Timed electron binary_download { node "$Root\electron\node_modules\electron\install.js" } | Out-Null }
    Remove-Item -Recurse -Force "$Root\electron\out" -ErrorAction SilentlyContinue
    Invoke-Timed electron package { npm --prefix "$Root\electron" run package } | Out-Null
    foreach ($d in (Get-ChildItem "$Root\electron\out" -Directory -ErrorAction SilentlyContinue)) {
      Add-Artifact electron unpacked $d.FullName
      # Squirrel.Windows 설치 파일(무서명). M-2 업데이트 경로와 같은 형식이다.
      $sq = Join-Path $Root 'electron\out\squirrel'
      if (Invoke-Timed electron squirrel_installer { node "$Here\update-prep.mjs" electron-win-feed $d.FullName $sq 0.1.0 }) {
        Get-ChildItem $sq -Filter *.exe | ForEach-Object { Add-Artifact electron installer $_.FullName }
        Get-ChildItem $sq -Filter *.nupkg | ForEach-Object { Add-Artifact electron update-package $_.FullName }
      }
    }
  }
  if ($Stacks -contains 'tauri') {
    Invoke-Timed tauri npm_install { npm --prefix "$Root\tauri" ci --include=dev --no-audit --no-fund } | Out-Null
    Invoke-Timed tauri release_build { npm --prefix "$Root\tauri" run build } | Out-Null
    Add-Artifact tauri binary "$Root\tauri\target\release\poc-tauri.exe"
    foreach ($f in (Get-ChildItem "$Root\tauri\target\release\bundle" -Recurse -File -Include *.msi, *.exe -ErrorAction SilentlyContinue)) { Add-Artifact tauri installer $f.FullName }
  }
}

# ---------- update (M-2) ----------
function M2($stack, $result, $detail, $versions = @()) {
  Emit ([ordered]@{ kind = 'm2'; stack = $stack; os = 'Windows'; transport = $UpdateTransport; result = $result; detail = "$detail"; versions_seen = @($versions) })
  Log "M-2 $stack`: $result — $detail"
}
function Initialize-Feed {
  $script:Feed = Join-Path $OutDir 'feed'
  New-Item -ItemType Directory -Force -Path $script:Feed, (Join-Path $OutDir 'update') | Out-Null
  $script:FeedBase = (node "$Here\update-prep.mjs" feed-base $UpdateTransport)
  if ($UpdateTransport -eq 'https') {
    $tls = Join-Path $Root 'results\tls'
    if (-not (Test-Path "$tls\server.crt")) { node "$Here\make-cert.mjs" $tls }
    $env:POC_TLS_CERT = "$tls\server.crt"; $env:POC_TLS_KEY = "$tls\server.key"
    $trusted = Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.Subject -like '*Project-B PoC Local CA*' }
    if (-not $trusted) { Log "로컬 CA가 현재 사용자 신뢰 저장소에 없다. README M-2 절의 certutil -user -addstore 명령을 먼저 실행한다. HTTPS 확인이 인증서 오류로 실패할 수 있다." }
  }
  $env:POC_FEED_DIR = $script:Feed
  $env:POC_UPDATE_FEED = $script:FeedBase
  Start-Mock -Strict
}
function Update-Tauri {
  $keys = Join-Path $Root 'results\keys'
  New-Item -ItemType Directory -Force -Path $keys | Out-Null
  if (-not (Test-Path "$keys\tauri-updater.key")) {
    # 무료 Tauri 업데이트 서명 키(OS 코드 서명이 아니다). PoC 전용, 커밋하지 않는다(results\는 Git 무시).
    Push-Location "$Root\tauri"; try { npx tauri signer generate --ci -w "$keys\tauri-updater.key" *>> (Join-Path $OutDir 'build.log') } finally { Pop-Location }
  }
  $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$keys\tauri-updater.key" -Raw
  $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ''
  foreach ($v in '0.1.0', '0.1.1') { node "$Here\update-prep.mjs" tauri-overlay "$OutDir\update\tauri-$v.json" $v $UpdateTransport "$keys\tauri-updater.key.pub" | Out-Null }
  Remove-Item -Recurse -Force "$Root\tauri\target\release\bundle" -ErrorAction SilentlyContinue
  if (-not (Invoke-Timed tauri update_build_0.1.0 { Push-Location "$Root\tauri"; try { npx tauri build --config "$OutDir\update\tauri-0.1.0.json" --bundles nsis } finally { Pop-Location } })) { M2 tauri fail '0.1.0 빌드 실패(build.log)'; return }
  $old = Get-ChildItem "$Root\tauri\target\release\bundle\nsis" -Filter *-setup.exe | Select-Object -First 1
  Copy-Item $old.FullName "$OutDir\update\poc-tauri-0.1.0-setup.exe"
  Remove-Item -Recurse -Force "$Root\tauri\target\release\bundle" -ErrorAction SilentlyContinue
  if (-not (Invoke-Timed tauri update_build_0.1.1 { Push-Location "$Root\tauri"; try { npx tauri build --config "$OutDir\update\tauri-0.1.1.json" --bundles nsis } finally { Pop-Location } })) { M2 tauri fail '0.1.1 빌드 실패(build.log)'; return }
  node "$Here\update-prep.mjs" tauri-feed "$Root\tauri\target\release\bundle" $script:Feed $script:FeedBase 0.1.1 *>> (Join-Path $OutDir 'build.log')
  Get-ChildItem "$script:Feed\tauri" -File | ForEach-Object { Add-Artifact tauri update-artifact $_.FullName }

  # 현재 사용자 범위로 조용히 설치(관리자 권한 불필요). 설치 위치: %LOCALAPPDATA%\poc-tauri
  Log 'Tauri 0.1.0 설치(NSIS /S)'
  Start-Process -FilePath "$OutDir\update\poc-tauri-0.1.0-setup.exe" -ArgumentList '/S' -Wait
  $exe = Join-Path $env:LOCALAPPDATA 'poc-tauri\poc-tauri.exe'
  if (-not (Test-Path $exe)) { M2 tauri fail "설치 후 실행 파일 없음: $exe"; return }
  Get-Json '/poc/reset' | Out-Null
  Start-App $exe (Join-Path $OutDir 'app-tauri-update.log')
  if (-not (Wait-Until 60 { MockQ version tauri 0.1.0 })) { M2 tauri fail '0.1.0 앱이 뜨지 않음'; Stop-App; return }
  Ctl 'install-update'
  $how = '적용 후 앱이 스스로 재시작'
  if (-not (Wait-Until 180 { MockQ version tauri 0.1.1 })) {
    # 재시작이 확인되지 않으면 설치된 실행 파일을 다시 실행해 새 버전인지 본다.
    $how = '스크립트가 설치된 실행 파일을 다시 실행(자동 재시작 미확인)'
    Start-App $exe (Join-Path $OutDir 'app-tauri-update-2.log')
  }
  if (Wait-Until 60 { MockQ version tauri 0.1.1 }) { M2 tauri pass "0.1.0 → 0.1.1 NSIS: $how" @('0.1.0', '0.1.1') }
  else { M2 tauri fail "적용 실패. 보고: $(MockOut updates tauri)" }
  Stop-App
}
function Update-Electron {
  $a = if ($Arch -eq 'ARM64') { 'arm64' } else { 'x64' }
  foreach ($v in '0.1.0', '0.1.1') {
    $env:POC_APP_VERSION = $v; $env:POC_OUT = "$OutDir\update\electron-$v"
    $ok = Invoke-Timed electron "update_package_$v" { npm --prefix "$Root\electron" run package }
    Remove-Item Env:POC_APP_VERSION, Env:POC_OUT
    if (-not $ok) { M2 electron fail "$v 패키징 실패"; return }
    if (-not (Invoke-Timed electron "squirrel_$v" { node "$Here\update-prep.mjs" electron-win-feed "$OutDir\update\electron-$v\poc-electron-win32-$a" "$OutDir\update\squirrel-$v" $v })) { M2 electron fail "$v Squirrel 패키지 실패"; return }
  }
  $feedDir = Join-Path $script:Feed "electron\win32-$a"
  New-Item -ItemType Directory -Force -Path $feedDir | Out-Null
  Copy-Item "$OutDir\update\squirrel-0.1.1\RELEASES", "$OutDir\update\squirrel-0.1.1\*.nupkg" $feedDir
  Get-Json '/poc/reset' | Out-Null
  # Squirrel Setup.exe는 %LOCALAPPDATA%\project_b_poc_electron에 설치하고 앱을 바로 실행한다(--squirrel-firstrun).
  Log 'Electron 0.1.0 설치(Squirrel Setup.exe)'
  $env:POC_CLOSE_MODE = 'hide'
  Start-Process -FilePath (Get-ChildItem "$OutDir\update\squirrel-0.1.0" -Filter *Setup.exe | Select-Object -First 1).FullName
  if (-not (Wait-Until 120 { MockQ version electron 0.1.0 })) { M2 electron fail 'Squirrel 설치 후 0.1.0 앱이 뜨지 않음'; return }
  Ctl 'install-update'
  $how = '적용 후 앱이 스스로 재시작'
  if (-not (Wait-Until 180 { MockQ version electron 0.1.1 })) {
    $how = '스크립트가 Squirrel 실행기(최신 app-* 실행)를 다시 실행(자동 재시작 미확인)'
    $launcher = Join-Path $env:LOCALAPPDATA 'project_b_poc_electron\poc-electron.exe'
    if (Test-Path $launcher) { Start-Process -FilePath $launcher }
  }
  if (Wait-Until 60 { MockQ version electron 0.1.1 }) { M2 electron pass "0.1.0 → 0.1.1 Squirrel.Windows: $how" @('0.1.0', '0.1.1') }
  else { M2 electron fail "적용 실패. 보고: $(MockOut updates electron)" }
  Ctl 'quit'
  Start-Sleep -Seconds 3
}
function Invoke-Update {
  Initialize-Feed
  if ($Stacks -contains 'tauri') { Update-Tauri }
  if ($Stacks -contains 'electron') { Update-Electron }
}

function Finish { node "$Here\report.mjs" $OutDir; Log "결과 디렉터리: $OutDir" }

try {
  switch ($Mode) {
    'build' { Emit-Env; Invoke-Build; Finish }
    'run' { Emit-Env; Invoke-Run; Finish }
    'update' { Emit-Env; Invoke-Update; Finish }
    'all' { Emit-Env; Invoke-Build; Invoke-Run; Finish }
    'report' { Finish }
  }
} finally {
  if ($script:App -and -not $script:App.HasExited) { Stop-Process -Id $script:App.Id -Force -ErrorAction SilentlyContinue }
  if ($script:MockProc -and -not $script:MockProc.HasExited) { Stop-Process -Id $script:MockProc.Id -Force }
}
