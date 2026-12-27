# V41-A1 개설권 예약·정산 계약 0.1.0-draft

기준 main은 PR #30 병합 SHA `37c34b050e7ad77c30bac57ef07eafd755eed9a6`이다. [정산 의미 계약](../asset-opening-draft/README.md)과 [Community 상태 흐름](../community-v0.1.0/OPENING_FLOW.md)을 [Asset OpenAPI](asset-service/openapi/asset-opening.openapi.yaml)로 구체화한다. 계약 폴더 버전과 HTTP 경로의 v1은 별개다. 경로·결과 이름·scope는 인터페이스 리뷰 후보이다.

## HTTP 명령과 결과

| 행위 | 대상 | 확정 응답 |
|---|---|---|
| 예약 | openingId | 201 RESERVED 또는 409 ASSET_RESERVE_REJECTED |
| 확정 | 예약 ID | 200 CONFIRMED 또는 409 ASSET_CONFIRM_REJECTED |
| 해제 | 예약 ID 또는 openingId | 200 RELEASED. openingId 해제에서 200 RESERVATION_ABSENT는 부재 관찰이다. 이미 확정된 경우 409 ASSET_RESERVATION_ALREADY_CONFIRMED. |
| fence | openingId | 200 RESERVATION_FENCED 또는 EXISTING_RESERVATION |
| 보상 | 예약 ID와 사유 | RESERVED·RELEASED는 409. CONFIRMED는 1차에 항상 202 APPROVAL_PENDING(비종결). 200 COMPENSATED는 승인 정책 결정 전까지 쓰지 않는다. |

