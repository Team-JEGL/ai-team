# Project-B 로드맵

- 상태: 초안(2026-12-08, 2026-12-09 사용자 결정 PB-D-01·02·07·08 반영). 단계와 순서는 제안이다. 구현 착수와 기술 스택 확정은 사용자와 협의한 뒤에 한다(사용자 지시 4.7).
- Common Platform 로드맵(E0~E9, `docs/common-platfom/ROADMAP.md`)과 번호가 겹치지 않도록 Project-B 단계는 `B0`~`B8`로 적는다. Common Platform ROADMAP에는 행을 추가하지 않았다.
- 항목 번호: 요구사항은 [REQUIREMENTS](REQUIREMENTS.md)의 FR·NFR, 영향은 [ARCHITECTURE_IMPACT](ARCHITECTURE_IMPACT.md)의 A-1~A-8, 스택 결정은 PR #44 `TECH_STACK_COMPARISON.md`의 UD 번호다.

## 0. 프론트엔드 Figma 승인 게이트 (필수)

Project-B의 **제품 화면** 구현은 Common Platform과 **같은 Figma 승인 게이트**를 따른다([common-platfom/AGENTS](../common-platfom/AGENTS.md) "V4.1 FRONTEND START GATE", "프론트엔드 승인 상태").

| 항목 | 현재 값 |
|---|---|
| `FRONTEND_IMPLEMENTATION_APPROVED` | `false` |
| `FIGMA_HANDOFF_STATUS` | `IN_PROGRESS` |
| Project-B 화면 Task 상태 | `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` |

- 승인 전 허용: 요구사항·API 요구사항·화면 목록·작업 계획 문서화, 서버 측 계약(OpenAPI) 작업, 디자인과 무관한 기술 검증 계획.
- 승인 전 금지: 사용자용 React UI 구현, 디자인 기반 코드 생성, 화면 구현 Task의 에이전트·워크플로 위임, Figma 편집.
- 이 문서 작성, 기술 스택 결정, 백엔드 승인, Figma 링크 공유, 시간 경과는 프론트 구현 승인이 아니다.
- 화면 구현을 시작할 때 Manager는 AGENTS §3.3의 질문을 그대로 하고, 사용자가 승인한 화면 범위와 Figma 프레임 `node-id` 링크만 해제한다.
- **기술 PoC(B1)는 Figma 게이트에서 제외한다(PB-D-07, 2026-12-09 사용자 결정).** PoC는 기술 동작(트레이, 백그라운드, 알림 팝업 창, SSE, 로그인, 업데이트 등)을 검증하는 시제품이다. PoC 코드와 화면을 제품 화면으로 옮겨 쓰지 않고, 제품 화면은 기존 게이트를 그대로 유지한다. 이 제외는 Project-B PoC에만 적용되며 Common Platform AGENTS의 게이트 상태 값은 바꾸지 않는다.

## 1. 단계별 로드맵

