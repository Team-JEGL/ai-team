# 공간 개설 흐름 — 개설권 아이템 포함 (V4.1 §5, §7.3)

원문(V4.1 §5): "개설권 아이템은 Asset 예약→Community 생성 대기→Asset 확정→활성화; 실패 시 예약 해제 또는 보상 처리. 동일 요청 재처리 안전. 개설 완료 후 소유권은 Community 관리."
원문(V4.1 §7.3): "개설 성공 시 소모, 실패 시 보존. … 효과 사용은 서버에서 검증하고 idempotency key로 중복 방지." "실제 권한 부여와 기능 검증은 해당 도메인(Community…) 소유. 아이템이 플랫폼 관리자 권한이나 타인 데이터 접근권을 부여하지 않음."

계약 위치: `requestSpaceOpening`·`getSpaceOpening`(OpenAPI), `SpaceOpening`·`OpeningStatus`·`AssetOutcome`, 이벤트 `community.space.created.v1`·`community.space.status-changed.v1`·`community.space.opening-settled.v1`·`community.membership.member-joined.v1`.
개설 경로별 허용 범위(C1-P05)와 AI 이벤트 개설 승인 범위(C1-P06)는 미결이다(DECISIONS_PENDING 2장).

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
  REQUESTED --> FAILED: 권한·아이템 검증 실패 (NOT_RESERVED / NONE)
  ASSET_RESERVED --> FAILED: 공간 생성 실패·취소 → 예약 해제 (RELEASED)
  SPACE_DRAFTED --> FAILED: 확정 실패·취소 → 예약 해제 (RELEASED), DRAFT 공간 CLOSED(OPENING_FAILED)
  ASSET_CONFIRMED --> FAILED: 개설 포기(운영 조치) → 보상 (COMPENSATED)
  COMPLETED --> [*]
  FAILED --> [*]