UUID v7 헤더 `Idempotency-Key`는 본문 openingId 또는 해당 경로 ID와 일치해야 한다. 서로 다르면 400, 정상 키를 다른 의미 입력으로 재사용하면 422 `IDEMPOTENCY_KEY_MISMATCH`다. 결과는 검증한 호출 서비스·행위·도메인 키에 연결한다. 최초 커밋된 성공·확정 거부의 결과를 재현한다. 최초 유효 보상 요청의 본문 지문은 예약의 보상 키에 고정한다. 다른 본문은 422다. 409 `ASSET_COMPENSATION_PRECONDITION_FAILED`는 RESERVED에서 결과를 저장하지 않는 시점 판정이다. 확정 커밋 뒤 같은 키·본문을 재판정해 1차에는 202 `APPROVAL_PENDING`을 반환한다. RELEASED에서는 같은 409를 확정 거절로 저장·재현한다(D-V41-123). 다른 확정 거부(`ASSET_RESERVE_REJECTED`·`ASSET_CONFIRM_REJECTED`·`ASSET_RESERVATION_ALREADY_CONFIRMED` 등)는 상태가 바뀌어도 재현한다. 처리 중 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`(`urn:team-jegl:problem:idempotency-request-in-progress`), 503·타임아웃과 승인 대기 202는 확정 결과로 저장하지 않는다. 같은 키와 입력으로 결과를 확인한다. 하위 의존 장애 503은 공통 ServiceUnavailable의 Retry-After 헤더(대기 초)를 사용한다. 확정·보상 대상 예약 ID가 없으면 공통 NotFound 404를 반환한다. 404는 예약 요청의 확정 거부나 차단·해제·보상 확인의 근거가 아니다. 재현된 과거 성공에서 자산의 현재 상태를 추정하지 않는다.

예약과 fence는 동일한 영속 openingId 레코드에서 직렬화한다. 성립 이력이 있는 예약은 기존 ID와 판단 시 상태를 반환한다. 부재 관찰과 영속 차단 커밋은 의미가 다르다. openingId 해제의 RESERVATION_ABSENT는 시점 부재이며 최종 멱등 결과로 고정하지 않는다. 같은 키와 입력의 해제 재시도는 다시 확인하므로 이후 성립한 예약을 발견해 해제할 수 있다. 커밋된 해제 확인은 같은 예약 ID로 재현한다. 단순 부재는 O12 근거가 될 수 없으므로 미확인 개설을 포기할 때 별도 fence로 확인한다. fence 승리 이후의 예약은 409 확정 거부로 처리하되 O8에서는 예약 명령 거부 자체로 종결하지 않는다. 해제된 키에 예약 본문이 다시 도착해도 재예약·소모·원장 변경을 일으키지 않는다. 두 해제 주소의 효과는 같은 예약에서 한 번만 커밋한다.

O5에서 확정 결과가 미확인이면 `RESERVED` 및 예약 ID를 유지하고 같은 키로 확정을 재시도한다. 그동안 O7 전이와 해제를 금지한다. 확정 성공은 O6, 확정 거부는 O7의 근거다. O8에서 기존 ID가 돌아오면 그 ID로 해제하되 조회의 예약 ID는 확인까지 null이다. 이미 확정 또는 보상 이력이 드러난 경우 운영 확인으로 넘기며 자동 보상·종결을 차단한다. 보상은 확정 후 운영상 포기한 O9에서만 시작한다. 202나 응답 유실 중 O9를 유지하고 보상 성공을 확인한 뒤 O14로 끝낸다.

## 서비스 인증

[팀 AUTH_INTERFACE](../v0.1.0-draft/auth-service/AUTH_INTERFACE.md)의 Client Credentials와 기존 platformOidc Bearer JWT 규칙을 따른다. 후보 audience는 asset-service, 후보 호출자는 svc-community다. Asset이 서명·issuer·시간 클레임·audience·서비스 토큰 종류·scope·허용 client_id를 검증한다. 보유자 참조는 USER이며 자산 소유권을 별도로 검증한다. [scope 초안](auth-service/scopes.yaml)의 허용 목록은 비어 있다. 정산과 보상 scope를 분리하며 보상 scope 자체에 운영 승인 권한을 부여하지 않는다. 승인 주체·범위와 보상 형태는 기존 미결 정책을 따른다. 보상 사유는 필수 문자열이며 확립된 세부 형식·길이 규약이 없으므로 추가 제약을 두지 않는다.

## 이벤트 계약 경계

Community가 발행하는 기존 [opening-settled.v1 스키마](../community-v0.1.0/community-service/events/schemas/community.space.opening-settled.v1.schema.json)를 재사용한다. 조회·정산 데이터 행렬과 동기 정산 확인 근거인 HTTP 결과는 기존 계약을 따른다.

[Asset 예약 상태 이벤트 생산자 계약 초안](asset-service/events/README.md)은 `asset.reservation.changed.v1`을 `asset.transaction.events`에 라우팅하며, platform-common PR #7 병합 SHA의 봉투 1.3.0과 호환성을 검증한다. 산출물 배포 여부는 미확인이다.

예약 ID 없는 fence는 Asset의 HTTP `RESERVATION_FENCED` 확인과 Community의 O12 정산 이벤트로 표현한다. 별도 Asset fence 이벤트는 발행하지 않는다. Community는 Asset 이벤트 수신을 종결 조건으로 사용하지 않는다.

## 보상 승인과 내부 감사

[사용자 결정 D-V41-14](../../../docs/common-platfom/DECISIONS.md#v41-결정-2026-12-01)과 [V41-C2 감사 계약](../admin-audit-v0.1.0/README.md)을 적용한다. 승인 주체·범위·단계, 거부·만료 후 재승인, 보상 형태는 별도 운영 정책으로 결정한다(Q-36, C1-P05). 감사 조회 권한과 보존·삭제 기준도 기존 미결 정책(D-B13, D-B16, Q-13, Q-36)에 남긴다.

- 업무 기준은 `reservationId`다. 승인 절차가 적용되는 보상 건에는 불투명한 내부 승인 ID를 부여하고, 승인 결정 기록과 실제 효과 커밋 기록을 서비스의 접근 제한된 감사 저장소에서 이 ID로 연결한다. 원거래와 보상 효과의 연결은 Asset 원장에 유지한다.
- 승인 결정과 효과 커밋은 각각 실제 승인자와 실행 주체를 `actor`에 기록한다. 각 기록에는 안정적인 `action`, 검증된 `target`, 서버 허용 목록의 `reason` 코드, 확정 `time`, 승인 상태 또는 예약 상태를 요약한 `before`·`after`, 요청 경계의 `requestId`, 동일 실행 흐름에서 승계하는 `correlationid`를 남긴다. 자유 입력 사유 원문은 감사에 복사하지 않는다. 승인 연결은 내부 저장소 메타데이터로 관리하며 HTTP·Kafka·공통 감사 스키마의 필드는 그대로 유지한다.
- 확정과 보상은 같은 예약에서 직렬화한다. 인증·형식·키 검사를 통과해 예약을 잠그고 판정까지 커밋한 최초 요청이 유효하다. 400·401·403·404·처리 중 409·503·422는 지문을 고정하거나 바꾸지 않는다. 확정 전, 확정 후 첫 202 전, 202 후 모두 다른 본문은 422 `IDEMPOTENCY_KEY_MISMATCH`이며 기존 상태를 보존한다.
- 전제조건 실패 409는 승인 건·원장 효과·성공 감사·이벤트를 만들지 않는다. 해제 후 최초 요청이거나 RESERVED에서 받은 409를 같은 본문으로 해제 후 재시도하면 그때 409를 저장한다. 확정 후 최초 요청이면 202와 함께 지문을 고정한다. 최초 202에서 승인 대기 건(예약당 최대 1건)을 만든다.
- 같은 호출 서비스·보상 행위·예약 ID의 동일 키와 입력은 진행 중인 승인 건을 다시 확인한다. `202 APPROVAL_PENDING` 재시도는 승인 결정을 확정하거나 새 승인 건·원장 효과·성공 감사·이벤트를 생성하지 않는다. Community는 O9를 유지한다. 이미 확정된 승인 결정을 다시 읽어도 결정 감사 기록은 추가하지 않는다.
- 효과가 커밋될 때 원거래를 보존하고 보상 효과·성공 감사·멱등 결과·Outbox 기록을 함께 내구성 있게 확정한다. 커밋 전에 실패하면 성공 감사와 발행 기록도 확정하지 않는다. 커밋 후 응답이 유실되면 같은 키로 기존 성공을 재현한다. 새 보상 효과나 감사·이벤트를 만들지 않으며, 기존 Outbox 재전달은 최초 이벤트 ID를 유지한다. Community는 HTTP 성공 확인 뒤 O14를 확정한다.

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

`tools/check-compensation.py`는 OpenAPI 정책과 예시로 RESERVED 보상 409 → 확정 → 같은 키·본문 202 → 재시도 202와 사유 변경 422, 해제 후 409 저장·재현을 검증한다. 승인 대기 1건, 보상 원장 효과·성공 감사·추가 이벤트는 각각 0건이다. 이 참조 모델은 서비스의 트랜잭션 원자성을 증명하지 않는다.

OpenAPI 예시와 Community 상태 행렬은 응답 형태를 검증한다. 응답 유실·경합·원장 변경·이벤트 건수는 Asset CI와 V41-CM1 통합에서 입증한다. 함께 확인할 회귀 사례는 O5에서 확정 응답을 유실한 후 취소해도 해제 호출 0건, O9 승인 대기 중 정산 이벤트 0건이다.

서비스별 수용 기준과 선행 조건은 [Asset·Community 통합 검증 인계](../../../docs/common-platfom/ASSET_COMMUNITY_INTEGRATION_HANDOFF.md)를 참고한다.
