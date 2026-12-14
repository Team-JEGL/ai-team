# AI Team 현재 상태 스냅샷

- 기준 시각: **2026-12-11 17:01 KST**
- 작성: Claude, Cezar run `449885e0`
- 근거: 래퍼(`scripts/invoke-github.mjs`)로 읽기 전용 조회, git, cockpit API(`/api/v1/p/<project>/runs`), Discord bot `/usage` 캐시(`ops_subscription_usage_cache`), 로컬 인증 파일(값은 보지 않고 종류만 확인). 확인하지 못한 것은 **미확인**으로 표시한다.
- 갱신 절차: [Manager 인수인계 절차](../manager-handover.md) 4절

## 0. 상태 단계

설계 → 구현 → 테스트 → 리뷰 → 병합 → 배포 → 실환경 검증. "병합"은 main 반영까지를 뜻한다. 아래 백엔드 서비스는 운영 환경에 **배포한 것이 하나도 없다**. 운영 환경에서 검증한 것도 없다. MN56 통합 격리 환경의 E2E는 "테스트" 단계로 분류한다.

## 1. 프로젝트별 진행

| 프로젝트 | 단계 | 근거 |
| --- | --- | --- |
| Ggyaal Platform E1 계약 | 설계 병합. E1-D08·E1-D09 미결(4절) | ai-team #53~#55, [E1 DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) |
| social-service (E1-02 팔로우) | 병합. 배포 안 함 | social-service #1·#2, main `7471c22` |
| content-service (E1-04 Category·Catalog) | 병합. 배포 안 함. 검수 대기열은 리뷰 중(#3, 독립 리뷰 run `59a2ff9c` queued) | content-service #1·#2, main `73325f2` |
| MN56 통합 격리 환경 | 병합(E2E 12개 시나리오, leftover·과부하 가드). janitor 최종 검증 전 | infrastructure #16~#19, main `3779798` |
| auth-service | 병합(#13~#16). social·content scope/audience는 구현 중(run `2f511594`) | auth-service main `f982a45` |
| user-service | E1-01 병합. 후속 이슈 #8~#12 열림. 프로필 공개 범위 run 2건 waiting(`7bd925ba` codex, `f81a5828` 리뷰) | user-service main `280f4a4` |
| challenge·reward·web-bff | 병합(challenge #4, reward #7, web-bff #4) | 각 main `4b76fab`·`745d121`·`f8670c5` |
| 프론트엔드 | 차단: `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` | [AGENTS](../common-platfom/AGENTS.md) |
| AI Management Center | 설계 병합(mock 우선). 구현 미착수 | ai-team #50·#51, [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) |
| Project-B | 설계. 스택 미확정, PoC(#46, 병합 금지)와 연동 계약 초안(#47 병합) | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| ai-team-discord-bot | 병합·배포(`a1ed115` = 배포 릴리스). 서비스 active | `readlink`, `systemctl --user is-active` |
| Project-C | 이 팀 범위 밖(DECISIONS 001) | — |

### 12-10~12-11 KST 병합 PR

사용자가 지정한 범위다. 모두 운영 배포 전이다.

| PR | 병합(UTC) | 커밋 | 내용 |
| --- | --- | --- | --- |
| ai-team #50 | 12-10 05:27 | `97d99ca` | AMC 요구사항·로드맵 초안 |
| ai-team #51 | 12-10 10:14 | `e173904` | AMC mock 우선 결정, 감사 후속 |
| ai-team #52 | 12-10 22:08 | `8d820fe` | Ubuntu 설정 지원 |
| ai-team #53 | 12-10 23:24 | `fcd4d92` | E1 content·social 첫 구현 단위 차이 |
| ai-team #54 | 12-11 03:16 | `432c7f3` | E1 Q-37 확정, outbox 전달 보장 |
| ai-team #55 | 12-11 06:36 | `ddd7aaa` | E1 이벤트 version 검사 명확화 |
| infrastructure #17 | 12-10 10:24 | `3779798` | MN56 leftover·과부하 가드 |
| social-service #1 | 12-10 10:57 | `70eaf33` | 골격, E1-02 팔로우 |
| social-service #2 | 12-11 06:36 | `7471c22` | 팔로우 요청 회귀 테스트, outbox 릴레이 리스 검증 |
| content-service #1 | 12-10 10:57 | `ae7a92d` | 골격, 계층형 Category |
| content-service #2 | 12-11 03:16 | `73325f2` | Catalog 등록·조회·수정, outbox 선행 |

같은 기간에 ai-team #49, infrastructure #16·#18·#19, challenge #4, reward #7, web-bff #4도 병합됐다. KST 12-10에는 challenge-service #3(`8e5011c`), web-bff #3(`1acc4bf`), auth-service #14(`f982a45`)도 병합됐다.

## 2. 열린 PR

| PR | 상태 | HEAD | CI | 비고 |
| --- | --- | --- | --- | --- |
| ai-team #46 | draft | `eea97a0` | SUCCESS 1 | Project-B PoC. **병합 금지** |
| ai-team #48 | draft | `90a8136` | SUCCESS 1 | 사용자 presence·사용량 분석·홈 위젯 요구사항 |
| ai-team #56 | draft | `5008dc2` | 미확인 | E1-D09 분류. 사용자 결정 대기 |
| auth-service #17 | draft | `bc41ff2` | 미확인 | social·content scope. Codex 보안 리뷰 중 |
| content-service #3 | draft | `4eb0a61` | Secret scan SUCCESS, Build/test/quality IN_PROGRESS | 검수 대기열·승인/거절 API. Claude 독립 리뷰 `59a2ff9c` |
| infrastructure #9~#12 | open | `33f76f7`·`e1350ed`·`00d782f`·`4ad2de9` | 각 SUCCESS 4 | Dependabot: seaweedfs 4.56, redis 8.12.0, **postgres 19.0(major)**, mailpit 1.34.1 |
| auth-service #10~#12 | open | `761a49b`·`4315c2a`·`c8cfc2f` | #10 **FAILURE 1**, #11·#12 SUCCESS 2 | Dependabot: plugin.spring 2.5.0, gradle-wrapper 9.9.3, jvm 2.5.0 |

열린 이슈는 user-service #8~#12(E1-01 후속)뿐이다. #8은 social-service 권한 연동이 필요하다.

## 3. 서비스 간 의존성

- social·content → auth: scope/audience 발급(run `2f511594` 진행 중) → web-bff 라우팅 → E2E 확장.
- user-service #8(FOLLOWERS 공개 범위) → social-service 팔로우 조회 연동.
- 차단·뮤트 → social 관계 이벤트 소비. 이 소비는 E1-D09 결정 전에는 구현하지 않는다([E1 README](../../contracts/common-platform/e1-v0.1.0/README.md)).
- 실제 Kafka 검증 → infrastructure MN56 토픽(#19) 위에서 수행.
- challenge 자동 진행 → reward 보상 지급(#7 배지 지급까지 병합).
- AMC → mock 모델 어댑터 우선. 실제 제공자·키 관리는 4절 미결.

## 4. 미결 정책·사용자 승인 대기

| 항목 | 상태 | 원본 |
| --- | --- | --- |
| E1-D08 카테고리 이벤트 도입 | 미결. 확정 전에는 이벤트를 발행하지 않음 | [DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) |
| E1-D09 이벤트 version·순번 | 미결. 13개 이벤트의 소비자 구현 보류 | 같은 문서 |
| AMC 예산·유료 API·키 관리 | 미결. 유료 외부 호출 0 유지 | [AMC 4절](../common-platfom/AI_MANAGEMENT_CENTER.md#4-미결사용자-승인-필요) |
| Project-B 스택 최종 결정 | 미결. 병행 PoC 후 판단 | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| postgres 19.0(infrastructure #11) | major. 호환성 검토 후 수동 승인 | — |
| Figma 디자인 확정 | 프론트엔드 착수 전 필요 | — |
| 오래된 waiting run 정리 | `8bbd8b16`(challenge), `4135eec3`(reward). 취소는 사용자 승인 대상 | cockpit API |

## 5. 작업 큐

| 우선 | 작업 | 선행·비고 |
| --- | --- | --- |
| P0 | Social·Content 통합: auth scope/audience, web-bff 라우팅, user 연동, 실제 Kafka 검증, 차단·뮤트 반영, E2E 확장 | scope/audience 진행 중(`2f511594`). 차단·뮤트는 E1-D09 의존 |
| P0 | 이벤트 정합성: E1-D09 분류, Inbox/DLT 검증 | E1-D09 사용자 결정 |
| P0 | 품질 검증: content 최종 리뷰 증거, MN56 janitor 최종 검증, E2E 회귀 | content #3 리뷰 `59a2ff9c` |
| P1 | Content: 검수 → 태그·검색 → 외부 ID → 좋아요·후기 → 추천 | 검수는 content #3 |
| P1 | Activity(E2-01): 감상 기록·인증 | 1차 인증은 `SELF_REPORTED` |
| P1 | Community 구현 | DB 준비는 infrastructure #19 |
| P1 | Asset 핵심 무결성 | [E6-01 설계](../common-platfom/E6-01_ASSET_DESIGN.md) |
| P1 | challenge 자동 진행과 보상 연동 | — |
| P1 | Mock 기반 AI 유저와 관리자 센터 | 4절 AMC 미결과 무관한 mock 범위만 |
| P2 | Project-B Windows 테스트 패키지 | 스택 결정 |
| P2 | MN56 상시 개발 환경과 일회성 테스트 환경 분리 | — |
| P2 | Discord 에이전트 운영 보고 | — |

## 6. Runner와 인수인계

사용량은 Discord bot `/usage` 캐시 기준이다(2026-12-11 15:33 KST 생성).

| Runner | 인증 | 사용량 | 진행 중 |
| --- | --- | --- | --- |
| Claude | 구독 OAuth(Pro). API 키 없음 | 5시간 76%, 주간 64%(관측 12:27 KST) | `449885e0`(이 작업), auth `2f511594`, content 리뷰 `59a2ff9c` queued, user 리뷰 `f81a5828` waiting |
| Codex | ChatGPT 로그인(plus). API 키 없음 | 5시간 30%, 주간 73% | user `7bd925ba` waiting |
| agy | 미확인 | Gemini Models 주간 100%, 초기화 12-14 16:56 KST | 없음 |

**cezar costUsd 해석**: costUsd는 Claude Code가 낸 `total_cost_usd`(API 단가로 환산한 추정치)를 단계마다 더한 값이다. 구독 인증에서는 실제 청구액이 아니다. 같은 세션을 재개하면 이 값이 누적되므로 cezar 합계가 커질 수 있다(예: infrastructure `7560d1bb` 147.54 = 단계별 누적값 10개의 합, 마지막 값 22.82).

`7560d1bb` 판정: Estimated API Cost: $147.54 (재개 누적 합산 의심, 세션 기준 약 $22.8), Actual Charge: Unknown, Credit Usage: Unknown, Subscription Usage: Claude Pro / ChatGPT Plus.

인수인계 체크리스트와 확인 명령은 [manager-handover.md](../manager-handover.md) 2·3절을 따른다. 이번 교대에서 따로 볼 것:

- `2f511594`(auth scope/audience)는 진행 중이다. 같은 범위를 중복 배정하지 않는다.
- content #3은 독립 리뷰가 끝나기 전에는 병합 판정을 하지 않는다.
- 자기 구현을 혼자 리뷰하지 않는다. Codex 주간 사용량이 73%이고 agy는 소진 상태라 리뷰 runner 배정에 주의한다.

## 7. 미확인

- Docker 컨테이너 상태, 외부 공개 엔드포인트
- content-service #3(draft, `4eb0a61`) Build/test/quality 결과(조회 시 IN_PROGRESS, Secret scan SUCCESS). Claude 독립 리뷰 `59a2ff9c` 결과
- `7560d1bb` 비용: Estimated API Cost: $147.54 (재개 누적 합산 의심, 세션 기준 약 $22.8), Actual Charge: Unknown, Credit Usage: Unknown, Subscription Usage: Claude Pro / ChatGPT Plus. Claude 계정의 추가 사용(overage)·크레딧 설정은 로컬에 근거 없음
- 로컬 브랜치·worktree 정리 대상
