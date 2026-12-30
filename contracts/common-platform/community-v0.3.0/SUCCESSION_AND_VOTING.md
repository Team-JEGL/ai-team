# 운영자 승계·선출 및 일반 안건 투표 (`community-v0.3.0`, DL-CM01)

근거: `Duet-D22`(14일 미접속 자동 승계·선출 7+3+3일), `Duet-D24`·`DC-06`·`D-V41-72`(일반 안건 투표 정족수 30%·추방 배심 분리), `D-V41-17`·`D-V41-93`(SpaceRole·OWNER 1명 불변식), `D-V41-70`·`D-V41-124`(접속 기록 최소 수집·90일 보관 상한).

> 결정 근거가 없는 산식·우선순위·관측 창은 모두 **`계약 제안`**으로 표기하며 [DECISIONS_PENDING.md](DECISIONS_PENDING.md) §2~§3에서 확정 전까지 고정하지 않는다.

---

## 1. 운영자 14일 미접속 자동 승계와 선출(7+3+3일) (`Duet-D22`)

### 1.1 적용 대상과 제외 대상
- **적용 대상:** 상태가 `ACTIVE`인 `CREW`·`CHANNEL`·`TEAM` 중 일반 사용자 소유 공간(현재 1차 구현 기준 부모가 `GLOBAL`인 `ACTIVE` `CREW`).
- **제외 대상:** `GLOBAL` 공간, AI 공식 모임 3종(`official-space-policy.v1`의 `successionEligible: false`), `DRAFT`·`SCHEDULED`·`CLOSED`·`ARCHIVED` 공간.

### 1.2 상태 전이 (`SuccessionStatus`)

| 상태 | 성격 | 진입 조건 | 허용 다음 상태 |
|---|---|---|---|
| `AUTO_SUCCEEDED` | 종결 | 운영자 14일 미접속 감지 시 **적격 `ADMIN` 존재** → 단일 트랜잭션 즉시 승계 | 없음(종결) |
| `VACANCY_GRACE` | 진행 중(공백 7일) | 운영자 14일 미접속 감지 시 **적격 `ADMIN` 부재** → 7일 유예 개시 | `CANDIDACY`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `CANDIDACY` | 진행 중(후보 3일) | `VACANCY_GRACE` 만료(`now >= phaseEndsAt`), 운영자 미복귀 | `VOTING`, `EXPIRED_NO_SUCCESSOR`(후보 0명), `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `VOTING` | 진행 중(투표 3일) | `CANDIDACY` 만료(`now >= phaseEndsAt`), 유효 후보 1명 이상 | `ELECTED`, `EXPIRED_NO_SUCCESSOR`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED` |
| `ELECTED` | 종결 | `VOTING` 만료(`now >= phaseEndsAt`), 당선자 확정 및 단일 트랜잭션 승계 | 없음(종결) |
| `CANCELLED_OWNER_RETURNED` | 종결 | 비종결 단계(`VACANCY_GRACE`·`CANDIDACY`·`VOTING`) 중 기존 `OWNER` 복귀 또는 수동 `OWNER` 이전 | 없음(종결) |
| `CANCELLED_SPACE_CLOSED` | 종결 | 비종결 단계 중 공간 `CLOSED`·`ARCHIVED` 전이 | 없음(종결) |
| `EXPIRED_NO_SUCCESSOR` | 종결 | 후보 0명·유효 후보 전원 이탈·선출 불성립 (`CM03-D04`) | 없음(종결; 공간 자동 종료 금지) |

**금지 전이:**
- 종결 상태(`AUTO_SUCCEEDED`, `ELECTED`, `CANCELLED_OWNER_RETURNED`, `CANCELLED_SPACE_CLOSED`, `EXPIRED_NO_SUCCESSOR`)에서 어떤 상태로도 되돌아가거나 재개할 수 없다.
- 특히 `AUTO_SUCCEEDED` 또는 `ELECTED` 커밋 이후 기존 `OWNER`가 복귀해도 승계를 자동 롤백하지 않는다.

