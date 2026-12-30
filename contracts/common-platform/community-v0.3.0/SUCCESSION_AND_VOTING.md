# 운영자 승계·선출 및 일반 안건 투표 (`community-v0.3.0`, DL-CM01)

근거: `Duet-D22`(14일 미접속 자동 승계·선출 7+3+3일), `D-V41-129`(운영자·부운영자 마지막 접속 날짜 1개 저장, `D-V41-70` 한정 예외), `D-V41-130`(자동 승계와 선출 승계로 교체된 이전 운영자 모두 `MEMBER` 강등 확정, 수동 이전 유지), `Duet-D24`·`DC-06`·`D-V41-72`·`D-V41-131`(일반 안건 투표 정족수 30%, 최근 30일 모임 내 활동 구성원 분모, 개설 시점 재적자 전원 투표 및 정족수 포함), `D-V41-17`·`D-V41-93`, `D-V41-124`(접속 기록 90일 삭제).

> 결정 근거가 없는 세부 산식·우선순위·대기 시간은 모두 **`계약 제안`**으로 표기하며 [DECISIONS_PENDING.md](DECISIONS_PENDING.md) §2~§3에서 확정 전까지 고정하지 않는다.

---

## 1. 운영자 14일 미접속 자동 승계와 선출(7+3+3일) (`Duet-D22`, `D-V41-129`, `D-V41-130`)

### 1.1 적용 대상과 제외 대상
- **적용 대상:** 상태가 `ACTIVE`인 `CREW`·`CHANNEL`·`TEAM` 중 일반 사용자 소유 공간(현재 1차 구현 기준 부모가 `GLOBAL`인 `ACTIVE` `CREW`).
- **제외 대상:** `GLOBAL` 공간, AI 공식 모임 3종(`official-space-policy.v1`의 `successionEligible: false`), `DRAFT`·`SCHEDULED`·`CLOSED`·`ARCHIVED` 공간.
- **공간당 진행 중 승계 1건 DB 제약:** 동일 공간에 비종결 선출이 중복 생성되지 않도록 부분 유니크 인덱스를 강제한다.
  - `CREATE UNIQUE INDEX space_succession_one_active_idx ON space_succession (space_id) WHERE status IN ('VACANCY_GRACE', 'CANDIDACY', 'VOTING')`

### 1.2 상태 전이 (`SuccessionStatus`)

| 상태 | 성격 | 진입 조건 | 허용 다음 상태 |
|---|---|---|---|
| `AUTO_SUCCEEDED` | 종결 | 공급 최신성 정상 + 운영자 14일 미접속 확인 + 확정 직전 조회 통과 시 **적격 `ADMIN` 존재** → 단일 트랜잭션 즉시 승계 | 없음(종결) |
| `VACANCY_GRACE` | 진행 중(공백 7일) | 공급 최신성 정상 + 운영자 14일 미접속 확인 시 **적격 `ADMIN` 부재가 확인됨**(미확인·관측 중 `ADMIN` 없음, §4.4) → 7일 유예 개시 | `CANDIDACY`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `CANDIDACY` | 진행 중(후보 3일) | `VACANCY_GRACE` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 복귀 취소 판정(§4.4) 통과 | `VOTING`, `EXPIRED_NO_SUCCESSOR`(후보 0명), `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `VOTING` | 진행 중(투표 3일) | `CANDIDACY` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 복귀 취소 판정(§4.4) 통과, 유효 후보 1명 이상 | `ELECTED`, `EXPIRED_NO_SUCCESSOR`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `ELECTED` | 종결 | `VOTING` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 복귀 취소 판정(§4.4) 통과, 당선자 확정 및 단일 트랜잭션 승계 | 없음(종결) |
| `CANCELLED_OWNER_RETURNED` | 종결 | 비종결 단계(`VACANCY_GRACE`·`CANDIDACY`·`VOTING`) 중 기존 `OWNER`의 개시 이후 접속, 개시 이후 접속이 없었음을 확인할 수 없는 경우(§4.4), 또는 수동 `OWNER` 이전 | 없음(종결) |
| `CANCELLED_SPACE_CLOSED` | 종결 | 비종결 단계 중 공간 `CLOSED`·`ARCHIVED` 전이 | 없음(종결) |
| `EXPIRED_NO_SUCCESSOR` | 종결 | 후보 0명·유효 후보 전원 이탈·투표 0표 (`CM03-D04`) | 없음(종결; 공간 자동 종료 금지) |

**확정 직전 조회:** `AUTO_SUCCEEDED`·`VACANCY_GRACE`·`CANDIDACY`·`VOTING`·`ELECTED`로 가는 모든 전이는 커밋 직전에 §4.3의 5를 통과해야 한다.
**복귀 취소 판정 우선:** 진행 중 승계의 `CANDIDACY`·`VOTING` 진입, `ELECTED` 확정, `EXPIRED_NO_SUCCESSOR` 만료는 모두 §4.4의 복귀 취소 판정을 먼저 거친다. 취소 대상이면 다른 전이를 하지 않는다.

**금지 전이:**
- 종결 상태(`AUTO_SUCCEEDED`, `ELECTED`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED`, `EXPIRED_NO_SUCCESSOR`)에서 어떤 상태로도 되돌아가거나 재개할 수 없다.
- 특히 `AUTO_SUCCEEDED` 또는 `ELECTED` 커밋 이후 기존 `OWNER`가 복귀해도 승계를 자동 롤백하지 않는다.

### 1.3 자동 승계·선출 세부 규칙
- **단일 트랜잭션 역할 이전 (v0.2.0 호환, `D-V41-130` 확정):** `AUTO_SUCCEEDED`·`ELECTED` 확정 시 `spaces.lock(spaceId)` 안에서 `MembershipService.kt:69-78`과 동일한 순서(① 기존 `OWNER` → **`MEMBER`** 강등 → ② `community_space.owner_id` 갱신 → ③ 신규 `OWNER` 승격)를 수행해 `V1__spaces.sql:51-52`의 `space_membership_single_owner_idx`를 위반하지 않는다.
  - **이전 운영자 역할 (`D-V41-130` 확정):** **[사용자 결정]** 자동 승계와 선출 승계(`ELECTED`)로 교체된 이전 운영자는 모두 **`MEMBER`**로 강등하며(새 운영자가 필요 시 다시 `ADMIN` 임명 가능), 기존 수동 `OWNER` 이전(`MembershipService.kt:75`, `ADMIN` 강등)은 그대로 유지한다.
  - 실행자(`changedBy`): `ActorContext{principal: SYSTEM, executedBy: SYSTEM, authority: null}` (`community.membership.role-changed.v1` 스키마에 이미 허용됨).
  - 발행 이벤트(동일 Outbox 트랜잭션, `correlationid` 공유): `community.membership.role-changed.v1` 2건(강등 → 승격 순) + `community.space.succession-changed.v1` 1건.
