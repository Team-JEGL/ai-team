# Project-B PoC 사람이 확인하는 항목

측정 스크립트가 이 파일을 결과 디렉터리에 `checklist.md`로 복사한다. **복사본**의 "결과" 칸에 `통과` / `실패` / `해당 없음` 중 하나를 쓰고, 필요하면 "메모"에 관찰 내용을 적는다.
다 채운 뒤 `node measure/report.mjs <결과 디렉터리>`를 다시 실행하면 `result.json`·`result.md`에 합쳐진다. 비워 둔 칸은 "사용자 측정"으로 남는다.

준비: `node mock-server/server.mjs`를 띄운 상태에서(측정 스크립트 실행 중이면 이미 떠 있다) 앱을 하나씩 실행한다.
- Electron: `electron/out/poc-electron-<플랫폼>-<아키텍처>/poc-electron[.exe]` (macOS는 `.app`)
- Tauri: `tauri/target/release/poc-tauri[.exe]` (macOS는 `tauri/target/release/bundle/macos/poc-tauri.app`)
알림 보내기: 브라우저 주소창이나 터미널에서 `http://127.0.0.1:8787/notify?title=hello&id=n1`

| ID | 항목 | 스택 | 확인 방법 | 결과 | 메모 |
|---|---|---|---|---|---|
| G-1a | 트레이 아이콘 표시와 메뉴(메인 창 열기·테스트 알림·종료) | electron | 트레이(Windows 숨김 영역, macOS 메뉴 막대, Linux 패널)에서 아이콘을 찾아 메뉴 세 개를 모두 눌러 본다 | | |
| G-1a | 트레이 아이콘 표시와 메뉴(메인 창 열기·테스트 알림·종료) | tauri | 위와 같음 | | |
| G-1b | 메인 창 X로 닫은 뒤에도 알림 수신 | electron | X로 닫고(숨김) 알림 URL 호출 → 팝업이 뜨는지 | | |
| G-1b | 메인 창 X로 닫은 뒤에도 알림 수신 | tauri | 위와 같음 | | |
| G-2a | 팝업 위치: 화면 우하단, 항상 위 | electron | 다른 창을 최대화한 상태에서 알림 → 위치와 겹침 확인. Wayland는 위치가 다를 수 있음(앱 로그의 요청/실제 위치 기록) | | |
| G-2a | 팝업 위치: 화면 우하단, 항상 위 | tauri | 위와 같음 | | |
| G-2b | 팝업이 입력 포커스를 뺏지 않음 | electron | 메모장 등에 글자를 계속 치는 중에 알림 → 입력이 끊기지 않는지 | | |
| G-2b | 팝업이 입력 포커스를 뺏지 않음 | tauri | 위와 같음 | | |
| G-2c | 알림 소리 | electron | 스피커를 켜고 알림 → 소리가 들렸는지. 팝업 하단의 "소리 played/blocked" 표시도 적는다 | | |
| G-2c | 알림 소리 | tauri | 위와 같음(WebKit 계열은 blocked일 수 있음, F-5) | | |
| G-2d | 팝업 클릭 → 해당 화면 이동 | electron | 팝업 본문 클릭 → 메인 창이 열리고 상단 경로 `/notifications/n1`, "알림 상세: n1" | | |
| G-2d | 팝업 클릭 → 해당 화면 이동 | tauri | 위와 같음 | | |
| G-3a | 시스템 브라우저 로그인(PKCE S256, 127.0.0.1 임의 포트) | electron | 로그인 화면 → "브라우저로 로그인" → 기본 브라우저에서 "승인" → 앱으로 돌아오고 `refresh token 저장: 있음` | | |
| G-3a | 시스템 브라우저 로그인(PKCE S256, 127.0.0.1 임의 포트) | tauri | 위와 같음 | | |
| G-3b | 토큰 갱신(회전) | electron | "토큰 갱신" → 성공 로그 | | |
| G-3b | 토큰 갱신(회전) | tauri | 위와 같음 | | |
| G-3c | 토큰이 OS 보안 저장소에 있음 | electron | 상태 화면의 저장소 이름 기록(Linux는 `basic_text`면 실패: 평문 대체). Windows는 DPAPI 암호화 파일, macOS는 키체인 "poc-electron Safe Storage" 항목 | | |
| G-3c | 토큰이 OS 보안 저장소에 있음 | tauri | Windows 자격 증명 관리자 / macOS 키체인 접근 / Linux seahorse에서 `dev.teamjegl.projectb.poc` 항목 확인 | | |
| G-4a | 외부 프로그램 실행과 종료 감지(Unity 게임 대리) | electron | 프로세스 화면 → "더미 실행"(8초) → 시작·종료(code 0) 로그 | | |
| G-4a | 외부 프로그램 실행과 종료 감지(Unity 게임 대리) | tauri | 위와 같음 | | |
| G-4b | 런처 밖에서 실행한 프로그램 감지 | electron | "런처 밖 프로세스 감시 켜기" → 터미널에서 `node dummy/poc-dummy-app.mjs 15` → 감지·사라짐 로그 | | |
| G-4b | 런처 밖에서 실행한 프로그램 감지 | tauri | 위와 같음 | | |
| G-5v | G-5 팝업이 눈에 보이게 떴다가 메인 창으로 이동 | electron | 측정 스크립트의 G-5 단계 중 화면을 본다(자동 판정은 result.json `g5`) | | |
| G-5v | G-5 팝업이 눈에 보이게 떴다가 메인 창으로 이동 | tauri | 위와 같음 | | |
| M-2w | 무서명 설치·업데이트 시 OS 경고(SmartScreen, Gatekeeper 등) | electron | 나온 경고 문구와 우회 방법을 메모에 적는다 | | |
| M-2w | 무서명 설치·업데이트 시 OS 경고(SmartScreen, Gatekeeper 등) | tauri | 위와 같음 | | |
| P-1 | 설치 파일로 설치·실행 | electron | Windows Squirrel Setup.exe / macOS·Linux는 zip 풀어서 실행 | | |
| P-1 | 설치 파일로 설치·실행 | tauri | Windows NSIS·MSI / macOS dmg / Linux deb·AppImage 중 해 본 것 | | |
