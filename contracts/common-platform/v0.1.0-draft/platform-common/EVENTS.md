# 이벤트 계약 — CloudEvents 봉투와 Topic 카탈로그 (초안 v0.1.0-draft)

근거: DEVELOPMENT_STANDARDS(Kafka), ADR 014·015·016·017. 봉투 스키마: [`schemas/cloudevent-envelope.schema.json`](schemas/cloudevent-envelope.schema.json).
각 이벤트의 data 스키마·예시는 **생산 서비스 디렉터리**(`<service>/events/`)가 원본이다(서비스별 계약 소유).

## 1. 봉투 (CloudEvents 1.0, JSON structured mode)

- Kafka record **value** = CloudEvent JSON 전체. 헤더 `content-type: application/cloudevents+json; charset=UTF-8`.
- Kafka record **key** = `partitionkey` = 집계 ID(UUID v7 문자열). 같은 집계의 이벤트 순서는 파티션 내에서만 보장, Topic 간 순서는 가정하지 않는다.

| 속성 | 필수 | 규칙 |
|---|---|---|
| `specversion` | ✔ | `"1.0"` |
| `id` | ✔ | UUID v7. Outbox 행 생성 시 부여, 재발행 시 동일(예외: 정의 공개 상태 이벤트의 상태 재발행은 새 `id`를 부여한다 — 아래 정의 공개 상태 절 참고) |
| `source` | ✔ | `/<service-name>` (예 `/reward-service`) |
| `type` | ✔ | `<domain>.<aggregate>.<event>.v<N>` |
| `subject` | ✔ | `<aggregate-type>/<aggregate-id>` |
| `time` | ✔ | 사건 발생 UTC 시각 |
| `datacontenttype` | ✔ | `application/json` |
| `dataschema` | ✔ | 이벤트 스키마 `$id` (URN, D-C05 도메인 확정 후 URL 전환 가능) |
| `partitionkey` | ✔ | Partitioning extension. subject의 집계 ID와 동일 |
| `traceparent`/`tracestate` | 권장 | Distributed Tracing extension |
| `correlationid` | 권장 | 흐름 묶음 ID (최초 원인 이벤트 id) |
| `causationid` | 조건부 | 다른 이벤트가 원인이면 MUST (보상 순환 방지·추적). 스키마가 조건부로 강제 |
| `data` | ✔ | 이벤트별 스키마 |

생산자 규칙: Outbox 쓰기와 비즈니스 변경은 동일 트랜잭션, Polling Relay 발행, 비밀·토큰·이메일 주소·비밀번호 등 민감정보 금지(사용자 ID만).
소비자 규칙: Inbox(`event_id` Unique) 기록과 상태 변경 동일 트랜잭션, 필요한 `type`만 처리하고 나머지는 무시·커밋, 제한 Retry 후 DLT(`<topic>.dlt`, 제안 — D-C16), 모르는 필드·enum 값 허용.

## 2. Topic 카탈로그

기본 파티션 3(DEVELOPMENT_STANDARDS). 표의 type 중 **굵게** 표시한 것이 이번 초안에 스키마가 있는 핵심 흐름 이벤트다. 나머지는 예약(스키마 미작성).