- **선출 공백 중 `owner_id` 유지 (`계약 제안`, `CM03-D01`):** `VACANCY_GRACE`·`CANDIDACY`·`VOTING` 동안 `community_space.owner_id`와 기존 `OWNER` 멤버십 행은 유지해 `V1__spaces.sql:7`(`owner_id NOT NULL`)·`SpaceStore.kt:212`·`ROLES.md` 1인 OWNER 불변식을 보존한다.
- **다수 부운영자 우선순위 (`계약 제안`, `CM03-D02`):** 최근 14일 내 접속한 `ADMIN` 중 가장 먼저 `ADMIN`이 된 구성원(동일 시 `joined_at` 오름차순, `user_id` 오름차순). 적격 `ADMIN`이 없음이 확인되면 `VACANCY_GRACE`로 진입한다(§4.4).
- **후보 0명·동률·재개시 대기 (`계약 제안`, `CM03-D04`):** 후보 0명 또는 투표 0표 시 `EXPIRED_NO_SUCCESSOR`(공간 자동 종료 금지). 종결 뒤 `community.succession.retry-cooldown-days`(계약 제안 기본 `14`일) 동안은 동일 공간에 새 선출을 자동 재개시하지 않는다(즉시 재개시 루프 방지). 최다 득표 동률은 후보 중 모임 최장기 재적자(`joined_at` 오름차순, `user_id` 오름차순) 당선.
- **후보 등록·목록 조회·투표 자격:** `CANDIDACY`·`VOTING` 시점에 해당 공간의 현재 재적 구성원(`ended_at IS NULL`, 기존 비활동 `OWNER` 본인 제외). 투표자는 `GET /api/v1/spaces/{spaceId}/succession/candidates`(`listSuccessionCandidates`)로 활성 후보 목록을 조회하고 1인 1표로 투표한다. 본인 후보 철회 가능(`DELETE .../candidates/me`).

### 1.4 운영자의 계정 탈퇴·플랫폼 정지·확정 추방 기본 동작 (`CM03-D13`)
현행 코드는 `OWNER`의 자진 탈퇴(`MembershipService.kt:106`)와 내보내기(`ROLES.md:52`)를 금지하여 공간당 1명의 `OWNER`를 유지한다.
- 운영자 계정의 **탈퇴(`Q-14`)·플랫폼 정지(`Q-11`)·확정 추방(Wave 3 `DL-D01a`·`DL-D01b`)**이 발생하더라도 **`community-service`는 운영자를 자동으로 제거하거나 운영자 없는 모임을 만들지 않는다.**
- 기본 동작은 **자동 처리 중단(집행 보류) + 플랫폼 관리자 알림 기록**이며, 운영자 계정이 실제로 종료·정지·추방될 때의 자동 승계·위임 상세 절차는 해당 기능 착수 전 `CM03-D13`에서 확정한다.

### 1.5 전이별 `community.space.succession-changed.v1` 값
- **미접속 일수는 남기지 않는다:** 접속일, 미접속 일수, `inactiveSince`, 관측 시작일, 공급 확인일은 `space_succession`·이벤트·조회 API·감사 기록·업무 로그 어디에도 넣지 않는다. 개시 시각과 함께 보면 접속일을 계산할 수 있기 때문이다(`D-V41-124`·`D-V41-129`). 미접속 일수는 판정하는 동안 메모리에서만 쓰고 버린다.
  - 승계가 개시됐다는 사실이 곧 "정책 기준(14일) 이상 미접속이 확인됨"을 뜻하므로 별도 필드가 필요 없다. 화면 안내에는 개인별 값이 아닌 정책 기준값(`community.succession.owner-inactivity-days`)을 쓴다.
- **복귀 취소는 배치만 실행한다:** 직접 요청은 접속 날짜만 갱신하고(§4.2), 진행 중 선출은 다음 배치가 `SYSTEM`으로 종결한다. 요청을 처리하면서 바로 종결하지 않으므로 `settledAt`·`time`·`actor`에 접속 시각이 남지 않는다. 배치가 며칠 멈춰도 개시일과 접속 날짜를 비교하는 복귀 취소 판정(§4.4)이 다음 배치에서 복귀를 찾아낸다.
- **모든 전이 공통:** `successionId`·`triggeredAt`은 개시 때 정한 값, `previousOwnerId`는 개시 때의 `owner_id`, `spaceId`·`spaceType`은 해당 공간 값이다. 봉투의 `time`은 전이 커밋에 쓴 서버 시각(`now`)이고 `subject`·`partitionkey`는 `spaceId`를 쓴다.
- `phaseStartedAt`은 진입 전이에서는 `now`, 진행 중 선출의 종결 전이에서는 떠나는 단계의 시작 시각이다. 종결 전이의 `phaseEndsAt`은 예정 마감이 남아 있어도 `null`이다.

아래 표는 9행이며, 출발 상태가 여러 개인 행을 나누면 전이 13종이다.

| 전이 (`fromStatus` → `toStatus`) | `newOwnerId` / `previousOwnerNewRole` | `phaseStartedAt` | `phaseEndsAt` | `settledAt` | `actor` 실행자 |
|---|---|---|---|---|---|
| `NONE` → `AUTO_SUCCEEDED` | 승계자 / `MEMBER` | `now` | `null` | `now` | `SYSTEM` |
| `NONE` → `VACANCY_GRACE` | `null` / `null` | `now` | `now + P7D` | `null` | `SYSTEM` |
| `VACANCY_GRACE` → `CANDIDACY` | `null` / `null` | `now` | `now + P3D` | `null` | `SYSTEM` |
| `CANDIDACY` → `VOTING` | `null` / `null` | `now` | `now + P3D` | `null` | `SYSTEM` |
| `VOTING` → `ELECTED` | 당선자 / `MEMBER` | 투표 단계 시작 | `null` | `now` | `SYSTEM` |
| `CANDIDACY` → `EXPIRED_NO_SUCCESSOR` | `null` / `null` | 후보 단계 시작 | `null` | `now` | `SYSTEM` |
| `VOTING` → `EXPIRED_NO_SUCCESSOR` | `null` / `null` | 투표 단계 시작 | `null` | `now` | `SYSTEM` |
| `VACANCY_GRACE`·`CANDIDACY`·`VOTING` → `CANCELLED_OWNER_RETURNED` | `null` / `null`(수동 이전도 같음. 새 운영자는 `role-changed.v1`로 전달) | 떠나는 단계 시작 | `null` | `now` | 복귀는 배치 `SYSTEM`, 수동 이전은 실행한 `USER` |
| `VACANCY_GRACE`·`CANDIDACY`·`VOTING` → `CANCELLED_SPACE_CLOSED` | `null` / `null` | 떠나는 단계 시작 | `null` | `now` | 종료를 실행한 `USER` 또는 `SYSTEM` |

