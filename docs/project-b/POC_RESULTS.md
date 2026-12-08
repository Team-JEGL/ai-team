# Project-B 데스크톱 셸 PoC 결과 (Tauri 2 · Electron)

- 상태: **1차(코드·헤드리스 검증) 완료, 데스크톱 측정 대기**
- 작성일: 2026-12-09
- 기준: ai-team PR #44(브랜치 `cez/7f17772d`)의 `docs/project-b/TECH_STACK_COMPARISON.md` 8장. 통과 기준은 G-1~G-4, 측정 항목은 M-1이다. M-2(업데이트)는 이번 범위에서 뺐다.
- 승인: 2026-12-08 사용자가 Tauri 2·Electron 병행 실측을 승인했다. 같은 날 결정에 따라 rustup을 홈 아래에 설치했고 sudo는 쓰지 않았다. PoC 코드는 이번에 한해 `poc/project-b/`에 커밋하며, 이 브랜치는 **PoC이므로 병합하지 않는다**.
- 코드와 실행 절차: `poc/project-b/README.md`

## 1. 요약

| 구분 | Electron 45.6.1 | Tauri 2.13.0 |
|---|---|---|
| G-1~G-4 코드 구현 | 완료 | 완료 |
| GUI와 무관한 로직 자동 테스트(PKCE 로그인, SSE, 프로세스 감지) | **7/7 통과** | **6/6 통과**(`poc-core`) |
| 이 호스트에서 빌드 | **성공**(linux-x64 패키지) | Linux 네이티브 **실패**: glib-sys가 시스템 dev 패키지를 요구함(sudo 금지) |
| 교차 타입 검사 `cargo check` | 해당 없음 | Windows x86_64-msvc **통과**, macOS aarch64 **통과**, 경고 0 |
| 실행·GUI 동작(트레이, 팝업, 소리, 포커스, X11/Wayland) | 디스플레이가 없어 실행 불가(GTK abort) → **데스크톱 측정 대기** | 빌드 불가 → **데스크톱 측정 대기** |
| M-1 메모리·CPU·기동 시간 | **데스크톱 측정 대기** | **데스크톱 측정 대기** |
| Windows·macOS 수치 | 미확인 | 미확인 |

이 호스트는 디스플레이 서버(X11·Wayland·Xvfb)가 없는 에이전트 실행 환경이다. 그래서 이번 1차 결과는 "코드가 기준 기능을 갖췄고, GUI와 무관한 경로는 실제로 동작한다"까지만 보여 준다. M-1 비교 수치와 G-1·G-2의 GUI 동작은 사용자가 데스크톱에서 `poc/project-b/measure/` 스크립트로 측정한 결과를 3장 표에 채워야 결정 근거가 된다.

## 2. 이 호스트 실측값

### 2.1 측정 조건

| 항목 | 값 |
|---|---|
| OS | Ubuntu 26.04.1 LTS, 커널 7.0.0-44-generic, x86_64 |
| CPU / 메모리 | AMD Ryzen 7 7840HS(16스레드) / 14 GiB |
| 화면 | 없음(`DISPLAY`, `WAYLAND_DISPLAY` 미설정, Xvfb·weston 미설치) |
| 시스템 라이브러리 | webkit2gtk-4.1, libsoup-3.0, gtk+-3.0 dev, appindicator, librsvg, openssl dev, libsecret 런타임 **없음**. libgtk-3.so.0, libnss3, libasound 런타임은 있음 |
| Node / npm | 26.14.0 / 11.21.3. 환경에 `NODE_ENV=production`, `omit=dev`가 설정돼 있어 `--include=dev`로 설치했다 |
| Rust | rustup stable 1.100.1, `~/.rustup`·`~/.cargo`에 설치(셸 프로필 수정 없음). 교차 check용으로 target 2개와 llvm-tools를 추가했다 |
| 주요 버전 | Electron 45.6.1, @electron/packager 20.3.1, tauri 2.13.0, wry 0.58.2, tao 0.38.0, tauri-cli 2.13.0, React 19.3.1, Vite 8.4.2, keyring 3.6.3, sysinfo 0.37.2, reqwest 0.13.5 |
| 캐시 | 특별히 적지 않은 값은 npm·Electron·cargo 캐시가 데워진 상태(warm)에서 쟀다 |