| Topic | 생산자 | 집계(subject) / key | 이벤트 type | 소비자 |
|---|---|---|---|---|
| `auth.account.events` | auth-service | `account/<accountId>` | **`auth.account.registered.v1`**, **`auth.account.activated.v1`**, **`auth.account.withdrawn.v1`**, `auth.account.deactivated.v1`(예약), `auth.account.reactivated.v1`(예약) | user-service, (notification-service: withdrawn) |
| `user.profile.events` | user-service | `profile/<userId>` | **`user.profile.created.v1`**, `user.profile.updated.v1`(예약) | (현재 필수 소비자 없음 — 추후 검색/표시용) |
| `challenge.participation.events` | challenge-service | `participation/<participationId>` | `challenge.participation.joined.v1`(예약), **`challenge.participation.completed.v1`** | reward-service, badge-service, notification-service, user-service |
| `reward.experience.events` | reward-service | `experience-account/<userId>` | **`reward.experience.granted.v1`**, `reward.experience.corrected.v1`(예약, 정정 정책 D-B11) | user-service |
| `reward.point.events` | reward-service | `point-account/<userId>` | **`reward.point.credited.v1`**, `reward.point.debited.v1`(예약) | (notification-service: 선택) |
| `reward.level.events` | reward-service | `user-level/<userId>` | **`reward.level.increased.v1`** | badge-service, notification-service, user-service |
| `badge.award.events` | reward-service (봉투 `/badge-service`) | `award/<awardId>`, `badge-definition/<badgeId>` | **`badge.award.granted.v1`**, **`badge.award.revoked.v1`**(common-contracts 1.7.0, 발행은 reward DL-R02), **`badge.award.definition-exposure-changed.v1`**(D-V41-132) | user-service, notification-service(granted만, 그 밖은 무시) |
| `title.award.events` | reward-service | `title-award/<awardId>`, `title-definition/<titleId>` | **`title.award.granted.v1`** (발행 보류), **`title.award.definition-exposure-changed.v1`**(D-V41-132) | user-service (칭호 장착 시 소유권·정의 공개 상태 확인) |
| `ai.agent.events` | ai-agent-service | `agent/<agentId>` | `ai.agent.created.v1`, `ai.agent.offline.v1`, `ai.agent.reactivated.v1` (스키마는 ai-agent-service `contracts/events/`, 봉투 1.6.0) | (현재 등록 소비자 없음) |
| `notification.delivery.events` | notification-service | `delivery/<deliveryId>` | **`notification.delivery.sent.v1`**, `notification.delivery.failed.v1`(예약) | (운영 관측용, 필수 소비자 없음) |

### 지급 이벤트 발행과 순서 (D-V41-45)

- **칭호**. [스키마](../reward-service/events/schemas/title.award.granted.v1.schema.json)는 reward-service #9의 outbox 형식이다. Kafka record key와 봉투 `partitionkey`는 `data.awardId`(UUID v7), `subject`는 `title-award/<awardId>`다. [E1-D09 v2 순서 규칙](../../e1-v0.1.0/README.md#이벤트-일반-규칙)을 따라 `data.version`은 지급 ID별 단조 증가 순번이다. 불변 지급의 최초 이벤트는 버전 1이며, 재발행은 동일한 이벤트 ID와 버전을 유지한다. user-service는 이벤트 ID로 중복 제거하고 같은 지급 ID에 이미 적용한 버전 이하의 이벤트로 소유권 상태를 갱신하지 않는다.
- **배지**. [기존 v1 스키마](../badge-service/events/schemas/badge.award.granted.v1.schema.json)와 운영 발행 경로를 사용한다. reward-service #8은 기존 `source=/badge-service`, 스키마 URN, `subject=award/<awardId>`와 Kafka key 및 `partitionkey=data.awardId`를 유지한다. v1의 `awardSequence`는 사용자·배지 조합의 획득 횟수다. v1은 `data.version`이 없으므로 소비자는 이벤트 ID로 중복 제거한다.
- **칭호 릴레이**. **needs platform-common 1.5.0**. common-contracts 1.4.0은 `/reward-service`를 허용하지만 `title.*` 타입을 허용하지 않는다. `ai.*` 봉투는 1.5.0에 넣지 않았고 봉투 1.6.0(common-contracts 1.7.0, DL-P01)에서 허용한다. 칭호 발행 전 배포 봉투로 계약을 검증하고, infrastructure의 `config/kafka/topic-contracts.json`에 `title.award.events`를 등록해 프로비저닝한 뒤 릴레이 보류를 해제한다.
- 배지 소비자는 user-service와 notification-service다. 칭호의 현재 계약에 등록된 소비자는 user-service다. ~~지급 회수, 만료, 장착 슬롯 확장은 미결 사항이다.~~ 회수는 D-V41-59, 만료는 D-V41-60(당분간 영구), 슬롯은 D-V41-54로 정했다.

### 회수 이벤트 (D-V41-59·36)

