# Project-B Windows 테스트 패키지 설치·측정 가이드 (Tauri 2 · Electron)

- 상태: **Windows CI 빌드 성공(run 49137787244, 수동 실행, 2026-12-13). Windows 데스크톱 설치·실행·측정은 대기 중(`미검증`)**
- 작성일: 2026-12-13
- 지시 출처: 2026-12-11 지침 및 2026-12-13 사용자 재지시
- 기준 브랜치: `Team-JEGL/ai-team` PR #46 (`cez/b8ea2f14`, **PoC 브랜치 — 병합 금지**)
- 관련 문서·코드: `docs/project-b/POC_RESULTS.md`, `poc/project-b/README.md`, `poc/project-b/measure/measure.ps1`, `poc/project-b/measure/CHECKLIST.md`, `poc/project-b/measure/report.mjs`, `poc/project-b/mock-server/server.mjs`
- 주의: 이 문서와 패키지는 사용자가 Windows 데스크톱에서 두 스택을 직접 설치·실측해 근거를 모으기 위한 **PoC 측정용**이다. **기술 스택 결정이 아니며**, 최종 결정은 `docs/project-b/TECH_STACK_COMPARISON.md` 9장 사용자 결정 항목으로 진행한다.

---

## 1. 개요 및 빌드 방법·비용 근거

### 1.1 목적
사용자가 별도의 Rust 툴체인이나 Visual Studio Build Tools를 설치하지 않고도 Windows 10/11 x64 데스크톱에서 **Tauri 2**와 **Electron** PoC 패키지를 직접 설치·실행하고, 5개 핵심 항목(설치 크기, 시작 시간, 메모리, 트레이, 알림 창)을 측정해 결과를 회신할 수 있도록 안내한다.

### 1.2 빌드 방법 선택 및 비용 근거 (`$0`)

| 항목 | 내용 |
|---|---|
| 선택 방법 | **GitHub Actions `windows-latest` 네이티브 빌드** (`.github/workflows/project-b-windows-poc.yml`) |
| 비용 근거 | `Team-JEGL/ai-team` 저장소는 **PUBLIC**이므로 GitHub Actions 표준 러너(`windows-latest`) 사용료는 **$0 (무료)**다. 유료 과금이나 spending limit 변경은 발생하지 않는다. |
| 비용 라벨 | `Actual Charge: $0` (Public Repository Free Tier) |
| 대안(MN56 Linux 크로스 빌드) 미선택 이유 | MN56 Linux 크로스 빌드는 Electron Windows 패키징 시 Wine 의존성 위험이 있고, Tauri는 `cargo-xwin` + NSIS 크로스 링크의 추가 검증 부담이 크다. 비용 0 조건에서 실제 Windows x64 MSVC·NSIS·`@electron/packager` 환경으로 빌드하고 Windows 비-GUI 단위 테스트까지 함께 실행할 수 있는 GitHub Actions `windows-latest`가 가장 신뢰도가 높다. |

### 1.3 무서명·배포 정책
- **코드 서명 없음(무서명 PoC)**: 코드 서명은 외부 배포 직전에 결정하기로 했으므로, 두 Windows 테스트 패키지 모두 OS 코드 서명을 적용하지 않았다. 따라서 Windows에서 처음 실행할 때 **Microsoft Defender SmartScreen 경고**가 표시된다(3.2절 참조).
- **공개 범위 · 7일 보존 (2026-12-13 사용자 결정)**: PoC 테스트 패키지는 **공개 저장소의 GitHub Actions 산출물(artifact)**로 배포될 수 있다. 저장소가 PUBLIC이므로 **GitHub에 로그인한 사용자라면 누구나 내려받을 수 있고**, 보존 기간은 **7일**이며, **서명은 없다**. 사용자는 이 공개 범위를 허용했다.
- **수동 실행만**: 워크플로(`.github/workflows/project-b-windows-poc.yml`)는 `workflow_dispatch`로만 실행한다. PR이나 push 때 자동으로 패키지를 만들지 않는다. 필요할 때 사람이 한 번 실행한다(2.2절). GitHub Release 게시는 하지 않는다.
- **패키지 구성(Windows x64)**:
  1. **Tauri 2 NSIS 설치 파일**: artifact `project-b-tauri-windows-x64-nsis` → `poc-tauri_0.1.0_x64-setup.exe` (현재 사용자 영역 `%LOCALAPPDATA%\poc-tauri\poc-tauri.exe`에 설치, 관리자 권한 불필요)
  2. **Electron Portable ZIP**: artifact `project-b-electron-windows-x64-portable` → `poc-electron-0.1.0-win32-x64-portable.zip` (압축 해제 시 `poc-electron-win32-x64\poc-electron.exe`)

---

## 2. 패키지 다운로드 및 SHA-256 확인

### 2.1 최신 CI 산출물 정보

<!-- CI_ARTIFACT_TABLE_START -->
> **CI 빌드 성공 (2026-12-13, 수동 실행)**: 아래 값은 GitHub Actions `windows-latest`가 실제로 빌드한 결과다. 이 실행에서 확인한 것은 **빌드, 비-GUI 단위 테스트, 해시 산출까지**다. Windows 데스크톱에서 설치하고 실행하는 것은 **미검증**이다(7절).

- 워크플로 실행(Run URL): <https://github.com/Team-JEGL/ai-team/actions/runs/49137787244> (run `49137787244`, 이벤트 `workflow_dispatch`, 브랜치 `cez/edf0c5c1`, 커밋 `9a25f7680e4f0a01810e356758a33943c4f72c49`, 결과 `success`)
- 산출물 만료 예정(7일 보존): **2026-12-20 17:10 UTC** (2026-12-21 02:10 KST). 만료 뒤에는 2.2절대로 수동 실행해 새로 만든다.
- 공개 범위: PUBLIC 저장소 artifact이므로 **GitHub에 로그인한 사용자라면 누구나 내려받을 수 있다**(1.3절, 사용자 허용).
- 러너·도구: `windows-latest`(무료 표준 러너), Node 24, Rust stable 1.100.1(`x86_64-pc-windows-msvc`), 코드 서명 없음
- CI 단위 테스트: Electron `npm test` 22/22, `measure/test/report.test.mjs` 4/4, `cargo test -p poc-core` 6/6 통과
- 비용 라벨: `Actual Charge: $0` (PUBLIC 저장소 `windows-latest`)
- 검증: 내려받은 artifact를 Linux에서 `sha256sum`으로 다시 계산했고 아래 값과 일치했다.

