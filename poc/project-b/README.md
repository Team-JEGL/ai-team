# Project-B 데스크톱 셸 PoC (Tauri 2 · Electron) — 측정 패키지

> **PoC 코드다. main에 병합하지 않는다.** 결정 근거를 모으는 용도이며 운영 코드로 옮기지 않는다. 이 결과만으로 기술 스택을 정하지 않는다(TECH_STACK_COMPARISON.md 9장 사용자 결정).
> 기준: `docs/project-b/TECH_STACK_COMPARISON.md` 3.9·8장(G-1~G-5, M-1, M-2), PR #47 계약 초안(PKCE S256, 127.0.0.1 루프백). 결과 정리: `docs/project-b/POC_RESULTS.md`.

이 문서 하나만 따라 하면 된다. 0장에서 무엇을 재는지 보고, 1~6장을 순서대로 실행한 뒤, 7장 방법으로 결과를 보낸다.

## 0. 무엇을 재나

두 스택 모두 같은 UI(`ui/`), 같은 명령 이름, 같은 모의 서버, 같은 스크립트로 잰다.

| 항목 | 기준 | 어떻게 | 자동/사람 |
|---|---|---|---|
| Windows·macOS·Linux 빌드 | RQ-1 | `measure build`: 빌드 성공 여부와 시간 | 자동 |
| 설치 파일 크기 | — | `measure build`: Tauri NSIS·MSI / dmg·app / deb·rpm·AppImage, Electron Squirrel Setup.exe(Windows)·zip | 자동 |
| 앱 시작 시간 | M-1 | 실행 직전 시각 → 메인 창 UI가 처음 그려진 시각(모의 서버 시계) | 자동 |
| 메인 창 RAM·CPU | M-1 ① | `main_idle` 상태 | 자동 |
| 트레이 상주 RAM·CPU: **숨김** | M-1 ③ | `tray_hidden`: 메인 창 숨김, 렌더러·웹뷰 유지 | 자동 |
| 트레이 상주 RAM·CPU: **파괴** | M-1 ④ | `tray_destroyed`: 모든 창 파괴. 렌더러·웹뷰 프로세스 수가 0인지 프로세스 목록으로 확인 | 자동 |
| 팝업 표시 RAM·CPU | M-1 ② | `popup_hidden`, `popup_destroyed` | 자동 |
| 창 닫은 뒤 백그라운드 SSE 수신 | G-1 | 숨김·파괴 두 상태에서 SSE 알림 → 팝업이 실제로 그려졌는지(팝업이 모의 서버에 보고) | 자동 |
| 별도 알림 팝업 창: 위치·항상 위·포커스 | G-2 | 체크리스트 G-2a·G-2b | **사람** |
| 알림 소리 | G-2 | 체크리스트 G-2c(팝업에 played/blocked도 표시) | **사람** |
| 알림 클릭 → 해당 화면 이동 | G-2 | 자동(G-5 ③ 경로 보고) + 체크리스트 G-2d(직접 클릭) | 자동+사람 |
| 외부 프로그램 실행·종료 감지(Unity 대리) | G-4 | 체크리스트 G-4a·G-4b, 단위 테스트 | 사람+테스트 |
| OAuth PKCE(S256, 127.0.0.1 루프백) 로그인, OS 보안 저장소 | G-3 | 체크리스트 G-3a~c, 단위 테스트(모의 인가 서버) | 사람+테스트 |
| 창별 권한·IPC 보안 | G-5 | `measure run` 1회차 끝: 메인 창에서 토큰 조회·게임(더미) 실행·창 생성 **성공** ↔ 팝업에서 같은 명령 **권한 오류** ↔ 팝업 클릭 이동 **성공** | 자동 |
| 자동 업데이트 | M-2 | `measure update`: 로컬 HTTPS 피드(기본). HTTP 루프백은 PoC 전용 설정 | 자동(+OS 경고는 사람) |