### 1.3 자동 승계·선출 세부 규칙 (`계약 제안` 포함)
- **단일 트랜잭션 역할 이전 (v0.2.0 호환):** `AUTO_SUCCEEDED`·`ELECTED` 확정 시 `spaces.lock(spaceId)` 안에서 `MembershipService.kt:69-78`과 동일한 순서(① 기존 `OWNER` 강등 → ② `community_space.owner_id` 갱신 → ③ 신규 `OWNER` 승격)를 수행해 `V1__spaces.sql:51-52`의 `space_membership_single_owner_idx`를 위반하지 않는다.
  - 실행자(`changedBy`): `ActorContext{principal: SYSTEM, executedBy: SYSTEM, authority: null}` (`community.membership.role-changed.v1` 스키마에 이미 허용됨).
  - 발행 이벤트(동일 Outbox 트랜잭션, `correlationid` 공유): `community.membership.role-changed.v1` 2건(강등 → 승격 순) + `community.space.succession-changed.v1` 1건.
- **선출 공백 중 `owner_id` 유지 (`계약 제안`, `CM03-D01`):** `VACANCY_GRACE`·`CANDIDACY`·`VOTING` 동안 `community_space.owner_id`와 기존 `OWNER` 멤버십 행은 유지해 `V1__spaces.sql:7`(`owner_id NOT NULL`)·`SpaceStore.kt:212`·`ROLES.md` 1인 OWNER 불변식을 보존한다.
- **다수 부운영자 우선순위 (`계약 제안`, `CM03-D02`):** 최근 14일 내 활성인 `ADMIN` 중 가장 먼저 `ADMIN`이 된 구성원(동일 시 `joined_at` 오름차순, `user_id` 오름차순). 활성 `ADMIN`이 없으면 적격 부운영자 부재로 보고 `VACANCY_GRACE`로 진입한다.
- **기존 `OWNER` 승계 후 역할 (`계약 제안`, `CM03-D03`):** `MEMBER` 강등 권장(대안: 수동 `transferOwnership`과 같은 `ADMIN`).
- **후보 0명·단독 후보·동률 처리 (`계약 제안`, `CM03-D04`):** 후보 0명 또는 투표 0표 시 `EXPIRED_NO_SUCCESSOR`(공간 자동 종료 금지, 운영 알림/쿨다운 후 재평가). 최다 득표 동률은 후보 중 모임 최장기 재적자(`joined_at` 오름차순, `user_id` 오름차순) 당선.
- **후보·투표 자격:** `CANDIDACY`·`VOTING` 시점에 해당 공간의 현재 재적 구성원(`ended_at IS NULL`, 기존 비활동 `OWNER` 본인 제외). 1인 1표, 본인 후보 철회 가능(`DELETE .../candidates/me`).

---

## 2. 일반 모임 안건 투표: 정족수 30% 및 활동 구성원 (`Duet-D24`, `DC-06`)

### 2.1 적용 범위 경계 (배심·제재와의 분리)
- **허용 범위(`proposalCategory: GENERAL_AGENDA`):** 일반 모임 운영 안건(규칙·활동·일정 합의 등 모임 자치 의견 수렴).
- **금지 범위(`403 COMMUNITY_PROPOSAL_SCOPE_FORBIDDEN`):**
  - 구성원 추방·제재 안건: `DC-06`·`D-V41-72`·`Duet-D25`에 따라 **7인 무작위 배심**(`deliberation-service`, `DL-D01a`, `예정`) 또는 15명 미만 독립 모임 **운영자 모더레이션**(`moderation-service`, `DL-D01b`, `예정`) 소관이다.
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

### 2.3 활동 구성원 정의 및 정족수 30% 산식 (`계약 제안`)
`Duet-D24`는 정족수 비율 `30%`만 확정했고 활동 구성원 정의·반올림·가결 문턱은 미결이므로 아래 산식은 **`계약 제안`**이다(`CM03-D05`·`CM03-D06`).