- `AUTO_SUCCEEDED`·`ELECTED`와 함께 발행하는 `community.membership.role-changed.v1` 2건은 `OWNER`→`MEMBER`(이전 운영자)와 기존 역할→`OWNER`(새 운영자)이며, `membershipVersion`은 변경으로 1 늘어난 값(항상 2 이상), `changedAt`은 같은 `now`, `changedBy`는 `SYSTEM`이다.

---

## 2. 일반 모임 안건 투표: 정족수 30% 및 활동 구성원 (`Duet-D24`, `DC-06`, `D-V41-131`)

### 2.1 적용 범위 경계 (배심·제재와의 분리)
- **허용 범위(`proposalCategory: GENERAL_AGENDA`):** 일반 모임 운영 안건(규칙·활동·일정 합의 등 모임 자치 의견 수렴).
- **금지 범위(`403 COMMUNITY_PROPOSAL_SCOPE_FORBIDDEN`):**
  - 구성원 추방·제재 안건: `DC-06`·`D-V41-72`·`Duet-D25`·`Duet-D27`에 따라 **7인 무작위 배심**(`deliberation-service`, `DL-D01a`, `예정`; 활동 15명 미만 공간 연결 모임은 상위 채널 배심 풀) 또는 **공간에 연결되지 않은 독립 모임의 운영자 모더레이션**(`moderation-service`, `DL-D01b`, `예정`) 소관이다.
  - AI 공식 모임 3종의 소유권 변경·폐쇄·AI 역할 승격 안건(`Duet-D23`).

### 2.2 상태 전이 (`ProposalStatus`)

| 상태 | 성격 | 진입 조건 | 허용 다음 상태 |
|---|---|---|---|
| `OPEN` | 진행 중 | 적격 구성원이 일반 안건 발의(`openedAt < closesAt`, `activeMemberCountSnapshot >= 1`) | `PASSED`, `REJECTED`, `QUORUM_NOT_MET`, `CANCELLED_SPACE_CLOSED`, `CANCELLED_BY_PROPOSER`(`CM03-D08`) |
| `PASSED` | 종결 | 마감(`now >= closesAt`) 시 `totalBallotsCast >= quorumRequired` AND `approveCount > rejectCount`(`계약 제안`, `CM03-D06`) | 없음(종결) |
| `REJECTED` | 종결 | 마감(`now >= closesAt`) 시 `totalBallotsCast >= quorumRequired` AND `approveCount <= rejectCount`(`계약 제안`, `CM03-D06`) | 없음(종결) |
| `QUORUM_NOT_MET` | 종결 | 마감(`now >= closesAt`) 시 `totalBallotsCast < quorumRequired` | 없음(종결) |
| `CANCELLED_SPACE_CLOSED` | 종결 | `OPEN` 중 공간 `CLOSED`·`ARCHIVED` 전이 | 없음(종결) |
| `CANCELLED_BY_PROPOSER` | 종결 | `CM03-D08` 확정 시 첫 투표 전 발의자 취소 | 없음(종결) |

### 2.3 활동 구성원 분모·유권자 범위(`D-V41-131`) 및 정족수·가결 산식(`계약 제안`)

1. **정족수 분모(`activeMemberCountSnapshot`, `D-V41-131`):**
   - **[사용자 결정]** 정족수 30%의 분모는 최근 30일(`community.voting.active-member-window-days = 30`) 안에 그 모임에서 활동한 구성원 수다.
   - **[설계 해석]** 안건 개설 시각 `openedAt` 시점에 해당 공간의 현재 재적 구성원(`ended_at IS NULL`) 중 최근 30일 모임 내 활동 구성원 수를 산정해 **`openedAt`에 스냅샷 고정**한다.
   - **모임 내 활동 신호 및 투표 PR 선행 조건:** 개인정보 최소화를 유지하면서 모임 내 활동으로 인정하는 신호는 ① 해당 모임 활동 이벤트(`social`/`schedule`/`activity`, `예정`), ② 해당 30일 내 모임 가입 완료(`joined_at >= openedAt - 30d`), ③ 해당 모임 안건 발의·투표·승계 후보 참여 기록이다. 플랫폼 전체 로그인 여부는 모임 내 활동으로 섞지 않는다.
   - **첫 안건 개설 불가 방지(선행 조건):** 최근 30일 내 신규 가입자가 없는 기존 모임이 활동자 0명으로 첫 안건을 열지 못하는 문제를 막기 위해, **모임 활동 이벤트 연동을 일반 안건 투표 구현 PR(PR 4)의 선행 조건**으로 두고 연동 완료 전에는 **`community.governance.voting` flag를 OFF(`false`)로 유지**한다.
   - `activeMemberCountSnapshot == 0`이면 안건 개설을 거부한다(`409 COMMUNITY_NO_ACTIVE_MEMBERS`).
2. **투표 자격 및 정족수 산입(`D-V41-131` — 문서·OpenAPI 단일 규칙):**
   - **[사용자 결정]** 안건 개설 시점(`openedAt`)에 재적 중인 구성원 모두가 투표할 수 있으며(최근 30일 비활동 구성원 포함), 그 표도 정족수 분자(`totalBallotsCast`)에 포함한다.
   - **[설계 해석]** 투표 시점에도 계속 재적(`ended_at IS NULL`)해야 하며 `openedAt` 이후 신규 가입자는 투표 대상에서 제외한다.
