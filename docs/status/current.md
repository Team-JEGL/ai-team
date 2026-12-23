# AI Team 현재 상태 스냅샷

- 기준 시각: **2026-12-23 17:45 KST** (이전 스냅샷 2026-12-11 17:01 KST)
- 작성: Claude, Cezar run `a29a0993`
- 근거: 래퍼(`scripts/invoke-github.mjs`)로 읽기 전용 조회(`pr list --state merged --search "merged:>=2026-12-11T08:01:00Z"`, `pr view`, `run list --branch main`, `git/matching-refs/tags`), 저장소 문서(DECISIONS·DECISIONS_PENDING·AMC·Project-B), cockpit API(`/api/v1/p/<project>/runs`), `node scripts/ai-usage.mjs`. 확인하지 못한 것은 **미확인**으로 표시한다.
- 갱신 절차: [Manager 인수인계 절차](../manager-handover.md) 4절
- 시각은 KST다. 병합 시각은 GitHub `mergedAt`(UTC)에 9시간을 더했다.

## 0. 상태 단계

설계 → 구현 → 테스트 → 리뷰 → 병합 → 배포 → 실환경 검증. "병합"은 main 반영까지를 뜻한다. 아래 백엔드 서비스는 운영 환경에 **배포한 것이 하나도 없다**. 운영 환경에서 검증한 것도 없다. MN56 통합 격리 환경의 E2E는 "테스트" 단계로 분류한다.

## 1. 프로젝트별 진행