| 단계 | 목표 | 주요 산출물 | 선행 조건 | 게이트 |
|---|---|---|---|---|
| **B0 기획** (진행 중) | 요구사항·영향 검토·로드맵, 스택 비교 | 이 문서 묶음, PR #44 | — | — |
| **B1 기술 PoC** | Tauri·Electron 병행 실측 비교(UD-1) | PoC 결과 보고서(메모리·CPU, 트레이, 백그라운드, 알림 팝업 창, 다중 창, SSE 상시 연결, 시스템 브라우저 + PKCE 로그인, 토큰 OS 저장소 보관, 자동 업데이트, Linux X11·Wayland) | B0 리뷰 (PB-D-07로 게이트 제외 확정) | 사용자: 스택 확정(UD-2·UD-4·UD-7 포함) |
| **B2 플랫폼 연동 설계** | Common Platform 쪽 변경안을 계약 수준으로 확정 | 데스크톱 공개 클라이언트 설계(A-1), web-bff Bearer 경로 계약(쿠키·CSRF 경로와 분리, A-2), SSE 상한과 Bearer 경로 SSE 중계(A-3), 알림 `target`(A-4), 세션 메타데이터(A-6), SECURITY 갱신, ARCHITECTURE·SERVICE_OWNERSHIP의 web-bff 책임 문구 갱신 PR | PB-D-01(ADR 049)·02 확정, PB-D-04, B1의 SAS 확인 결과 | 사용자: 인증/보안·서비스 책임 변경 승인 |
| **B3 플랫폼 연동 구현(백엔드)** | 데스크톱이 실제로 붙을 수 있게 백엔드 변경 | auth-service 공개 클라이언트, web-bff Bearer 경로·SSE 중계(PB-D-02), notification 상한·계약 확장. 각 TDD·독립 리뷰·PR | B2 승인 | 백엔드라 Figma 게이트와 무관. 저장소별 병합 규칙 적용 |
| **B4 앱 골격** | 데스크톱 앱 저장소와 기반 구조 | 저장소 생성, 공유 패키지 구조(A-8), 로그인·토큰 보관·세션, 단일 SSE 연결과 창 간 IPC, 트레이, 백그라운드, 자동 업데이트 파이프라인(GitHub Releases) | 스택 확정, PB-D-03, B3의 인증 부분 | **Figma 게이트**(화면 부분). 디자인 무관 계층만 먼저 할지 사용자 확인 |
| **B5 알림** | 별도 알림 팝업 창, 소리, 클릭 이동, 창이 닫혀도 수신(트레이 상주까지, PB-D-08) | FR-NOTI-01·03·04·05·07 | B4, 알림 팝업 디자인 승인 | **Figma 게이트** |
| **B6 데스크톱 고유 기능 확장** | 동의 기반 활동 감지, 위젯, 접속 상태 | FR-DESK-04~06. 서버 저장이 필요하면 소유 서비스 결정 후 | PB-D-05·06 | Figma 게이트, 개인정보 정책 결정 |
| **B7 게임 연동** | 게임 실행·상태 감지·계정 연동·업적 연동 | FR-GAME-01~07. 구현 방식은 이 단계 기획에서 정한다 | Common Platform E9-03(Project-C 연동 계약), UD-5 | 추후 기획 |
| **B8 외부 배포** | 서명·공증된 공개 배포 | 코드 서명, 배포 저장소 공개 여부 결정, 릴리스 절차 | UD-3(비용), UD-6 잔여, 운영 승인 | 사용자: 비용·배포 승인 |

추후 기획 항목(알림 종류별 설정, 방해 금지 모드, 앱 완전 종료 상태의 알림 수신 — PB-D-08)은 B5 이후 별도 기획으로 다룬다. 단계 번호를 미리 두지 않는다.

### 1.1 병렬 가능한 작업

- B0 리뷰 동안: PR #44 리뷰, 남은 PB-D 결정 요청은 동시에 진행할 수 있다.
- B1 동안: B2의 문서 설계(계약 초안 작성)는 PoC 결과 없이도 시작할 수 있다. 단, SAS 동작 확인(A-1의 미확인 3건)이 필요한 부분은 PoC 결과를 기다린다.
- B3의 auth-service·notification-service 작업은 서로 독립이라 병렬로 할 수 있다. web-bff Bearer 경로 작업(PB-D-02)도 auth의 공개 클라이언트 토큰 형식(`client_id`·`aud`)이 정해지면 병렬로 할 수 있다.
- Common Platform의 기존 E1~E9 작업을 Project-B 때문에 멈추지 않는다. Project-B 변경은 기존 작업과 같은 저장소를 건드릴 때만 순서를 조정한다.

## 2. 기존 프로젝트와의 의존성

### 2.1 Common Platform

| 대상 | Project-B가 필요로 하는 것 | 현재 상태 | 관련 |
|---|---|---|---|
| auth-service | 데스크톱 공개 클라이언트(PKCE), redirect 규칙, 공개 클라이언트 Refresh Token, 세션 기기 메타데이터 | 없음. redirect는 web-bff만, 모든 클라이언트가 기밀 클라이언트 | A-1, A-6, PB-D-02·04 |
| web-bff | 화면 조합 API의 클라이언트 중립 계약, 쿠키·CSRF 경로와 분리된 Bearer 경로(PB-D-02), Bearer 경로 SSE 중계 | 쿠키·CSRF·단일 origin. 프로필 프록시만 구현, SSE 중계는 초안만 | A-2, A-3 |
| notification-service | SSE 상시 연결, 사용자·클라이언트별 상한, 알림 대상 정보, 읽음 변경 이벤트 | SSE 구현됨. 사용자별 상한 2, 알림 대상 정보 없음 | A-3, A-4 |
| user-service 등 도메인 서비스 | Bearer JWT로 같은 API 사용 | 클라이언트 중립(확인한 범위: user, notification) | A-2 |
| activity-service(계획) 등 | 접속·활동 상태 저장(필요 시) | 설계 없음 | A-5, PB-D-05 |
| platform-web(미생성) | 공유 패키지·디자인 토큰을 함께 쓸 구조 | 저장소 없음(D-V41-08, 프론트 승인 때 생성) | A-8, PB-D-03 |
| Common Design System(Figma) | 데스크톱 전용 요소(알림 팝업, 트레이, 위젯) 포함 여부 | 작업 중(`IN_PROGRESS`), 미확인 | A-8 |
| platform-common·contracts | OpenAPI·JSON Schema 산출물로 TypeScript 클라이언트 생성 | 공통 계약 산출물 존재. TS 생성은 아직 없음 | A-8 |
| infrastructure | 데스크톱이 쓰는 web-bff Bearer 경로 노출 | 라우팅 설정 미확인 | A-2 |
| Common Platform 결정 대기 항목 | Q-11(정지 시 세션 폐기), Q-22(외부 메신저), Q-28(배포 자원), Q-34(Admin 앱), Q-36(보존기간 등) | 결정 대기 | A-3·A-4·A-5·A-6·A-7 |