3. **정족수 올림·최소 투표 수 및 가결 판정 (`계약 제안`, `CM03-D06`·`CM03-D15`):**
   - `quorumPercent = 30` (설정값 `community.voting.quorum-percent`, 가설 시뮬레이션 값).
   - `quorumRequired = max(1, ceil(activeMemberCountSnapshot * quorumPercent / 100))`
     (정수 연산: `max(1, floor((activeMemberCountSnapshot * quorumPercent + 99) / 100))`).
   - **소규모 활동자 단독 가결 방지 (`CM03-D15`, 투표 구현 전 결정):** 활동 구성원이 아주 적어(예: 1~3명) 발의자 혼자 가결할 수 있는 경우의 **최소 투표 수(최소 정족수 하한)**는 투표 구현 PR 착수 전 `CM03-D15`에서 확정한다.
   - 선택지(`BallotChoice`): `APPROVE`, `REJECT`, `ABSTAIN`.
   - `totalBallotsCast = approveCount + rejectCount + abstainCount`.
   - 정족수 충족: `totalBallotsCast >= quorumRequired` (기권 포함).
   - 가결 조건: 정족수 충족 AND `approveCount > rejectCount` (찬반 동률은 부결 `REJECTED`).

---

## 3. 시각·시간대 기준

- **표준 저장·전송 형식:** 모든 API·이벤트·DB 시각은 **UTC `Instant`(`Z`)**이며 PostgreSQL `TIMESTAMPTZ` 정밀도에 맞춰 마이크로초로 절삭한다(`SpaceService.kt:13`). 오프셋 표기(`+09:00` 등)는 계약에서 거부한다.
- **반열린 구간 `[startsAt, endsAt)`:**
  - `now < endsAt`인 요청만 유효하다.
  - `now >= endsAt`이면 스케줄러 정산 전이라도 쓰기 요청을 즉시 거부한다(`409 COMMUNITY_VOTING_CLOSED` 또는 `409 COMMUNITY_SUCCESSION_PHASE_CLOSED`).
- **기간 계산 (`계약 제안`, `CM03-D11`):**
  - 선출 단계(`7일 + 3일 + 3일`), 일반 안건 투표 기간, 추방 재가입 제한(`90일`)은 정확한 UTC `Duration`(`P7D`, `P3D`, `P3D`, `P90D`)으로 `endsAt = startsAt + duration`을 계산한다.
  - 14일 미접속 판정의 일 단위 날짜(`lastActiveDate`) 기준 시간대는 `CM03-D11`에서 선택한다(권장: `Asia/Seoul` 일 경계, 저장은 `YYYY-MM-DD`, 공급 측과 같은 기준을 사용, 미접속 일수는 §4.4에 따라 관측 완료일까지만 계산).

---

## 4. 접속 날짜 수신 경로, 개인정보 최소화 및 공급 장애 안전 정지 (`D-V41-129`, `D-V41-124`)

### 4.1 `D-V41-70`과의 관계 (`D-V41-129` 한정 예외) 및 수집 시작 선행 조건
- `D-V41-70`은 접속·활동 통계에 대해 실시간 상태(TTL)와 **동의한** 일별 합계만 저장하도록 제한하며, `D-V41-124`도 이 저장 시작 조건을 바꾸지 않는다.
- **`D-V41-129`(2026-12-30 확정)**는 `Duet-D22` 자동 승계와 적격 부운영자 판정이 실제로 동작하도록 **`D-V41-70`에 한정 예외**를 둔다:
  - **저장 대상 (`OWNER`·`ADMIN` 한정):** 활성 비-GLOBAL·비공식 공간의 **운영자(`OWNER`)와 부운영자(`ADMIN`)**만 대상이다. **일반 `MEMBER`나 전체 계정의 접속 날짜 저장, 이벤트 이력 보관은 `D-V41-129` 범위 밖이므로 하지 않는다.**
  - **저장 항목:** 대상자당 **마지막 접속 날짜 1개(`YYYY-MM-DD`)**만 별도 동의 없이 저장하고 서비스 안내문에 고지한다.
  - **고지 내용 (2026-12-30 사용자 결정):** 승계가 시작되면 모임 구성원이 개시일로 운영자의 마지막 접속 시기를 대략 짐작할 수 있다. 이 점을 받아들이며 개시일을 무작위로 늦추지 않는다. 대신 운영자·부운영자에게 하는 접속일 저장 고지에 이 사실을 넣는다.
  - **금지 항목:** 시각(시·분·초), IP 주소, User-Agent, 기기/OS, 세션 ID(`sid`), 원 세션 목록, 페이지 URL·입력 내용, 날짜 이력(append 로그)은 일절 수집·저장하지 않는다.
  - **수집 시작 선행 조건:** 접속 날짜 저장(PR 2)은 **① 서비스 안내문 고지 완료**와 **② 수집 제어 flag(`community.governance.liveness-collection`, 기본 `false`) 활성화**가 선행되기 전에는 시작하지 않는다.

### 4.2 최소 저장 구조, `auth-service` 대상자 한정 공급 및 90일 삭제 (`D-V41-124`)
- 논리 테이블: `space_manager_liveness(user_id UUID PRIMARY KEY, appointment_no BIGINT NOT NULL, last_active_date DATE, observation_started_date DATE, supply_confirmed_through_date DATE)`
  - `OWNER` 또는 `ADMIN` 역할을 가진 사용자당 **1행**만 둔다. 역할을 받을 때(도입 시점에는 기존 `OWNER`·`ADMIN` 전원) 새 임명 회차 번호와 `NULL`인 세 날짜로 행을 등록하고, 어떤 공간에서도 `OWNER`·`ADMIN`이 아니게 되면 행 전체를 즉시 삭제한다.
  - 접속에서 나온 값은 `last_active_date` 하나뿐이다. 나머지 두 날짜는 공급 상태를, `appointment_no`는 임명 회차를 나타내며 접속과 무관하다. **행 갱신 시각(`updated_at` 등) 컬럼은 두지 않는다.** 직접 요청으로 갱신된 행에서는 그 값이 곧 실제 접속 시각이 되기 때문이다.