### 2.2 빌드 시간과 번들 크기 (`measure.sh build`, Linux x64)

| 스택 | 단계 | 시간 | 산출물 크기 |
|---|---|---:|---:|
| 공유 UI | `npm ci` | 0.4 s | — |
| 공유 UI | `vite build`(production) | 0.24~0.33 s | `ui/dist` 228,068 B(JS 226.32 kB, gzip 71.42 kB) |
| Electron | `npm ci`(바이너리 제외) | 0.4 s(콜드 `npm install` 1.29 s) | — |
| Electron | Electron 바이너리 다운로드 | 콜드 6.36 s / 캐시 0.6 s | — |
| Electron | 패키징(@electron/packager, asar) | 1.1~1.2 s | 비압축 디렉터리 **287,904,545 B(274.6 MiB)**, 그중 `app.asar` 252,108 B |
| Electron | zip 압축(-9) | 17.5 s | **123,850,826 B(118.1 MiB)** |
| Tauri | `tauri build`(release) | 5.6 s 만에 실패 | 산출물 없음 → **데스크톱 측정 대기** |
| Tauri | `cargo check`, Windows x86_64-msvc 타깃(콜드, 크레이트 284개) | 27.7 s | 참고값(링크·최적화 제외) |
| Tauri | `cargo check`, macOS aarch64 타깃(콜드, 크레이트 186개) | 11.0 s | 참고값 |
| Tauri | `cargo test -p poc-core`(콜드) | 6.4 s | — |

- Electron 번들 크기는 런타임(Chromium·Node)이 대부분을 차지한다. 앱 코드와 UI(`app.asar`)는 0.25 MB이므로 기능을 더해도 크기는 거의 늘지 않는다.
- Tauri의 Linux release 빌드는 `glib-sys`가 `pkg-config glib-2.0`을 찾지 못해 실패했다. Tauri는 Linux 빌드 호스트·CI에 `libwebkit2gtk-4.1-dev` 등 시스템 패키지가 반드시 있어야 한다. Electron은 시스템 패키지 없이 빌드되었다.
- 교차 `cargo check`는 Windows 리소스 컴파일러(`llvm-rc`)와 macOS용 C 컴파일러가 없어 대역을 썼다. 빈 `.res`·`.o`를 만드는 스크립트이며 작업 임시 디렉터리에 두었고 커밋하지 않았다. 링크를 하지 않으므로 Rust 타입 검사 결과에는 영향이 없다. 실제 빌드 가능 여부는 각 OS에서 확인해야 한다.

### 2.3 실행 시도

| 시도 | 결과 |
|---|---|
| 패키징된 Electron을 그대로 실행 | `TMPDIR` 경로가 길어 SingletonSocket 생성에서 FATAL. 에이전트 환경 고유 문제로, `TMPDIR=/tmp`로 우회했다 |
| `--ozone-platform=headless --no-sandbox` | GPU 초기화 실패 뒤 트레이·메뉴용 GTK가 디스플레이 연결을 요구해 abort(`Can't create a GtkStyleContext without a display connection`). **트레이를 쓰는 Electron 앱은 Linux에서 디스플레이 없이 실행할 수 없다.** RSS·CPU는 측정하지 못했다 |
| Tauri 실행 | 빌드되지 않아 시도하지 못했다 |

### 2.4 자동 테스트

