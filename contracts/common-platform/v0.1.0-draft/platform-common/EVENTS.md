# 이벤트 계약 — CloudEvents 봉투와 Topic 카탈로그 (초안 v0.1.0-draft)

근거: DEVELOPMENT_STANDARDS(Kafka), ADR 014·015·016·017. 봉투 스키마: [`schemas/cloudevent-envelope.schema.json`](schemas/cloudevent-envelope.schema.json).
각 이벤트의 data 스키마·예시는 **생산 서비스 디렉터리**(`<service>/events/`)가 원본이다(서비스별 계약 소유).

## 1. 봉투 (CloudEvents 1.0, JSON structured mode)

- Kafka record **value** = CloudEvent JSON 전체. 헤더 `content-type: application/cloudevents+json; charset=UTF-8`.
- Kafka record **key** = `partitionkey` = 집계 ID(UUID v7 문자열). 같은 집계의 이벤트 순서는 파티션 내에서만 보장, Topic 간 순서는 가정하지 않는다.

| 속성 | 필수 | 규칙 |
|---|---|---|
| `specversion` | ✔ | `"1.0"` |
| `id` | ✔ | UUID v7. Outbox 행 생성 시 부여, 재발행 시 동일 |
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
| `badge.award.events` | badge-service | `award/<awardId>` | **`badge.award.granted.v1`**, `badge.award.revoked.v1`(예약) | user-service, notification-service |
| `notification.delivery.events` | notification-service | `delivery/<deliveryId>` | **`notification.delivery.sent.v1`**, `notification.delivery.failed.v1`(예약) | (운영 관측용, 필수 소비자 없음) |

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
  C-->>G: 〃 (BADGE 보상)
  C-->>N: 〃 (완료 알림)
  R-->>U: reward.experience.granted.v1 / reward.point.credited.v1
  R-->>G: reward.level.increased.v1 (임계 통과 시, 같은 트랜잭션 Outbox)
  G-->>U: badge.award.granted.v1
  G-->>N: badge.award.granted.v1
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
- 각 이벤트 스키마는 `allOf`로 봉투를 참조하고 `type`·`source`·`subject`·`dataschema`를 `const`/`pattern`으로 고정한다.
- 비표준 주석 키워드: `x-topic`, `x-producer`, `x-consumers`, `x-partition-key`(data 내 JSON Pointer; 검증 스크립트가 `partitionkey`와 일치 여부 확인).
- 예시: `events/examples/<type>/valid-*.json`(통과해야 함), `invalid-*.json`(실패해야 함). 예시의 수치(XP 10 등)는 **테스트 픽스처이며 정책 값이 아니다**.
- 서비스 저장소로 옮길 때 봉투 `$ref`(`urn:…:cloudevent-envelope:1`)는 platform-common이 배포하는 스키마로 해석한다(D-C11).
