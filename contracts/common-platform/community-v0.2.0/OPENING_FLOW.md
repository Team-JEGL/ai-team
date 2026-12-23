# 공간 개설 흐름 — 개설권 아이템 포함 (V4.1 §5, §7.3)

원문(V4.1 §5): "개설권 아이템은 Asset 예약→Community 생성 대기→Asset 확정→활성화; 실패 시 예약 해제 또는 보상 처리. 동일 요청 재처리 안전. 개설 완료 후 소유권은 Community 관리."
원문(V4.1 §7.3): "개설 성공 시 소모, 실패 시 보존. … 효과 사용은 서버에서 검증하고 idempotency key로 중복 방지." "실제 권한 부여와 기능 검증은 해당 도메인(Community…) 소유. 아이템이 플랫폼 관리자 권한이나 타인 데이터 접근권을 부여하지 않음."

계약 위치: `requestSpaceOpening`·`getSpaceOpening`(OpenAPI), `SpaceOpening`·`OpeningStatus`·`AssetOutcome`, 이벤트 `community.space.created.v1`·`community.space.status-changed.v1`·`community.space.opening-settled.v1`·`community.membership.member-joined.v1`.
개설 경로별 허용 범위(C1-P05)와 AI 이벤트 개설 승인 범위(C1-P06)는 미결이다(DECISIONS_PENDING 2장).

**단계(D-V41-92).** 1차는 GLOBAL 아래 CREW를 `PERMISSION`으로 여는 행(O1~O3)만 구현한다. 개설권 행(O4~O14)과 CHANNEL·`AI_EVENT` 개설은 2차이며 flag(기본 OFF)로 막는다([PHASES](PHASES.md) 2장). 아래 표와 흐름은 2차 경로까지 담은 v0.1.0 내용을 그대로 둔다.

## 1. 상태 흐름

```mermaid
stateDiagram-v2
  [*] --> REQUESTED: requestSpaceOpening (Idempotency-Key)
  REQUESTED --> ASSET_RESERVED: ENTITLEMENT_ITEM · Asset 예약 성공 (예약 키 = openingId)
  REQUESTED --> SPACE_DRAFTED: PERMISSION · AI_EVENT (Asset 단계 없음)
  ASSET_RESERVED --> SPACE_DRAFTED: 공간 DRAFT 생성 (Community 생성 대기)
  SPACE_DRAFTED --> ASSET_CONFIRMED: ENTITLEMENT_ITEM · Asset 확정(1회 소모)
  ASSET_CONFIRMED --> COMPLETED: 활성화(ACTIVE 또는 SCHEDULED)
  SPACE_DRAFTED --> COMPLETED: PERMISSION · AI_EVENT 활성화
  REQUESTED --> REQUESTED: 예약 응답 유실·시간 초과 → assetOutcome UNKNOWN 유지, 같은 openingId로 재시도
  REQUESTED --> FAILED: PERMISSION·AI_EVENT 실패 (NONE, O3) 또는 개설권 예약 요청의 거부 확정 응답 (NOT_RESERVED · RESERVE_REJECTED, O11)
  REQUESTED --> RELEASING: 예약 결과 미확인 상태에서 포기·취소 (assetOutcome UNKNOWN 유지)
  ASSET_RESERVED --> RELEASING: 공간 생성 실패·취소 (O5 → O7, 예약 ID 유지)
  SPACE_DRAFTED --> SPACE_DRAFTED: 확정 결과 미확인 (O5 유지, 같은 키로 재시도)
  SPACE_DRAFTED --> RELEASING: 확정 거부 또는 확정 요청 전 취소
  RELEASING --> RELEASING: 해제 응답 없음·결과 미확인 → 같은 키로 재시도
  RELEASING --> RELEASING: fence가 기존 예약을 반환 (O8 유지, 반환 ID로 해제 확인)
  RELEASING --> FAILED: Asset이 해제 성공 확인 (RELEASED) 또는 지연 요청까지 막는 최종 예약 없음 확인 (NOT_RESERVED · RESERVATION_FENCED)
  ASSET_CONFIRMED --> COMPENSATING: 개설 포기(운영 조치)
  COMPENSATING --> COMPENSATING: 승인 대기·보상 응답 없음·결과 미확인 → 같은 키로 재시도
  COMPENSATING --> FAILED: Asset이 보상 성공을 확인 (COMPENSATED)
  COMPLETED --> [*]
  FAILED --> [*]
```