1. **활동 구성원(`activeMemberCountSnapshot`, `계약 제안`, `CM03-D05`):**
   - 안건 개설 시각 `openedAt` 시점에 해당 공간의 현재 재적 구성원(`ended_at IS NULL`) 중 직전 `community.voting.active-member-window-days`(제안 기본 `30`일) 이내에 아래 최소 활동 신호 중 하나 이상이 기록된 인원 수로 산정하고 **`openedAt`에 스냅샷 고정**한다.
   - 최소 활동 신호(개인정보 최소화 준수): ① 해당 기간 내 모임 가입 완료(`joined_at >= openedAt - window`), ② 해당 모임의 최근 안건 발의·투표·승계 후보 참여 기록, ③ 향후 연동 `예정`인 해당 모임 활동 이벤트(`social`/`schedule`/`activity`, `예정`) 또는 플랫폼 일 단위 최근 접속일(`lastActiveDate >= openedDate - window`).
   - `activeMemberCountSnapshot == 0`이면 안건 개설을 거부한다(`409 COMMUNITY_NO_ACTIVE_MEMBERS`).
2. **정족수 산식 (`계약 제안`, `CM03-D06`):**
   - `quorumPercent = 30` (설정값 `community.voting.quorum-percent`, 가설 시뮬레이션 값).
   - `quorumRequired = max(1, ceil(activeMemberCountSnapshot * quorumPercent / 100))`
     (정수 연산: `max(1, floor((activeMemberCountSnapshot * quorumPercent + 99) / 100))`).
   - 예시: 활동 구성원 1~3명 → 정족수 1명, 4명 → 2명, 10명 → 3명, 11명 → 4명, 33명 → 10명.
3. **표 선택지와 가결 판정 (`계약 제안`, `CM03-D06`):**
   - 선택지(`BallotChoice`): `APPROVE`, `REJECT`, `ABSTAIN`.
   - `totalBallotsCast = approveCount + rejectCount + abstainCount`.
   - 정족수 충족: `totalBallotsCast >= quorumRequired`.
   - 가결 조건: 정족수 충족 AND `approveCount > rejectCount` (기권은 정족수에는 산입하되 찬반 동률은 부결 `REJECTED`).
   - 투표 시점 유권자 재확인: 안건 개설 시점에 재적 중이었고 투표 시점에도 계속 재적(`ended_at IS NULL`)인 구성원만 투표 가능(`D-V41-72`의 계속 재적 원칙 준용, `CM03-D05`·`CM03-D07`).

---

## 3. 시각·시간대 기준

- **표준 저장·전송 형식:** 모든 API·이벤트·DB 시각은 **UTC `Instant`(`Z`)**이며 PostgreSQL `TIMESTAMPTZ` 정밀도에 맞춰 마이크로초로 절삭한다(`SpaceService.kt:13`). 오프셋 표기(`+09:00` 등)는 계약에서 거부한다.
- **반열린 구간 `[startsAt, endsAt)`:**
  - `now < endsAt`인 요청만 유효하다.
  - `now >= endsAt`이면 스케줄러 정산 전이라도 쓰기 요청을 즉시 거부한다(`409 COMMUNITY_VOTING_CLOSED` 또는 `409 COMMUNITY_SUCCESSION_PHASE_CLOSED`).
- **기간 계산 (`계약 제안`, `CM03-D11`):**
  - 선출 단계(`7일 + 3일 + 3일`), 일반 안건 투표 기간, 추방 재가입 제한(`90일`)은 정확한 UTC `Duration`(`P7D`, `P3D`, `P3D`, `P90D`)으로 `endsAt = startsAt + duration`을 계산한다.
  - 14일 미접속 판정의 일 단위 날짜(`lastActiveDate`) 기준 시간대는 `CM03-D11`에서 선택한다(권장: `Asia/Seoul` 일 경계, 저장·전송은 `YYYY-MM-DD`, 판정은 `currentDate - lastActiveDate >= 14`로 보수적으로 적용해 14일 미만 조기 승계를 막는다).