| 컬럼 | 의미 | 갱신하는 경로 | 필요한 이유 | 보관·삭제 |
|---|---|---|---|---|
| `appointment_no` | 대상자 등록 회차 번호. DB 시퀀스에서 등록할 때마다 새로 받아 항상 커지며 시각 정보가 없다 | 행 등록 때 한 번만 | 역할이 끝났다가 다시 임명된 사람에게 이전 임명 때의 늦은 공급 응답이 반영되는 것을 막는다 | 역할 종료 시 행과 함께 삭제(공급 측 사본도 등록 해제 때 삭제) |
| `last_active_date` | 마지막 접속 날짜 1개(`D-V41-129`). `NULL`은 "보관 중인 접속 날짜 없음"일 뿐 미접속의 근거가 아니다 | 직접 인증 요청, 공급 동기화. `GREATEST`로 최신 날짜만 덮어쓰며 공급의 `null` 응답으로 기존 값을 지우지 않는다 | 14일 미접속·복귀 판정 | `currentDate - last_active_date > 90`이면 **이 값만 `NULL`로 삭제**(`D-V41-124`). 역할 종료 시 행과 함께 삭제 |
| `observation_started_date` | 공급 측이 이 대상자의 접속 기록을 **빠짐없이 관측하기 시작한 날짜**. 접속일이 아니다 | 공급 동기화만. `GREATEST`로 늦은 날짜만 반영 | 접속 날짜가 없는 대상자를 며칠 동안 관측했는지 알아야 장기 미접속과 관측 기간 부족을 구별할 수 있다 | 역할 종료 시 행과 함께 삭제 |
| `supply_confirmed_through_date` | 공급이 이 대상자를 **명시적으로 응답에 포함해 확인한 마지막 관측 완료일**. 접속일도 접속 시각도 아니다 | 공급 동기화만. 직접 요청으로는 바꾸지 않는다 | 응답에서 빠진 대상자(공급 누락)를 찾아낸다 | 역할 종료 시 행과 함께 삭제 |

  - **직접 인증 요청:** `community-service`가 인증 요청을 처리할 때 호출자가 어떤 공간의 `OWNER`·`ADMIN`이면 `last_active_date = today`만 갱신한다. 이미 오늘 날짜면 쓰지 않는다. 공급 관련 두 날짜와 워터마크는 건드리지 않으며, 이 갱신의 시각을 별도 컬럼·이력·로그로 남기지 않는다.
  - **90일 삭제 뒤:** 접속 날짜만 사라지고 관측 시작일과 공급 확인일은 역할이 유지되는 동안 남는다. 따라서 접속 날짜를 더 오래 보관하지 않고도 §4.4에서 장기 미접속과 미확인을 구별한다.
- **`auth-service` 선행 작업 범위 (`OWNER`·`ADMIN` 한정, `CM03-D01` 선행 설계 항목):**
  - 현행 `auth-service` `oauth/LoginSessions.kt:185-189`는 활성 비폐기 세션만 집계해 만료·폐기 세션이 누락되며 타 서비스 조회 API가 없다.
  - `auth-service` 선행 작업 역시 **`D-V41-129`에 따라 운영자(`OWNER`)·부운영자(`ADMIN`)만 보관·전달**해야 하며, **전체 계정의 접속 날짜 저장이나 접속 이벤트 이력은 만들지 않는다**(전체 계정 저장이 필요하면 별도 사용자 결정이 필요).
  - `auth-service`가 어떤 계정이 `OWNER`·`ADMIN`인지 알게 되는 경로(역할 부여 시 등록, 역할 해제·모임 종료 시 즉시 삭제 포함 — 예: 기존 `community.membership.role-changed.v1`·`member-left.v1`·`space.status-changed.v1` 기반 동기화 vs `community-service`의 대상자 명단 동기화 API)는 PR 2 착수 전 `CM03-D01` 선행 설계 항목으로 확정한다.
  - **대상자별 명시 응답:** 공급 동기화는 매번 등록된 대상자 전원에 대해 `userId`, `appointmentNo`(등록 때 받은 값 그대로), `lastActiveDate`(보관 중인 날짜가 없으면 명시적 `null`), `observationStartedDate`를 돌려주고, 응답 전체에 `observedThroughDate`(공급 측 관측 완료일)와 완결 표시를 붙인다. 접속 시각은 전달하지 않는다. 확인할 수 없는 대상자는 `null`로 답하지 않고 **응답에서 뺀다.**
  - **임명 회차 대조:** 응답의 `appointmentNo`가 현재 행의 `appointment_no`와 **같을 때만** 그 대상자의 값을 반영하고, 다르거나 없으면 그 대상자 응답 전체를 버린다. 공급 측은 더 큰 번호의 등록을 받으면 이전 회차의 값을 모두 지우고 관측 시작일을 새로 잡으며, 더 작은 번호의 늦은 등록·해제 요청은 무시한다. 동기화 때마다 현재 대상자 명단(번호 포함)과 맞춰 빠진 등록과 남은 등록을 바로잡는다.
  - **늦은·중복 응답:** 같은 회차의 응답은 세 날짜를 각각 `GREATEST`로 반영하므로 순서가 바뀌거나 중복돼도 결과가 같다. 워터마크의 `last_observed_date`도 뒤로 가지 않는다. `observedThroughDate`가 오늘 이후이거나 다른 날짜가 미래인 응답은 반영하지 않는다.
  - **관측 공백:** 공급 측에서 접속 기록 자체가 빠진 기간이 있거나 빠짐이 없다고 보장할 수 없으면, 영향을 받은 대상자의 `observationStartedDate`를 **기록이 재개된 날짜로 늦춘다.** 공급 측도 접속 날짜는 90일 뒤, 관측 시작일은 대상자 등록 해제 때 삭제한다.

### 4.3 공급 중단·노후 데이터 감지 및 안전 정지 (Fail-Closed 필수 불변식)
되돌릴 수 없는 운영자 교체(`AUTO_SUCCEEDED`·`ELECTED`)가 공급 장애·부분 누락·노후 데이터로 오동작하지 않도록 아래 규칙을 필수 불변식으로 둔다. 1·2는 전체 승계를, 3·5는 해당 공간의 승계를 멈춘다.