결과는 `results/<호스트>-<시각>/` 한 곳에 모인다.
- `result.json`: 모든 결과를 담은 **하나의 JSON**(회신용)
- `result.md`: 같은 내용의 **표**
- `checklist.md`: 사람이 채우는 체크리스트(채운 뒤 `report`를 다시 돌리면 JSON·표에 합쳐짐)
- `raw.ndjson`(원자료), `build.log`, `app-*.log`, `mock-*.log`

## 1. 준비 (한 번만)

### 1.1 공통 도구

| 도구 | 버전 | 확인 명령 |
|---|---|---|
| Git | 아무 최신 버전(Windows는 **Git for Windows**: openssl 포함) | `git --version` |
| Node.js | **20 이상**(작성 환경 26.14.0) | `node -v` |
| Rust | **stable**(rustup, 작성 환경 1.100.1) | `rustc -V` |
| curl | OS 기본 | `curl --version` |

### 1.2 OS별 추가 도구

| OS | 설치할 것 | 비고 |
|---|---|---|
| Windows 10/11 | Visual Studio Build Tools의 "C++를 사용한 데스크톱 개발", WebView2 런타임(Windows 11 기본 포함) | PowerShell 5.1 이상. 관리자 권한 불필요 |
| macOS 12+ | `xcode-select --install` | 측정 중에는 Safari 등 WebKit 앱을 닫는다 |
| Ubuntu/Debian | `sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev build-essential curl file zip` | GNOME은 트레이 표시에 AppIndicator 확장이 필요. Linux는 X11·Wayland 세션에서 각각 한 번씩 |

### 1.3 코드 받기

```bash
git clone git@github.com:Team-JEGL/ai-team.git
cd ai-team
git checkout cez/b8ea2f14      # 이 PoC 브랜치(PR #46, 병합하지 않음)
cd poc/project-b
```

> `NODE_ENV=production`이나 npm `omit=dev` 설정이 있어도 스크립트가 `--include=dev`로 설치한다. npm 설정 때문에 Electron 바이너리가 안 받아지면 스크립트가 `install.js`를 직접 실행한다.
> Rust 빌드는 동시 작업 2개로 제한한다(`BUILD_JOBS`/`-BuildJobs`로 변경). 다른 큰 빌드와 동시에 돌리지 않는다.

## 2. 빌드와 설치 파일 크기 (`build`)

| OS | 명령 | 예상 시간 |
|---|---|---|
| Windows | `powershell -ExecutionPolicy Bypass -File measure\measure.ps1 build` | 첫 빌드 5~15분 |
| macOS·Linux | `./measure/measure.sh build` | 첫 빌드 5~15분 |

끝나면 화면에 결과 디렉터리가 나온다. 이후 단계는 **같은 디렉터리에 이어서** 쌓는다.

```bash
export OUTDIR=$PWD/results/<방금 나온 디렉터리 이름>          # macOS·Linux
```
```powershell
$out = "results\<방금 나온 디렉터리 이름>"                    # Windows: 이후 명령에 -OutDir $out
```

## 3. 실행 측정 (`run`)

준비: 전원 연결, 다른 무거운 앱 종료, 화면 잠금·절전 해제. **측정 중에는 마우스·키보드를 건드리지 않는다**(약 15분: 3회 × 2스택 × 5상태 × 30초).

| OS | 명령 |
|---|---|
| Windows | `powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run -OutDir $out` |
| macOS | `./measure/measure.sh run` |
| Linux X11 | `./measure/measure.sh run` (X11 세션에 로그인해서) |
| Linux Wayland | `./measure/measure.sh run` (Wayland 세션에 로그인해서). XWayland 비교가 필요하면 `EXTRA_APP_ARGS=--ozone-platform=x11 STACKS=electron ./measure/measure.sh run`, `GDK_BACKEND=x11 STACKS=tauri ./measure/measure.sh run` |

> Ubuntu 23.10+에서 패키징된 Electron이 sandbox 오류로 바로 종료되면(AppArmor의 비특권 user namespace 제한) PoC 측정에 한해 `EXTRA_APP_ARGS=--no-sandbox`로 다시 실행하고 회신에 적는다. 운영 배포는 AppArmor 프로필이나 deb/snap 패키징으로 풀어야 한다.

