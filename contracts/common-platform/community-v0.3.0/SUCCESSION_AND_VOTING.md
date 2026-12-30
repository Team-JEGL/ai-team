# 운영자 승계·선출 및 일반 안건 투표 (`community-v0.3.0`, DL-CM01)

근거: `Duet-D22`(14일 미접속 자동 승계·선출 7+3+3일), `D-V41-129`(운영자·부운영자 마지막 접속 날짜 1개 저장, `D-V41-70` 한정 예외), `D-V41-130`(자동 교체된 이전 운영자 `MEMBER` 강등 확정, 수동 이전 유지, 선출 교체 시 이전 운영자 역할은 **확인 중**), `Duet-D24`·`DC-06`·`D-V41-72`·`D-V41-131`(일반 안건 투표 정족수 30%, 최근 30일 모임 내 활동 구성원 분모, 개설 시점 재적자 전원 투표 및 정족수 포함), `D-V41-17`·`D-V41-93`, `D-V41-124`(접속 기록 90일 삭제).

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
| `AUTO_SUCCEEDED` | 종결 | 공급 최신성 정상 + 운영자 14일 미접속 확인 시 **적격 `ADMIN` 존재** → 단일 트랜잭션 즉시 승계 | 없음(종결) |
| `VACANCY_GRACE` | 진행 중(공백 7일) | 공급 최신성 정상 + 운영자 14일 미접속 확인 시 **적격 `ADMIN` 부재** → 7일 유예 개시 | `CANDIDACY`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `CANDIDACY` | 진행 중(후보 3일) | `VACANCY_GRACE` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 운영자 미복귀 | `VOTING`, `EXPIRED_NO_SUCCESSOR`(후보 0명), `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `VOTING` | 진행 중(투표 3일) | `CANDIDACY` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 유효 후보 1명 이상 | `ELECTED`, `EXPIRED_NO_SUCCESSOR`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `ELECTED` | 종결 | `VOTING` 만료(`now >= phaseEndsAt`), 공급 최신성 정상, 당선자 확정 및 단일 트랜잭션 승계 | 없음(종결) |
| `CANCELLED_OWNER_RETURNED` | 종결 | 비종결 단계(`VACANCY_GRACE`·`CANDIDACY`·`VOTING`) 중 기존 `OWNER` 복귀 또는 수동 `OWNER` 이전 | 없음(종결) |
| `CANCELLED_SPACE_CLOSED` | 종결 | 비종결 단계 중 공간 `CLOSED`·`ARCHIVED` 전이 | 없음(종결) |
| `EXPIRED_NO_SUCCESSOR` | 종결 | 후보 0명·유효 후보 전원 이탈·투표 0표 (`CM03-D04`) | 없음(종결; 공간 자동 종료 금지) |

**금지 전이:**
- 종결 상태(`AUTO_SUCCEEDED`, `ELECTED`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED`, `EXPIRED_NO_SUCCESSOR`)에서 어떤 상태로도 되돌아가거나 재개할 수 없다.
- 특히 `AUTO_SUCCEEDED` 또는 `ELECTED` 커밋 이후 기존 `OWNER`가 복귀해도 승계를 자동 롤백하지 않는다.

### 1.3 자동 승계·선출 세부 규칙
- **단일 트랜잭션 역할 이전 (v0.2.0 호환, `D-V41-130`):** `AUTO_SUCCEEDED`·`ELECTED` 확정 시 `spaces.lock(spaceId)` 안에서 `MembershipService.kt:69-78`과 동일한 순서(① 기존 `OWNER` → **`MEMBER`** 강등 → ② `community_space.owner_id` 갱신 → ③ 신규 `OWNER` 승격)를 수행해 `V1__spaces.sql:51-52`의 `space_membership_single_owner_idx`를 위반하지 않는다.
  - **이전 운영자 역할 (`D-V41-130`):** **[사용자 결정]** 자동 승계로 교체된 이전 운영자는 항상 **`MEMBER`**로 강등하며(새 운영자가 필요 시 다시 `ADMIN` 임명 가능), 기존 수동 `OWNER` 이전(`MembershipService.kt:75`, `ADMIN` 강등)은 그대로 유지한다. **[설계 해석 — 확인 중]** 선출 승계(`ELECTED`)로 교체된 이전 운영자도 `MEMBER`로 두는 안을 계약 초안에 적용했으나 사용자 답변 전까지 **확인 중**으로 표시한다(선출 PR 5 착수 전 확정).
  - 실행자(`changedBy`): `ActorContext{principal: SYSTEM, executedBy: SYSTEM, authority: null}` (`community.membership.role-changed.v1` 스키마에 이미 허용됨).
  - 발행 이벤트(동일 Outbox 트랜잭션, `correlationid` 공유): `community.membership.role-changed.v1` 2건(강등 → 승격 순) + `community.space.succession-changed.v1` 1건.
