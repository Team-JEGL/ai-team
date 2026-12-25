# AI Team 현재 상태 스냅샷

- 기준 시각: **2026-12-25 10:50 KST** (이전 스냅샷 2026-12-23 17:45 KST)
- 작성: Antigravity, Cezar run `652cf303`
- 근거: 래퍼(`scripts/invoke-github.mjs`)로 Team-JEGL 전체 16개 저장소(기존 14개 + `community-service`·`asset-service`) 읽기 전용 조회(`repo list`, `api repos/...`, `pr list`, `issue list`, `run list --branch main`, `git/matching-refs/tags`, `release list`, `events`), 저장소 문서(`DECISIONS.md`·`DUET_LAB_IMPLEMENTATION_PLAN.md`·`community-v0.2.0`·`asset-core-v0.1.0`), cockpit API(`/api/v1/p/<project>/runs`), `node scripts/ai-usage.mjs`. 확인하지 못한 것은 **미확인**으로 표시한다.
- 갱신 절차: [Manager 인수인계 절차](../manager-handover.md) 4절
- 시각은 KST다. 병합·게시 시각은 GitHub UTC 시각에 9시간을 더했다.

## 0. 상태 단계

설계 → 구현 → 테스트 → 리뷰 → 병합 → 배포 → 실환경 검증. "병합"은 main 반영까지를 뜻한다. 아래 백엔드 서비스는 운영 환경에 **배포한 것이 하나도 없다**. 운영 환경에서 검증한 것도 없다. MN56 통합 격리 환경의 E2E는 "테스트" 단계로 분류한다.

## 1. 프로젝트별 진행