| 프로젝트 | 단계 | 근거 (main HEAD) |
| --- | --- | --- |
| Common Platform E1 계약 | 설계 병합. **E1-D09 확정·반영**, E1-D08 미결(4절) | ai-team #56, [E1 DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) |
| platform-common (common-contracts) | 1.4.0 → 1.5.0 → **1.6.0** 병합. 태그 `common-contracts/v1.6.0`(→ `2d45bcc`) | #8·#9·#10·#11, main `2d45bcc` |
| reward-service | 칭호 정의·지급·조회, 지급 이벤트 릴레이, **칭호 회수·`title.award.revoked.v1` 발행** 병합. 배포 안 함 | #8~#13, main `fa775e1` |
| user-service | 배지·칭호 장착 Read Model, AI 프로필 API, **칭호 지급·회수 이벤트 소비** 병합. 소비자 기본값 꺼짐(`user.title-award.consumer.enabled=false`). 배포 안 함 | #16~#25, main `f4596a8` |
| challenge-service | **공개 조회의 숨은 보상 가림**(#7)과 관리자 상세 조회(#8) 병합. 숨은 보상 생성 플래그 `CHALLENGE_HIDDEN_REWARDS_ENABLED` **기본 false**. 배포 안 함 | #6~#8, main `ee549e9` |
| content-service | 검수 대기열, 태그·PostgreSQL 검색, 외부 ID, 좋아요·후기(E4-01), 후기 공개 범위·양방향 차단, 하위 콘텐츠 목록 병합. 배포 안 함 | #3~#10, main `0b0a344` |
| social-service | E1-D09 v2 관계 이벤트, 내부 관계 일괄 조회 API 병합. 배포 안 함 | #3·#5, main `2fc0ca4` |
| web-bff | social·content 중계, 세션 잠금 보강, 콘텐츠 검색·태그 자동완성·하위 목록·좋아요·후기 GET 중계, 대용량 응답 동시 처리 제한 병합. 배포 안 함 | #5~#8·#10~#12, main `ba468b8` |
| auth-service | social·content 위임 scope, 콘텐츠 관리자 scope(D-B16), AI_AGENT 계정·프로비저닝(P1-06), activity·내부 관계 scope 병합 | #17~#30, main `559dbc1` |
| notification-service | 레벨 역전 이벤트 DLT 거부, 배지 이벤트 출처 불일치 거부 병합 | #7·#8, main `06be1fb` |
| ai-agent-service | AI Agent·Gateway Mock 1차 구현 병합. 실제 모델 호출 없음 | #1·#2, main `b0a5cb6` |
| activity-service | E2-01 첫 구현 draft(#1). 리뷰·수정 run waiting | main `d8ad8a8`, 6절 |
| infrastructure (MN56·Kafka) | Social/Content E2E 2단계, 칭호 토픽·소비 그룹·DLT 등록, **전체 토픽 Kafka ACL 선언(#71, 운영·MN56 미적용)** 병합 | main `b5f23d1` |
| Illustrator AI | 일시 중지 | — |
| 프론트엔드 | 차단: `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` | [AGENTS](../common-platfom/AGENTS.md) |
| AI Management Center | 설계 병합(mock 우선). 실제 제공자·예산 미결 | [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) |
| Project-B | 설계. 스택 미확정. PoC draft(#46·#61, 병합 금지) | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| ai-team-discord-bot | 이전 스냅샷 이후 병합 없음. main `a1ed115` | 서비스 상태는 미확인(7절) |
| Project-C | 이 팀 범위 밖(DECISIONS 001) | — |

## 2. 12-11 17:01 이후 병합된 주요 변경

모두 운영 배포 전이다. 사용자 지정 항목 위주로 적고 Dependabot·CI 정비 PR은 묶어서 적는다.

### 2.1 E1-D09 확정과 반영

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| ai-team #56 | 12-11 22:14 | `308dbc7` | E1-D09 이벤트 분류와 재처리 보호 문서화. DECISIONS 2026-12-11 "E1-D09 v2 순번 계약과 D-V41-25 독립 발생 사실 예외 확정(사용자 승인)" |
| social-service #3 | 12-12 15:31 | `b6c3a86` | social 관계 이벤트 v2(`data.version`) 발행·계약 동기화 |
| content-service #7 | 12-15 08:42 | `bcf5222` | 콘텐츠 등록·승인·반려 이벤트 v2 발행 전환 |

### 2.2 칭호 이벤트

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| platform-common #8 | 12-14 12:56 | `c57be1b` | 공통 봉투 1.4.0(Activity 이벤트 허용). 태그 `common-contracts/v1.4.0` |
| platform-common #9 | 12-14 23:16 | `c51cb9c` | 공통 봉투 1.5.0(칭호 이벤트 허용). 태그 `common-contracts/v1.5.0` |
| platform-common #10 | 12-23 07:15 | `9c62872` | `title.award.revoked.v1` 계약 초안 |
| platform-common #11 | 12-23 09:37 | `2d45bcc` | `title.award.revoked.v1`을 common-contracts **1.6.0**으로 승격. 태그 `common-contracts/v1.6.0`(태그 객체 `61f07a8` → 커밋 `2d45bcc`), GitHub Release 12-23 10:09 |
| reward-service #13 | 12-23 11:37 | `fa775e1` | 칭호 회수, 정의 비활성화 시 회수, `title.award.revoked.v1` 발행(1.6.0). 운영자 회수 HTTP API는 후속 |
| user-service #25 | 12-23 14:42 | `f4596a8` | `title.award.revoked.v1` 소비(칭호 회수 2단계). 소비자 기본 비활성, 운영·MN56 미적용 |

선행 병합: ai-team #74(D-V41-45 지급 이벤트 계약), infrastructure #28(`title.award.events` 토픽), reward-service #9~#11(칭호 지급·릴레이·실제 Kafka 재시도 검증), user-service #17(칭호 Read Model).

### 2.3 challenge-service 숨은 보상

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| challenge-service #7 | 12-23 14:23 | `66f52da` | 공개 챌린지 조회에서 숨은 보상 가림. `challenge.rewards.hidden-creation-enabled`(`CHALLENGE_HIDDEN_REWARDS_ENABLED`) **기본 false**: 꺼져 있으면 숨은 보상 생성 요청은 400. 숨은 보상 저장 후 이전 버전 롤백 금지(수정 배포) |
| challenge-service #8 | 12-23 14:39 | `ee549e9` | 관리자 챌린지 상세 조회, #7 리뷰 지적 반영(플래그 검사를 멱등 블록 안으로 이동) |

### 2.4 content 검색·후기와 web-bff 중계

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| content-service #3 | 12-11 17:22 | `3cbe09f` | 검수 대기열·승인/거절 API |
| content-service #4 | 12-11 22:06 | `8316c09` | 태그와 PostgreSQL 검색 |
| content-service #5 | 12-12 15:31 | `fd1a124` | 외부 식별자 저장·조회 |
| content-service #6 | 12-14 13:02 | `720713e` | E4-01 좋아요·후기, `content.preference.events` |
| content-service #8·#9 | 12-15 13:30·18:19 | `46241c1`·`204c516` | 후기 FOLLOWERS 공개 범위·양방향 차단 연동, 관계 조회 시간 상한 |
| content-service #10 | 12-20 21:14 | `0b0a344` | E1-05 하위 콘텐츠 목록 |
| web-bff #5 | 12-12 15:31 | `9e19700` | social 관계·content 카탈로그 중계 |
| web-bff #6·#7 | 12-12 20:38·12-14 23:52 | `c4802ce`·`798a4bb` | 세션 잠금·토큰 CAS·폐기 재확인 보강 |
| web-bff #11 | 12-18 17:49 | `9c8f4ee` | E4-01 좋아요 상태·후기 목록·상세 GET 중계 |
| web-bff #8 | 12-20 21:32 | `41b655c` | E1-06 콘텐츠 검색·태그 자동완성·하위 콘텐츠 GET 중계 |
| web-bff #12 | 12-20 22:30 | `ba468b8` | 검색·하위 목록 대용량 응답 동시 처리 제한 |

### 2.5 Kafka ACL

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| infrastructure #71 | 12-23 09:47 | `b5f23d1` | 전체 토픽 Kafka ACL 선언, `scripts/kafka-acls.sh`(plan/apply/remove/verify), DLT 재처리 전용 계정 `ops-dlt-replay`. **저장소 변경만. MN56·운영 Kafka에는 적용하지 않음(별도 승인 필요)**. 운영 브로커 인가 상태·SASL 메커니즘·`super.users`는 확인 필요로 남김 |

### 2.6 랩 02~05 병합분

공개 저장소이므로 각 PR의 세부 조건은 적지 않는다.

| PR | 병합 | 커밋 | 구분 |
| --- | --- | --- | --- |
| reward-service #12 | 12-23 07:04 | `87d9bee` | 랩 02. 배지·칭호 조회의 조회자 필터 순서 회귀 테스트 |
| challenge-service #6 | 12-23 07:04 | `c809621` | 랩 03. 참여·완료·이력 응답의 보상 참조 비노출 테스트 |
| user-service #24 | 12-23 07:04 | `4728071` | 랩 04. 칭호 지급 이벤트 소비, 회수 tombstone·DLT |
| infrastructure #70 | 12-23 07:04 | `a0e27ef` | 랩 05. 칭호 이벤트 소비 그룹·DLT·ACL 등록, DLT 재처리 도구 |

### 2.7 그 밖의 병합

- ai-team #57~#88(문서. #84·#86은 작성 중 12-23 17:33~17:35에 병합): 상태 스냅샷(#57), 계약·scope 결정 D-V41-42~50(#70·#72~#76), 디자인 개편 정책 U-01~U-09와 P0 갭 분석(#66·#67·#68), 프로필 꾸미기·컬렉션 D-V41-52~66(#80), 배지 희귀도·개별 지급(#83), 운영·사용량 최적화(#69·#71·#79), Common Platform 명칭 유지 D-V41-51(#78), 그 밖의 결정 기록(#77·#81·#82·#87·#88).
- auth-service #18~#30: D-B16 콘텐츠 관리자 scope(#18), P1-06 AI 계정(#23), 관련 scope(#24~#26), Dependabot(#11·#20~#22·#28~#30).
- infrastructure: MN56 Social/Content E2E(#20~#22·#32·#33), Kafka 계약 반영(#27~#29), CI 보강(#30·#31·#55), Dependabot(#12·#23~#26·#40~#43).
- ai-team-discord-bot, community-service, asset-service, activity-service: 병합 없음.

## 3. 열린 PR·이슈와 결정 대기

조회 시각 17:40 KST 전후. CI는 `statusCheckRollup` 결론 개수다. 리뷰 결정(`reviewDecision`)은 모두 비어 있다.

| 대상 | 상태 | HEAD | CI | 대기 내용 · 다음 결정자 |
| --- | --- | --- | --- | --- |
| ai-team #84 | **병합 12-23 17:35** | `ab0c7c8` | SUCCESS 1 | Gateway Mock 1차 구현 범위·실행 허가 한계 문서. 더는 대기 아님 |
| ai-team #85 | open, MERGEABLE/CLEAN | `c08a400` | SUCCESS 1 | AI 설계·백로그 제안. 본문에 "별도 검토 필요"(기존 결정 D-V41-62와의 관계, 보상 공개·보존 기준, 서비스 경계·신규 권한·외부 비용 승인) → **사용자 결정** |
| ai-team #86 | **병합 12-23 17:33** | `cb3ad0d` | SUCCESS 1 | E1 프로필 `imageUrl` 상대 경로 정정, 검색 커서 400 구분. user-service #10 종결 조건 중 계약 쪽 충족 |
| web-bff #9 | **draft**, MERGEABLE/CLEAN | `5b93505` | SUCCESS 2 | 세션 위임 프로필 이미지 GET 중계. user-service #10 종결 조건. 마무리 run `b8eeafd3` queued → 완료 후 리뷰 |
| user-service #10 (이슈) | open | — | — | `imageUrl` 형식 불일치. ai-team #86(병합됨)과 web-bff #9가 병합되면 닫는다(이슈 본문). 남은 조건은 web-bff #9 |
| infrastructure #11 | open, MERGEABLE/CLEAN | `c68d835` | SUCCESS 6 | Dependabot postgres 18.7 → **19.0(major)**. #34 검증과 전환 절차서(run `631725f1` queued) 후 **사용자 수동 승인** |
| infrastructure #34 | open, MERGEABLE/CLEAN | `330ce9f` | SUCCESS 4 | PostgreSQL 19.0 격리 복구·원본 복귀 검증. #45 CI에서 같은 스크립트 통과(코멘트 12-23). 독립 검토 run `91fe3581` queued |
| infrastructure #44 | **closed 12-23 17:33** | `5f46b8a` | SUCCESS 5 | 검증 전용. 4.58 업그레이드는 #43으로 병합됨, restore job 통과 후 닫음(브랜치 유지) |
| infrastructure #45 | **closed 12-23 17:33** | `17a1724` | SUCCESS 4 | CI 전용 검증 완료로 닫음. 결과는 #34로 이전 |
| infrastructure #50 | **draft** | `2dd1fd1` | SUCCESS 6 | MN56 승인 전용 Windows 루프백 실행기. 12-23 점검 결과 Draft 유지: rebase·재실행, Windows 실기·독립 보안 검토 남음 → 재개 여부 사용자 결정 |
| infrastructure #52 | **closed 12-23 17:33** | `eab307a` | SUCCESS 7 | #53으로 대체(12-21 병합)되어 닫음. 남은 일은 별도 작업 |
| ai-team #46·#61 | draft | `eea97a0`·`10c5f67` | — | Project-B PoC. **병합 금지** |
| ai-team #48 | draft | `90a8136` | — | presence·사용량 분석·홈 위젯 요구사항 |
| activity-service #1 | draft | `626ea94` | — | E2-01 첫 구현. 리뷰·수정 run waiting(6절) |
| user-service #8·#12 (이슈) | open | — | — | #8 FOLLOWERS 공개 범위(social 연동), #12 Flyway V4·generic plan 점검(run `6e106159` queued) |

이전 스냅샷의 auth-service #10~#12, infrastructure #9·#10·#12, content-service #3, ai-team #56, auth-service #17은 병합 또는 닫힘으로 더는 열려 있지 않다.

## 4. 미결 정책·사용자 승인 대기

| 항목 | 현재 상태 | 다음 결정자 | 원본 |
| --- | --- | --- | --- |
| E1-D08 카테고리 이벤트 도입 | 미결. 카테고리 변경은 이벤트를 남기지 않는다. 도입하려면 별도 계약 PR로 type·스키마·topic 추가 | 사용자(Manager가 소비자 필요성 정리 후 제안) | [DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) 3절 |
| D-B12 프로필 필드 타인 노출(잔여) | 대표 배지 공개(D-V41-36, 12-14)와 타인 배지·칭호 컬렉션 공개(D-V41-64, 12-15)는 확정. **챌린지 완료 이력 공개만 미결** | 사용자 | [DECISIONS](../common-platfom/DECISIONS.md) D-V41-64·Q-04 |
| D-B16 관리자 권한 매트릭스(남은 scope) | 부분 확정. `content.review:manage`·`content.category:manage`·`challenge:manage`·`badge:manage`·`ai.agent:admin`·`ai.kill-switch:approve`·`ai.kill-switch:release`는 HUMAN+ADMIN+MFA+`administrator` 재조회 조건으로 확정. **세부 역할 분리와 `community.space:admin` 역할 매핑 미결** | 사용자(E7-00 착수 전) | DECISIONS D-B16, D-V41-42 |
| AMC 예산·유료 API·키 관리 | 미결. 운영 예산 보류, **유료 외부 호출 0 유지**, 키 관리 계층(Q-33) 미결 | 사용자(비용 승인 대상) | [AMC 4절](../common-platfom/AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요) |
| Project-B 스택 최종 결정 | 미결. Tauri·Electron 병행 PoC 실측 후 판단(2026-12-08 사용자 결정). Unity 실행 방식·최소 OS 미결 | 사용자 | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| Figma 디자인 승인·프론트 착수 | 미결. 프론트 Task는 `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지 | 사용자 | [AGENTS](../common-platfom/AGENTS.md) |
| postgres 19.0(infrastructure #11) | major. #34 검증·절차서 후 수동 승인 | 사용자 | 3절 |
| Kafka ACL 운영·MN56 적용(#71) | 저장소 선언만 병합. 적용은 별도 승인 | 사용자 | infrastructure #71 |
| 숨은 보상 플래그 켜기 | 기본 false. 운영에서 켜는 결정은 배포·운영 승인 범위 | 사용자 | challenge-service #7 |
| ai-team #85 별도 검토 항목 | 3절 | 사용자 | ai-team #85 |
| 오래된 waiting run 정리 | `8bbd8b16`(challenge), `4135eec3`(reward), `7bd925ba`·`f81a5828`(user), `135fc67b`·`1787bea2`(platform-common). 취소는 사용자 승인 대상 | 사용자 | cockpit API |

## 5. 작업 큐

| 우선 | 작업 | 선행·비고 |
| --- | --- | --- |
| P0 | 프로필 이미지 경로 정리: web-bff #9 마무리·리뷰 → user-service #10 종결(ai-team #86은 병합됨) | run `b8eeafd3` queued |
| P0 | PostgreSQL 19 전환 준비: #34 독립 검토, 전환 절차서 | run `91fe3581`·`631725f1` queued. 전환은 사용자 승인 |
| P0 | 칭호 회수 후속: 운영자 회수 API(권한 매트릭스 의존), user 소비자 활성화 시점 | D-B16, 운영 승인 |
| P1 | P1 착수 계획 | run `34024fa8` queued |
| P1 | Activity(E2-01) draft #1 리뷰·수정 | run `fa21235e`·`56d6917f`·`2f74976a` waiting |
| P1 | user-service #12 쿼리·마이그레이션 규칙 | run `6e106159` queued |
| P1 | auth svc-user social 관계 scope | run `60ffc65a` queued |
| P2 | CI Gradle 캐시(platform-common·notification·user·reward·challenge), discord-bot Gitleaks·SHA 고정 | 각 run queued(6절) |
| P2 | 오래된 draft·브랜치 정리 목록 작성 | run `2b82fdf0` running. 삭제는 사용자 승인 |

## 6. Runner와 진행 중 run

사용량은 `node scripts/ai-usage.mjs` 실시간 조회(17:40 KST 전후) 기준이다.

| Runner | 사용량 | 진행 중(cockpit API) |
| --- | --- | --- |
| Claude | 미확인(로컬 기록에 사용률 없음). 마지막 5시간 한도 거부는 12-23 14:20 초기화 | running: `a29a0993`(이 작업), `2b82fdf0`(ai-team 정리 목록), `7b6d8432`(content PR 3 리뷰 기록). queued: `34024fa8`, `631725f1`, `91fe3581`, `60ffc65a`, `b8eeafd3`, `6e106159`, CI 캐시 5건(`ac106b81`·`8ef9689e`·`a8d4fa19`·`b4341345`·`86d64ede`), `b14210cc` |
| Codex | **소진**: 주간 100%, 초기화 2026-12-27 09:11 KST(5시간 0%, 초기화 12-23 22:34) | waiting: `7bd925ba`, `135fc67b`, `4135eec3`, `8bbd8b16`, `2f74976a`, `56d6917f` |
| agy | 가용: Gemini 주간 9.8%(초기화 12-27 16:10), 5시간 0% | waiting: `fa21235e` |

인수인계 주의:

- Codex가 12-27 09:11까지 소진이다. Codex 고정 노드가 있는 workflow(`team-jegl-quick-task`의 `qa`)는 실패하므로 [manager-handover 5절](../manager-handover.md#5-사용량-한도-시-runner-재배정)에 따라 배정한다.
- 독립 리뷰는 Claude 구현이면 agy에 배정하는 등 runner를 나눈다. 자기 구현을 혼자 리뷰하지 않는다.
- queued run과 같은 범위를 중복 배정하지 않는다.

## 7. main CI 상태 (작성 시점 조회)

`run list --branch main`의 워크플로별 최신 실행이다.

| 저장소 | main HEAD | 결과 |
| --- | --- | --- |
| ai-team | `ab0c7c8` | main push CI 없음(`pull_request` 전용). #84·#86 PR 검사 SUCCESS |
| infrastructure | `b5f23d1` | Infrastructure checks·Illustrator offline checks·Phase 04 and 05 checks SUCCESS. MN56 image API offline tests는 `323b95b` 기준 SUCCESS(이후 해당 경로 변경 없음 여부 미확인) |
| platform-common | `2d45bcc` | Foundation CI SUCCESS |
| auth-service | `559dbc1` | Auth service CI SUCCESS |
| user-service | `f4596a8` | User Service CI SUCCESS |
| reward-service | `fa775e1` | Reward CI SUCCESS |
| challenge-service | `ee549e9` | Challenge CI SUCCESS |
| notification-service | `06be1fb` | Notification CI SUCCESS(12-23 17:28 재실행 완료) |
| web-bff | `ba468b8` | Web BFF CI SUCCESS |
| content-service | `0b0a344` | Content CI·Secret scan SUCCESS |
| social-service | `2fc0ca4` | Social CI·Secret scan SUCCESS |
| ai-agent-service | `b0a5cb6` | AI CI·Secret scan SUCCESS |
| activity·community·asset-service | `d8ad8a8`·`2d42cd2`·`1b37bcc` | Secret scan SUCCESS(빌드 CI 없음) |
| ai-team-discord-bot | `a1ed115` | CI SUCCESS |

## 8. 미확인

- 운영 서비스 상태: Discord 봇·Cezar·Cloudflare Tunnel·Docker(이번 작업에서 조회하지 않음), 배포 릴리스 SHA
- Docker 컨테이너 상태, 외부 공개 엔드포인트
- ai-team #85, web-bff #9의 독립 리뷰 결과(GitHub `reviewDecision` 없음)
- 운영 Kafka 브로커의 인가 상태·SASL 메커니즘(infrastructure #71 본문의 확인 필요 목록)
- 진행 파일(`.ai/team-jegl/progress/common-platform.json`) 존재 여부
- 로컬 브랜치·worktree 정리 대상(run `2b82fdf0` 결과 대기)
