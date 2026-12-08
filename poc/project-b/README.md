# Project-B 데스크톱 셸 PoC (Tauri 2 · Electron)

> **PoC 코드다. main에 병합하지 않는다.** 결정 근거 수집용이며 운영 코드로 옮기지 않는다.
> 기준: `docs/project-b/TECH_STACK_COMPARISON.md` 8장(G-1~G-4, M-1). 결과: `docs/project-b/POC_RESULTS.md`.

같은 React+Vite UI(`ui/`)를 두 셸이 공유한다. 셸마다 같은 명령 이름과 이벤트 모양을 쓰므로 UI 코드는 `ui/src/bridge.js` 한 곳만 스택을 구분한다.

| 기준 | 구현 내용 | Electron | Tauri |
|---|---|---|---|
| G-1 트레이 상주 + 창 닫힘 상태 SSE 수신 | 트레이 메뉴(열기·테스트 알림·종료), 메인 창을 닫으면 **창을 파괴**하고 트레이만 남김, 메인 프로세스에서 SSE 구독(재연결) | `src/main.mjs`, `src/sse.mjs` | `src-tauri/src/lib.rs`, `poc-core/src/sse.rs` |
| G-2 자체 알림 팝업 | 우하단 360×120 무테 창, 항상 위, 작업 표시줄 제외, 포커스 안 뺏음, Web Audio 알림음, 클릭 시 메인 창을 열고 `#/notifications/<id>`로 이동 | `showPopup()` | `show_popup()` |
| G-3 시스템 브라우저 로그인 | Authorization Code + PKCE(S256), 공개 클라이언트, `http://127.0.0.1:<임의 포트>/callback` 루프백, state·iss 검증, refresh token을 OS 보안 저장소에 저장·회전 | `src/oidc.mjs` + `safeStorage` | `poc-core/src/oidc.rs` + `keyring` |
| G-4 외부 프로세스 | 더미 실행·종료 코드 감지, 명령줄 표식(`poc-dummy-app`)으로 런처 밖 실행 프로세스 감지(3초 주기, 기본 꺼짐) | `src/procwatch.mjs` | `poc-core/src/procs.rs`(sysinfo) |
| M-1 측정 | 기동 시간, 상태별 RSS·CPU, 빌드 시간, 번들 크기 → CSV | `measure/measure.sh`(macOS·Linux), `measure/measure.ps1`(Windows) | 같음 |

M-2(서명된 업데이트)는 이번 PoC 범위에서 뺐다.

## 디렉터리

```
poc/project-b/
  ui/            공유 React+Vite UI (해시 라우터: #/, #/notifications/:id, #/login, #/processes, #/popup)
  electron/      Electron 셸 (main.mjs, preload.cjs, 순수 Node 모듈 + node:test)
  tauri/         Tauri 2 셸 (Cargo workspace: poc-core = GUI 무관 로직 + 테스트, src-tauri = 앱)
  mock-server/   모의 OIDC 인가 서버 + SSE 이벤트 서버 + 측정 보조 API (의존성 없음)
  dummy/         G-4용 더미 실행 파일 (node 스크립트)
  measure/       측정 스크립트, test/fake-app.* (스크립트 자체 검증용 가짜 앱)
  assets/        아이콘 원본 생성 스크립트
```

## 1. 준비

공통: Git, **Node.js 20 이상**(작성 환경 26.14.0), **Rust stable**(rustup, 작성 환경 1.100.1).

| OS | Tauri 빌드 전제 조건 | 비고 |
|---|---|---|
| Windows 10/11 | Visual Studio Build Tools(“C++를 사용한 데스크톱 개발”), WebView2 런타임(Windows 11 기본 포함) | PowerShell 5.1 이상 |
| macOS 12+ | `xcode-select --install` | 측정 중 Safari 등 WebKit 앱 종료 |
| Linux(Ubuntu/Debian) | `sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev build-essential curl file` | 트레이 표시에 AppIndicator 지원 필요(GNOME은 확장 필요) |

```bash
git clone git@github.com:Team-JEGL/ai-team.git
cd ai-team
git checkout cez/b8ea2f14      # 이 PoC 브랜치(병합하지 않음)
cd poc/project-b
```

> `NODE_ENV=production`이거나 npm `omit=dev`가 설정된 환경에서는 devDependencies가 빠진다. 스크립트는 `--include=dev`로 설치한다.
> npm 설정에 따라 Electron postinstall이 실행되지 않으면 `node electron/node_modules/electron/install.js`로 바이너리를 받는다(측정 스크립트가 자동 처리).

## 2. 측정 (사용자 데스크톱에서 그대로 실행)

측정 전: 전원 연결, 다른 무거운 앱 종료, 화면 잠금·절전 해제. 측정 중에는 마우스를 움직이지 않는다(팝업 포커스 확인은 3장에서 따로 한다).

### Windows (PowerShell)

```powershell
cd poc\project-b
powershell -ExecutionPolicy Bypass -File measure\measure.ps1 build   # 빌드 시간·번들 크기
powershell -ExecutionPolicy Bypass -File measure\measure.ps1 run     # 기동·RSS·CPU, 기본 3회
```

### macOS

```bash
cd poc/project-b
./measure/measure.sh build
./measure/measure.sh run
```

### Linux (X11, Wayland 각각 로그인해서 한 번씩)

```bash
cd poc/project-b
./measure/measure.sh build
./measure/measure.sh run                                  # 현재 세션(XDG_SESSION_TYPE)으로 기록
# Wayland 세션에서 XWayland 비교가 필요하면:
EXTRA_APP_ARGS=--ozone-platform=x11 STACKS=electron ./measure/measure.sh run
GDK_BACKEND=x11 STACKS=tauri ./measure/measure.sh run
```