**종결 조건.** `FAILED`는 Asset이 결과를 확인한 뒤에만 기록한다. `RELEASING`·`COMPENSATING`과 Asset 결과를 모르는 동안은 종결이 아니다.
**예약 결과 미확인의 표현.** 예약 요청을 보냈지만 결과를 모르면 `SpaceOpening.assetOutcome`은 `UNKNOWN`, `assetReservationId`는 null이다(REQUESTED·RELEASING에서만). 예약이 있다(RESERVED)고도 없다(NOT_RESERVED)고도 쓰지 않는다.
**예약 없음 종결의 근거(`notReservedBasis`).** `NOT_RESERVED`는 다음 둘 중 하나를 Asset에서 받았을 때만 쓴다.
- `RESERVE_REJECTED`: 그 예약 요청(멱등 키 `openingId`)에 대한 거부 확정 응답. 같은 키의 재전송·지연 요청에도 같은 거부를 돌려준다는 멱등 보장(3장)에 의존한다.
- `RESERVATION_FENCED`: 같은 `openingId`의 예약이 없고, 이후 도착하는 지연·재전송 예약 요청도 예약을 성립시키지 않는다는 최종 확인(3장 "예약 키 차단").
단순 예약 조회의 "없음", 그 보장이 없는 "예약 없음" 응답, 시간 초과·연결 끊김은 근거가 아니다. 이런 경우 `RELEASING`·`UNKNOWN`을 유지하고 재시도하며 정산 이벤트를 발행하지 않는다.
V41-A1에 위 보장을 주는 인터페이스가 확정되기 전에는 결과 미확인 건이 `RESERVATION_FENCED`로 종결될 수 없다. 그 결과 그런 건은 운영 조치 대상으로 남는다(추정 구현 금지).
그동안 `settledAt`은 null, `space.opening-settled.v1`은 발행하지 않으며, 같은 아이템을 쓰는 다른 개설 요청은 409 `COMMUNITY_ENTITLEMENT_IN_USE`다.
DRAFT 공간은 `FAILED`로 종결할 때 CLOSED(OPENING_FAILED)로 바꾼다. 그 전까지는 DRAFT로 남고 요청자 외에는 보이지 않는다(ACCESS_DECISION E6).

| 단계 | community가 하는 일 | 발행 이벤트 | 실패 시 |
|---|---|---|---|
| 접수 | 권한·입력 검증, `openingId`·`spaceId` 발급, `SpaceOpening` 저장(REQUESTED). 같은 `Idempotency-Key` 재요청은 저장된 `SpaceOpening` 재현 | — | 검증 실패는 동기 오류(400·403·404·409). 부모가 GLOBAL이 아니면 409 `COMMUNITY_POLICY_PENDING`(C1-P01, flag OFF) |
| Asset 예약 | Asset에 예약 요청(멱등 키 = `openingId`, 목적 = 공간 개설, 대상 = `entitlementItemRef`, 보유자 = 요청 사용자). 결과 확인 전 assetOutcome `UNKNOWN` | — | 그 요청에 거부 **확정 응답**(미보유·잠금·다른 예약·귀속 위반) → FAILED·NOT_RESERVED(`RESERVE_REJECTED`), `ENTITLEMENT_UNAVAILABLE`. 응답 없음·결과 미확인 → `UNKNOWN` 유지, 같은 키로 재시도. 포기하면 RELEASING(`UNKNOWN`, `RESERVATION_FAILED`) |
| 생성 대기 | 공간을 DRAFT로 생성, 개설자 멤버십(FOUNDER) 생성 | `space.created.v1`(DRAFT), `membership.member-joined.v1`(FOUNDER) | 생성 실패 → RELEASING(`SPACE_CREATION_FAILED`) |
| Asset 확정 | Asset에 확정 요청(같은 예약 ID, 멱등). 이때 아이템이 1회 소모된다 | — | 확정 거부(예약 만료 등)를 확정 응답 → RELEASING(`RESERVATION_FAILED`). 응답 없음·결과 미확인 → 확정을 같은 키로 재시도해 결과를 먼저 확인(확인 전 해제 요청 금지) |
| 해제 확인 대기(RELEASING) | 예약 해제 요청(같은 예약 ID, 예약 ID를 모르면 `openingId`, 멱등)을 확인될 때까지 재시도. 예약 결과를 모르면 예약 키 차단(3장)을 요청 | — | Asset이 해제 성공 확인 → FAILED·RELEASED. 지연 요청까지 막는 최종 예약 없음 확인 → FAILED·NOT_RESERVED(`RESERVATION_FENCED`). 단순 조회 없음·보장 없는 없음·시간 초과 → 종결하지 않고 재시도 |
| 활성화 | 공간을 ACTIVE(예약 시작이면 SCHEDULED)로 바꾼다. 확정 뒤 활성화는 내부 멱등 단계라 실패해도 재시도한다 | `space.status-changed.v1`(OPENING_COMPLETED, SYSTEM), `space.opening-settled.v1`(COMPLETED) | 운영자가 개설을 포기하면 COMPENSATING(`OPENING_ABANDONED`) |
| 보상 확인 대기(COMPENSATING) | 보상 요청(같은 예약 ID, 사유, 멱등)을 확인될 때까지 재시도 | — | Asset이 보상 성공 확인 → FAILED·COMPENSATED. 그 전에는 종결하지 않는다 |