### 2.2 Project-C

- Project-C(Creature World)는 독립 프로젝트로 유지한다. Project-B는 Project-C 코드를 포함하거나 구현하지 않는다.
- 연동은 Common Platform의 API·이벤트 계약으로만 한다(PLATFORM_REQUIREMENTS.md:30-32). Common Platform 쪽 연동 계약은 E9-03(`ResourceRef.namespace = project-c`)이다.
- 따라서 B7 게임 연동은 E9-03 이후다. Project-C가 Unity 기반인지, 배포 형태가 무엇인지는 이 문서에서 미확인이다.

### 2.3 AI Team 운영

- 에이전트 배정·리뷰·병합은 기존 정책(`policies/global-instructions.md`, common-platfom/AGENTS)을 따른다. 구현과 리뷰는 다른 AI가 한다.
- 저장소 계정: 프론트 ggyaal. 네이티브 계층(Rust 등) 담당은 UD-4로 미정이다.
- 저장소 카탈로그 등록은 PB-D-03 결정 후 한다.

## 3. 위험

| ID | 위험 | 영향 | 대응 |
|---|---|---|---|
| RB-1 | SAS가 공개 클라이언트에 Refresh Token을 주지 않거나 loopback 포트 변동을 허용하지 않음 | 백그라운드 유지(FR-AUTH-05) 불가 | B1에서 먼저 확인. 필요 시 SAS 표준 확장 지점 범위 안에서 설계(프로토콜 직접 구현 금지) |
| RB-2 | SSE 사용자별 상한 때문에 웹·데스크톱 동시 사용 시 429 | 알림 누락처럼 보임 | B3에서 상한 기준 변경 |
| RB-3 | 프론트 게이트가 길어져 B4 이후가 멈춤 | 일정 지연 | PoC는 게이트 제외(PB-D-07)라 B1은 진행 가능. B4의 디자인 무관 계층(인증, IPC, SSE, 업데이트)을 먼저 할 수 있는지는 B4 착수 때 사용자 확인 |
| RB-4 | platform-web을 웹 전용으로 먼저 만들어 공유 구조가 늦게 정해짐 | 중복 구현, 분리 비용 | PB-D-03을 platform-web 생성 전에 결정 |
| RB-5 | 활동 감지가 개인정보 문제를 일으킴 | 신뢰·법적 위험 | 동의·철회·최소 수집, 1단계는 기기 내 처리 |
| RB-6 | OCI 자원 압박(Q-28)에서 신규 서비스 추가 | 운영 자원 초과 | PB-D-02로 desktop-bff를 만들지 않고 web-bff를 확장한다 |
| RB-7 | web-bff에서 Bearer 경로와 쿠키 경로가 섞여 인증 우회가 생김 | 보안 사고 | 경로 접두사·필터 체인 분리, 교차 인증 거부 테스트, 독립 보안 리뷰(ARCHITECTURE_IMPACT A-2) |

## 4. 사용자 결정 필요 항목

### 4.1 확정된 결정 (2026-12-09)

