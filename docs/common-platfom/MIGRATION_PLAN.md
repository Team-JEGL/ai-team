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

### 3.2 멱등 키와 순서 정보

백필과 실시간 이벤트가 같은 원장 항목을 두 번 보내도 asset이 한 번만 반영하도록, 지급마다 출처 기반의 결정적 키를 쓴다. 계정별 적용 순서는 reward 원장 순서를 그대로 따른다.

| 원본 | asset 멱등 키 (`origin`, `origin_key`) |
|---|---|
| 챌린지 완료 POINT 지급 | (`reward`, `<source_type>:<source_id>:POINT`). reward 원장이 이미 자산별로 같은 출처를 한 번만 기록하므로 1:1 대응한다 |
| 레거시 POINT_DEBIT (있는 경우) | (`reward-debit`, `<actor>:<request_key>`) — reward `UNIQUE(actor, request_key)`와 대응 |
| 쓰기 전환(S6) 이후 신규 지급 | (`reward`, `grant:<grantId>`). grantId는 reward가 출처 키당 한 번만 만든다 |

reward가 POINT 원장 항목을 이벤트로 내보낼 때(실시간·백필 공통)는 다음 순서 정보를 함께 넣는다.
- `legacyEntryId`: 원장 `id`. 기존 페이지 커서는 이 값의 Base64url이다.
- `legacyEntryNumber`: 원장 `entry_number`. 기존 커서는 이 값을 기준(anchor)으로 정렬한다.
- `previousEntryNumber`: 같은 사용자의 바로 앞 POINT 항목 번호. 첫 항목이면 null이다.
- `balanceAfter`

asset은 이 값을 원장에 그대로 저장한다. 호환 조회(S5b)에서 기존 커서와 정렬을 재현하는 데 쓴다.

**계정별 재생 순서 규칙.** asset은 계정마다 마지막으로 반영한 `legacyEntryNumber`를 기억한다. 이벤트가 오면 다음처럼 처리한다.
- `previousEntryNumber`가 마지막 반영값과 같을 때만 반영한다.
- 앞 항목이 아직 오지 않았으면 대기(staging) 테이블에 보관한다. 앞 항목이 반영되면 이어서 꺼내 반영한다.
- 이미 반영한 키면 무시한다.

이 규칙으로 다음 경우에도 계정별 원본 순서를 지킨다.
- 백필과 실시간 이벤트가 섞여 도착할 때
- 롤링 배포로 순서가 뒤바뀔 때
- 과거 차감이 원본 적립보다 먼저 도착할 때(차감은 앞 항목이 반영될 때까지 대기)

반영할 때마다 asset 잔액이 `balanceAfter`와 같은지 확인한다. 다르면 그 계정을 멈추고 경보를 낸다.

### 3.3 단계