FAILED로 종결할 때 `space.opening-settled.v1`(FAILED)을 한 번 발행한다. DRAFT 공간이 있었다면 그때 `space.status-changed.v1`(DRAFT→CLOSED, OPENING_FAILED)도 발행한다.

- O5에서 DRAFT 생성 실패 또는 취소 시 확정 요청 전이거나 확정 거부를 확인한 경우 O7로 전이한다. 확정 결과가 미확인이면 O5의 `RESERVED`와 예약 ID를 유지하고 같은 예약 ID·멱등 키로 확정을 재시도한다. 결과 확인 전에는 O7 전이와 해제를 금지한다. 확정 성공을 확인하면 O6으로, 거부를 확인하면 O7로 진행한다. O7에서는 기존 예약 ID로 해제하고 확인 뒤 O13으로 종결한다.
- O8에서 fence가 기존 예약 ID를 반환하면 해당 ID로 해제를 요청한다. 해제 확인까지 조회는 O8(`UNKNOWN`, 예약 ID·`notReservedBasis`·`settledAt` null)을 유지한다. 해제 확인 뒤에만 O13에 예약 ID와 `settledAt`을 기록하고 정산 이벤트를 발행한다.
- O7·O8에서 fence 또는 해제가 이미 확정된 상태를 반환하면 계약 불일치로 경보를 남기고 운영 확인 대상으로 넘긴다. 마지막 확인 상태와 필드를 유지하며 자동 보상과 종결을 차단한다.
- 보상은 확정 확인 후 운영상 포기로 진입한 O9에서 시작한다. 승인 대기나 결과 미확인 동안 O9(`CONFIRMED`, 예약 ID 유지, `settledAt` null)를 유지하고 같은 보상 명령으로 확인을 재시도한다. 보상 성공 확인 뒤에만 O14와 정산 이벤트를 기록한다.

### 1.1 상태별 필드 조합 (조회 스키마·정산 이벤트의 기준)

`SpaceOpening`(OpenAPI)과 `community.space.opening-settled.v1`(이벤트)은 **아래 행 중 정확히 하나**에 맞아야 한다. 표에 없는 조합은 모두 계약 위반이다.
스키마는 행마다 `oneOf` 분기 하나(`title` = 행 ID)로 이 표를 그대로 옮겼다. 이벤트는 종결 행(COMPLETED·FAILED)만 싣고 status 대신 `outcome`을 쓴다.
"필수" = 값이 있어야 함(예약 ID는 UUID v7, settledAt은 시각), "금지" = null이어야 함. 값 목록은 그 값 중 하나여야 함. `tools/check-opening-matrix.py`가 이 표를 읽어 모든 조합을 Draft 2020-12로 대조한다.