앱 1회 실행마다 아래 순서로 진행한다. 상태 전환은 모의 서버의 SSE 제어 이벤트로 보내므로 실제 기능과 같은 경로를 탄다.

1. `main_idle`: 메인 창이 열린 유휴 상태. `SETTLE`초 기다린 뒤 `SAMPLE_SECS`초 동안 표본 수집
2. `tray_hidden`: `hide-main` → 창 숨김(렌더러·웹뷰 유지)
3. `popup_hidden`: 숨김 상태에서 `/notify` SSE 알림 → 팝업이 그려졌는지 확인(G-1 ①) 후 표본 수집
4. `tray_destroyed`: `destroy-main` → 모든 창 파괴, 렌더러·웹뷰 프로세스 수 기록(0이어야 함)
5. `popup_destroyed`: 파괴 상태에서 SSE 알림 → 팝업 창을 새로 만들어 그렸는지 확인(G-1 ②) 후 표본 수집
6. 1회차만: G-5 대조. 메인 창 `/g5` 화면이 민감 명령 3개를 부르고 → 셸이 G-5 팝업을 띄우고 → 팝업이 같은 명령을 IPC로 직접 보내 거부를 확인하고 → 팝업 클릭 동작으로 메인 창 `/notifications/g5-popup`으로 이동

- RAM: 앱 프로세스 트리 합계(Electron helper·렌더러, WebView2, WebKitWebProcess 포함. macOS는 실행 뒤 새로 생긴 `com.apple.WebKit.*` 포함). RSS 합계는 공유 페이지를 중복으로 세므로 Linux는 PSS, Windows는 Private bytes를 같이 남긴다.
- CPU: 구간 동안 누적 CPU 시간 증가분 ÷ 경과 시간, **코어 1개 = 100%**.
- 조절: `RUNS`(기본 3), `SETTLE`(10), `SAMPLE_SECS`(20), `INTERVAL`(1), `STACKS`, `ELECTRON_BIN`, `TAURI_BIN`. Windows는 `-Runs`, `-Settle`, `-SampleSecs`, `-Interval`, `-Stacks`, `-ElectronBin`, `-TauriBin`.
- 메인 창 닫기 버튼 동작은 기본 "숨김"이다. 파괴로 바꿔 보려면 앱 실행 시 `POC_CLOSE_MODE=destroy`.

## 4. 사람이 확인하는 항목 (`checklist.md`)

결과 디렉터리의 `checklist.md`를 연다. 표의 각 행을 직접 해 보고 "결과" 칸에 `통과`/`실패`/`해당 없음`, "메모" 칸에 관찰 내용을 쓴다. 소리, 팝업 위치·포커스, 클릭 이동, 트레이 메뉴, 브라우저 로그인, OS 보안 저장소, 외부 프로그램 감지, 무서명 경고가 들어 있다.

앱 실행 방법(모의 서버 먼저: `node mock-server/server.mjs`):
- Electron: `electron/out/poc-electron-<플랫폼>-<아키텍처>/poc-electron[.exe]` (macOS는 `poc-electron.app`)
- Tauri: `tauri/target/release/poc-tauri[.exe]` (macOS는 `tauri/target/release/bundle/macos/poc-tauri.app`)
- 알림 보내기: `curl "http://127.0.0.1:8787/notify?title=hello&id=n1"` (브라우저 주소창도 됨)

다 채운 뒤 JSON·표에 합친다.

```bash
./measure/measure.sh report "$OUTDIR"                                   # macOS·Linux
```
```powershell
powershell -ExecutionPolicy Bypass -File measure\measure.ps1 report -OutDir $out   # Windows
```

## 5. 자동 업데이트 (`update`, M-2)

3.9의 OS별 범위를 따른다. **OS 코드 서명과 유료 인증서는 쓰지 않는다.** Tauri 업데이트 서명 키는 무료 키(`tauri signer generate`)이며 `results/keys/`에 만들어지고 커밋되지 않는다.