| 대상 | 명령 | 결과 |
|---|---|---|
| Electron 메인 프로세스 로직 + 모의 서버 | `npm --prefix poc/project-b/electron test` | 7/7 통과: PKCE 형태, 로그인 승인·거부, refresh 회전·재사용 거부, 잘못된 verifier·비루프백 redirect 거부, SSE 파서(CRLF·다중 data·retry), 메인 프로세스 SSE 수신, 더미 실행·종료 코드·표식 감지 |
| Tauri `poc-core` + 같은 모의 서버 | `cargo test -p poc-core` | 6/6 통과: RFC 7636 부록 B 벡터, SSE 파서, 로그인 승인·거부와 refresh 회전, 백그라운드 스레드 SSE 수신, 더미 실행·종료 코드·표식 감지 |
| Tauri 앱 크레이트 | `cargo check -p poc-tauri --target {x86_64-pc-windows-msvc, aarch64-apple-darwin}` | 통과, 경고 0 |
| 측정 스크립트(bash) | `measure/test/fake-app.sh`로 `measure.sh run` 실행 | 통과: 기동 시간 기록, `main_idle → background_idle → popup_shown` 상태 전환, 프로세스 트리 추적(2 → 1 → 2개), CSV 생성 |
| 측정 스크립트(PowerShell) | — | **미검증**(이 호스트에 pwsh 없음). Windows 첫 실행 때 확인 필요 |

## 3. 데스크톱 측정 대기 항목

사용자가 `poc/project-b/README.md` 2장(측정)과 3장(체크리스트)을 그대로 실행한 뒤 이 표를 채운다. 기본값은 `RUNS=3`, `SETTLE=10s`, `SAMPLE_SECS=20s`, 간격 1초이며, 실행 3회의 중앙값을 적는다.

### 3.1 M-1 실행 시 수치 (`results/runtime-*.csv`)

RSS는 프로세스 트리 합계(MB)이고, CPU는 코어 1개를 100%로 본 평균이다.

| OS / 세션 | 스택 | 기동(ms) | main_idle RSS / CPU | background_idle RSS / CPU | popup_shown RSS / CPU |
|---|---|---|---|---|---|
| Windows 11 | Electron | 미확인 | 미확인 | 미확인 | 미확인 |
| Windows 11 | Tauri | 미확인 | 미확인 | 미확인 | 미확인 |
| macOS | Electron | 미확인 | 미확인 | 미확인 | 미확인 |
| macOS | Tauri | 미확인 | 미확인 | 미확인 | 미확인 |
| Linux X11 | Electron | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 |
| Linux X11 | Tauri | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 |
| Linux Wayland | Electron | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 |
| Linux Wayland | Tauri | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 | 데스크톱 측정 대기 |

### 3.2 빌드·번들 (`results/builds-*.csv`)

| OS | Electron 빌드 / 비압축 / zip | Tauri release 빌드(콜드) / 실행 파일 / 설치 파일 |
|---|---|---|
| Windows | 미확인 | 미확인(msi, nsis) |
| macOS | 미확인 | 미확인(.app, .dmg) |
| Linux x64 | 1.1 s / 274.6 MiB / 118.1 MiB(2.2절) | 데스크톱 측정 대기(deb, rpm, AppImage) |

### 3.3 G-1~G-4 기능 확인 (README 3장 체크리스트)

| 항목 | Win·Electron | Win·Tauri | mac·Electron | mac·Tauri | X11·Electron | X11·Tauri | Wayland·Electron | Wayland·Tauri |
|---|---|---|---|---|---|---|---|---|
| G-1 트레이 표시·메뉴 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-1 창 닫힌 상태 SSE 수신 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-2 우하단 위치 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-2 포커스 유지 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-2 소리 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-2 클릭 → 상세 화면 이동 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-3 브라우저 로그인 → 복귀 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-3 OS 보안 저장소 저장 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-4 실행·종료 감지 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |
| G-4 런처 밖 프로세스 감지 | 미확인 | 미확인 | 미확인 | 미확인 | 대기 | 대기 | 대기 | 대기 |

G-3과 G-4의 로직은 두 스택 모두 2.4절 자동 테스트로 확인했다. 위 표는 실제 GUI와 OS 연동(브라우저 열기, 키체인 등)을 확인하는 칸이다.

## 4. 구현하며 확인한 사실과 위험

