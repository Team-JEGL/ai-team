# AI Team 현재 상태 스냅샷

- 기준 시각: **2026-12-08 21:23 KST**
- 작성: Claude(Engineering Manager 인수, Codex → Claude 교대), Cezar run `54307aa3`
- 근거: 래퍼(`scripts/invoke-github.mjs`) 읽기 전용 조회, git, cockpit API(`/api/v1/p/<project>/runs`), `node scripts/ai-usage.mjs`, `systemctl show`, 저장소 문서. 확인하지 못한 것은 **미확인**.
- 갱신: 2026-12-08 21:26 KST 사용자 결정 반영(인증 서버 재확인, 독립 리뷰 일정, Project-B 재배정, Codex 한도 실패 run 취소)
- 갱신 절차: [Manager 인수인계 절차](../manager-handover.md) 4절

## 1. 프로젝트별 진행

| 프로젝트 | 상태 | 근거 |
| --- | --- | --- |
| Common Platform (백엔드 MSA) | v3 Wave 0·T-0·T-A~T-E·T-H 병합 완료. E1-01 완료. V4.1 계약 트랙(V41-C1 Community/Privacy, V41-C2 관리자 감사·feature flag, V41-A1 Asset 개설권 예약·정산, E6-01 Asset 설계, D-V41-13·14) 12-07 병합. 공통 봉투 1.2.0·1.3.0 병합. reward 배지(E3-04a) 병합. 현재 **MN56**(백엔드 통합 격리 환경·E2E·Swagger/Kafka UI/Bruno)과 auth 가입 메일 연동 수정이 진행 중 | ai-team #24~#42, platform-common #6·#7, reward-service #6, infrastructure #8·#13, auth-service #13. 이전 상세는 [GAP 분석 9장](../common-platfom/ARCHITECTURE_GAP_ANALYSIS.md) |
| Common Platform (프론트엔드) | **차단: `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`**. platform-web 저장소 없음 | ROADMAP 7.4, AGENTS "프론트엔드 승인 상태", `repo list` |
| Common Platform E1-02~E1-08 | 미착수. social-service·content-service 저장소 미생성 | `repo list`, GAP 9.4 |
| Project-C (Creature World) | 독립 프로젝트. 이 팀 범위 밖(DECISIONS 001, AGENTS "Project-C 구현" 금지). Team-JEGL에 저장소 없음. 진행 상태 **미확인** | `repo list`, DECISIONS 001 |
| Project-B (데스크톱 앱) | 신규. 요구사항·아키텍처 영향·로드맵 `afb4b96d`는 Claude 5시간 한도로 failed → **자동 재개 대상**(사용자 결정 12-08). 기술 스택 비교는 취소된 `329b0692` 대신 **새 작업 `7f17772d`로 재배정**(사용자 결정 12-08). 이 스냅샷 범위 밖(다른 Task 담당) | cockpit runs, 사용자 결정 |
| ai-team (운영 저장소) | main `3b75e69`(#42 사용량 점검 도구). 열린 PR 없음(이 PR 제외) | 래퍼 |
| ai-team-discord-bot | main `ce6044a`(#4) 병합·배포. 서비스 정상(5절) | 래퍼, `readlink` |

저장소 main HEAD(원격): ai-team `3b75e69`, infrastructure `f6d6f7e`, platform-common `00acb03`, auth-service `f341322`, user-service `280f4a4`, reward-service `a96278f`, challenge-service `d79abfb`, notification-service `afab561`, web-bff `5dd7962`, ai-team-discord-bot `ce6044a`. 10개 저장소 모두 PUBLIC.

## 2. Runner별 역할과 현재 작업

역할 순위는 [공통 운영 정책](../../policies/global-instructions.md#업무-배정). 사용량은 `node scripts/ai-usage.mjs`(21:2x KST 실시간).

| Runner | 주 역할 | 사용량 | 현재 작업 |
| --- | --- | --- | --- |
| Claude | Architect, Code Reviewer, (Codex 소진 중) 구현 인계 | **미확인**(도구가 사용률을 제공하지 않음). 5시간 한도 거부가 있었고 12-08 21:20 KST 초기화 | infrastructure `77abe3be` running(MN56 백엔드 E2E·이벤트 복구 테스트 자동화, Claude 인계), ai-team `54307aa3`(이 작업) |
| Codex | Backend, QA, DevOps | **소진**. 주간 100%, 초기화 **2026-12-10 20:26 KST** | 없음. 한도로 반복 실패한 원래 작업 5건(MN56 `1338285a`·`4a014dfc`·`5b2700db`, auth `135506f3`, reward `ec2d74d6`)은 **사용자가 직접 취소**(결정 12-08). Manager는 재배정·취소하지 않는다. 12-10 20:26 이후 auth-service #14·ai-team #43 독립 리뷰 예정 |
| Antigravity(agy) | Frontend, QA 2순위 | **소진**. Gemini Models 주간 100%, 초기화 **2026-12-14 16:56 KST** | 없음. infrastructure PR #14·#15 독립 리뷰(`37b7e1db`·`1ad3e153`)가 "Individual quota reached"로 failed. 12-14 초기화 이후 같은 두 PR의 독립 리뷰를 agy로 다시 배정 예정 |

> 인계 지시의 "agy 주간 37% 남음"은 21:2x 실시간 조회와 다르다(현재 소진). 실시간 조회값을 기준으로 한다.

## 3. 열린 PR·이슈·브랜치·worktree

### 열린 PR

| PR | 상태 | HEAD | CI | 리뷰 | 내용 |
| --- | --- | --- | --- | --- | --- |
| infrastructure #14 | draft | `cce99d6` | 6개 SUCCESS | 없음. agy로 12-14 이후 예정(Codex 일부 작성 → Codex 리뷰 제외) | MN56 테스트 OAuth 클라이언트 경로·가입 E2E (`33592dc2`) |
| infrastructure #15 | draft | `a5f9d4a` | 4개 SUCCESS | 없음. agy로 12-14 이후 예정(Codex 일부 작성 → Codex 리뷰 제외) | MN56 Swagger 통합·Kafka UI·Bruno (`d733c67d`) |
| auth-service #14 | draft | `726a95f` | Build/test/quality·Secret scan SUCCESS | 없음. Codex로 12-10 20:26 KST 이후 예정 | 인증 메일 요청에 서비스 토큰 첨부 (`74a5b1a9`). 인증 관련 변경 → 병합 전 **수동 승인 필요** |
| infrastructure #9~#12 | open | — | 미확인 | 없음 | Dependabot: seaweedfs 4.56, redis 8.12.0, postgres 19.0(major), mailpit 1.34.1 |
| auth-service #10~#12 | open | — | 미확인 | 없음 | Dependabot: plugin.spring·jvm 2.5.0(Kotlin), gradle-wrapper 9.9.3 |
| ai-team #43 | draft | — | 미확인 | 없음. Codex로 12-10 20:26 KST 이후 예정 | 이 문서와 Manager 인수인계 절차 |

나머지 저장소(ai-team은 #43 외 없음, platform-common, user-service, reward-service, challenge-service, notification-service, web-bff, ai-team-discord-bot)는 열린 PR 없음.

### 열린 이슈

user-service #8~#12(E1-01 후속): #8 FOLLOWERS 공개 범위가 PRIVATE처럼 동작(social-service 연동 필요), #9 자동 닉네임 사용자의 PATCH 400, #10 imageUrl 절대/상대 경로 불일치, #11 검색 커서 오류 코드, #12 Flyway V4 잠금·인덱스·generic plan 점검. 다른 저장소는 열린 이슈 없음.

### 브랜치·worktree(로컬)

| 저장소 | worktree | 로컬 브랜치 |
| --- | --- | --- |
| ai-team | 11 | 88 |
| infrastructure | 13 | 31 |
| auth-service | 14 | 37 |
| user-service | 11 | 34 |
| notification-service | 10 | 29 |
| ai-team-discord-bot | 10 | 17 |
| web-bff | 9 | 11 |
| platform-common | 8 | 23 |
| challenge-service | 4 | 11 |
| reward-service | 4 | 17 |

각 저장소의 로컬 `main`은 원격보다 뒤처져 있다(fetch 안 됨). 개별 브랜치의 병합 여부와 정리 대상은 **미확인**이며, 삭제는 사용자 승인 대상이다.

### 정리가 필요한 오래된 run(대기 상태)

| run | 프로젝트 | 상태·사유 | 비고 |
| --- | --- | --- | --- |
| `4135eec3` | reward-service | waiting: "Worktree scripts need an explicit recovery action" | E3-04a는 #6으로 병합됨 |
| `8bbd8b16` | challenge-service | waiting | 재실행 `7e1b749c` done |
| `135fc67b`, `1787bea2` | platform-common | waiting | 대상 PR #5 병합됨, 재실행 `2456d9f8` done |

정리(취소)는 하지 않았다. 사용자 또는 Manager가 확인 후 결정한다.

## 4. 승인·응답 대기

1. **병합 대행**: 현재 자동 병합 7조건을 모두 충족한 PR은 없다. MN56 draft 3건은 독립 리뷰 부재(조건 1)와 draft(조건 4)로 미충족.
2. **auth-service #14**: 인증·secret 관련 변경 → 조건 충족 후에도 수동 승인 필요.
3. **Dependabot postgres 19.0(infrastructure #11)**: major 변경. 데이터 호환성 검토 후 수동 승인 여부 판단 필요.
4. **Figma 디자인 확정**: 프론트엔드(platform-web·Admin UI) 착수 전 사용자 확정 필요.
5. **Project-B 기술 스택·저장소 생성**: 신규 프로젝트는 목적·스택·저장소 구조 승인 후 생성(정책). 기술 스택 비교 `7f17772d`와 요구사항 `afb4b96d`(자동 재개) 결과 대기.
6. **Codex 한도 실패 run 5건 취소**: `1338285a`·`4a014dfc`·`5b2700db`·`135506f3`·`ec2d74d6`은 사용자가 직접 취소한다(12-08 결정). Manager는 취소·재배정하지 않는다.
7. DECISIONS.md의 미결 Q 항목: 항목별 상태는 [DECISIONS.md](../common-platfom/DECISIONS.md)가 원본. 이번 스냅샷에서는 재집계하지 않음(**미확인**).

### 해소된 항목

| 항목 | 해소 내용 | 근거 |
| --- | --- | --- |
| 인증 서버 표기 충돌(인계 지시문의 "Keycloak 기반 인증 및 인가") | **해소.** Spring Authorization Server 유지(D-V41-01, ADR 009). Keycloak은 OIDC 연계 후보로만 기록 | 2026-12-01 사용자 확정, 2026-12-08 사용자 재확인 |
| 독립 리뷰 runner 배정 | **확정.** auth-service #14·ai-team #43 → Codex(12-10 20:26 KST 이후). infrastructure #14·#15 → agy(12-14 16:56 KST 이후). infra PR은 Codex가 일부 커밋을 작성했으므로 Codex 리뷰에서 제외 | 2026-12-08 사용자 결정 |
| Project-B 작업 배정 | **확정.** 기술 스택 비교는 새 작업 `7f17772d`, 요구사항 `afb4b96d`는 자동 재개 | 2026-12-08 사용자 결정 |

## 5. 운영 서비스 상태(읽기 전용 확인)

| 서비스 | 상태 | 근거 |
| --- | --- | --- |
| ai-team-discord-bot (user unit) | active/running, 12-07 12:20 KST 시작, 재시작 0회. 배포 릴리스 `ce6044a…` = 원격 main. 최근 24시간 로그 83줄 중 error/fail/exception 0건 | `systemctl --user show`, `readlink`, `journalctl` 건수만 |
| cezar (user unit) | active/running, 12-07 16:15 KST 시작, 재시작 1회. API HTTP 200 | `systemctl --user show`, `curl` |
| cloudflared | active/running, 12-06 03:41 KST 시작, 재시작 0회 | `systemctl show` |
| docker | active/running, 12-06 03:03 KST 시작. 컨테이너 scope 15개 running | `systemctl list-units` |
| Docker 컨테이너 목록·헬스 | **미확인**(docker 소켓 권한 없음) | `docker ps` 거부 |
| 외부 공개 엔드포인트(Cloudflare 경유) | **미확인** | 조회하지 않음 |
| Discord 봇 기능(승인 카드, 알림 전달) 실동작 | **미확인** | 서비스 상태만 확인 |

`~/AI/tools/ai-team-discord-bot` 개발 체크아웃은 origin/main보다 4커밋 뒤(배포에는 영향 없음).

## 6. 현재 이슈와 개선점

1. **runner 2개 소진**: Codex(~12-10 20:26), agy(~12-14 16:56). 가용 runner는 Claude뿐이라 Claude 구현분의 **독립 리뷰 runner가 없다**. 리뷰 일정은 사용자 결정(4절 해소된 항목)에 따른다. infrastructure #14·#15는 Codex 작성분이 있어 Codex로 대체할 수 없으므로 12-14까지 리뷰가 지연된다.
2. **team-jegl-quick-task의 `qa` 노드가 `runner: codex` 고정**(`workflows/team-jegl-quick-task.yaml:34`): `--runner`로 바꿀 수 없어 Codex 소진 중 quick-task가 QA에서 실패한다. workflow 변경은 수동 승인 대상.
3. **MN56 auth-service 서비스 토큰 결함**: 가입 메일 요청 인증 수정이 auth-service #14(draft)로 진행 중. 이전 시도 `135506f3`(codex, 사용자 취소 예정)·`fb7366de`(Claude 스모크) failed.
4. **진행 파일 없음**: `.ai/team-jegl/progress/common-platform.json`이 없고 카탈로그 `TeamRoot`가 Windows 경로다. `progress.mjs` 기반 루프가 실제로 돌지 않는다.
5. **오래된 waiting run 4건**(3절)과 로컬 worktree 누적(총 94개).
6. **Docker 상태 가시성 부족**: Manager 계정으로 컨테이너 헬스를 볼 수 없다.

## 7. 다음 계획

| 순서 | 작업 | runner | 선행·조건 |
| --- | --- | --- | --- |
| 1 | MN56 E2E 자동화 `77abe3be` 완료 대기(중단·중복 배정 금지) | Claude | 진행 중 |
| 2a | auth-service #14·ai-team #43 독립 리뷰 | Codex | 12-10 20:26 KST 이후(auth #14는 구현 완료 후) |
| 2b | infrastructure #14·#15 독립 리뷰(Codex 작성분 포함 → Codex 제외) | agy | 12-14 16:56 KST 이후 |
| 3 | 리뷰 통과 PR의 draft 해제·병합 판정, 사용자 병합 대행 요청 묶음 | Manager | 2a·2b |
| 4 | Dependabot 7건 QA·리뷰(postgres 19.0은 별도 판단) | Codex QA + Claude 리뷰 | Codex 복구 후 |
| 5 | user-service #8~#12 후속(#8은 social-service 의존) | Codex | Codex 복구, #8은 E1 social |
| 6 | Project-B 요구사항 `afb4b96d` 자동 재개, 기술 스택 비교 `7f17772d` | Claude | 다른 Task 담당. 중복 배정 금지 |
| 7 | quick-task `qa` 노드 runner 고정 해소안, 진행 파일 경로·도입 결정 | Claude(설계) | 정책·workflow 변경 승인 필요 |
| 8 | 오래된 waiting run·worktree 정리안 | Manager | 사용자 승인 |

병렬 가능: 1·6(Claude, 범위 독립). 2a·4·5는 Codex 복구 후 병렬, 2b는 agy 복구 후. 한도 실패 run 5건의 취소는 사용자가 수행한다.

## 8. 이번 인수에서 확인하지 못한 정보

- Claude 사용률(%)·주간 한도
- Docker 컨테이너별 상태, Cloudflare 공개 엔드포인트 응답, Discord 봇의 실제 승인·알림 동작
- Dependabot PR 9~12(infrastructure)·10~12(auth-service)의 CI 결과
- 로컬 브랜치·worktree별 병합 여부
- 이전 Manager(Codex) 세션의 대화 내 미기록 결정(문서·run에 없는 것)
- DECISIONS.md 미결 Q 항목의 최신 집계
- Project-C의 별도 저장소·진행 상태
- "MN56" 상위 계획 문서 위치(run 제목에서만 확인)