1. **공급 워터마크 최신성(`last_synced_at` + `last_observed_date` 함께 판정):**
   - `liveness_feed_watermark(source_id TEXT PRIMARY KEY, last_synced_at TIMESTAMPTZ NOT NULL, last_observed_date DATE NOT NULL, resync_required BOOLEAN NOT NULL, resync_completed_through_date DATE)`를 유지한다. 공급원당 1행이며 사용자별 값이 아니다.
   - **`last_synced_at`**은 동기화 작업이 끝난 시각이고, **`last_observed_date`는 공급 측이 접속 기록 집계를 끝낸 마지막 날짜(관측 완료일)**다. 둘 다 누군가의 접속일이나 접속 시각이 아니며, 아무도 접속하지 않은 날에도 집계가 끝나면 전진한다. 직접 요청으로는 갱신하지 않는다.
   - 승계·선출 배치는 그날의 동기화 뒤에 실행하고, 시작할 때 **두 조건을 모두** 검사한다:
     - `now - last_synced_at <= community.succession.liveness-freshness-max-lag` (계약 제안 기본 `PT24H`, `CM03-D01`)
     - `currentDate - last_observed_date <= maxLagDays` (`maxLagDays`는 위 설정을 일 단위로 올림한 값, 기본 `1`. 동기화는 성공했지만 관측이 오래된 경우를 차단)
   - 워터마크가 없거나 위 조건 중 하나라도 어긋나면 **새 승계·선출 개시, 부운영자 자동 승계 확정, 진행 중 선출의 다음 단계 전환·당선 확정을 전부 정지(스킵)**하고 운영 경보를 발생시킨다.
2. **장애 복구 뒤 재동기화 완료 전 정지:**
   - 최초 도입 때와, 배치 또는 다음 동기화가 공급 지연·중단을 감지했을 때 `resync_required = true`를 기록한다. `resync_required == false`일 때만 승계를 개시·진행·확정한다.
   - 재동기화는 등록된 대상자 전원의 현재 값을 다시 받는 것이다. 완결 표시가 있는 전체 응답을 끝까지 반영하면 `resync_completed_through_date`에 그 응답의 `observedThroughDate`를 기록하고, **`resync_completed_through_date >= currentDate - 1d`일 때만** 같은 트랜잭션에서 `resync_required = false`로 해제한다.
   - 이 날짜 비교는 **해제할 때 한 번만** 적용한다. 해제 뒤의 최신성은 1번 조건이 맡으므로, 복구 후 날짜가 지났다는 이유로 다시 정지하지 않는다.
   - 전체 응답에서 빠진 대상자는 `supply_confirmed_through_date`가 전진하지 않아 3번 규칙으로 해당 공간만 멈춘다.
3. **대상자별 미확인 정지:** 공급이 정상이어도 §4.4에서 `UNCONFIRMED`로 판정된 `OWNER`·`ADMIN`이 있으면 **미접속으로 간주하지 않고** 해당 공간의 승계를 안전 정지하고 운영 경보를 발생시킨다. **행 부재나 `last_active_date`의 `NULL`만으로는 절대 교체하지 않는다.**
4. **복귀 취소는 항상 허용:** 안전 정지는 교체 방향의 진행만 막는다. 배치는 정지 중에도 진행 중 승계마다 저장된 값으로 복귀 취소 판정(§4.4)을 가장 먼저 하고, 취소 대상이면 `CANCELLED_OWNER_RETURNED`로 종결한다.
5. **확정 직전 조회(관측되지 않은 기간을 미접속으로 세지 않음):** 관측 완료일 뒤부터 지금까지의 접속은 공급 동기화만으로 알 수 없다. 이 공백은 장애 복구 때뿐 아니라 매일 생긴다. 그래서 교체 방향의 **모든 전이**(`AUTO_SUCCEEDED`, `VACANCY_GRACE` 개시, `CANDIDACY`·`VOTING` 진입, `ELECTED` 확정) 직전에 같은 절차를 거친다.
   - 해당 공간의 `OWNER`와 활성 `ADMIN` 전원을 공급 측에 즉시 조회한다. 응답 형식은 동기화와 같고 `lastActiveDate`에는 **조회 시점까지 공급 측이 기록한 오늘 접속**도 포함한다. 접속 시각은 받지 않으며, 저장된 응답이나 이전 조회의 응답은 쓰지 않는다.
   - 응답을 §4.2 규칙으로 반영한 뒤 `spaces.lock(spaceId)` 안에서 다시 판정한다. 진행 중 승계는 복귀 취소 판정(§4.4)을 먼저 하고, 취소 대상이면 `CANCELLED_OWNER_RETURNED`로 종결한다. 이어서 1~3번과 §4.4를 다시 판정해 같은 전이를 여전히 허용할 때만 커밋한다.
   - 조회 실패·시간 초과, 대상자 누락, 회차 불일치, 조회 뒤 새로 생긴 `ADMIN`이 있거나, 조회 요청과 커밋의 날짜가 다르거나, 조회 요청부터 커밋까지 `community.succession.final-check-max-age`(계약 제안 기본 `PT1M`, `CM03-D01`)를 넘으면 전이하지 않고 다음 배치에서 다시 시도한다.
   - **경보:** 대상자 누락·회차 불일치는 3번과 같이 바로 운영 경보를 발생시키고, 그 밖의 조회 실패·시간 초과는 같은 공간에서 배치 2회 연속(계약 제안, `CM03-D01`) 이어지면 해당 공간의 운영 경보를 발생시킨다.

### 4.4 대상자별 접속 상태 판정 (장기 미접속 확인과 미확인의 구별)
아래 순서로 처음 만족하는 상태 하나를 적용한다. 상태는 매번 계산하며 저장하지 않는다.
- `inactiveSince = GREATEST(last_active_date, observation_started_date)` (`NULL`은 무시). 관측이 시작되거나 재개되기 전의 기간은 미접속 일수로 세지 않는다.
- `confirmedInactiveDays = supply_confirmed_through_date - inactiveSince`. **오늘이 아니라 공급 측 관측이 끝난 날까지만 센다.** 공급이 하루 이상 늦으면 그만큼 판정도 늦어진다.

| 순서 | 상태 | 조건 | 의미 |
|---|---|---|---|
| 1 | `ACTIVE` | `currentDate - last_active_date < 14` | 접속한 사실이 있으므로 공급 확인 여부와 관계없이 활동 중 |
| 2 | `UNCONFIRMED` | 행이 없음, 또는 `observation_started_date`·`supply_confirmed_through_date`가 `NULL`, 또는 `currentDate - supply_confirmed_through_date > maxLagDays` | 공급 누락·미등록. 미접속으로 보지 않음 |
| 3 | `INACTIVE_CONFIRMED` | `confirmedInactiveDays >= 14` | 공급이 명시적으로 확인한 14일 이상 미접속. 90일 삭제로 접속 날짜가 없거나 도입 때부터 접속이 없던 사람도 포함 |
| 4 | `OBSERVING` | 그 밖의 경우 | 공급은 정상이나 확인된 미접속이 아직 14일 미만. 접속이 없으면 관측이 14일을 채운 뒤 `INACTIVE_CONFIRMED`가 됨 |