| 프로젝트 | 단계 | 근거 (main HEAD) |
| --- | --- | --- |
| Common Platform E1·Duet 기준선 | 설계 병합. **Duet P1~P10 결정·구현 계획(#96)**, **Community v0.2.0(#91)**, **Asset core v0.1.0(#92)**, **user 차단(#93)**, **배지 공개 보상 확인(#94)**, **Wave 1 계약(#97~#103)** 병합. Wave 2 `DL-A01` 계약(#104) open | ai-team main `ccaea64`, [DUET_LAB_IMPLEMENTATION_PLAN](../common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md), [DECISIONS](../common-platfom/DECISIONS.md) |
| platform-common (common-contracts) | **1.7.0** 병합(**DL-P01**: `ai-agent` 봉투 1.6.0, `badge.award.revoked.v1` 계약). 태그 `common-contracts/v1.7.0`(→ `d675357`), Release 게시 | #13, main `d675357` |
| reward-service | 숨은·미출시 공개 카탈로그 감춤(#15), 배지 공개 보상 확인 API·정의 `code` 열·미출시 지급 차단(#16), **DL-R01 배지·칭호 희귀도 5단계(#17·#18)** 병합. 배포 안 함 | #15~#18, main `2a055e0` |
| user-service | 접두 검색 generic plan 수정(#26), **FOLLOWERS 공개 범위 연동(#28)**, **차단 관계 프로필 숨김(#29, D-V41-104)**, **DL-U01 AI 프로필 `GOD` 보조 태그(#30)** 병합. 기존 열린 이슈 #8·#10·#12 모두 해소·종결. 배포 안 함 | #26·#28~#30, main `edc292f` |
| challenge-service | 공개 챌린지 생성·게시 시 보상 배지 검증(`D-V41-107`, fail-closed) 병합. 숨은 보상 생성 플래그 `CHALLENGE_HIDDEN_REWARDS_ENABLED` 기본 false. 배포 안 함 | #10, main `742ce34` |
| content-service | 쓰기 응답 숨은 부모 가림(#11), **DL-CT01 외부 공급처 3곳(TMDB·MusicBrainz·AniList) 연동(#12, AniList flag OFF·비저장 조회)**, **DL-CT02 웹툰·웹소설 관리자 단독 검증 및 스크래핑 가드(#13)** 병합. 배포 안 함 | #11~#13, main `a267382` |
| social-service | 내부 관계 조회 허용 목록에 `svc-user` 추가(`D-V41-91`) 병합. 배포 안 함 | #6, main `db56d8b` |
| web-bff | 세션 위임 프로필 이미지 GET 중계(#9) 병합(`user-service` 이슈 #10 해소). 배포 안 함 | #9, main `ec769e0` |
| auth-service | `svc-user` 내부 관계 조회 scope(#31), `svc-challenge` `reward.badge:verify` scope(#32) 병합. **Wave 2 `DL-A01` PR #33 open**(독립 검토 queued). 배포 안 함 | #31·#32, main `6362c25` |
| notification-service | 이전 스냅샷 이후 병합 없음. CI Gradle 캐시 PR #9 open | main `06be1fb` |
| ai-agent-service | SAS `client_credentials` 프로비저닝 M1(#3·#4), **DL-AI01 대화 속 흠 정책 가드·안내소 KST 교대·동의 한정 인수인계 메모(#5)** 병합. 실제 모델 호출 없음. main `AI CI` 실패(7절) | #3~#5, main `55264fd` |
| activity-service | E2-01 첫 구현 draft(#1) 유지. 리뷰·수정 run waiting(6절) | main `d8ad8a8` |
| community-service | 1차 계약 `community-v0.2.0`(ai-team #91, `D-V41-92~97`) 병합. 서비스 구현(C1) 착수 대기 | main `2d42cd2`, [community-v0.2.0](../../contracts/common-platform/community-v0.2.0/README.md) |
| asset-service | 1차 계약 `asset-core-v0.1.0`(ai-team #92, `D-V41-98~103`) 병합. 서비스 구현(A1·A2) 착수 대기 | main `1b37bcc`, [asset-core-v0.1.0](../../contracts/common-platform/asset-core-v0.1.0/README.md) |
| infrastructure (MN56·Kafka·PG19) | **PostgreSQL 19.0 격리 복구 검증(#34)·전환 런북(#72)**, `user-service` #28 fixture 반영(#73), **DL-P01 `ai.agent.events` 토픽·ACL 선언 및 `badge.award.revoked.v1` 예정 타입(#74)** 병합. 운영·MN56 전환 및 Kafka ACL 적용은 별도 승인 대기 | #34·#72~#74, main `6fffbdd` |
| Illustrator AI | 일시 중지. 생성 이미지 전달 기준선(`D-V41-79~90`, `D-V41-111` 작은 삽화 예외 초안) 확정, `media-service` 저장소 미생성 | ai-team #85 분류 코멘트 |
| 프론트엔드 | 차단: `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` | [AGENTS](../common-platfom/AGENTS.md) |
| AI Management Center | 설계 병합(mock 우선). 실제 제공자·예산 미결 | [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) |
| Project-B | 설계. 스택 미확정. PoC draft(#46·#61, 병합 금지, 유지 사유·다음 조건 코멘트 완료) | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| ai-team-discord-bot | runtime 승인 시계 고정·72시간 만료 테스트(#10) 병합. Gitleaks·SHA 고정 PR #9 open | #10, main `452a3c2` |
| Project-C | 이 팀 범위 밖(DECISIONS 001) | — |

## 2. 12-23 17:45 이후 병합된 주요 변경

모두 운영 배포 전이다.

### 2.1 PostgreSQL 19

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| infrastructure #34 | 12-23 18:00 | `1c191a2` | PostgreSQL 18.7 → 19.0 격리 복구 및 원본 복귀 검증 |
| infrastructure #72 | 12-24 06:05 | `e81eb05` | PostgreSQL 19.0 이미지와 덤프·복원 전환 런북 반영(Dependabot #11 대체, #11은 12-24 00:22 닫힘). 운영·MN56 전환 실행은 별도 사용자 승인 대상 |

### 2.2 user 차단·FOLLOWERS와 이슈 종결

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| ai-team #90 | 12-24 00:43 | `dbe66d7` | `svc-user`에 `social.relationship.internal:read` scope 부여(`D-V41-91`) |
| auth-service #31 | 12-24 00:43 | `7281145` | OAuth 내부 관계 조회 scope를 `svc-user`에 등록 |
| social-service #6 | 12-24 00:43 | `db56d8b` | 내부 관계 조회 허용 목록에 `svc-user` 추가 |
| web-bff #9 | 12-24 06:05 | `ec769e0` | 세션 위임 프로필 이미지 GET 중계(`user-service` 이슈 #10 종결) |
| user-service #26 | 12-24 06:15 | `55cd073` | generic plan에서도 닉네임 접두 인덱스 사용 + 마이그레이션 규칙 문서화(이슈 #12 종결) |
| ai-team #93 | 12-24 08:12 | `48c09e7` | Q-07 차단 효과의 `user-service` 프로필 적용 정책 확정(`D-V41-104`) |
| user-service #28 | 12-24 08:12 | `da37778` | social 내부 관계 조회로 `FOLLOWERS` 공개 범위 판정(이슈 #8 종결) |
| infrastructure #73 | 12-24 11:44 | `e65ffbe` | `user-service` #28 반영 커서 비밀값 fixture·고정 커밋 갱신 |
| user-service #29 | 12-24 11:53 | `66a748c` | 양방향 차단 프로필 숨김 구현(`D-V41-104`, `Cache-Control: no-store`, 장애 시 PUBLIC 유지·FOLLOWERS 숨김) |

### 2.3 Community·Asset 1차 계약

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| ai-team #91 | 12-24 06:15 | `6edbc69` | Community 1차 계약 `community-v0.2.0`(`D-V41-92~97`: 1차 GLOBAL 아래 CREW 개설, 역할→권한, 초대·가입 차단 확인 및 `svc-community` scope 초안, 초대 만료 7일) |
| ai-team #92 | 12-24 06:54 | `2ae4368` | Asset 1차 계약 `asset-core-v0.1.0`(`D-V41-98~103`: 개체형 인벤토리 GET·User Lock, 관리자 개설권 발급 `asset.admin-item-grant` 기본 OFF, 다중 재화 지갑 내부 API `asset.wallet.internal-api` 기본 OFF·임시 `tmp-` ID) |

### 2.4 배지 공개 보상 확인(Wave 0 마감) 및 Duet 기준선

| PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- |
| ai-team #94 | 12-24 12:52 | `b28eaed` | 배지 공개 보상 확인 권한(`reward.badge:verify`, `svc-challenge`)과 정의 `code`·미출시 지급 차단 계약(`D-V41-105~110`) |
| reward-service #15 | 12-24 11:44 | `2672a97` | 숨은·미출시 배지·칭호 정의를 공개 카탈로그·커서에서 감추기 |
| auth-service #32 | 12-24 16:42 | `6362c25` | `svc-challenge` 클라이언트 및 `reward.badge:verify` scope 등록 |
| reward-service #16 | 12-24 16:42 | `b05aad8` | 내부 배지 공개 보상 확인 API, 정의 `code` 열, 미출시 배지 자동 지급 차단 |
| challenge-service #10 | 12-24 17:07 | `742ce34` | 공개 챌린지 생성·게시 시 보상 배지 검증 추가(`D-V41-107`, fail-closed) |
| ai-team #96 | 12-24 17:46 | `133a13f` | 꺌 연구·콘텐츠 랩(P1~P10) 결정 47건(`Duet-D01~D75`), 충돌 6건 해소(`DC-01~DC-06`), `D-V41-111~112` 및 구현 계획(`DUET_LAB_IMPLEMENTATION_PLAN.md`) 병합(#95 대체) |

### 2.5 Wave 1 결과 및 `common-contracts` v1.7.0 태그

| 작업 | PR | 병합 | 커밋 | 내용 |
| --- | --- | --- | --- | --- |
| **DL-U01** | ai-team #98 | 12-24 21:35 | `c59ad18` | `user-service` AI 프로필 `GOD` 보조 태그 계약(`Duet-D03`) |
| **DL-U01** | user-service #30 | 12-24 21:44 | `edc292f` | AI 프로필 `GOD` 보조 태그 구현 및 PR #29 검토 반영 |
| **DL-R01** | reward-service #17 | 12-24 18:18 | `8dec745` | 배지·칭호 정의 희귀도 5단계 추가 및 PR #16 검토 후속 |
| **DL-R01** | ai-team #99·#100 | 12-24 21:44·21:46 | `569e3be`·`94a5891` | 배지·칭호 희귀도 5단계 계약 반영, 공개 항목 희귀도 전체 표시 확정(`D-V41-113`), #96 검토 nit 반영 |
| **DL-R01** | reward-service #18 | 12-24 22:02 | `2a055e0` | PR #17 검토 후속(`code` 채우기 절차 보강 및 문구 정정) |
| **DL-CT01** | ai-team #101 | 12-25 03:08 | `3cbf598` | `content-service` 외부 공급처 3곳(TMDB·MusicBrainz·AniList) 계약 추가(`D-V41-112`) |
| **DL-CT01** | content-service #12 | 12-25 03:08 | `ebc445a` | 외부 데이터 공급처 3곳 연동(비상업 조건; **AniList는 문의 회신 전까지 flag OFF 및 상세 화면 비저장 조회 유지**) |
| **DL-P01** | platform-common #13 | 12-25 03:14 | `d675357` | `ai-agent` 봉투 1.6.0과 `badge.award.revoked.v1` 계약 추가(**common-contracts 1.7.0**). 태그 **`common-contracts/v1.7.0`**(태그 객체 `cc3d1db` → 커밋 `d675357`, 12-25 03:37), GitHub Release 12-25 03:39 게시 |
| **DL-P01** | ai-team #97 | 12-25 03:14 | `8dd70a2` | 이벤트 봉투 1.6.0(`ai-agent`)·`badge.award.revoked.v1` 카탈로그 반영 |
| **DL-P01** | infrastructure #74 | 12-25 03:14 | `6fffbdd` | `ai.agent.events` 토픽·ACL 선언 및 `badge.award.revoked.v1` 예정 타입(저장소 선언만, 운영·MN56 미적용) |
| **DL-CT02** | content-service #13 | 12-25 03:52 | `a267382` | 웹툰·웹소설 관리자 단독 검증 워크플로 및 스크래핑 금지 가드(`Duet-D17`) |
| **DL-AI01** | ai-team #103 | 12-25 02:21 | `0d72319` | AI 유저 AI 표시 방식(`D-V41-114`)·안내소 KST 교대 기본값(`D-V41-115`) 확정 및 `D-V41-113` 후속 정리 |
| **DL-AI01** | ai-team #102 | 12-25 03:52 | `ccaea64` | `ai-agent` 안내소 교대·인수인계 동의 계약 초안 |
| **DL-AI01** | ai-agent-service #5 | 12-25 03:52 | `55264fd` | 대화 속 흠 정책 가드, 안내소 KST 교대, 동의 한정 인수인계 메모 구현(PR CI 통과 후 병합, main push `AI CI`는 7절 참고) |

### 2.6 그 밖의 병합

- `ai-team` #89(12-23 19:30, `631ecd0`): 2026-12-23 상태 스냅샷 갱신.
- `ai-team` #48(12-24 06:06, `8a3f120`): 사용자 presence·사용량 분석·홈 활동 위젯 요구사항.
- `ai-agent-service` #3·#4(12-24 06:15·07:11, `586150a`·`f4c8b81`): SAS `client_credentials` 토큰 공급자, AMC-U1 프로비저닝(M1) 및 임대 소유권·BoundedHttp 후속 수정.
- `content-service` #11(12-24 00:38, `5caa0ff`): 쓰기 응답 숨은 부모 가림 적용.
- `ai-team-discord-bot` #10(12-24 00:37, `452a3c2`): runtime 승인 시계 고정 및 72시간 만료 경계 테스트.
- `notification-service`, `activity-service`, `community-service`, `asset-service`: 병합 없음.

## 3. 열린 PR·이슈와 결정 대기

조회 시각 2026-12-25 10:48 KST 기준. 전 16개 저장소에서 **열린 이슈는 0건**이다(`user-service` #8·#10·#12 모두 12-24 종결). 모든 열린 PR의 `reviewDecision`은 비어 있다.

| 대상 | 상태 | HEAD | CI | 대기 내용 · 다음 결정자 |
| --- | --- | --- | --- | --- |
| ai-team #104 | open, MERGEABLE/CLEAN | `4900210` | SUCCESS 1 | **Wave 2 `DL-A01`** auth 카탈로그 AI 안내소·user 위임 scope 등록. 독립 검토 run `0e182206` queued → 리뷰 후 병합 |
| auth-service #33 | open, MERGEABLE/CLEAN | `724fa89` | SUCCESS 2 | **Wave 2 `DL-A01`** `ai-agent`·`user` 위임 scope 등록. 독립 검토 run `0e182206` queued → 리뷰 후 병합 |
| ai-team #85 | open, MERGEABLE/CLEAN | `c08a400` | SUCCESS 1 | 신격 AI·세계의 기억·일러스트레이터 설계안. 12-25 `#96`·`DECISIONS.md` 대조 분류 코멘트 완료(**남길 부분만 새 PR로 분리 제안**) → **사용자 결정(닫기/분리)** |
| ai-team #46·#61 | draft, MERGEABLE/CLEAN | `eea97a0`·`10c5f67` | #46 SUCCESS 1 / #61 없음 | Project-B PoC(**병합 금지**). 12-25 유지 이유·다음 조건 코멘트 완료 → 실기기 측정 및 스택 확정 후 닫기 검토 |
| infrastructure #50 | draft, MERGEABLE/CLEAN | `2dd1fd1` | SUCCESS 6 | MN56 승인 전용 Windows 루프백 실행기. Draft 유지 → 재개 여부 **사용자 결정** |
| activity-service #1 | draft, MERGEABLE/CLEAN | `626ea94` | SUCCESS 2 | E2-01 감상 기록 첫 구현. 리뷰·수정 run waiting(6절) → 완료 후 Wave 2 `DL-AC01` 선행 해소 |
| platform-common #12 | open, MERGEABLE/CLEAN | `641e6b9` | SUCCESS 2 | CI `setup-gradle` 의존성 캐시 추가 → 리뷰 후 병합 |
| reward-service #14 | open, MERGEABLE/CLEAN | `ccd272f` | SUCCESS 2 | CI `setup-gradle` 의존성 캐시 추가 → 리뷰 후 병합 |
| user-service #27 | open, MERGEABLE/CLEAN | `eec3a23` | SUCCESS 2 | CI `setup-gradle` 의존성 캐시 추가 → 리뷰 후 병합 |
| challenge-service #9 | open, MERGEABLE/CLEAN | `f757321` | SUCCESS 2 | CI `setup-gradle` 의존성 캐시 추가 → 리뷰 후 병합 |
| notification-service #9 | open, MERGEABLE/CLEAN | `63f3451` | SUCCESS 2 | CI `setup-gradle` 의존성 캐시 추가 → 리뷰 후 병합 |
| ai-team-discord-bot #9 | open, MERGEABLE/CLEAN | `ded91c7` | SUCCESS 3 | CI Gitleaks 비밀 스캔 추가 및 actions SHA 고정 → 리뷰 후 병합 |

이전 스냅샷 이후 `ai-team` #48, `web-bff` #9, `infrastructure` #34는 병합되었고, `infrastructure` #11(postgres 19.0 Dependabot, #72로 대체)과 `ai-team` #95(#96으로 대체)는 닫혔다.

## 4. 미결 정책·사용자 승인 대기

| 항목 | 현재 상태 | 다음 결정자 | 원본 |
| --- | --- | --- | --- |
| E1-D08 카테고리 이벤트 도입 | 미결. 카테고리 변경은 이벤트를 남기지 않음 | 사용자 | [E1 DECISIONS_PENDING](../../contracts/common-platform/e1-v0.1.0/DECISIONS_PENDING.md) 3절 |
| D-B12 챌린지 완료 이력 타인 공개 | 미결(대표 배지·컬렉션·평판 공개는 확정) | 사용자 | [DECISIONS](../common-platfom/DECISIONS.md) Q-04 |
| D-B16 관리자 권한 매트릭스(잔여) | 세부 역할 분리와 `community.space:admin` 역할 매핑 미결 | 사용자(E7-00·`DL-R02` 관리 API 연계) | DECISIONS D-B16, D-V41-42 |
| Q-14 개인정보 보존 기간·탈퇴 정책 | 미결. `DL-AI02`(인상 기능)와 `DL-D01c`(법정 요약)는 `Q-14` 확정 전까지 **flag OFF / 보류** | 사용자 | DECISIONS Q-14, D-V41-66·70 |
| Q-23·Q-26·Q-36·D-V41-29 경제·발행·정산 | 재화 정식 명칭(`Q-26`), 수수료 5%·경매(`Q-23`), 발행권·실재화 이동(`Q-36`), 실제 보상 지급(`D-V41-29`) 미결. `asset.wallet.internal-api`·`asset.admin-item-grant` 기본 OFF 유지 | 사용자 | DECISIONS Q-23·26·36, D-V41-98~101 |
| AniList 외부 공급처 flag ON | `DL-CT01` 병합 완료. **문의 회신 전까지 AniList는 flag OFF 및 상세 조회 비저장 유지** | 사용자(문의 회신 확인) | DECISIONS D-V41-112, `Duet-D18` |
| D-V41-111 "작은 삽화" 기준 초안 확정 | 크기(512px·500KB)·종류·자동 검사·사후 내리기 절차 초안 확정 대기 | 사용자 | DECISIONS D-V41-111 |
| 미생성 저장소 6곳 신규 생성 승인 | `commerce`, `schedule`, `deliberation`, `moderation`, `adventure`(`Q-32`), `media`(`Q-02`) | 사용자 | [DUET_LAB_IMPLEMENTATION_PLAN](../common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) 4장 |
| AMC 예산·유료 API·키 관리 | 운영 예산 보류, **유료 외부 호출 0 유지**, 키 관리 계층(`Q-33`) 미결 | 사용자 | [AI_MANAGEMENT_CENTER](../common-platfom/AI_MANAGEMENT_CENTER.md) 4절 |
| Project-B 스택 최종 결정 | Tauri 2·Electron 실기기 측정 대기(#46·#61) | 사용자 | [TECH_STACK_COMPARISON](../project-b/TECH_STACK_COMPARISON.md) |
| Figma 디자인 승인·프론트 착수 | `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL` 유지 | 사용자 | [AGENTS](../common-platfom/AGENTS.md) |
| PostgreSQL 19.0 전환 실행(#72) | 검증(#34)·런북(#72) 병합 완료. MN56·운영 실행은 별도 승인 | 사용자 | infrastructure #72 |
| Kafka ACL 운영·MN56 적용(#71·#74) | 저장소 선언만 병합. 운영·MN56 적용은 별도 승인 | 사용자 | infrastructure #71·#74 |
| 숨은 보상 플래그 켜기 | `CHALLENGE_HIDDEN_REWARDS_ENABLED` 기본 false. 운영 활성화는 별도 승인 | 사용자 | challenge-service #7 |
| ai-team #85 정리(닫기/분리) | 12-25 분류 코멘트 완료(**남길 부분만 새 PR로 분리 제안**). 닫기는 사용자 승인 | 사용자 | ai-team #85 |
| 오래된 waiting run·병합된 `cez/*` 잔여 정리 | waiting run 9건(6절), 병합 후 남은 `cez/*` 22개·닫힌 PR 4개(8절). 취소·삭제는 사용자 승인 | 사용자 | cockpit API, 8절 |

## 5. 다음 단계와 작업 큐

**Wave 2 실행 순서:** `DL-A01` → `DL-R02` → `DL-U03` → `DL-AI02`(flag OFF) → `DL-AC01`.
- 승인 대기로 위 순서에서 빠진 Wave 2 항목: `DL-AS01a~c`, `DL-CM01` → `DL-SO01` → `DL-AI03`.
- **AniList는 문의 회신을 받을 때까지 flag OFF를 유지한다.**
- **2026-12-25 사용자 결정 요약:** `Q-26` `G` 확정, `Q-23` 5% 소각, `Q-36` 가상 원장 flag OFF, `Q-14` 보류, `D-V41-111` Wave 4, 신규 저장소는 착수 시 저장소별 승인, `C1`·`A1` 연결 즉시 병행(`DECISIONS.md` 반영 별도).

| 우선 | 작업 | 선행·비고 |
| --- | --- | --- |
| P0 | **Wave 2 1단계 `DL-A01`**: `auth-service` #33·`ai-team` #104 독립 검토·병합 | run `0e182206` queued |
| P0 | **`ai-agent-service` main `AI CI` 실패 (조치 중)**: #5 병합 후 `Publish platform-common to Maven Local` 단계 실패 원인 확인·복구 | 7절, run `51647567234` |
| P0 | **Wave 1 `DL-P01` 독립 검토 마감** | run `673c5f62` running |
| P1 | **Wave 2 2단계 `DL-R02`**: `reward-service` 배지 회수 컬럼·`RevokeBadge`·`badge.award.revoked.v1` 발행·관리자 회수 API | `DL-P01`·`DL-R01` 완료, `D-B16` 연계 |
| P1 | **Wave 2 3단계 `DL-U03`**: `user-service` `badge.award.revoked.v1` 소비자(자동 장착 해제·Default 테마 전환) | `DL-R02` 이후 |
| P1 | **Wave 2 4단계 `DL-AI02` (flag OFF)**: `ai-agent-service` AI·유저 쌍 인상 배치·옵트인·철회 즉시 삭제(`Q-14` 확정 전까지 **flag OFF 유지**) | `DL-AI01` 완료 |
| P1 | **Wave 2 5단계 `DL-AC01`**: `activity-service` #1(E2-01) 리뷰·병합 후 감상 첫 기록 안정화·자격증 자동 발급 | `activity-service` #1 병합 선행 |
| P1 | **Wave 2 승인 묶음 및 Community(C1)·Asset(A1·A2) 착수 계획** | run `ebfbb843` queued |
| P2 | **CI 정비 PR 6건 독립 리뷰·병합**: `platform-common` #12, `reward-service` #14, `user-service` #27, `challenge-service` #9, `notification-service` #9, `ai-team-discord-bot` #9 | 모두 CI SUCCESS |
| P2 | **`reward-service` #17 후속 문구·README 정정 3건** | run `02afd698` running |

## 6. Runner와 진행 중 run

사용량은 `node scripts/ai-usage.mjs` 실시간 조회(2026-12-25 10:46 KST) 기준이다.

| Runner | 사용량 | 진행 중(cockpit API) |
| --- | --- | --- |
| Claude | **미확인**(로컬 기록에 사용률 없음). 마지막 5시간 한도 거부는 12-25 02:10 KST 초기화 | queued: `ebfbb843`(ai-team Wave 2 승인 묶음·C1/A1/A2 계획), `0e182206`(auth-service DL-A01 독립 검토). waiting: `1787bea2`(platform-common), `f81a5828`(user-service) |
| Codex | **소진**: 주간 100%, 초기화 2026-12-27 09:11 KST(5시간 0%, 초기화 12-25 15:46 KST) | waiting: `135fc67b`(platform-common), `7bd925ba`(user-service), `4135eec3`(reward-service), `8bbd8b16`(challenge-service), `2f74976a`·`56d6917f`(activity-service) |
| agy (Antigravity) | **부분 가용**: Gemini Models 주간 4.4%(초기화 12-27 16:10 KST)·5시간 14.3%(초기화 12-25 15:30 KST) 가용 / Claude·GPT 모델 주간 100% **소진**(초기화 2026-12-31 13:22 KST) | running: `652cf303`(이 작업), `673c5f62`(platform-common DL-P01 독립 검토), `02afd698`(reward-service #17 후속). waiting: `fa21235e`(activity-service #1 3차 수정) |

인수인계 주의:

- Codex(주간 100%)와 agy의 Claude·GPT 모델(주간 100%)이 소진 상태다. agy는 Gemini 모델만 가용하며, Codex 고정 노드가 있는 workflow는 [manager-handover 5절](../manager-handover.md#5-사용량-한도-시-runner-재배정)에 따라 배정한다.
- 독립 리뷰는 구현 runner와 다른 runner에 배정한다.
- queued/running run(`ebfbb843`, `0e182206`, `673c5f62`, `02afd698`)과 같은 범위를 중복 배정하지 않는다.

## 7. main CI 상태 (작성 시점 조회)

`run list --branch main`의 워크플로별 최신 실행이다(2026-12-25 10:48 KST 기준).

| 저장소 | main HEAD | 결과 |
| --- | --- | --- |
| ai-team | `ccaea64` | main push CI 없음(`pull_request` 전용). #102 PR 검사(`Verify common platform contracts`) SUCCESS |
| infrastructure | `6fffbdd` | Infrastructure checks·Phase 04 and 05 mail and storage checks·Illustrator offline checks SUCCESS(`6fffbdd`). D1 resource measurements SUCCESS(`e65ffbe`) |
| platform-common | `d675357` | Foundation CI SUCCESS |
| auth-service | `6362c25` | Auth service CI SUCCESS |
| user-service | `edc292f` | User Service CI SUCCESS |
| reward-service | `2a055e0` | Reward CI SUCCESS |
| challenge-service | `742ce34` | Challenge CI SUCCESS |
| notification-service | `06be1fb` | Notification CI SUCCESS |
| web-bff | `ec769e0` | Web BFF CI SUCCESS |
| content-service | `a267382` | Content CI·Secret scan SUCCESS |
| social-service | `db56d8b` | Social CI·Secret scan SUCCESS |
| ai-agent-service | `55264fd` | **AI CI FAILURE (조치 중)**(#5 병합 후 run `51647567234`, 실패 단계 `Publish platform-common to Maven Local`) · Secret scan SUCCESS. PR #5 자체의 `Build, test and quality`·`Secret scan`은 병합 전 SUCCESS |
| activity-service | `d8ad8a8` | Secret scan SUCCESS(빌드 CI 없음) |
| community-service | `2d42cd2` | Secret scan SUCCESS(빌드 CI 없음) |
| asset-service | `1b37bcc` | Secret scan SUCCESS(빌드 CI 없음) |
| ai-team-discord-bot | `452a3c2` | CI SUCCESS |

## 8. 브랜치 정리 (`cez/*` 감사)

2026-12-23 감사 시점(14개 저장소 209개; 요청 기준 206개 언급)에서 원격 `cez/*` 브랜치가 크게 줄어든 경위를 읽기 전용으로 감사했다(삭제·변경 없음).

- **GitHub 자동 삭제 설정 (`delete_branch_on_merge`):** Team-JEGL 전 16개 저장소 모두 **`false`**다. GitHub의 병합 후 자동 삭제 기능은 동작하지 않았다.
- **삭제 주체·시각·기준:**
  1. **2026-12-23 19:26~19:36 KST 일괄 삭제 (197개):** 사용자 승인(2026-12-23, 메시지 `5ffad288`)에 따라 Cezar run `7d1387b3`(Claude, 계정 `42jeelee`)이 12-23 감사 목록(run `2b82fdf0`, 14개 저장소 209개 중 삭제 후보 201개)에서 **연결 PR이 `MERGED`인 197개만** `DELETE /git/refs/heads/...`로 삭제했다. 복구용 매핑(저장소·브랜치·head SHA·PR 번호)은 로컬 TSV 기록에 보관되어 있다.
     - 저장소별 삭제 수: `ai-team` 64, `infrastructure` 44, `user-service` 18, `reward-service` 12, `platform-common` 11, `auth-service` 11, `web-bff` 9, `content-service` 8, `notification-service` 6, `challenge-service` 4, `social-service` 4, `ai-team-discord-bot` 4, `ai-agent-service` 2 (`activity-service` 0).
     - GitHub PR 상태 전수 대조 결과 **197개 모두 실제 `MERGED` PR에 연결된 브랜치임을 확인(이상 0건)**.
     - 당시 병합 없이 닫힌(`CLOSED`) PR 4개(`infrastructure` #44·#46·#52, `social-service` #4)는 승인 범위 밖으로 건너뛰어 그대로 보존되었다.
  2. **2026-12-24 17:47 KST 단건 삭제 (1개):** 사용자 승인(2026-12-24)에 따라 Cezar run `280ee365`(Antigravity, 계정 `42jeelee`)가 `ai-team/cez/303c402d`(닫힌 미병합 PR #95의 head, #96으로 대체됨) 1개를 삭제했다.
  3. *(참고, 12-23 이전 과거 삭제 4개):* GitHub `DeleteEvent` 및 PR 이력 대조에서 12-23 정리 이전에 닫힌 미병합 PR 브랜치 4개(`auth-service` #7·#27, `challenge-service` #5, `ai-team-discord-bot` #8)가 `42jeelee`로 삭제된 기록이 확인된다.
- **미병합·무PR 브랜치 삭제 여부:**
  - **PR이 없는 `cez/*` 브랜치 삭제: 0건** (12-23 감사 및 현재 잔여 브랜치 모두 무PR 0건).
  - **12-23 일괄 삭제(197개) 중 미병합 삭제: 0건**.
  - **12-23 이후 미병합 PR 브랜치 삭제: 1건** (`ai-team/cez/303c402d`, 닫힌 PR #95, 12-24 사용자 승인으로 단건 삭제).
- **현재 남은 원격 `cez/*` 브랜치 상태 (조회 시점 32개 — 이 PR 브랜치 `cez/652cf303` 제외; 요청 시점 28개 이후 후속 작업으로 4개 증가):**

| 분류 | 개수 | 내역 |
| --- | ---: | --- |
| **열린 PR (`OPEN`, 유지 필수)** | 6 | `ai-team` `cez/b8ea2f14`(#46 draft, **#61의 base**), `cez/edf0c5c1`(#61 draft), `cez/fe07d063`(#85); `auth-service` `cez/3682a471`(#33); `infrastructure` `cez/528644ce`(#50 draft); `activity-service` `cez/d1dba7e8`(#1 draft) |
| **병합 완료 후 잔여 (`MERGED`)** | 22 | `ai-team` 8개(#84·#89·#91·#92·#93·#94·#96·#103), `infrastructure` 3개(#34·#72·#73), `reward-service` 3개(#15·#16·#17), `user-service` 2개(#28·#30), `ai-agent-service` 2개(#4·#5), `auth-service` 1개(#32), `platform-common` 1개(#13), `challenge-service` 1개(#10), `web-bff` 1개(#9) (`delete_branch_on_merge=false`로 미삭제) |
| **미병합 닫힘 (`CLOSED`, 12-23 보존)** | 4 | `infrastructure` `cez/d2f4b82b`(#44), `cez/ecf8354f`(#46 draft), `cez/ca94f57a-r2-integration`(#52 draft); `social-service` `cez/18db1f2b`(#4 draft) |
| **연결 PR 없음** | 0 | — |

## 9. 미확인

- 운영 서비스 상태: Discord 봇·Cezar·Cloudflare Tunnel·Docker(이번 작업에서 조회하지 않음), 배포 릴리스 SHA
- Docker 컨테이너 상태, 외부 공개 엔드포인트
- `ai-agent-service` main `AI CI` run `51647567234`(`Publish platform-common to Maven Local`) 실패의 상세 로그·재시도 결과
- 운영 Kafka 브로커의 인가 상태·SASL 메커니즘(`infrastructure` #71 본문의 확인 필요 목록)
- 진행 파일(`.ai/team-jegl/progress/common-platform.json`) 존재 여부
- 로컬 worktree·로컬 브랜치 정리 상태(원격 `cez/*`만 감사함)