| 스택 | OS | 이 스크립트가 하는 것 | 합격 |
|---|---|---|---|
| Tauri | Windows | 0.1.0 NSIS 설치(현재 사용자, `/S`) → 앱 실행 → 0.1.1 확인·다운로드·적용 | 0.1.1로 다시 뜸 |
| Tauri | Linux | 0.1.0 AppImage 실행 → 0.1.1 AppImage로 적용 | 0.1.1로 다시 뜸 |
| Tauri | macOS | 0.1.0 `.app` 실행 → `.app.tar.gz` 적용 **시도** | 시도와 결과·실패 원인 기록 |
| Electron | Windows | Squirrel.Windows 0.1.0 Setup.exe 설치 → 정적 피드(RELEASES·nupkg)로 0.1.1 적용 | 0.1.1로 다시 뜸 |
| Electron | macOS | autoUpdater는 **실행하지 않음**(서명 필수). 정적 피드 `releases.json`·zip 점검 | `metadata-ok` |
| Electron | Linux | 내장 경로 없음 기록 | `unsupported` 기록 |

### 5.1 로컬 HTTPS 피드 준비(기본 경로)

1. 인증서를 만든다(이 기기 전용, 30일, 127.0.0.1·::1·localhost로만 쓸 수 있게 이름 제약을 건 로컬 CA. CA 개인 키는 발급 직후 지운다).
   ```bash
   node measure/make-cert.mjs        # → results/tls/poc-local-ca.crt, server.crt, server.key
   ```
2. 로컬 CA를 **현재 사용자**만 신뢰하게 등록한다(관리자 권한 불필요).
   - Windows: `certutil -user -addstore Root results\tls\poc-local-ca.crt` (확인 창에서 "예")
   - macOS: `security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db results/tls/poc-local-ca.crt`
   - Linux: 등록하지 않는다. 스크립트가 앱 프로세스에만 `SSL_CERT_FILE=results/tls/ca-bundle-with-poc.crt`를 준다.
3. 측정이 끝나면 **해제한다**(7장 뒤 "정리").

### 5.2 실행

| OS | 명령 | 예상 시간 |
|---|---|---|
| Windows | `powershell -ExecutionPolicy Bypass -File measure\measure.ps1 update -OutDir $out` | 15~30분(Tauri 2회·Electron 2회 빌드) |
| macOS·Linux | `./measure/measure.sh update` | 10~20분 |

- 실행 중 모의 서버를 따로 띄워 두지 않는다(스크립트가 피드·HTTPS를 갖춘 서버를 직접 띄운다).
- Windows에서 SmartScreen이나 "알 수 없는 게시자" 창이 뜨면 **추가 정보 → 실행**으로 진행하고, 문구를 체크리스트 M-2w에 적는다. macOS Gatekeeper 경고도 같다.
- **HTTP 루프백(PoC 전용, 선택)**: `UPDATE_TRANSPORT=http-poc ./measure/measure.sh update` / `-UpdateTransport http-poc`. Tauri는 PoC 전용 오버레이에만 `dangerousInsecureTransportProtocol: true`를 넣는다(`tauri.conf.json`에는 없음). Electron은 `setFeedURL` 실험 경로다. 결과에 전송 방식이 함께 기록된다.

## 6. 개발 검증 (디스플레이 없이 가능)

```bash
npm --prefix electron test                 # 20건: PKCE·SSE·프로세스 + G-5 발신자 검증, M-2 메타데이터, 피드·로컬 HTTPS
node --test measure/test/report.test.mjs             # 4건: 결과 묶기(G-5 판정, 체크리스트, 중앙값)
(cd tauri && cargo test -p poc-core)       # 6건(node 필요)
(cd tauri && cargo check -p poc-tauri)     # Linux는 1.2의 dev 패키지 필요
STACKS=electron RUNS=1 SETTLE=1 SAMPLE_SECS=2 ELECTRON_BIN=$PWD/measure/test/fake-app.sh ./measure/measure.sh run   # 스크립트 흐름 점검(가짜 앱)
```

## 7. 결과 회신