| 단계 | 내용 | 사용자 영향 | 진입 조건 |
|---|---|---|---|
| S0 동결 | reward에 POINT 관련 신규 기능을 추가하지 않는다. `REWARD_DEBIT_CLIENTS`에 클라이언트를 등록하지 않는다 | 없음 | 이 문서 승인 |
| S1 지급 이벤트와 워터마크 | reward V4: `reward_grant`(grant_id, recipient, kind, amount, source, `UNIQUE(source_type, source_id, kind)`), Outbox, `point_migration_marker`. 배포 과정은 아래와 같다.<br>① 모든 인스턴스를 Outbox 기록 버전으로 교체한다. 롤링이 끝날 때까지 Outbox 기록은 꺼 둔다.<br>② 한 트랜잭션에서 POINT 원장을 잠그고(`LOCK TABLE … IN SHARE ROW EXCLUSIVE MODE` 또는 같은 효과의 어드바이저리 락) 워터마크 **W = 현재 최대 `entry_number`**를 기록한 뒤 Outbox 기록을 켠다.<br>③ 이후 모든 POINT 원장 쓰기는 같은 트랜잭션에서 Outbox 이벤트(3.2 순서 정보 포함)를 남긴다(DUAL 모드).<br>이렇게 하면 W 이하 항목은 백필, W 초과 항목은 실시간으로 빈틈 없이 나뉜다 | 없음 | `reward.grant.issued.v1` 스키마 확정 |
| S2 asset 그림자 운영 | asset-service가 `reward.grant.events`를 소비해 3.2 규칙으로 기록한다. 사용자에게는 노출하지 않는다. W 초과 이벤트는 앞 항목(W 이하)이 백필될 때까지 대기 테이블에 쌓인다 | 없음 | asset Wallet·Ledger 구현과 동시성 테스트 통과 |
| S3 백필 | reward가 W 이하 POINT 원장 항목을 계정별 `entry_number` 오름차순으로 Outbox 재발행한다(`legacy=true`, DB 직접 복사 없음). 레거시 차감도 같은 순서로 섞어 보낸다. 진행 위치(마지막 재발행 `entry_number`)를 기록한다. 장애가 나면 그 위치부터 다시 시작한다. 재발행은 멱등 키 때문에 중복 반영되지 않는다 | 없음 | S2 소비자 정상, DLT 0건 |
| S3 완료 장벽 | 모든 계정에서 대기 테이블이 비어 있고, 반영한 마지막 `legacyEntryNumber`가 reward의 그 계정 마지막 항목과 같아야 한다. 이 조건을 만족해야 "백필 완료"로 기록한다 | 없음 | S3 재발행 종료 |
| S4 대사 | 3.4-A를 주기적으로 실행한다. 연속 24시간(값은 운영에서 조정) 불일치 0건이어야 한다 | 없음 | S3 완료 장벽 |
| S5a 읽기 전환(BFF) | web-bff 지갑 조회 대상을 asset으로 바꾼다(설정 플래그). reward는 계속 DUAL로 쓴다 | 표시 값 동일 | S4 통과 |
| S5b reward 호환 API | reward의 조회 API `GET /api/v1/rewards/me`(`pointBalance`)와 `GET /api/v1/point-ledger-entries`를 asset 기반 호환 구현으로 바꾼다(플래그). 응답 형식, 오류 코드, 커서는 그대로 둔다. `POST /api/v1/point-debits`의 호환 구현은 개발 환경에서 3.4-B-4로 검증만 하고, 운영 전환은 S6과 함께 한다. S5b 동안 운영 차감은 계속 reward 원장에 기록되므로 S5 롤백 경로가 유지된다 | 응답 동일 | S4 통과, 3.4-B 통과 |
| S6 쓰기 전환 | reward를 `EVENT_ONLY` 모드로 바꾸고, `point-debits`를 asset 호환 차감으로 전환한다. 지급은 결정·발행만 하고 POINT 원장 쓰기를 멈춘다. asset이 유일한 원본이 된다. 사전 준비(S0~S5b, 개발 환경 리허설)는 승인 없이 진행한다. **운영 환경의 S6 실행만** 사용자 승인을 받는다(Q-17). E6 운영 상점·교환 개방 전에 한다 | 없음 | S5a·S5b 안정, 3.5 리허설 통과, Q-17 승인 |
| S7 정리 | reward의 POINT 응답과 API를 deprecated로 표시한다. 그 뒤 제거하고, POINT 행은 보관하거나 삭제한다 | 없음 | 소비자 0 확인, 사용자 데이터 삭제 승인 |

**무중단 여부: 가능하다.** 모든 단계가 추가 배포와 설정 플래그 전환이다. 서비스를 멈추는 단계가 없다. S1의 워터마크 잠금은 POINT 원장 쓰기를 한 트랜잭션 동안만 막는 짧은 대기다. S6 전환 순간에도 asset에는 S1부터 계속 이벤트로 전달되므로 누락이 없다.

### 3.4 정합성 검증

reward와 asset이 각각 서비스 API(서비스 scope)로 집계를 제공한다. 대사 작업이 두 값을 비교한다. DB 교차 조회는 하지 않는다.

**A. 같은 시점 대사.** 두 서비스를 따로 실시간 조회하면 시점이 어긋난다. 그래서 기준 번호 **X**를 정해 같은 시점을 만든다.
- X = asset이 모든 계정에서 대기 없이 반영을 마친 가장 큰 `legacyEntryNumber`(asset 보고값). reward 최대값이 더 작으면 그 값을 쓴다.
- reward는 "entry_number ≤ X" 기준으로 집계한다. 사용자 잔액은 그 사용자의 X 이하 마지막 항목의 `balance_after`다.
- asset도 "legacyEntryNumber ≤ X" 기준으로 집계한다.