> Ubuntu 23.10+는 비특권 user namespace를 AppArmor로 막아 패키징된 Electron이 sandbox 오류로 종료될 수 있다. PoC 측정에 한해 `EXTRA_APP_ARGS=--no-sandbox`로 실행하고, 결과 표에 그렇게 실행했다고 적는다(운영 배포는 AppArmor 프로필 또는 deb/snap 패키징으로 해결해야 한다).

### 무엇을 재나

앱을 실행할 때마다 아래 순서로 진행한다. 상태를 바꾸는 신호는 모의 서버의 SSE 제어 이벤트로 보내므로, 실제 기능과 같은 경로를 탄다.

1. `startup_ms`: 실행 직전 시각부터 메인 창 UI가 처음 그려져 `ui_ready`를 보낼 때까지(모의 서버 시계 기준)
2. `main_idle`: 메인 창이 열린 유휴 상태. `SETTLE`초 기다린 뒤 `SAMPLE_SECS`초 동안 표본을 모은다
3. `background_idle`: `hide-main`으로 메인 창을 파괴한 뒤 트레이만 남은 상태
4. `popup_shown`: 창이 닫힌 상태에서 `/notify` SSE 알림을 보내 팝업이 떠 있는 상태(G-1 경로)

- RSS: 앱 프로세스 트리의 합계. Electron helper, WebView2, WebKitWebProcess를 포함하고, macOS에서는 실행 뒤 새로 생긴 `com.apple.WebKit.*` 프로세스를 더한다. Windows는 WorkingSet64 합계이며 `conditions` 열에 Private bytes도 남긴다.
- CPU: 구간 동안의 누적 CPU 시간 증가분을 경과 시간으로 나눈 값. **코어 1개 = 100%** 기준이다.
- 조절: `RUNS`, `SETTLE`, `SAMPLE_SECS`, `INTERVAL`, `STACKS`, `ELECTRON_BIN`, `TAURI_BIN`(Windows는 같은 이름의 `-Runs`, `-Settle` 등 매개변수).

결과는 `results/runtime-<호스트>-<시각>.csv`와 `results/builds-<호스트>-<시각>.csv`에 쌓인다(Git 무시 대상). 앱 로그는 `results/app-*.log`에 남는다.

## 3. 기능 확인 체크리스트 (수동, 스택·OS·세션별)

모의 서버를 띄운 뒤(`node mock-server/server.mjs`) 앱을 실행한다.
- Electron: `electron/out/<플랫폼>/poc-electron[.exe]`
- Tauri: `tauri/target/release/poc-tauri[.exe]` 또는 macOS `tauri/target/release/bundle/macos/poc-tauri.app`

| # | 절차 | 기록할 것 |
|---|---|---|
| G-1a | 트레이 아이콘 확인 → 메뉴 “메인 창 열기·테스트 알림·종료” 동작 | 트레이 표시 여부(GNOME/KDE/Windows 숨김 영역/macOS 메뉴 막대) |
| G-1b | 메인 창 X로 닫기 → `curl "http://127.0.0.1:8787/notify?title=hello&id=n1"` | 앱이 살아 있고 팝업이 뜨는지 |
| G-2a | 다른 앱(메모장 등)에 입력 중일 때 알림 보내기 | 팝업 위치(우하단?), **입력 포커스 유지 여부**, 항상 위 |
| G-2b | 팝업 소리 | 소리가 났는지, 팝업 하단 “소리 played/blocked” 표시 |
| G-2c | 팝업 클릭 | 메인 창이 열리고 상단 경로가 `/notifications/n1`, “알림 상세: n1” 표시 |
| G-3a | 로그인 화면 → “브라우저로 로그인” → 기본 브라우저에서 “승인” | 앱으로 복귀, `refresh token 저장: 있음` |
| G-3b | “토큰 갱신” | 성공, 회전됨(로그) |
| G-3c | OS 보안 저장소 확인 | Windows 자격 증명 관리자/macOS 키체인/Linux seahorse 항목(Tauri: 서비스 `dev.teamjegl.projectb.poc`) · Electron은 `safeStorage` 백엔드 이름(상태 화면) |
| G-4a | 프로세스 화면 → “더미 실행”(8초) | 시작·종료(code 0) 로그 |
| G-4b | “런처 밖 프로세스 감시 켜기” → 터미널에서 `node dummy/poc-dummy-app.mjs 15` | “런처 밖에서 실행” 감지 → 종료 후 “사라짐” |

Wayland에서는 클라이언트가 창 위치를 정할 수 없어 팝업이 우하단에 오지 않을 수 있다. 로그의 “요청 위치 / 실제 위치”를 함께 적는다.

## 4. 개발 검증 (디스플레이 없이 가능)

```bash
npm --prefix electron test                      # 모의 서버 포함 PKCE 로그인·SSE·프로세스 감지 7건
(cd tauri && cargo test -p poc-core)            # Rust 쪽 같은 항목 6건(node 필요)
(cd tauri && cargo check -p poc-tauri)          # Linux는 webkit2gtk 등 dev 패키지 필요
STACKS=electron RUNS=1 SETTLE=1 SAMPLE_SECS=3 ELECTRON_BIN=$PWD/measure/test/fake-app.sh ./measure/measure.sh run   # 측정 스크립트 흐름 점검(가짜 앱)
```

## 5. 정리

- 모의 서버의 토큰은 실행 중 메모리에만 있는 무작위 값이다. 실제 계정·비밀값을 쓰지 않는다.
- 측정 뒤 저장된 토큰 삭제: 앱의 “저장 토큰 삭제” 버튼. 또는 Electron `userData/refresh-token.bin`, Tauri 키링 항목 `dev.teamjegl.projectb.poc / refresh-token`을 지운다.