| # | 내용 | 영향 | 확인 수준 |
|---|---|---|---|
| F-1 | Tauri는 Linux 빌드에 webkit2gtk-4.1·libsoup3·gtk3 dev 패키지가 필요하다. 이 호스트처럼 sudo가 없는 빌드 환경에서는 빌드할 수 없다 | Linux CI 러너 이미지에 패키지를 미리 넣어야 한다 | 실측 |
| F-2 | Electron은 시스템 패키지 없이 빌드·패키징된다. 실행에는 디스플레이가 필요하고, 트레이 때문에 headless로도 실행되지 않는다 | GUI 자동 테스트에는 Xvfb 같은 가상 디스플레이가 필요하다 | 실측 |
| F-3 | 이 호스트의 npm 11은 의존성 postinstall(Electron 바이너리 다운로드)을 실행하지 않았다. `NODE_ENV=production` 때문에 devDependencies도 빠졌다 | 측정 스크립트가 `install.js`를 직접 실행하고 `--include=dev`를 쓰도록 처리했다. 팀 CI에도 같은 점검이 필요하다 | 실측 |
| F-4 | Windows WebView2는 같은 환경을 공유하는 웹뷰끼리 `additional_browser_args`가 같아야 한다. 팝업에만 자동 재생 인자를 주면 창 생성이 실패할 수 있다 | 모든 창에 같은 인자를 주도록 구현했다 | 문서 근거, 미실측 |
| F-5 | 팝업 알림음은 Web Audio로 낸다. Electron은 `autoplay-policy` 스위치로 허용했다. WKWebView(macOS)와 WebKitGTK는 사용자 제스처 없는 재생이 막힐 수 있다 | 막히면 Tauri에서는 네이티브 재생(rodio 등)으로 바꿔야 한다. 팝업 하단에 `played/blocked`가 표시된다 | 미확인 |
| F-6 | Wayland에서는 클라이언트가 창 위치를 정할 수 없다. 우하단 팝업이 보장되지 않는다 | 두 스택 공통. 앱 로그에 요청 위치와 실제 위치를 남긴다 | 미확인 |
| F-7 | Ubuntu 23.10+는 AppArmor로 비특권 user namespace를 제한하므로, 패키징된 Electron이 sandbox 오류로 종료될 수 있다 | 배포 시 AppArmor 프로필이나 deb/snap 패키징이 필요하다. 측정만 `--no-sandbox`로 한다 | 미확인 |
| F-8 | Linux의 OS 보안 저장소는 Secret Service 데몬이 실행 중이어야 한다. Electron `safeStorage`는 데몬이 없으면 `basic_text`(사실상 평문)로 떨어진다 | 상태 화면에 실제 백엔드 이름을 표시하도록 했다. G-3 판정 때 확인한다 | 미확인 |
| F-9 | PoC의 Rust HTTP 클라이언트는 TLS 기능 없이 빌드했다(모의 서버가 http). 운영에서는 rustls를 추가해야 하며 바이너리가 조금 커진다 | Tauri 번들 크기 비교 때 감안한다 | 설계상 |
| F-10 | Tauri 내부 의존성 reqwest 0.13에 맞춰 PoC도 0.13을 써서 중복 크레이트를 없앴다 | 번들 크기 비교의 공정성을 위한 조치다 | 실측(Cargo.lock) |

## 5. 다음 단계

1. 사용자: Windows·macOS·Linux(X11, Wayland) 데스크톱에서 `measure build`·`measure run`과 README 3장 체크리스트를 실행한 뒤, `results/*.csv`와 체크 결과를 전달한다.
2. 에이전트: 받은 CSV로 3장 표를 채우고, M-1 비교와 G-1~G-4 판정을 반영해 `TECH_STACK_COMPARISON.md`의 결정 항목(UD-1) 근거를 갱신한다.
3. Windows 첫 실행에서 `measure.ps1`이 정상 동작하는지 확인한다(미검증).
4. F-5(소리)나 F-6(Wayland 위치)이 실패하면 대안 구현(네이티브 소리, OS 알림 병행)을 2차 PoC 범위로 제안한다.
