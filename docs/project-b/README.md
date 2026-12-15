# Project-B — 데스크톱 애플리케이션 (기획)

- 상태: **초기 기획 단계(2026-12-08).** 구현과 기술 스택 확정은 사용자와 협의한 뒤에 한다(사용자 지시 4.7).
- 근거: 사용자 지시 "AI Team — Manager Handover & New Project" 4장. 2026-12-08 사용자 결정을 반영했다.
- 확인하지 못한 내용은 `미확인`으로 적었다. 추측으로 채우지 않았다.

## 문서

| 문서 | 내용 |
|---|---|
| [README](README.md) (이 파일) | 목적, 범위, 비범위, 용어, 확정된 전제 |
| [REQUIREMENTS](REQUIREMENTS.md) | 기능·비기능 요구사항. 항목마다 확정·미확정·추후 기획을 표시 |
| [ARCHITECTURE_IMPACT](ARCHITECTURE_IMPACT.md) | Common Platform에서 웹 클라이언트에 묶인 지점과 영향, 개선안. 읽기 전용 조사이며 아키텍처는 바꾸지 않음 |
| [ROADMAP](ROADMAP.md) | 단계별 로드맵, 기존 프로젝트와의 의존성, 사용자 결정 필요 항목 |
| `TECH_STACK_COMPARISON.md` | 기술 스택 비교(4.5). **PR #44에서 다룬다(브랜치 `cez/7f17772d`).** 이 문서 묶음은 그 내용을 되풀이하지 않고 결정 결과만 참조한다 |

## 1. 목적 (사용자 지시 4.1)

Common Platform의 백엔드와 공통 서비스를 쓰는 데스크톱 애플리케이션을 만든다.

- 웹과 데스크톱을 **처음부터 동등한 핵심 플랫폼**으로 다룬다.
- 데스크톱 앱을 웹 서비스의 보조 수단으로 한정하지 않는다. 웹 페이지를 감싸기만 하는 형태로 한정하지도 않는다.

## 2. 기본 설계 방향 (사용자 지시 4.2)

1. Common Platform과 같은 사용자 계정을 쓴다.
2. 기존 인증·인가 체계를 공유한다.
3. 기존 백엔드 API와 서비스를 활용한다.
4. 웹과 데스크톱 사이의 데이터를 동기화한다.
5. 공통 디자인 시스템을 쓴다.
6. 플랫폼별 UI/UX와 기능 차이를 허용한다.
7. 공통 비즈니스 로직을 중복 구현하지 않는다.
8. 데스크톱 고유 기능을 확장할 수 있게 한다.

## 3. 확정된 전제

| 항목 | 내용 | 근거 |
|---|---|---|
| 인증 서버 | Spring Authorization Server(SAS)를 유지한다. Keycloak은 도입 대상이 아니며 외부 IdP와 OIDC로 연계할 때의 후보로만 기록한다 | ADR 009, D-V41-01(2026-12-01 확정, 2026-12-08 재확인) |
| 기술 스택 | **미확정.** Tauri와 Electron을 병행 PoC해 실측 비교한 뒤 사용자가 확정한다 | PR #44 UD-1(2026-12-08 결정) |
| 배포·업데이트 채널 | GitHub Releases. 배포 저장소의 공개 여부는 미결이다 | PR #44 UD-6(2026-12-08 결정) |
| 코드 서명 비용 | 외부 배포 직전에 결정한다. 내부 테스트는 서명 없이 진행한다 | PR #44 UD-3(2026-12-08 결정) |
| 프론트엔드 시작 게이트 | Common Platform과 같은 Figma 승인 게이트를 따른다. `FRONTEND_IMPLEMENTATION_APPROVED = false`, `FIGMA_HANDOFF_STATUS = IN_PROGRESS`이다. 사용자가 범위를 명시해 승인하기 전에는 제품 화면을 구현하지 않는다. 기술 PoC는 게이트에서 제외한다(PB-D-07, 2026-12-09) | [common-platfom/AGENTS](../common-platfom/AGENTS.md) "V4.1 FRONTEND START GATE"·"프론트엔드 승인 상태" |
| 웹·데스크톱 동등 | Common Platform DECISIONS ADR 049로 기록했다. 아키텍처 원칙 변경이므로 수동 승인 대상이다 | PB-D-01(2026-12-09) |
| 데스크톱 API 진입 | web-bff에 Bearer 경로를 추가하고 쿠키·CSRF 경로와 분리한다 | PB-D-02(2026-12-09) |
| 창이 닫혀도 알림 수신 범위 | 트레이 상주까지. 앱 완전 종료 상태의 수신은 비범위(추후 기획) | PB-D-08(2026-12-09) |
| 기존 아키텍처 | 이 단계에서는 Common Platform 아키텍처를 바꾸지 않는다. 필요한 변경은 영향 범위와 개선안으로만 정리한다 | 사용자 지시 4.6, common-platfom/AGENTS "사용자 승인 필요" |

## 4. 범위 (이번 단계)

사용자 지시 4.7에 따른 초기 작업만 한다.

- Project-B 신규 프로젝트 등록을 위한 기획 정리(이 문서)
- 요구사항 문서([REQUIREMENTS](REQUIREMENTS.md))
- 기존 Common Platform 아키텍처와의 연동 검토([ARCHITECTURE_IMPACT](ARCHITECTURE_IMPACT.md))
- 개발 로드맵과 기존 프로젝트와의 의존성 정리([ROADMAP](ROADMAP.md))
- 기술 스택 조사·비교는 PR #44가 맡는다

