# Asset·Community 개설권 통합 검증 인계

기준은 ai-team main `59b65a106dc3afd6392565baacedcc7f661f93f5`의 Asset HTTP(#31), 예약 이벤트(#32), D-V41-14(#33), 검증 보강(#34·#35)이다. 검증 대상은 개설권의 예약·확정·해제·차단·보상과 Community 개설 정산이다. 서비스 검증은 아래 선행 조건을 충족한 뒤 수행한다.

- [Asset HTTP 및 보상 감사 계약](../../contracts/common-platform/asset-opening-v0.1.0/README.md)
- [Asset 예약 상태 이벤트](../../contracts/common-platform/asset-opening-v0.1.0/asset-service/events/README.md)
- [Community 상태 행렬](../../contracts/common-platform/community-v0.1.0/OPENING_FLOW.md) · [CT 목록](../../contracts/common-platform/community-v0.1.0/CONTRACT_TESTS.md)
- [D-V41-13·D-V41-14](DECISIONS.md#v41-결정-2026-12-01)

## 현재 연결 프로젝트의 검증 근거

| 검사 | 확보한 근거 | 추가 증적이 필요한 경계 |
|---|---|---|
| [Asset 생산자 검사 재현 절차](../../contracts/common-platform/asset-opening-v0.1.0/asset-service/events/README.md#로컬-검증) | 6/6 통과. 정상·반례, 전이 및 UUID v7, 토픽·Kafka 키, 재전달 ID 변경 반례, 고정된 platform-common 커밋 `00acb0329a3ebe0de375d39c2b87ab29e7a492d2`의 봉투 1.3.0 호환성 | 실제 브로커 전달·릴레이 재시작·산출물 배포 및 서비스 소비 버전 |
| [Community 상태 행렬 검사 결과](../../contracts/common-platform/community-v0.1.0/VERIFICATION.md#8-상태결과-조합-전수-검증-2026-12-07) | 37/37 통과. O1~O14와 조회 12,096개·정산 이벤트 데이터 1,512개 조합 대조. 정산 이벤트에서 근거 없는 `NOT_RESERVED`, 조회 부재·타임아웃을 근거로 한 `NOT_RESERVED`, `UNKNOWN` 거부 | HTTP 응답 유실 시 전이·호출 억제, 실제 이벤트 건수 |
| [Asset T-0 실행 절차](../../contracts/common-platform/README.md) · [T-0 검증 결과 #35](https://github.com/Team-JEGL/ai-team/pull/35) | 68/68 통과. OpenAPI 예시 34개를 포함해 HTTP 응답·이벤트 스키마·라우팅을 검사하고 고정 커밋의 봉투 1.3.0을 사용했다. | 결과 영속성, 경합, 원장과 Outbox·감사 트랜잭션 |

## 승인 후 검증 순서와 수용 기준

CT-27 → CT-29 → CT-28 순서로 수행한다. 결함 주입 사례마다 독립된 개설 건을 쓰고, Community 조회·호출 이력, Asset 예약·아이템·원장 및 양쪽 Outbox·Kafka 기록을 대조한다. Community 스텁에서 응답별 전이와 호출 억제를 먼저 확인하고, Asset CI에서 커밋·경합을, V41-CM1 양 서비스 통합에서 실제 HTTP와 정산 결과를 검증한다. CT-20·21·23·24도 함께 회귀 검증한다.

| 시나리오 | 담당·검증 경계 | 수용 기준 |
|---|---|---|
| CT-27 예약 처리 후 응답 유실 | Community 스텁과 양 서비스 통합. Asset 예약 처리 직후 HTTP 201 유실 | O4 `REQUESTED/UNKNOWN`, `assetReservationId`·`notReservedBasis`·`settledAt` null, 미확인 중 정산 이벤트 0건. 같은 Community 키는 같은 `openingId`, 같은 아이템의 다른 키는 409 `COMMUNITY_ENTITLEMENT_IN_USE`. 최초 `openingId`로 Asset 예약 재시도 시 기존 201 및 예약 ID 재현. |
| CT-27 예약 처리 전 타임아웃 | Community 스텁과 양 서비스 통합. 최초 요청이 Asset에서 처리되기 전에 끊고 예약과 커밋된 예약 명령 결과가 남지 않았음을 확인한다. | 응답 미확인 동안 처리 후 유실과 동일한 O4·키 동작·정산 이벤트 0건을 확인한다. 최초 요청을 전달하지 않은 상태에서 같은 `openingId`·키·입력으로 재시도한다. 예약 가능한 아이템으로 최초 201과 예약 ID가 생기는지, 동일 요청을 다시 보내면 그 결과가 재현되고 추가 예약이 생기지 않는지 확인한다. |
| CT-29(a)~(c) 최종 확인 전 | Community 스텁과 통합. O8에 조회 부재, 타임아웃, 차단 보장 없는 `RESERVATION_ABSENT`를 각각 주입 | O8 `RELEASING/UNKNOWN`과 예약 ID·근거·정산 시각 null 유지, `NOT_RESERVED` 기록·정산 이벤트 0건. 재시도 상한 후에도 비종결 운영 확인 대상으로 유지. (c) 뒤 늦은 예약이 성립하면 동일 해제 명령으로 기존 예약을 찾아 한 번만 해제하고 O13. 같은 해제 재호출은 동일 예약 ID의 결과를 재현한다. |
| CT-29(d) 명시적 fence | Community 스텁과 통합. Asset의 영속 차단 HTTP 확인 | O12 `FAILED/NOT_RESERVED/RESERVATION_FENCED`, `settledAt` 기록, Community 논리 정산 이벤트 1건, Asset 이벤트 0건. O8에서 늦은 예약의 거부만으로는 종결하지 않는다. |
| CT-28 늦은 예약 및 reserve↔fence 경합 | Asset CI에서 같은 영속 `openingId`에 대한 양쪽 승자 순서를 강제. 통합에서 O12/O13 종결 뒤 구 요청 재전달 | fence 승리 시 늦은 예약 확정 거부. 예약 승리 시 기존 예약 ID·상태 반환, 해당 ID로 해제하고 확인 전 O8 유지. O12/O13 이후 구 키의 재예약·소모·원장 변경 0건, 기존 종결과 최초 논리 정산 이벤트 1건 유지. 새 키는 일반 검증 후 진행한다. |
| 확정 응답 유실 중 해제 금지 | Community 호출 이력·상태, Asset 확정 재현·원장. O5에서 확정 응답 유실 뒤 취소 주입 | O5 `RESERVED`와 예약 ID 유지. 확인 전 O7 전이·해제 호출·정산 이벤트 각각 0건. 같은 키로 확정 재시도. 200 `CONFIRMED` 확인 시 같은 예약 ID로 O6 `ASSET_CONFIRMED/CONFIRMED` 전이와 원장 소모 1회를 확인한다. 앞서 들어온 취소로 O7 전이·해제 호출·자동 보상·`FAILED/CANCELLED` 정산이 발생하지 않는지 확인한다. 활성화가 완료되면 O10과 논리 정산 이벤트 1건을 확인한다. 운영상 포기는 별도 O9 보상 사례에서 검증한다. 확정 거부 확인 시 O7 경로를 검증한다. |
| 확정·보상 경합(D-V41-123) | Asset CI에서 같은 예약의 직렬화 순서를 바꿔 검증 | 최초 유효 요청의 본문 지문을 고정한다. RESERVED는 409(결과 저장·승인 건·원장 효과·성공 감사·이벤트 0건), 확정 우선 또는 확정 뒤 같은 키·본문 재시도는 202(승인 대기 최대 1건). RELEASED는 409를 저장·재현한다. 다른 본문은 항상 422다. |
| 보상 승인 대기 | Asset 승인·감사, Community O9·HTTP 확인 | 확정 후 운영상 포기한 O9에서 시작. 202 `APPROVAL_PENDING` 또는 응답 유실 중 O9 `COMPENSATING/CONFIRMED`, 기존 예약 ID, `settledAt` null 유지. 동일 키·입력은 기존 승인 건을 확인한다. 승인 대기 재시도에서 추가 승인 건·효과·성공 감사·이벤트 0건이며, 확정된 승인 결정 재조회에서 추가 결정 감사 0건. HTTP 보상 성공 확인 뒤 O14 및 논리 정산 이벤트 1건. |
| 커밋·롤백과 Outbox·감사 | Asset CI에서 커밋 전 실패와 커밋 후 응답 유실을 분리 주입. Community 통합에서 종결 근거 확인 | 예약 상태 변경과 발행 의도를 함께 기록한다. 보상 커밋에서 원거래를 보존하고 원장 보상 효과·성공 감사·멱등 결과·Outbox를 함께 확정한다. 커밋 전 실패 시 네 항목의 성공 기록 0건. 별도 승인 결정 감사는 실제 승인자를, 효과 감사는 실행 주체를 기록한다. |
| 재시도·재전달 ID 불변 | Asset HTTP·Outbox 릴레이·Kafka 및 Community 종결 관측. 커밋 후 응답 유실, 발행 확인 유실·릴레이 재시작 주입 | 동일 호출 서비스·행위·키·입력은 최초 확정 결과와 도메인 ID를 재현하며 효과·성공 감사·Outbox 추가 0건. 같은 Outbox 레코드의 모든 전달은 최초 CloudEvent `id` 및 Kafka 키 유지. 같은 예약의 다른 전이는 별도 이벤트 ID를 쓴다. Kafka 전달 횟수와 논리 이벤트 건수를 따로 기록한다. |

CT-27의 두 변형은 [Community CT-27](../../contracts/common-platform/community-v0.1.0/CONTRACT_TESTS.md#1-계약-테스트)의 미확인 상태와 [Asset HTTP 멱등 규칙](../../contracts/common-platform/asset-opening-v0.1.0/README.md#http-명령과-결과)의 최초 커밋 결과 재현을 함께 검증한다. 최초 요청 자체가 뒤늦게 도착하는 경우는 CT-28에서 다룬다.

[D-V41-14](DECISIONS.md#v41-결정-2026-12-01)에 따라 예약 ID 없는 fence는 HTTP `RESERVATION_FENCED`와 Community O12로 표현한다. Community 종결의 동기 근거는 Asset HTTP 결과다. 승인 결정과 실제 효과는 `reservationId`를 업무 기준으로 삼고 접근 제한된 Asset 내부 감사의 불투명한 승인 ID로 연결한다. 연결 정보는 내부 메타데이터에 두고 HTTP·Kafka·공통 감사 스키마는 그대로 사용한다.

### 취소 접수와 통지 검증

사용자가 승인한 동작은 **접수하고 통지**다. 아래는 서비스 검증 시 확인할 수용 기준이다. [Community 결정 기록](../../contracts/common-platform/community-v0.1.0/DECISIONS_PENDING.md#11-개설권-확정-결과-미확인-중-취소-접수) · [상태 흐름과 정산 행렬](../../contracts/common-platform/community-v0.1.0/OPENING_FLOW.md#1-상태-흐름) · [Asset 확정·해제 계약](../../contracts/common-platform/asset-opening-v0.1.0/README.md#http-명령과-결과)

| 시나리오 | 수용 기준 |
|---|---|
| 확정 미확인 중 접수 | 원 개설 요청자 본인의 취소 의사를 영속 저장한 뒤 HTTP 202와 접수 ID를 반환하고 확정 결과 확인 중임을 알린다. 저장 실패 시 HTTP 202를 반환하지 않는다. 응답 유실·재시작 후 재전송을 포함한 중복 요청은 기존 접수의 동일한 접수 ID를 재현한다. 확정과 접수가 경합해도 확인된 결과를 대기 상태로 되돌리지 않는다. O5, 예약 ID, 동일 확정 키·입력을 유지하고 O7 전이·해제·자동 보상·정산 이벤트는 각각 0건이다. |
| 확정 성공 확인 | 같은 예약 ID의 O6, 원장 소모 1회를 확인한다. 요청자에게 취소 불가와 개설 계속을 통지한다. 해제·자동 보상·`FAILED/CANCELLED` 정산은 각각 0건이다. 활성화가 완료되면 O10과 논리 정산 이벤트 1건을 확인한다. |
| 확정 거부 확인 | 확정 거부 `ASSET_CONFIRM_REJECTED`와 처리 중 409를 구분한다. O7 `RESERVATION_FAILED` 및 기존 예약 ID로 해제를 요청한다. 해제 응답 유실 중 같은 해제 명령으로 재확인하고 요청자에게 해제 확인 중임을 표시한다. HTTP `RELEASED` 확인 전 `settledAt`·정산 이벤트·최종 통지가 없다. 확인 뒤 O13 `FAILED/RELEASED`, 해제 효과 1회, 논리 정산 1건과 개설 실패·예약 해제 통지를 확인한다. |
| 조회와 통지 | 원 개설 요청자 본인이 접수와 처리 결과를 조회할 수 있고 최종 처리 결과를 통지받는다. 타인에게 접수와 결과를 노출하지 않는다. 재요청·통지 재시도 후에도 최종 통지가 중복 표시되지 않으며, 통지 실패로 Asset 효과나 개설 정산을 반복하지 않는다. |

취소 접수·조회 API의 경로·메서드·응답과 조회의 세부 형식·접수 성공의 HTTP 202 외 상태 코드·멱등 키 규약, 접수 기록의 보존 기간·삭제 기준, 통지 채널과 재시도 규약은 미결이다.

## 서비스 검증 착수 조건

| 담당 | 확인할 선행 조건 |
|---|---|
| Asset·Community | Asset E6-01/V41-A1 및 Community V41-CM1의 대상 저장소·리비전, 테스트 실행 권한과 서비스 CI 확보. Community 저장소는 D-V41-13에 따라 개발 착수 때 `Team-JEGL/community-service`로 공개 생성한다. ROADMAP §4 E1-03과 [§7.5 V41-CM1](ROADMAP.md#75-v41로-새로-생기는-task-계획-미착수)에 착수 조건이 있다. 신규 저장소의 공개 생성과 필수 Secret scan CI는 Q-02(D-V41-15)를 따른다. adventure·ai-agent의 생성 시점과 이름(Q-32)은 미결이다. |
| infrastructure·platform-common | 격리 DB·브로커, 서비스 카탈로그·토픽·브로커 권한, 재현 가능한 테스트 데이터와 결함 주입 수단 확보. 배포 산출물과 테스트 서비스가 실제 소비하는 봉투 버전을 확인한다. |
| auth-service·Asset·Community | Client Credentials 테스트 클라이언트와 audience·허용 `client_id`·scope 승인. Asset에서 서명·issuer·시각·audience·토큰 종류·scope·허용 호출자 및 자산 소유권 확인. 계약의 scope 허용 목록은 비어 있으며 정산·보상 scope를 분리한다. 보상 호출 권한과 운영 승인 권한은 별개다. |
| 운영 정책·감사 권한 담당 | 승인 주체·범위·단계, 거부·만료 후 재승인, 보상 형태(Q-36·C1-P05), 감사 조회 권한·범위와 보존·삭제(D-B13·D-B16·Q-13·Q-36)는 미결이다. 격리 환경에서 대기·재시도 불변식을 검증하고, 실제 승인 권한 판정과 감사 조회는 정책 결정 및 접근 승인 뒤 검증한다. |

서비스 검증 결과에는 대상 리비전·환경, 주입 시점, HTTP와 Community 상태, 영속 효과·감사·Outbox 건수 및 Kafka ID를 남긴다. 감사 증적은 승인된 접근 범위에서 확보한다.