1. 결과 디렉터리를 묶는다(앱 로그 포함, 토큰·비밀값 없음).
   - Windows: `Compress-Archive $out "$out.zip"`
   - macOS·Linux: `cd results && zip -r <디렉터리>.zip <디렉터리>`
2. 다음 중 하나로 보낸다.
   - ai-team 저장소 PR #46에 댓글로 `result.md` 내용을 붙이고 zip을 첨부한다.
   - 또는 Cezar 작업 채팅에 `result.json`과 `checklist.md`를 첨부한다.
3. 함께 적을 것: OS·세션(X11/Wayland), `--no-sandbox`나 `http-poc`처럼 기본값과 다르게 실행한 옵션, 측정 중 다른 앱 상태.

에이전트가 받은 결과로 `docs/project-b/POC_RESULTS.md` 3장 표를 채운다.

### 정리

- 로컬 CA 해제: Windows `certutil -user -delstore Root "Project-B PoC Local CA (127.0.0.1 only)"`, macOS `security delete-certificate -c "Project-B PoC Local CA (127.0.0.1 only)" ~/Library/Keychains/login.keychain-db`
- 업데이트 시험으로 설치된 앱 제거: Windows "설정 → 앱"에서 `poc-tauri`, `project_b_poc_electron` 제거
- 저장된 토큰 삭제: 앱의 "저장 토큰 삭제" 버튼. 또는 Electron `userData/refresh-token.bin`, Tauri 키링 항목 `dev.teamjegl.projectb.poc / refresh-token`
- 모의 서버의 토큰은 실행 중 메모리에만 있는 무작위 값이다. 실제 계정·비밀값을 쓰지 않는다.

## 부록. 구조와 구현 위치

```
poc/project-b/
  ui/            공유 React+Vite UI(기능 확인용 최소 화면). #/, #/notifications/:id, #/login, #/processes, #/g5, #/popup
  electron/      Electron 셸: src/main.mjs, ipc-policy.mjs(G-5), updater.mjs(M-2), preload.cjs(메인), preload-popup.cjs(팝업 최소 API)
  tauri/         Tauri 2 셸: poc-core(GUI 무관 로직+테스트), src-tauri(앱). capabilities/main.json·popup.json, build.rs(AppManifest::commands)
  mock-server/   모의 OIDC 인가 서버(PKCE S256, 127.0.0.1·[::1] 루프백만, localhost 거부) + SSE + 측정 보고 + 정적 업데이트 피드(HTTP/HTTPS)
  dummy/         G-4 더미 실행 파일
  measure/       measure.sh·measure.ps1, report.mjs(JSON·표), mockq.mjs, update-prep.mjs, make-cert.mjs, CHECKLIST.md, test/
```

| 기준 | Electron | Tauri |
|---|---|---|
| G-1 트레이·창 닫힘 SSE | 메인 프로세스 SSE(`sse.mjs`), 닫기=숨김, `destroy-main`=모든 창 파괴 | Rust 코어 SSE(`poc-core/src/sse.rs`), `CloseRequested`에서 숨김, `destroy-main` |
| G-2 팝업 | 360×120 무테·항상 위·포커스 없음·작업 표시줄 제외, Web Audio | 같음 |
| G-3 로그인 | `oidc.mjs` + `safeStorage` | `poc-core/src/oidc.rs` + `keyring` |
| G-4 외부 프로세스 | `procwatch.mjs` | `poc-core/src/procs.rs` |
| G-5 창별 권한 | `ipcMain` 처리기에서 발신 `webContents`·프레임 출처(file://…/renderer/index.html)·메인 프레임 검사, 팝업은 5개 명령만. 팝업 preload 분리 | 모든 앱 명령을 `AppManifest::commands`로 등록, `main` 창 capability는 전체, `popup-*`는 5개 명령만. 이벤트도 메인 창에만 전송 |
| M-2 업데이트 | Windows Squirrel.Windows(`electron-winstaller`), macOS 메타데이터 점검, Linux 없음 | `tauri-plugin-updater`. 업데이트 설정은 측정용 오버레이(`tauri build --config`)에만 있다 |