제품 범위로는 데스크톱 클라이언트 하나를 대상으로 한다. 4.3의 데스크톱 고유 기능과 4.4의 게임 연동 확장성을 설계에 반영한다.

## 5. 비범위

| 항목 | 이유 |
|---|---|
| 기술 스택 확정 | PoC 결과를 보고 사용자가 확정한다(4.5, 4.7, UD-1) |
| 데스크톱 앱 구현, 저장소 생성 | 사용자 협의 후 진행(4.7). 화면 구현은 Figma 게이트 대상이다 |
| Common Platform 아키텍처·계약·서비스 코드 변경 | 이번 작업은 영향 분석까지만 한다(4.6) |
| 인증 서버 교체(Keycloak 도입 등) | D-V41-01로 SAS 유지가 확정됐다 |
| 모바일 앱 | 지시 범위 밖. Common Platform v1.0 요구사항도 제외한다(PLATFORM_REQUIREMENTS.md:805) |
| 실시간 채팅, 일반 DM, 음성·영상 통화 | Common Platform 범위 제외 항목(ADR 047)을 그대로 따른다 |
| 알림 종류별 설정, 방해 금지 모드의 세부 기능 | 추후 기획(4.3) |
| 게임 연동의 구체적 구현 방식 | 아직 정하지 않았다(4.4). 확장 지점만 남긴다 |
| Project-C 구현 | Project-C는 독립 프로젝트다. Common Platform AGENTS의 금지 목록에 Project-C 구현이 있다 |

## 6. 용어

| 용어 | 뜻 |
|---|---|
| Project-B | 이번에 새로 추가한 데스크톱 애플리케이션 프로젝트. 정식 제품명은 미정이다 |
| Common Platform | 공통 계정·인증·도메인 서비스를 제공하는 기존 MSA 플랫폼. 문서는 `docs/common-platfom/`에 있다(디렉터리 이름 철자는 원래 그대로다) |
| Project-C | Creature World. 독립 프로젝트이며 향후 게임 연동 후보다 |
| 웹 클라이언트 | Common Platform의 React 앱(`platform-web`, 아직 생성 전, D-V41-08)과 web-bff 쿠키 세션 조합 |
| 데스크톱 클라이언트 | Project-B 앱. OS 프로세스로 실행되며 창·트레이·백그라운드 수명주기를 가진다 |
| 메인 창 | 데스크톱 앱의 주 화면 창 |
| 알림 팝업 창 | 메인 창과 별개로 화면 모서리에 뜨는 작은 창. Discord·카카오톡 데스크톱 알림과 비슷한 형태 |
| OS 알림 | Windows 알림 센터, macOS 알림 센터, Linux 알림 데몬 같은 운영체제의 기본 알림 |
| 시스템 트레이 | Windows 알림 영역, macOS 메뉴 막대 추가 항목, Linux 상태 표시 영역 |
| 백그라운드 실행 | 메인 창이 닫혀도 프로세스가 남아 트레이·알림·동기화를 계속하는 상태 |
| 공개 클라이언트(public client) | 클라이언트 비밀을 안전하게 보관할 수 없는 OAuth 클라이언트. 데스크톱 앱이 여기에 해당한다(RFC 8252) |
| PKCE | Authorization Code 가로채기를 막는 확장(RFC 7636). 공개 클라이언트에 필수다 |
| loopback redirect | 인증 후 `http://127.0.0.1:<임의 포트>/...`로 돌아오게 해 앱이 로컬에서 코드를 받는 방식(RFC 8252 7.3) |
| 커스텀 스킴 redirect | `com.example.app:/callback`처럼 앱 전용 URI 스킴으로 돌아오는 방식(RFC 8252 7.1) |
| BFF | Backend for Frontend. 현재는 web-bff가 브라우저 쿠키 세션과 서버 측 토큰을 관리한다 |
| SSE | Server-Sent Events. notification-service의 실시간 알림 스트림(ADR 034) |
| 접속 상태(presence) | 사용자가 온라인·자리 비움·오프라인 중 어디에 있는지 나타내는 상태 |
| 활동 감지 | 사용자 동의를 받아 데스크톱에서 실행 중인 게임·프로그램 같은 활동을 감지하는 기능 |
| PoC | 기술 검증용 시제품. 제품 화면이 아니다 |

## 7. 프로젝트 등록 상태

- AI Team 저장소 카탈로그(`config/repositories.psd1`)에는 **아직 등록하지 않았다.** 저장소 이름, 계정(프론트 ggyaal / 네이티브 계층 담당 미정, UD-4), 생성 시점은 사용자 결정 사항이다([ROADMAP 4장](ROADMAP.md#4-사용자-결정-필요-항목) PB-D-03).
- 등록 방식도 정해지지 않았다. 현재 카탈로그는 Common Platform 저장소만 담고 있으며(`SpecificationDirectory = 'docs/common-platfom'`), Project-B를 같은 카탈로그에 넣을지 별도 프로젝트 설정으로 둘지는 미확인이다. 같은 카탈로그에 넣는다면 Common Platform `ARCHITECTURE.md` 3장 저장소 표도 같은 PR에서 바꿔야 한다. 테스트가 두 목록을 대조하기 때문이다(ARCHITECTURE.md:163, :180).
