# AI Team 현재 상태 스냅샷

- 기준 시각: **2026-12-30 10:25 KST** (이전 스냅샷 2026-12-25 10:50 KST)
- 작성: Antigravity, Cezar run `36812d21` (출발점: 작업 `c7a5fbb6` 대조 결과)
- 근거: 래퍼(`scripts/invoke-github.mjs`)로 Team-JEGL 전체 17개 저장소(기존 16개 + `platform-web`) 읽기 전용 조회(`repo list`, `api repos/...`, `pr list`, `issue list`, `run list --branch main`, `rules/branches/main`, `rulesets`, `git/matching-refs/heads/cez/`, `release list`), 작업 `c7a5fbb6` 대조 결과, 저장소 문서(`DECISIONS.md`·`AGENTS.md`·`DUET_LAB_IMPLEMENTATION_PLAN.md`), cockpit API(프로젝트별 실행 목록), `node scripts/ai-usage.mjs`. 확인하지 못한 것은 **미확인**으로 표시한다.
- 갱신 절차: [Manager 인수인계 절차](../manager-handover.md) 4절
- 시각은 KST다. 병합·게시 시각은 GitHub UTC 시각에 9시간을 더했다.

## 0. 상태 단계

설계 → 구현 → 테스트 → 리뷰 → 병합 → 배포 → 실환경 검증. "병합"은 `main` 반영까지를 뜻하며 **병합·CI 통과(GitHub Actions)·실환경 확인**을 구분해 적는다. 아래 백엔드·웹 서비스는 운영 환경에 **배포한 것이 하나도 없다**. 운영 환경에서 검증한 것도 없다. 격리 환경 및 GitHub Actions 종단 시험은 "테스트" 단계로 분류한다.

## 1. 프로젝트별 진행

