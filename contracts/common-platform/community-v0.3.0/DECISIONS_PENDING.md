# 결정 반영·미결 목록 (`community-v0.3.0`, DL-CM01)

기준: [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md)(2026-12-30 기준, `D-V41-129~131`·`D-V41-133` 반영), [DUET_LAB_IMPLEMENTATION_PLAN.md](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) §2.2·§2.6·§4 `DL-CM01` 행, [`community-v0.2.0/DECISIONS_PENDING.md`](../community-v0.2.0/DECISIONS_PENDING.md).

**원칙.**
- 이미 확정된 결정은 §1에만 기록하며 §2·§3에 중복 기재하지 않는다.
- 결정 근거가 없는 정책·산식은 확정처럼 쓰지 않고 **`계약 제안`**으로 표시한 뒤 §2(지금 꼭 필요한 결정)와 §3(나중에 정해도 되는 결정)으로 분리한다.
- `tools/check-community-v030.mjs`는 OpenAPI와 JSON Schema의 모든 `x-decision` ID가 §1에, 모든 `x-pending-decision` ID가 §2 또는 §3에 등록돼 있으며 두 집합이 서로소인지 검사한다.

## 1. 확정 결정 — 이미 결정됨 (계약 반영 여부는 각 항목 참조)

| ID | 확정 내용 (DECISIONS.md) | 0.3.0 계약 반영 위치 |
|---|---|---|
| `Q-08` | SpaceRole은 `OWNER`·`ADMIN`·`MEMBER`, 가입 방식 3종, 인원 상한 설정값 (`D-V41-17`) | v0.2.0 호환 유지, 승계·투표 역할 매핑 |
| `Q-19` | 재판 배심 인원 7인 확정(`Duet-D25`·`DC-06`, 2026-12-24). 소명 72시간·항소 1회 등은 Wave 3 잔여 | 일반 안건 투표와 추방·제재 배심 경계 구분 (`SUCCESSION_AND_VOTING.md` §2) |
| `Q-27` | Group은 처음부터 `community-service`로 시작(`D-V41-07`) | v0.2.0·v0.3.0 전체 |
| `Q-29` | CloudEvents 봉투 유지 + 매핑(`D-V41-10`). `actorKind` 세부 위치는 잔여 | 신규 이벤트 4종 봉투 `1.5.0` 참조 |
| `Q-30` | 공개 모델은 Q-04 값 유지 + 공통 공개 계약 매핑(`D-V41-09`) | v0.2.0 호환 유지 |
| `D-V41-17` | Community 기본 역할(`OWNER`·`ADMIN`·`MEMBER`), 가입 방식 3종, 인원 상한 설정값 | `SpaceRoleKey`, 승계 역할 전이 |
| `D-V41-28` | AI 허용 행동은 읽기·게시·댓글·팔로우(+ 검수 스카우트 제안 `D-V41-75`), 감사 로그 90일, Kill Switch 관리자 전용 | AI 공식 모임 3종에서 AI 관리 권한 금지·`게시` 경계 한정 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2) |
| `D-V41-70` | 접속·활동 통계는 서버에 실시간 상태(TTL)와 동의한 일별 합계만 저장, 원 세션 미저장, 보존 기간 승인 전 저장 시작 금지. **`D-V41-129`로 모임 운영자·부운영자 마지막 접속 날짜 1개 저장을 한정 예외로 허용** | `SUCCESSION_AND_VOTING.md` §4 (`D-V41-129` 한정 예외 명시, 시각·이력·세션 금지 유지) |
| `D-V41-71` | 모임은 커뮤니티 공간 밖에서도 개설 가능(공간 연결 선택, 독립 ID 유지) | 독립 CREW 모임 승계·투표·재가입 제한 적용 |
| `D-V41-72` | 추방·제재는 7인 무작위 배심이 판정하고 30% 정족수는 일반 모임 안건에만 적용(`DC-06`). 15명 미만 공간 연결 모임은 상위 채널 배심 풀, 공간 미연결 독립 모임은 운영자 모더레이션 | 일반 안건 투표와 추방·제재 절차 분리 (`SUCCESSION_AND_VOTING.md` §2, `community.space.proposal-settled.v1`) |
| `D-V41-73` | 추방은 소명 후 의결하고 항소 절차가 끝난 뒤 집행, 모임 추방과 플랫폼 제재 구분 | 90일 재가입 제한의 확정 추방 집행 경계 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1) |
| `D-V41-92` | Community 1차 개설 경로는 GLOBAL 아래 CREW·`PERMISSION`만, 2차 경로는 flag 기본 OFF | v0.2.0 호환 유지, 공식 모임 개설 경계 |
| `D-V41-93` | 역할→권한 매핑(`OWNER` 전부, `ADMIN`은 정책 변경·OWNER 이전 제외 관리, `MEMBER`는 조회·탈퇴), CREW 개설 상한 설정값. 수동 이전 시 이전 `OWNER`→`ADMIN` 유지 | `COMPATIBILITY.md`, `SUCCESSION_AND_VOTING.md` §1(`D-V41-130`과 구분) |
| `D-V41-94` | 초대 발송·수락 및 가입 신청 승인 시 `social` 내부 관계 일괄 조회로 차단 확인, 차단 시 존재 숨김 404, 방향 비노출 | 90일 재가입 제한과 차단 확인 우선순위 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1.3) |
| `D-V41-95` | `svc-community`에 `social.relationship.internal:read` 허용 | `auth-service/scopes.yaml` (v0.2.0 동일 유지) |
| `D-V41-96` | 공간 초대 만료 7일(`community.invitation.ttl`, 기본 `P7D`), 만료 초대 수락 409 | v0.2.0 호환 유지 |
| `D-V41-97` | Community 계약 버전은 새 폴더에 작성하고 이전 승인본은 무변경 보존 | `community-v0.2.0` 무변경 보존, `community-v0.3.0` 신규 작성 |
| `D-V41-118` | 실재화 이동은 **0원 가상 원장**으로만 구현하며 기능 flag **OFF** 유지(실제 `G` 잔액 미변경, 활성화는 별도 사용자 결정) | `Duet-D26` 배심 접수료 20G를 본 계약에서 미구현·`예정`으로 격리 |
| `D-V41-119` | 개인정보 보존 기간(`Q-14`) 보류 유지(`D-V41-124`로 3개 항목만 부분 확정), Wave 3 `DL-D01b`·`DL-D01c` 전 재결정 | 접속 정보 최소 수집 및 장기 이력 저장 금지 |
| `D-V41-121` | 미생성 신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2 미생성, 해당 Wave 착수 시 저장소별 사용자 승인 | `deliberation-service`·`moderation-service` 연동 전부를 `예정`으로 표시 |
| `D-V41-124` | 계정(탈퇴 즉시 차단·백업 포함 30일 내 삭제), 본인 글(30일 내 삭제·타인 답글 유지), **접속 기록(90일 뒤 삭제)** 확정. `D-V41-70` 조건 유지, `D-B13` 충돌 미해결 | `space_manager_liveness` 접속 날짜 90일 보관 상한. 삭제 뒤에는 관측 시작일·공급 확인일로 장기 미접속 확인과 미확인을 구별 (`SUCCESSION_AND_VOTING.md` §4) |
| `D-V41-129` | **[사용자 결정]** 운영자(`OWNER`)와 부운영자(`ADMIN`)의 마지막 접속 날짜 1개(`YYYY-MM-DD`)만 별도 동의 없이 저장하고 안내문에 고지한다. 승계 개시일로 접속 시기를 대략 짐작할 수 있는 점은 받아들이고(개시일 무작위 지연 없음) 고지에 포함한다. 시각·세션·이력은 저장하지 않는다(`D-V41-70`의 한정 예외, 전체 계정 저장·이벤트 이력 불가). **[설계 해석]** 90일 삭제(`D-V41-124`), 공급 지연·중단·대상자 누락·재동기화 미완료 시 안전 정지, 값이 없다는 사실만으로 교체 금지(공급이 대상자별로 관측을 끝낸 14일 이상 미접속만 인정하고 확정 직전에 다시 조회), 수집 전 안내문 고지 및 수집 제어 flag 선행. | `space_manager_liveness` (`OWNER`·`ADMIN` 한정 저장, `SUCCESSION_AND_VOTING.md` §4, `community.space.succession-changed.v1`) |
| `D-V41-130` | **[사용자 결정]** 자동 승계와 선출 승계(`ELECTED`)로 교체된 이전 운영자는 모두 일반 멤버(`MEMBER`)로 강등한다. 기존 수동 `OWNER` 이전 규칙(`ADMIN` 강등)은 유지한다. | `SUCCESSION_AND_VOTING.md` §1.3, `community.space.succession-changed.v1` (`previousOwnerNewRole: MEMBER`) |
| `D-V41-131` | **[사용자 결정]** 일반 모임 안건 투표 정족수 30%의 분모는 최근 30일 안에 그 모임에서 활동한 구성원이다. 투표는 개설 시점 재적자 모두 가능하며 그 표도 정족수에 포함한다. **[설계 해석]** 개설 시점(`openedAt`) 분모 스냅샷 고정, 투표 시점 재적 필수, 개설 이후 신규 가입자 제외. | `SUCCESSION_AND_VOTING.md` §2.3, `community-governance.openapi.yaml` (`createSpaceProposal`·`castProposalBallot`), `community.space.proposal-settled.v1` |
| `Duet-D22` | 운영자 승계: **14일 미접속** 시 부운영자 자동 승계, 선출은 **공백 7일 + 후보 3일 + 투표 3일** (가설 시뮬레이션 값) | `SUCCESSION_AND_VOTING.md` §1, `community.space.succession-changed.v1`, `community-governance.openapi.yaml` |
| `Duet-D23` | 출시 때 AI 공식 모임 3종(신규 환영, 도서관 낭독회, 운영자 학교), **운영자/서버가 개설·관리**하고 AI는 관리 권한 없이 **공지·안내(`게시`)**만 수행 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2, `official-space-policy.v1`, `community-governance.openapi.yaml` |
| `Duet-D24` | 모임 투표 정족수는 **활동 구성원 30%**, **일반 모임 안건에만 적용**(`DC-06`) (가설 시뮬레이션 값) | `SUCCESSION_AND_VOTING.md` §2, `community.space.proposal-settled.v1`, `community-governance.openapi.yaml` |
| `Duet-D25` | 추방·제재는 7인 무작위 배심이 판정(단두대 추방 5/7, 낮은 제재 4/7) | 일반 안건 투표 제외 범위 명시 (`SUCCESSION_AND_VOTING.md` §2) |
| `Duet-D26` | 추방 뒤 **재가입 제한 90일**, 접수료 20G(실재화 이동 0원 가상 원장·flag OFF `D-V41-118`, `DL-D01a` `예정`) | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1, `community.membership.rejoin-restricted.v1`, `community-governance.openapi.yaml` |
| `Duet-D27` | 활동 15명 미만 공간 연결 모임은 상위 채널 배심 풀, 공간에 연결되지 않은 독립 모임은 운영자 모더레이션(`DC-06`) | 90일 재가입 제한 유발 출처(`DELIBERATION_JURY`·`OPERATOR_MODERATION`, 모두 `예정`) |
| `D-V41-133` | **[사용자 결정]** 공식 모임 3종(신규 환영·도서관 낭독회·운영자 학교)은 `SYSTEM` 소유로 하고 운영 시드로 최초 개설한다. 자유 가입을 허용하고 서버가 운영 설정으로 관리한다. 별도 인간 관리자가 없어 모임 내 직접 강퇴는 제한된다. 정책 조회에는 기존 권한을 재사용하고 호출 가능한 서비스를 제한한다. `CM03-D10` 중 소유 주체와 조회 scope를 확정한다. 2026-12-31 보완: 공식 정책 조회는 `ACTIVE`일 때만 성공하고, 담당 AI로 등록된 현재 멤버만 게시할 수 있다. 담당 AI에게는 일반 회원 권한·투표권·관리 권한이 없는 전용 멤버십을 최초 운영 시드로 부여하고, 제외 후 자동 복구하지 않는다. 등록·제외·복구는 플랫폼 관리자가 처리하고 감사 기록을 남긴다. 회원 목록에는 AI 표시를 붙여 노출하되 회원 수와 정원에서는 제외한다. **[미결]** AI 계정 식별 방법. | [결정 원문](../../../docs/common-platfom/DECISIONS.md#공식-모임-3종-운영과-내부-정책-조회-2026-12-30) · `Duet-D23` · `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2. **계약 동기화 및 실제 적용 전**(§2 계약 동기화 대기) |

**`DL-A01` 한정 승인(미적용).**
- **[사용자 승인]** `svc-social` 등록, 기존 `community.access:check` 할당, `getSpaceOfficialPolicyInternal` 호출자의 `svc-social` 제한. 신규 scope·ACL 변경과 배포는 제외한다.
- **[설계 판단, 사용자 선택지에 없음]** 이 내부 조회는 `client_credentials` 토큰만 허용하고 `acr` 포함 토큰은 거부한다.
- **[사용자 결정 2026-12-31]** `svc-social`에는 공식 모임 정책 조회만 허용한다. 같은 scope로 열리는 기존 `POST /api/v1/access-decisions` 호출은 차단하며, [차단 설계와 검증 기준](../../../docs/common-platfom/DECISIONS.md#svc-social-권한-할당-선행조건-미구현) 충족이 scope 할당의 선행조건이다.
- 이번 변경은 문서 기록이며 운영 데이터와 권한 설정 변경을 포함하지 않는다.

## 2. 지금 꼭 필요한 결정 (해당 기능 구현 PR 착수 전 필수)

`D-V41-129~131`로 접속 날짜 저장 예외·자동 및 선출 교체된 이전 운영자 역할(`MEMBER`)·투표 분모/유권자 범위가 확정됐다. 아래 표의 6건은 각 기능 PR 착수 전에 결정한다. `CM03-D10`의 남은 항목은 이 절 끝의 계약 동기화 대기 표에 둔다.

| ID | 결정할 것 | 선택지 | 선택별 실제 결과(영향) | 권장안 | 착수 시점 / 계약 위치 |
|---|---|---|---|---|---|
| `CM03-D01` | **`auth-service`의 `OWNER`·`ADMIN` 대상자 동기화(부여 등록·해제/종료 시 삭제), 공급 최신성(`last_synced_at`·`last_observed_date`·`supply_confirmed_through_date`·`observation_started_date`·재동기화) 및 선출 중 `owner_id` 유지 방식** (`D-V41-129`에 따라 전체 계정 저장·이벤트 이력은 범위 밖) | **(A)** `auth-service`가 **`OWNER`·`ADMIN` 대상자만** 일 단위 마지막 접속 날짜 1개(`YYYY-MM-DD`, 만료·폐기 세션 포함) 보관·전달(대상자는 기존 `community.membership.events`/`space.events` 구독 또는 대상자 동기화 API로 등록·역할 해제/종료 시 즉시 삭제). `maxLag = PT24H` 및 워터마크 `last_observed_date`·대상자별 명시 응답(관측 시작일·공급 확인일)·장애 뒤 재동기화 완료 검사로 안전 정지. **공급 측 요구 사항:** ① 등록 때 받은 임명 회차 번호(`appointmentNo`)를 저장해 모든 응답에 그대로 돌려주고 등록 해제 때 삭제, 더 작은 번호의 늦은 요청은 무시 ② 대상자 명단 대조 ③ 오늘 접속까지 포함해 답하는 확정 직전 조회(`final-check-max-age = PT1M` 안에 커밋) ④ 접속으로 기록하는 범위와 반영 지연의 상한 명시. 선출 중 `owner_id` 유지 / **(B)** `activity-service` Presence 일별 합계만 사용(`PB-D-05/06` 대기) / **(C)** 전체 계정 접속 날짜 저장(새 사용자 결정 필요) | **(A)** `D-V41-129` 최소 수집 범위 준수·`V1__spaces.sql:7` `owner_id NOT NULL` 유지·노후/누락 데이터 오승계 차단(안내문 고지 + 수집 flag 선행 필요) / **(B)** `PB-D-05/06` 미결로 승계 구현 무기한 차단 / **(C)** `D-V41-129` 범위 초과로 별도 사용자 승인 필수 | **(A) 권장** — `auth-service` 대상자 한정 보관·삭제 + 안전 정지(§4.3·§4.4) + 선출 중 `owner_id` 유지 | PR 2(접속 날짜 수신) 전 (`SUCCESSION_AND_VOTING.md` §1·§4) |
| `CM03-D02` | **다수 부운영자(`ADMIN`) 자동 승계 우선순위** | **(A)** 최근 14일 내 접속한 `ADMIN` 중 가장 먼저 `ADMIN`이 된 구성원(동일 시 `joined_at` 오름차순, `user_id` 오름차순) / **(B)** 최근 활동량이 가장 많은 `ADMIN` / **(C)** 무작위 추첨 | **(A)** 결정적·재시도 안전·미접속 `ADMIN` 연쇄 승계 방지(`admin_promoted_at` 컬럼 1개 추가) / **(B)** 활동량 가중치 논란·조작 시비 / **(C)** 재현성 부족 | **(A) 권장** — 활동 중인 최선임 부운영자 순 | PR 3(자동 승계) 전 (`SUCCESSION_AND_VOTING.md` §1.3) |
| `CM03-D04` | **선출 후보 0명·투표 0표·동률 및 종결(만료·취소) 뒤 재개시 대기 일수** | **(A)** 후보 0명·투표 0표 시 `EXPIRED_NO_SUCCESSOR` 종결 + 공간 자동 폐쇄 금지. 만료뿐 아니라 취소로 종결된 뒤에도 쿨다운 `14`일(`community.succession.retry-cooldown-days`)이 지나야 재개시, 동률은 후보자 중 최장기 재적자(`joined_at` 오름차순, `user_id` 오름차순) 당선 / **(B)** 동률 시 3일 결선 추가, 후보 0명 시 공간 자동 `CLOSED` | **(A)** 7+3+3 구조 유지·즉시 무한 재개시 루프 방지·비파괴적 / **(B)** 추가 단계 발생·자동 폐쇄로 구성원 기록 접근 차단(`SPACE_INACTIVE`) 위험 | **(A) 권장** — 14일 대기 + 최장기 재적 후보 당선 + 자동 폐쇄 금지 | PR 5(7+3+3일 선출) 전 (`SUCCESSION_AND_VOTING.md` §1.3) |
| `CM03-D06` | **정족수 30% 반올림 및 가결 문턱·기권(`ABSTAIN`) 처리 (`계약 제안`)** (`D-V41-131`로 30일 모임 내 활동 분모·개설 시점 재적자 투표·정족수 포함은 확정) | **(A)** `quorumRequired = max(1, ceil(activeMemberCountSnapshot * 30 / 100))`, 기권(`ABSTAIN`)은 정족수(`totalBallotsCast`)에 포함하되 가결은 `approveCount > rejectCount`(동률 부결) / **(B)** 기권을 정족수에서 제외하고 `approveCount > totalBallotsCast / 2` / **(C)** 소수점 내림(`floor`) | **(A)** 소규모 모임 정족수 0명 방지·기권이 반대표로 왜곡되지 않음 / **(B)** 기권이 사실상 반대표와 동일 / **(C)** 3명 이하 모임에서 정족수 0명 결함 | **(A) 권장** — 올림·동률 부결·기권 정족수 산입(`계약 제안`) | PR 4(일반 안건 투표) 전 (`SUCCESSION_AND_VOTING.md` §2.3) |
| `CM03-D15` | **활동 구성원이 아주 적어 발의자 혼자 가결할 수 있는 경우의 최소 투표 수(최소 정족수 하한)** (`D-V41-131` 보완, 투표 구현 전 결정) | **(A)** `minQuorumVotes = 2`(설정값; 재적 구성원 2명 이상 모임에서 발의자 단독 1표 가결 방지, 1인 모임은 투표 불필요/제외) / **(B)** `minQuorumVotes = 1`(현행 `max(1, ceil(active * 30%))` 유지, 활동자 1~3명일 때 1표 단독 가결 허용) / **(C)** `minQuorumVotes = 3`(활동자 3명 이상·최소 3표 참여 시에만 가결) | **(A)** 발의자 혼자 안건을 즉시 통과시키는 오남용을 막으면서 소규모(2~5명) 모임 자치 유지 / **(B)** 활동자가 1~3명일 때 발의자 1표만으로 가결 가능 / **(C)** 2~4명 소규모 모임의 투표 성립 난이도 상승 | **(A) 권장** — 최소 2표 하한(`minQuorumVotes = 2`, 설정값 외부화; 1인 모임 제외) | PR 4(일반 안건 투표) 전 (`SUCCESSION_AND_VOTING.md` §2.3) |
| `CM03-D09` | **90일 재가입 제한 적용 범위(`EXPELLED` 한정 vs 일반 `REMOVED` 포함)** | **(A)** 확정 추방(`EXPELLED` — 7인 배심 또는 독립 모임 운영자 모더레이션, 항소 종료 후 집행)에만 90일 제한 적용. 기존 `removeSpaceMember`(`REMOVED`, `MembershipService.kt:98-127`)는 제한 없음 유지 / **(B)** 일반 `removeSpaceMember`(`REMOVED`)에도 90일 제한 적용 | **(A)** `D-V41-73`(소명·항소 후 집행)·v0.2.0 호환 유지 / **(B)** 소명·항소 없는 관리자 단발 내보내기에 90일 제재가 붙어 `D-V41-73` 및 기존 v0.2.0 테스트와 충돌 | **(A) 권장** — 확정 추방 한정 적용 | PR 1(재가입 제한) 전 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1) |

### 계약 동기화 대기 (번호 있는 미결 20건에 미포함)

번호 있는 미결은 §2 6건과 §3 14건을 합한 20건이며, 이 중 `CM03-*`는 12건이다. 검사기는 계약에 남은 `CM03-D10` 참조를 필수 미결로 세므로 필수 7건·후속 14건, 합계 21건으로 집계한다. 아래 항목은 `community.official-ai-spaces` 구현(PR 6) 전에 계약에 반영하거나 결정한다. 이 문서는 목록만 기록하며 계약은 바꾸지 않는다.

| 대상 | 현재 계약 | 후속 작업 |
|---|---|---|
| `CM03-D10` | OpenAPI와 `official-space-policy.v1` 스키마가 `x-pending-decision`으로 참조한다. | 소유 주체와 조회 scope는 §1의 `D-V41-133`으로 확정됐다. 아래 미결을 정리한 뒤 해당 참조를 `x-decision: D-V41-133`으로 전환한다. |
| 개설 주체 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2.3 1항과 정책 스키마 설명이 플랫폼 운영자의 개설도 허용한다. | 최초 개설을 `SYSTEM` 소유의 운영 시드로 맞춘다. 개설 뒤 담당 AI의 등록·제외·복구는 플랫폼 관리자로 결정됐다. 그 밖의 정책 변경과 종료 주체는 **미결**이다. |
| 일상 운영 | 자유 가입, 서버 관리, 직접 강퇴 제한이 공식 모임 계약에 없다. | 세 조건을 반영한다. 문제 구성원을 처리할 대체 절차는 **미결**이다. |
| 호출자·scope | `getSpaceOfficialPolicyInternal` 설명이 호출자를 "`social-service` 등"으로 열어 두고 별도 scope 분리를 검토 대상으로 둔다. `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2.3 3항과 `COMPATIBILITY.md` §4도 scope 분리를 후보로 둔다. `auth-service/scopes.yaml`의 `community.access:check`는 `clients: []`다. | 호출자를 `svc-social`로, scope를 기존 `community.access:check`로 맞춘다. `acr` 포함 토큰 거부는 설계 판단으로 표시한다. |
| 기존 접근 판정 호출 | 같은 scope로 `POST /api/v1/access-decisions`도 호출할 수 있고 호출 서비스 제한이 없다. `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2.3 3항과 `COMPATIBILITY.md` §1·§3·§4는 `social-service`의 `decideSpaceAccess` 사용을 전제한다. | `svc-social` 차단으로 결정됐다. `social-service` 의존을 제거하고 경로별 호출자 제한을 계약에 명시한다. **scope 할당 선행조건** |
| 공간 상태 확인 | `getSpaceOfficialPolicyInternal`에 `ACTIVE` 조건이 없고, 비활성·일반 공간의 응답이 정의돼 있지 않다. | `ACTIVE`일 때만 성공하는 것으로 결정됐다. 응답에 상태 필드는 추가하지 않는다. `SCHEDULED`도 실패에 포함한다. 비활성·일반·없는 공간을 같은 404로 응답하는 것은 설계 제안이다. |
| 담당 AI 반환 | 관리자 등록 응답과 내부 조회가 같은 `OfficialSpacePolicyDetail.allowedAiPosterIds`를 쓰며 멤버십 조건이 없다. | 등록과 현재 멤버십(전용 멤버십)이 모두 필요한 것으로 결정됐다. 내부 조회가 등록돼 있고 전용 멤버십이 유효한 AI만 반환하는 방안을 권장한다(설계 제안). 등록 목록과 현재 자격 목록을 구분하는 구조는 **미결**이다. |
| 게시 직전 확인 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2.3 3항은 실패 시 게시 금지만 적고, 확인 시점과 예약·재시도 기준이 없다. | [게시 조건과 검증 기준](../../../docs/common-platfom/DECISIONS.md#담당-ai-게시-조건과-검증-기준-미구현)을 반영한다. 조회 200만으로 게시를 허용하지 않는다. |
| 담당 AI 멤버십 | 전용 멤버십 개념이 없다. `SpaceRoleKey`는 `OWNER`·`ADMIN`·`MEMBER`, `JoinedVia`는 `FOUNDER`·`INVITATION`·`JOIN_REQUEST`뿐이다. `community-v0.2.0` `CONTRACT_TESTS.md` CT-11은 AI 주체에 멤버십이 없어 공간 접근 ALLOW를 받지 않는다고 적는다. | [전용 멤버십과 표시](../../../docs/common-platfom/DECISIONS.md#담당-ai-전용-멤버십과-표시-미구현)을 v0.3.0에 반영한다. 전용 멤버십은 일반 접근 권한을 주지 않으므로 CT-11의 기대 결과는 유지되고 접근 예외는 필요 없다. v0.2.0은 고치지 않고(`D-V41-97`) CT-11의 "멤버십"이 일반 멤버십을 뜻한다고 v0.3.0에 명시한다. |
| 회원 목록 표시 | `community-v0.2.0` `Membership` 응답에 AI 표시 필드가 없고 추가 속성을 허용하지 않는다. | 같은 회원 목록에 AI 표시를 붙여 노출하는 것으로 결정됐다(별도 목록 아님). 표시 필드와 페이지 처리 방식은 **미결**이다. |
| 회원 수·정원·투표 | `memberCount`와 정원 계산에서 AI를 제외하는 규칙이 없다. `SUCCESSION_AND_VOTING.md` §2.3은 재적 구성원 전원에게 투표권을 준다. | 회원 수·정원 제외와 투표권 없음을 명시한다. 정족수 분모·활동 구성원·발의·승계·배심 후보 제외는 설계 해석으로 표시한다. |
| 전용 멤버십 이벤트 | `member-joined.v1`·`member-left.v1`을 받는 서비스는 대상을 일반 회원으로 처리할 수 있다. | 전용 멤버십에는 두 이벤트를 발행하지 않는 방안을 제안한다(설계 제안). 별도 이벤트의 필요 여부는 **미결**이다. |
| `managedBy` 값 | OpenAPI와 정책 스키마가 `PLATFORM_SYSTEM`과 `PLATFORM_OPERATOR`를 모두 허용하고, 운영자 학교 예시는 `PLATFORM_OPERATOR`를 쓴다. | `PLATFORM_OPERATOR`를 유지할지는 **미결**이다. |
| 담당 AI 등록 | `adminUpsertSpaceOfficialPolicy`가 `allowedAiPosterIds` 전체를 한 번에 저장해, 제외한 AI를 다시 넣는 요청과 명시적 복구를 구분하지 못한다. AI 계정을 구분할 `actorKind`는 공급되지 않는다(`COMPATIBILITY.md` §2 6행). | 플랫폼 관리자의 등록·제외·복구와 감사 기록이 결정됐다. 세 동작을 구분하고 일괄 저장으로 복구되지 않게 한다. API 형태, 시드 실행의 감사 주체, AI 계정 식별 방법은 **미결**이다. |
| README 선행 조건 | `README.md` §5와 §7의 PR 6 선행 조건이 "`CM03-D10` 확정"뿐이다. | 이 표의 계약 동기화와 미결 정리를 선행 조건에 추가한다. |

## 3. 나중에 정해도 되는 결정 (후속 Wave / 확장 시, `DL-CM01` 1차 계약 비차단)

| ID | 결정할 것 | 선택지 | 선택별 실제 결과(영향) | 권장안 | 적용 시점 |
|---|---|---|---|---|---|
| `CM03-D07` | **일반 안건 투표 중 탈퇴·추방된 구성원의 기투표 유지 여부 및 표 변경 허용 여부** | **(A)** 기록된 표는 불변(표 변경 불가), 투표 후 탈퇴·추방돼도 기투표 유지 / **(B)** 마감 전 표 변경 허용 및 탈퇴·추방 시 기투표 무효화 | **(A)** 멱등성·감사 단순, 마감 직전 경합 없음 / **(B)** 집계 재계산 및 감사 복잡도 증가 | **(A) 권장** — 불변 투표 + `Idempotency-Key` 멱등 | 투표 PR 검토 시 |
| `CM03-D08` | **일반 안건 발의 권한, 발의자 취소 허용, 기본 투표 기간 및 동시 안건 상한** | **(A)** 현재 재적 구성원 누구나 발의 가능(공간당 동시 `OPEN` 상한 설정값 예: 5건), 기본 기간 `P3D`(24h~14d), 첫 투표 전 발의자 취소 허용 / **(B)** `OWNER`·`ADMIN`만 발의 가능, 취소 불가 | **(A)** 자치 발의 지원 + 스팸 방지 / **(B)** 일반 구성원 발의 차단 | **(A) 권장** — 구성원 발의 + 상한 설정값 | 투표 PR 검토 시 |
| `CM03-D11` | **기간 경계 기준(UTC `Duration` vs `Asia/Seoul` 00:00 일 경계)** | **(A)** 7+3+3일·투표 기간·90일 제한은 UTC `Duration`(반열린 `[startsAt, endsAt)`), 일 단위 `lastActiveDate`만 `Asia/Seoul` 일 경계 / **(B)** 모두 UTC 기준 | **(A)** `D-V41-38`·`D-V41-115` KST 일 경계와 체감 일치하면서 API·이벤트 시각은 UTC `Z` 유지 / **(B)** KST 00~09시 접속이 전날 처리될 수 있음 | **(A) 권장** — 저장/전송은 UTC `Z`, 일 단위 날짜만 KST(설정값) | 접속 날짜 수신 PR 시 |
| `CM03-D12` | **재가입 제한 90일 조기 해제(`LIFTED_BY_ADMIN`·재심 `LIFTED_ON_RETRIAL`) 구현 시점** | **(A)** `DL-CM01`에서는 상태·이벤트 계약만 두고 소비·발행·관리자 해제 API는 Wave 3 `DL-D01b`·`D-B16` 확정 후 구현 / **(B)** 관리자 해제 HTTP API를 `DL-CM01`에 즉시 포함 | **(A)** Wave 3 미생성 저장소·`D-B16` 미결 의존 제거 / **(B)** `D-B16` 미결 상태에서 관리자 쓰기 경로 추가 | **(A) 권장** — Wave 3 `DL-D01b`로 연기 | Wave 3 `DL-D01b`·`D-B16` 확정 시 |
| `CM03-D13` | **운영자(`OWNER`)의 계정 탈퇴·플랫폼 정지·확정 추방 시 자동 전환 절차** | **(A)** 현재 기본 동작(자동 처리 중단 + 운영자 없는 모임 방지 + 플랫폼 관리자 알림)을 유지하고, 계정 탈퇴(`Q-14`)·Wave 3 재판(`DL-D01a`·`DL-D01b`) 착수 시 적격 부운영자 즉시 승계 또는 즉시 선출 진입 규칙을 확정 / **(B)** 지금 즉시 `OWNER` 강제 제거 후 공백 상태 허용 | **(A)** `V1__spaces.sql:7`·`ROLES.md:52` 불변식 보존 및 운영자 없는 모임 원천 차단 / **(B)** 운영자 없는 공간이 생겨 권한·관리 공백 발생 | **(A) 권장** — 기본은 자동 처리 금지·관리자 알림, 상세는 해당 기능 착수 전 확정 | 계정 탈퇴(`Q-14`) 또는 Wave 3 재판 착수 전 |
| `CM03-D14` | **추방 확정 집행 도착 전 자진 탈퇴 및 심의 중 탈퇴 후 재가입 시 90일 재가입 제한 적용 여부** | **(A)** 집행 전 이미 `ended_at IS NOT NULL`이거나 심의 개시 시점(`caseOpenedAt`) 이후 탈퇴했다가 재가입해 `joined_at`이 바뀐 경우에도 해당 추방 사건의 90일 재가입 제한을 등록(재가입 상태면 현 멤버십 종료 여부 포함해 Wave 3에서 규정) / **(B)** 이미 탈퇴했거나 재가입해 `joined_at != targetJoinedAt`이면 제한도 등록하지 않고 집행 거부·종료 | **(A)** 멤버십 상태와 무관하게 확정 결론을 일관 적용 / **(B)** 집행 시점의 가입 회차에만 결론을 적용 | **(A) 권장** — 확정 결론의 일관 적용(Wave 3 재판 설계 시 함께 확정) | Wave 3 재판 기능 착수 전 |
| `Q-14` | *(잔여)* 계정 탈퇴 시 소유 공간·투표·재가입 제한 기록의 익명화·삭제 우선순위(`D-B13` 충돌 미해결; 접속 기록 90일은 `D-V41-124` 확정) | Wave 3 `DL-D01b`·`DL-D01c` 전 사용자 재결정(`D-V41-119`) | `DL-CM01` 테이블은 `user_id` 익명화 가능 구조만 유지 | 기존 보류 유지 | Wave 3 전 |
| `Q-36` | *(잔여)* 실재화 이동 flag ON 별도 결정(`D-V41-118`으로 0원 가상 원장·flag OFF 확정), 고위험 관리자 조치 승인 절차 | 단계별 사용자 결정 | 배심 접수료 20G 실재화 이동 비활성 유지 | 기존 보류 유지 | 실재화 이동 활성화 시 |
| `D-B16` | 관리자 권한 매트릭스(`community.space:admin` 발급 조건 확정) | `HUMAN+ADMIN+MFA+DB 재조회` 가정(`community-v0.2.0` CD6) 확정 | 공식 모임 정책 관리자 등록 API 발급 조건에 동일 적용 | 기존 가정 유지 | 관리자 권한 확정 시 |
| `C1-P01` | 채널 직속 팀·하위 공간 가입·권한 상속(`community.nested-spaces` 기본 OFF) | `community-v0.2.0` 예약 유지 | 1차와 동일하게 부모가 GLOBAL인 CREW 중심 적용 | 기존 보류 유지 | 하위 공간 개방 시 |
| `C1-P02` | 종료·보관 공간 기록 보존 기간·열람 범위 | `community-v0.2.0` 예약 유지 | 종료·보관 공간에서는 승계·투표·재가입 제한 조회/쓰기 거부(`SPACE_INACTIVE`) | 기존 보류 유지 | 보존 정책 확정 시 |
| `C1-P04` | 공간 공개 기본값·비멤버 발견 정책 | `community-v0.2.0` 예약 유지 | 비멤버에게 승계·안건·공식 정책 상세 404 숨김 유지 | 기존 보류 유지 | 발견 정책 확정 시 |
| `PB-D-05` | 접속 상태 제공 여부와 소유 서비스(`USER_PRESENCE_AND_HOME_ACTIVITY.md` §5) | `D-V41-70` 완화 범위 내 Presence 통합 결정 | `D-V41-129` 예외로 `DL-CM01` 비차단 | 기존 보류 유지 | Presence 통합 시 |
| `PB-D-06` | 활동 감지 범위·서버 전송·보존·공개(`USER_PRESENCE_AND_HOME_ACTIVITY.md` §5) | Presence 동의·수집 범위 결정 | 본 계약은 원 세션·OS/앱 감지를 전혀 사용하지 않음 | 기존 보류 유지 | Presence 통합 시 |