| 행 | method | status | assetOutcome | assetReservationId | settledAt | notReservedBasis | failureCode | 뜻 |
|---|---|---|---|---|---|---|---|---|
| O1 | PERMISSION·AI_EVENT | REQUESTED·SPACE_DRAFTED | NONE | 금지 | 금지 | 금지 | 금지 | Asset 단계 없음, 진행 중 |
| O2 | PERMISSION·AI_EVENT | COMPLETED | NONE | 금지 | 필수 | 금지 | 금지 | 활성화 완료 |
| O3 | PERMISSION·AI_EVENT | FAILED | NONE | 금지 | 필수 | 금지 | SPACE_CREATION_FAILED·CANCELLED | Asset 없이 실패 |
| O4 | ENTITLEMENT_ITEM | REQUESTED | UNKNOWN | 금지 | 금지 | 금지 | 금지 | 예약 요청 전·진행 중·응답 유실(결과 미확인) |
| O5 | ENTITLEMENT_ITEM | ASSET_RESERVED·SPACE_DRAFTED | RESERVED | 필수 | 금지 | 금지 | 금지 | 예약 성립 확인, 공간 DRAFT 생성 전후 |
| O6 | ENTITLEMENT_ITEM | ASSET_CONFIRMED | CONFIRMED | 필수 | 금지 | 금지 | 금지 | 확정(1회 소모) 확인, 활성화 진행 중 |
| O7 | ENTITLEMENT_ITEM | RELEASING | RESERVED | 필수 | 금지 | 금지 | RESERVATION_FAILED·SPACE_CREATION_FAILED·CANCELLED | 예약 성립 확인 뒤 실패, 해제 확인 대기 |
| O8 | ENTITLEMENT_ITEM | RELEASING | UNKNOWN | 금지 | 금지 | 금지 | RESERVATION_FAILED·CANCELLED | 예약 결과 미확인 상태에서 포기, 해제·차단 확인 대기 |
| O9 | ENTITLEMENT_ITEM | COMPENSATING | CONFIRMED | 필수 | 금지 | 금지 | OPENING_ABANDONED | 확정 뒤 포기, 보상 확인 대기 |
| O10 | ENTITLEMENT_ITEM | COMPLETED | CONFIRMED | 필수 | 필수 | 금지 | 금지 | 활성화 완료 |
| O11 | ENTITLEMENT_ITEM | FAILED | NOT_RESERVED | 금지 | 필수 | RESERVE_REJECTED | ENTITLEMENT_UNAVAILABLE | 예약 요청에 거부 확정 응답 |
| O12 | ENTITLEMENT_ITEM | FAILED | NOT_RESERVED | 금지 | 필수 | RESERVATION_FENCED | RESERVATION_FAILED·CANCELLED | 결과 미확인 뒤 예약 키 차단 확인(O8에서) |
| O13 | ENTITLEMENT_ITEM | FAILED | RELEASED | 필수 | 필수 | 금지 | RESERVATION_FAILED·SPACE_CREATION_FAILED·CANCELLED | 해제 확인(O7 또는 O8에서) |
| O14 | ENTITLEMENT_ITEM | FAILED | COMPENSATED | 필수 | 필수 | 금지 | OPENING_ABANDONED | 보상 확인(O9에서) |

읽는 법.
- `NOT_RESERVED`는 FAILED(O11·O12)에서만 나온다. ASSET_RESERVED·SPACE_DRAFTED는 RESERVED+예약 ID, ASSET_CONFIRMED·COMPENSATING·COMPLETED(개설권)는 CONFIRMED+예약 ID만 허용한다.
- `UNKNOWN`은 REQUESTED·RELEASING(O4·O8)에서만, 예약 ID 없이 나온다. 종결 행에는 없다.
- `settledAt`은 종결(COMPLETED·FAILED)에만, `notReservedBasis`는 NOT_RESERVED에만 있다.
- 개설권 요청은 `NONE`을 쓰지 않는다. Asset 호출 전 입력·권한 검증 실패는 `SpaceOpening`을 만들지 않는 동기 오류다(접수 단계).
- 실패 코드 뜻: `ENTITLEMENT_UNAVAILABLE` = 예약 요청 거부 확정(미보유·잠금·다른 예약·귀속 위반), `RESERVATION_FAILED` = 예약 결과 미확인 뒤 포기 또는 확정 거부(예약 만료 등), `SPACE_CREATION_FAILED` = 공간 DRAFT 생성 실패, `CANCELLED` = 확정 전 사용자 취소, `OPENING_ABANDONED` = 확정 뒤 운영 조치로 개설 포기.