| ID | 결정 | 반영 |
|---|---|---|
| PB-D-01 | 웹·데스크톱 동등 원칙을 Common Platform DECISIONS에 **ADR 049**로 기록한다. 아키텍처 원칙 변경이므로 **수동 승인 대상**이다 | `docs/common-platfom/DECISIONS.md` "Project-B 결정", ARCHITECTURE_IMPACT 1장 |
| PB-D-02 | 데스크톱 API 진입은 **web-bff에 Bearer 경로를 추가**한다. 이 경로는 **쿠키·CSRF 경로와 분리**한다. desktop-bff는 만들지 않는다 | ARCHITECTURE_IMPACT A-2·A-3, REQUIREMENTS FR-DATA-04, 이 문서 B2·B3 |
| PB-D-07 | **기술 PoC는 Figma 게이트에서 제외**한다. **제품 화면은 기존 게이트를 유지**한다 | 이 문서 0장, REQUIREMENTS FR-UI-03, ARCHITECTURE_IMPACT A-8 |
| PB-D-08 | "메인 창이 닫혀도 알림"의 범위는 **트레이 상주까지**다. **앱 완전 종료 상태의 수신은 비범위(추후 기획)**다 | REQUIREMENTS FR-NOTI-05·06, ARCHITECTURE_IMPACT A-4, 이 문서 B5 |

이 밖에 이미 결정된 사항(다시 묻지 않음): 인증 서버 SAS 유지(D-V41-01), Tauri·Electron 병행 PoC(UD-1), 배포 채널 GitHub Releases(UD-6), 코드 서명 비용은 외부 배포 직전 결정·내부 테스트 무서명(UD-3).

### 4.2 남은 결정

권장안은 제안일 뿐 확정이 아니다. 스택 관련 결정(UD)은 PR #44에서 관리하므로 여기서는 번호만 참조한다.

| ID | 결정할 것 | 선택지 | 권장(후보) | 필요 시점 |
|---|---|---|---|---|
| PB-D-03 | 저장소 구조·이름·카탈로그 등록 | (a) 프론트 모노레포(웹·데스크톱·공유 패키지) (b) 앱별 저장소 + 공유 패키지 저장소. 카탈로그는 Common Platform과 같은 목록 또는 별도 | (a). platform-web 생성 시점(D-V41-08)과 함께 결정 | B4 전, platform-web 생성 전 |
| PB-D-04 | 데스크톱 세션 수명 | Refresh Token 절대 수명(예: 현행 30일 유지 여부), 유휴 기준, 원격 폐기 반영 방식 | 현행 30일 + 회전·재사용 감지 유지, 절대 수명은 PoC 후 | B2 |
| PB-D-05 | 접속 상태(presence) 제공 여부와 소유 서비스 | 미제공 / activity 모듈 / social 일부 / 신규 서비스 | 1단계 미제공. 필요 시 기존 서비스 모듈 | B6 전 |
| PB-D-06 | 활동 감지 범위·서버 전송·보존·공개 | 기기 내 처리만 / 본인 기록 저장 / 다른 사용자 공개 | 1단계 기기 내 처리만 | B6 전 |
| PB-D-09 | 알림 팝업과 OS 알림의 관계 | 자체 팝업 창만 / OS 알림만 / 둘 다(설정) | 둘 다 지원, 기본은 자체 팝업 | B5 디자인 전 |
| PB-D-10 | Project-B 정식 이름 | — | — | 저장소 생성 전 |
| UD-2 | Linux 지원 수준 | PR #44 참조 | PoC 후 | B1 결과 후 |
| UD-4 | Rust 도입과 네이티브 계층 담당 | PR #44 참조 | PoC 후 | B1 결과 후 |
| UD-5 | Unity 실행 방식 기본값 | PR #44 참조 | 별도 프로세스 | B7 전 |
| UD-6 잔여 | 배포 저장소 공개 여부 | PR #44 참조 | — | B4 업데이트 파이프라인 전 |
| UD-7 | 최소 OS 버전 | PR #44 참조 | PoC 후 | B1 결과 후 |

## 5. 다음 작업

1. 이 문서 묶음의 독립 리뷰(작성 AI와 다른 AI).
2. ADR 049가 들어 있는 이 PR은 수동 승인 대상이다. 사용자가 직접 검토하고 병합한다.
3. B1 PoC 착수(PB-D-07로 게이트 제외 확정). PoC 항목은 PR #44 8장과 이 문서 1장의 B1 산출물을 합친다. 특히 A-1의 SAS 미확인 3건을 첫 확인 대상으로 둔다.
4. B1과 병렬로 B2 계약 초안(데스크톱 공개 클라이언트, 쿠키·CSRF 경로와 분리된 web-bff Bearer 경로, SSE 상한·중계, 알림 `target`) 작성. PB-D-04는 B2 전에 결정을 요청한다.
