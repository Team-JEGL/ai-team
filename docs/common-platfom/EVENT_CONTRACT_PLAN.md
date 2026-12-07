# Event & API Contract Plan — v3.0

v3 §9(Event Architecture)와 §14의 "API 및 이벤트 계약 변경 계획"을 다룬다. 이벤트 기술 규칙(CloudEvents, Outbox, Inbox, 파티션 키 등)은 [DEVELOPMENT_STANDARDS](DEVELOPMENT_STANDARDS.md#kafka)를 그대로 따른다. 이벤트 봉투와 기존 스키마 초안은 계약 초안 v0.1.0-draft에 있다(`.ai/cezar/artifacts/c5a31a0c-…/contracts/`, Git 미추적, 리뷰 전).

원칙: **기존 Topic, 이벤트 type, API 경로, Flyway 마이그레이션은 바꾸거나 지우지 않는다.** 바꿔야 하는 경우 새 이름이나 새 버전을 추가하고, 소비자가 옮겨 간 뒤 사용자 승인을 받아 폐기한다.

## 1. 현재 Topic 목록 (코드 기준)

| Topic | 생산자 (코드) | 이벤트 type (코드) | 소비자 (코드) | DLT (코드) |
|---|---|---|---|---|
| `auth.account.events` | auth-service | `auth.account.activated.v1` | user-service | user: `USER_PROFILE_DEAD_LETTER_TOPIC` 환경 변수 |
| `challenge.participation.events` | challenge-service | `challenge.participation.completed.v1` | reward-service, notification-service(`.web` 그룹) | reward: `challenge.participation.events.reward-service.dlt`, notification: 환경 변수 |
| `reward.level.events` | **없음** | (`reward.level.increased.v1` 소비만 구현) | notification-service | 위와 같음 |
| `badge.award.events` | **없음** | (`badge.award.granted.v1` 소비만 구현) | notification-service | 위와 같음 |
| 내부 발송 Topic | notification-service | `{"deliveryId"}` 내부 메시지 | notification-service | `NOTIFICATION_DLT_TOPIC` |

계약 초안에만 있고 코드에 없는 Topic은 `user.profile.events`, `reward.experience.events`, `reward.point.events`, `notification.delivery.events`다. 어느 것도 운영에 배포된 적이 없다. Production 배포 이력은 없다(Phase 14 미착수, OCI 배포 증거 없음).

## 2. v3 Topic 후보와 기존 Topic의 대응

| v3 후보 | 결정 제안 | 이유 |
|---|---|---|
| `auth.account.events` | **유지**(기존과 같음) | — |
| `user.profile.events` | **유지**(초안과 같음) | — |
| `social.relationship.events`, `social.recommendation.events` | 채택(신규) | — |
| ~~`social.group.events`~~ | **대체됨(community.* 로 이전)**. v3 당시 채택 후보였으나 D-V41-07(2026-12-02)에 따라 `community.space.events`·`community.membership.events`로 옮겼다(8.3). 발행 이력 없음 | 이력으로만 남김 |
| `content.catalog.events`, `content.preference.events` | 채택(신규) | — |
| `activity.record.events` | 채택(신규) | — |
| `challenge.participation.events` | **유지**(기존과 같음) | — |
| `challenge.competition.events` | 채택(신규) | — |
| `schedule.events` | 채택(신규). `<domain>.<aggregate>.events` 규칙의 예외로 기록 | v3 원문 이름을 존중 |
| `deliberation.procedure.events`, `deliberation.resolution.events` | 채택(신규) | — |
| `moderation.report.events`, `moderation.sanction.events` | 채택(신규) | — |
| `asset.transaction.events` | 채택(신규) | POINT 변동은 여기로 옮긴다 |
| `commerce.transaction.events`, `commerce.auction.events` | 채택(신규) | — |
| `reward.grant.events` | 채택(신규). reward → asset 지급 전달 | 사용자 결정 "지급은 Kafka 이벤트" |
| `notification.events` | 보류. 초안의 `notification.delivery.events`를 유지하자고 제안 | 기존 이름을 함부로 바꾸지 않는다(v3 §9). 필수 소비자가 없어 급하지 않다(D-V3-04) |
| (v3 목록에 없음) `reward.level.events`, `reward.experience.events` | **유지** | notification이 이미 `reward.level.events`를 소비한다 |
| (v3 목록에 없음) `badge.award.events` | **유지**. 배포 주체는 reward-service(Badge 모듈)로 바뀌지만 **봉투 식별자는 그대로 둔다**: `source=/badge-service`, `dataschema=urn:team-jegl:contracts:badge-service:event:badge.award.granted.v1`, `subject=award/<awardId>` | notification-service `f8da7ad`의 `WebNotificationEvents.kt`가 `source`와 `dataschema`를 서비스 이름(`badge-service`)과 완전히 일치하는지 검사하고, 다르면 `INVALID_EVENT`로 거부한다. CloudEvents의 `source`는 배포 단위가 아니라 이벤트의 발생 맥락이므로, Badge 모듈의 논리 이름을 유지해도 된다(4.1-4) |
| (v3 목록에 없음) `reward.point.events` | 생산하지 않고 계약에서 폐기 | 한 번도 발행된 적이 없다. POINT는 asset 소유다 |

## 3. 필수 정책 구현 방식 (v3 §9)

| 정책 | 현재 구현 | 목표 |
|---|---|---|
| Transactional Outbox | 서비스별 자체 구현: auth `activation_outbox`, challenge `completion_outbox`, notification `email_request` | 신규 서비스는 공통 테이블 형태(`outbox_event`: id, topic, key, payload, created_at, published_at)를 쓴다. platform-common의 선택형 구현은 T-A 이후 검토 |
| Inbox | user `profile_inbox`, reward `reward_inbox`, notification `delivery_inbox`·`web_notification.event_id UNIQUE`, challenge `progress_inbox` | 소비자마다 `event_id` Unique. 상태 변경과 같은 트랜잭션에 둔다 |
| Idempotency | HTTP `Idempotency-Key`(reward 차감, notification 이메일, challenge 요청). 이벤트는 비즈니스 키 Unique | 자산·거래·지급은 비즈니스 멱등 키를 필수로 한다(MIGRATION_PLAN 3장 키 규칙) |
| Event Versioning | type 접미사 `.vN` | 비호환 변경은 새 버전을 병행 발행한다(4장) |
| Retry | Spring Kafka 재시도(common-kafka 설정, reward 1초 × 2회, notification 지수 백오프) | 서비스별로 설정하고 비멱등 처리는 재시도하지 않는다 |
| Dead Letter Queue | 소비자별 DLT(`<topic>.<consumer>.dlt`, reward 구현) | 구현 방식을 표준으로 제안(D-V3-05, 초안 D-C16 대체) |
| Correlation ID / Causation ID | 봉투 초안에 `correlationid`(권장)와 `causationid`(조건부 필수) 정의 | 모든 신규 이벤트에 `correlationid` 필수. 다른 이벤트나 실행 요청이 원인이면 `causationid` 필수 |
| Audit Trail | 없음(GAP-23) | 서비스별 `audit_log`(actor PrincipalRef, action, target ResourceRef, correlationid, 시각) + 운영자 행위·제재·자산 이동 전부 기록 |
| 분산 작업 상태 추적 | 없음 | deliberation Execution 상태(Pending~Failed)와 commerce Settlement를 Saga 상태 테이블로 관리한다. 실패하면 보상 요청 이벤트를 보낸다 |

## 4. 호환성 규칙과 기존 계약 변경 계획

### 4.1 이벤트

1. 기존 v1 type의 필수 필드는 지우거나 의미를 바꾸지 않는다. 선택 필드 추가는 허용한다. 소비자는 모르는 필드와 enum 값을 허용한다(초안 규칙).
2. `challenge.participation.completed.v1`은 `userId`를 필수로 갖는다. 그룹·전체 참여(PrincipalRef가 GROUP)를 표현하려면 `challenge.participation.completed.v2`(participant: PrincipalRef, contributions[])를 추가한다. 개인 참여는 v1과 v2를 함께 발행한다. reward와 notification이 v2로 옮겨 간 뒤 v1 중단을 따로 승인받는다. 병행 기간에도 같은 완료에 대한 지급과 알림은 한 번만 일어나야 한다. 이를 위해 소비자는 type이 아닌 `completionId` 기반 비즈니스 키로 중복을 막는다. 테스트 기준은 [ROADMAP 4.2](ROADMAP.md#42-작업-표)의 E3-01에 있다.
3. 보상 스냅샷의 `rewards[].kind`에 `ITEM`을 추가하는 것은 enum 확장이다. 현재 reward 소비자는 모르는 보상 종류를 건너뛰도록 구현돼 있어 v1을 유지할 수 있다(reward README).
4. **배지 이벤트 봉투 호환(E3-04 선행 조건).** reward-service의 Badge 모듈은 `badge.award.granted.v1`을 기존 봉투 식별자 그대로 발행한다. 값은 `source=/badge-service`, `dataschema=urn:team-jegl:contracts:badge-service:event:badge.award.granted.v1`, `type`·`subject`·`partitionkey` 규칙 모두 계약 초안과 같다. 계약 초안의 `badge-service/events/`는 reward-service 저장소 `contracts/events/`로 옮기되 스키마 `$id`와 `const` 값은 바꾸지 않는다. 다음 계약 테스트를 둔다.
   - (a) reward 생산자 테스트: 발행 이벤트가 초안 스키마를 통과한다. 또 notification `WebNotificationEvents`와 같은 속성 검사(`source`, `dataschema`, `subject`, `partitionkey`, Kafka key, Topic)를 통과한다.
   - (b) notification 소비자 회귀 테스트: reward가 만든 예시 픽스처를 notification 테스트에 추가해 `BADGE_AWARDED` 알림 1건이 생성된다.
   - (c) 음성 테스트: `source=/reward-service`로 바꾼 예시는 현재 소비자가 거부함을 기록한다. 실수로 식별자를 바꾸면 이 테스트가 잡는다.
   - 나중에 `source`를 `/reward-service`로 바꾸려면 순서를 지킨다. ① notification이 두 값을 모두 받도록 바꿔 먼저 배포하고 양쪽 봉투 테스트를 통과시킨다. ② 그 뒤 생산자를 바꾼다. ③ 옛 값 수용 제거는 별도 승인으로 한다. 이 변경은 v3 범위에서 필요하지 않으므로 계획에 넣지 않는다.

### 4.2 API

| 대상 | 계획 |
|---|---|
| 기존 `/api/v1/*` 경로 | 전부 유지. 기능 추가는 새 경로나 선택 필드로 한다 |
| reward `GET /api/v1/rewards/me`의 `pointBalance` | 쓰기 중지 상태(C5, MIGRATION_PLAN 3.3)에서 asset 기반 호환 조회로 바꾼다. 응답 스키마와 필드 이름은 그대로 둔다. 이후 deprecated로 표시하고, 제거는 소비자 확인과 사용자 승인 뒤에 한다. 현재 이 API를 부르는 서비스는 없다(web-bff는 user-service만 호출). 그래도 계약은 유지한다 |
| reward `GET /api/v1/point-ledger-entries`(cursor·limit 페이지), `POST /api/v1/point-debits` | 원장 조회는 C5에서 asset 호환 조회로 바꾼다. 기존 응답 형식, 정렬, 커서를 유지한다(asset `sequence` 이어 붙이기, MIGRATION_PLAN 3.4). 차감은 **C6(asset 쓰기 개시)와 같은 시점에** asset 지갑 차감으로 넘긴다. 쓰기 중지(`FROZEN`) 동안에는 503 `POINT_MIGRATION_IN_PROGRESS`를 돌려준다. 멱등 키는 소비되지 않는다. 기존 의미(UUID v7 `Idempotency-Key`, 처리 중 409, 같은 요청 재호출 시 기존 항목, 입력 변경 422, 롤백된 키 재시도 가능)를 유지하며, 검증은 MIGRATION_PLAN 3.5-C로 한다. 새 허용 클라이언트는 등록하지 않는다. deprecated를 거쳐 승인 후 제거한다 |
| user `GET /api/v1/profiles/me` | 유지. 타인 조회는 `GET /api/v1/profiles/{userId}`, 검색은 `GET /api/v1/profiles?query=`로 추가한다. 공개 범위 필터를 적용한다 |
| 비호환 변경 | `/api/v2/…`를 병행 운영한 뒤 v1 폐기를 승인받는다 |
| 서비스 전용 API | 초안 D-C07의 제안(scope로 구분, Nginx 외부 차단)을 유지한다 |

### 4.3 공통 참조 모델 (v3 §7) 스키마 초안

platform-common 계약 산출물로 배포한다(T-A). Enum이 아닌 패턴으로 확장성을 보장한다.

```json
{
  "PrincipalRef": {"type": "object", "required": ["type", "id"], "additionalProperties": false,
    "properties": {"type": {"enum": ["USER", "GROUP", "SYSTEM"]}, "id": {"type": "string", "format": "uuid"}}},
  "ParticipationScope": {"enum": ["INDIVIDUAL", "GROUP", "GLOBAL"]},
  "ResourceRef": {"type": "object", "required": ["namespace", "type", "id"], "additionalProperties": false,
    "properties": {
      "namespace": {"type": "string", "pattern": "^[a-z][a-z0-9-]{1,39}$"},
      "type": {"type": "string", "pattern": "^[a-z][a-z0-9-]{1,39}$"},
      "id": {"type": "string", "minLength": 1, "maxLength": 128}}}
}
```

- `namespace` 예시: `platform`(공통 플랫폼 서비스), `project-c`(외부 프로젝트). `type` 예시: `content`, `group`, `challenge`, `competition`, `schedule`, `collection`, `procedure`, `item`. 새 프로젝트나 리소스 종류가 생겨도 스키마를 바꾸지 않는다.
- `id`를 UUID로 제한하지 않는 이유는 외부 프로젝트 식별자를 받기 위해서다. 공통 플랫폼 리소스는 UUID v7을 쓴다.
- 존재 여부, 접근 권한, 실행 가능 여부는 소유 도메인이 검증한다(v3 §7).
- PrincipalRef의 type은 v3가 USER·GROUP·SYSTEM으로 고정했으므로 enum으로 둔다.

## 5. 신규 Topic의 초기 이벤트 type (계약 작성 대상)

이름은 후보다. 각 Phase의 계약 작업(C-1 등)에서 스키마와 예시를 함께 확정한다.

| Topic | 초기 type | Phase |
|---|---|---|
| `user.profile.events` | `user.profile.created.v1`, `user.profile.updated.v1` | E1 |
| `social.relationship.events` | `social.follow.created.v1`, `social.follow.deleted.v1`, `social.follow.requested.v1`, `social.block.created.v1` | E1 |
| ~~`social.group.events`~~ (superseded, D-V41-07) | ~~`social.group.created.v1`, `social.group.member-joined.v1`, `social.group.member-left.v1`, `social.group.role-changed.v1`~~ → `community.space.events`·`community.membership.events`(8.3) | E1 |
| `content.catalog.events` | `content.item.registered.v1`, `content.item.approved.v1`, `content.item.updated.v1` | E1 |
| `activity.record.events` | `activity.record.created.v1`, `activity.record.verified.v1`, `activity.record.corrected.v1` | E2 |
| `schedule.events` | `schedule.entry.created.v1`, `schedule.entry.changed.v1`, `schedule.attendance.changed.v1`, `schedule.reminder.due.v1` | E2 |
| `challenge.competition.events` | `challenge.competition.started.v1`, `challenge.competition.finished.v1` | E3 |
| `reward.grant.events` | `reward.grant.issued.v1` (kind EXPERIENCE·POINT·BADGE·ITEM, grantId, recipient PrincipalRef, source ResourceRef) | E3(XP·배지), E6(POINT·ITEM) |
| `content.preference.events` | `content.rating.changed.v1`, `content.ranking.changed.v1`, `content.collection.changed.v1` | E4 |
| `social.recommendation.events` | `social.letter.sent.v1`, `social.letter.read.v1`, `social.letter.reacted.v1` | E4 |
| `deliberation.procedure.events` | `deliberation.procedure.opened.v1`, `…stage-changed.v1`, `…closed.v1` | E5 |
| `deliberation.resolution.events` | `deliberation.resolution.finalized.v1`, `deliberation.execution.requested.v1` | E5 |
| `asset.transaction.events` | `asset.wallet.credited.v1`, `asset.wallet.debited.v1`, `asset.item.granted.v1`, `asset.transfer.completed.v1`, `asset.reservation.changed.v1` | E6 |
| `commerce.transaction.events` | `commerce.order.completed.v1`, `commerce.trade.settled.v1`, `commerce.gift.sent.v1` | E6 |
| `moderation.report.events` | `moderation.report.received.v1`, `moderation.case.opened.v1` | E7 |
| `moderation.sanction.events` | `moderation.sanction.decided.v1`, `moderation.sanction.lifted.v1` | E7 |
| `commerce.auction.events` | `commerce.auction.opened.v1`, `commerce.bid.placed.v1`, `commerce.auction.closed.v1` | E8 |

## 6. 실행 요청 (Deliberation Execution) 패턴

v3 §6.9는 승인된 명령과 실행 핸들러만 쓰도록 요구한다. 다음과 같이 제안한다(D-V3-03).

1. `deliberation.execution.requested.v1`에는 `commandType`, `target`(ResourceRef), `parameters`, `resolutionId`, `executionId`를 담는다. `commandType`은 대상 서비스가 계약으로 공개한 목록에 있는 값만 허용한다. 예시는 `schedule.create-entry`, `challenge.create`, `challenge.request-change`, `social.request-rule-change`, `asset.review-item-proposal`, `moderation.review-verdict`, `commerce.request-restoration`이다.
2. 템플릿에는 commandType 키만 들어간다. URL과 코드는 넣을 수 없다. 템플릿 검증기가 등록되지 않은 키를 거부한다.
3. 대상 서비스는 권한과 유효성을 스스로 검증한다. 결과는 자기 Topic에 `…execution-accepted/rejected` 이벤트로 보낸다. deliberation은 이를 소비해 Execution 상태를 갱신한다.
4. 플랫폼 제재와 강제 자산 이전 commandType은 moderation만 발행할 수 있다. 일반 거버넌스 절차는 이를 요청할 수 없다(v3 §6.9 Governance).

## 7. V4.1 공통 연동 / Migration (원문, 2026-12-01)

V4.1 지침 11절 원문이다. 제목 수준만 낮췄다. 기존 계약과의 대조는 8장에 있다.

### 11. 공통 연동 / Migration

- 서비스별 DB 소유권, 타 서비스 DB 직접 접근 금지. 기존 PrincipalRef(USER/GROUP/SYSTEM), ResourceRef, ParticipationScope 계약 유지, 공간 참조 및 AI actorKind 호환 확장. GLOBAL 참여 범위와 소유 주체 구분.
- Kafka 도메인별 토픽, 기존 명칭 조사 전 변경 금지. envelope eventId/type/schemaVersion/occurredAt/actorRef/subjectRef/correlationId/causationId/payload, Outbox/Inbox, idempotency, retry/DLQ, 감사, 순서/중복/분산 실패 대응. 민감 원문 최소화.
- 신규 계약 후보: community.space.events, community.membership.events, community.policy.events, activity.record.events, asset.transaction.events, reward.grant.events, adventure.events, ai.agent.events, schedule.events. 후보 이름이며 실제 계약과 대조 후 확정. AI 명령과 도메인 이벤트 구분.
- Migration: Group→Community, Reward 기존 포인트→Asset, 기존 공개/공간 없는 레코드 안전 기본값 백필. 호환 API, 검증/대사, 전환, rollback. 운영 데이터 자동 삭제 금지.

## 8. V4.1 envelope·Topic과 기존 계약의 대조 (2026-12-01)

근거는 다음과 같다.
- platform-common `common-contracts` 1.0.0(main `d59dc34`)
- 봉투 1.1.0: platform-common #5(2026-12-03 병합, `a90da95`), ai-team `contracts/common-platform/e1-v0.1.0/platform-common/schemas/cloudevent-envelope-1.1.0-proposed.schema.json`
- infrastructure `config/kafka/topic-contracts.json`(#7)

**CloudEvents 유지 + 매핑은 확정됐다**(Q-29, 사용자 결정 2026-12-02, DECISIONS D-V41-10). 아래 표의 매핑은 그 확정 방향이고, actorRef 위치·`source` 허용 방식·`adventure.events` 이름은 권장안이며 봉투 1.2.0 계약 리뷰에서 정한다. **기존 Topic 이름, type, 봉투 속성 이름은 바꾸지 않는다**(V4.1 §11 "기존 명칭 조사 전 변경 금지", 이 문서 원칙).

### 8.1 envelope 필드 대응

| V4.1 후보 | 1.0.0 / 1.1.0 봉투 | 같음 여부 | 권장 |
|---|---|---|---|
| eventId | `id`(UUID v7, Inbox 중복 제거 키) | 같음 | 매핑만 |
| type | `type`(`<domain>.<aggregate>.<event>.vN`, Topic 접두어와 일치) | 같음 | 매핑만 |
| schemaVersion | `type`의 `.vN` 접미사와 `dataschema` URN(`…:event:<type>`) | 표현 방식만 다름 | 별도 속성을 추가하지 않는다. 봉투 자체 버전은 스키마 `$id`(1.0.0, 1.1.0)로 관리한다 |
| occurredAt | `time`(UTC, `Z`) | 같음 | 매핑만 |
| actorRef | **없음.** 일부 이벤트의 `data`에 있음(E1 social `ActorContext{principal, executedBy, authority}`) | 대응 없음 | 봉투 1.2.0 계약 리뷰에서 정한다(Q-29 세부). (1) 봉투 1.2.0에 **선택** 확장 속성 `actorref` 추가, 또는 (2) `data.actor`(PrincipalRef + `actorKind` USER/AI/SYSTEM)를 신규 이벤트 표준 필드로 지정. 권장은 (2)다. 이미 E1 계약이 data 안에 두고 있고, 봉투 변경 없이 AI actorKind를 확장할 수 있기 때문이다(V4.1 §11 "AI actorKind 호환 확장") |
| subjectRef | `subject`(`<aggregate>/<uuid>`) + `partitionkey` | 의미 같음. 형식은 문자열 | 매핑만. ResourceRef가 필요한 소비자는 `data`의 ResourceRef를 쓴다 |
| correlationId | 확장 속성 `correlationid` | 같음 | 신규 이벤트 필수(3장 규칙 유지) |
| causationId | 확장 속성 `causationid` | 같음 | 다른 이벤트·명령이 원인이면 필수(3장 규칙 유지) |
| payload | `data` | 같음 | 매핑만 |
| (V4.1에 없음) | `source`, `dataschema`, `datacontenttype`, `specversion`, `traceparent` | 기존만 있음 | 유지. notification이 `source`·`dataschema`를 검사한다(4.1-4) |

CloudEvents 1.0 확장 속성 이름은 소문자 영숫자만 허용한다. 그래서 V4.1의 camelCase 이름을 속성 이름으로 그대로 쓸 수 없다. V4.1 이름은 문서·코드 안의 논리 이름으로 쓰고, 직렬화는 위 표를 따른다.

### 8.2 봉투 버전과 신규 생산자

| 버전 | 상태 | `source`·`type` 허용 | V4.1 영향 |
|---|---|---|---|
| 1.0.0 | main | auth, user, challenge, reward, badge, notification | 변경 없음 |
| 1.1.0 | main(platform-common #5 병합, 2026-12-03, `a90da95`). main CI success | + social, content | 충돌 없음. 독립 리뷰는 cezar task `135fc67b`·`2456d9f8`로 완료(GitHub 리뷰 기록이 아닌 cezar task 리뷰, ARCHITECTURE_GAP_ANALYSIS 9.3) |
| 1.2.0 (제안) | 제안 사본만 있다. ai-team `community-v0.1.0/PLATFORM_COMMON_CHANGES` 2장(#24 병합 `840ef90`)에 들어 있고, 허용 목록에는 community만 추가했다. platform-common에는 반영·배포되지 않았다(main `a90da95`) | + community, activity, schedule, asset, commerce, adventure, ai-agent 등. 또는 허용 목록 대신 패턴 `^/[a-z]+(-[a-z]+)*-service$` | Q-29 세부(1.2.0 계약 리뷰). 허용 목록을 유지하면 생산자가 늘 때마다 버전을 올려야 한다. 패턴으로 바꾸면 오타를 걸러내는 효과가 줄어든다. 권장: 계약 저장소의 서비스 목록과 대조하는 테스트를 두고 패턴으로 전환 |

### 8.3 V4.1 Topic 후보 대응

| V4.1 후보 | 기존 계획·선언 | 판단 |
|---|---|---|
| `community.space.events` | 선언 없음. 기능은 `social.group.events`(candidate, 미발행)에 있다. 계약: `community-v0.1.0`의 이벤트 3종(`created`·`status-changed`·`opening-settled`). V41-C1로 승인·병합됐다(#24 `840ef90`) | 채택(Q-27 안 A 확정, 2026-12-02). 계약은 승인됐다. infrastructure 선언에 `community.*`를 추가하고 `social.group.events`를 `superseded`로 바꾸는 일은 아직 하지 않았다(별도 PR, 2026-12-07 기준 `social.group.events`는 candidate). 생산자 구현과 발행은 없다 |
| `community.membership.events` | 위와 같음(`social.group.member-*`). 계약: 이벤트 4종 | 위와 같음 |
| `community.policy.events` | 선언 없음. 계약: `community.policy.updated.v1`(값은 싣지 않음). V41-C1 승인·병합 | 채택(계약). 선언 추가는 위와 같은 별도 PR |
| `activity.record.events` | 같은 이름(candidate) | 유지 |
| `asset.transaction.events` | 같은 이름(candidate) | 유지. 다중 재화 이벤트(`currencyId` 포함)를 이 Topic에 추가한다 |
| `reward.grant.events` | 같은 이름(candidate) | 유지. 보상 종류에 TITLE을 추가한다(V4.1 §8) |
| `adventure.events` | 없음 | 신규 후보. `<domain>.<aggregate>.events` 규칙의 예외다. D-V3-06(`schedule.events`)처럼 예외로 기록하거나 `adventure.quest.events`·`adventure.encounter.events`로 나눈다(Q-29 세부, 1.2.0 계약 리뷰) |
| `ai.agent.events` | 없음 | 신규 후보. 생산 서비스 이름(`ai-agent-service`)과 type 접두어(`ai.agent.*`)의 대응 규칙을 정해야 한다. AI 명령(작업 큐)과 도메인 이벤트를 분리한다(V4.1 §11) |
| `schedule.events` | 같은 이름(candidate, D-V3-06) | 유지 |

기존 Topic(`auth.account.events`, `challenge.participation.events`, `reward.level.events`, `reward.experience.events`, `badge.award.events`, `user.profile.events`)과 v3 후보는 그대로 둔다. V4.1 §11의 Outbox/Inbox, idempotency, retry/DLQ, 감사 요구는 3장 표와 같다. 추가 요구는 "민감 원문 최소화"다. 신규 이벤트 계약 리뷰에서 `data`에 원문 텍스트나 증거 본문을 넣지 않았는지 확인한다.