비교 항목은 다음과 같다.
1. 사용자별 X 시점 잔액이 같다. 허용 오차 0.
2. 전체 합계 Σ credit − Σ debit이 같다.
3. X 이하 멱등 키 집합이 같다. 누락·초과·중복 0건.
4. 음수 잔액 0건(양쪽 CHECK 제약과 별도로 확인).
5. asset 소비자 DLT 0건, 대기 테이블에 X 이하 항목 0건.
6. 표본 감사: 무작위 사용자 N명의 원장 이력을 순서·금액·출처·`balanceAfter`까지 한 줄씩 비교한다.

**B. 호환 API 검증(S5b 진입 조건).** reward 원본 구현과 asset 호환 구현을 같은 사용자 집합에 호출해 결과를 비교한다.
1. `GET /rewards/me`의 `pointBalance`가 같다(X 시점 고정 테스트 데이터).
2. `GET /point-ledger-entries`의 모든 페이지가 같다. 항목 순서(`entry_number` 내림차순), 필드, `nextCursor`가 일치해야 한다.
3. **전환 전에 발급한 커서**로 전환 후 다음 페이지를 이어 받아도 누락·중복이 없다. 잘못된 커서는 같은 오류 `PAGINATION_CURSOR_INVALID`를 낸다.
4. `POST /point-debits`가 기존 의미를 지킨다.
   - 같은 키 재호출이면 같은 항목을 돌려준다.
   - 처리 중이면 409, 입력이 달라지면 422를 낸다.
   - 잔액 부족은 기존과 같은 오류이며, 같은 키로 재시도할 수 있다.
   - 서로 다른 키로 동시 차감해도 음수 잔액이 생기지 않는다.
   - 허용되지 않은 클라이언트는 기존과 같은 403을 받는다.
5. OpenAPI 계약(`contracts/openapi/reward-service.openapi.yaml`)을 두 구현이 모두 통과한다.

불일치가 1건이라도 있으면 다음 단계로 넘어가지 않고 원인을 기록한다. 자동 보정은 하지 않는다. 보정은 음수 정정이 아닌 누락 항목 재발행으로만 하며, 기존 결정(음수 정정 제외)을 지킨다.

### 3.5 롤백과 리허설

| 시점 | 롤백 방법 | 읽기를 reward로 되돌리는 조건 | 데이터 손실 |
|---|---|---|---|
| S1~S4 | asset 소비자를 끄거나 무시한다. reward는 계속 원본이다 | 해당 없음(읽기는 reward) | 없음 |
| S5a·S5b | 플래그를 reward로 되돌린다. reward 원장은 DUAL로 계속 최신이다 | 즉시 가능 | 없음 |
| S6 이후, E6 차감 기능 개방 전 | ① reward를 DUAL로 되돌린다. 새 지급은 다시 reward 원장에도 기록된다.<br>② `EVENT_ONLY` 기간의 지급을 `reward_grant`에서 찾아 같은 멱등 키로 reward 원장에 재생한다. 원래 발생 순서(grant 생성 순서)를 따르고, 진행 위치를 기록한다.<br>③ 재생이 끝나면 3.4-A 대사를 다시 실행한다 | **재생 완료 + 같은 시점 대사 불일치 0건**을 확인한 뒤에만 web-bff와 reward 호환 API 플래그를 reward로 되돌린다. 그 전까지는 asset을 계속 읽는다 | 없음 |
| E6 차감 기능 개방 후 | reward로 되돌리지 않는다. asset에서 수정해 나간다(fix-forward). 차감·이전·예약은 reward 모델로 표현할 수 없다 | — | — (단방향 지점) |

**리허설.** 개발 환경에서 운영 S6 승인 전에 아래 항목을 모두 통과하고 결과를 기록한다.
1. 같은 멱등 키 이벤트가 중복 도착(백필 + 실시간, 재발행)
2. reward 롤링 배포 중의 지급: 구버전과 신버전 인스턴스가 함께 있는 구간. S1 ①의 "전원 교체 후 Outbox 활성화" 순서를 지키지 않은 경우도 넣어, 대사가 누락을 잡는지 확인한다
3. 과거 차감이 원본 적립보다 먼저 도착
4. 백필 재발행 도중 reward·asset·Kafka 장애 후 진행 위치부터 재개
5. S6 롤백: 재생 중 장애 후 재개, 재생 완료 전 읽기 복귀 시도가 막히는지 확인
6. 호환 API의 커서 연속성(전환 전 커서로 전환 후 조회)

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
