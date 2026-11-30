# Migration Plan — v3.0

v3 §4 "Backward-compatible migration"과 §6.11 "기존 Reward Service가 포인트 데이터를 소유하는 경우 마이그레이션 계획을 먼저 수립한다"에 대한 계획이다. 이 문서는 계획이며 실행 승인이 아니다. 데이터 삭제와 컷오버 시점은 사용자 승인 대상이다(AGENTS, §13 규칙 12).

## 1. 원칙

1. **Expand → Migrate → Contract.** 스키마와 계약은 먼저 넓히고(추가만), 데이터와 소비자를 옮긴 뒤, 마지막에 좁힌다(삭제·제약 강화). Contract 단계는 별도 PR로 사용자 승인을 받는다.
2. 이미 적용된 Flyway 파일(V1…)은 고치지 않는다. 모든 변경은 새 버전 파일로 한다(DEVELOPMENT_STANDARDS).
3. 각 마이그레이션 PR에는 "직전 애플리케이션 버전이 새 스키마에서 동작하는가"를 적는다. Flyway에 down 마이그레이션이 없으므로 롤백은 직전 이미지 재배포로 한다. 이 방식은 Expand 전용 변경에서만 안전하다.
4. 다른 서비스의 DB를 직접 읽거나 쓰지 않는다. 이관 데이터도 이벤트나 서비스 API로만 옮긴다(v3 §4).
5. 현재 Production 배포 이력은 없다(Phase 14 미착수). 따라서 아래 이관은 우선 코드·계약 이관이다. 개발 환경에 보존할 데이터가 있는지는 미확인이므로 데이터가 있다고 가정하고 설계한다.

## 2. 인프라: DB와 Topic 추가