- **칭호** `title.award.revoked.v1`: common-contracts 1.6.0, 봉투 1.5.0, `source=/reward-service`, `subject=title-award/<awardId>`.
- **배지** `badge.award.revoked.v1`: common-contracts 1.7.0, 봉투 1.6.0. 지급 이벤트와 같은 `source=/badge-service`, `subject=award/<awardId>`, Kafka key `data.awardId`, 토픽 `badge.award.events`를 쓴다(D-V3-10). `badge.award.granted.v1`에는 `data.version`이 없으므로 소비자는 granted를 버전 1, revoked를 버전 2(종료 상태)로 비교한다. 회수 근거 ID는 생산 서비스 감사 기록에 두고 이벤트에는 싣지 않는다.
  - **배포 순서**: user-service의 회수 소비자(DL-U03)를 reward-service의 회수 발행(DL-R02)보다 먼저 배포한다. 지금 user-service는 `badge.award.events`에서 지급(`badge.award.granted.v1`) 이외의 타입을 무시하고 오프셋을 커밋한다. 그래서 순서가 바뀌면 그 사이에 발행된 회수 이벤트가 유실된다.
- 두 이벤트 모두 data 스키마와 소비자 규칙(tombstone, 버전 비교, 모르는 사유 코드 허용)의 원본은 platform-common `common-contracts/docs/events/`다. 기존 지급 토픽을 쓰므로 새 토픽·DLT·ACL은 없다.

### 정의 공개 상태 이벤트와 순서 (D-V41-132)

- **배지** [`badge.award.definition-exposure-changed.v1`](../badge-service/events/schemas/badge.award.definition-exposure-changed.v1.schema.json): 기존 토픽 `badge.award.events`, `source=/badge-service`, `subject=badge-definition/<badgeId>`, Kafka record key 및 `partitionkey=data.badgeId`를 쓴다.
- **칭호** [`title.award.definition-exposure-changed.v1`](../reward-service/events/schemas/title.award.definition-exposure-changed.v1.schema.json): 기존 토픽 `title.award.events`, `source=/reward-service`, `subject=title-definition/<titleId>`, Kafka record key 및 `partitionkey=data.titleId`를 쓴다.
- 두 이벤트 모두 봉투 1.6.0 형식에 맞고 기존 지급 토픽을 쓰므로 새 토픽·DLT·ACL은 없다. `data`는 정의 ID, `visibility`(`PUBLIC` / `HIDDEN`), `version`(1 이상 정수), `changedAt`만 포함하며 이름·코드·조건·사유는 넣지 않는다.
- `time`은 `data.changedAt`과 같다. 같은 상태를 재발행할 때는 이벤트 `id`만 새로 만들고 `version`과 `changedAt`은 유지한다.
- **순서 및 버전 규칙**:
  - 지급 이벤트(`badge.award.granted.v1`, `title.award.granted.v1`)의 선택 필드 `definitionExposure`와 `*.award.definition-exposure-changed.v1`는 파티션 키(`awardId` vs 정의 ID)가 다르므로 정의별 `version`으로 순서를 정한다.
  - 생산자는 정의 행을 바꾸는 같은 트랜잭션에서 `version`을 올리며, 공개 상태 계산 규칙이 바뀔 때도 올린다. `version`은 삭제 후 재등록이나 복원으로 되돌아가지 않는다.
  - 소비자는 정의별로 `version`이 가장 큰 값만 유지한다. 같은 `version`에 다른 `visibility` 값이 오면 생산자의 계약 위반이며 소비자는 `HIDDEN`을 택한다.
  - 지급 이벤트에 `definitionExposure`가 없으면 기존 상태를 바꾸지 않는다. 받은 상태가 없거나 모르는 `visibility` 값은 `HIDDEN`으로 다루며, 앞으로 `visibility` 값을 추가할 때는 `version`을 올려 발행하거나 새 이벤트 버전을 쓴다.

### 봉투 허용 목록 (DL-P01)

| 봉투 | 추가 허용 | common-contracts |
|---|---|---|
| 1.5.0 | `title.*` (`/reward-service` 발행) | 1.5.0 |
| 1.6.0 | `/ai-agent-service`, `ai.*` | 1.7.0 |

- `schedule`·`deliberation`·`moderation`·`commerce` 서비스의 `source`·`type`은 저장소 생성 승인(Q-02) 뒤, adventure는 저장소 이름(Q-32) 확정 뒤 다음 봉투 버전에서 추가한다. community 이벤트 스키마의 common-contracts 승격은 2차다(D-V41-97).

### 토픽·DLT·ACL 선언 (DL-P01)

