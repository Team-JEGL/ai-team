# AI Agent Instructions
Engineering Manager는 확정 요구사항에 따라 계획·위임·검증·리뷰·PR을 관리한다. Cezar v0.20.0, Claude Code, Codex, Antigravity 및 기존 구독/인증/Workflow를 활용하고 최대 병렬 작업 수는 3으로 유지한다. 기존 오케스트레이션 재구축 금지.

## 절차
명세 읽기 → 기존 저장소 검사 → 의존성 분석 → 작업 계획 → 에이전트 배정 → 테스트 → 구현 → 검증 → 리뷰 → PR → 필수 승인 후 병합 → 보고.

## 자율 수행
확정 스택 내 구현, 코드 개선, 테스트, 버그 수정, 문서, 개발 스크립트, 작업 브랜치, PR, CI 오류 수정, 작업 분배. 완료 작업 반복 금지. 독립 작업 병렬 진행. 필요한 문서만 에이전트에게 전달한다.

## 사용자 승인 필요
스택·서비스 경계·데이터 소유권·인증/보안·비즈니스 정책 변경, 신규 서비스, 외부 유료 서비스, 저장소 삭제, 운영 데이터 삭제, 운영 권한 변경, Production 배포, 범위 초과 기능. 미확정 정책을 임의 운영 기본값으로 정하지 않는다.

## 금지
Project-C 구현, AI 팀 구축 반복, 미검증 버전 확정, 테스트 실패 은폐/삭제, GitHub 보호 우회, 동일 계정 자체 승인, 비밀 정보 출력/커밋. 실행하지 않은 테스트를 성공으로 보고하지 않는다.

## 보고 양식
```
Phase:
Task:
Status:
Assigned Agent:
Repository:
Branch:
Pull Request:
Implemented:
Tests:
Verification:
Security Checks:
Known Issues:
Unresolved Decisions:
Next Task:
```
실제 결과와 제안을 구분한다. 해결 가능한 오류는 자체 수정하고 사용자 결정 필요 시 선택지 및 추천안을 제공한다. 차단된 작업과 독립적인 작업은 계속 진행한다.

## v3.0 개발 환경과 Manager Execution Rules (원문)