## 2. 보장 (계약 테스트 CT-20·CT-21·CT-23·CT-24·CT-27~CT-29)

| 보장 | 방법 |
|---|---|
| 같은 요청 재처리 안전 | `Idempotency-Key` 필수. 같은 키 → 같은 `openingId`. Asset 호출의 멱등 키는 `openingId`(예약)·예약 ID(확정·해제·보상)라 재시도해도 예약·확정·해제·보상이 한 번만 일어난다 |
| 결과 미확인 시 추정 금지 | Asset 응답이 없거나 결과를 알 수 없으면 성공·실패 어느 쪽으로도 기록하지 않는다. 같은 키로 같은 요청을 재시도해 확인한다. 확정 결과를 모르는 동안 해제를 요청하지 않는다(확정됐을 수 있는 아이템을 해제로 처리하지 않기 위해) |
| 결과 미확인의 사실 표현 | 예약 결과를 모르면 조회 응답은 `UNKNOWN`·예약 ID null이다. 스키마가 REQUESTED·RELEASING 밖의 UNKNOWN, 예약 ID 없는 RESERVED, 이벤트의 UNKNOWN을 거부한다 |
| 예약 없음은 최종 근거로만 | `NOT_RESERVED`는 `notReservedBasis`(RESERVE_REJECTED·RESERVATION_FENCED)가 있어야 한다. 스키마가 근거 없는 NOT_RESERVED와 그 밖의 근거 값을 거부한다 |
| 확인 후에만 종결 | `RELEASED`·`NOT_RESERVED`·`COMPENSATED`와 `FAILED`·`settledAt`·`opening-settled.v1`은 Asset의 확인 응답을 받은 뒤에만 기록한다. 재시도 간격·횟수 상한·운영 경보는 구현 설정(V41-CM1)이며, 상한을 넘어도 종결하지 않고 운영 조치 대상으로 남긴다 |
| 개설권 중복 소모 없음 | 확정은 예약 1건에 대해서만, 1회. 다른 키로 같은 아이템을 쓰는 진행 중 요청은 409 `COMMUNITY_ENTITLEMENT_IN_USE`(Asset 예약도 거부). `opening-settled.v1`에서 COMPLETED+ENTITLEMENT_ITEM이면 assetOutcome은 반드시 CONFIRMED |
| 실패 시 자산 보존 | 확정 전 실패는 해제 확인(RELEASED) 또는 최종 예약 없음 근거(NOT_RESERVED)로만 끝난다. 그 근거를 얻지 못하면 끝나지 않는다. `opening-settled.v1`에서 FAILED+CONFIRMED는 스키마가 거부한다 |
| 확정 후 실패 | 활성화는 재시도로 끝까지 진행한다. 개설을 포기할 때만 보상하며, 보상 확인 뒤에만 FAILED·COMPENSATED로 끝난다. 보상의 형태(같은 아이템 재지급·대체 지급)는 Asset 정책이다(C1-P05·V41-A1) |
| 소유권 분리 | 개설 완료 후 공간 소유(`ownerRef`)는 community가 관리한다. 아이템 소유권·양도는 공간 소유에 영향을 주지 않는다. 아이템은 플랫폼 관리자 권한이나 다른 공간 데이터 접근권을 주지 않는다 |

## 3. Asset 쪽에 요구하는 인터페이스 (V41-A1 계약에서 정함)

asset-service 계약은 아직 없다(E6-01·V41-A1, V4.1 Phase 3). community 계약은 아래 의미만 요구한다(**의존 계약**). 경로·이름·형식은 V41-A1에서 정하고, 정해지면 이 문서를 갱신한다. 이 문서는 Asset API를 추정해 정하지 않는다.
V41-A1이 아래 보장 중 일부를 주지 않으면, community는 그 보장에 기대는 종결(특히 `RESERVATION_FENCED`)을 쓰지 않고 비종결 조회·재시도·정산 이벤트 금지를 유지한다.