- **선출 공백 중 `owner_id` 유지 (`계약 제안`, `CM03-D01`):** `VACANCY_GRACE`·`CANDIDACY`·`VOTING` 동안 `community_space.owner_id`와 기존 `OWNER` 멤버십 행은 유지해 `V1__spaces.sql:7`(`owner_id NOT NULL`)·`SpaceStore.kt:212`·`ROLES.md` 1인 OWNER 불변식을 보존한다.
- **다수 부운영자 우선순위 (`계약 제안`, `CM03-D02`):** 최근 14일 내 접속한 `ADMIN` 중 가장 먼저 `ADMIN`이 된 구성원(동일 시 `joined_at` 오름차순, `user_id` 오름차순). 적격 `ADMIN`이 없으면 `VACANCY_GRACE`로 진입한다.
- **후보 0명·동률·재개시 대기 (`계약 제안`, `CM03-D04`):** 후보 0명 또는 투표 0표 시 `EXPIRED_NO_SUCCESSOR`(공간 자동 종료 금지). 종결 뒤 `community.succession.retry-cooldown-days`(계약 제안 기본 `14`일) 동안은 동일 공간에 새 선출을 자동 재개시하지 않는다(즉시 재개시 루프 방지). 최다 득표 동률은 후보 중 모임 최장기 재적자(`joined_at` 오름차순, `user_id` 오름차순) 당선.
- **후보 등록·목록 조회·투표 자격:** `CANDIDACY`·`VOTING` 시점에 해당 공간의 현재 재적 구성원(`ended_at IS NULL`, 기존 비활동 `OWNER` 본인 제외). 투표자는 `GET /api/v1/spaces/{spaceId}/succession/candidates`(`listSuccessionCandidates`)로 활성 후보 목록을 조회하고 1인 1표로 투표한다. 본인 후보 철회 가능(`DELETE .../candidates/me`).

### 1.4 운영자의 계정 탈퇴·플랫폼 정지·확정 추방 기본 동작 (`CM03-D13`)
현행 코드는 `OWNER`의 자진 탈퇴(`MembershipService.kt:106`)와 내보내기(`ROLES.md:52`)를 금지하여 공간당 1명의 `OWNER`를 유지한다.
- 운영자 계정의 **탈퇴(`Q-14`)·플랫폼 정지(`Q-11`)·확정 추방(Wave 3 `DL-D01a`·`DL-D01b`)**이 발생하더라도 **`community-service`는 운영자를 자동으로 제거하거나 운영자 없는 모임을 만들지 않는다.**
- 기본 동작은 **자동 처리 중단(집행 보류) + 플랫폼 관리자 알림 기록**이며, 운영자 계정이 실제로 종료·정지·추방될 때의 자동 승계·위임 상세 절차는 해당 기능 착수 전 `CM03-D13`에서 확정한다.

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
  - 14일 미접속 판정의 일 단위 날짜(`lastActiveDate`) 기준 시간대는 `CM03-D11`에서 선택한다(권장: `Asia/Seoul` 일 경계, 저장은 `YYYY-MM-DD`, 판정은 `currentDate - lastActiveDate >= 14`).

---

## 4. 접속 날짜 수신 경로, 개인정보 최소화 및 공급 장애 안전 정지 (`D-V41-129`, `D-V41-124`)

