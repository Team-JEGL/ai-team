# Activity 이벤트 계약 초안 (activity-v0.1.0-draft)

[DECISIONS D-V41-30~32](../../../docs/common-platfom/DECISIONS.md)과 [ROADMAP E2-01·E3-02](../../../docs/common-platfom/ROADMAP.md#4-신규-개발-task-목록)에 따라 감상 기록과 인증은 `activity-service`가 소유한다. `content-service`의 콘텐츠 메타데이터 이벤트는 E2-01의 콘텐츠 승인 여부 조회 모델에 사용한다.

| 항목 | 계약 |
| --- | --- |
| Kafka 토픽 | `activity.record.events` |
| CloudEvent `source` | `/activity-service` |
| CloudEvent `type` | `activity.record.created.v1`, `activity.record.verified.v1`(예약·미발행), `activity.record.corrected.v1` ([이벤트 계약 계획](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md)) |
| CloudEvent `specversion` | `1.0` |
| CloudEvent `subject` / `partitionkey` / Kafka key | `record/<recordId>` / `<recordId>` / `<recordId>` |
| CloudEvent `correlationid` | 필수(UUID v7, [EVENT_CONTRACT_PLAN §3](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md#3-필수-정책-구현-방식-v3-9)) |

`type`의 `v1`은 개별 이벤트의 버전이다. 봉투는 서비스와 도메인을 각각 허용하며 개별 이벤트의 정확한 source/type 조합과 payload는 아래 스키마에서 정의한다.

- [공통 봉투 1.4.0 제안](platform-common/schemas/cloudevent-envelope-1.4.0-proposed.schema.json)은 platform-common main의 고정 커밋 `00acb0329a3ebe0de375d39c2b87ab29e7a492d2`에 있는 1.3.0을 기준으로 `source`에 Activity 서비스, `type`에 Activity 도메인을 추가한다. `platform-common` `common-contracts 1.4.0`으로 이미 릴리스됐으며 `activity-service` `main`(`a93e5b8`)이 해당 배포 봉투를 검증에 사용한다. 공통 봉투 1.0.0~1.3.0과 T-0·E1·Community의 고정 사본·제안본, Asset의 1.3.0 참조는 각각 기존 버전을 유지한다.
- 공통 이벤트 스키마 (**생산자 계약 시험 전용**, `additionalProperties: false`, 소비자 런타임 검증에 사용하지 않음):
  - [`activity.record.created.v1.schema.json`](activity-service/events/schemas/activity.record.created.v1.schema.json)
  - [`activity.record.corrected.v1.schema.json`](activity-service/events/schemas/activity.record.corrected.v1.schema.json)
- 미결 정책 격리 목록: [DECISIONS_PENDING.md](DECISIONS_PENDING.md)

## E2-01 감상 기록 API 인증

`web-bff`는 `aud`에 `activity-service`가 포함된 사용자 Access Token을 전달한다. 조회(GET)는 `activity.record:read`, 생성·정정(POST)은 `activity.record:write`를 요구한다. 발급 대상과 grant는 [AUTH_INTERFACE §5](../v0.1.0-draft/auth-service/AUTH_INTERFACE.md#5-scope)와 [scope 카탈로그](../v0.1.0-draft/auth-service/scopes.yaml)를 따른다(D-V41-49).

## E2-01 감상 기록 조회 가시성

Q-07과 D-V41-50에 따라 열람자와 기록 작성자 중 어느 한쪽이라도 상대를 차단하면 서로의 감상 기록을 숨긴다. 타인의 `PUBLIC` 및 `FOLLOWERS` 기록에는 [social 내부 관계 일괄 조회](../e1-v0.1.0/social-service/INTERNAL_RELATIONSHIP_LOOKUP.md)를 적용한다. `svc-activity`가 `client_credentials`로 발급받은 `aud=social-service`, `scope=social.relationship.internal:read` 서비스 토큰을 사용한다.

- 조회 실패 또는 해당 작성자의 관계를 확인할 수 없는 응답은 fail-closed로 처리한다. 차단 여부가 불확실한 타인 기록은 공개 범위가 `PUBLIC`이어도 숨긴다.
- 본인 기록은 social 조회 결과와 무관하게 기존 규칙을 적용한다. 타인의 `PRIVATE` 기록은 숨긴다. 타인의 `FOLLOWERS` 기록은 차단이 없고 열람자가 작성자를 팔로우하는 경우에만 보여 준다.
- 숨긴 기록의 상세 조회는 없는 기록과 같은 `404 RECORD_NOT_FOUND`를 반환한다. 목록과 조회 결과에 포함하는 합계에서는 숨긴 기록을 제외한다. 응답에 차단 여부·방향이나 숨김 사유를 드러내지 않는다.

## 감상 첫 기록 이벤트 안정화 공통 계약 (DL-AC01 1단계)

아래 표는 이미 확정된 결정(`D-V41-25`, `D-V41-30~32`, `D-V41-49~50`, `D-V41-67`, `D-V41-69`, `D-V41-112`, `D-V41-125`, `D-V41-126`, `Duet-D07`)과 `activity-service` `main`(`a93e5b8`) 구현을 기준으로 **확정 계약**과 **미결 격리(`x-pending-decision`)**를 구분해 정리한다. 결정이 없는 정책은 임의로 정하지 않고 [DECISIONS_PENDING.md](DECISIONS_PENDING.md)에 정할 시점·기본 동작과 함께 격리한다. 자격증 시험·발급·정지는 이 문서의 범위가 아니다.

**현행 계약 유지 (설계 판단, `D-V41-125`·`D-V41-126` 반영):** 14일 안에 가입한 사용자의 유효 감상 기록이 기한(`recordedAt`) 안에 하나라도 있으면 런칭 기념 배지(`Duet-D07`) 조건을 만족하므로, 설계 판단으로 **`activity-service`에 별도의 첫 기록 필드·새 이벤트·유일 제약 테이블은 지금 만들지 않는다.**

| 항목 | 확정 계약 (현재 기준) | 미결 격리 (`x-pending-decision`) |
| --- | --- | --- |
| 같은 사용자와 콘텐츠의 첫 기록 판정 기준 | `D-V41-32`에 따라 `(userId, contentId, viewedOn)`이 일별 멱등키다. 같은 키 재요청은 기존 기록을 `200 OK`로 반환하고 이벤트를 새로 발행하지 않는다. 날짜가 다르면 새 회차 기록을 생성한다. `platform`(`WEB`·`PROJECT_B`)은 출처 표시 전용이며 중복·첫 기록 판정에 쓰지 않는다. 1차 인증 상태·수준은 `SELF_REPORTED`이며 최소 수준은 소비 도메인이 정한다(`D-V41-31`). `D-V41-125`·`D-V41-126`에 따라 `Duet-D07`은 14일 내 가입 사용자의 유효 기록(`recordedAt` 기한 내, `SELF_REPORTED`·모든 공개 범위 인정)이 하나라도 있으면 충족되므로 현행 `activity.record.created.v1`에 첫 기록 필드를 추가하지 않는다. API 응답 `round`는 조회 시 `(viewed_on, id)` 순으로 동적 계산된다. | [`AC-D01`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(콘텐츠별 첫 기록 확정 축 및 `viewedOn` 날짜 경계·시간대), [`AC-D02`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(향후 첫 기록 표현 방식), [`AC-D08`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(`E3-02` 착수 전: 챌린지에서 같은 작품 재기록 집계 여부) |
| 삭제 후 재기록 | 현행 `activity-service` `main`과 이 계약에는 감상 기록 삭제 API와 삭제 이벤트가 없다. | [`AC-D03`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(삭제 기능 설계 시 삭제 후 재기록의 첫 기록 자격 처리). 계정 탈퇴 보관·삭제는 `D-V41-124`에서 계정·본인 글(30일 내 삭제)·접속 기록(90일 뒤 삭제) 기간만 부분 확정됐으며, 감상 기록 보관 기간과 `D-B13`(탈퇴 후 데이터 처리 보류)과의 충돌은 계속 `Q-14` 보류다. |
| 정정 | `POST /api/v1/viewing-records/{recordId}/corrections`는 감상일(`viewedOn`)만 정정하며 이력을 보존하고 `version`을 낙관적 잠금으로 증가시킨다. 정정 대상 날짜에 이미 같은 `(userId, contentId, viewedOn)` 기록이 있으면 `409 RECORD_DATE_TAKEN`으로 거부한다. 성공 시 같은 `recordId`로 `activity.record.corrected.v1`(`recordVersion >= 2`)을 발행한다. E3-02 1차 `challenge-service`는 `corrected.v1`을 소비하지 않는다. | [`AC-D04`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(날짜 정정 시 첫 기록 귀속 불변 여부, 기간·창 경계 이동에 따른 소비자 재계산·취소 정책, 날짜 외 필드 정정 허용 여부) |
| 공개 범위 변경 | 생성 시 기본 공개 범위는 `PRIVATE`이며 `FOLLOWERS`·`PUBLIC`을 선택할 수 있다(`D-V41-32`). 런칭 기념 배지(`Duet-D07`)는 `PRIVATE`를 포함한 모든 공개 범위를 인정한다(`D-V41-126`). 현행 계약과 구현에는 공개 범위 변경 API·이벤트가 없으며, 동일 `(userId, contentId, viewedOn)` 재요청은 기존 `visibility`를 바꾸지 않는다. | [`AC-D05`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(`Duet-D07` 외 챌린지 등 도메인 적격 기준 및 추후 공개 범위 변경 시 소비자 처리) |
| 콘텐츠 승인 전 기록 | `D-V41-32`·`D-V41-67` 및 `activity-service` `JdbcActivityStore.kt:67-72`에 따라 `content.catalog.events`(v2·`item-updated.v1`, `data.version` 단조 비교)로 유지하는 로컬 조회 모델 `content_reference`에서 생성 시점 `review_status = 'APPROVED'`인 콘텐츠만 기록할 수 있다(공급처 확인 자동 승인 포함). 승인 전이거나 승인 후 반려(`REJECTED`)된 콘텐츠의 신규 기록 요청은 모두 `422 CONTENT_NOT_APPROVED`로 즉시 거부하며 기록과 이벤트를 생성하지 않는다. `D-V41-112`에 따라 상세 조회만 하고 저장하지 않는 AniList 항목은 `content_reference`에 존재하지 않으므로 단독 기록할 수 없다. | [`AC-D06`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(승인 취소된 콘텐츠의 기존 기록 처리 및 미승인 대기 기록 재개 기능 도입 여부) |
| 동시 요청 1회 확정 | 같은 `(userId, contentId, viewedOn)` 동시 요청은 DB 유일 제약(`viewing_record_daily`)으로 1건만 생성하고 `activity.record.created.v1`도 1건만 Outbox에 기록한다. `D-V41-125`에 따라 `Duet-D07`은 기한 내 유효 기록 1건으로 충족되므로 별도의 첫 기록 유일 제약 테이블은 지금 만들지 않는다. | [`AC-D07`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(향후 콘텐츠별 첫 기록 1회 확정이 필요한 시점에 생산자 유일 제약 테이블 도입 여부 결정) |
| 중복·역순 수신 소비자 기준 | `D-V41-25`와 [EVENTS.md](../v0.1.0-draft/platform-common/EVENTS.md)에 따라 Outbox는 **at-least-once**로 전달하며 재발행 시 같은 CloudEvent `id`를 유지한다. 같은 `recordId` 안에서는 `outbox_event.sequence(= record.version)` 순으로 최초 발행 순서를 보장하지만, **`partitionkey = recordId`이므로 서로 다른 `recordId` 간에는 파티션과 도착 순서가 보장되지 않는다.** 소비자는 아래 소비자 규칙을 모두 지켜야 한다. | [`AC-D08`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(`E3-02` 착수 전: 챌린지에서 같은 작품 재기록 집계 여부), [`AC-D09`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(`DL-R03` 착수 전: 정식 출시일·14일 경계 시간대·가입 시각 기준) |
| 기존 이벤트와의 호환 | [EVENT_CONTRACT_PLAN §4.1](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md#41-이벤트)에 따라 토픽 `activity.record.events`, 봉투 `1.4.0`, `source=/activity-service`, `subject=record/<recordId>`, `partitionkey=recordId`, `correlationid` 필수 및 기존 `activity.record.created.v1`·`activity.record.corrected.v1`의 필수 필드와 의미를 유지한다. `D-V41-125`에 따라 첫 기록 필드·새 이벤트·유일 제약 테이블과 새 scope·새 Kafka 토픽·새 ACL을 지금 만들지 않는다. | [`AC-D02`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)(향후 콘텐츠별 첫 기록 표현 필요 시 v1 유지 vs 선택 필드 추가 vs 별도 이벤트/v2 선택) |

### 소비자 공통 규칙 (중복·역순·호환)

1. **봉투 및 라우팅 검증:** `specversion == "1.0"`, `source == "/activity-service"`, `datacontenttype == "application/json"`, `subject == "record/<data.recordId>"`, `partitionkey == data.recordId`, Kafka record key == `partitionkey`, `dataschema == "urn:team-jegl:contracts:activity-service:event:<type>"`를 확인한다.
2. **Inbox 중복 제거:** 모든 소비자는 CloudEvent `id`(UUID v7)를 상태 변경과 같은 트랜잭션의 Inbox 테이블에 기록해 동일 `id` 재수신을 멱등 무시한다(`D-V41-25`).
3. **비즈니스 멱등 키:** 재발행·재생·서로 다른 기록 경합에도 부수 효과가 중복되지 않도록 소비 도메인의 비즈니스 키 Unique 제약을 함께 둔다(예: `challenge-service`의 `(event_id, challenge_id, user_id)` 및 `completion(participation_id, sequence)`, `reward-service`의 `reward_inbox(event_id)` 및 `max_award_count = 1`(`D-V41-19`)·`(user_id, badge_id, award_sequence)`).
4. **동일 `recordId` 내 버전 비교:** `activity.record.created.v1`은 해당 `recordId`의 버전 `1`에 해당하고, `activity.record.corrected.v1`은 `data.recordVersion >= 2`를 가진다. `recordId` 상태를 투영하는 소비자는 마지막 적용 버전 이하의 이벤트를 폐기한다(`D-V41-25`).
5. **서로 다른 `recordId` 간 도착 순서 비의존:** `partitionkey = recordId`이므로 소비자는 먼저 도착한 `activity.record.created.v1`이 같은 사용자 또는 같은 `(userId, contentId)`의 첫 기록이라고 가정해서는 안 된다.
6. **전방 호환(생산자 스키마 분리):** `activity.record.created.v1.schema.json`과 `activity.record.corrected.v1.schema.json`은 `additionalProperties: false`가 적용된 **생산자 계약 시험 전용 스키마**이며, **소비자는 런타임 검증에 이 스키마를 사용하지 않는다.** 소비자는 모르는 선택 필드, 모르는 enum 값, 관심 없는 `type`을 오류로 실패시키지 않고 무시·커밋한다([EVENTS.md §1](../v0.1.0-draft/platform-common/EVENTS.md#1-봉투-cloudevents-10-json-structured-mode)).

## Challenge SYSTEM_EVENT 입력

| 입력 | E3-02 자동 진행 |
| --- | --- |
| `activity.record.created.v1` | 1차 입력. 해당 챌린지의 유효성 조건과 최소 인증 수준을 충족할 때 진행을 반영한다. |
| `activity.record.verified.v1` | 후속 인증 이벤트. 1차 자동 진행 입력 목록에서 제외한다. |
| `activity.record.corrected.v1` | 후속 정정 이벤트. 진행 재계산·취소 정책은 후속 계약([`AC-D04`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리))에서 정의한다. |

`challenge-service`는 `SYSTEM_EVENT` 진행에 한해 첫 행의 이벤트를 소비하며, 동일 Activity 이벤트 재수신으로 진행이 중복 반영되지 않아야 한다. E2-01 1차 기록의 인증 상태와 수준은 각각 `SELF_REPORTED`다. 최소 수준은 소비 도메인이 정하므로 더 높은 수준이 필요한 챌린지의 진행 조건을 이 입력만으로 충족할 수 없다. 같은 작품을 다른 날짜에 다시 기록했을 때 챌린지 진행을 추가로 셀지 여부는 `E3-02` 착수 전에 정한다([`AC-D08`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)). 수동 진행과 반복형 초기화 시각·시간대(Q-16/D-B09)는 기존 Challenge 계약을 따른다.

## Reward 소비 입력 (DL-R03 / Duet-D07)

[DUET_LAB_IMPLEMENTATION_PLAN DL-R03](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md)과 [DECISIONS Duet-D07·D-V41-125·D-V41-126](../../../docs/common-platfom/DECISIONS.md#런칭-기념-배지duet-d07-첫-기록-조건-2026-12-30)에 따라 `reward-service`는 공개 조건인 런칭 기념 배지(정식 출시일부터 14일 안에 가입하고 첫 기록) 평가에 `activity.record.events`의 `activity.record.created.v1` 소비를 연계한다.

- **확정 조건 (`D-V41-125`·`D-V41-126`):** 가입과 첫 감상 기록 모두 정식 출시일부터 14일 안에 있어야 하며, 기록 기한은 `viewedOn`이 아니라 서버의 `recordedAt`으로 판정한다. `SELF_REPORTED` 기록과 `PRIVATE`를 포함한 모든 공개 범위(`PRIVATE`·`FOLLOWERS`·`PUBLIC`)를 인정한다. 14일 안에 가입한 사용자의 유효 감상 기록이 기한 안에 하나라도 있으면 조건을 만족하므로(`max_award_count = 1`, `D-V41-19`), `activity-service`에 첫 기록 필드·새 이벤트·유일 제약 테이블은 지금 만들지 않는다.
- `reward-service`는 배지 정의의 `max_award_count = 1`(`D-V41-19`)과 `launch_flag` 차단 규칙(`D-V41-110`)을 유지한다.
- **가입 시각 출처 부재:** `activity.record.created.v1`에는 사용자의 가입 시각이 포함되지 않으며, 현재 `reward-service`는 `auth.account.events` 등 계정 이벤트를 구독하지 않는다. 따라서 `Duet-D07`의 "정식 출시일부터 14일 안에 가입" 조건을 판정하려면 가입 시각 입력 출처가 별도로 필요하다.
- **두 토픽 도착 순서 처리:** 가입 시각을 계정 이벤트 토픽에서 소비하고 감상 기록을 `activity.record.events`에서 소비할 경우 두 토픽 간 도착 순서는 보장되지 않는다. 감상 기록 이벤트가 계정 이벤트보다 먼저 도착하거나 그 반대로 도착하더라도 조건 판정이 누락·오거절되지 않도록 두 토픽 도착 순서 처리 기준이 필요하다.
- **남는 미결 (`AC-D09`):** 정식 출시일, 14일 경계 시간대, 그리고 '가입' 시각을 가입 신청 시점으로 볼지 계정 활성화 시점으로 볼지는 `DL-R03` 착수 전에 정한다([`AC-D09`](DECISIONS_PENDING.md#2-미결-결정--x-pending-decision-격리)).
- **추가 Kafka ACL과 별도 운영 승인:** `challenge-service`와 `reward-service`의 `activity.record.events` 실제 구독과 `reward-service`의 계정 이벤트 토픽 추가 구독(도입 시)에는 `infrastructure`의 소비자·DLT·추가 Kafka ACL 선언과 별도 운영/MN56 적용 승인이 필요하다(이 계약에서는 새 토픽·ACL·scope를 추가하지 않는다).

검증은 [공통 플랫폼 계약 로컬 검증](../README.md)을 따른다.
