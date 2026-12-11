# Project-B 데스크톱 셸 PoC 결과 (Tauri 2 · Electron)

- 상태: **2차(측정 패키지 보강·헤드리스 검증) 완료, 사용자 데스크톱 측정 대기**
- 작성일: 2026-12-09(1차), 2026-12-09(2차 보강)
- 기준: `docs/project-b/TECH_STACK_COMPARISON.md`(main, PR #44) 3.9·8장. 통과 기준 G-1~G-5, 측정 M-1·M-2. PR #47 계약 초안의 PKCE S256·127.0.0.1 루프백 규칙.
- 승인: 2026-12-08 사용자가 Tauri 2·Electron 병행 실측을 승인했다. rustup은 홈 아래에 설치했고 sudo는 쓰지 않았다. PoC 코드는 `poc/project-b/`에 두며 이 브랜치는 **PoC이므로 병합하지 않는다**.
- 실행 절차: `poc/project-b/README.md`(사용자가 따라 하는 유일한 안내서)
- 이 문서의 수치는 PoC 측정값이며 **기술 스택 결정이 아니다**. 결정은 TECH_STACK_COMPARISON.md 9장 사용자 결정 항목으로 한다.

## 1. 요약

| 구분 | Electron 45.6.1 | Tauri 2.13.0 |
|---|---|---|
| G-1~G-5, M-2 코드 구현 | 완료 | 완료 |
| GUI 무관 자동 테스트 | **20/20 통과**(PKCE·SSE·프로세스 7 + G-5 정책·M-2·피드·로컬 HTTPS 13) | **6/6 통과**(`poc-core`) |
| MN56 Linux 빌드 | **성공**(linux-x64 패키지) | **성공**(release 바이너리, deb, rpm). AppImage는 MN56에서 실패(아래 2.2) |
| 교차 타입 검사 `cargo check` | 해당 없음 | Windows x86_64-msvc **통과**, macOS aarch64 **통과**, 경고 0 |
| MN56 가상 디스플레이 실행 | **실행됨**: G-1 숨김·파괴 **통과**, G-5 대조 **통과** | **실행됨**: G-1 숨김·파괴 **통과**, G-5 대조 **통과** |
| M-2 업데이트 | Linux 내장 경로 없음 기록(`unsupported`) | 릴리스 빌드에서 로컬 HTTPS 피드 확인 **성공**, 적용은 사용자 측정 |
| M-1 비교 수치, 소리·위치·포커스, Windows·macOS | **사용자 측정** | **사용자 측정** |

1차에는 디스플레이가 없어 앱을 띄우지 못했다. 2차에서는 sudo 없이 apt 패키지를 내려받아 작업 임시 디렉터리에 풀고(로컬 sysroot) Tauri를 빌드했고, 같은 방식의 Xvfb로 두 앱을 실제로 실행해 G-1·G-5를 확인했다. 시스템 설정은 바꾸지 않았다(2.1).

## 2. MN56(헤드리스 Linux) 실측

### 2.1 측정 조건

| 항목 | 값 |
|---|---|
| OS | Ubuntu 26.04.1 LTS, 커널 7.0.0-44-generic, x86_64 |
| CPU / 메모리 | AMD Ryzen 7 7840HS(16스레드) / 14 GiB |
| 화면 | 실제 화면 없음. Xvfb 1920×1080(아래 sysroot에서 실행, 소프트웨어 렌더링) |
| 시스템 라이브러리 | webkit2gtk-4.1·libsoup3·gtk3 dev 등 **없음**, sudo 없음 → `apt-get download`로 212개 패키지를 받아 작업 임시 디렉터리에 풀어 `PKG_CONFIG_PATH`·`LD_LIBRARY_PATH`로 썼다. 저장소에는 넣지 않았다 |
| MN56 전용 우회(측정값 해석 주의) | ① Xvfb 사본의 xkbcomp 경로 문자열을 같은 길이 경로로 바꿈 ② WebKitGTK 라이브러리 **실행용 사본**의 보조 프로세스 경로를 같은 길이 경로로 바꿈(빌드·번들에는 원본 사용) ③ `WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1`, `LIBGL_ALWAYS_SOFTWARE=1`(user namespace 제한, GPU 없음) ④ Electron `--no-sandbox`, `TMPDIR=/tmp` |
| Node / npm / Rust | 26.14.0 / 11.21.3 / 1.100.1. Rust 빌드 동시성 2 |
| 주요 버전 | Electron 45.6.1, @electron/packager 20.3.1, electron-winstaller 5.4.4, tauri 2.13.0, tauri-plugin-updater 2.14.1, tauri-cli 2.13.0, React 19.3.1, Vite 8.4.2, keyring 3.6.3 |

### 2.2 빌드와 설치 파일 크기 (`measure.sh build`, Linux x64)

| 스택 | 산출물 | 크기 | 빌드 시간 |
|---|---|---:|---:|
| 공유 UI | `ui/dist` | 0.2 MiB | vite 0.3 s |
| Electron | 비압축 디렉터리 | 274.7 MiB | 패키징 1.3 s |
| Electron | zip(배포 묶음 대리값, Linux·macOS는 설치 파일을 만들지 않음) | **118.5 MiB**(124,289,698 B) | — |
| Tauri | release 바이너리 | 7.2 MiB(7,584,312 B) | release 58.7 s(의존성 캐시 있음, 콜드 3분 5초) |
| Tauri | deb | **3.4 MiB**(3,538,370 B) | 위에 포함 |
| Tauri | rpm | **3.4 MiB**(3,543,516 B) | 위에 포함 |
| Tauri | AppImage | MN56 **실패**: linuxdeploy GTK 플러그인이 sysroot 경로를 해석하지 못함. 시스템 dev 패키지가 있는 데스크톱에서는 사용자 측정 | — |

- Tauri 바이너리에는 이번에 업데이트 플러그인과 TLS(rustls)가 들어갔다(1차 F-9 해소). 1차보다 바이너리가 커진 이유다.
- Electron Windows 설치 파일(Squirrel Setup.exe), Tauri NSIS·MSI·dmg 크기는 **사용자 측정**이다.

### 2.3 MN56 가상 디스플레이 실행 (`measure.sh run`, RUNS=1, SETTLE=5s, SAMPLE=10s)

**흐름 검증용이다. 비교 수치로 쓰지 않는다**(Xvfb·소프트웨어 렌더링·바꾼 라이브러리 사본·1회 측정). M-1 비교는 3.1 사용자 측정으로 한다.

| 스택 | 상태 | 기동(ms) | RSS 합계(MB) | PSS 합계(MB) | 프로세스 | 렌더러·웹뷰 |
|---|---|---:|---:|---:|---:|---:|
| Electron | 메인 창 | 363 | 560.9 | 285.4 | 6 | 1 |
| Electron | 숨김 | | 553.8 | 283.9 | 6 | 1 |
| Electron | 팝업(숨김 상태) | | 700.2 | 317.0 | 8 | 2 |
| Electron | 파괴 | | 505.7 | 268.6 | 6 | **0** |
| Electron | 팝업(파괴 상태) | | 600.7 | 297.4 | 7 | 1 |
| Tauri | 메인 창 | 723 | 453.8 | 241.3 | 6 | 1 |
| Tauri | 숨김 | | 451.4 | 239.5 | 3 | 1 |
| Tauri | 팝업(숨김 상태) | | 633.9 | 260.7 | 4 | 2 |
| Tauri | 파괴 | | 254.6 | 182.8 | 2 | **0** |
| Tauri | 팝업(파괴 상태) | | 445.1 | 236.1 | 3 | 1 |

| 자동 판정 | Electron | Tauri |
|---|---|---|
| G-1 숨김 상태 SSE → 팝업 | 통과 | 통과 |
| G-1 파괴 상태 SSE → 팝업 새로 생성 | 통과 | 통과 |
| M-1 파괴 상태에 렌더러·웹뷰 프로세스 없음 | 통과(렌더러가 아닌 하위 프로세스 5개 남음, 종류 미분류) | 통과(앱 + WebKitNetworkProcess) |
| G-5 ① 메인 창: 토큰 조회·게임(더미) 실행·창 생성 | 3/3 성공 | 3/3 성공 |
| G-5 ② 팝업에서 같은 명령(IPC 직접 전송) | 3/3 거부: `E_POC_PERMISSION: '<cmd>' is not allowed from popup window` | 3/3 거부: `Command <cmd> not allowed by ACL` |
| G-5 ③ 팝업 클릭 → 메인 창 `/notifications/g5-popup` | 성공 | 성공 |

- G-5는 "조용히 빈 값"이 아니라 오류로 판별된다(판정 문자열과 단위 테스트로 고정).
- 구현 중 실제로 잡은 결함: Tauri 메인 창 capability에 `allow-g5-report`가 빠져 메인 창 보고가 거부됐다. ACL이 실제로 적용되고 있다는 근거이기도 하다. 수정 뒤 통과.
- 알림 소리: Tauri 팝업이 `blocked (suspended)`를 보고했다. Xvfb에 오디오 장치가 없어 판정에 쓰지 않는다(F-5, 사용자 측정).

### 2.4 M-2 업데이트 (MN56에서 확인한 범위)

| 확인 | 결과 |
|---|---|
| Tauri 릴리스 빌드 + HTTPS 오버레이(0.1.0) + 로컬 CA를 넣은 `SSL_CERT_FILE` | 피드 `https://127.0.0.1:8443/updates/tauri/latest.json`에서 **0.1.1 발견** |
| 같은 빌드, 로컬 CA 미신뢰 | `error sending request` → 인증서 검증을 끄지 않았음을 확인 |
| Tauri HTTP 루프백 + PoC 전용 `dangerousInsecureTransportProtocol: true` | 0.1.1 발견 |
| Tauri HTTP 루프백, 플래그 없음 | 앱 시작 시 updater 초기화 실패: `The configured updater endpoint must use a secure protocol like https` (3.9 서술과 일치) |
| Electron Linux | 내장 autoUpdater 없음 → `unsupported` 기록 |
| 다운로드·서명 검증·적용·재시작 | **사용자 측정**(Tauri AppImage가 MN56에서 만들어지지 않음, Windows·macOS 필요) |

### 2.5 자동 테스트와 정적 검사

| 대상 | 명령 | 결과 |
|---|---|---|
| Electron 메인 프로세스 로직 + 모의 서버 | `npm --prefix poc/project-b/electron test` | 20/20 통과 |
| 결과 묶기 | `node --test poc/project-b/measure/test/` | 4/4 통과 |
| Tauri `poc-core` | `cargo test -p poc-core` | 6/6 통과 |
| Tauri 앱 교차 타입 검사 | `cargo check -p poc-tauri --target {x86_64-pc-windows-msvc, aarch64-apple-darwin}` | 통과, 경고 0(링크 없음, C·RC 컴파일러는 빈 출력 대역) |
| `measure.sh` | `shellcheck -S warning`, 가짜 앱·실제 앱(Xvfb) 실행 | 경고 0, 두 경로 모두 끝까지 실행 |
| `measure.ps1` | PowerShell 7.7.1(임시 디렉터리) 구문 분석 | 구문 오류 0. **실행은 미검증**(Windows 필요) |

## 3. 사용자 측정 대기 항목

사용자가 README 2~5장을 실행하고 `result.json`·`checklist.md`를 보내면 이 표를 채운다. 기본값 `RUNS=3`, `SETTLE=10s`, `SAMPLE_SECS=20s`, 간격 1초, 3회 중앙값.

### 3.1 M-1 실행 시 수치

RAM은 프로세스 트리 합계(MB, Linux는 PSS, Windows는 Private bytes 병기), CPU는 코어 1개 = 100%.

| OS / 세션 | 스택 | 기동(ms) | 메인 창 | 숨김 | 파괴 | 팝업(숨김) | 팝업(파괴) |
|---|---|---|---|---|---|---|---|
| Windows 11 | Electron | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| Windows 11 | Tauri | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| macOS | Electron | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| macOS | Tauri | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| Linux X11 | Electron | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| Linux X11 | Tauri | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| Linux Wayland | Electron | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| Linux Wayland | Tauri | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |

### 3.2 빌드·설치 파일

| OS | Electron 빌드 / 설치 파일 | Tauri release 빌드 / 설치 파일 |
|---|---|---|
| Windows | 사용자 측정(Squirrel Setup.exe) | 사용자 측정(NSIS, MSI) |
| macOS | 사용자 측정(zip) | 사용자 측정(.app, dmg) |
| Linux x64 | 1.3 s / zip 118.5 MiB(2.2) | 58.7 s / deb 3.4 MiB, rpm 3.4 MiB(2.2), AppImage 사용자 측정 |

### 3.3 기능 확인

자동 판정은 `measure run`의 `result.json`(`g1`, `g5`), 사람 확인은 `checklist.md`로 채운다.

| 항목 | Win·E | Win·T | mac·E | mac·T | X11·E | X11·T | Wl·E | Wl·T |
|---|---|---|---|---|---|---|---|---|
| G-1 트레이 표시·메뉴(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-1 숨김·파괴 상태 SSE(자동) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-2 우하단·항상 위(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-2 포커스 유지(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-2 소리(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-2 클릭 → 상세 화면(자동+사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-3 브라우저 로그인 → 복귀(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-3 OS 보안 저장소(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-4 실행·종료·런처 밖 감지(사람) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |
| G-5 권한 대조(자동) | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 | 사용자 측정 |

G-3·G-4 로직은 두 스택 모두 자동 테스트로 확인했다. 위 표는 실제 GUI·OS 연동(브라우저 열기, 키체인 등)을 확인하는 칸이다.

### 3.4 M-2 (로컬 HTTPS 피드 기준, 3.9 표의 "OS 코드 서명 없이 검증할 범위")

| 스택 | Windows | macOS | Linux |
|---|---|---|---|
| Tauri | 사용자 측정(NSIS 적용) | 사용자 측정(`.app.tar.gz` 적용 시도·원인 기록) | 사용자 측정(AppImage 적용). 확인 단계는 MN56 통과(2.4) |
| Electron | 사용자 측정(Squirrel.Windows 적용) | 사용자 측정(메타데이터 점검) | `unsupported` 기록(MN56) |

## 4. 구현하며 확인한 사실과 위험

| # | 내용 | 영향 | 확인 수준 |
|---|---|---|---|
| F-1 | Tauri는 Linux 빌드에 webkit2gtk-4.1·libsoup3·gtk3 dev 패키지가 필요하다. sudo 없는 호스트에서는 패키지를 내려받아 sysroot로 쓰면 바이너리·deb·rpm은 빌드되지만 AppImage(linuxdeploy)는 실패했다 | Linux CI 러너 이미지에 패키지를 미리 넣는다 | 실측 |
| F-2 | Electron은 시스템 패키지 없이 빌드된다. 실행에는 디스플레이가 필요하다(트레이 때문에 headless 불가). Xvfb로는 실행된다 | GUI 자동 테스트에는 Xvfb 등 가상 디스플레이가 필요하다 | 실측 |
| F-3 | npm 11은 install-scripts 정책 때문에 Electron postinstall을 실행하지 않았다. `NODE_ENV=production`이면 devDependencies도 빠진다 | 스크립트가 `install.js` 직접 실행·`--include=dev`로 처리 | 실측 |
| F-4 | WebView2는 같은 환경을 공유하는 웹뷰끼리 `additional_browser_args`가 같아야 한다 | 모든 창에 같은 인자를 준다 | 문서 근거, 미실측 |
| F-5 | 팝업 소리는 Web Audio다. WebKit 계열은 사용자 제스처 없는 재생이 막힐 수 있다(MN56 Tauri는 `blocked`, 오디오 장치 없음) | 막히면 Tauri는 네이티브 재생으로 바꿔야 한다 | 사용자 측정 |
| F-6 | Wayland에서는 앱이 창 위치를 정할 수 없다 | 앱 로그에 요청·실제 위치를 남긴다 | 사용자 측정 |
| F-7 | Ubuntu 23.10+ AppArmor가 Electron sandbox를 막을 수 있다 | 측정만 `--no-sandbox` | 사용자 측정 |
| F-8 | Linux OS 보안 저장소는 Secret Service가 필요하다. Electron `safeStorage`는 없으면 `basic_text`(사실상 평문)로 떨어진다 | 상태 화면에 실제 백엔드 이름을 표시한다 | 사용자 측정 |
| F-9 | (1차) PoC Rust HTTP 클라이언트에 TLS가 없었다 | 2차에서 updater가 rustls를 켜면서 해소. 같은 reqwest를 쓰는 SSE·로그인 클라이언트용으로 앱 시작 때 rustls 암호 공급자(ring)를 설치해야 한다(없으면 첫 요청에서 패닉, MN56 실측) | 실측 |
| F-10 | Tauri 내부 reqwest 0.13에 맞춰 중복 크레이트를 없앴다 | 번들 크기 비교의 공정성 | 실측(Cargo.lock) |
| F-11 | Tauri는 `invoke_handler` 명령을 `AppManifest::commands`에 넣어야 창별로 막힌다. 메인 창 capability에 명령 하나를 빠뜨리면 메인 창에서도 거부된다 | 명령을 추가할 때 build.rs 목록과 두 capability를 함께 고친다 | 실측 |
| F-12 | Electron은 발신자 검증을 메인 프로세스 처리기에서 직접 해야 한다. 팝업 preload를 줄이는 것만으로는 침해된 렌더러의 직접 IPC를 막지 못한다 | `ipc-policy.mjs`처럼 모든 처리기 앞에 발신 창·출처 검사를 둔다 | 실측(G-5) |
| F-13 | Tauri updater는 릴리스 빌드에서 HTTP 엔드포인트를 앱 시작 단계에서 거부한다(플래그 없을 때) | HTTP 루프백은 PoC 오버레이에만 둔다 | 실측(2.4) |
| F-14 | 다중 프로세스 앱의 RSS 합계는 공유 페이지를 중복으로 센다(MN56: Electron 메인 창 RSS 561 MB vs PSS 285 MB) | 비교는 PSS(Linux)·Private bytes(Windows)를 함께 본다 | 실측 |

## 5. 다음 단계

1. 사용자: Windows·macOS·Linux(X11, Wayland) 데스크톱에서 README 2~5장(`build`, `run`, 체크리스트, `update`)을 실행하고 7장 방법으로 `result.json`·`checklist.md`를 보낸다.
2. 에이전트: 받은 결과로 3장 표를 채우고, M-1 비교와 G-1~G-5·M-2 판정을 `TECH_STACK_COMPARISON.md`의 결정 근거(UD-1)로 정리한다. 스택 결정은 사용자가 한다.
3. Windows 첫 실행에서 `measure.ps1`이 끝까지 도는지 확인한다(구문만 검증됨).
4. F-5(소리)나 F-6(Wayland 위치)이 실패하면 대안(네이티브 소리, OS 알림 병행)을 2차 PoC 범위로 제안한다.