| 스택 | 패키지 형식 | Artifact 이름 | 파일명 | 파일 크기 (B / MiB) | 비압축/바이너리 크기 | SHA-256 | 다운로드 링크 |
|---|---|---|---|---:|---:|---|---|
| Tauri 2 (0.1.0) | NSIS 설치 파일 (무서명) | `project-b-tauri-windows-x64-nsis` | `poc-tauri_0.1.0_x64-setup.exe` | 2,163,690 B / 2.06 MiB | `poc-tauri.exe` 5,563,904 B / 5.31 MiB | `67835027c4d5cfa220373522b62753b6739cc37b247500165d7450d735de1b3c` | [artifact 16686038084](https://github.com/Team-JEGL/ai-team/actions/runs/49137787244/artifacts/16686038084) |
| Electron (0.1.0) | Portable ZIP (무서명) | `project-b-electron-windows-x64-portable` | `poc-electron-0.1.0-win32-x64-portable.zip` | 162,858,496 B / 155.31 MiB | `poc-electron-win32-x64\` 375,273,601 B / 357.89 MiB | `f40257abc9f7d0ba578f430dfea291239ca29f04c071cac3ae9db6c5afac48f9` | [artifact 16686392033](https://github.com/Team-JEGL/ai-team/actions/runs/49137787244/artifacts/16686392033) |

> 다운로드 링크는 GitHub에 로그인해야 열린다. 링크가 내려주는 artifact zip은 위 파일과 `SHA256SUMS.txt`를 한 번 더 감싼 것이다(2.2절). 위 SHA-256은 **안쪽 파일**의 해시다.
>
> 이전 실행 [49107081648](https://github.com/Team-JEGL/ai-team/actions/runs/49107081648)(`pull_request`, 커밋 `9ebb7c6`)의 산출물은 그대로 두었고 2026-12-20 12:09 UTC에 만료된다. 측정에는 **위 표의 최신 실행**을 쓴다.
<!-- CI_ARTIFACT_TABLE_END -->

### 2.2 패키지 만들기(수동 실행)와 다운로드

**패키지 만들기 — 수동 실행.** 2.1절 표의 artifact가 만료됐거나(7일) 새 커밋으로 다시 빌드해야 할 때만 실행한다. 저장소 쓰기 권한이 있어야 한다.

- 웹: 저장소 **Actions** → **Project-B Windows PoC packages** → **Run workflow** → 브랜치 `cez/edf0c5c1` 선택 → **Run workflow**
- CLI:
  ```powershell
  gh workflow run project-b-windows-poc.yml -R Team-JEGL/ai-team --ref cez/edf0c5c1
  gh run list -R Team-JEGL/ai-team --workflow project-b-windows-poc.yml --limit 1   # 새 RUN_ID 확인
  ```
- 실행이 끝나면(약 10분) 실행 페이지의 **Summary**에 파일별 크기와 SHA-256 표가 나온다. 새로 실행했다면 아래 다운로드와 2.3절 해시 대조는 **그 실행의 값**으로 한다.

**다운로드.**

1. GitHub에 로그인한 브라우저에서 위 표의 **다운로드 링크** 또는 **워크플로 실행(Run URL)** 페이지를 연다.
2. 페이지 하단 **Artifacts** 섹션에서 아래 두 항목을 내려받는다(보존 기간 **7일** 이내).
   - `project-b-tauri-windows-x64-nsis`
   - `project-b-electron-windows-x64-portable`
3. **중요 (이중 ZIP 구조 안내)**: GitHub Actions 웹 UI는 각 artifact 디렉터리를 한 번 더 `.zip`으로 감싸 내려받는다. 내려받은 artifact zip을 작업 폴더(예: `$HOME\Downloads\project-b-poc`)에 풀면 각 폴더 안에 실제 테스트 파일과 `SHA256SUMS.txt`가 들어 있다.
   - `project-b-tauri-windows-x64-nsis.zip` 압축 해제 → `poc-tauri_0.1.0_x64-setup.exe`, `SHA256SUMS.txt`
   - `project-b-electron-windows-x64-portable.zip` 압축 해제 → `poc-electron-0.1.0-win32-x64-portable.zip`, `SHA256SUMS.txt`

> GitHub CLI(`gh`)가 설치된 Windows PC라면 다음 명령으로 한 번에 받을 수도 있다(`<RUN_ID>`는 위 Run URL의 숫자 ID).
> ```powershell
> gh run download <RUN_ID> -R Team-JEGL/ai-team `
>   -n project-b-tauri-windows-x64-nsis `
>   -n project-b-electron-windows-x64-portable `
>   -D "$HOME\Downloads\project-b-poc"
> ```

### 2.3 SHA-256 무결성 검증 (PowerShell)

설치·실행 전에 반드시 두 파일의 SHA-256 해시를 계산해 2.1절 표 및 함께 내려받은 `SHA256SUMS.txt` 값과 일치하는지 확인한다.

```powershell
# 두 파일이 있는 폴더로 이동한 뒤 실행
$files = @(
  ".\poc-tauri_0.1.0_x64-setup.exe",
  ".\poc-electron-0.1.0-win32-x64-portable.zip"
)

foreach ($f in $files) {
  $h = Get-FileHash -Path $f -Algorithm SHA256
  [pscustomobject]@{
    File   = (Split-Path $f -Leaf)
    Bytes  = (Get-Item $f).Length
    MiB    = [math]::Round((Get-Item $f).Length / 1MB, 2)
    SHA256 = $h.Hash.ToLowerInvariant()
  }
} | Format-Table -AutoSize
```

> `Get-FileHash`는 기본적으로 대문자 16진수를 출력하고 `SHA256SUMS.txt`는 소문자로 기록된다. 위 명령은 `.ToLowerInvariant()`로 소문자로 맞춰 출력하므로 `Get-Content .\SHA256SUMS.txt` 출력과 바로 대조할 수 있다. 해시가 다르면 실행하지 말고 다시 내려받는다.

---

## 3. 설치 방법 및 SmartScreen 경고 대처

### 3.1 사전 조건 (Windows 10/11 x64)

| 항목 | 요구 사항 | 비고 · 확인 명령 |
|---|---|---|
| OS | Windows 10 (64비트) 또는 Windows 11 **x64** | 관리자 권한 불필요(현재 사용자 영역 설치) |
| WebView2 Runtime | **필수** (Tauri 2 실행용) | Windows 11은 기본 포함. Windows 10에서 미설치 시 Microsoft Evergreen WebView2 Runtime 설치 필요. 확인: `Get-ItemProperty "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue \| Select-Object pv` (또는 `HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`) |
| Node.js | **20 이상** (측정 스크립트·모의 서버·G-4 더미용) | 확인: `node -v`. 외부 npm 설치 불필요(모의 서버와 측정 도구는 Node 표준 라이브러리만 사용) |
| PowerShell | Windows PowerShell 5.1 이상 또는 PowerShell 7+ | 확인: `$PSVersionTable.PSVersion` |
| Rust · VS Build Tools | **불필요** (다운로드 패키지 측정 시) | 4절처럼 `-ElectronBin`, `-TauriBin`을 지정해 실행하면 로컬 빌드 없이 측정 가능 |

### 3.2 SmartScreen 경고 원인 및 대처

- **발생 원인**: 두 패키지는 외부 배포 전 단계의 **무서명(unsigned) PoC**이며, 인터넷에서 내려받은 파일에는 Windows의 Mark of the Web(`Zone.Identifier`)이 붙는다. 이 때문에 실행 시 Microsoft Defender SmartScreen이 **"Windows의 PC 보호"** 경고를 표시할 수 있다.
- **실행 대처 절차**:
  1. 2.3절에서 **SHA-256 해시가 표와 정확히 일치**하는지 먼저 확인한다.
  2. 파란색 **"Windows의 PC 보호"** 경고 창이 뜨면 왼쪽의 **"추가 정보"**를 클릭한다.
  3. 앱 이름(`poc-tauri_0.1.0_x64-setup.exe` 또는 `poc-electron.exe`)과 게시자("알 수 없는 게시자")를 확인한 뒤 하단의 **"실행"** 버튼을 클릭한다.
- **Electron Portable ZIP 압축 해제 전 `Unblock-File` 팁**:
  - ZIP 파일의 차단을 풀지 않고 그대로 압축을 풀면 내부의 모든 `.exe`·`.dll` 파일에 Mark of the Web가 전파되어 경고가 반복될 수 있다.
  - SHA-256 검증을 마친 뒤, **압축 해제 전에** 아래 명령을 실행한다.
    ```powershell
    Unblock-File -Path ".\poc-electron-0.1.0-win32-x64-portable.zip"
    ```
- **체크리스트 기록(`M-2w`)**:
  - Tauri 설치 파일과 Electron 실행 파일 각각에서 **실제로 표시된 경고 문구**(또는 경고가 뜨지 않았는지 여부)와 우회 방법을 결과 디렉터리의 `checklist.md` **`M-2w`** 행 "메모" 칸에 기록한다.

### 3.3 Tauri 2 NSIS 설치 단계

1. `poc-tauri_0.1.0_x64-setup.exe`를 더블클릭하거나 PowerShell에서 실행한다.
2. SmartScreen 경고가 뜨면 3.2절 절차(`추가 정보` → `실행`)로 진행한다.
3. 설치 마법사 기본값(현재 사용자 범위, 관리자 권한 불필요)으로 설치를 완료한다.
   - 무인 설치가 필요하면 PowerShell에서 `Start-Process -FilePath ".\poc-tauri_0.1.0_x64-setup.exe" -ArgumentList '/S' -Wait`도 사용할 수 있다.
4. 설치 완료 후 실행 파일 존재를 확인한다.
   ```powershell
   $tauriExe = "$env:LOCALAPPDATA\poc-tauri\poc-tauri.exe"
   Test-Path $tauriExe
   ```
   - 기본 설치 경로: `%LOCALAPPDATA%\poc-tauri\poc-tauri.exe` (제거기: `%LOCALAPPDATA%\poc-tauri\uninstall.exe`).

### 3.4 Electron Portable 압축 해제 및 실행 단계

1. SHA-256 확인 후 `Unblock-File`로 ZIP 차단을 해제한다.
2. 원하는 폴더(예: `$HOME\project-b-poc-electron`)에 압축을 푼다.
   ```powershell
   Unblock-File -Path ".\poc-electron-0.1.0-win32-x64-portable.zip"
   $electronRoot = "$HOME\project-b-poc-electron"
   Remove-Item -Recurse -Force $electronRoot -ErrorAction SilentlyContinue
   Expand-Archive -Path ".\poc-electron-0.1.0-win32-x64-portable.zip" -DestinationPath $electronRoot -Force
   ```
3. 압축 해제된 실행 파일 경로를 확인한다(ZIP 내부에 `poc-electron-win32-x64\` 폴더가 포함되어 있다).
   ```powershell
   $electronExe = "$electronRoot\poc-electron-win32-x64\poc-electron.exe"
   Test-Path $electronExe
   ```
   - 만약 압축 해제 결과 `$electronRoot\poc-electron.exe`로 바로 풀렸다면 `$electronExe`를 그 경로로 맞춘다.

---

## 4. 측정 절차 (기존 스크립트 연결)

이 절은 PR #46의 기존 측정 패키지와 그대로 연결된다.

| 구성 요소 | 저장소 경로 | 역할 |
|---|---|---|
| Windows 측정 스크립트 | `poc/project-b/measure/measure.ps1` | 모의 서버 기동, 시작 시간·5개 상태 RAM/CPU(M-1), G-1/G-5 자동 검증, 결과 보고 생성 |
| 사람 확인 체크리스트 | `poc/project-b/measure/CHECKLIST.md` | `measure.ps1`이 결과 폴더에 `checklist.md`로 복사. 트레이·팝업·소리·SmartScreen 등 수동 확인 기록 |
| 결과 집계 스크립트 | `poc/project-b/measure/report.mjs` | `raw.ndjson` + `checklist.md` → `result.json`, `result.md` 합산 |
| 모의 서버 | `poc/project-b/mock-server/server.mjs` | SSE 알림·제어 이벤트, OIDC PKCE(S256) 모의 인가, 측정 보고 엔드포인트(`127.0.0.1:8787`, 외부 의존성 없음) |
| 기존 결과 문서 | `docs/project-b/POC_RESULTS.md` | Linux(MN56) 선행 실측 결과 및 Windows 결과 반영 대상 문서(3장) |
| 전체 측정 안내 | `poc/project-b/README.md` | 전 OS 통합 빌드·실행·업데이트(M-2) 안내서 |

### 4.0 측정 스크립트 준비 (저장소 체크아웃)

다운로드한 패키지를 `measure.ps1`으로 자동 측정하려면 패키지를 빌드한 브랜치(`cez/edf0c5c1`, draft PR #61)의 `poc/project-b/` 스크립트가 필요하다(로컬 빌드나 `npm install`은 필요 없다).

```powershell
git clone https://github.com/Team-JEGL/ai-team.git
cd ai-team
git checkout cez/edf0c5c1   # 이 패키지를 빌드한 브랜치 (draft PR #61, PR #46 기반)
cd poc\project-b
```

공통 측정 조건:
- 노트북은 전원을 연결하고, 다른 무거운 앱(브라우저 다수 탭, 게임, IDE 등)을 닫는다.
- 측정 중 화면 잠금·절전이 걸리지 않게 설정하고, `measure.ps1 run` 실행 동안(기본 약 15분) 마우스·키보드를 건드리지 않는다.

### 4.1 항목 (1) 설치 크기 측정

배포 파일 크기(설치 파일 / Portable ZIP)와 실제 디스크 점유 크기(설치 폴더 / 압축 해제 폴더)를 모두 기록한다.

```powershell
$items = @(
  @{ Name = "Tauri NSIS 설치파일";       Path = "$HOME\Downloads\project-b-poc\poc-tauri_0.1.0_x64-setup.exe" },
  @{ Name = "Tauri 설치 폴더";           Path = "$env:LOCALAPPDATA\poc-tauri" },
  @{ Name = "Electron Portable ZIP";     Path = "$HOME\Downloads\project-b-poc\poc-electron-0.1.0-win32-x64-portable.zip" },
  @{ Name = "Electron 압축해제 폴더";     Path = "$HOME\project-b-poc-electron\poc-electron-win32-x64" }
)

foreach ($it in $items) {
  if (-not (Test-Path $it.Path)) { Write-Warning "경로 없음: $($it.Path)"; continue }
  $item = Get-Item $it.Path
  $bytes = if ($item.PSIsContainer) {
    (Get-ChildItem $it.Path -Recurse -File | Measure-Object Length -Sum).Sum
  } else {
    $item.Length
  }
  [pscustomobject]@{
    Item  = $it.Name
    Bytes = [long]$bytes
    MiB   = [math]::Round($bytes / 1MB, 2)
    Path  = $it.Path
  }
} | Format-Table -AutoSize
```

> 참고: Tauri 2는 OS에 설치된 공용 **WebView2 Runtime**을 재사용하므로 설치 폴더 크기가 작게 나타난다. Electron은 Chromium·Node 런타임을 폴더 안에 함께 포함한다.

### 4.2 항목 (2) 시작 시간 및 (3) 메모리·CPU 측정 (`measure.ps1 run`)

**Rust나 Visual Studio Build Tools 없이** 3절에서 설치·압축 해제한 실행 파일 경로를 `-ElectronBin`, `-TauriBin`으로 넘겨 `measure.ps1 run`을 실행한다.

```powershell
# poc\project-b 디렉터리에서 실행
$tauriExe    = "$env:LOCALAPPDATA\poc-tauri\poc-tauri.exe"
$electronExe = "$HOME\project-b-poc-electron\poc-electron-win32-x64\poc-electron.exe"

# 정식 측정 (기본값: -Runs 3 -Settle 10 -SampleSecs 20 -Interval 1, 약 15분 소요)
powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run `
  -ElectronBin $electronExe `
  -TauriBin $tauriExe
```

- **사전 동작 확인용 단축 실행(선택)**: 먼저 1회만 짧게 돌려 경로·방화벽·SmartScreen 문제가 없는지 볼 때 사용한다(정식 보고 수치는 기본값 `-Runs 3`으로 다시 측정한다).
  ```powershell
  powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run `
    -ElectronBin $electronExe `
    -TauriBin $tauriExe `
    -Runs 1 -Settle 3 -SampleSecs 5
  ```
- **스택 분리 실행(선택)**: 한 스택씩 따로 재려면 `-Stacks tauri` 또는 `-Stacks electron`을 주고, 같은 결과 폴더에 모으려면 `-OutDir results\<디렉터리명>`을 넘긴다.

#### 자동 측정되는 항목 상세
1. **시작 시간 (`startup_ms`)**: `measure.ps1`이 모의 서버에 `/poc/mark?name=launch`를 찍은 직후 앱을 실행하고, 메인 창 UI가 첫 렌더를 마쳐 `/poc/ready?stack=<stack>&window=main`을 보고한 시각과의 차이(ms, 3회 중앙값).
2. **메모리·CPU (M-1, 5개 상태)**: 앱 1회 실행마다 모의 서버의 SSE 제어 이벤트(`/control?action=...`)로 아래 5개 상태를 순서대로 전환하며 `Settle`(10초) 대기 후 `SampleSecs`(20초) 동안 1초 간격으로 프로세스 트리 전체를 표본 수집한다.
   - `main_idle`: 메인 창이 열린 유휴 상태
   - `tray_hidden`: `hide-main`으로 메인 창 숨김(렌더러·웹뷰 프로세스 유지)
   - `popup_hidden`: 숨김 상태에서 `/notify` SSE 알림 발송 → 팝업 렌더 확인(G-1 자동 판정) 후 수집
   - `tray_destroyed`: `destroy-main`으로 모든 창 파괴 → **렌더러·웹뷰 프로세스 수(`renderer_procs`)가 0인지 확인**
   - `popup_destroyed`: 파괴 상태에서 `/notify` SSE 알림 발송 → 팝업 창을 새로 만들어 렌더 확인(G-1 자동 판정) 후 수집
3. **수집 지표**:
   - `rss_mb_avg` / `rss_mb_max`: 프로세스 트리(`poc-electron.exe` 하위 전체 또는 `poc-tauri.exe` + `msedgewebview2.exe` 하위 전체)의 `WorkingSet64` 합계(MiB).
   - `private_mb_avg`: 프로세스 트리 전체의 `PrivateMemorySize64` 합계(MiB). 다중 프로세스 앱은 `WorkingSet64` 합계가 공유 페이지를 중복 집계하므로(`POC_RESULTS.md` F-14), **WorkingSet64와 Private bytes를 반드시 함께 비교**한다.
   - `proc_count` / `renderer_procs`: 트리 내 전체 프로세스 수와 커맨드라인 `--type=renderer` 일치 프로세스 수.
   - `cpu_pct_avg`: 측정 구간 동안 누적 CPU 시간 증가분 ÷ 경과 시간 × 100 (**코어 1개 = 100%** 기준).
4. **G-5 자동 권한 대조(1회차 끝)**: 메인 창 `/g5`에서 민감 명령 3개(`token_read`, `launch_dummy`, `notify_local`) 성공 → G-5 팝업에서 동일 명령 IPC 거부 → 팝업 클릭으로 `/notifications/g5-popup` 이동을 자동 검증해 `result.json`(`g5`)에 기록한다.

실행이 끝나면 화면에 `결과 디렉터리: ...\poc\project-b\results\<호스트>-<시각>`이 출력된다. 이 경로를 변수에 담아 둔다.

```powershell
$out = "results\<방금 출력된 디렉터리 이름>"
```

#### 수동 메모리 확인 보조 방법 (작업 관리자 / PowerShell)
`measure.ps1` 결과의 교차 확인이 필요하거나 스크립트 없이 특정 시점의 메모리를 확인하려면 아래 보조 방법을 사용한다.

- **작업 관리자(Task Manager)**:
  1. `Ctrl+Shift+Esc` → **세부 정보** 탭 → 열 머리글 우클릭 → **열 선택**에서 `메모리(활성 개인 작업 집합)`과 `명령줄`을 켠다.
  2. Electron은 모든 `poc-electron.exe` 행을, Tauri는 `poc-tauri.exe`와 그 하위 `msedgewebview2.exe` 행의 메모리 합계와 `--type=renderer` 개수를 확인한다.
- **PowerShell 1회 스냅샷 명령** (앱이 실행 중일 때):
  ```powershell
  function Measure-AppTree([string]$ExeName) {
    $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine
    $roots = $all | Where-Object { $_.Name -eq $ExeName } | Where-Object {
      $ppid = [int]$_.ParentProcessId
      -not ($all | Where-Object { [int]$_.ProcessId -eq $ppid -and $_.Name -eq $ExeName })
    }
    foreach ($r in $roots) {
      $q = [System.Collections.Queue]::new(); $q.Enqueue([int]$r.ProcessId)
      $seen = [System.Collections.Generic.HashSet[int]]::new()
      while ($q.Count -gt 0) {
        $cur = $q.Dequeue()
        if (-not $seen.Add($cur)) { continue }
        $all | Where-Object { [int]$_.ParentProcessId -eq $cur } | ForEach-Object { $q.Enqueue([int]$_.ProcessId) }
      }
      $ws = 0L; $priv = 0L
      foreach ($procId in $seen) {   # $pid는 PowerShell 자동 변수 $PID(읽기 전용)와 겹치므로 쓰지 않는다
        $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
        if ($p) { $ws += $p.WorkingSet64; $priv += $p.PrivateMemorySize64 }
      }
      $rend = @($all | Where-Object { $seen.Contains([int]$_.ProcessId) -and $_.CommandLine -match '--type=renderer' }).Count
      [pscustomobject]@{
        Root = "$ExeName ($($r.ProcessId))"; Procs = $seen.Count; Renderers = $rend
        WorkingSet_MiB = [math]::Round($ws / 1MB, 1); Private_MiB = [math]::Round($priv / 1MB, 1)
      }
    }
  }
  Measure-AppTree "poc-tauri.exe"
  Measure-AppTree "poc-electron.exe"
  ```

### 4.3 항목 (4) 트레이 (`G-1a`, `G-1b`) 및 (5) 알림 창 (`G-2a`~`G-2d`) 직접 확인

`measure.ps1 run`이 끝난 뒤, 결과 디렉터리의 `checklist.md`를 열고 두 앱을 **하나씩** 실행해 사람이 직접 확인한다.

1. 터미널 1에서 모의 서버를 띄운다(`poc\project-b` 기준).
   ```powershell
   node mock-server\server.mjs
   ```
2. 터미널 2에서 앱을 하나씩 실행한다. (G-4a까지 이어서 시험하려면 실행 전 `$env:POC_ROOT`를 함께 지정한다 — 4.4절 참조.)
   ```powershell
   # Tauri 실행
   & "$env:LOCALAPPDATA\poc-tauri\poc-tauri.exe"

   # (Tauri 종료 후) Electron 실행
   & "$HOME\project-b-poc-electron\poc-electron-win32-x64\poc-electron.exe"
   ```
3. 메인 창 "상태" 화면에서 `SSE (http://127.0.0.1:8787)`가 연결됨(`connected` 또는 `open`) 상태인지 확인한 뒤 아래 항목을 점검한다.

#### (4) 트레이 확인 (`G-1a`, `G-1b`)
- **`G-1a` 트레이 아이콘 표시와 메뉴**:
  - Windows 작업 표시줄 우측 트레이(숨겨진 아이콘 영역 `^` 포함)에서 아이콘을 찾는다(마우스 올리면 툴팁 `Project-B PoC (Electron)` / `Project-B PoC (Tauri)` 표시).
  - 아이콘 우클릭 메뉴 3종이 모두 보이고 동작하는지 확인한다: **`메인 창 열기`**, **`테스트 알림`**, **`종료`**.
  - 아이콘 좌클릭 시 메인 창이 열리는지도 확인한다.
- **`G-1b` 메인 창 `X`로 닫은 뒤에도 알림 수신**:
  - 메인 창 우측 상단 `X` 버튼으로 창을 닫는다(기본 닫기 동작 `POC_CLOSE_MODE=hide`: 숨김 유지. 파괴 모드로 직접 확인해 보려면 실행 전 `$env:POC_CLOSE_MODE = 'destroy'` 지정).
  - 다른 터미널 또는 브라우저 주소창에서 아래 알림 URL을 호출한다.
    ```powershell
    Invoke-RestMethod "http://127.0.0.1:8787/notify?title=hello&id=n1"
    ```
  - 메인 창이 닫혀 있는 상태에서 백그라운드 SSE로 알림 팝업이 뜨는지 확인한다.

#### (5) 알림 창 확인 (`G-2a`~`G-2d`)
- **`G-2a` 위치 및 항상 위**:
  - 브라우저나 메모장 등 다른 앱 창을 **최대화**한 상태에서 위 `/notify` URL을 호출한다.
  - 360×120 무테 팝업이 **주 모니터 작업 영역 우하단(여백 16px)**에, 최대화된 창 위로(**항상 위**) 표시되며 작업 표시줄에는 별도 창 버튼이 생기지 않는지 확인한다. (다중 모니터나 배율 125%/150% 환경이면 위치 어긋남 여부도 메모에 적는다.)
- **`G-2b` 포커스 미탈취**:
  - 메모장 등에 커서를 두고 **글자를 계속 타이핑하는 도중** 다른 터미널에서 `/notify`를 호출한다.
  - 팝업이 떠도 타이핑이 끊기거나 포커스가 팝업으로 넘어가지 않는지 확인한다.
- **`G-2c` 알림 소리**:
  - 스피커·시스템 볼륨을 켠 상태에서 알림을 띄운다.
  - Web Audio 2음(880Hz → 1320Hz) 알림음이 실제로 들리는지 확인하고, 팝업 하단에 표시되는 **`소리 played`** 또는 **`소리 blocked (...)`** 문구를 메모에 적는다(`POC_RESULTS.md` F-5 확인).
- **`G-2d` 팝업 클릭 → 해당 화면 이동**:
  - `id=n1`로 띄운 팝업 본문(`×` 버튼 제외)을 클릭한다(기본 표시 시간 8초, 더 길게 보려면 `&ttlMs=20000` 추가).
  - 팝업이 닫히고 메인 창이 열리며, 상단 경로가 **`/notifications/n1`**, 본문에 **`알림 상세: n1`**이 표시되는지 확인한다.

### 4.4 선택 확인 항목 (`G-3`, `G-4`, `G-5`) 및 결과 합산 (`measure.ps1 report`)

시간이 허락하면 `checklist.md`의 나머지 항목도 함께 확인한다.

- **`G-3` 시스템 브라우저 로그인 및 OS 보안 저장소 (`G-3a`~`G-3c`)**:
  - 모의 서버 실행 상태에서 앱의 **로그인** 탭 → **브라우저로 로그인** → 기본 브라우저에서 모의 로그인 페이지의 **승인** 클릭 → 앱으로 복귀해 `refresh token 저장: 있음` 확인(`G-3a`).
  - **토큰 갱신** 클릭해 회전 성공 로그 확인(`G-3b`).
  - **상태** 탭의 보안 저장소 표시 확인(`G-3c`): Electron은 `dpapi` (`%APPDATA%\project-b-poc-electron\refresh-token.bin` DPAPI 암호화 파일), Tauri는 `windows-credential-manager` (Windows 자격 증명 관리자의 `dev.teamjegl.projectb.poc` 항목).
- **`G-4` 외부 프로세스 실행·감지 (`G-4a`, `G-4b`) — 단독 실행 시 `POC_ROOT` 필수**:
  - `measure.ps1`은 `$env:POC_ROOT`를 자동 설정하지만, **다운로드한 패키지를 단독으로 직접 실행할 때**는 Tauri의 기본 경로가 CI 빌드 머신 경로(`CARGO_MANIFEST_DIR/../..`)를, Electron의 기본 경로가 패키징된 `app.asar` 내부를 가리켜 **더미 실행(`dummy\poc-dummy-app.mjs`)이 파일을 찾지 못한다**.
  - 따라서 `G-4a`를 단독 실행으로 시험하려면 앱 실행 전 PowerShell에서 `POC_ROOT`를 저장소의 `poc\project-b` 절대 경로로 설정해야 한다.
    ```powershell
    $env:POC_ROOT = (Resolve-Path "C:\path\to\ai-team\poc\project-b").Path
    & "$env:LOCALAPPDATA\poc-tauri\poc-tauri.exe"
    ```
  - `G-4a`: 앱의 **프로세스** 탭 → **더미 실행**(8초) → 시작·종료(`code 0`) 로그 확인.
  - `G-4b`: **런처 밖 프로세스 감시 켜기** 클릭 후 별도 터미널(`poc\project-b`)에서 `node dummy\poc-dummy-app.mjs 15` 실행 → `(런처 밖에서 실행)` 감지 및 종료 시 사라짐 로그 확인.
- **`G-5` 창별 권한 대조 (`G-5v`)**:
  - `measure.ps1 run` 1회차 끝에 자동 실행되어 `result.json`에 기록된다. 측정 중 G-5 팝업이 화면에 떴다가 `/notifications/g5-popup`으로 이동하는지 확인해 `G-5v`에 적는다(단독 실행 시 상태 화면의 **G-5 권한 대조 실행** 버튼으로도 재현 가능).
- **참고 — M-2 자동 업데이트**:
  - 이번 GitHub Actions 산출물은 무서명 단독 테스트 패키지(Tauri는 updater 오버레이 미포함, Electron은 Portable ZIP)이므로, 앱 내 "업데이트 확인"은 Tauri에서 `updater 미구성`을 반환한다. M-2 자동 업데이트까지 시험하려면 `poc/project-b/README.md` 5장의 `measure.ps1 update` 절차(로컬 빌드 필요)를 별도로 수행한다.

#### 결과 합산 (`measure.ps1 report`)
`$out\checklist.md`의 각 행 "결과" 칸(`통과` / `실패` / `해당 없음`)과 "메모" 칸을 저장한 뒤, 아래 명령으로 `result.json`과 `result.md`에 합친다.

```powershell
powershell -ExecutionPolicy Bypass -File measure\measure.ps1 report -OutDir $out
```

---

## 5. 제거 및 정리 방법

측정이 끝나면 아래 순서대로 두 앱과 테스트 데이터를 깨끗하게 제거한다. (모의 서버 토큰은 실행 중 메모리에만 존재하는 임시값이므로 실제 계정 정리는 필요 없다.)

### 5.1 Tauri 2 제거

1. **앱 종료**: 작업 표시줄 트레이의 `Project-B PoC (Tauri)` 아이콘을 우클릭해 **종료**한다(작업 관리자에서 `poc-tauri.exe`가 내려갔는지 확인).
2. **프로그램 제거**:
   - Windows **설정 → 앱 → 설치된 앱**에서 `poc-tauri`를 찾아 **제거**하거나,
   - PowerShell에서 제거기를 직접 실행한다.
     ```powershell
     & "$env:LOCALAPPDATA\poc-tauri\uninstall.exe"
     ```
   - 제거 후 빈 폴더가 남아 있으면 삭제한다:
     ```powershell
     Remove-Item -Recurse -Force "$env:LOCALAPPDATA\poc-tauri" -ErrorAction SilentlyContinue
     ```
3. **Windows 자격 증명 정리 (G-3 로그인 시험을 한 경우)**:
   - 앱 제거 전에 로그인 탭의 **저장 토큰 삭제**를 눌렀거나,
   - **제어판 → 사용자 계정 → 자격 증명 관리자 → Windows 자격 증명 → 일반 자격 증명**에서 **`dev.teamjegl.projectb.poc`** (사용자 이름 `refresh-token`) 항목을 찾아 **제거**한다.
   - PowerShell 확인 명령: `cmdkey /list | Select-String "projectb"`

### 5.2 Electron Portable 제거

1. **앱 종료**: 작업 표시줄 트레이의 `Project-B PoC (Electron)` 아이콘을 우클릭해 **종료**한다(작업 관리자에서 `poc-electron.exe`가 모두 내려갔는지 확인).
2. **압축 해제 폴더 삭제**:
   ```powershell
   Remove-Item -Recurse -Force "$HOME\project-b-poc-electron" -ErrorAction SilentlyContinue
   ```
3. **사용자 데이터 및 DPAPI 토큰 폴더 삭제**:
   ```powershell
   Remove-Item -Recurse -Force "$env:APPDATA\project-b-poc-electron" -ErrorAction SilentlyContinue
   ```

### 5.3 다운로드·임시 결과 정리 (선택)
- 결과 회신(6절)을 마친 뒤 내려받은 설치 파일·ZIP 폴더(`$HOME\Downloads\project-b-poc`)와 로컬 측정 결과 폴더(`poc\project-b\results\`)를 필요에 따라 삭제한다.

---

## 6. 결과 기록 양식

`measure.ps1 run`·`report`를 실행했다면 결과 디렉터리를 압축해 그대로 보내고, 아래 양식을 복사해 채워 함께 회신한다. (`measure.ps1` 없이 수동으로만 측정한 경우에도 아래 양식만 채워 회신할 수 있다.)

### 회신 방법
1. 결과 디렉터리 압축(모의 데이터·앱 로그 포함, 실제 비밀값 없음):
   ```powershell
   Compress-Archive -Path $out -DestinationPath "$out.zip" -Force
   ```
2. 다음 중 하나로 전달한다.
   - `Team-JEGL/ai-team` **PR #46** 댓글에 아래 양식(또는 `$out\result.md`)을 붙이고 `$out.zip` 첨부
   - 또는 작업 채팅에 아래 양식과 `$out\result.json`, `$out\checklist.md` 전달
3. 전달된 수치는 `docs/project-b/POC_RESULTS.md` 3장 표에 반영한다.

### 복사해 채우는 Markdown 양식

````markdown
## Project-B Windows 테스트 결과 보고

### 1. 측정 환경
- 측정 일시: YYYY-MM-DD HH:MM (KST)
- Windows 버전 / 빌드: (예: Windows 11 Pro 24H2, Build 26100.xxxx, x64)
- CPU / RAM: (예: Intel / AMD ..., XX GB)
- 디스플레이 / 배율: (예: 2560×1440 125%, 단일/다중 모니터)
- WebView2 Runtime 버전:
- Node.js / PowerShell 버전:
- 실행 방식 및 옵션: (예: `measure.ps1 run -Runs 3 -Settle 10 -SampleSecs 20` / 수동 측정)
- 측정 중 다른 앱 상태: (예: 전원 연결, 다른 앱 종료)

### 2. 패키지 무결성(SHA-256) 및 설치 크기
| 항목 | 파일 / 경로 | 크기 (Bytes / MiB) | SHA-256 일치 여부 | 비고 |
|---|---|---:|---|---|
| Tauri NSIS 설치 파일 | `poc-tauri_0.1.0_x64-setup.exe` | | 일치 / 불일치 | |
| Tauri 설치 폴더 | `%LOCALAPPDATA%\poc-tauri` | | — | |
| Electron Portable ZIP | `poc-electron-0.1.0-win32-x64-portable.zip` | | 일치 / 불일치 | |
| Electron 압축 해제 폴더 | `poc-electron-win32-x64\` | | — | |

### 3. M-1 시작 시간 및 5개 상태 메모리·CPU (3회 중앙값)
| 스택 | 상태 | 기동(ms) | WorkingSet64 평균(MiB) | WorkingSet64 최대(MiB) | Private bytes 평균(MiB) | CPU %(코어1=100%) | 프로세스 수 | 렌더러 수 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Tauri | `main_idle` (메인 창) | | | | | | | |
| Tauri | `tray_hidden` (숨김) | — | | | | | | |
| Tauri | `popup_hidden` (팝업·숨김) | — | | | | | | |
| Tauri | `tray_destroyed` (파괴) | — | | | | | | |
| Tauri | `popup_destroyed` (팝업·파괴) | — | | | | | | |
| Electron | `main_idle` (메인 창) | | | | | | | |
| Electron | `tray_hidden` (숨김) | — | | | | | | |
| Electron | `popup_hidden` (팝업·숨김) | — | | | | | | |
| Electron | `tray_destroyed` (파괴) | — | | | | | | |
| Electron | `popup_destroyed` (팝업·파괴) | — | | | | | | |

### 4. 트레이 · 알림 창 · SmartScreen · 기능 체크리스트
| ID | 항목 | Electron (통과/실패/미실시) | Tauri (통과/실패/미실시) | 관찰 메모 (경고 문구, 소리 표시 등) |
|---|---|---|---|---|
| P-1 | 설치/압축해제 및 실행 | | | |
| M-2w | SmartScreen 경고 문구 및 우회 | | | |
| G-1a | 트레이 아이콘 표시·메뉴 3종·좌클릭 | | | |
| G-1b | 메인 창 `X` 닫기 후 SSE 알림 수신 | | | |
| G-2a | 팝업 우하단 위치·항상 위·작업표시줄 제외 | | | |
| G-2b | 팝업 표시 중 입력 포커스 미탈취 | | | |
| G-2c | 알림 소리 실제 재생 (`played`/`blocked`) | | | |
| G-2d | 팝업 클릭 → 메인 창 `/notifications/n1` 이동 | | | |
| G-3a | (선택) 브라우저 PKCE 로그인·복귀 | | | |
| G-3b | (선택) 토큰 갱신(회전) | | | |
| G-3c | (선택) OS 보안 저장소(DPAPI / 자격증명관리자) | | | |
| G-4a | (선택) 더미 실행·종료 감지 (`POC_ROOT` 설정) | | | |
| G-4b | (선택) 런처 밖 프로세스 감지 | | | |
| G-5v | (선택) G-5 권한 대조 팝업 표시·이동 | | | |

### 5. 제거 확인 및 특이사항
- Tauri 제거 및 `dev.teamjegl.projectb.poc` 정리: (완료 / 미실시 / 메모)
- Electron 폴더 및 `%APPDATA%\project-b-poc-electron` 정리: (완료 / 미실시 / 메모)
- 특이사항 / 오류 로그 / 첨부 파일(`result.json`, `result.md`, `checklist.md`, zip):
````

---

## 7. 검증 상태 구분 (빌드/단위 테스트 vs Windows 데스크톱 실실행)

**CI 빌드 성공이나 비-GUI 단위 테스트 통과는 Windows 데스크톱에서의 설치·실행 검증을 의미하지 않는다.** 아래 표에서 현재 확인된 범위와 아직 확인되지 않은(`미검증`) 항목을 명확히 구분한다.

### 7.1 빌드 성공 / 비-GUI 단위 테스트 (Windows 데스크톱 GUI 실행 아님)

| 구분 | 대상 | 확인 내용 | 상태 |
|---|---|---|---|
| 선행 검증 (MN56 Linux, `POC_RESULTS.md`) | Electron 비-GUI 테스트 | `npm --prefix poc/project-b/electron test` (20/20) | 검증 완료 (Linux) |
| 선행 검증 (MN56 Linux, `POC_RESULTS.md`) | 결과 집계 테스트 | `node --test poc/project-b/measure/test/` (4/4) | 검증 완료 (Linux) |
| 선행 검증 (MN56 Linux, `POC_RESULTS.md`) | Tauri 코어 테스트 | `cargo test -p poc-core` (6/6) | 검증 완료 (Linux) |
| 선행 검증 (MN56 Linux, `POC_RESULTS.md`) | 교차 타입 검사 | `cargo check -p poc-tauri --target x86_64-pc-windows-msvc` (경고 0, 링크 없음) | 정적 검사만 완료 |
| 선행 검증 (MN56 Linux, `POC_RESULTS.md`) | `measure.ps1` 구문 | PowerShell 7.7.1 구문 분석 오류 0 (**실행은 미검증**) | 구문만 확인 |
| Windows CI (`.github/workflows/project-b-windows-poc.yml`, [run 49137787244](https://github.com/Team-JEGL/ai-team/actions/runs/49137787244), 수동 실행) | `windows-latest` 빌드 + 비-GUI 테스트 | Tauri NSIS·Electron Portable ZIP 패키징, SHA-256 생성, Electron `npm test` 22/22 / `measure/test` 4/4 / `cargo test -p poc-core` 6/6 | **빌드 성공 (2026-12-13)** — 빌드와 단위 테스트까지만 확인. GUI 실행 아님 |
| Windows CI에서 찾아 고친 점 | `node --test <디렉터리>` 인자, G-4 `listByMarker` | Windows Node 24에서 디렉터리 인자가 `MODULE_NOT_FOUND`로 실패해 테스트 파일을 직접 지정했다(run 49081740599). G-4 조회용 `powershell.exe`가 자기 명령줄의 marker에 걸려 가짜 pid가 잡히던 문제는 `$PID`를 제외해 고쳤고, 조회 프로세스 pid가 결과에 없다는 단언을 추가했다(run 49081909776). Windows에서는 PowerShell·CIM 조회가 3~5초 걸려 4초짜리 더미가 먼저 끝나는 경우가 있어, 감지 테스트는 더미를 길게 띄운 뒤 직접 끝내도록 나눴다(run 49107912481). | 수정 후 CI 통과 |

### 7.2 미검증 항목 (Windows 데스크톱 직접 설치·실행 필요)

아래 Windows 실행 항목은 모두 **미검증**이며, 사용자가 실제 Windows 10/11 x64 데스크톱에서 직접 설치·실행·측정해야 확정된다.

| 항목 | 세부 내용 | 현재 상태 |
|---|---|---|
| 설치 및 압축 해제 (`P-1`) | Tauri NSIS(`poc-tauri_0.1.0_x64-setup.exe`) 설치·실행, Electron Portable ZIP 압축 해제·실행 | **미검증** |
| SmartScreen 경고 (`M-2w`) | 무서명 패키지 실행 시 실제 SmartScreen 경고 문구 및 우회 흐름 | **미검증** |
| 설치 후 디스크 크기 | `%LOCALAPPDATA%\poc-tauri` 및 `poc-electron-win32-x64` 실제 디스크 점유 크기 | **미검증** |
| `measure.ps1 run` 실환경 실행 | Windows PowerShell 5.1/7에서 모의 서버 기동·프로세스 트리 수집·보고 생성 종단 실행 | **미검증** |
| 시작 시간 (`startup_ms`, M-1) | Windows 실환경 앱 기동 → 메인 창 첫 렌더 시간 | **미검증** |
| 메모리·CPU (M-1, 5개 상태) | `main_idle`, `tray_hidden`, `popup_hidden`, `tray_destroyed`(렌더러 0 확인), `popup_destroyed`의 WorkingSet64·Private bytes·CPU % | **미검증** |
| 트레이 (`G-1a`, `G-1b`) | Windows 작업 표시줄 트레이 표시·우클릭 메뉴 3종·좌클릭·창 닫힘 후 SSE 알림 수신 | **미검증** |
| 알림 창 (`G-2a`~`G-2d`) | 우하단 위치·항상 위·포커스 미탈취·Web Audio 알림 소리(`played`/`blocked`)·클릭 시 `/notifications/<id>` 이동 | **미검증** |
| OAuth 로그인·보안 저장소 (`G-3a`~`G-3c`) | Windows 기본 브라우저 PKCE 로그인 복귀, DPAPI / Windows 자격 증명 관리자(`dev.teamjegl.projectb.poc`) 저장·갱신 | **미검증** |
| 외부 프로세스 (`G-4a`, `G-4b`) | Windows에서 `poc-dummy-app.mjs` 실행·종료·런처 밖 프로세스 감시 | **미검증** |
| 창별 IPC 권한 GUI 대조 (`G-5`, `G-5v`) | Windows 실환경 메인 창 허용 ↔ 팝업 거부 ↔ 클릭 이동 | **미검증** |
| 제거 및 잔여 정리 | Tauri 제거기·자격 증명 삭제, Electron 폴더·`%APPDATA%\project-b-poc-electron` 삭제 | **미검증** |