**진행 중 승계의 복귀 취소 판정.** 위 상태(최근 14일 기준)와 별개로, **개시 이후 한 번이라도 접속했는지**로 정한다. `triggeredDate`는 `triggered_at`을 접속 날짜와 같은 시간대의 날짜로 바꾼 값이다. 새로 저장하는 값은 없다. 아래 중 하나라도 해당하면 취소한다.

| 조건 | 이유 |
|---|---|
| `last_active_date >= triggeredDate` | 개시 이후 접속했다. 그 뒤 다시 14일 넘게 미접속이어도 취소한다. 개시 당일은 확정 직전 조회까지 접속이 없었던 날이므로, 그날의 접속은 개시 뒤 접속이다 |
| `observation_started_date >= triggeredDate` | 개시 이후 관측 공백이 있어 접속이 없었다고 확인할 수 없다 |
| `currentDate - triggeredDate > 90` | 개시 이후의 접속 날짜가 90일 삭제됐을 수 있어 확인할 수 없다. 90일까지는 개시 이후 접속 날짜가 남아 있으므로 `NULL`이면 개시 이후 접속이 없는 것이다 |

- 취소된 승계는 이어 가지 않는다. 운영자가 계속 미접속이면 재개시 대기(`CM03-D04`)가 끝난 뒤 새 승계로 처음부터 시작하므로 영구 정지하지 않는다.

§4.3의 1·2를 통과한 공간의 판정은 다음과 같다. 진행 중 선출 열은 복귀 취소 판정을 통과한 경우에만 적용한다. 교체 방향의 전이는 §4.3의 5를 거쳐야 확정된다.

| `OWNER` | 활성 `ADMIN` 전체 | 새 승계 | 진행 중 선출 |
|---|---|---|---|
| `ACTIVE` | 무관 | 개시하지 않음 | 복귀 취소 판정으로 이미 `CANCELLED_OWNER_RETURNED` |
| `UNCONFIRMED` | 무관 | 안전 정지 + 운영 경보 | 안전 정지 + 운영 경보 |
| `OBSERVING` | 무관 | 관측 기간이 찰 때까지 대기 | 관측 기간이 찰 때까지 대기 |
| `INACTIVE_CONFIRMED` | `UNCONFIRMED`가 1명 이상 | 안전 정지 + 운영 경보 | 안전 정지 + 운영 경보 |
| `INACTIVE_CONFIRMED` | `UNCONFIRMED` 없음, `ACTIVE` 1명 이상 | `ACTIVE`인 `ADMIN` 중에서 `AUTO_SUCCEEDED`(§1.3 우선순위) | 다음 단계 진행 |
| `INACTIVE_CONFIRMED` | `UNCONFIRMED`·`ACTIVE` 없음, `OBSERVING` 1명 이상 | 관측 기간이 찰 때까지 대기 | 다음 단계 진행 |
| `INACTIVE_CONFIRMED` | 전원 `INACTIVE_CONFIRMED` 또는 `ADMIN` 없음 | `VACANCY_GRACE` 개시 | 다음 단계 진행 |

- **적격 `ADMIN`은 `ACTIVE`인 `ADMIN`뿐이다.** `INACTIVE_CONFIRMED`인 `ADMIN`은 후보에서만 제외되고 공간의 승계를 막지 않는다.
- `confirmedInactiveDays`와 `inactiveSince`는 판정에만 쓰고 저장하거나 내보내지 않는다(§1.5).

### 4.5 판정 예시 (`currentDate` = 2027-06-30, 공급 정상 시 관측 완료일 = 2027-06-29)

| 경우 | 입력 | 판정 | 결과 |
|---|---|---|---|
| 운영자만 미접속 | `OWNER` 접속일 06-15, `ADMIN` 접속일 06-28, 관측 시작 01-01 | `INACTIVE_CONFIRMED`(14일) / `ACTIVE` | 확정 직전 조회에도 접속이 없으면 `AUTO_SUCCEEDED` |
| 관측이 하루 모자람 | `OWNER` 접속일 06-16, 나머지는 위와 같음 | `OWNER`가 `OBSERVING`(13일) | 대기. 다음 날 다시 판정 |
| 오늘 다른 서비스에 접속 | `OWNER` 접속일 06-15로 저장돼 있으나 06-30에 다른 서비스 접속 | 확정 직전 조회에서 접속일 06-30, `ACTIVE` | 개시하지 않음. 진행 중 선출이면 취소 |
| 투표 중 복귀 후 배치 장기 중단 | 06-05 개시, `OWNER`가 06-15에 접속한 뒤 다시 미접속, 배치는 06-15부터 멈췄다가 06-30 재개 | `OWNER`는 `INACTIVE_CONFIRMED`(14일)이지만 접속일 06-15가 개시일 이후 | `CANCELLED_OWNER_RETURNED`. 이 승계로 교체하지 않음 |
| 개시 당일 복귀 | 06-20 개시, `OWNER` 접속일 06-20 | 접속일이 개시일과 같음 | `CANCELLED_OWNER_RETURNED` |
| 배치가 90일 넘게 중단 | 03-31 개시, `OWNER` 접속일 `NULL` | 개시 후 91일이라 복귀 여부를 확인할 수 없음 | `CANCELLED_OWNER_RETURNED`. 계속 미접속이면 대기 뒤 새 승계 개시 |
| 운영자·부운영자 모두 90일 초과 미접속 | 둘 다 접속일 `NULL`(삭제됨), 관측 시작 01-01, 공급 확인일 06-29 | 둘 다 `INACTIVE_CONFIRMED` | `VACANCY_GRACE` 개시 |
| 도입 때부터 접속 없음 | 둘 다 접속일 `NULL`, 도입·관측 시작 06-10 | 06-24까지 `OBSERVING`, 06-25부터 `INACTIVE_CONFIRMED`(관측 완료일 06-24) | 06-24까지 대기, 06-25 `VACANCY_GRACE` 개시 |
| 공급 중단 | `last_observed_date` 06-25에서 멈춤 | 워터마크 조건 위반 | 전체 안전 정지 + 운영 경보 |
| 일부 대상만 누락 | 워터마크 정상, `OWNER` 14일 이상 미접속 확인, `ADMIN` 1명의 접속일 `NULL`·공급 확인일 06-20 | `ADMIN`이 `UNCONFIRMED` | 해당 공간만 안전 정지 + 운영 경보 |
| 복구 직후, 재동기화 전 | 동기화는 재개됐으나 `resync_required = true` | §4.3의 2 위반 | 전체 안전 정지 |
| 복구 직후, 기록 공백 있음 | 재동기화 완료, 공백 때문에 관측 시작일이 06-28로 늦춰짐, `OWNER` 접속일 06-10 | `OWNER`가 `OBSERVING`(1일) | 07-13부터 `INACTIVE_CONFIRMED` 가능 |
| 새로 부운영자가 된 사람 | `OWNER` 14일 이상 미접속 확인, 다른 `ADMIN` 없음, 새 `ADMIN`의 접속일 `NULL`·관측 시작 06-29 | 등록 후 첫 공급 확인 전 `UNCONFIRMED`, 이후 `OBSERVING` | 대기. 접속하면 `ACTIVE`가 되어 `AUTO_SUCCEEDED`, 접속이 없으면 07-14 `VACANCY_GRACE` 개시 |
| 재임명 뒤 이전 회차의 늦은 응답 | 현재 `appointment_no` 42, 늦은 응답의 `appointmentNo` 17·관측 시작 01-01 | 회차가 달라 응답을 버림 | 새 회차에서 14일을 관측할 때까지 `UNCONFIRMED` 또는 `OBSERVING` |