| 항목 | 현재 | 계획 |
|---|---|---|
| 서비스 DB | `scripts/postgres-init.sh`가 auth, user, reward, challenge, badge, notification 6개를 **빈 볼륨 최초 기동 때만** 만든다 | 멱등 프로비저닝 스크립트를 추가한다(T-D). `CREATE ROLE/DATABASE IF NOT EXISTS`에 해당하는 검사를 하고 Secret 파일을 확인한다. 기존 볼륨에 신규 DB를 추가할 수 있어야 한다. 대상: social, content, recommendation, activity, schedule, deliberation, moderation, asset, commerce |
| badge_db | 생성돼 있지만 사용하는 서비스가 없다 | 그대로 둔다. 삭제는 데이터 삭제이므로 Q-01 결정 뒤 별도 승인을 받는다 |
| PostgreSQL 확장 | 서비스 계정은 schema CREATE만 갖고 DB 소유자가 아니다 | user 검색에 `pg_trgm`을 쓰려면 프로비저닝에서 관리자 계정으로 확장을 설치한다(E1, T-D 확장) |
| 연결 수 | `max_connections` 설정은 미확인(기본값 100 추정) | 서비스당 Hikari 풀 상한을 정한다([INFRASTRUCTURE](INFRASTRUCTURE.md#자원-예산-v30)) |
| Topic | 운영 Topic은 수동 준비(각 README) | Topic·DLT·ACL 목록을 infrastructure에 선언형 파일로 둔다(EVENT_CONTRACT_PLAN 5장 기준). 기존 이름은 바꾸지 않는다 |

## 3. 포인트 원장 reward → asset 이관

### 3.1 현재 구조 (reward-service origin/main `29c7c1e`)

- `reward_account(user_id, asset ∈ {EXPERIENCE, POINT}, balance ≥ 0)`, PK `(user_id, asset)` — V1
- `reward_ledger_entry(id, entry_number, user_id, asset, actor, request_key, change, amount > 0, balance_after ≥ 0, source_type, source_id, created_at)`, `UNIQUE(actor, request_key)`. change는 XP_GRANT, POINT_CREDIT, POINT_DEBIT만 허용한다 — V1·V2
- `reward_inbox`, `reward_completion(completion_id, user_id, experience, points)` — V3
- 쓰기 경로는 두 가지다. (a) `challenge.participation.completed.v1` 소비 → POINT_CREDIT, (b) `POST /api/v1/point-debits` → POINT_DEBIT. (b)는 허용 클라이언트가 기본 빈 목록이어서 현재 호출하는 곳이 없다.
- 읽기 경로: `GET /api/v1/rewards/me`(points 포함), `GET /api/v1/point-ledger-entries`. 이 API를 호출하는 서비스는 현재 없다(web-bff는 user-service만 호출).

XP와 레벨은 v3에서도 reward 소유이므로 옮기지 않는다. 옮기는 대상은 `asset = 'POINT'`인 잔액과 원장뿐이다.

### 3.2 멱등 키 규칙

백필과 실시간 이벤트가 같은 지급을 두 번 보내도 asset이 한 번만 반영하도록, 지급마다 출처 기반의 결정적 키를 쓴다.

| 원본 | asset 멱등 키 (`origin`, `origin_key`) |
|---|---|
| 챌린지 완료 POINT 지급 | (`reward`, `<source_type>:<source_id>:POINT`). reward 원장이 이미 자산별로 같은 출처를 한 번만 기록하므로 1:1 대응한다 |
| 레거시 POINT_DEBIT (존재 시) | (`reward-debit`, `<actor>:<request_key>`) — reward `UNIQUE(actor, request_key)`와 대응 |
| 이관 후 신규 지급 | (`reward`, `grant:<grantId>`). grantId는 reward가 출처 키로 한 번만 만든다 |

asset의 `asset_ledger_entry`에는 `UNIQUE(origin, origin_key)`를 두고 잔액 갱신과 같은 트랜잭션에서 기록한다.

### 3.3 단계

| 단계 | 내용 | 사용자 영향 | 진입 조건 |
|---|---|---|---|
| S0 동결 | reward에 POINT 관련 신규 기능을 추가하지 않는다. `REWARD_DEBIT_CLIENTS`에 클라이언트를 등록하지 않는다 | 없음 | 이 문서 승인 |
| S1 지급 이벤트 | reward V4: `reward_grant`(grant_id, recipient, kind, amount, source, `UNIQUE(source_type, source_id, kind)`) + Outbox. 모든 지급 결정을 `reward.grant.issued.v1`로 발행한다. 기존 POINT 원장 쓰기는 계속한다(DUAL 모드) | 없음 | `reward.grant.issued.v1` 스키마 확정 |
| S2 asset 그림자 운영 | asset-service가 `reward.grant.events`를 소비해 자기 원장에 기록한다. 사용자에게는 노출하지 않는다 | 없음 | asset Wallet·Ledger 구현과 동시성 테스트 통과 |
| S3 백필 | reward가 S1 이전의 POINT 원장 항목을 `reward.grant.issued.v1`(legacy=true, 원본 entry id·created_at 포함)로 Outbox 재발행한다. DB 직접 복사는 하지 않는다. POINT_DEBIT 행이 있으면 레거시 차감 type으로 함께 재발행한다. 재발행과 실시간 이벤트가 겹쳐도 3.2의 키로 한 번만 반영된다 | 없음 | S2 소비자 정상, DLT 0건 |
| S4 대사 | 아래 3.4 검증을 주기적으로 실행한다. 연속 24시간(값은 운영에서 조정) 불일치 0건이어야 한다 | 없음 | S3 완료 |
| S5 읽기 전환 | web-bff 지갑 조회 대상을 asset으로 바꾼다(설정 플래그). reward는 계속 DUAL로 쓴다 | 표시 값 동일 | S4 통과 |
| S6 쓰기 전환 | reward를 `EVENT_ONLY` 모드로 바꾼다. 지급은 결정·발행만 하고 POINT 원장 쓰기를 멈춘다. asset이 유일한 원본이 된다. **E6 운영 상점·교환(asset에서 차감이 생기는 기능) 개방 전**에 한다 | 없음 | S5 안정, 사용자 컷오버 승인(Q-17) |
| S7 정리 | reward의 points 응답과 POINT API를 deprecated로 표시한다. 그 뒤 제거하고, POINT 행은 보관하거나 삭제한다 | 없음 | 소비자 0 확인, 사용자 데이터 삭제 승인 |

**무중단 여부: 가능하다.** 모든 단계가 추가 배포와 설정 플래그 전환이다. 서비스를 멈추는 단계가 없다. S6 전환 순간 처리 중인 완료 이벤트도 asset에는 S1부터 계속 이벤트로 전달되므로 누락되지 않는다. reward 원장 쪽에서만 전환 시점 전후로 쓰기 여부가 갈린다.

### 3.4 정합성 검증

reward와 asset이 각각 서비스 API(서비스 scope)로 집계를 제공하고, 대사 작업이 두 값을 비교한다. DB 교차 조회는 하지 않는다.

1. 사용자별 POINT 잔액: reward `reward_account(POINT).balance` = asset 지갑 잔액. 허용 오차 0.
2. 전체 합계: Σ credit − Σ debit이 양쪽에서 같아야 한다.
3. 항목 수: 멱등 키별 개수가 같아야 하고, 키 중복은 0건이어야 한다. asset 쪽 키가 reward 쪽 키 집합과 일치해야 한다(누락·초과 0).
4. 음수 잔액 0건(양쪽 CHECK 제약과 별도로 확인).
5. `reward.grant.events`의 asset 소비자 DLT 0건, 소비 지연이 허용치 이하.
6. 표본 감사: 무작위 사용자 N명의 원장 이력 순서·금액·출처를 한 줄씩 비교한다.

불일치가 1건이라도 있으면 S5·S6 진입을 막고 원인을 기록한다. 자동 보정은 하지 않는다. 보정은 음수 정정이 아닌 누락 지급 재발행으로만 하며, 기존 결정(음수 정정 제외)을 지킨다.

### 3.5 롤백

| 시점 | 롤백 방법 | 데이터 손실 |
|---|---|---|
| S1~S4 | asset 소비자를 끄거나 무시한다. reward는 계속 원본이다 | 없음 |
| S5 | web-bff 플래그를 reward로 되돌린다 | 없음 |
| S6 이후, E6 차감 기능 개방 전 | reward를 DUAL로 되돌린다. `EVENT_ONLY` 기간의 지급은 `reward_grant`에 모두 남아 있으므로 같은 멱등 키로 reward 원장에 보충 기록한다 | 없음 |
| E6 차감 기능 개방 후 | reward로 되돌리지 않는다. asset에서 수정해 앞으로 나아간다(fix-forward). 차감·이전·예약은 reward 모델로 표현할 수 없기 때문이다 | — (단방향 지점) |

단방향 지점이 생기므로 S6는 E6 차감 기능 개방보다 충분히 앞서 실행하고, 그 사이 기간을 롤백 관찰 기간으로 쓴다.

## 4. 서비스별 스키마 변경 계획

| 서비스 | 새 마이그레이션(예정 번호) | 내용 | 직전 버전 호환 |
|---|---|---|---|
| user-service | V2 (PR #4, 진행 중) | `profile.image_id` 추가 | 호환(nullable 추가) |
| user-service | V3 | 공개 범위 컬럼(기본값 = Q-04 결정값), 검색 인덱스 | 호환(기본값 있는 추가) |
| user-service | 코드 | `level`, `total_experience`를 `reward.level.events`·`reward.experience.events` 조회 모델로 갱신. 컬럼은 유지한다 | 호환 |
| reward-service | V4 | `reward_grant`, `reward_outbox` | 호환 |
| reward-service | V5 | `badge`, `badge_award`(중복 정책, `UNIQUE(badge_id, source_type, source_id)`), `achievement` | 호환 |
| reward-service | V6 이후(S7, 승인 후) | POINT 데이터 보관 또는 삭제 | **비호환. 승인 필요** |
| challenge-service | V2 | `participation.participant_type`·`participant_id`(기본 USER·user_id로 백필), `scope` 추가. 기존 `UNIQUE(challenge_id, user_id)`는 INDIVIDUAL용으로 유지 | 호환 |
| challenge-service | V3 | competition, competitor, contribution, result 테이블 | 호환 |
| notification-service | V5 | `web_notification.category` CHECK를 신규 카테고리를 포함한 새 제약으로 교체한다. 다른 방법은 참조 테이블로 바꾸는 것이다 | 조건부. 직전 버전이 모르는 카테고리 행을 읽으면 실패할 수 있다. 롤백 전에 신규 카테고리 생산을 먼저 멈춘다 |
| auth-service | V7 | `account_restriction`(제재 집행 상태, 출처 sanction id, 기간) | 호환 |
| 신규 9개 서비스 | V1 | 각자 DB에서 시작한다. Outbox·Inbox·audit_log 테이블을 포함한다 | 해당 없음 |