---

## 4. 접속 시각 수신 경로 및 개인정보 최소화

### 4.1 현행 코드·결정 근거 대조
- `auth-service/LoginSessions.kt:19,185-189`: 활성 비폐기 세션에 한해 `greatest(access_token_issued_at, refresh_token_issued_at)`를 `lastActiveAt`으로 계산하지만, **만료·폐기된 세션은 제외**되고 다른 서비스가 조회할 내부 API나 로그인 Kafka 이벤트가 없다.
- `USER_PRESENCE_AND_HOME_ACTIVITY.md:13-14,56` & `D-V41-70`: "로그인 세션 토큰 발급 시각은 접속/활동 시간으로 사용하지 않는다"(홈 활동 시간 기준), "서버에는 실시간 상태(TTL)와 동의한 일별 합계만 저장, 원 세션 미저장, 일 단위보다 세밀한 영속 접속 시각이나 상세 이력은 결정 전 저장·표시 금지".
- `activity-service/V1__activity.sql:5`: Presence/Usage는 `PB-D-05/06` 미결로 미구현.
- `community-service/V3__admissions.sql:27-29`: `community_profile`은 `user_id` 존재 여부만 보관하며 접속 시각 컬럼이 없다.
- `D-V41-124`: **접속 기록은 90일 뒤 삭제**한다.

### 4.2 개인정보 최소화 원칙 (필수 불변식)
`community-service`는 운영자 14일 미접속 판정과 활동 구성원 집계를 위해 **필요한 최소 정보만** 받는다.

1. **수신·저장 금지 항목:** IP 주소, User-Agent, 기기/OS 정보, 세션 ID(`sid`), 원 세션 목록, 페이지 URL·입력 내용, 초 단위 접속 이력 테이블.
2. **허용 최소 저장 형태 (`계약 제안`):**
   - `space_owner_liveness(user_id UUID PRIMARY KEY, last_active_date DATE NOT NULL, updated_at TIMESTAMPTZ NOT NULL)` — 사용자당 **일 단위 날짜 1행만 덮어쓰기(append 이력 금지)**.
   - 단조 증가(`GREATEST(last_active_date, :incomingDate)`)만 반영해 지연/순서 역전 메시지가 최근 접속을 덮어쓰지 못하게 한다.
   - `D-V41-124` 준수: `last_active_date`가 90일을 초과하거나 해당 사용자가 더 이상 어떤 공간의 `OWNER`도 아닌 상태가 정리 주기에 도달하면 해당 행을 삭제(또는 null 정리)한다.
