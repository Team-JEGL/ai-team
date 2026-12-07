# V41-A1 개설권 예약·정산 계약 0.1.0-draft

기준 main은 PR #30 병합 SHA `37c34b050e7ad77c30bac57ef07eafd755eed9a6`이다. [정산 의미 계약](../asset-opening-draft/README.md)과 [Community 상태 흐름](../community-v0.1.0/OPENING_FLOW.md)을 [Asset OpenAPI](asset-service/openapi/asset-opening.openapi.yaml)로 구체화한다. 계약 폴더 버전과 HTTP 경로의 v1은 별개다. 경로·결과 이름·scope는 인터페이스 리뷰 후보이다.

## HTTP 명령과 결과

| 행위 | 대상 | 확정 응답 |
|---|---|---|
| 예약 | openingId | 201 RESERVED 또는 409 ASSET_RESERVE_REJECTED |
| 확정 | 예약 ID | 200 CONFIRMED 또는 409 ASSET_CONFIRM_REJECTED |
| 해제 | 예약 ID 또는 openingId | 200 RELEASED. openingId 해제에서 200 RESERVATION_ABSENT는 부재 관찰이다. 이미 확정된 경우 409 ASSET_RESERVATION_ALREADY_CONFIRMED. |
| fence | openingId | 200 RESERVATION_FENCED 또는 EXISTING_RESERVATION |
| 보상 | 확정된 예약 ID와 사유 | 200 COMPENSATED. 202 APPROVAL_PENDING은 비종결이다. |