### 4.1 `D-V41-70`과의 관계 (`D-V41-129` 한정 예외) 및 수집 시작 선행 조건
- `D-V41-70`은 접속·활동 통계에 대해 실시간 상태(TTL)와 **동의한** 일별 합계만 저장하도록 제한하며, `D-V41-124`도 이 저장 시작 조건을 바꾸지 않는다.
- **`D-V41-129`(2026-12-30 확정)**는 `Duet-D22` 자동 승계와 적격 부운영자 판정이 실제로 동작하도록 **`D-V41-70`에 한정 예외**를 둔다:
  - **저장 대상 (`OWNER`·`ADMIN` 한정):** 활성 비-GLOBAL·비공식 공간의 **운영자(`OWNER`)와 부운영자(`ADMIN`)**만 대상이다. **일반 `MEMBER`나 전체 계정의 접속 날짜 저장, 이벤트 이력 보관은 `D-V41-129` 범위 밖이므로 하지 않는다.**
  - **저장 항목:** 대상자당 **마지막 접속 날짜 1개(`YYYY-MM-DD`)**만 별도 동의 없이 저장하고 서비스 안내문에 고지한다.
  - **금지 항목:** 시각(시·분·초), IP 주소, User-Agent, 기기/OS, 세션 ID(`sid`), 원 세션 목록, 페이지 URL·입력 내용, 날짜 이력(append 로그)은 일절 수집·저장하지 않는다.
  - **수집 시작 선행 조건:** 접속 날짜 저장(PR 2)은 **① 서비스 안내문 고지 완료**와 **② 수집 제어 flag(`community.governance.liveness-collection`, 기본 `false`) 활성화**가 선행되기 전에는 시작하지 않는다.

### 4.2 최소 저장 구조, `auth-service` 대상자 한정 공급 및 90일 삭제 (`D-V41-124`)
- 논리 테이블: `space_manager_liveness(user_id UUID PRIMARY KEY, last_active_date DATE NOT NULL, last_verified_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL)`
  - `OWNER` 또는 `ADMIN` 역할을 가진 사용자당 **1행 덮어쓰기**만 허용한다(`GREATEST(last_active_date, :incomingDate)`로 순서 역전 방어). `last_verified_at`은 공급 동기화 또는 직접 요청으로 해당 대상자의 최신 상태가 확인된 서버 시각(접속 시각 아님)이다.
  - `community-service` 자체 인증 요청 처리 시 호출자가 어떤 공간의 `OWNER` 또는 `ADMIN`이면 즉시 `last_active_date = today`, `last_verified_at = now`로 갱신한다(운영자 복귀 및 부운영자 활성 즉시 반영).
  - `D-V41-124` 준수: `last_active_date`가 **90일을 초과**하거나, 사용자가 더 이상 어떤 공간의 `OWNER`·`ADMIN`도 아니면 해당 행을 삭제한다.
- **`auth-service` 선행 작업 범위 (`OWNER`·`ADMIN` 한정, `CM03-D01` 선행 설계 항목):**
  - 현행 `auth-service` `oauth/LoginSessions.kt:185-189`는 활성 비폐기 세션만 집계해 만료·폐기 세션이 누락되며 타 서비스 조회 API가 없다.
  - `auth-service` 선행 작업 역시 **`D-V41-129`에 따라 운영자(`OWNER`)·부운영자(`ADMIN`)만 보관·전달**해야 하며, **전체 계정의 접속 날짜 저장이나 접속 이벤트 이력은 만들지 않는다**(전체 계정 저장이 필요하면 별도 사용자 결정이 필요).
  - `auth-service`가 어떤 계정이 `OWNER`·`ADMIN`인지 알게 되는 경로(역할 부여 시 등록, 역할 해제·모임 종료 시 즉시 삭제 포함 — 예: 기존 `community.membership.role-changed.v1`·`member-left.v1`·`space.status-changed.v1` 기반 동기화 vs `community-service`의 대상자 명단 동기화 API)는 PR 2 착수 전 `CM03-D01` 선행 설계 항목으로 확정한다.

### 4.3 공급 중단·노후 데이터 감지 및 안전 정지 (Fail-Closed 필수 불변식)
되돌릴 수 없는 운영자 교체(`AUTO_SUCCEEDED`·`ELECTED`)가 공급 장애·부분 누락·노후 데이터로 오동작하지 않도록 아래 **4중 안전 정지 규칙**을 필수 불변식으로 둔다.