3. **수신 경로 비교 (`CM03-D01`):**
   - **경로 A (권장, `CM03-D01`):** `auth-service` 또는 `web-bff`가 인증된 사용자 요청/로그인에 대해 **일 1회 중복 제거된 최소 신호(`userId`, `activeDate: YYYY-MM-DD`)**만 제공(내부 일괄 조회 또는 경량 이벤트 — 향후 필요 scope·토픽은 [COMPATIBILITY.md §4](COMPATIBILITY.md#4-향후-필요-scope토픽acl-후보-목록-미생성)에 목록만 기록, 본 PR 미생성) + `community-service` 자체 인증 요청 처리 시 즉시 `last_active_date = today` 갱신(운영자 복귀 즉시 반영).
   - **경로 B (대안):** `activity-service` Presence 일별 합계 마지막 접속 날짜 — `PB-D-05/06` 미결 및 옵트인 미동의 운영자 공백 위험.
   - **경로 C (비권장):** `community-service` 요청 시각만 단독 사용 — 플랫폼을 매일 이용하지만 모임 API를 14일 안 부른 운영자를 오판할 위험.

---

## 5. 동시 요청·경합 및 재시도·중복 처리

모든 공간 단위 상태 전이는 기존 `community-service` 패턴(`SpaceStore.kt:39-45`의 `SELECT space_id FROM community_space WHERE space_id = :id FOR NO KEY UPDATE`)으로 공간 단위 직렬화하고, 스케줄러 다중 인스턴스는 `FOR NO KEY UPDATE SKIP LOCKED`(`SpaceStore.kt:190-206`)을 사용한다.

| 경합 시나리오 | 직렬화·판정 규칙 | 기대 결과 |
|---|---|---|
| **승계 배치 직전·중 운영자 복귀** | 배치 트랜잭션이 `spaces.lock(spaceId)` 획득 후 `space_owner_liveness.last_active_date`를 재조회 | 커밋 전 `today - last_active_date < 14`이면 승계 개시 취소(진행 중 선출이면 `CANCELLED_OWNER_RETURNED`). 이미 `AUTO_SUCCEEDED`·`ELECTED` 커밋 후 복귀면 되돌리지 않음 |
| **선출 7+3+3 중 운영자의 수동 `OWNER` 이전** | `MembershipService.changeRole`이 `spaces.lock(spaceId)` 안에서 진행 중 승계 레코드 확인 | 수동 이전 성공과 같은 트랜잭션에서 진행 중 선출을 `CANCELLED_OWNER_RETURNED`로 종결 |
| **자동 승계 직전 부운영자 탈퇴·강등·추방** | `spaces.lock(spaceId)` 안에서 `ended_at IS NULL AND role = 'ADMIN'` 재조회 | 해당 부운영자 제외, 다음 적격 `ADMIN` 선택 또는 부재 시 `VACANCY_GRACE` 진입 |
| **선출 후보자 탈퇴·추방** | `MembershipService.remove`·추방 집행이 `spaces.lock(spaceId)` 안에서 후보 상태 갱신 | 후보 무효화(`WITHDRAWN_MEMBERSHIP_ENDED`). `VOTING` 중 남은 유효 후보가 0명이면 마감 시(또는 즉시) `EXPIRED_NO_SUCCESSOR` |
| **마감 직전 후보 등록·투표 (`now == endsAt`)** | `spaces.lock(spaceId)` 후 서버 시각 `currentTime() < endsAt` 검사 | `now < endsAt`만 수용, `now >= endsAt`이면 스케줄러 정산 전이라도 `409 COMMUNITY_VOTING_CLOSED` / `COMMUNITY_SUCCESSION_PHASE_CLOSED` |
| **투표 직전·중 탈퇴·추방** | `spaces.lock(spaceId)` 후 `memberships.find(spaceId, userId)` 재확인 | 탈퇴·추방이 먼저 커밋되면 투표는 `404 COMMUNITY_SPACE_NOT_FOUND`(존재 숨김). 투표가 먼저 커밋된 뒤 탈퇴·추방 시 처리는 `CM03-D07`(권장: 기투표 유지) |
| **공간 종료(`CLOSED`)와 승계·투표 경합** | `SpaceService.changeStatus`·`AdminOperations.change`가 `spaces.lock(spaceId)` 안에서 진행 중 승계·안건 일괄 정리 | 종료 트랜잭션 안에서 진행 중 승계·안건을 모두 `CANCELLED_SPACE_CLOSED`로 원자적 종결 |
| **중복 HTTP 요청·재시도** | 쓰기 경로에 `Idempotency-Key`(UUIDv7, `Idempotency.kt` 동일) 필수 + DB `UNIQUE(proposal_id, user_id)` / `UNIQUE(succession_id, user_id)` | 동일 키+동일 본문은 최초 응답 재현, 동일 키+다른 본문은 `422 IDEMPOTENCY_KEY_MISMATCH`, 다른 키로 중복 투표·후보 등록은 `409 COMMUNITY_ALREADY_VOTED` / `COMMUNITY_ALREADY_CANDIDATE` |
| **스케줄러 중복 실행·재시도** | `FOR NO KEY UPDATE SKIP LOCKED` + 상태 조건부 `WHERE status = :expected` + 단일 트랜잭션 Outbox(`V2__community_outbox.sql`) | 중복 단계 전이·중복 이벤트 발행 불가 |