```

| 단계 | community가 하는 일 | 발행 이벤트 | 실패 시 |
|---|---|---|---|
| 접수 | 권한·입력 검증, `openingId`·`spaceId` 발급, `SpaceOpening` 저장(REQUESTED). 같은 `Idempotency-Key` 재요청은 저장된 `SpaceOpening` 재현 | — | 검증 실패는 동기 오류(400·403·404·409). 아이템 검증 실패는 FAILED·NOT_RESERVED |
| Asset 예약 | Asset에 예약 요청(멱등 키 = `openingId`, 목적 = 공간 개설, 대상 = `entitlementItemRef`, 보유자 = 요청 사용자) | — | 예약 거부(미보유·잠금·다른 예약·귀속 위반) → FAILED·NOT_RESERVED, `ENTITLEMENT_UNAVAILABLE` 또는 `RESERVATION_FAILED` |
| 생성 대기 | 공간을 DRAFT로 생성, 개설자 멤버십(FOUNDER) 생성 | `space.created.v1`(DRAFT), `membership.member-joined.v1`(FOUNDER) | 생성 실패 → 예약 해제 → FAILED·RELEASED, `SPACE_CREATION_FAILED` |
| Asset 확정 | Asset에 확정 요청(같은 예약 ID, 멱등). 이때 아이템이 1회 소모된다 | — | 확정 거부(예약 만료 등) → 예약 해제 시도 → FAILED·RELEASED, DRAFT 공간 CLOSED(OPENING_FAILED) |
| 활성화 | 공간을 ACTIVE(예약 시작이면 SCHEDULED)로 바꾼다. 확정 뒤 활성화는 내부 멱등 단계라 실패해도 재시도한다 | `space.status-changed.v1`(OPENING_COMPLETED, SYSTEM), `space.opening-settled.v1`(COMPLETED) | 운영자가 개설을 포기하면 Asset 보상 요청 → FAILED·COMPENSATED, `OPENING_ABANDONED` |

FAILED로 끝나면 `space.opening-settled.v1`(FAILED)을 한 번 발행한다. DRAFT 공간이 있었다면 `space.status-changed.v1`(DRAFT→CLOSED, OPENING_FAILED)도 발행한다.

## 2. 보장 (계약 테스트 CT-20·CT-21)

| 보장 | 방법 |
|---|---|
| 같은 요청 재처리 안전 | `Idempotency-Key` 필수. 같은 키 → 같은 `openingId`. Asset 호출의 멱등 키는 `openingId`라 재시도해도 예약·확정·해제가 한 번만 일어난다 |
| 개설권 중복 소모 없음 | 확정은 예약 1건에 대해서만, 1회. 다른 키로 같은 아이템을 쓰는 진행 중 요청은 409 `COMMUNITY_ENTITLEMENT_IN_USE`(Asset 예약도 거부). `opening-settled.v1`에서 COMPLETED+ENTITLEMENT_ITEM이면 assetOutcome은 반드시 CONFIRMED |
| 실패 시 자산 보존 | 확정 전 실패는 모두 해제(RELEASED) 또는 미예약(NOT_RESERVED). `opening-settled.v1`에서 FAILED+CONFIRMED는 스키마가 거부한다 |
| 확정 후 실패 | 활성화는 재시도로 끝까지 진행한다. 개설을 포기할 때만 보상(COMPENSATED)한다. 보상의 형태(같은 아이템 재지급·대체 지급)는 Asset 정책이다(C1-P05·V41-A1) |
| 소유권 분리 | 개설 완료 후 공간 소유(`ownerRef`)는 community가 관리한다. 아이템 소유권·양도는 공간 소유에 영향을 주지 않는다. 아이템은 플랫폼 관리자 권한이나 다른 공간 데이터 접근권을 주지 않는다 |

## 3. Asset 쪽에 요구하는 인터페이스 (V41-A1 계약에서 정함)

asset-service 계약은 아직 없다(E6-01·V41-A1, V4.1 Phase 3). community 계약은 아래 의미만 요구한다. 경로·이름·형식은 V41-A1에서 정하고, 정해지면 이 문서를 갱신한다.

| 요구 | 의미 |
|---|---|
| 예약(reserve) | 입력: 아이템 개체 참조, 보유자(USER), 목적(공간 개설), 멱등 키(`openingId`). 출력: 예약 ID. 소유권·현재 버전·행위 정책(usable)·귀속·잠금/예약을 같은 트랜잭션으로 검증한다(V4.1 §7.4). 사용자 잠금(User Lock)이 걸린 아이템은 예약하지 않는다 |
| 확정(confirm) | 입력: 예약 ID. 멱등. 아이템 1회 소모(소모형) 또는 효과 사용 기록(소유형·횟수형). 원장·감사 이력 |
| 해제(release) | 입력: 예약 ID. 멱등. 아이템 상태 원복 |
| 보상(compensate) | 입력: 확정된 예약 ID, 사유. 멱등. 운영 승인 정책은 Asset·관리자 승인 범위(Q-36) |
| 예약 만료 | 예약에 만료가 있으면 그 값과 만료 시 처리(자동 해제)를 알려 준다. community는 만료 전에 확정하거나 해제한다 |

## 4. 경로별 권한 (확정 전 동작, C1-P05·C1-P06)

| 경로 | CHANNEL | CREW | TEAM |
|---|---|---|---|
| PERMISSION | 플랫폼 관리자 위임 권한(D-B16) | 부모(GLOBAL·CHANNEL)에서 `SPACE_CREATE_CHILD`(Q-08). GLOBAL 아래는 #11 `createGroup`처럼 허용 | 부모 CREW에서 `SPACE_CREATE_CHILD`(Q-08). 채널 직속 TEAM은 거부(C1-P01) |
| ENTITLEMENT_ITEM | 허용 | 거부(C1-P05 확정 전) | 거부(C1-P05 확정 전) |
| AI_EVENT | flag `community.opening.ai-event` OFF → 409 | 같음 | 같음 |