UUID v7 헤더 `Idempotency-Key`는 본문 openingId 또는 해당 경로 ID와 일치해야 한다. 서로 다르면 400, 정상 키를 다른 의미 입력으로 재사용하면 422 `IDEMPOTENCY_KEY_MISMATCH`다. 결과는 검증한 호출 서비스·행위·도메인 키에 연결한다. 최초 커밋된 성공·확정 거부의 결과를 재현한다. 처리 중 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`(`urn:team-jegl:problem:idempotency-request-in-progress`), 503·타임아웃과 승인 대기 202는 확정 결과로 저장하지 않는다. 같은 키와 입력으로 결과를 확인한다. 하위 의존 장애 503은 공통 ServiceUnavailable의 Retry-After 헤더(대기 초)를 사용한다. 확정·보상 대상 예약 ID가 없으면 공통 NotFound 404를 반환한다. 404는 예약 요청의 확정 거부나 차단·해제·보상 확인의 근거가 아니다. 재현된 과거 성공에서 자산의 현재 상태를 추정하지 않는다.

예약과 fence는 동일한 영속 openingId 레코드에서 직렬화한다. 성립 이력이 있는 예약은 기존 ID와 판단 시 상태를 반환한다. 부재 관찰과 영속 차단 커밋은 의미가 다르다. openingId 해제의 RESERVATION_ABSENT는 시점 부재이며 최종 멱등 결과로 고정하지 않는다. 같은 키와 입력의 해제 재시도는 다시 확인하므로 이후 성립한 예약을 발견해 해제할 수 있다. 커밋된 해제 확인은 같은 예약 ID로 재현한다. 단순 부재는 O12 근거가 될 수 없으므로 미확인 개설을 포기할 때 별도 fence로 확인한다. fence 승리 이후의 예약은 409 확정 거부로 처리하되 O8에서는 예약 명령 거부 자체로 종결하지 않는다. 해제된 키에 예약 본문이 다시 도착해도 재예약·소모·원장 변경을 일으키지 않는다. 두 해제 주소의 효과는 같은 예약에서 한 번만 커밋한다.

O5에서 확정 결과가 미확인이면 `RESERVED` 및 예약 ID를 유지하고 같은 키로 확정을 재시도한다. 그동안 O7 전이와 해제를 금지한다. 확정 성공은 O6, 확정 거부는 O7의 근거다. O8에서 기존 ID가 돌아오면 그 ID로 해제하되 조회의 예약 ID는 확인까지 null이다. 이미 확정 또는 보상 이력이 드러난 경우 운영 확인으로 넘기며 자동 보상·종결을 차단한다. 보상은 확정 후 운영상 포기한 O9에서만 시작한다. 202나 응답 유실 중 O9를 유지하고 보상 성공을 확인한 뒤 O14로 끝낸다.

## 서비스 인증

[팀 AUTH_INTERFACE](../v0.1.0-draft/auth-service/AUTH_INTERFACE.md)의 Client Credentials와 기존 platformOidc Bearer JWT 규칙을 따른다. 후보 audience는 asset-service, 후보 호출자는 svc-community-service다. Asset이 서명·issuer·시간 클레임·audience·서비스 토큰 종류·scope·허용 client_id를 검증한다. 보유자 참조는 USER이며 자산 소유권을 별도로 검증한다. [scope 초안](auth-service/scopes.yaml)의 허용 목록은 비어 있다. 정산과 보상 scope를 분리하며 보상 scope 자체에 운영 승인 권한을 부여하지 않는다. 승인 주체·범위와 보상 형태는 기존 미결 정책을 따른다. 보상 사유는 필수 문자열이며 확립된 세부 형식·길이 규약이 없으므로 추가 제약을 두지 않는다.

## 이벤트 계약 경계

Community가 발행하는 기존 [opening-settled.v1 스키마](../community-v0.1.0/community-service/events/schemas/community.space.opening-settled.v1.schema.json)를 재사용한다. 조회·정산 데이터 행렬은 그대로 유지한다. Asset 발행 후보는 [이벤트 계약 계획](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md)의 `asset.reservation.changed.v1` 및 `asset.transaction.events`다. 예약 상태의 커밋된 변화에 한해 대상 예약을 기준으로 subject·partitionkey·Kafka key를 맞추고, 재전달에는 같은 이벤트 ID를 사용한다. 동기 정산 확인의 근거는 HTTP 명령 결과다.

현재 봉투 1.1.0과 Community 전용 1.2.0 제안은 /asset-service 및 Asset type을 허용하지 않는다. 공통 계약의 source/type 허용과 기존 이벤트 호환성 검증 뒤 Asset 이벤트 payload·봉투 참조를 확정한다. 이번 초안의 기계 판독 범위에는 Asset 이벤트 스키마가 없다. 봉투 릴리스 버전, 인프라 설정, 재시도·보존 수치 및 운영 정책은 후속 결정 사항이다.

## CT-27~29 검증 예시

| 순서 | 입력과 확인 경로 | 기대 결과 |
|---|---|---|
| CT-27 | 예약 요청을 처리한 후 201 응답 유실. 같은 Community 요청 키와 다른 요청 키를 각각 제출. 최초 openingId로 Asset 명령 재시도. | O4 REQUESTED/UNKNOWN, 예약 ID·notReservedBasis·settledAt null, 이벤트 0건. 같은 요청 키는 같은 openingId이며 다른 키는 409 COMMUNITY_ENTITLEMENT_IN_USE. 같은 Asset 키의 201 및 ID를 재현한다. |
| CT-29(a) | O8에 단순 조회의 예약 없음 주입 | O8 및 null 필드 유지. 종결·이벤트 없음. |
| CT-29(b) | O8에 타임아웃 주입 | (a)와 같은 결과. |
| CT-29(c) | openingId 해제 응답 `ct29NoFence` 주입 | (a)와 같은 결과. (a)~(c)는 재시도 상한 이후에도 운영 확인 대상이다. |
| CT-29(d) | fence 응답 `ct29Fenced` 주입 | O12 FAILED/NOT_RESERVED/RESERVATION_FENCED 및 settledAt, 정산 이벤트 1건. |
| CT-28 | fence 승리로 O12가 된 뒤 이전 예약 요청 전달. 별도로 예약 승리 응답 `ct28Existing` 및 해제 후 O13으로 끝난 키 재전송. | fence 경로는 늦은 예약 거부. 예약 우선 경로는 기존 ID로 해제하고 확인 전 O8 유지. O12/O13 종결과 이벤트 1건 유지, 자산 재예약·소모·원장 변경 0건. 새 키는 일반 검증을 거쳐 진행. |

**CT-29(c) 재시도 사례.** 같은 openingId와 헤더로 해제 요청 → `ct29NoFence`(RESERVATION_ABSENT, O8 유지) → 지연 예약 성립 → 동일 해제 요청으로 기존 예약 발견·해제 → `releasedAfterAbsent`(RELEASED와 예약 ID, O13). 다시 같은 해제를 호출하면 같은 해제 확인을 재현하며 자산을 두 번 반환하지 않는다. 첫 응답만으로는 정산 이벤트를 발행하지 않는다.

OpenAPI 예시와 Community 상태 행렬은 응답 형태를 검증한다. 응답 유실·경합·원장 변경·이벤트 건수는 Asset CI와 V41-CM1 통합에서 입증한다. 함께 확인할 회귀 사례는 O5에서 확정 응답을 유실한 후 취소해도 해제 호출 0건, O9 승인 대기 중 정산 이벤트 0건이다.