---

## 5. 동시 요청·경합 및 재시도·중복 처리

모든 공간 단위 상태 전이는 `SpaceStore.kt:39-45`의 `SELECT space_id FROM community_space WHERE space_id = :id FOR NO KEY UPDATE`로 공간 단위 직렬화하고, 스케줄러 다중 인스턴스는 `FOR NO KEY UPDATE SKIP LOCKED`(`SpaceStore.kt:190-206`)을 사용한다.

| 경합 시나리오 | 직렬화·판정 규칙 | 기대 결과 |
|---|---|---|
| **공급 지연·노후 날짜·재동기화 미완료·대상자 미확인 중 승계 배치 실행** | 배치 시작 및 `spaces.lock(spaceId)` 안에서 `liveness_feed_watermark`(`last_synced_at`·`last_observed_date`·`resync_required`)와 대상자별 상태(§4.4)를 다시 판정 | 워터마크·재동기화 조건 미충족이면 전체, 대상자 `UNCONFIRMED`면 해당 공간의 승계 개시·단계 전환·확정을 안전 정지 + 운영 경보 |
| **승계 배치 직전·중 운영자 복귀** | 확정 직전 조회(§4.3의 5) 후 `spaces.lock(spaceId)` 안에서 `space_manager_liveness`를 다시 읽어 재판정 | 커밋 전 `currentDate - last_active_date < 14`이면 승계를 개시하지 않음. 진행 중 선출은 복귀 취소 판정(§4.4)에 해당하면 `CANCELLED_OWNER_RETURNED`. 이미 `AUTO_SUCCEEDED`·`ELECTED` 커밋 후 복귀면 되돌리지 않음 |
| **선출 7+3+3 중 운영자의 수동 `OWNER` 이전** | `MembershipService.changeRole`이 `spaces.lock(spaceId)` 안에서 진행 중 승계 레코드 확인 | 수동 이전(이전 `OWNER`→`ADMIN` 유지)과 같은 트랜잭션에서 진행 중 선출을 `CANCELLED_OWNER_RETURNED`로 종결 |
| **자동 승계 직전 부운영자 탈퇴·강등·추방** | `spaces.lock(spaceId)` 안에서 `ended_at IS NULL AND role = 'ADMIN'` 및 `space_manager_liveness` 재조회 | 해당 부운영자 제외, 남은 `ADMIN`으로 §4.4를 다시 판정해 다음 적격 `ADMIN` 선택, 대기·정지, 또는 `VACANCY_GRACE` 진입 |
| **선출 후보자 탈퇴·추방** | `MembershipService.remove`·추방 집행이 `spaces.lock(spaceId)` 안에서 후보 상태 갱신 | 후보 무효화(`WITHDRAWN_MEMBERSHIP_ENDED`). `VOTING` 중 남은 유효 후보가 0명이면 `EXPIRED_NO_SUCCESSOR` |
| **마감 직전 후보 등록·투표 (`now == endsAt`)** | `spaces.lock(spaceId)` 후 서버 시각 `currentTime() < endsAt` 검사 | `now < endsAt`만 수용, `now >= endsAt`이면 스케줄러 정산 전이라도 `409 COMMUNITY_VOTING_CLOSED` / `COMMUNITY_SUCCESSION_PHASE_CLOSED` |
| **투표 직전·중 탈퇴·추방 또는 개설 후 신규 가입** | `spaces.lock(spaceId)` 후 `memberships.find(spaceId, userId)` 및 `joined_at <= proposal.openedAt` 재확인(`D-V41-131`) | 탈퇴·추방 완료 후 투표는 `404 COMMUNITY_SPACE_NOT_FOUND`, `openedAt` 이후 신규 가입자는 `403 COMMUNITY_PERMISSION_DENIED`. 투표 커밋 후 탈퇴·추방은 `CM03-D07`(권장: 기투표 유지) |
| **공간 종료(`CLOSED`)와 승계·투표 경합** | `SpaceService.changeStatus`·`AdminOperations.change`가 `spaces.lock(spaceId)` 안에서 진행 중 승계·안건 일괄 정리 | 종료 트랜잭션 안에서 진행 중 승계·안건을 모두 `CANCELLED_SPACE_CLOSED`로 원자적 종결 |
| **중복 HTTP 요청·재시도** | 쓰기 경로에 `Idempotency-Key`(UUIDv7, `Idempotency.kt` 동일) 필수 + DB `UNIQUE(proposal_id, user_id)` / `UNIQUE(succession_id, user_id)` + `space_succession_one_active_idx` | 동일 키+동일 본문은 최초 응답 재현, 동일 키+다른 본문은 `422 IDEMPOTENCY_KEY_MISMATCH`, 다른 키 중복은 `409 COMMUNITY_ALREADY_VOTED` / `COMMUNITY_ALREADY_CANDIDATE` |
| **스케줄러 중복 실행·재시도** | `FOR NO KEY UPDATE SKIP LOCKED` + 상태 조건부 `WHERE status = :expected` + 단일 트랜잭션 Outbox(`V2__community_outbox.sql`) | 중복 단계 전이·중복 이벤트 발행 불가 |
