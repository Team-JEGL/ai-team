# Development Standards
## 개발 및 Git
TDD: 요구사항 → 테스트 설계 → Red → Green → Refactor → 검증 → PR. 인프라는 실행·통합 검증 중심. JUnit 6, AssertJ, MockK, Testcontainers, Kover, Vitest, Playwright. 백엔드 초기 커버리지 목표 80%; 무의미한 테스트 금지. 인증·권한·재화의 실패 및 동시성 검증. ktlint, detekt, Conventional Commits, Dependabot.

GitHub Flow, 작업 브랜치, main 직접 push 금지, PR 필수, 최소 1명 독립 리뷰, 필수 CI 통과, 리뷰 대화 해결, 변경 시 승인 무효화, Squash Merge, 조건 충족 후 Auto Merge, 보호 정책 우회 금지. 동일 GitHub 계정의 자체 승인은 독립 리뷰가 아니다. 플랜 제한은 보고한다.

## REST API
URL 버전 `/api/v1/`, 복수형 REST 리소스, 성공 데이터 직접 반환, RFC 9457 Problem Details 오류 (`type`, `title`, `status`, `detail`, `instance`, 확장 `code`, `traceId`), camelCase, UUID v7, ISO 8601 UTC. Offset 또는 Cursor 용도별 적용. 날짜만 필요한 값 및 반복 일정은 별도 의미를 보존한다. OpenAPI 명세 우선 및 CI 계약 검증. OAuth/OIDC 표준은 예외로 우선한다. Spring HTTP Interface, Timeout + 제한 Retry + Circuit Breaker. 멱등성 없는 변경 요청 자동 재시도 금지.

## Kafka
KRaft 단일 브로커, 도메인별 Topic, JSON + CloudEvents, 이벤트 타입 버전, At-least-once, Transactional Outbox + Polling, DB Inbox, 제한 Retry + DLT, JSON Schema 및 계약 테스트, Schema Registry 추후, Aggregate ID Partition Key, 기본 Partition 3, 운영 SASL_SSL + ACL.

Topic 예시: `auth.account.events`, `user.profile.events`, `reward.experience.events`, `reward.point.events`, `reward.level.events`, `challenge.participation.events`, `badge.award.events`, `notification.delivery.events`. 실제 목록은 서비스 계약에서 확정한다.

```json
{"specversion":"1.0","id":"example-event-id","source":"/challenge-service","type":"challenge.participation.completed.v1","subject":"participation/example-id","time":"2026-11-28T00:00:00Z","datacontenttype":"application/json","data":{"participationId":"example-id","userId":"example-user-id","challengeId":"example-challenge-id"}}
```
Outbox와 비즈니스 변경은 동일 트랜잭션, Inbox 기록과 소비자 변경도 동일 트랜잭션. 이벤트 ID 기반 중복 방지, 필요한 type만 처리, 동일 Aggregate 순서 고려, Topic 간 순서 가정 금지, 비호환 변경은 새 버전, 민감정보 포함 금지.

## DB
단수형 snake_case 테이블 및 snake_case 컬럼, 앱 생성 UUID v7 및 PostgreSQL UUID 타입, created_at/updated_at 기본, 데이터별 Hard/Soft Delete, 내부 FK 및 외부 ID 참조, Aggregate 내부 JPA 연관관계 및 지연 로딩, Flyway SQL, Hibernate 스키마 검증만 사용, 적용된 마이그레이션 수정 금지. 상황별 동시성 제어(Optimistic/Pessimistic/원자적 SQL/Unique Constraint, 필요 시 분산 락). Eventual Consistency 및 필요 시 Saga. Redis 선택 적용, JPA + 필요 시 SQL/JdbcClient, 실제 PostgreSQL Testcontainers. XP·재화 현재 값과 원장은 동일 트랜잭션으로 관리한다.
