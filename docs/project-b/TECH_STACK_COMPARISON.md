# Project-B 데스크톱 기술 스택 비교 (4.5)

- 상태: **검토 문서. 스택 미확정.** 권장안은 사용자 결정 전까지 후보일 뿐이다. 2026-12-08 사용자 결정(UD-1·2·3·4·6)을 9장에 반영했다. 2026-12-09 독립 리뷰(앱 명령 기본 권한, 스택·OS별 업데이트 검증 범위, 비공개 배포 조건)와 재리뷰(Electron Windows MSIX 서명 요건, M-2 합격 기준, G-5 대조군, 로컬 피드 전송 조건, 창 숨김·파괴 측정 상태, 유휴 시간 API)를 3.8·3.9·6·8·9장에 반영했다.
- 작성: 2026-12-08 · AI Team Manager(Claude) · cezar task `7f17772d`
- 범위: 사용자 지시 4.5 "기술 스택 검토". 4.3(데스크톱 고유 기능)과 4.4(게임 연동)를 요구사항으로 삼는다. 4.6(기존 아키텍처 영향)은 별도 문서에서 다루고, 여기서는 스택 선택에 영향을 주는 전제만 적는다.
- 비교 대상: **Electron**, **Tauri 2**. 대안으로 Wails, Flutter Desktop, Avalonia를 짧게 다룬다.
- 근거 표기: 각 주장 옆에 `[E1]` 같은 출처 번호를 붙였다. 출처 목록은 10장에 있다. 원문은 2026-12-08에 공식 문서 페이지를 직접 받아 확인했다. **출처로 확인하지 못한 수치와 동작은 `미확인`으로 적었다.**

## 0. 요약

| 항목 | 결론 |
|---|---|
| 1순위 후보 | **Tauri 2** (조건부: 8장 PoC 통과 시) |
| 대안 | **Electron** (PoC에서 Tauri가 Linux 웹뷰 품질·알림 팝업·Rust 운영 부담 중 하나를 넘지 못하면 전환) |
| 제외 권고 | Flutter Desktop, Avalonia (React·Vite 웹 코드와 디자인 시스템을 재사용하지 못한다). Wails는 Go 런타임 외 이점이 Tauri와 겹친다 |
| 프레임워크와 무관한 결론 | Unity 게임은 **별도 프로세스 실행**을 기본으로 둔다. 내장 실행은 Windows에서만 공식 경로가 있다 [U1][U2] |
| 인증 전제 | Spring Authorization Server(ADR 009, D-V41-01) 유지. 데스크톱은 **시스템 브라우저 + Authorization Code + PKCE, 공개 클라이언트**(RFC 8252) [R1]. SAS에 데스크톱 클라이언트 등록이 필요하다(4.6 범위) |
| 사용자 결정(2026-12-08) | 9장. Tauri·Electron **병행 PoC로 실측 비교**, Rust 도입과 Linux 지원 수준은 PoC 후 판단, 코드 서명 비용은 외부 배포 직전 결정(내부 테스트 무서명), 배포 채널은 GitHub Releases. Unity 실행 방식·최소 OS 버전은 미결. **스택은 미확정** |

## 1. 전제와 요구사항

### 1.1 고정 전제

- 웹과 데스크톱은 동등한 핵심 플랫폼이다(지시 4.1). 데스크톱을 웹 페이지 래퍼로 제한하지 않는다.
- 프론트엔드 기준 스택은 React + TypeScript + Vite다(`docs/common-platfom/ARCHITECTURE.md` 7장). `platform-web` 저장소는 프론트 게이트 승인 전이라 아직 없다(D-V41-08). 재사용할 실제 웹 코드는 **아직 없다.** 따라서 "재사용"은 앞으로 만들 공통 패키지(디자인 시스템, API 클라이언트, 도메인 로직)를 웹과 데스크톱이 함께 쓰는 구조를 뜻한다.
- 인증 서버는 Spring Authorization Server다(ADR 009, D-V41-01, 2026-12-01 확정, 2026-12-08 사용자 재확인). Access Token 15분, Refresh Token 30일, Refresh Token Rotation과 재사용 감지가 기준이다(`SECURITY.md`).
- 웹은 `web-bff`와 Redis 세션을 쓴다(`ARCHITECTURE.md`). 데스크톱은 같은 쿠키 세션을 그대로 쓰기 어렵다. 데스크톱용 OAuth 클라이언트 또는 BFF 경로가 필요하다(4.6에서 결정).
- 알림 서비스는 SSE를 제공하는 `notification-service`다(`ARCHITECTURE.md` 서비스 표).

### 1.2 평가에 쓰는 요구사항(4.3·4.4에서 도출)

| ID | 요구사항 | 출처 |
|---|---|---|
| RQ-1 | Windows, macOS, Linux 지원 | 4.5 |
| RQ-2 | 시스템 트레이, 백그라운드 상주, 메인 창이 닫혀도 알림 수신 | 4.3 |
| RQ-3 | 메인 창과 별개의 작은 알림 팝업 창(Discord·카카오톡 방식), 알림 소리, 클릭 시 해당 화면 이동 | 4.3 |
| RQ-4 | 데스크톱 전용 위젯(작은 상주 창) | 4.3 |
| RQ-5 | OS·외부 프로그램 상호작용, 사용자 동의 기반 활동 감지 | 4.3 |
| RQ-6 | 게임 설치·실행·업데이트 관리, 플레이 상태 감지, 계정 연동, 업적 연동 | 4.4 |
| RQ-7 | Unity 게임 내장 실행 또는 별도 프로세스 실행 가능성, Project-C 등 향후 게임 연동 | 4.4 |
| RQ-8 | 공통 디자인 시스템·비즈니스 로직 공유, 플랫폼별 UI 차이 허용 | 4.2 |
| RQ-9 | 기존 계정·인증 공유(SAS) | 4.2, D-V41-01 |

## 2. 한눈 비교표

평가: ◎ 강함, ○ 충족, △ 조건부·추가 작업, × 부적합. 각 근거는 3장에 있다.