| 요구 | 의미 |
|---|---|
| 결과 확인 가능 | 모든 호출은 멱등이며, 같은 키로 다시 부르면 처음 결과를 그대로 돌려준다(성공·확정 거부 구분). 결과를 모르는 호출자가 재시도로 결과를 확인할 수 있어야 한다. 예약 거부도 기록된 결과이며, 같은 `openingId`의 재전송·지연 요청에 새 예약을 만들지 않고 같은 거부를 돌려준다(`RESERVE_REJECTED`의 전제) |
| 예약 키 단일 성립 | 한 `openingId`로는 예약이 최대 한 번만 성립한다. 그 예약이 해제된 뒤 같은 키의 지연·재전송 예약 요청이 도착해도 새 예약을 만들지 않는다(`RELEASED` 종결 뒤 아이템이 다시 잡히지 않게) |
| 예약 키 차단(fence) | 입력: `openingId`. 원자적으로 (a) 그 키의 예약이 없음을 확인하고 (b) 이후 같은 키로 도착하는 예약 요청(지연·재전송 포함)이 예약을 성립시키지 않게 막는다. 그 키의 예약이 이미 있으면 차단하지 않고 예약 ID·상태를 돌려준다(→ 해제 경로). 응답은 "차단됨(최종 예약 없음)"을 명시해야 하며, 이 응답만 `RESERVATION_FENCED` 근거가 된다. 단순 조회 API의 "없음"은 이 보장이 아니다 |
| 예약(reserve) | 입력: 아이템 개체 참조, 보유자(USER), 목적(공간 개설), 멱등 키(`openingId`). 출력: 예약 ID. 소유권·현재 버전·행위 정책(usable)·귀속·잠금/예약을 같은 트랜잭션으로 검증한다(V4.1 §7.4). 사용자 잠금(User Lock)이 걸린 아이템은 예약하지 않는다 |
| 확정(confirm) | 입력: 예약 ID. 멱등. 아이템 1회 소모(소모형) 또는 효과 사용 기록(소유형·횟수형). 원장·감사 이력 |
| 해제(release) | 입력: 예약 ID 또는 `openingId`. 멱등. 아이템 상태 원복. 응답은 "해제됨", "이 키의 예약 없음", "이미 확정됨(해제 안 함)"을 구분한다. "예약 없음"은 예약 키 차단 보장을 함께 명시할 때만 `RESERVATION_FENCED` 근거가 되고, 그렇지 않으면 community는 차단을 요청하거나 재시도한다 |
| 보상(compensate) | 입력: 확정된 예약 ID, 사유. 멱등. 운영 승인 범위는 Q-36에서 결정한다. 승인 대기는 비종결이며 Asset은 보상 효과 커밋 뒤 성공을 확인한다. |
| 예약 만료 | 예약에 만료가 있으면 그 값과 만료 시 처리(자동 해제)를 알려 준다. community는 만료 전에 확정하거나 해제한다 |

## 4. 경로별 권한 (확정 전 동작, C1-P01·C1-P05·C1-P06)

| 경로 | CHANNEL | CREW | TEAM |
|---|---|---|---|
| PERMISSION | 플랫폼 관리자 위임 권한(D-B16). 2차(flag `community.opening.channel` OFF → 409 `COMMUNITY_OPENING_METHOD_NOT_ALLOWED`) | 부모 GLOBAL: 로그인 사용자 누구나, 사용자당 개설 수 상한 설정값(D-V41-93, 1차). 부모 CHANNEL: C1-P01 확정 전 409 `COMMUNITY_POLICY_PENDING` | C1-P01 확정 전 409 `COMMUNITY_POLICY_PENDING`(TEAM은 부모가 항상 CHANNEL·CREW) |
| ENTITLEMENT_ITEM | 2차(flag `community.opening.entitlement-item` OFF → 409) | 거부(C1-P05 확정 전) | 거부(C1-P05 확정 전) |
| AI_EVENT | flag `community.opening.ai-event` OFF → 409 | 같음 | 같음 |