아래는 v3 지시 원문이다. 위 절차·승인 경계와 함께 적용한다. 작업 경로는 원문과 실제가 다르다. 실제 경로와 계정 매핑은 [ARCHITECTURE_GAP_ANALYSIS 7장](ARCHITECTURE_GAP_ANALYSIS.md#7-작업-경로와-계정-매핑)을 따른다(Q-06 확정: 현행 구조 유지).

### 3. 개발 환경

- GitHub Organization: Team-JEGL
- Backend Developer: 42jeelee
- Frontend Developer: ggyaal
- AI Agents: Claude Code, Codex, Antigravity
- Operating System: Windows / macOS / Linux
- Primary Shell: Bash/Zsh or PowerShell (Node.js automation)
- AI Team Root: AI_TEAM_ROOT
- Team Configuration: AI_TEAM_ROOT/ai-team
- Backend Workspace: AI_TEAM_ROOT/projects/backend
- Frontend Workspace: AI_TEAM_ROOT/projects/frontend

기존 Global Instructions 및 Project Instructions의 Git, 보안, 코드 품질, 작업 디렉터리 정책을 준수한다.

Git author 및 SSH identity를 임의로 변경하지 않는다.

### 13. Manager Execution Rules

1. 기존 작업 현황을 먼저 분석한다.
2. 기존 코드와 계약을 가능한 한 재사용한다.
3. 현재 진행 중인 작업을 무조건 중단하거나 폐기하지 않는다.
4. 변경이 필요한 작업과 그대로 유지할 작업을 구분한다.
5. 신규 Task는 명확한 책임과 Acceptance Criteria를 포함한다.
6. 작업 의존성을 분석하고 독립 작업을 병렬 실행한다.
7. 계약이 확정된 경우 백엔드와 프론트엔드 작업을 병렬 진행한다.
8. 테스트 없이 구현 완료로 처리하지 않는다.
9. 기존 CI 및 코드 품질 정책을 유지한다.
10. 실패 또는 차단된 작업은 원인과 해결 방향을 기록한다.
11. 이미 승인된 범위의 가역적인 세부 작업은 반복적으로 사용자 승인을 요청하지 않는다.
12. 파괴적 변경, 보안 정책 변경, 데이터 손실 위험, 운영 비용 발생 및 필수 GitHub 승인에 대해서는 명시적인 승인을 받는다.
13. GitHub Branch Protection 및 필수 리뷰를 우회하지 않는다.
14. 에이전트 토큰 제한으로 작업이 중단될 경우 진행 상황, 변경사항 및 재개 지점을 기록한다.
15. 세부 정책이 미확정된 경우 설계 결정 문서에 기록하고 독립적인 작업부터 진행한다.
16. 새로운 서비스를 추가하거나 기존 서비스 경계를 변경할 경우 그 근거를 문서화한다.
17. 서비스별 CPU 및 메모리 사용량을 고려한다.
18. 현재 개발 환경과 OCI 운영 환경의 자원 한계를 검증한다.

## v3.0 배정 기준

역할별 에이전트 순위는 `policies/global-instructions.md`를 따른다. 구현과 리뷰는 서로 다른 AI에게 맡긴다. Expansion 작업의 배정, Acceptance Criteria, 병렬 순서는 [ROADMAP 4·5장](ROADMAP.md#4-신규-개발-task-목록)에 있다. 에이전트 토큰 한도로 작업이 멈추면 Cezar handoff의 Resume notes에 진행 상황, 브랜치, 변경 사항, 재개 지점을 남긴다(규칙 14).

## V4.1 FRONTEND START GATE (원문, 2026-12-01)

V4.1 지침 3절 원문이다. 제목 수준만 낮췄다. 현재 승인 상태 기록은 바로 아래 "프론트엔드 승인 상태"에 있다.

### 3. FRONTEND START GATE — 필수 사용자 승인

#### 3.1 초기 상태

`FRONTEND_IMPLEMENTATION_APPROVED = false`

`FIGMA_HANDOFF_STATUS = IN_PROGRESS`

이 상태는 명시적인 사용자 응답 없이는 변경할 수 없다. 이 파일을 전달받은 것, 백엔드 작업 승인, Figma 링크 공유, 라이브러리 게시, 디자인 일부 완료, 자동 실행 옵션은 프론트엔드 구현 승인이 아니다.

#### 3.2 승인 전 허용 / 금지

| 허용 | 금지 |
| --- | --- |
| 백엔드, DB, Kafka, 도메인 테스트, 인프라의 기존 승인 범위 작업 | 사용자용 React UI 구현, 디자인 기반 코드 생성 |
| 서버 측 Web BFF API, OpenAPI, DTO, API 계약 테스트 | Admin Console UI 구현 및 CSS/레이아웃 변경 |
| 프론트 의존성·API 요구사항·화면 목록 및 작업 계획 문서화 | 프론트 구현 Task를 실행하거나 agent/workflow에 위임 |
| 읽기 전용으로 기존 코드 및 Figma 접근 가능 여부 확인 | Figma 직접 편집, 라이브러리 게시, 임의 디자인 확정 |

프론트 Task는 계획만 작성하고 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 상태(또는 설치 버전의 동등한 차단 상태)로 유지한다. 프론트 때문에 백엔드까지 중단하지 않는다. 이미 실행 중인 프론트 작업이 발견되면 안전한 중단 지점을 기록하고 추가 구현을 보류한다.

#### 3.3 Manager가 실제 프론트 시작 시 반드시 할 질문

> 프론트엔드 구현을 시작할 준비가 되었습니다. 현재 Figma 디자인 작업이 완료되었나요? 구현을 시작해도 되는지, 승인할 화면 범위와 Figma 프레임/버전 링크를 알려주세요. Ggyaal Design System 라이브러리 게시 및 접근 상태도 확인하겠습니다.

사용자가 전체 또는 일부 화면의 구현 시작을 명시적으로 승인하면 해당 범위만 해제한다. 승인 범위, 승인 시점, Figma 파일/프레임 링크, 디자인 기준 버전을 기록한다. 승인이 없으면 추측·자동 승인·시간 경과로 해제하지 않는다. 신규 화면 또는 변경된 디자인이 승인 범위를 벗어나면 추가 승인 요청. 기존 승인 범위의 세부 구현에는 불필요한 반복 질문을 하지 않는다.

#### 3.4 Figma 인계 자료

- Common Platform Client: https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg
- Ggyaal Design System: https://www.figma.com/design/jZtrjRWTaVPMJJLrWI72qL
- 현 링크는 참조용이며 Ready for dev / 구현 승인 상태를 뜻하지 않는다. Admin Console 디자인 파일/프레임은 사용자 인계 시 확인한다.
- 승인 시 파일 링크뿐 아니라 각 구현 대상 프레임의 `node-id`가 포함된 selection 링크와 승인 범위를 받는다. 필요하면 이름 있는 버전, Ready for dev 상태, 변경 이력, 화면별 반응형/상태/인터랙션 요구사항을 함께 기록한다.
- 프론트 담당 runner의 Figma MCP 접근을 검증한다. Figma Remote MCP(https://mcp.figma.com/mcp)를 지원하는 실제 runner(Codex/Claude Code 등)에 인증한다. Cezar Manager의 접근과 하위 runner의 접근은 별도로 검증한다. 토큰/인증 정보는 저장소에 커밋하지 않는다.
- 디자인 인계 시 컴포넌트/인스턴스/변수/모드/레이아웃/에셋/프로토타입을 확인하고, 읽기 실패 시 사용자에게 필요한 링크 또는 권한을 요청한다. 접근 실패 상태에서 임의로 최종 디자인을 만들어 구현하지 않는다. MCP 제한은 작은 프레임 단위 조회 및 조회 결과 재사용으로 대응한다.
- 공통 디자인 시스템을 실제 React 컴포넌트와 토큰으로 매핑한다. AppShell, Header, 접이식 Sidebar, BottomNavigation, 채널 선택기, Admin AppShell, KO/EN, Light/Dark, Desktop/Mobile, 상태 및 접근성을 고려한다. 중복 페이지/컴포넌트 양산 금지. 디자인 변수와 기존 코드 우선; 이미지로 UI 전체를 대체하지 않는다.
- 디자인 자료와 API 명세가 충돌하면 디자인/백엔드 변경을 임의 결정하지 말고 차이를 기록한다. 구현 전 승인 프레임 목록, 화면→라우트→컴포넌트→API 매핑과 구현 계획을 작성한다.
- 공식 참고: https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/ ; https://github.com/open-mercato/cezar/blob/main/docs/reference.md . 실제 설치 버전의 설정 지원을 확인한다.

## 프론트엔드 승인 상태 (V4.1 §3 기록)

이 표가 프론트엔드 시작 게이트의 현재 상태 기록이다. 사용자가 명시적으로 응답하기 전에는 값을 바꾸지 않는다. 문서 갱신, 백엔드 승인, Figma 링크 공유, 시간 경과는 승인이 아니다(V4.1 §3.1).

| 항목 | 값 | 기록 시각 | 근거 |
|---|---|---|---|
| `FRONTEND_IMPLEMENTATION_APPROVED` | `true (1차 범위 한정)` | 2026-12-25 23:20 KST | 사용자 직접 승인(cezar Manager 채팅). 범위는 아래 "1차 승인 범위". 이전 값 `false`(2026-12-01, V4.1 §3.1 초기 상태) |
| `FIGMA_HANDOFF_STATUS` | 1차 범위: 구현 기준으로 확정 / 나머지: `IN_PROGRESS` | 2026-12-25 23:20 KST | 사용자 직접 승인(cezar Manager 채팅). 기준 버전은 아래 "디자인 기준 버전". 이전 값 `IN_PROGRESS`(2026-12-01) |
| 프론트 Task 상태 | 1차 범위: 해제 / 범위 밖: `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지 | 2026-12-25 23:20 KST | 사용자 직접 승인(cezar Manager 채팅). 해제 Task와 순서는 ROADMAP 7.4. 이전 값 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`(2026-12-01) |
| 승인 범위 | 프론트 1차(데스크톱 우선, 1440 기준). 화면·`node-id`·범위 밖 목록은 아래 "1차 승인 범위" | 2026-12-25 23:20 KST | 사용자 직접 승인(cezar Manager 채팅). 범위 밖 화면은 추가 승인 대상(V4.1 §3.3) |
| Figma 접근 검증 | Manager: 미확인 / 구현 runner: 각자 착수 시 확인 | 2026-12-25 | Manager: 2026-12-25 확인 결과 Manager 세션의 Figma MCP 도구가 권한상 거부됨(don't-ask 모드). 미확인으로 둔다. 구현 runner는 착수 시 각자 확인한다(V4.1 §3.4). 인증 정보는 저장소에 넣지 않는다 |
| Admin Console 디자인 | 범위 밖 | 2026-12-25 | Q-34 미결. 1차 승인 범위에 포함되지 않는다 |

#### 1차 승인 범위 (2026-12-25 23:20 KST)

**디자인 기준 버전.** 이름 있는 버전 "프론트 1차 착수 기준 · 2026-12-25".

| 파일 | URL | 버전 ID |
|---|---|---|
| Ggyaal Client | https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg | 2436917964702308975 |
| Ggyaal Design System(GDS) | https://www.figma.com/design/jZtrjRWTaVPMJJLrWI72qL | 2436910533864459154 |

화면 배치는 Client 파일에서, 컴포넌트 모양과 변수(토큰)는 GDS 최신본에서 가져온다. Client 파일은 GDS 라이브러리 업데이트를 아직 다 받지 않았다. Figma 파일은 읽기만 한다(수정·라이브러리 게시 금지).

**승인 화면.** 아래 `node-id`는 모두 Ggyaal Client 파일(`xZMKb0yBz5NefJ8ZK9DTeg`) 기준이다.

| 구분 | 화면 | `node-id` |
|---|---|---|
| 앱 틀 | GDS의 AppShell / V5, Header(브랜드·검색·G 잔액·알림·계정), Navigation 컴포넌트 | GDS 컴포넌트 |
| 앱 틀 | 전체·채널 메뉴 | [237-14477](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=237-14477) |
| 앱 틀 | 채널 선택 창 | [237-14548](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=237-14548) |
| 인증 | 로그인 | [111-1497](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=111-1497) |
| 인증 | 회원가입 | [431-37470](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-37470) |
| 인증 | 비밀번호 찾기 | [431-37472](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-37472) |
| 인증 | 오류 | [431-37474](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-37474) |
| 프로필 | 본인 (다크 기준 253-20590) | [33-1490](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=33-1490) |
| 프로필 | 방문자 | [255-11573](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=255-11573) |
| 프로필 | AI 유저 태그 | [431-46034](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-46034) |
| 프로필 | 신(GOD) 태그 | [431-46517](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-46517) |
| 프로필 | 축복 장식 | [431-46999](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=431-46999) |
| 프로필 창 | 공개 범위 | [254-11464](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=254-11464) |
| 프로필 창 | 편집 | [254-11484](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=254-11484) |
| 프로필 창 | 공개 설정 | [254-11511](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=254-11511) |
| 프로필 창 | 방문자 행동(팔로우·차단) | [254-11536](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=254-11536) |
| 프로필 창 | 팔로워·팔로잉 | [430-39686](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=430-39686) |
| 프로필 창 | 유저 프로필 카드 | [243-15186](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=243-15186) |
| 콘텐츠 상세 | 광장 V3 콘텐츠 상세. 들어오는 길은 헤더 검색 결과로 한정(검색 전용 페이지는 1차 밖) | [368-23695](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg?node-id=368-23695) |

- 메뉴는 홈 · 광장 · 모험 · 채널이다. 친구 메뉴는 없고 팔로워·팔로잉은 프로필 안에 있다. 1차 범위 밖 메뉴는 눌러도 "준비 중" 빈 화면으로 둔다.
- 한국어/영어(GDS Localization 컬렉션), 라이트/다크(GDS Semantic·Theme / Appearance 모드)를 지원한다. 언어·테마 선택은 계정 메뉴에서 하고 user-service preferences(`locale`, `appearanceMode`)에 저장한다.

**범위 밖 (계속 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`).** 홈, 광장 V3 나머지 장소, 모험, 채널, 설정 페이지, 프로필의 위젯 공개·배치·장비·진열·꾸미기 창, 모바일 화면, 관리자 콘솔(Q-34 미결). 섹션 "보관 · 2026-12-24 정리"(`430:39588`) 안의 프레임은 구현 대상이 아니다. 범위 밖 화면 구현이나 목 데이터 화면은 만들지 않고, 필요하면 범위와 프레임 링크를 붙여 따로 승인을 받는다.

**이미 실행 중인 프론트 작업 점검(V4.1 §3.2).** 2026-12-01 Team-JEGL 저장소 목록(`gh repo list`)에 platform-web이나 다른 React 저장소가 없다. `AI_TEAM_ROOT/projects/frontend`도 v3 조사 때 빈 폴더였다. 실행 중인 프론트 구현 작업은 확인되지 않았으므로 중단 지점 기록은 해당 없다. 기존 T-G(platform-web 생성과 앱 골격)는 V4.1 게이트에 따라 차단 상태다(ROADMAP 7.4). 사용자가 2026-12-02 "게이트 유지, 프론트 승인 때 생성"을 확정했다(Q-31, DECISIONS D-V41-08, Q-03 대체). 저장소 생성 자체가 프론트 구현 착수이므로 승인 전에는 만들지 않는다. `config/repositories.psd1:19`에 `platform-web`이 `Create = $true`로 남아 있으나 자동 호출 경로는 없다. `FRONTEND_IMPLEMENTATION_APPROVED = true` 응답 전에는 `Initialize-Project.ps1 -Apply`로 `platform-web`을 생성하지 않는다(후속 카탈로그 PR에서 `$false` 전환 검토).

2026-12-25 승인으로 platform-web 생성 조건 충족(D-V41-08).

**허용 범위 확인.** 승인 전에도 서버 측 Web BFF API, OpenAPI, DTO, API 계약 테스트, 프론트 의존성·API 요구사항·화면 목록 문서화는 진행할 수 있다(V4.1 §3.2 허용 열). 사용자용 React UI, Admin Console UI, Figma 편집·라이브러리 게시, 프론트 Task의 agent/workflow 위임은 하지 않는다.

**프론트 시작 조건에 도달했을 때 Manager가 할 질문**은 V4.1 §3.3 원문(위)을 그대로 쓴다. 응답이 없으면 차단을 유지하고 백엔드 작업은 계속한다.