| 기준 | Electron | Tauri 2 | Wails v3 | Flutter Desktop | Avalonia |
|---|---|---|---|---|---|
| Win/macOS/Linux | ◎ 같은 Chromium 동봉 | ○ OS 웹뷰(WebView2 / WKWebView / WebKitGTK) [T1] | ○ OS 웹뷰 [B1] | ○ [F1] | ○ Win10·11, macOS, Linux X11·Wayland [A1] |
| 메모리·CPU | △ 무거움. 플랫폼별 차이 있음 [B1] | ○ macOS·Linux 가벼움, **Windows는 Electron과 비슷** [B1] | ○ [B1] | 미확인(빈 앱 Debug 수치만 있음) [B1] | 미확인 |
| 배포 크기(빈 앱) | ≈268–374MB [B1] | ≈3–5MB [B1] | ≈8–11MB [B1] | ≈25MB(Windows) [B1] | 미확인 |
| React·Vite 재사용 | ◎ | ◎ (Vite 공식 지원) | ○ | × (Dart) | × (C#/XAML) |
| 렌더링 일관성 | ◎ 모든 OS 동일 엔진 | △ OS별 엔진 차이, Linux WebKitGTK 버전은 배포판 의존 [T1] | △ Tauri와 동일 | ◎ 자체 엔진 | ◎ 자체 엔진 [A1] |
| OS 네이티브 접근 | ○ Node.js + 네이티브 모듈 | ◎ Rust 코어 + 공식 플러그인 | ○ Go | ○ 플랫폼 채널 | ◎ .NET |
| 트레이·백그라운드 | ○ (Linux 클릭 이벤트 제약) [E6] | ○ (Linux 트레이 클릭 이벤트 미지원) [T2] | 미확인 | 미확인(커뮤니티 플러그인) | 미확인 |
| 알림·다중 창·팝업 창 | ◎ BrowserWindow 옵션 풍부 [E10] | ○ 창 설정 alwaysOnTop·skipTaskbar·focusable 등 [T13] | 미확인 | 미확인 | 미확인 |
| 외부 프로세스·게임 연동 | ○ child_process, utilityProcess [E8] | ◎ Rust std·shell 플러그인·sidecar, 권한 범위 제한 [T6][T7] | ○ | ○ | ○ (Unity와 같은 C#) |
| 보안 기본값 | ○ 강화 기본값(격리·샌드박스) + 체크리스트 준수 필요 [E1] | ○ 플러그인 명령은 capability로 창별 허용. **앱 자체 명령은 기본적으로 모든 창 허용**이라 `AppManifest::commands`로 따로 좁혀야 함 [T8] | 미확인 | 해당 없음(웹뷰 없음) | 해당 없음 |
| 토큰 보관 | ○ safeStorage, Linux 비밀 저장소 없으면 보호 안 됨 [E3] | △ Stronghold 플러그인 또는 OS 키체인 크레이트(커뮤니티) — PoC 필요 [T5] | 미확인 | 미확인 | 미확인 |
| 자동 업데이트 | △ 내장 autoUpdater는 macOS·Windows만, **macOS는 앱 코드 서명 필수** [E5] | ◎ 공식 updater, 3개 OS(Linux는 AppImage), 업데이트 서명 필수(무료 키, OS 코드 서명과 별개) [T4] | "Planned"(자료 시점 기준) [B1] | × 공식 없음 [B1] | 미확인 |
| 코드 서명 | 유료 인증서·Apple Developer Program 필요 [E9] | 같음 [T10][T11] | 같음 | 같음 | 같음 |
| 장기 유지보수 | △ 8주마다 메이저, 최신 3개만 지원 [E4] | ○ 2.0 안정판 2024-10-02 [T12] | ○ v3.0.0 안정판 [W1] | ○ | ○ |
| 팀 역량 적합 | ◎ TS/Node만으로 가능 | △ Rust 신규 도입 | △ Go 신규 | × Dart 신규 + 웹 재사용 불가 | △ C# (Unity와는 공통) |

## 3. 기준별 평가

### 3.1 Windows·macOS·Linux 지원 (RQ-1)

- **Electron**: Chromium과 Node.js를 앱에 동봉한다. 세 OS에서 같은 엔진으로 렌더링한다 [E7].
- **Tauri 2**: OS 웹뷰를 쓴다. Windows는 WebView2(Chromium 기반, 자체 업데이트, Windows 7 이상, Windows 11 기본 탑재, 미설치 시 Tauri 설치기가 처리), macOS는 WKWebView(OS 업데이트로만 갱신), Linux는 webkit2gtk다 [T1].
  - 위험: macOS 구버전은 WebKit 업데이트를 받지 못한다 [T1]. Linux WebKitGTK 버전은 배포판마다 다르고 공식 문서도 "매우 불완전한 목록"이라고 적는다 [T1]. 웹 기능 호환성은 OS별로 따로 검증해야 한다.
  - Linux 빌드에는 `libwebkit2gtk-4.1`, `libayatana-appindicator3`가 필요하다 [T3].
- **Wayland 공통 제약**: Wayland에서는 창 위치 지정·이동·포커스를 프로그램이 마음대로 할 수 없다. Electron 문서는 Xwayland(`--ozone-platform=x11`) 실행을 우회책으로 든다 [E10]. 이 제약은 프레임워크가 아니라 Wayland 프로토콜에서 온다. **Tauri의 Wayland 동작은 미확인이며 PoC로 확인한다.** 화면 구석에 뜨는 알림 팝업(RQ-3)에 직접 영향을 준다.

### 3.2 메모리·CPU (RQ-2 상주 비용)

공개 벤치마크 [B1](GitHub CI에서 빈 앱 측정, 자료 자체가 오차가 크다고 명시)의 Release 수치다. **실제 Project-B 화면 기준 수치는 미확인이다.**

| 빈 앱, Release | Electron | Tauri | Wails |
|---|---|---|---|
| 주 프로세스+자식 메모리 중앙값, Windows x64 | ≈282MB | ≈313MB | ≈318MB |
| 같은 값, macOS arm64 | ≈368MB | ≈97MB | ≈101MB |
| 같은 값, Linux x64 | ≈595MB | ≈95MB | ≈362MB |
| 시작 시간, Windows x64 | ≈193ms | ≈658ms | ≈575ms |
| 빌드 크기, Windows x64 | ≈374MB | ≈3MB | ≈11MB |

해석:
- Tauri의 경량성은 **배포 크기에서는 분명하고 메모리에서는 OS에 따라 다르다.** Windows의 WebView2도 Chromium이라 메모리 차이가 거의 없다.
- 상주 앱에서 더 중요한 것은 **창을 닫았을 때의 비용**이다. 여기서 "닫기"는 두 상태로 나눈다.
  - **숨김 상태**: 닫기 버튼을 누르면 창을 숨긴다(3.5의 기본 사용자 경험). 창과 렌더러(Electron)·웹뷰(Tauri) 프로세스가 **살아 있다**.
  - **파괴 상태**: 모든 창을 실제로 파괴한다. 렌더러·웹뷰가 **없고** Electron 메인 프로세스 또는 Tauri Rust 코어만 남는다. 이 상태로 상주하려면 Electron은 `window-all-closed` 이벤트를 구독해 기본 종료를 막아야 하고 [E15], Tauri는 종료 요청(`RunEvent::ExitRequested`)에서 `prevent_exit`를 불러야 한다 [T22].
  - 두 상태의 유휴 메모리·CPU 수치는 **미확인**이다. 두 상태 모두 두 스택에 같은 조건으로 측정한다(8장 M-1).
- CPU 사용량을 비교한 신뢰할 공개 수치는 찾지 못했다. **미확인.**

### 3.3 React·Vite 웹 코드 재사용 (RQ-8)

- Electron, Tauri, Wails 모두 Vite로 만든 React 앱을 그대로 렌더러로 쓴다 [B1].
- Flutter와 Avalonia는 웹 코드를 재사용할 수 없다. 공통 디자인 시스템을 두 번 구현해야 하므로 4.2 "공통 비즈니스 로직의 중복 구현 방지"에 어긋난다.
- 권장 공유 구조(스택 무관):
  - `packages/design-system`(토큰·컴포넌트), `packages/api-client`(OpenAPI 계약에서 생성), `packages/domain`(순수 TS 비즈니스 로직)을 웹과 데스크톱이 함께 쓴다.
  - 플랫폼 차이는 `PlatformAdapter` 인터페이스(알림, 저장소, 외부 링크, 인증 시작)로 감싼다. 웹 구현과 데스크톱 구현을 따로 둔다.
  - Tauri는 Safari 계열(WebKit) 호환을 함께 검증해야 한다. Electron은 Chromium만 맞추면 된다.

### 3.4 OS 네이티브 기능 접근 (RQ-5)

- **Electron**: 메인 프로세스가 Node.js 환경이라 Node API와 npm 네이티브 모듈을 쓴다 [E7]. OS 전용 API는 N-API 네이티브 모듈을 C++로 만들어야 하는 경우가 생긴다.
- **Tauri 2**: 코어가 Rust다. OS API를 Rust 크레이트로 직접 호출하고, 프론트엔드에는 명령(command) 단위로만 노출한다. 공식 플러그인으로 single-instance, autostart, deep-link, notification, updater, shell을 세 데스크톱 OS에서 제공한다 [T4][T6][T14][T15][T16].
- **활동 감지(사용자 동의 기반)**: 기능별로 나눈다.
  - **시스템 유휴 시간**: Electron은 `powerMonitor.getSystemIdleTime()`(초 단위 유휴 시간)과 `powerMonitor.getSystemIdleState(idleThreshold)`(`active`·`idle`·`locked`·`unknown`)를 **공식 제공**한다 [E16]. Tauri는 공식 플러그인 목록과 plugins-workspace에 유휴 시간 기능이 없다(2026-12-09 확인) [T23]. Tauri는 커뮤니티 크레이트나 OS별 Rust 코드가 필요하다(성숙도 **미확인**). **이 항목은 Electron이 구현 비용이 작다.**
  - **포커스 창(다른 앱)·실행 중 프로세스 조회**: 두 스택 모두 공식 API가 없어 OS별 네이티브 코드가 필요하다. Electron은 N-API 네이티브 모듈 또는 npm 패키지, Tauri는 Rust 크레이트로 구현한다. Rust 쪽이 구현 부담이 작다고 판단하지만 **구체 라이브러리 성숙도는 미확인**이다.
  - 종합: 유휴 시간은 Electron 우위, 포커스 창·프로세스 조회는 비슷하거나 Tauri가 약간 유리할 수 있다(미확인). macOS는 접근성·화면 기록 권한 요청이 필요할 수 있다(미확인, PoC).

### 3.5 백그라운드·트레이 (RQ-2)

- **Electron Tray**: Linux에서는 `click` 이벤트가 "활성화" 시점에 오고, 환경에 따라 왼쪽 클릭 또는 더블클릭이다 [E6].
- **Tauri 트레이**: 트레이 메뉴·이벤트를 제공한다. **Linux는 트레이 마우스 이벤트를 내보내지 않는다.** 아이콘과 우클릭 메뉴는 동작한다 [T2]. 따라서 Linux에서는 "트레이 클릭으로 창 열기" 대신 메뉴 항목을 써야 한다.
- 메인 창이 닫혀도 알림 받기: 두 스택 모두 **사용자 경험**은 "닫기 버튼 = 숨기기"와 트레이 상주로 구현한다. 숨긴 창은 렌더러·웹뷰가 남아 있으므로, **측정과 G-1 검증은 숨김 상태와 파괴 상태(렌더러·웹뷰 없음)를 구분**한다(3.2, 8장). 파괴 상태로 운영할지는 M-1 결과를 보고 정한다. SSE 연결은 웹뷰가 아니라 **네이티브 쪽(Electron 메인 프로세스 / Tauri Rust 코어)** 에 두기를 권장한다. 웹뷰 생명주기와 분리되기 때문이다.
- 로그인 시 자동 실행: Tauri autostart 플러그인이 세 OS를 지원한다 [T15]. Electron은 `app.setLoginItemSettings`(Linux 지원 여부는 이번에 확인하지 못함, **미확인**).
- 중복 실행 방지: Tauri single-instance 플러그인(세 OS) [T14]. Electron `app.requestSingleInstanceLock`(이번 조사에서 원문 미확인).

### 3.6 알림과 다중 창, 별도 알림 팝업 (RQ-3, RQ-4)

알림은 두 층으로 나눈다.

1. **OS 알림 센터 알림**: 시스템이 그리는 토스트.
   - Electron: macOS는 UNNotification 기반. 클릭·답장·액션 이벤트, 앱이 꺼진 상태에서 알림 클릭으로 시작(cold start) 처리 API가 있다 [E11].
   - Tauri notification 플러그인: 세 OS 지원. **Windows는 설치된 앱에서만 동작**(개발 중에는 PowerShell 이름·아이콘). **액션 버튼 API는 모바일 전용**이다 [T9]. 데스크톱에서 알림 클릭 시 화면 이동 처리 방법은 **미확인**이다. Tauri에서 OS 토스트만으로는 "클릭 시 관련 화면 이동"을 보장하지 못할 수 있다.
2. **자체 알림 팝업 창(Discord·카카오톡 방식)**: 테두리 없는 작은 창을 화면 구석에 띄운다. 클릭·소리·애니메이션을 앱이 직접 제어하므로 **OS 알림 기능 차이를 피할 수 있다.** 이 방식을 기본으로 권장한다.
   - Electron BrowserWindow: `alwaysOnTop`, `skipTaskbar`, `focusable`, `showInactive`(포커스를 뺏지 않고 표시), `setVisibleOnAllWorkspaces` 등 [E10]. 단, `showInactive`·`blur`는 Wayland 미지원, 위치 지정도 Wayland 제약을 받는다 [E10].
   - Tauri 창 설정: `alwaysOnTop`, `skipTaskbar`, `focus`, `focusable`, `decorations`, `transparent`, `visibleOnAllWorkspaces` [T13]. "포커스 뺏지 않고 표시"의 OS별 실제 동작은 **미확인**, PoC 항목이다.
   - 알림 소리: 팝업 창(웹뷰)에서 오디오를 재생하면 스택과 무관하게 구현된다. 자동 재생 정책 영향은 **미확인**.
- 다중 창: 두 스택 모두 창 여러 개를 만든다. Tauri는 창마다 capability(권한)를 다르게 줄 수 있어 **알림 팝업 창에는 최소 플러그인 권한만** 줄 수 있다 [T8]. 단, 앱이 `invoke_handler`로 등록한 자체 명령은 기본적으로 **모든 창·웹뷰에서 호출 가능**하다 [T8]. 알림 팝업 창이 토큰 조회·게임 실행 같은 민감한 앱 명령을 부르지 못하게 하려면 `AppManifest::commands`로 앱 명령을 권한 체계에 넣고 capability에서 창별로 허용해야 한다(8장 G-5).

### 3.7 게임·외부 프로세스 연동 (RQ-6, RQ-7)

- **Unity 내장 실행은 Windows 한정이다.**
  - Unity Standalone Player의 `-parentHWND <HWND>`는 "Windows Standalone 앱을 다른 앱에 내장"하는 인자이며 Windows 전용이다 [U1].
  - Unity as a Library 지원 플랫폼은 Android, iOS, Windows·UWP뿐이다. 런타임 인스턴스는 하나만 올릴 수 있다 [U2].
  - 결론: macOS·Linux까지 같은 경험을 주려면 **별도 프로세스 실행이 기본**이어야 한다. 이 결론은 데스크톱 프레임워크 선택과 무관하다.
- **별도 프로세스 실행·감지**
  - Electron: Node `child_process`, `utilityProcess`(Chromium 서비스로 띄우는 Node 자식 프로세스) [E8].
  - Tauri: Rust `std::process`로 직접 실행·감시하거나 shell 플러그인으로 실행한다. shell 플러그인의 위험 명령은 **기본 차단**이고 capability에서 허용해야 한다 [T7]. 앱과 함께 배포할 실행 파일은 sidecar(`externalBin`, 타깃 트리플별 바이너리)로 묶는다 [T6].
  - 플레이 상태 감지: ① 런처가 띄운 프로세스는 PID로 종료를 감시, ② 런처 밖에서 실행된 게임은 프로세스 목록 조회(OS별 코드), ③ 가장 확실한 방법은 **게임 SDK가 런처와 로컬 IPC(로컬 소켓·named pipe)로 통신**하는 것이다. ③은 Unity 쪽 SDK 설계가 필요하다(4.4 후속).
- **계정 연동**: 게임이 SAS에서 직접 로그인하지 않고, 런처가 실행 시 단기 토큰 또는 일회용 코드를 넘기는 방식을 후보로 둔다. 구체 방식은 4.6·4.4 후속에서 정한다. 커맨드라인 인자로 토큰을 넘기면 다른 프로세스가 볼 수 있으므로 피한다.
- **게임 설치·업데이트**: 대용량 다운로드, 이어받기, 무결성 검증, 차등 패치는 **앱 자체 업데이트와 별개 서브시스템**이다. 어느 스택도 기본 제공하지 않는다. Rust(Tauri)는 파일 I/O·해시·병렬 다운로드를 네이티브로 처리하기 좋다. Electron은 Node 스트림으로 가능하다. 성능 비교 수치는 **미확인**.
- **딥 링크**(`projectb://game/...`): Tauri deep-link 플러그인은 세 OS 지원, Linux·Windows는 링크가 **새 프로세스의 명령줄 인자로 전달**되므로 single-instance와 함께 써야 한다 [T16].

### 3.8 보안 (IPC·샌드박스·CSP·토큰 보관)

- **Electron** [E1][E2]
  - 원격 콘텐츠 Node 통합 비활성(5.0부터 기본), Context Isolation(12.0부터 기본), 렌더러 샌드박스(20.0부터 기본).
  - 그래도 체크리스트 대부분은 개발자가 지켜야 한다: 세션 권한 요청 핸들러(기본은 **모두 승인**), CSP 정의, 내비게이션·새 창 제한, IPC 발신자 검증.
  - 메인 프로세스는 Node 전체 권한을 가진다. preload·IPC 설계 실수가 곧 OS 권한 노출로 이어진다.
- **Tauri 2** [T8][T17][T18]
  - **플러그인 명령**: capability 파일이 창·웹뷰 단위로 권한(permission)을 허용해야 쓸 수 있다. 위험한 플러그인 명령(예: shell 실행)은 기본 권한 세트에 없어 따로 허용해야 한다 [T7][T8]. 단, CLI로 플러그인을 추가하면 그 플러그인의 `default` 권한 세트가 앱 설정에 자동으로 들어간다. `src-tauri/capabilities` 폴더의 capability는 모두 기본 활성이다 [T8].
  - **앱 자체 명령(주의)**: `tauri::Builder::invoke_handler`로 등록한 앱 명령은 **기본적으로 앱의 모든 창과 웹뷰에서 호출할 수 있다** [T8]. 즉 "기본 차단"은 플러그인 권한에 해당하고 앱 명령에는 해당하지 않는다. 창별로 좁히려면 `build.rs`에서 `tauri_build::AppManifest::commands`로 앱 명령을 등록해 권한 체계에 넣고, capability에서 창별로 허용해야 한다 [T8]. `AppManifest::commands`에 넣은 명령은 `allow-<명령>`·`deny-<명령>` 권한이 자동 생성된다 [T19].
  - 한 창이 여러 capability에 속하면 권한이 **합쳐진다**. 따라서 어떤 창의 실제 권한은 그 창 label에 걸리는 **모든 capability(`windows: ["*"]` 같은 와일드카드 포함)를 합친 결과**로 판단해야 한다. 보안 경계는 창 제목이 아니라 창 label 기준이므로 창 생성 기능은 높은 권한 창에만 준다 [T8].
  - 원격 URL에 명령을 열려면 capability의 `remote` 항목에 명시해야 한다. 기본은 앱에 묶인 로컬 코드만 API에 접근한다 [T8].
  - CSP: 빌드 시 로컬 스크립트 해시와 nonce를 CSP에 자동 추가한다 [T18]. Isolation 패턴으로 IPC 메시지를 가로채 검증할 수 있다 [T17].
- **토큰 보관**(Refresh Token 30일)
  - Electron `safeStorage`: macOS 키체인, Windows DPAPI(같은 사용자 계정의 다른 앱으로부터는 보호하지 못함), Linux는 kwallet·gnome-libsecret. **Linux에 비밀 저장소가 없으면 하드코딩된 평문 비밀번호로 암호화되어 사실상 보호되지 않는다** [E3]. 감지 API로 확인 후 처리해야 한다.
  - Tauri: 공식 Stronghold 플러그인(IOTA Stronghold 엔진) [T5]. OS 키체인을 직접 쓰려면 커뮤니티 Rust 크레이트가 필요하며 **성숙도는 미확인**이다. Linux 비밀 저장소 부재 문제는 동일하다.
  - 공통 원칙: 토큰은 웹뷰(localStorage)에 두지 않는다. 네이티브 쪽에 두고, 웹뷰에는 API 호출 결과만 넘기거나 짧은 수명 Access Token만 메모리로 전달한다.
- **인증 흐름(SAS 전제)**: RFC 8252에 따라 **내장 웹뷰가 아닌 시스템 브라우저**로 인가 요청을 보내고, 루프백 리디렉트(`http://127.0.0.1:{port}`) 또는 private-use URI scheme으로 코드를 받는다. PKCE 필수 [R1]. SAS가 Authorization Code + PKCE를 이미 지원하므로(`SECURITY.md`) 프로토콜 변경은 없고, **데스크톱용 공개 클라이언트 등록과 리디렉트 URI 정책**이 4.6의 작업 항목이다.

### 3.9 자동 업데이트·코드 서명

- **Electron**: 내장 `autoUpdater`는 macOS와 Windows만 지원하고 **Linux는 내장 지원이 없다**(공식 문서는 배포판 패키지 관리자 사용을 권한다) [E5].
  - macOS: Squirrel.Mac 기반이며 **자동 업데이트를 하려면 앱이 코드 서명되어 있어야 한다** [E5]. 따라서 무서명 빌드로는 macOS 내장 업데이트를 검증할 수 없다.
  - Windows: 패키지 형식에 따라 Squirrel.Windows(electron-winstaller 또는 Forge Squirrel.Windows maker로 만든 설치기) 또는 MSIX 업데이터가 자동 선택된다 [E5].
    - **MSIX는 일반 설치에 패키지 서명이 필요하다.** Windows는 MSIX 패키지가 유효한 코드 서명 인증서로 서명되고 기기에서 신뢰되어야 설치한다 [M1]. Windows 11의 무서명 MSIX 설치는 PowerShell로 빠르게 테스트하기 위한 예외 경로이며(특수 OID 필요, 대개 관리자 권한), 널리 배포하는 데 쓰지 말라고 명시되어 있다 [M2]. 이 예외 경로가 업데이트 전체 흐름을 보장한다는 근거는 없다. 따라서 **MSIX 업데이트 검증은 서명 후 범위로 둔다.**
    - **무서명 PoC의 Windows 기본 경로는 Squirrel.Windows로 한다.** autoUpdater 문서에 Squirrel.Windows 업데이트의 코드 서명 요건은 적혀 있지 않다 [E5]. 무서명 상태의 실제 동작(SmartScreen 등)은 PoC로 확인한다.
  - `update.electronjs.org`(무료)는 macOS·Windows 앱, **공개 GitHub 저장소**, GitHub Releases 게시, **코드 서명(macOS와 MSIX)**이 조건이다 [E13][E12]. 무서명 PoC에서는 이 서비스를 쓰지 않는다. 비공개 앱이면 정적 저장소 업데이트(클라우드 스토리지의 릴리스 메타데이터) 또는 자체 업데이트 서버(Hazel, Nuts 등)가 필요하다 [E12].
  - Linux 자동 업데이트는 내장 경로가 없다. electron-builder의 electron-updater(AppImage 등)는 커뮤니티 도구로, 이번에 원문은 **미확인**.
- **Tauri 2**: 공식 updater 플러그인이 Windows(NSIS·MSI)·macOS(`.app.tar.gz`)·Linux(**AppImage**)를 지원한다 [T4]. **업데이트 서명은 필수이며 끌 수 없다.** 무료 키 쌍(`tauri signer generate`)으로 서명하고, 개인 키를 잃으면 기존 설치본에 더는 업데이트를 배포할 수 없다 [T4]. 업데이트 서버는 동적 서버 또는 정적 JSON(GitHub Releases의 `latest.json` 등)을 쓸 수 있고, 요청 헤더(예: `Authorization`)를 지정할 수 있다 [T4].
  - **업데이트 서명(Tauri 키) ≠ OS 코드 서명.** updater 문서는 OS 코드 서명을 업데이트 조건으로 적지 않는다 [T4]. 무서명(OS 기준) macOS 빌드에서 업데이트 후 Gatekeeper 동작은 **미확인**이며 PoC로 확인한다.

**스택·OS별 업데이트 검증 범위**(UD-3에 따라 내부 테스트는 OS 코드 서명 없이 진행)

| 스택 | OS | OS 코드 서명 없이 검증할 범위 | OS 코드 서명 후 검증할 범위 |
|---|---|---|---|
| Tauri 2 | Windows | updater 전체 흐름(Tauri 키로 서명한 NSIS·MSI 갱신 적용). SmartScreen·Smart App Control 경고 기록 [T4][T10] | 경고 해소 여부, 서명된 설치본에서 업데이트 |
| Tauri 2 | macOS | updater 적용(`.app.tar.gz`)을 **시도하고 결과와 실패 원인(Gatekeeper 등)을 기록**하는 수준. 적용 성공은 합격 조건이 아니다(**미확인**) [T4][T11] | 공증된 빌드에서 업데이트 후 실행·공증 유지 |
| Tauri 2 | Linux | updater 전체 흐름(AppImage). deb·rpm은 updater 대상 아님 [T4] | 해당 없음(OS 코드 서명 요구 없음, 배포판 저장소 서명은 별도) |
| Electron | Windows | **Squirrel.Windows**로 내장 autoUpdater 전체 흐름(정적 피드 확인·다운로드·재시작 후 적용) [E5][E12]. SmartScreen 경고 기록. MSIX는 다루지 않음 | MSIX 패키지의 설치·업데이트 적용 [M1][M2], `update.electronjs.org` 사용 [E13], 서명된 Squirrel 설치본에서 경고 해소 여부 |
| Electron | macOS | **autoUpdater를 실행하지 않는다**(Squirrel.Mac 서명 필수) [E5]. 정적 피드·릴리스 메타데이터의 형식과 접근(버전 비교, URL, ZIP 존재)만 점검 | 내장 autoUpdater 실행과 적용 전체 흐름 |
| Electron | Linux | **내장 업데이트 없음** [E5]. 패키지 관리자 경로 또는 electron-updater(커뮤니티, **미확인**)를 별도 비교 항목으로 둔다 | 해당 없음 |

**M-2 합격 조건의 기준 피드**: M-2 합격 여부는 **로컬 정적 피드(루프백 서버)에서의 기능 검증**으로 판정한다. 배포 저장소의 공개·비공개가 미결(UD-6·UD-8)이라 GitHub Releases 경로는 바뀔 수 있기 때문이다. **GitHub Releases 채널 검증**(Tauri `latest.json`, Electron 정적 메타데이터)은 M-2b로 따로 기록하고 합격 조건에 넣지 않는다. 저장소 공개 여부가 정해진 뒤 다시 판정한다.

**로컬 피드의 전송 조건**(OS 코드 서명과 별개의 조건이다)
- **Tauri**: updater는 프로덕션 모드에서 TLS를 강제한다. `dangerousInsecureTransportProtocol`을 `true`로 두어야 HTTPS가 아닌 엔드포인트를 받는다 [T4]. 플러그인 코드상 릴리스 빌드에서 `https`가 아닌 엔드포인트는 `InsecureTransportProtocol` 오류가 되고, 디버그 빌드에서는 경고만 출력한다 [T20]. 공식 플러그인의 updater 통합 테스트도 `http://localhost` 엔드포인트에 이 설정을 켜서 쓴다 [T21]. 따라서 Tauri M-2는 다음 중 하나로만 수행한다.
  - ① 테스트 기기가 신뢰하는 인증서로 **로컬 HTTPS** 피드를 띄운다. 배포 설정과 같은 조건으로 검증된다.
  - ② 평문 HTTP 루프백(`http://127.0.0.1`·`localhost`) 피드를 쓰면 **PoC 전용 설정 파일**(예: 별도 `tauri.conf` 오버레이)에서만 `dangerousInsecureTransportProtocol: true`를 켠다. **이 설정은 배포 빌드 설정에 넣지 않는다.** PoC 결과에는 어느 방식을 썼는지 적는다.
  - 릴리스 빌드에서 ①·② 어느 쪽도 갖추지 않고 HTTP 피드를 쓰면 업데이트 실패가 전송 설정 오류인지 실제 결함인지 구분할 수 없다. 이런 실행은 Windows·Linux 합격 판정과 macOS 실패 원인 기록에 쓰지 않는다.
- **Electron**: 공식 문서상 macOS에서는 업데이트 과정의 모든 요청에 App Transport Security(ATS)가 적용되고, 끄려면 앱 plist에 `NSAllowsArbitraryLoads`를 넣어야 한다 [E5]. macOS autoUpdater 실행은 서명 후 범위라 무서명 PoC에서는 해당하지 않지만, 서명 후 검증도 HTTPS 피드로 하고 배포 빌드에 ATS 해제를 넣지 않는다. Windows Squirrel.Windows의 피드 전송 요건(HTTP 루프백 허용 여부)은 Electron 공식 문서에 적혀 있지 않다(**미확인**, PoC에서 결과 기록). 공식 도우미 `update-electron-app`은 정적 저장소 `baseUrl`과 업데이트 서버 `host`가 **HTTPS가 아니면 거부**한다 [E14][E12]. 따라서 Electron M-2도 로컬 HTTPS 피드를 기본으로 한다. HTTP 루프백은 `autoUpdater.setFeedURL`을 직접 부르는 **실험 경로**로, Squirrel.Windows에서 실제 동작을 확인하는 데만 쓴다. 이 경로는 전송 성공을 보장하지 않는다(실패하면 전송 조건 미확인으로 기록하고 로컬 HTTPS로 다시 판정한다). 이 경로도 배포 빌드에 남기지 않는다.
- **OS 코드 서명(두 스택 공통, 유료)**
  - macOS: 배포용 서명·공증은 **Apple Developer Program 연 99달러**가 필요하다. 무료 계정은 공증이 안 돼 "확인되지 않은 앱"으로 표시된다. 서명에는 Apple 기기가 필요하다 [T11][E9].
  - Windows: 서명 없이도 실행은 되지만 브라우저 다운로드 시 SmartScreen 경고가 뜬다. **Windows 11 Smart App Control이 켜져 있으면 서명 없는 앱은 차단되고 사용자가 개별 허용할 수 없다.** 2024년부터 EV 인증서도 SmartScreen 평판을 즉시 얻지 못한다 [T10]. 인증서는 유료다(가격 **미확인**).
  - 이번 작업은 유료 서비스 사용이 금지되어 있으므로 서명 방식과 예산은 **사용자 결정 항목**이다(9장).

### 3.10 장기 유지보수·확장성

- **Electron**: 8주마다 메이저 버전이 나오고 공식 지원은 최신 3개 안정판뿐이다 [E4]. 즉 한 메이저가 지원받는 기간은 약 24주다(계산값). 보안 패치를 받으려면 **연 6회 수준의 메이저 업그레이드**를 계속 해야 한다. 대신 Chromium 보안 패치를 앱이 직접 통제한다.
- **Tauri 2**: 2.0 안정판 2024-10-02 [T12]. 웹뷰 보안 패치는 OS·WebView2가 담당한다(장점이자 통제 불가 요소). Rust 툴체인 요구 버전이 플러그인마다 있다(현재 문서 기준 Rust 1.94 이상) [T4][T9]. 3.x 출시 일정·2.x 지원 기간은 **미확인**.
- 팀 역량: 팀의 현재 주력은 Kotlin/Spring(백엔드)과 React/TS(프론트엔드)다. **Electron은 프론트엔드 개발자 혼자 전 영역을 맡을 수 있다. Tauri는 Rust 네이티브 계층의 담당자가 필요하다.** Rust 계층을 얇게(트레이, 알림 창, 프로세스, 업데이트, 토큰 보관) 유지하면 부담을 줄일 수 있다. AI 에이전트가 Rust 코드를 작성할 수 있지만, 독립 리뷰 역량도 함께 필요하다.

## 4. 대안 짧은 검토

| 대안 | 판단 | 이유 |
|---|---|---|
| **Wails v3** | 보류 | v3.0.0 안정판 [W1]. 구조가 Tauri와 같다(OS 웹뷰 + Go 백엔드). 팀은 Go도 쓰지 않으므로 Tauri 대비 이점이 작다. 공식 updater는 비교 자료 시점에 "Planned" [B1]. 공식 문서 사이트는 자동 조회가 차단되어(HTTP 403) 기능 세부는 **미확인** |
| **Flutter Desktop** | 제외 권고 | 세 데스크톱 OS 지원 [F1]. 그러나 React·Vite 코드와 디자인 시스템을 재사용할 수 없다(RQ-8 위반). 공식 updater 없음 [B1] |
| **Avalonia** | 제외 권고(단, 9장 참고) | .NET UI, Win10·11/macOS/Linux X11·Wayland 지원, 자체 렌더링(Skia) [A1]. 웹 코드 재사용 불가. Unity와 언어(C#)가 같다는 점은 게임 SDK 공유에 유리하지만, 런처 UI까지 C#으로 갈 이유는 되지 않는다 |
| Compose Multiplatform(Kotlin) | 이번 범위 외, **미검토** | 백엔드 언어와 같다는 장점이 있으나 웹 코드 재사용 불가 |

## 5. 위험

| ID | 위험 | 영향 스택 | 영향 | 완화 |
|---|---|---|---|---|
| RK-1 | Linux WebKitGTK 버전·품질이 배포판마다 달라 웹 기능 깨짐 | Tauri, Wails | 중 | 지원 배포판을 정한다(9장 UD-2). CI에서 대상 배포판 E2E |
| RK-2 | Wayland에서 알림 팝업 위치·포커스 제어 불가 | 전부 | 중 | Linux는 OS 알림으로 대체 또는 Xwayland. PoC로 확인 |
| RK-3 | Tauri 데스크톱 OS 알림의 클릭·액션 처리 미확인 | Tauri | 중 | 자체 팝업 창을 기본 알림 경로로 사용 |
| RK-4 | Rust 신규 도입에 따른 리뷰·유지보수 역량 부족 | Tauri | 중 | 네이티브 계층 범위 제한, 담당자 지정(UD-4) |
| RK-5 | Electron 메이저 업그레이드 주기(8주) 미준수 시 보안 지원 이탈 | Electron | 중 | Dependabot·CI로 정기 업그레이드 |
| RK-6 | Linux에 비밀 저장소가 없으면 Refresh Token 보호 불가 | 전부 | 상 | 감지 시 토큰 저장 거부 또는 짧은 세션만 허용 |
| RK-7 | 코드 서명 미적용 시 SmartScreen 경고·Smart App Control 차단, macOS 미공증 경고 | 전부 | 상(배포 시) | 외부 배포 직전에 예산 결정(UD-3, 2026-12-08). 내부 테스트는 무서명 |
| RK-8 | 업데이트 서명 개인 키 분실 시 기존 설치본 업데이트 불가 | Tauri(Electron도 서명 키 분실은 동일 계열 위험) | 상 | 키 백업·보관 정책, GitHub Secrets 보관 |
| RK-9 | Unity 내장 실행은 Windows 한정 | 전부 | 중 | 별도 프로세스 실행을 기본으로 설계 |
| RK-10 | 웹용 BFF 세션 구조가 데스크톱에 그대로 맞지 않음 | 전부 | 중 | 4.6에서 데스크톱 OAuth 클라이언트·토큰 흐름 결정 |
| RK-11 | `update.electronjs.org`는 공개 저장소 전제, 비공개 저장소면 자체 업데이트 호스팅 필요 | Electron | 낮음 | 정적 저장소 방식(GitHub Releases·홈서버) |

## 6. 권장안

**권장: Tauri 2를 1순위 후보로 PoC를 진행하고, Electron을 대안으로 유지한다. 스택 확정은 PoC 결과를 보고 사용자가 결정한다.**

근거:
1. **상주형 런처에 맞는 구조**: Rust 코어가 웹뷰 없이 트레이·SSE·게임 감지를 유지할 수 있다(RQ-2, RQ-6). 배포 크기가 수 MB 수준이라 [B1] 게임 런처 본체의 다운로드·업데이트 부담이 작다.
2. **게임·프로세스·파일 처리**: 게임 설치·업데이트·프로세스 감시처럼 네이티브 작업이 많은 영역(4.4)을 Rust로 직접 구현할 수 있다. 외부 실행 권한을 capability로 좁힐 수 있다 [T7][T8].
3. **보안 기본값**: 플러그인 권한은 capability로 창별 부여라 알림 팝업 창·위젯 창에 최소 권한을 줄 수 있다 [T8]. 단, 앱 자체 명령은 기본적으로 모든 창에서 호출 가능하므로 `AppManifest::commands`로 따로 좁혀야 하고, 그 효과는 G-5의 대조군 기준으로 확인한다 [T8][T19]. 업데이트 서명이 강제된다 [T4].
4. **세 OS 공식 업데이트**: Electron 내장 updater는 Linux를 지원하지 않고 macOS에서는 코드 서명이 필요하다 [E5]. Tauri는 공식 플러그인으로 세 OS를 지원한다(Linux는 AppImage) [T4].
5. **유지보수 주기**: Electron은 8주 주기 메이저 업그레이드 부담이 있다 [E4].

Tauri를 조건부로 두는 이유(Electron이 더 나은 점):
- Windows에서는 메모리 이점이 사실상 없다 [B1]. 경량성은 배포 크기 위주다.
- OS마다 웹 엔진이 달라 디자인 시스템을 WebKit에서도 검증해야 한다. Electron은 한 엔진만 맞추면 된다.
- 알림 팝업 창의 포커스·위치 제어 API는 Electron이 더 풍부하고 문서화가 잘 되어 있다 [E10].
- 팀이 Rust를 쓰지 않는다. Electron은 프론트엔드 개발자 단독으로 끝까지 맡을 수 있다.

**전환 조건**: 8장 PoC에서 G-1~G-4 중 하나라도 실패하고 단기 해결책이 없으면 Electron으로 전환을 제안한다. **G-5(팝업 권한 격리)는 보안 차단 기준이다.** 한 스택에서 G-5가 실패하면 그 스택은 수정해 G-5를 통과하기 전까지 채택 후보에서 보류한다. Tauri가 G-5를 단기에 통과하지 못하고 Electron이 통과하면 Electron 전환을 제안한다. 두 스택 모두 실패하면 스택 결정을 미루고 알림 팝업 구조(예: 팝업에서 네이티브 명령 제거, 메인 프로세스 중계)를 다시 설계해 사용자에게 올린다. Rust 도입 여부(UD-4)는 2026-12-08 사용자 결정에 따라 병행 PoC 결과로 판단한다.

## 7. 스택과 무관하게 먼저 정할 설계 원칙

- 공통 패키지(디자인 시스템, API 클라이언트, 도메인 로직)를 웹과 데스크톱이 공유하고 `PlatformAdapter`로 플랫폼 차이를 분리한다(3.3).
- 실시간 연결(SSE)·토큰·게임 프로세스 관리는 네이티브 계층에 둔다. 웹뷰는 UI만 맡는다.
- 알림은 "자체 팝업 창"을 기본, OS 알림을 보조(또는 Linux Wayland 대체)로 둔다.
- Unity 게임은 별도 프로세스 실행 + 로컬 IPC SDK를 기본으로 두고, Windows 내장 실행은 선택 기능으로만 검토한다.
- 인증은 시스템 브라우저 + PKCE + 공개 클라이언트(RFC 8252). 토큰은 OS 보안 저장소에만 둔다.

## 8. PoC 제안(UD-1: Tauri·Electron 병행)

목표: Tauri 2와 Electron 최소 앱으로 아래 통과 기준을 세 OS에서 확인하고 수치를 비교한다. 유료 서비스·계정 없이 가능한 범위만 한다(OS 코드 서명 제외). 업데이트(M-2)는 OS 코드 서명 없이 검증할 수 있는 범위가 스택·OS마다 다르므로 3.9의 표를 기준으로 한다.

| ID | 항목 | 통과 기준 |
|---|---|---|
| G-1 | 트레이 상주 + 창 닫힘 상태 SSE 수신 | 두 상태 각각에서 로컬 SSE 서버 이벤트를 받아 팝업을 표시한다. ① **숨김 상태**: 메인 창을 닫기 버튼으로 숨긴 상태(렌더러·웹뷰 살아 있음). ② **파괴 상태**: 모든 창을 파괴해 렌더러·웹뷰 프로세스가 없는 상태(OS 프로세스 목록으로 확인; Electron 렌더러, Tauri WebView2·WebKit 프로세스). 파괴 상태에서는 팝업 창을 새로 만들어 표시해야 한다. 두 스택에 같은 조건을 적용한다 |
| G-2 | 자체 알림 팝업 창 | 화면 우하단 표시, 포커스 뺏지 않음, 소리 재생, 클릭 시 메인 창을 열고 해당 경로로 이동. Windows·macOS·Linux(X11, Wayland 각각) 결과 기록 |
| G-3 | 시스템 브라우저 로그인 | 로컬 SAS(또는 개발용 인가 서버)로 Authorization Code + PKCE, 루프백 리디렉트, Refresh Token을 OS 보안 저장소에 저장 |
| G-4 | 외부 프로세스 | 더미 실행 파일 실행·종료 감지, 런처 밖에서 실행된 프로세스 감지 |
| G-5 | 알림 팝업 창 권한 격리 | **같은 빌드에서 세 가지가 모두 성립해야 한다.** ① 메인 창에서 민감한 명령(토큰 조회, 게임 실행, 창 생성)은 **성공**한다(성공 대조군). ② 같은 명령을 알림 팝업 창에서 부르면 **권한 오류로 거부**된다(조용히 빈 값을 돌려주는 것이 아니라 오류로 판별되어야 함). ③ 팝업 클릭으로 메인 창을 열고 해당 경로로 이동하는 **정상 동작은 성공**한다. **Tauri**: 앱 명령을 `AppManifest::commands`로 등록하고 [T19], 팝업 창 label에 걸리는 **모든 capability(와일드카드 포함)를 합친 권한**으로 판정한다 [T8]. 팝업에 허용된 명령은 "메인 창 열기·이동" 같은 최소 명령뿐이어야 한다. **Electron**: 메인 프로세스의 모든 민감한 `ipcMain` 핸들러가 `event.senderFrame`의 출처(origin)와 발신 창(`webContents` ID 또는 창 종류)을 허용 목록과 비교해 팝업이면 거부한다 [E1]. preload는 팝업용과 메인 창용을 분리해 팝업에는 최소 API만 노출한다 [E1]. 판정은 preload 노출 여부가 아니라 **메인 프로세스의 발신자 검증 결과**로 한다(팝업에서 IPC 채널을 직접 보내도 거부되어야 함) |
| M-1 | 측정 | 다음 네 상태의 메모리·CPU를 세 OS에서 두 스택 모두 같은 조건으로 기록한다(3.2의 미확인 수치 대체). ① 메인 창 표시 ② 팝업 표시 ③ **숨김 상태**(창 숨김, 렌더러·웹뷰 살아 있음) ④ **파괴 상태**(모든 창 파괴, 렌더러·웹뷰 없음, Electron 메인 프로세스 / Tauri Rust 코어만). ③·④는 **둘 다 측정한다.** 렌더러·웹뷰 자식 프로세스까지 합산하고, ④에서 그 프로세스가 실제로 없는지 프로세스 목록으로 확인해 기록한다 |
| M-2 | 업데이트(로컬 피드, 합격 조건) | **로컬 정적 피드**로, 3.9의 "로컬 피드의 전송 조건"에 적은 **스택별 전송 조건**(기본은 신뢰된 로컬 HTTPS. HTTP 루프백 예외는 Tauri PoC 전용 설정, Electron 실험 경로로 스택마다 다름. 배포 빌드에는 넣지 않음)을 갖춘 빌드에서 3.9 표의 "OS 코드 서명 없이 검증할 범위"를 OS별로 판정한다. **Tauri**: Windows·Linux(AppImage)는 Tauri 키로 서명한 업데이트 **적용 성공**이 합격. macOS는 적용을 **시도하고 결과와 실패 원인을 기록**하면 합격(적용 성공 불요). **Electron**: Windows는 **Squirrel.Windows** 경로로 확인·다운로드·적용 성공이 합격(MSIX 제외). macOS는 autoUpdater를 실행하지 않고 **피드·메타데이터 점검**만 통과하면 합격. Linux는 내장 경로가 없음을 기록하고 대체 경로 결과를 적는다. "OS 코드 서명 후 검증할 범위"(Electron macOS autoUpdater, MSIX, Tauri macOS 공증 빌드)는 UD-3 결정 뒤 별도로 수행한다 |
| M-2b | 업데이트(GitHub Releases 채널, 기록만) | 같은 업데이트를 GitHub Releases에 올려 Tauri `latest.json`·Electron 정적 메타데이터로 받아 본다. 결과는 기록하되 M-2 합격 조건에 넣지 않는다. 배포 저장소 공개 여부(UD-6·UD-8) 결정 뒤 다시 판정한다 |

**UD-1 결정(2026-12-08)에 따라 같은 항목을 Electron으로도 만들어 병행 비교한다.** 결과는 UD-2·UD-4 판단과 스택 확정의 근거로 쓴다.

## 9. 사용자 결정 항목

사용자 결정 2026-12-08 반영. **기술 스택은 아직 확정하지 않았다.** 아래 결정은 PoC 진행 방식과 운영 조건에 관한 것이다.

| ID | 결정 | 선택지 | 권장(검토 시점) | 상태(2026-12-08) |
|---|---|---|---|---|
| UD-1 | PoC 진행 방식 | ① Tauri만 PoC ② Tauri·Electron 병행 PoC ③ PoC 없이 결정 | ② (M-1 수치 비교) | **결정: ② Tauri·Electron 병행 PoC로 실측 비교** |
| UD-2 | Linux 지원 수준 | ① 정식 지원(배포판·Wayland 명시) ② 베타·best-effort ③ 초기 제외 | 배포판 목록(예: Ubuntu LTS)을 정한 ① 또는 ② | **결정 보류: PoC 결과를 보고 결정.** PoC는 Linux(X11·Wayland) 결과도 기록한다 |
| UD-3 | 코드 서명·공증 예산(유료) | Apple Developer Program 연 99달러, Windows 인증서(가격 미확인) 또는 Azure 서명 서비스(유료) | 공개 배포 전까지 결정. 지금은 무서명 내부 빌드 | **결정: 비용은 외부 배포 직전에 결정. 내부 테스트는 서명 없이 진행.** Tauri 업데이트 서명 키(무료)는 OS 코드 서명과 별개다. Electron의 macOS autoUpdater·MSIX 업데이트·`update.electronjs.org` 검증은 이 결정 뒤로 미룬다 [E5][E13][M1] |
| UD-4 | Rust 도입과 네이티브 계층 담당 | ① Rust 도입(담당: 백엔드 42jeelee / 프론트엔드 ggyaal / AI 에이전트 + 독립 리뷰) ② Rust 미도입 → Electron | ① 담당자 지정 | **결정 보류: UD-1 병행 PoC 결과로 판단.** 담당자 지정도 그때 한다 |
| UD-5 | Unity 실행 방식 기본값 | ① 별도 프로세스 ② Windows 한정 내장 실행 병행 | ① | **미결** |
| UD-6 | 배포·업데이트 채널 | ① GitHub Releases(저장소 공개 여부 포함) ② 홈서버·Cloudflare 정적 호스팅 ③ 스토어 | ① 또는 ② (비용 없음) | **결정: ① GitHub Releases.** 배포 저장소의 공개·비공개 여부는 미결(Electron `update.electronjs.org`는 공개 저장소 전제 [E12]). 비공개일 때의 조건은 UD-8 |
| UD-7 | 최소 OS 버전 | 예: Windows 10+, macOS 12+, Ubuntu 22.04+ | PoC 결과 후 결정 | **미결** |
| UD-8 | GitHub Releases가 비공개일 때 업데이트 파일 접근 방식 | ① 업데이트 파일만 공개 위치(공개 릴리스 저장소, 정적 호스팅)에 둠 ② 자격증명을 서버 쪽에만 둔 업데이트 서버·프록시(Electron: Nuts 등 [E12], Tauri: 동적 서버 [T4]) ③ 사용자 로그인 토큰으로 인가하는 자체 엔드포인트 | 공개·비공개 결정 후 판단 | **미결.** 조건: **배포 앱에 GitHub 자격증명(PAT, 앱 키 등)을 넣지 않는다.** 설치본에서 추출될 수 있기 때문이다. Tauri updater의 요청 헤더 기능 [T4]도 사용자별 단기 토큰에만 쓴다 |

결정에 따른 후속:
- 8장 PoC는 같은 항목(G-1~G-5, M-1·M-2·M-2b)을 Tauri 2와 Electron 양쪽으로 만든다. **M-2 합격은 로컬 정적 피드 기준**으로 판정한다. 로컬 피드는 신뢰된 로컬 HTTPS를 기본으로 한다. 평문 HTTP 루프백은 3.9의 스택별 전송 조건에 따라 Tauri는 PoC 전용 설정(`dangerousInsecureTransportProtocol` [T4][T20][T21])으로만 허용하고, Electron은 `setFeedURL` 직접 호출로 Squirrel.Windows의 실제 동작을 확인하는 **실험 경로**로만 쓴다(전송 성공을 보장하지 않음) [E5][E14]. 어느 쪽도 **배포 빌드 설정에는 넣지 않는다**. 이 전송 조건은 OS 코드 서명(UD-3)과 별개다. GitHub Releases 채널(Tauri `latest.json` [T4], Electron 정적 저장소 메타데이터 [E12])은 M-2b로 기록만 한다.
- PoC 빌드는 OS 코드 서명 없이 내부 테스트한다. Windows Smart App Control·SmartScreen, macOS 미공증 경고는 예상된 동작으로 기록한다 [T10][T11]. **두 스택에 같은 무서명 업데이트 통과 기준을 적용하지 않는다.** Electron macOS 내장 업데이트는 서명이 필수이고, Windows MSIX는 패키지 서명이 필요하며(무서명 MSIX는 테스트용 예외 경로) [M1][M2], Linux는 내장 경로가 없으므로 [E5], Electron Windows 무서명 검증은 Squirrel.Windows로 하고 3.9 표에 따라 무서명 검증 범위와 서명 후 검증 범위를 나눠 기록한다. 서명 후 검증은 UD-3(서명 비용) 결정 뒤에 한다.
- 배포 저장소를 비공개로 정하면 UD-8을 함께 결정한다. 어느 경우에도 배포 앱에 GitHub 자격증명을 넣지 않는다.
- PoC 결과 보고 시 UD-2(Linux 지원 수준)와 UD-4(Rust 도입·담당자)를 다시 사용자에게 올린다. 스택 확정도 그 시점에 사용자가 한다.

## 10. 출처

모든 링크는 2026-12-08에 원문을 받아 확인했다. 웹 검색 도구는 이번 세션에서 사용할 수 없어 공식 문서 URL을 직접 조회했다. 리뷰 반영(2026-12-09) 때 [T4][T8][E5][E12]를 다시 받아 앱 명령 기본값, 업데이트 서명 요건, OS별 지원 범위를 재확인했다. 재리뷰 반영(2026-12-09) 때 [T19][E1][E5][E13][M1][M2]를 받아 MSIX 서명 요건, `update.electronjs.org` 요건, `AppManifest::commands`, IPC 발신자 검증을 확인했다. 네 번째 재리뷰 반영(2026-12-09) 때 [E15][E16][T22][T23]으로 창 종료 기본 동작과 유휴 시간 API를 확인했다. 세 번째 재리뷰 반영(2026-12-09) 때 [T4]의 Tauri Configuration 절과 [T20][T21][E5][E14]를 확인해 로컬 피드 전송 조건을 적었다. [E12] 튜토리얼은 서명 조건을 "macOS only"로 적지만 서비스 README [E13]는 "macOS and MSIX"로 적는다. 더 엄격한 [E13]을 따른다.

Tauri 2 (공식 문서)
- [T1] Webview Versions — https://v2.tauri.app/reference/webview-versions/
- [T2] System Tray — https://v2.tauri.app/learn/system-tray/
- [T3] Prerequisites — https://v2.tauri.app/start/prerequisites/
- [T4] Updater plugin — https://v2.tauri.app/plugin/updater/
- [T5] Stronghold plugin — https://v2.tauri.app/plugin/stronghold/
- [T6] Embedding External Binaries (sidecar) — https://v2.tauri.app/develop/sidecar/
- [T7] Shell plugin — https://v2.tauri.app/plugin/shell/
- [T8] Capabilities — https://v2.tauri.app/security/capabilities/
- [T9] Notification plugin — https://v2.tauri.app/plugin/notification/
- [T10] Windows Code Signing — https://v2.tauri.app/distribute/sign/windows/
- [T11] macOS Code Signing — https://v2.tauri.app/distribute/sign/macos/
- [T12] Tauri 2.0 Stable Release (2024-10-02) — https://v2.tauri.app/blog/tauri-20/
- [T13] Configuration reference (window config) — https://v2.tauri.app/reference/config/
- [T14] Single Instance plugin — https://v2.tauri.app/plugin/single-instance/
- [T15] Autostart plugin — https://v2.tauri.app/plugin/autostart/
- [T16] Deep Linking plugin — https://v2.tauri.app/plugin/deep-linking/
- [T17] Security overview — https://v2.tauri.app/security/
- [T18] Content Security Policy — https://v2.tauri.app/security/csp/
- [T19] `tauri_build::AppManifest` (docs.rs, `commands`) — https://docs.rs/tauri-build/latest/tauri_build/struct.AppManifest.html
- [T20] tauri-apps/plugins-workspace `plugins/updater/src/updater.rs`(v2 브랜치, 릴리스 빌드의 `InsecureTransportProtocol` 오류) — https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/src/updater.rs
- [T21] tauri-apps/plugins-workspace updater 테스트 설정(`dangerousInsecureTransportProtocol: true`, `http://localhost:3007`) — https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/tests/app-updater/tauri.conf.json
- [T22] `tauri::RunEvent::ExitRequested`·`ExitRequestApi::prevent_exit` (docs.rs) — https://docs.rs/tauri/latest/tauri/enum.RunEvent.html
- [T23] Tauri 공식 플러그인 목록(유휴 시간 기능 없음) — https://v2.tauri.app/plugin/ · https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins

Electron (공식 문서)
- [E1] Security checklist — https://www.electronjs.org/docs/latest/tutorial/security
- [E2] Process Sandboxing — https://www.electronjs.org/docs/latest/tutorial/sandbox
- [E3] safeStorage — https://www.electronjs.org/docs/latest/api/safe-storage
- [E4] Electron Releases (timelines) — https://www.electronjs.org/docs/latest/tutorial/electron-timelines
- [E5] autoUpdater — https://www.electronjs.org/docs/latest/api/auto-updater
- [E6] Tray — https://www.electronjs.org/docs/latest/api/tray
- [E7] Process Model — https://www.electronjs.org/docs/latest/tutorial/process-model
- [E8] utilityProcess — https://www.electronjs.org/docs/latest/api/utility-process
- [E9] Code Signing — https://www.electronjs.org/docs/latest/tutorial/code-signing
- [E10] BrowserWindow — https://www.electronjs.org/docs/latest/api/browser-window
- [E11] Notification — https://www.electronjs.org/docs/latest/api/notification
- [E12] Updating Applications — https://www.electronjs.org/docs/latest/tutorial/updates
- [E13] update.electronjs.org README(Requirements: macOS·MSIX 코드 서명) — https://github.com/electron/update.electronjs.org
- [E14] electron/update-electron-app **소스 코드** `src/index.ts`(공식 문서가 아닌 Electron 조직 저장소의 코드. `baseUrl`·`host`는 HTTPS URL만 허용) — https://github.com/electron/update-electron-app/blob/main/src/index.ts
- [E15] app (`window-all-closed` 이벤트: 구독하지 않으면 모든 창이 닫힐 때 앱 종료) — https://www.electronjs.org/docs/latest/api/app
- [E16] powerMonitor (`getSystemIdleTime`, `getSystemIdleState`) — https://www.electronjs.org/docs/latest/api/power-monitor

Microsoft (공식 문서)
- [M1] MSIX app package signing overview — https://learn.microsoft.com/en-us/windows/msix/package/signing-package-overview
- [M2] Create an unsigned MSIX package — https://learn.microsoft.com/en-us/windows/msix/package/unsigned-package

기타
- [U1] Unity Player command line arguments (`-parentHWND`, Windows only) — https://docs.unity3d.com/Manual/PlayerCommandLineArguments.html
- [U2] Unity as a Library — https://docs.unity3d.com/Manual/UnityasaLibrary.html
- [R1] RFC 8252, OAuth 2.0 for Native Apps — https://www.rfc-editor.org/rfc/rfc8252
- [B1] Elanis, web-to-desktop-framework-comparison(공개 CI 벤치마크, 빈 앱 기준, 자료 자체가 오차를 명시) — https://github.com/Elanis/web-to-desktop-framework-comparison
- [W1] Wails README(v3.0.0 Stable 표기) — https://github.com/wailsapp/wails
- [F1] Flutter desktop support — https://docs.flutter.dev/platform-integration/desktop
- [A1] Avalonia docs (Avalonia 12) — https://docs.avaloniaui.net/docs/welcome

## 11. 이번 검토에서 확인하지 못한 것

- 실제 Project-B 화면 기준 메모리·CPU, 숨김 상태·파괴 상태(렌더러·웹뷰 없음) 각각의 상주 유휴 비용(두 스택 모두). Tauri 유휴 시간 조회용 커뮤니티 크레이트 성숙도.
- Tauri 데스크톱 OS 알림의 클릭 처리, Tauri의 Wayland 창 위치·포커스 동작, "포커스 뺏지 않는 표시"의 OS별 동작.
- Electron `setLoginItemSettings`의 Linux 지원, `requestSingleInstanceLock` 원문, electron-builder/electron-updater 원문.
- OS 코드 서명 없는 macOS 빌드에서 Tauri updater 적용 후 Gatekeeper 동작, 무서명 Windows 빌드에서 Electron Squirrel.Windows·MSIX 업데이트의 실제 동작, Electron Squirrel.Windows 피드의 HTTP 루프백 허용 여부(`setFeedURL` 직접 호출 실험 경로로 확인하며, 전송 성공은 보장되지 않는다).
- Tauri 3.x 일정과 2.x 지원 기간, OS 키체인용 Rust 크레이트 성숙도.
- Windows 코드 서명 인증서·서명 서비스 가격.
- Wails 공식 문서 세부(자동 조회 HTTP 403), Flutter·Avalonia의 트레이·알림 지원 수준.
- 사용자 활동 감지에 필요한 macOS 권한 범위.