1. **공급 워터마크 최신성(`last_synced_at` + `last_observed_date` 함께 판정):**
   - `liveness_feed_watermark(source_id TEXT PRIMARY KEY, last_synced_at TIMESTAMPTZ NOT NULL, last_observed_date DATE NOT NULL, resync_required BOOLEAN NOT NULL, resync_completed_through_date DATE)`를 유지한다.
   - 승계·선출 배치는 매 실행 시작 시 **두 조건을 모두** 검사한다:
     - `now - last_synced_at <= community.succession.liveness-freshness-max-lag` (계약 제안 기본 `PT24H`, `CM03-D01`)
     - `currentDate - last_observed_date <= maxLagDays` (동기화가 성공했더라도 관측된 날짜 자체가 오래된 경우를 차단)
   - 워터마크가 없거나 위 조건 중 하나라도 어긋나면 **새 승계·선출 개시, 부운영자 자동 승계 확정, 진행 중 선출의 다음 단계 전환·당선 확정을 전부 정지(스킵)**하고 운영 경보를 발생시킨다.
2. **장애 복구 뒤 누락 기간 재동기화 완료 전 정지:**
   - 공급 지연·중단이 한 번 감지되면 워터마크에 `resync_required = true`를 기록한다.
   - 공급이 복구된 뒤에도 **누락된 기간의 재동기화가 끝날 때까지(`resync_required == false` AND `resync_completed_through_date >= currentDate - 1d`) 승계를 개시·진행·확정하지 않고 멈춘다.** (장애 복구 직후 빠진 기간을 채우기 전에 오래된 날짜로 오승계하는 것을 원천 차단.)
3. **대상자별 마지막 확인 시각(`last_verified_at`) 검사 및 행 부재·90일 삭제 뒤 판정:**
   - 공급 워터마크가 정상이어도 해당 `OWNER`의 `space_manager_liveness` 행이 없거나(초기 배포 미수집, 공급 누락, 또는 `D-V41-124` 90일 경과 삭제 뒤), **`now - last_verified_at > liveness-freshness-max-lag`**이면(동기화에서 해당 대상자가 누락되어 오래 확인되지 않음) **"14일 미접속"으로 간주하지 않는다.**
   - 행 부재 또는 대상자별 확인 지연은 언제나 **안전 정지(승계 개시·진행 금지) + 운영 경보**로 처리한다. 90일 삭제는 정상 운영이라면 14일 시점에 이미 승계·선출이 처리된 뒤에만 일어나며, 장애로 90일 넘게 방치되어 삭제된 경우에도 행 부재를 근거로 자동 교체하지 않고 운영 확인 대상으로 올린다.
4. **부운영자(`ADMIN`) 대상자별 확인 및 행 부재 판정:**
   - 공급 워터마크와 재동기화 상태가 모두 정상일 때, `ADMIN`의 `last_verified_at`이 `maxLag` 이내이고 `currentDate - last_active_date < 14`인 경우에만 적격 부운영자로 인정한다.
   - 활성 `ADMIN`의 행이 없거나 `now - last_verified_at > maxLag`이면 미접속 부운영자로 단정해 선출(`VACANCY_GRACE`)로 넘기지 않고 **해당 공간 승계를 안전 정지 + 운영 경보**한다. 확인이 정상이고 `currentDate - last_active_date >= 14`인 `ADMIN`만 적격 후보에서 제외한다.

---

## 5. 동시 요청·경합 및 재시도·중복 처리

모든 공간 단위 상태 전이는 `SpaceStore.kt:39-45`의 `SELECT space_id FROM community_space WHERE space_id = :id FOR NO KEY UPDATE`로 공간 단위 직렬화하고, 스케줄러 다중 인스턴스는 `FOR NO KEY UPDATE SKIP LOCKED`(`SpaceStore.kt:190-206`)을 사용한다.