| 프로젝트 | 단계 | 근거 (main HEAD) |
| --- | --- | --- |
| Common Platform E1·Duet 기준선 | 설계·계약 병합. **Wave 2 `DL-A01` 계약(#104)**, **Wave 2 승인 결정 `D-V41-116~122`(#106)**, **프론트엔드 1차 착수 승인 기록(#107)**, **Community C1·C2 오류 응답 보완(#108·#110~#113)**, **개설권 보상 재판정 `D-V41-123`(#109)**, **`web-bff` 503·첫 공개 오류 응답·`appearanceMode` 계약(#114~#116)**, **개인정보 보관 기간 부분 확정 `D-V41-124`(#117)**, **R-16 Gateway 입력 분리·가입/재동의 공통 계약(#118)** 병합(PR CI 통과, 이전 스냅샷 #105 병합) | ai-team main `b1efef1`, [DUET_LAB_IMPLEMENTATION_PLAN](../common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md), [DECISIONS](../common-platfom/DECISIONS.md) |
| platform-common (common-contracts) | **1.7.0** 병합(#13)·태그 `common-contracts/v1.7.0`(→ `d675357`)·Release 유지. 이후 CI `setup-gradle` 캐시 추가(#12) 병합·main `Foundation CI` 통과. 배포 안 함 | #12·#13, main `644a949` |
| reward-service | `common-contracts` v1.7.0 반영(#20), **DL-R02 배지 회수·`badge.award.revoked.v1` 발행(#19, flag 기본 OFF)**, **칭호 관리자 회수·본인 컬렉션 회수됨 표시·배지 정의 일괄 회수(#21, flag 기본 OFF)**, **배지 회수 중단·재개 ID별 대조 회귀 시험 보강(#22)** 병합·main `Reward CI` 통과. CI 캐시 PR #14 open(구 base라 재검증 필요). 배포 안 함·실운영 잔량 미확인 | #19~#22, main `06e3d95` |
| user-service | **DL-U03 배지·칭호 회수 이벤트 소비자(#31)**, CI Gradle 캐시(#27), 실행 JAR Release 워크플로·검증 회귀 시험(#32·#33) 병합·main `User Service CI` 통과(실제 Release 게시 없음). **타인용 칭호·스타일 공개 범위 분리(`D-V41-56`)는 미완료**. 배포 안 함 | #27·#31~#33, main `3fd9711` |
| challenge-service | CI Gradle 캐시(#9) 병합·main `Challenge CI` 통과(이전 #10 이후 기능 변경 없음). 배포 안 함 | #9·#10, main `2ce80bc` |
| content-service | 이전 스냅샷(#11~#13) 이후 병합 없음. main `Content CI`·`Secret scan` 통과 유지. **기존 승인 콘텐츠의 버전 포함 v2 재발행 경로는 미구현**. 배포 안 함 | #11~#13, main `a267382` |
| social-service | Community C2 차단 확인용 내부 관계 조회 허용 목록에 `svc-community` 추가(#7) 병합·main `Social CI`·`Secret scan` 통과. 배포 안 함 | #6·#7, main `dc44715` |
| web-bff | 세션·503 문서·하위 5xx 전달(#13·#14), **Community 1차 사용자 API 23개 중계(#15)**, 가입·이메일 인증·로그아웃 세션 폐기(#16), 첫 공개 가입 제한·Redis 503·세션 키 정리·오류 응답 계약 정합(#17~#19·#21), **프로필 `appearanceMode` 전달(#20)**, 실행 JAR Release 워크플로·회귀 시험(#22·#23) 병합·main `Web BFF CI` 통과(실제 Release 게시 없음). 배포 안 함 | #13~#23, main `bd36f16` |
| auth-service | **Wave 2 `DL-A01` 위임 scope(#33)**, Spring Boot 4.2.1(#34), Community C2 `svc-community` 내부 관계 조회·서비스 scope(#35·#36), 로그인 실패 화면 404 복구·폼 로그인 실패 집계 수정(#37·#40), 실행 JAR Release 워크플로·포트·회귀 시험(#38·#39·#41) 병합·main `Auth service CI` 통과(실제 Release 게시 없음). 배포 안 함 | #33~#41, main `db9a0ce` |
| notification-service | CI Gradle 캐시(#9), 실행 JAR Release 워크플로·검증 시험(#10·#11) 병합·main `Notification CI` 통과(실제 Release 게시 없음). 배포 안 함 | #9~#11, main `a339747` |
| ai-agent-service | **DL-AI02 AI 인상 옵트인·일일 배치·본인 단계 조회 및 후속 보완(#6·#7, 기능 flag OFF)**, **R-16 Gateway 입력 분리 및 모의 정책(#8)** 병합. 이전 `AI CI` 실패는 해소돼 main `AI CI`·`Secret scan` 모두 통과. 유료 외부 모델 호출 없음. 배포 안 함 | #6~#8, main `d2a0b4a` |
| activity-service | **E2-01 감상 기록 첫 구현(#1)** 병합(12-28)·main `Activity CI`·`Secret scan` 통과. **12-30 `main` 필수 검사에 `Build, test and quality` 적용**. `social` 내부 관계 조회는 코드·모의 통합 시험 완료(실서비스 연동 E2E 미완료). 과거 `waiting` run 5건 잔존(6절). 배포 안 함 | #1, main `a93e5b8` |
| community-service | **C1 공간·정책·역할·멤버십·CREW 개설·이벤트 7종(#1·#2)**, **C2 가입 신청·초대·차단 확인·접근 판정·관리자 감사 및 안정화(#3~#5)**, **빌드·테스트 CI 추가 및 PostgreSQL 19 통일(#6)** 병합·main `Community CI`·`Secret scan` 통과. **12-30 `main` 필수 검사에 `Build, test and quality` 적용**. 배포 안 함 | #1~#6, main `317b936` |
| asset-service | **A1 코어 인벤토리·User Lock·관리자 발급·지갑 내부 API(#1·#2, 기본 flag OFF)**, **A2 개설권 예약·확정·해제·보상 대기 및 연결 단절 503 보강(#3·#4)** 병합. main은 `Secret scan`만 실행 중이며, **빌드·시험·품질 검사 CI 워크플로 PR #5 open**(CI 통과, 리뷰·병합·필수 검사 반영 대기). 배포 안 함 | #1~#4, main `26af6cd`, PR #5 open |
| platform-web | **프론트엔드 1차 저장소 생성 및 구현 병합.** 1차 앱 골격·CI(#1), 1차 화면·`web-bff` 세션 연동(#3, #2 대체 닫힘), 접근 로그 IP 필터 보강(#4) 병합·main `Platform Web CI` 통과. 배포 안 함 | #1·#3·#4, main `02ee6be` |
| infrastructure (첫 공개·Kafka·PG19·MN56) | Kafka 회수·Community·Activity 최소 권한 선언(#78·#79·#86·#95), Kafka 4.4 전환 계획(#85), DB 백업·복구·암호화(#87·#94), **첫 공개 웹 엣지·TLS/mTLS·실행 구성·가입/메일 확인 종단 시험(기본 닫힘)·Release 검증(#88~#93·#96~#103·#108)**, **새 브라우저 세션 `appearanceMode` 서버 복원 E2E 검증(#109)**, MN56 오프라인 도구(#75~#77·#104~#106), 의존성 갱신(#80·#81·#83·#84) 병합·main CI 통과. Dependabot #82(`BLOCKED`)·#50(draft) open. 운영·격리 환경 실적용과 배포는 별도 승인 대기 | #75~#81·#83~#106·#108·#109, main `10ca7ce` |
| Illustrator AI | 일시 중지 유지. 생성 이미지 전달 기준선(`D-V41-79~90`, `D-V41-111`·`120` 작은 삽화 초안은 Wave 4 `DL-M01` 착수 시 확정), `media-service` 저장소 미생성(`D-V41-121`). 오프라인 검수·편집 도구는 `infrastructure`(#75~#77·#104~#106) 병합(유료 호출 없음) | ai-team #85·#106, infrastructure #75~#77·#104~#106 |
| 프론트엔드 | **1차 범위 한정 승인 해제(ai-team #107, 12-25 사용자 승인)** → `platform-web` #1·#3·#4 병합. 범위 밖 화면·모바일·Admin Console(`Q-34`)은 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지 | [AGENTS](../common-platfom/AGENTS.md), ai-team #107 |
| AI Management Center | 설계 병합(mock 우선). 실제 제공자·예산 미결, 유료 외부 호출 0 유지 | [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) |
| Project-B | 설계. 스택 미확정. PoC draft(#46·#61, 병합 금지) 유지 | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| ai-team-discord-bot | CI Gitleaks 비밀 스캔 추가 및 actions SHA 고정(#9) 병합·main `CI` 통과. 운영 배포 릴리스 SHA 미확인 | #9, main `bced9e5` |
| Project-C | 이 팀 범위 밖(DECISIONS 001) | — |

## 2. 12-25 10:50 이후 병합된 주요 변경

모두 운영 배포 전이다. 아래 항목은 GitHub `main` 병합과 GitHub Actions CI 통과까지 확인했으며, 운영 실환경 적용·동작은 **미확인**이다.

### 2.1 Wave 2 승인 결정 및 구현 (`DL-A01`, `DL-R02`, `DL-U03`, `DL-AI02`, `R-16`, `D-V41-124`)

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| auth-service #33 | 12-25 11:14 | `895c4c7` | `DL-A01` `ai-agent`·`user` 위임 scope 등록 |
| ai-team #104 | 12-25 12:47 | `d604485` | `DL-A01` auth 카탈로그 AI 안내소·user 위임 scope 등록 |
| ai-team #106 | 12-25 18:20 | `0ccf8d5` | Wave 2 승인 결정 기록(`D-V41-116~122`) |
| user-service #31 | 12-26 13:16 | `1fa8a97` | `DL-U03` 배지·칭호 회수 이벤트 소비자 |
| reward-service #20 | 12-26 13:26 | `1e4c700` | `common-contracts` v1.7.0 반영 |
| ai-agent-service #6·#7 | 12-26 15:15·17:21 | `484c0fb`·`8a79949` | `DL-AI02` AI 인상 옵트인·일일 배치·본인 단계 조회 및 후속 보완(기능 flag OFF) |
| reward-service #19·#21 | 12-26 19:31·22:29 | `1ce5185`·`754bdcc` | `DL-R02` 배지 회수·`badge.award.revoked.v1` 발행, 칭호 관리자 회수·본인 컬렉션 회수됨 표시·배지 정의 일괄 회수(flag 기본 OFF) |
| infrastructure #78·#79 | 12-26 22:29·23:32 | `a9e8478`·`3884dfd` | 배지·칭호 회수 이벤트 토픽 선언 반영(저장소 선언만, 브로커 미적용) |
| ai-team #118 | 12-30 06:18 | `4cfb14c` | R-16 Gateway 입력 분리와 가입·재동의 공통 계약 |
| ai-agent-service #8 | 12-30 06:21 | `d2a0b4a` | R-16 Gateway 입력 분리 및 모의 정책 |
| ai-team #117 | 12-30 06:21 | `b1efef1` | 개인정보 보관 기간 부분 확정 기록(`D-V41-124`) |
| reward-service #22 | 12-30 09:24 | `06e3d95` | 배지 회수 중단·재개 ID별 대조 회귀 시험 보강(PR CI·main `Reward CI` 통과, 운영 잔량 미확인) |

### 2.2 Community(C1·C2), Asset(A1·A2), Activity(E2-01)

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| asset-service #1·#2 | 12-26 23:29·12-27 00:30 | `733de71`·`0068fb7` | A1 코어 인벤토리·User Lock·관리자 발급·지갑 내부 API(기본 flag OFF) |
| community-service #1·#2 | 12-27 00:44·01:01 | `9ec8627`·`3a1b5ed` | C1 공간·정책·역할·멤버십·CREW 개설·이벤트 7종 및 계약 검증 |
| ai-team #108·#110~#113 | 12-27 00:44~14:27 | `53489bd`~`4a7724f` | Community C1·C2 누락 오류 응답 선언 보완(5건) |
| ai-team #109 | 12-27 13:01 | `5cc80c7` | 개설권 보상 확정 후 재판정(`D-V41-123`) |
| auth-service #35·#36 | 12-27 13:01·13:52 | `08ddd5c`·`4ac214c` | C2 `svc-community` 내부 관계 조회 권한·서비스 scope 등록 |
| social-service #7 | 12-27 13:31 | `dc44715` | C2 차단 확인용 내부 관계 조회에 `svc-community` 허용 |
| asset-service #3·#4 | 12-27 13:21·20:05 | `4c2e5b5`·`26af6cd` | A2 개설권 예약·확정·해제·보상 대기 및 연결 단절 503 보강 |
| community-service #3~#5 | 12-27 13:52~19:10 | `4914766`·`6dd422f`·`7436e10` | C2 가입 신청·초대·차단 확인·접근 판정·관리자 감사 및 안정화 |
| community-service #6 | 12-27 20:31 | `317b936` | 빌드·테스트 CI 추가 및 테스트 DB PostgreSQL 19 통일 |
| web-bff #15 | 12-27 20:45 | `769f043` | Community 1차 사용자 API 23개 중계 |
| infrastructure #86·#87 | 12-27 22:48·23:18 | `21b796a`·`98512ea` | C2 Community Kafka 최소 권한 선언(브로커 미적용)·PostgreSQL 백업/복구 대상 확장 |
| activity-service #1 | 12-28 20:54 | `a93e5b8` | E2-01 감상 기록 첫 구현(코드·모의 통합·main `Activity CI` 통과, 실서비스 연동 E2E 미완료) |
| infrastructure #95 | 12-28 22:11 | `f307a64` | `activity-service` Kafka 최소 권한 선언 및 거부 시험(저장소 선언·CI만, 브로커 미적용) |

### 2.3 프론트엔드 1차(`platform-web`), 첫 공개 준비 및 `appearanceMode` E2E

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| web-bff #13·#14 | 12-26 22:29·12-27 20:07 | `8c9bcba`·`304486a` | 세션·503 문서 정합 및 하위 5xx Problem 전달 |
| platform-web #1·#3·#4 | 12-28 00:56~13:50 | `7b57673`·`e1c81e4`·`02ee6be` | 1차 앱 골격·CI, 1차 화면·`web-bff` 세션 연동(#2 대체 닫힘), 접근 로그 IP 필터 보강 |
| web-bff #16~#21 | 12-28 08:54~12-29 06:52 | `9bcf750`~`9ba5737` | 가입·이메일 인증·로그아웃 세션 폐기(#16), 가입 요청 제한 정리(#17), Redis 장애 503·세션 키 정리(#18·#19), 프로필 `appearanceMode` 전달(#20), 오류 응답 계약 정합(#21) |
| auth-service #37·#40 | 12-28 14:23·12-29 08:25 | `056fffa`·`2940bdf` | 로그인 실패 화면 404 복구(관리자 MFA 유지), 폼 로그인 실패 집계 수정 |
| ai-team #107 | 12-28 16:56 | `2c3ff19` | 프론트엔드 1차 착수 승인 기록(`AGENTS.md`·`ROADMAP.md`) |
| ai-team #114~#116 | 12-28 20:21~12-29 06:02 | `b73a189`·`779dcd6`·`f5478be` | `web-bff` 503·첫 공개 오류 응답 및 프로필 `appearanceMode` 계약(`D-V41-37`) |
| infrastructure #88~#94·#96~#103·#108 | 12-28 09:39~12-29 17:51 | `45fcef9`~`34bce7b` | 첫 공개용 웹 엣지 프록시·로그인 경로 제한·TLS/mTLS·암호화 백업·실행 구성·가입/메일 확인 종단 시험(기본 닫힘, #107 대체 닫힘)·Release 검증·장애 복구 시험 |
| infrastructure #109 | 12-30 09:31 | `10ca7ce` | 새 브라우저 세션에서 화면 테마(`appearanceMode`) 서버 복원 E2E 검증 추가(PR CI 18건·main 전 워크플로 통과, 운영 배포 미확인) |

### 2.4 CI 정비, 릴리스 파이프라인, 필수 검사 적용 및 기타

- **CI 의존성 캐시·비밀 스캔 정비 5건 병합 (12-28 20:54):** `platform-common` #12(`644a949`), `user-service` #27(`ad302ff`), `challenge-service` #9(`2ce80bc`), `notification-service` #9(`c7a04c7`), `ai-team-discord-bot` #9(`bced9e5`). *(이전 대기 6건 중 `reward-service` #14만 open)*
- **실행 JAR GitHub Release 워크플로·회귀 시험 병합 (12-29):** `auth-service` #38·#39·#41(`0014225`·`8693d24`·`db9a0ce`), `user-service` #32·#33(`1d95d9c`·`3fd9711`), `notification-service` #10·#11(`3e52724`·`a339747`), `web-bff` #22·#23(`7a8731a`·`bd36f16`). *(워크플로·시험 병합만 완료; 실제 GitHub Release 게시 없음)*
- **브랜치 필수 검사 규칙 적용:** `infrastructure` `main-required-ci`(12-28), `auth-service`·`user-service`·`notification-service`·`web-bff` `main-required-ci`·버전 태그 규칙(12-29), **`community-service`·`activity-service` `main` 필수 검사에 `Build, test and quality` 추가 적용(12-30 09:23)**.
- **그 밖의 병합:** `ai-team` #105(12-25 11:15, `90bee97`, 이전 상태 스냅샷), `auth-service` #34(12-27 12:51, `f4f22fe`, Spring Boot 4.2.1), `infrastructure` #80·#81·#83·#84(12-27, 의존성 갱신), `infrastructure` #85(12-27 13:21, `abe8ade`, Kafka 4.4 전환 대비 계획), `infrastructure` #75~#77·#104~#106(12-25~12-30, MN56 이미지·검수 오프라인 도구, 유료 호출 없음).
- `content-service`: 병합 없음.

## 3. 열린 PR·이슈와 결정 대기

조회 시각 2026-12-30 10:22 KST 기준. 전 17개 저장소에서 **열린 이슈는 0건**, **열린 PR은 7건**이다(이 스냅샷 Draft PR 제외). 모든 열린 PR의 `reviewDecision`은 비어 있다.

| 대상 | 상태 | HEAD | CI | 대기 내용 · 다음 결정자 |
| --- | --- | --- | --- | --- |
| asset-service #5 | open, MERGEABLE/CLEAN | `c699f4a` | SUCCESS 2 (`Build, test and quality`·`Secret scan`) | PR 및 `main` push 빌드·시험·품질 검사 워크플로 추가(`cez/e7df854b`, 12-30 개설) → 독립 리뷰 후 사용자 병합 및 `main` 필수 검사 반영 |
| reward-service #14 | open, MERGEABLE/CLEAN | `ccd272f` | SUCCESS 2 (12-23 기준, `main` 대비 8커밋 뒤처짐) | CI `setup-gradle` 의존성 캐시 추가 → 최신 `main`(`06e3d95`) 기준 CI 재검증 후 사용자 병합 |
| infrastructure #82 | open, MERGEABLE/BLOCKED | `a5755ed` | SUCCESS 7 (12-26 기준, 필수 검사 `web-edge` 누락·`main` 대비 28커밋 뒤처짐) | Dependabot `apache/kafka` 4.3.1 → 4.4.0 → **현재 병합 불가**. 최신 `main` rebase, 필수 검사 6건+`Launch services` 통과, 독립 검토 후 사용자 병합 |
| infrastructure #50 | draft, MERGEABLE/BLOCKED | `2dd1fd1` | SUCCESS 6 (필수 검사 `web-edge` 누락) | MN56 승인 전용 Windows 루프백 실행기. Draft 유지 → 재개 여부 **사용자 결정** |
| ai-team #85 | open, MERGEABLE/CLEAN | `c08a400` | SUCCESS 1 | 신격 AI·세계의 기억·일러스트레이터 설계안. 12-25 분류 코멘트 완료(남길 부분만 새 PR로 분리 제안) → **사용자 결정(닫기/분리)** |
| ai-team #46·#61 | draft, MERGEABLE/CLEAN | `eea97a0`·`10c5f67` | #46 SUCCESS 1 / #61 없음 | Project-B PoC(**병합 금지**). 유지 이유·다음 조건 코멘트 완료 → 실기기 측정 및 스택 확정 후 닫기 검토 |

이전 스냅샷의 열린 PR 중 `ai-team` #104, `auth-service` #33, `activity-service` #1, `platform-common` #12, `user-service` #27, `challenge-service` #9, `notification-service` #9, `ai-team-discord-bot` #9는 모두 병합되었고, 12-25 이후 열린 `platform-web` #2와 `infrastructure` #107은 대체 PR로 닫혔다.

## 4. 미결 정책·사용자 승인 대기

| 항목 | 현재 상태 | 다음 결정자 | 원본 |
| --- | --- | --- | --- |
| E1-D08 카테고리 이벤트 도입 | 미결. 카테고리 변경은 이벤트를 남기지 않음 | 사용자 | [E1 DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) 3절 |
| D-B12 챌린지 완료 이력 타인 공개 | 미결(대표 배지·컬렉션·평판 공개는 확정) | 사용자 | [DECISIONS](../common-platfom/DECISIONS.md) Q-04 |
| D-B16 관리자 권한 매트릭스(잔여) | 세부 역할 분리와 `community.space:admin` 역할 매핑 미결(`DL-R02`, `reward-service` #19·#21은 flag OFF 유지) | 사용자 | DECISIONS D-B16, D-V41-42 |
| Q-14 개인정보 보존 기간·탈퇴 정책 | **부분 확정(`D-V41-124`, ai-team #117):** 계정·본인 글 30일, 접속 기록 90일. 나머지 보관 기간·`D-B13` 충돌·삭제 실행 기능 승인은 미결. `DL-AI02`(`ai-agent-service` #6·#7 병합)는 **flag OFF 유지** | 사용자 | DECISIONS Q-14, D-V41-119·124 |
| Q-23·Q-26·Q-36·D-V41-29 경제·발행·정산 | **부분 확정(`D-V41-116~118`, ai-team #106):** 기본 재화 표시 명칭 `G` 확정, 거래 수수료 5% 소각 확정(경매 규칙은 Wave 3 보류), 실재화 이동은 0원 가상 원장·**flag OFF 유지**. 실제 `G` 이동 활성화·MN56 `tmp-` 폐기 확인·아이템 희귀도/가격 등은 미결 | 사용자 | DECISIONS Q-23·26·36, D-V41-116~118 |
| AniList 외부 공급처 flag ON | `DL-CT01`(`content-service` #12) 병합 완료. **문의 회신 전까지 AniList는 flag OFF 및 상세 조회 비저장 유지** | 사용자(문의 회신 확인) | DECISIONS D-V41-112 |
| D-V41-111 "작은 삽화" 기준 초안 확정 | **Wave 4 `DL-M01` 착수 시 확정(`D-V41-120`, ai-team #106)**, 그때까지 초안 유지 | 사용자 | DECISIONS D-V41-111·120 |
| 미생성 저장소 6곳 신규 생성 승인 | `commerce`, `schedule`, `deliberation`, `moderation`, `adventure`, `media` — **해당 Wave 착수 시 저장소별 사용자 승인(`D-V41-121`, ai-team #106)** | 사용자 | DECISIONS D-V41-121, [DUET_LAB_IMPLEMENTATION_PLAN](../common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) 4장 |
| AMC 예산·유료 API·키 관리 | 운영 예산 보류, **유료 외부 호출 0 유지**, 키 관리 계층(`Q-33`) 미결 | 사용자 | [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) 4절 |
| Project-B 스택 최종 결정 | Tauri 2·Electron 실기기 측정 대기(#46·#61) | 사용자 | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| Figma 디자인 승인·프론트 착수 | **1차 범위 승인 해제(ai-team #107, 12-25)** → `platform-web` #1·#3·#4 병합. 범위 밖 화면·모바일·Admin Console(`Q-34`)은 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지 | 사용자 | [AGENTS](../common-platfom/AGENTS.md), ai-team #107 |
| PostgreSQL 19.0 전환 실행(#72) | 검증(#34)·런북(#72) 병합 완료. 격리·운영 실행은 별도 승인 | 사용자 | infrastructure #72 |
| Kafka ACL 운영·격리 적용 | 저장소 선언·CI 검증만 병합(#71·#74·#78·#79·#86·#95). 실제 브로커 적용은 별도 승인 | 사용자 | infrastructure #71·#74·#78·#79·#86·#95 |
| 숨은 보상 플래그 켜기 | `CHALLENGE_HIDDEN_REWARDS_ENABLED` 기본 false. 운영 활성화는 별도 승인 | 사용자 | challenge-service #7 |
| 운영 배포·실제 데이터 삭제·재동의 강제 적용 | 전 서비스 미배포. 실제 배포·삭제 실행·재동의 강제 적용 및 R-18·R-19 본 반영은 보류·별도 승인 | 사용자 | `c7a5fbb6` 대조, DECISIONS D-V41-124 |
| ai-team #85 정리(닫기/분리) | 12-25 분류 코멘트 완료(남길 부분만 새 PR로 분리 제안). 닫기는 사용자 승인 | 사용자 | ai-team #85 |
| 오래된 waiting run·병합된 `cez/*` 잔여 정리 | waiting run 11건(6절, `activity-service` 5건 포함), 병합 후 남은 원격 `cez/*` 79개·닫힌 PR 4개(8절). 취소·삭제는 사용자 승인 | 사용자 | cockpit API, 8절 |

## 5. 다음 단계와 작업 큐

12-25 스냅샷의 Wave 2 선행·핵심 항목(`DL-A01`: `auth-service` #33·`ai-team` #104, `ai-agent-service` `AI CI` 복구: #6~#8, `DL-R02`: `reward-service` #19·#21·#22, `DL-U03`: `user-service` #31, `DL-AI02`: `ai-agent-service` #6·#7, `activity-service` #1, Community C1·C2: `community-service` #1~#6·`web-bff` #15, Asset A1·A2: `asset-service` #1~#4, 테마 새 세션 E2E: `infrastructure` #109, CI 정비 5건: `platform-common` #12·`user-service` #27·`challenge-service` #9·`notification-service` #9·`ai-team-discord-bot` #9)은 모두 **병합·CI 통과**까지 완료되었다.

- **보류 유지(착수 제외):** R-18, R-19 본 반영, 유료 AI 호출, 운영 배포, 실제 데이터 삭제, 재동의 강제 적용, AniList flag ON(문의 회신 전까지 OFF 유지).

| 우선 | 작업 | 선행·비고 |
| --- | --- | --- |
| P0 | **`asset-service` #5 (`Asset CI`) 독립 리뷰·사용자 병합 및 `main` 필수 검사 반영** | PR #5 open(`c699f4a`, CI 2건 SUCCESS). `community-service`·`activity-service`는 12-30 필수 검사 적용 완료 |
| P1 | **`user-service` 타인용 칭호·스타일 공개 범위 차단 및 가시성 전달(`D-V41-56`)** | `c7a5fbb6` 대조상 미완료(`reward-service`·`ai-team` 계약 연계 가능) |
| P1 | **`reward-service` 부분 발행 상태 회수 재개 시험·CI 시험 건수 표시 보강** | run `0632c46b` running(6절, 중복 배정 금지) |
| P1 | **`content-service` 기존 승인 콘텐츠의 버전 포함 v2 재발행 경로 구현** | `activity-service` #1 병합 후 A-4 잔여(`content-service` 미구현) |
| P2 | **`activity-service` 실 `auth`·`social`·`activity` 연동 E2E 보강** | 현재 코드·모의 통합만 완료(`activity-service` #1) |
| P2 | **잔여 CI·의존성 PR 정리: `reward-service` #14, `infrastructure` #82** | #14는 최신 `main` 기준 CI 재검증 필요; #82는 rebase·필수 검사 6건+`Launch services`·독립 검토 필요 |
| P2 | **`ai-agent-service` R-19 v9 독립 검토 마감** | run `840b9c19` queued(6절, 중복 배정 금지) |

## 6. Runner와 진행 중 run

사용량은 `node scripts/ai-usage.mjs` 실시간 조회(2026-12-30 10:20 KST) 기준이다.

| Runner | 사용량 | 진행 중(cockpit API) |
| --- | --- | --- |
| Claude | **미확인**(로컬 기록에 사용률 없음). 마지막 5시간 한도 거부는 12-29 16:20 KST 초기화 | waiting: `1787bea2`(platform-common), `f81a5828`(user-service), `3bd4ff12`(activity-service) |
| Codex | **소진**: 5시간 100%(초기화 2026-12-30 12:25 KST), 주간 78%(초기화 2027-01-05 11:21 KST) | queued: `840b9c19`(ai-agent-service R-19 v9 독립 검토). waiting: `135fc67b`(platform-common), `7bd925ba`(user-service), `4135eec3`(reward-service), `8bbd8b16`(challenge-service), `2f74976a`·`56d6917f`·`7eb8c8d6`(activity-service) |
| agy (Antigravity) | **부분 가용**: Gemini Models 주간 26.9%(초기화 2027-01-03 16:10 KST)·5시간 34%(초기화 2026-12-30 13:49 KST) 가용 / Claude·GPT 모델 주간 100% **소진**(초기화 2026-12-31 13:22 KST) | running: `36812d21`(이 작업), `0632c46b`(reward-service 부분 발행 회수 재개 시험·CI 시험 건수 표시). waiting: `fa21235e`(activity-service) |

인수인계 주의:

- Codex(5시간 100%, 12-30 12:25 KST 초기화)와 agy의 Claude·GPT 모델(주간 100%)이 소진 상태다. agy는 Gemini 모델만 가용하며, Codex 고정 노드가 있는 workflow는 [manager-handover 5절](../manager-handover.md#5-사용량-한도-시-runner-재배정)에 따라 배정한다.
- 독립 리뷰는 구현 runner와 다른 runner에 배정한다.
- queued/running run(`36812d21`, `0632c46b`, `840b9c19`)과 같은 범위를 중복 배정하지 않는다.
- `activity-service`의 `waiting` run 5건(`7eb8c8d6`, `3bd4ff12`, `2f74976a`, `fa21235e`, `56d6917f`)은 #1이 이미 `a93e5b8`로 병합되어 재개 불필요하며 취소·정리는 사용자 승인 대기다.

## 7. main CI 상태 (작성 시점 조회)

`run list --branch main`의 워크플로별 최신 실행과 `main` 브랜치 필수 검사 규칙 조회 결과다(2026-12-30 10:21 KST 기준).

| 저장소 | main HEAD | 결과 · 필수 검사 |
| --- | --- | --- |
| ai-team | `b1efef1` | main push CI 없음(`pull_request` 전용). #117 PR 검사(`Verify common platform contracts`) SUCCESS |
| infrastructure | `10ca7ce` | `Infrastructure checks`·`Phase 04 and 05 mail and storage checks`·`Illustrator offline checks`·`Launch services` SUCCESS(`10ca7ce`), `MN56 art review offline tests` SUCCESS(`27b79c7`), `MN56 image API offline tests` SUCCESS(`1519675`). `main` 필수 검사 6건(`secrets`·`kafka`·`data`·`illustrator`·`mail-storage`·`web-edge`, 12-28 적용) |
| platform-common | `644a949` | `Foundation CI` SUCCESS |
| auth-service | `db9a0ce` | `Auth service CI` SUCCESS. `main` 필수 검사 `Build, test and quality`·`Secret scan`(12-29 적용) |
| user-service | `3fd9711` | `User Service CI` SUCCESS. `main` 필수 검사 `Build, test and quality`·`Secret scan`(12-29 적용) |
| reward-service | `06e3d95` | `Reward CI` SUCCESS (#22 반영) |
| challenge-service | `2ce80bc` | `Challenge CI` SUCCESS |
| notification-service | `a339747` | `Notification CI` SUCCESS. `main` 필수 검사 `Build, test and quality`·`Secret scan`(12-29 적용) |
| web-bff | `bd36f16` | `Web BFF CI` SUCCESS. `main` 필수 검사 `Build, test and quality`·`Secret scan`(12-29 적용) |
| content-service | `a267382` | `Content CI`·`Secret scan` SUCCESS. `main` 필수 검사 `Secret scan` |
| social-service | `dc44715` | `Social CI`·`Secret scan` SUCCESS. `main` 필수 검사 `Secret scan` |
| ai-agent-service | `d2a0b4a` | `AI CI`·`Secret scan` SUCCESS(이전 #5 `AI CI` 실패 해소). `main` 필수 검사 `Secret scan` |
| activity-service | `a93e5b8` | `Activity CI`·`Secret scan` SUCCESS. **12-30 `main` 필수 검사에 `Build, test and quality` 추가 적용**(`Secret scan` 포함 2건) |
| community-service | `317b936` | `Community CI`·`Secret scan` SUCCESS. **12-30 `main` 필수 검사에 `Build, test and quality` 추가 적용**(`Secret scan` 포함 2건) |
| asset-service | `26af6cd` | `Secret scan` SUCCESS(main 빌드 CI 없음, `main` 필수 검사 `Secret scan`만 적용). PR #5에서 `Asset CI`(`Build, test and quality`)·`Secret scan` SUCCESS |
| platform-web | `02ee6be` | `Platform Web CI` SUCCESS(`main` ruleset 없음) |
| ai-team-discord-bot | `bced9e5` | `CI` SUCCESS |

## 8. 브랜치 정리 (`cez/*` 감사)

2026-12-23~12-24 감사 결과(12-23 병합 완료 PR 브랜치 197개 일괄 삭제, 12-24 닫힌 미병합 PR `ai-team` #95 1개 단건 삭제, 연결 PR 없는 `cez/*` 삭제 0건)를 기준으로 현재 원격 `cez/*` 상태를 갱신했다(삭제·변경 없음).

- **GitHub 자동 삭제 설정 (`delete_branch_on_merge`):** Team-JEGL 전 17개 저장소 모두 **`false`**다.
- **현재 남은 원격 `cez/*` 브랜치 상태 (조회 시점 88개 — 이 PR 브랜치 `cez/36812d21` 제외):**

| 분류 | 개수 | 내역 |
| --- | ---: | --- |
| **열린 PR (`OPEN`, 유지 필수)** | 5 | `ai-team` `cez/b8ea2f14`(#46 draft, **#61의 base**), `cez/edf0c5c1`(#61 draft), `cez/fe07d063`(#85); `asset-service` `cez/e7df854b`(#5); `infrastructure` `cez/528644ce`(#50 draft) |
| **병합 완료 후 잔여 (`MERGED`)** | 79 | `ai-team` 20, `infrastructure` 18, `auth-service` 8, `web-bff` 8, `community-service` 6, `user-service` 4, `ai-agent-service` 4, `reward-service` 4, `asset-service` 2, `activity-service` 1, `platform-common` 1, `challenge-service` 1, `notification-service` 1, `social-service` 1 (`delete_branch_on_merge=false`로 미삭제) |
| **미병합 닫힘 (`CLOSED`, 12-23 보존)** | 4 | `infrastructure` `cez/d2f4b82b`(#44), `cez/ecf8354f`(#46 draft), `cez/ca94f57a-r2-integration`(#52 draft); `social-service` `cez/18db1f2b`(#4 draft) |
| **연결 PR 없음** | 0 | — |

## 9. 미확인

- 운영 서비스 상태: Discord 봇·Cezar·Cloudflare Tunnel·Docker(이번 작업에서 조회하지 않음), 배포 릴리스 SHA
- Docker 컨테이너 상태, 외부 공개 엔드포인트
- 실제 운영·격리 환경 배포 및 동작: 전 서비스 미배포로 실환경 인증 환경변수 주입, 타인용 칭호·스타일 운영 노출 건수, 배지 회수 운영 잔량, `activity-service` 실 `auth`·`social` 연동, `content-service` 원본·투영 누락 수 모두 미확인
- 운영·격리 Kafka 브로커의 인가 상태·SASL 메커니즘 및 ACL 실제 적용(`infrastructure` #71·#74·#78·#79·#86·#95는 저장소 선언·CI만 확인)
- MN56 장비 실환경 검증(메모리 결함 의심으로 이번 작업에서 미실시)
- Claude Code 실시간 사용률(로컬 기록에 사용률 미표기, 마지막 5시간 한도 거부 초기화 시각만 확인)
- 로컬 worktree 훅 재실행 여부 및 로컬 worktree·로컬 브랜치 정리 상태(원격 `cez/*`만 감사함, 로컬 빌드·컨테이너 미실행)
- 진행 파일(`.ai/team-jegl/progress/common-platform.json`): 실행 루트 기준 미존재 확인(다른 경로 존재 여부는 미확인)