- 선언 원본은 infrastructure `config/kafka/topic-contracts.json`·`config/kafka/acls.json`이다. `ai.agent.events`는 생산자 `ai-agent-service`만 선언하고 소비자·DLT는 소비자가 생길 때 추가한다.
- principal은 서비스 이름(`User:<service>`)이고, DLT 재처리는 전용 principal `ops-dlt-replay`만 한다.
- 선언과 문서만 한다. MN56·운영 브로커 적용은 별도 사용자 승인 대상이다.

## 3. 핵심 흐름

```mermaid
sequenceDiagram
  autonumber
  participant B as web-bff
  participant A as auth-service
  participant U as user-service
  participant C as challenge-service
  participant R as reward-service
  participant G as badge-service
  participant N as notification-service
  B->>A: POST /api/v1/accounts (서비스 토큰)
  A->>N: POST /api/v1/emails (EMAIL_VERIFICATION, 서비스 토큰)
  A-->>U: auth.account.registered.v1
  B->>A: POST /api/v1/email-verifications
  A-->>U: auth.account.activated.v1
  U-->>U: 프로필 생성 → user.profile.created.v1
  B->>C: POST /challenges/{id}/participations, POST /participations/{id}/completions (사용자 토큰)
  C-->>R: challenge.participation.completed.v1 (rewards 스냅샷)
  C-->>N: 〃 (완료 알림)
  R-->>U: reward.experience.granted.v1 / reward.point.credited.v1
  R-->>G: reward.level.increased.v1 (임계 통과 시, 같은 트랜잭션 Outbox)
  R-->>U: badge.award.granted.v1
  R-->>N: badge.award.granted.v1
  R-->>U: title.award.granted.v1 (릴레이 활성화 후)
  R-->>N: reward.level.increased.v1
  N-->>N: 웹 알림 저장 + SSE 푸시 → notification.delivery.sent.v1
  B->>U: GET /api/v1/profiles/me (레벨·XP·배지 수 반영, 최종 일관성)
```

### 중복·순환 방지 계약

| 지점 | 멱등 키 | 비고 |
|---|---|---|
| 챌린지 완료 | `(participationId, completionSequence)` Unique → `completionId` | 반복형은 주기마다 sequence 증가. 주기 경계(초기화 시각)는 D-B09 |
| XP/재화 지급 | `(source.type, source.id, 보상 종류)` Unique (reward_db) | 같은 completed 이벤트 재수신 시 원장 중복 없음. Inbox와 이중 방어 |
| 레벨 상승 | 원장 반영과 같은 트랜잭션에서 계산, `(userId, newLevel)` 1회 | 다단계 상승은 단일 이벤트(previousLevel→newLevel) |
| 배지 지급 | 배지 중복 정책(ONCE/REPEATABLE) + `(badgeId, source.type, source.id)` Unique | 중복 획득 정책 값은 배지 정의 데이터 |
| 알림 | `(category, 원인 이벤트 id, userId)` Unique | SSE 재연결 시 `Last-Event-ID` 재전송 |
| 순환 | 레벨업·배지 보상이 XP를 다시 유발하는 경로는 `causationid` 체인으로 탐지 | 레벨업 보상 종류 자체가 미확정(D-B04) — 확정 전까지 **레벨업/배지 → XP 지급 경로는 계약에 없음** |

## 4. 스키마 작성 규칙

- JSON Schema 2020-12, 파일명 `<type>.schema.json`, `$id` = `urn:team-jegl:contracts:<service>:event:<type>`.
- 각 이벤트 스키마는 `allOf`로 봉투를 참조하고 `type`·`source`·`subject`·`dataschema`를 `const`/`pattern`으로 고정한다. 칭호 초안은 배포 봉투에서 타입을 허용할 때까지 outbox 형식을 자체 검증한다.
- 비표준 주석 키워드: `x-topic`, `x-producer`, `x-consumers`, `x-partition-key`(data 내 JSON Pointer; 검증 스크립트가 `partitionkey`와 일치 여부 확인).
- 예시: `events/examples/<type>/valid-*.json`(통과해야 함), `invalid-*.json`(실패해야 함). 예시의 수치(XP 10 등)는 **테스트 픽스처이며 정책 값이 아니다**.
- 서비스 저장소로 옮길 때 봉투 `$ref`(`urn:…:cloudevent-envelope:1`)는 platform-common이 배포하는 스키마로 해석한다(D-C11).