| 경합 시나리오 | 직렬화·판정 규칙 | 기대 결과 |
|---|---|---|
| **공급 지연·노후 날짜·재동기화 미완료·대상자 미확인 중 승계 배치 실행** | 배치 시작 및 `spaces.lock(spaceId)` 안에서 `liveness_feed_watermark`(`last_synced_at`·`last_observed_date`·`resync_required`)와 대상자별 `space_manager_liveness` 존재·`last_verified_at` 재확인 | 하나라도 미충족이면 승계 개시·단계 전환·확정 전부 안전 정지 + 운영 경보 |
| **승계 배치 직전·중 운영자 복귀** | `spaces.lock(spaceId)` 획득 후 `space_manager_liveness.last_active_date` 재조회 | 커밋 전 `today - last_active_date < 14`이면 승계 개시 취소(진행 중 선출이면 `CANCELLED_OWNER_RETURNED`). 이미 `AUTO_SUCCEEDED`·`ELECTED` 커밋 후 복귀면 되돌리지 않음 |
| **선출 7+3+3 중 운영자의 수동 `OWNER` 이전** | `MembershipService.changeRole`이 `spaces.lock(spaceId)` 안에서 진행 중 승계 레코드 확인 | 수동 이전(이전 `OWNER`→`ADMIN` 유지)과 같은 트랜잭션에서 진행 중 선출을 `CANCELLED_OWNER_RETURNED`로 종결 |
| **자동 승계 직전 부운영자 탈퇴·강등·추방** | `spaces.lock(spaceId)` 안에서 `ended_at IS NULL AND role = 'ADMIN'` 및 `space_manager_liveness` 재조회 | 해당 부운영자 제외, 다음 적격 `ADMIN` 선택 또는 부재 시 `VACANCY_GRACE` 진입 |
| **선출 후보자 탈퇴·추방** | `MembershipService.remove`·추방 집행이 `spaces.lock(spaceId)` 안에서 후보 상태 갱신 | 후보 무효화(`WITHDRAWN_MEMBERSHIP_ENDED`). `VOTING` 중 남은 유효 후보가 0명이면 `EXPIRED_NO_SUCCESSOR` |
| **마감 직전 후보 등록·투표 (`now == endsAt`)** | `spaces.lock(spaceId)` 후 서버 시각 `currentTime() < endsAt` 검사 | `now < endsAt`만 수용, `now >= endsAt`이면 스케줄러 정산 전이라도 `409 COMMUNITY_VOTING_CLOSED` / `COMMUNITY_SUCCESSION_PHASE_CLOSED` |
| **투표 직전·중 탈퇴·추방 또는 개설 후 신규 가입** | `spaces.lock(spaceId)` 후 `memberships.find(spaceId, userId)` 및 `joined_at <= proposal.openedAt` 재확인(`D-V41-131`) | 탈퇴·추방 완료 후 투표는 `404 COMMUNITY_SPACE_NOT_FOUND`, `openedAt` 이후 신규 가입자는 `403 COMMUNITY_PERMISSION_DENIED`. 투표 커밋 후 탈퇴·추방은 `CM03-D07`(권장: 기투표 유지) |
| **공간 종료(`CLOSED`)와 승계·투표 경합** | `SpaceService.changeStatus`·`AdminOperations.change`가 `spaces.lock(spaceId)` 안에서 진행 중 승계·안건 일괄 정리 | 종료 트랜잭션 안에서 진행 중 승계·안건을 모두 `CANCELLED_SPACE_CLOSED`로 원자적 종결 |
| **중복 HTTP 요청·재시도** | 쓰기 경로에 `Idempotency-Key`(UUIDv7, `Idempotency.kt` 동일) 필수 + DB `UNIQUE(proposal_id, user_id)` / `UNIQUE(succession_id, user_id)` + `space_succession_one_active_idx` | 동일 키+동일 본문은 최초 응답 재현, 동일 키+다른 본문은 `422 IDEMPOTENCY_KEY_MISMATCH`, 다른 키 중복은 `409 COMMUNITY_ALREADY_VOTED` / `COMMUNITY_ALREADY_CANDIDATE` |
| **스케줄러 중복 실행·재시도** | `FOR NO KEY UPDATE SKIP LOCKED` + 상태 조건부 `WHERE status = :expected` + 단일 트랜잭션 Outbox(`V2__community_outbox.sql`) | 중복 단계 전이·중복 이벤트 발행 불가 |
