# Migration Plan — v3.0

v3 §4 "Backward-compatible migration"과 §6.11 "기존 Reward Service가 포인트 데이터를 소유하는 경우 마이그레이션 계획을 먼저 수립한다"에 대한 계획이다. 이 문서는 계획이며 실행 승인이 아니다. 데이터 삭제와 컷오버 시점은 사용자 승인 대상이다(AGENTS, §13 규칙 12).

## 1. 원칙

1. **Expand → Migrate → Contract.** 스키마와 계약은 먼저 넓히고(추가만), 데이터와 소비자를 옮긴 뒤, 마지막에 좁힌다(삭제·제약 강화). Contract 단계는 별도 PR로 사용자 승인을 받는다.
2. 이미 적용된 Flyway 파일(V1…)은 고치지 않는다. 모든 변경은 새 버전 파일로 한다(DEVELOPMENT_STANDARDS).
3. 각 마이그레이션 PR에는 "직전 애플리케이션 버전이 새 스키마에서 동작하는가"를 적는다. Flyway에 down 마이그레이션이 없으므로 롤백은 직전 이미지 재배포로 한다. 이 방식은 Expand 전용 변경에서만 안전하다.
4. 다른 서비스의 DB를 직접 읽거나 쓰지 않는다. 이관 데이터도 이벤트나 서비스 API로만 옮긴다(v3 §4).
5. 현재 Production 배포 이력은 없다(Phase 14 미착수, OCI 배포 증거 없음). 포인트 원장 이관은 이 전제에서 **쓰기 중지 전환**을 기본안으로 한다(3.2, D-V3-12). 전제가 깨지면 이관 방식을 다시 결정한다.

## 2. 인프라: DB와 Topic 추가

| 항목 | 현재 | 계획 |
|---|---|---|
| 서비스 DB | `scripts/postgres-init.sh`가 auth, user, reward, challenge, badge, notification 6개를 **빈 볼륨 최초 기동 때만** 만든다 | 멱등 프로비저닝 스크립트를 추가한다(T-D). `CREATE ROLE/DATABASE IF NOT EXISTS`에 해당하는 검사를 하고 Secret 파일을 확인한다. 기존 볼륨에 신규 DB를 추가할 수 있어야 한다. 대상: social, content, recommendation, activity, schedule, deliberation, moderation, asset, commerce |
| badge_db | 생성돼 있지만 사용하는 서비스가 없다 | 그대로 둔다. Q-01 확정에 따라 보존한다. 삭제하려면 데이터 삭제로서 별도 승인을 받는다 |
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

### 3.2 기본안: 쓰기 중지 전환 (Manager 설계 결정, 2026-11-30)

**전제.** 운영 배포와 운영 데이터가 아직 없다. Phase 14는 미착수이고 OCI 배포 증거도 없다. 그래서 무중단 이중 운영(DUAL·EVENT_ONLY 병행) 대신, POINT 쓰기를 잠시 멈추고 한 번에 옮기는 방식을 기본안으로 한다. 멈추는 시간에는 포인트 지급과 차감이 지연된다. 같은 완료 이벤트에서 나오는 XP 지급도 함께 지연된다.

**전제가 깨지면 다시 결정한다.** 다음 중 하나라도 생기면 이 결정을 다시 해야 한다(D-V3-12). 쓰기 중지가 허용되지 않는 환경을 위한 이중 운영 설계는 그때 다시 만든다.
- 이관 전에 운영 배포가 이뤄짐
- 보존해야 할 운영 POINT 데이터가 생김
- 쓰기 중지 시간이 허용되지 않음

#### 전환 상태

reward-service에 단일 행 테이블 `point_migration_state`를 둔다. 상태는 `NORMAL` → `FROZEN` → `ASSET_ACTIVE` 순서로만 바뀐다. 되돌리기는 `FROZEN` → `NORMAL`만 허용한다.

| 상태 | POINT 쓰기 주체 | reward 지급 소비자 | `POST /point-debits` | POINT 조회 원본 |
|---|---|---|---|---|
| `NORMAL` | reward 원장 | 정상 소비 | reward 원장 차감 | reward |
| `FROZEN` | **없음** | 일시정지. 오프셋을 커밋하지 않아 완료 이벤트가 Kafka에 보류된다 | 503 `POINT_MIGRATION_IN_PROGRESS` + `Retry-After`. 멱등 키를 소비하지 않으므로 같은 키로 재시도할 수 있다 | 조회 전환 전에는 reward, 전환 후에는 asset (응답 형식 동일) |
| `ASSET_ACTIVE` | asset 원장 | 재개. POINT는 `reward.grant.issued.v1`로 asset에 전달하고, XP·레벨은 계속 reward에 기록한다 | asset 지갑 차감으로 넘기며 기존 의미를 유지한다 | asset |

**모든 쓰기 경로가 같은 상태를 본다.** POINT를 쓰는 경로는 지금 두 가지다. 챌린지 완료 소비자(POINT_CREDIT)와 `POST /point-debits`(POINT_DEBIT)이다. 관리자 조정은 미구현이며, 생기면 같은 규칙을 따른다.
- 각 경로는 원장 쓰기 트랜잭션 안에서 상태 행을 `SELECT … FOR SHARE`로 읽는다. 상태가 `NORMAL`일 때만 reward 원장에 쓴다.
- 상태 전이는 같은 행을 `FOR UPDATE`로 잡고 한다. 따라서 이미 시작된 쓰기 트랜잭션이 모두 끝나야 전이가 커밋된다. 전이 뒤 시작한 트랜잭션은 반드시 새 상태를 본다. 이 행 락이 처리 장벽이다.
- 새 쓰기 경로를 추가하는 PR은 이 규칙을 지킨다는 테스트를 포함해야 한다.

### 3.3 단계

| 단계 | 내용 | 완료 확인 | 되돌리기 |
|---|---|---|---|
| C0 준비 | asset-service의 Wallet·Ledger를 만든다. 레거시 열(`legacy_entry_id`, `sequence`)과 이관 체크포인트 테이블을 둔다. reward V4(`point_migration_state`, `reward_grant`, Outbox)와 POINT 원장 내보내기 API(서비스 scope)를 만든다. 개발 환경에서 3.6 리허설을 통과한다 | 리허설 기록 | 해당 없음 |
| C1 쓰기 중지 | ① reward 지급 소비자를 일시정지한다. 처리 중인 레코드는 끝내고, 이후 오프셋은 커밋하지 않는다. ② 상태를 `NORMAL` → `FROZEN`으로 전이한다. 전이 시각과 **W = 전이 커밋 시점의 최대 `entry_number`**를 상태 행에 기록한다 | 진행 중인 POINT 쓰기 트랜잭션 0건(행 락으로 보장), `idempotency`에서 처리 중인 차감 0건, 소비자 일시정지와 커밋된 오프셋 기록, 전이 후 POINT 원장 행 수 변화 0 | `FROZEN` → `NORMAL`, 소비자 재개 |
| C2 원장 확정 증명(manifest) | reward가 W 기준 manifest를 만든다. 항목: 전체 POINT 항목 수, 종류별 합계, 계정별 (항목 수, 마지막 `entry_number`, 마지막 `balance_after`), `entry_number` 오름차순으로 `id·entry_number·user_id·change·amount·balance_after·source`를 이어 계산한 SHA-256 다이제스트 | manifest 생성. W 이후 원장 변화 0 재확인 | 위와 같음 |
| C3 백필 | asset 이관 작업이 reward 내보내기 API에서 W 이하 항목을 `entry_number` **전역 오름차순** 페이지로 가져온다. 각 항목은 asset의 한 트랜잭션에서 처리한다: 계정 지갑 행을 잠그고, 원장 기록, 잔액 갱신, `balance_after` 일치 확인, 체크포인트(마지막 적용 `entry_number`) 갱신을 함께 한다 | 체크포인트 = W | 위와 같음. asset 이관 데이터는 폐기 |
| C4 대사 | asset이 같은 형식으로 manifest를 계산해 C2와 비교한다. 계정별 잔액, 계정별 항목 수, 계정별 마지막 번호, 전체 다이제스트가 모두 일치해야 한다(불일치 0건) | 일치 보고서 | 위와 같음 |
| C5 조회 전환 | reward의 `GET /api/v1/rewards/me`(`pointBalance`)와 `GET /api/v1/point-ledger-entries`, web-bff 지갑 조회를 asset 기반으로 바꾼다. 응답 형식, 오류 코드, 커서는 그대로 둔다. 쓰기가 멈춰 있으므로 두 구현의 결과를 정지된 같은 데이터로 비교할 수 있다(3.5-B) | 3.5-B 통과 | 조회 플래그를 reward로 되돌린 뒤 C1의 되돌리기 |
| C6 asset 쓰기 개시 | 상태를 `FROZEN` → `ASSET_ACTIVE`로 전이한다. 같은 시점부터 `point-debits`는 asset 지갑 차감으로 넘긴다. reward 지급 소비자를 재개해 보류된 완료 이벤트부터 처리한다. XP는 reward에 기록하고, POINT는 `reward_grant`와 Outbox로 asset에 전달한다. **이 시점 이후에는 되돌리지 않는다** | 보류 이벤트 소진, 3.5-C 통과 | 없음. asset에서 보정(fix-forward) |
| C7 정리 | reward POINT API를 deprecated로 표시한 뒤 제거하고, POINT 행을 보관하거나 삭제한다 | 소비자 0 확인 | 사용자 데이터 삭제 승인 필요 |

C1~C6 동안 사용자 영향은 포인트·XP 지급 지연과 차감 503뿐이다. 운영 데이터가 없는 현재 전제에서는 개발 환경에서 실행한다. 운영 환경에서 실행하게 되면 Q-17 승인을 받는다.

### 3.4 체크포인트·완전성·순서

- **재개 가능한 체크포인트.** 원본이 멈춰 있으므로 W 이하 항목 집합은 바뀌지 않는다. 그래서 전역 `entry_number` 오름차순 단일 커서가 진척을 정확히 나타낸다. 체크포인트는 적용 트랜잭션 안에서 함께 갱신된다. 중단 후에는 "체크포인트 다음 번호부터" 다시 가져온다. 항목 `id`와 (`origin`, `origin_key`)에 Unique 제약이 있어 경계에서 같은 항목을 두 번 받아도 한 번만 반영된다. 계정별 체크포인트는 필요 없다.
- **완전성 증명.** "처리한 가장 큰 번호"가 아니라, 원본이 확정한 C2 manifest(항목 수, 계정별 마지막 번호, 다이제스트)와 일치하는 것을 완전성의 증거로 쓴다. 번호에 빈틈이 있어도(IDENTITY 열의 비연속) 다이제스트와 항목 수로 누락을 잡는다.
- **계정별 순서.** 전역 오름차순 적용은 각 계정의 원본 원장 순서도 그대로 지킨다. 과거 차감은 그 앞의 적립보다 늦게 적용되고, 매 항목에서 `balance_after`가 맞는지 확인한다. 실시간 이벤트와 섞이는 구간이 없으므로 대기(staging) 테이블과 `previousEntryNumber` 연쇄는 쓰지 않는다.
- **멱등 키.** 레거시 항목: (`reward-legacy`, `<entry id>`). 개시 후 지급: (`reward`, `grant:<grantId>`). grantId는 reward가 `UNIQUE(source_type, source_id, kind)`로 출처당 한 번만 만든다. 개시 후 차감: 호출자·`Idempotency-Key` 기반(기존 reward 의미와 같음).
- **차감 멱등 기록의 이관.** reward-service `29c7c1e`에는 별도의 멱등 테이블이 없다. 원장 행 자체가 멱등 기록이다.
  - 저장 내용: `UNIQUE(actor, request_key)` 제약이 걸린 원장 행. `actor`는 호출 서비스 토큰의 `sub`, `request_key`는 `Idempotency-Key`다.
  - 재호출 처리: `RewardService.apply`가 같은 (actor, key)의 행을 찾는다. 입력(`userId`, `change`, `amount`, `source`)이 같으면 기존 항목을 201로 그대로 돌려주고, 다르면 422 `IDEMPOTENCY_KEY_MISMATCH`를 낸다.
  - 처리 중 요청: 어드바이저리 락으로 409를 낸다.
  - 롤백된 요청: 잔액 부족 등으로 롤백되면 행이 남지 않으므로 같은 키로 재시도할 수 있다.
  - 따라서 C6 이전에 성공한 차감의 멱등 기록은 C3 백필이 옮기는 POINT_DEBIT 원장 행 그 자체다. asset은 레거시 차감 행마다 다음을 함께 저장한다.
    - (`actor`, `request_key`)
    - 비교용 입력(`userId`, `amount`, `source.type`, `source.id`)
    - 원래 응답 필드(`ledgerEntryId` = 원장 `id`, `createdAt`, `balanceAfter`, `direction`)
  - asset 차감 멱등 저장소는 `UNIQUE(actor, request_key)` 하나의 이름공간을 쓴다. 레거시 행과 C6 이후 새 차감이 이 이름공간을 공유한다.
  - **호환 요건.** C6 이후 같은 호출자와 같은 `Idempotency-Key`로 전환 전 차감을 재시도하는 경우는 다음과 같이 처리한다.
    - 입력이 같으면 새 차감 없이 전환 전 결과를 그대로 201로 돌려준다. `ledgerEntryId`, `createdAt`, `balanceAfter`가 원래 값이어야 하고, 현재 잔액으로 다시 계산하지 않는다.
    - 입력이 다르면 422 `IDEMPOTENCY_KEY_MISMATCH`를 낸다.
    - reward 호환 API는 호출자 토큰의 `sub`를 그대로 actor로 asset에 넘긴다. 서비스 간 호출에 쓰는 reward 자신의 클라이언트 ID로 바꾸지 않는다.
  - 키 보존 기간: 레거시 차감 기록은 C7 정리 전까지 만료시키지 않는다. 현재 reward는 원장 행이 남아 있는 한 영구 보존하고, 초안 D-C09의 24시간 보존은 아직 적용되지 않았다.
- **커서와 정렬.** asset 원장의 `sequence` 값으로 기존 정렬과 커서를 이어 간다.
  - 레거시 행은 원래 `entry_number`를 `sequence`로 갖는다.
  - 개시 후 새 행은 W보다 큰 값부터 이어지는 시퀀스를 쓴다.
  - 그래서 사용자별 `sequence` 내림차순 정렬이 기존 `entry_number` 내림차순과 그대로 이어진다.
  - 기존 커서(원장 `id`의 Base64url)는 `legacy_entry_id` 또는 새 행 id로 찾는다.

### 3.5 정합성 검증

- **A. 대사(C4).** C2와 asset manifest의 계정별 잔액, 계정별 항목 수, 계정별 마지막 번호, 전체 합계, 다이제스트가 일치해야 한다. 음수 잔액 0건이어야 한다. 무작위 사용자 N명의 이력은 한 줄씩 비교한다.
  - 차감 멱등 기록 대사: C2 manifest에 POINT_DEBIT 행의 (`actor`, `request_key`) 목록 다이제스트와 개수를 추가한다. asset의 레거시 차감 멱등 기록 목록과 일치해야 한다. 누락·초과·중복 0건이어야 한다.
- **B. 조회 호환(C5).** 쓰기가 멈춘 같은 데이터로 reward 원본 구현과 asset 호환 구현을 호출해 비교한다.
  1. `pointBalance`가 같다.
  2. `point-ledger-entries`의 모든 페이지에서 항목·순서·`nextCursor`가 같다.
  3. 전환 전에 reward가 발급한 커서로 전환 후 다음 페이지를 이어 받아도 누락·중복이 없다.
  4. 잘못된 커서는 같은 `PAGINATION_CURSOR_INVALID`를 낸다.
  5. OpenAPI 계약(`contracts/openapi/reward-service.openapi.yaml`)을 두 구현이 모두 통과한다.
- **C. 개시 후 확인(C6).**
  1. 보류됐던 완료 이벤트가 정확히 한 번 처리된다. `reward_grant`와 asset 멱등 키 기준으로 확인한다.
  2. 새 행의 `sequence`가 W보다 크고, 레거시 커서와 이어진다.
  3. `point-debits` 호환 차감이 기존 의미를 지킨다. 같은 키 재호출은 같은 항목, 처리 중 409, 입력 변경 422, 잔액 부족 후 같은 키 재시도 가능, 동시 차감에도 음수 없음, 허용되지 않은 클라이언트 403.
  4. **전환 전 성공 차감의 재시도.** C6 이전에 reward에서 성공한 차감을 같은 호출자와 같은 `Idempotency-Key`로 C6 이후 다시 보낸다.
     - 같은 입력이면 201과 원래 `ledgerEntryId`·`createdAt`·`balanceAfter`가 돌아오고, 잔액과 원장 행 수는 변하지 않는다.
     - 입력을 바꾸면 422가 난다.
     - 다른 호출자가 같은 키를 쓰면 별개의 요청으로 처리된다.

불일치가 있으면 다음 단계로 가지 않는다. C6 이전이면 되돌린다. 보정은 음수 정정이 아닌 방식으로만 하며 기존 결정을 지킨다.

### 3.6 롤백, 백필 재개, 리허설

**롤백 경계.** 되돌릴 수 있는 구간은 C1~C5뿐이다. 이 구간에서는 reward 원장에 어떤 쓰기도 일어나지 않고 asset도 사용자 쓰기를 받지 않는다. 그래서 재생할 지급이나 차감이 없다. 되돌리는 순서는 ① 조회 플래그를 reward로 ② 상태를 `NORMAL`로 ③ 소비자 재개다. 보류된 이벤트는 reward가 원래대로 처리한다. C6 이후에는 되돌리지 않고 asset에서 보정한다.

**백필 중단과 재개.** asset 이관 작업, reward 내보내기 API, DB 중 어느 것이 실패해도 체크포인트 다음 번호부터 다시 시작한다. 재개 뒤 C4 대사를 처음부터 다시 실행한다. 쓰기 중지가 길어지면 Kafka 보존 기간 안에 C6에 도달해야 한다. 도달할 수 없으면 C1의 되돌리기로 복귀한다.

**리허설 (C0 완료 조건).** 개발 환경에서 모두 통과하고 결과를 기록한다.
1. 진행 중인 지급 트랜잭션과 차감 요청이 있을 때 C1 전이를 실행한다. 전이는 그 트랜잭션들이 끝난 뒤에만 커밋되는지, 이후 쓰기는 모두 거부되는지 확인한다.
2. `FROZEN` 중 차감 요청은 503을 받고, 같은 키로 C6 이후 재시도하면 한 번만 반영되는지 확인한다.
3. 롤링 배포 중(구버전 인스턴스가 남은 상태)에 C1을 시도한다. 구버전은 상태 행을 읽지 않으므로 **전 인스턴스가 상태 확인 버전이 된 뒤에만 C1을 허용**하는지 확인한다.
4. 백필을 임의 지점에서 강제로 중단한 뒤 재개한다. 중복·누락이 없고 다이제스트가 일치하는지 확인한다.
5. 다이제스트 불일치·항목 누락을 일부러 넣어 C4가 막는지 확인한다.
6. 과거 차감이 있는 계정의 `balance_after` 일치를 확인한다.
7. C5의 커서 연속성과 C5 이후 롤백(조회 복귀)을 확인한다.
8. C6 후 보류 이벤트가 정확히 한 번 처리되는지, 새 행이 기존 커서와 이어지는지 확인한다.
9. C1 전에 reward에서 성공한 차감(입력 A)을 C6 이후 같은 호출자·키로 다시 보낸다. 다음 세 경우를 확인한다.
   - 같은 입력 A: 중복 차감 없이 원래 결과가 반환된다.
   - 입력 B: 422가 난다.
   - 동시 재시도 2건: 한 건은 409 또는 원래 결과, 다른 한 건은 원래 결과이며 잔액 변화는 0이다.
10. C1 전에 잔액 부족으로 실패한 키를 C6 이후 재시도한다. 새 차감으로 정상 처리되는지 확인한다(기록이 없었으므로).

### 3.7 재검토 지적별 해소

| 지적 (재검토 208b3b7) | 해소 방법 |
|---|---|
| 조회 일관성: DUAL 구간의 비동기 지연 때문에 고정 데이터 비교가 불가능했다 | DUAL 구간을 없앴다. 조회 전환(C5)은 쓰기가 멈춘 정지 데이터에서 하므로 고정 데이터 비교가 성립한다. 개시 후에는 asset이 유일한 원본이라 같은 DB에서 읽고 쓴다. 새 행의 정렬·커서는 `sequence` 이어 붙이기로 해결했다. 차감 전환 시점은 C6로 고정했다 |
| 모든 쓰기 경로가 같은 전환 상태를 봐야 한다 | 단일 상태 행을 `FOR SHARE`(쓰기)와 `FOR UPDATE`(전이)로 다루는 처리 장벽을 두었다. 쓰기 경로를 열거했고, 구버전 인스턴스가 남은 상태의 전환은 금지했다(리허설 3). asset은 계정 지갑 행 락 안에서 항목 단위로 원자 반영한다 |
| 재개 가능한 백필 체크포인트와 완전성 증명 | 원본이 멈춰 있으므로 전역 단일 체크포인트로 충분하다. 체크포인트는 적용 트랜잭션 안에서 함께 갱신한다. 완전성은 원본이 확정한 manifest(항목 수, 계정별 마지막 번호, 다이제스트)로 증명한다 |
| EVENT_ONLY 지급과 차감의 롤백 | EVENT_ONLY 구간을 없앴다. 되돌릴 수 있는 구간(C1~C5)에는 지급도 차감도 없다. C6 이후는 되돌리지 않는다고 명시했다. DUAL 재개와 과거 지급 재생 사이의 순서 문제도 생기지 않는다 |

### 3.8 E6 선행 조건 중 미해결 항목 (구현 단계에서 결정)

E6-02 착수 전에 설계 PR에서 정하고 리뷰를 받는다.
1. 상태 저장 방식: 테이블 행 락 또는 PostgreSQL 어드바이저리 락. 인스턴스 버전 확인 방법(리허설 3).
2. Kafka 일시정지 방법(리스너 컨테이너 pause 또는 stop)과 최대 쓰기 중지 시간. 기준은 `challenge.participation.events` 보존 기간이다.
3. `FROZEN` 중 차감 응답: 오류 코드 `POINT_MIGRATION_IN_PROGRESS`의 OpenAPI 반영과 `Retry-After` 값.
4. 내보내기 API의 경로, scope, 페이지 크기. manifest 다이제스트의 직렬화 형식.
5. asset `sequence` 시작값 설정 방식과 기존 커서 해석 규칙.
6. 개발 환경에 보존할 POINT 데이터가 있는지 확인. 롤백 시 asset 이관 데이터를 폐기하는 절차.
7. 쓰기 중지 동안 XP도 함께 지연되는 것을 수용할지. 수용하지 않으면 XP만 처리하도록 소비자를 나눠야 한다.
8. 전제(운영 데이터 없음)가 E6 착수 시점에도 유지되는지 재확인.
9. asset 차감 멱등 저장소의 스키마(레거시 응답 필드 보관 위치)와 C7 이후 레거시 키 보존 기간.

## 4. 서비스별 스키마 변경 계획

| 서비스 | 새 마이그레이션(예정 번호) | 내용 | 직전 버전 호환 |
|---|---|---|---|
| user-service | V2 (PR #4, 진행 중) | `profile.image_id` 추가 | 호환(nullable 추가) |
| user-service | V3 | 항목별 공개 범위 컬럼(PUBLIC·FOLLOWERS·PRIVATE, Q-04 확정 기본값), 검색 노출 여부, 닉네임 변경 시각(Q-05의 30일 제한), 검색 인덱스 | 호환(기본값 있는 추가) |
| user-service | 코드 | `level`, `total_experience`를 `reward.level.events`·`reward.experience.events` 조회 모델로 갱신. 컬럼은 유지한다 | 호환 |
| reward-service | V4 | `reward_grant`, `reward_outbox` | 호환 |
| reward-service | V5 | `badge`, `badge_award`(중복 정책, `UNIQUE(badge_id, source_type, source_id)`), `achievement` | 호환 |
| reward-service | V6 이후(C7, 승인 후) | POINT 데이터 보관 또는 삭제 | **비호환. 승인 필요** |
| challenge-service | V2 | `participation.participant_type`·`participant_id`(기본 USER·user_id로 백필), `scope` 추가. 기존 `UNIQUE(challenge_id, user_id)`는 INDIVIDUAL용으로 유지 | 호환 |
| challenge-service | V3 | competition, competitor, contribution, result 테이블 | 호환 |
| notification-service | V5 | `web_notification.category` CHECK를 신규 카테고리를 포함한 새 제약으로 교체한다. 다른 방법은 참조 테이블로 바꾸는 것이다 | 조건부. 직전 버전이 모르는 카테고리 행을 읽으면 실패할 수 있다. 롤백 전에 신규 카테고리 생산을 먼저 멈춘다 |
| auth-service | V7 | `account_restriction`(제재 집행 상태, 출처 sanction id, 기간) | 호환 |
| 신규 9개 서비스 | V1 | 각자 DB에서 시작한다. Outbox·Inbox·audit_log 테이블을 포함한다 | 해당 없음 |

## 5. Group → Community (V4.1 §5·§11, 2026-12-01)

**전제(확인).** 그룹 구현과 데이터가 아직 없다. social-service 저장소가 없고, 그룹 테이블과 운영 데이터도 없다(Group은 D-V41-07로 community 소유). 2026-12-01 `gh repo list`로 확인했다. 그룹은 ai-team #11의 계약 초안에만 있다. 따라서 V4.1 §5의 "기존 Group 데이터/ID 계약 보존"이 지켜야 할 대상은 **데이터가 아니라 계약**이다. 대상은 PrincipalRef `GROUP`, ResourceRef `type=group`, 계약 초안의 `groupId` 의미다.

이관 방식은 **안 A(Community로 시작)로 확정됐다**(Q-27, 사용자 결정 2026-12-02, DECISIONS D-V41-07). 절차는 다음과 같다(ARCHITECTURE_GAP_ANALYSIS C-02).

| 단계 | 내용 | 확인 | 되돌리기 |
|---|---|---|---|
| G0 | Q-27 결정(**완료, 2026-12-02**)과 community-service 저장소 생성 승인(Q-32 community 부분 확정 2026-12-07, D-V41-13: Community 개발 착수 때 `Team-JEGL/community-service` 공개 생성. 아직 생성 전) | 결정 기록(DECISIONS D-V41-07) | — |
| G1 | community 계약 초안 작성(V41-C1)(**완료: 승인·병합 2026-12-07, ai-team #24 `840ef90`. 저장소 생성·구현은 아직 안 함**). CommunitySpace(type GLOBAL/CHANNEL/CREW/TEAM), Membership, SpaceRole, Permission, SpacePolicy, ExternalBinding. #11 그룹 계약의 기능(역할·가입 방식·초대·가입 신청·그룹 명의 실행자)을 모두 대응시킨 표를 넣는다 | 대응표 누락 0, 계약 검증 PASS | 계약 PR 미병합 |
| G2 | #11 social 계약의 그룹 부분에 `x-status: superseded`와 대체 계약 링크를 추가한다(파일 삭제 없음). Topic 선언에서 `social.group.events`를 `superseded`로 바꾸고 `community.space.events`·`community.membership.events`를 추가한다 | 선언 일관성 검사(infrastructure CI) | 선언 되돌리기(발행 이력이 없으므로 영향 없음) |
| G3 | ID 호환: PrincipalRef `GROUP`의 `id`와 ResourceRef `group`의 `id`는 CREW/TEAM 공간 ID로 해석한다. community는 `type=group` ResourceRef를 계속 받는다 | 계약 테스트: `group` 참조로 멤버십 조회가 된다 | — |
| G4 | 소비 서비스(challenge V2, schedule, deliberation, social 추천서)는 멤버십 조회를 community API로 한다 | 각 작업의 계약 테스트 | — |

**운영 데이터가 생긴 뒤에 옮기게 되면**(안 B, 또는 안 A 결정 전에 social에 그룹을 구현한 경우. D-V41-07로 안 A가 확정돼 현재는 해당 없음, superseded) 1장 원칙과 3장의 방식을 따른다. 그때의 계획은 다음과 같다. 실행 전에 따로 승인을 받는다.
1. community에 같은 ID로 백필한다.
2. 대사를 한다(공간 수, 멤버십 수, 역할별 수, 다이제스트).
3. 쓰기 중지 전환 또는 호환 API로 옮긴다.
4. 롤백 경계를 정한다.

기존 그룹을 임의로 GLOBAL로 공개하지 않는다(V4.1 §5). 백필되는 공간의 공개 범위는 원래 그룹의 가입 방식에서 더 넓히지 않는 값으로 정한다.

## 6. V4.1 추가 이관 항목 (2026-12-01)

| 항목 | 내용 | 계획 | 상태 |
|---|---|---|---|
| POINT → 다중 재화 | V4.1 §7.1: 공통 P를 기본 재화로 삼고 채널·크루·팀·이벤트 전용 재화로 확장 | 3장(쓰기 중지 전환, D-V3-12)을 그대로 쓴다. C0에서 asset에 `CurrencyDefinition` 공통 P를 만들고, 레거시 POINT 원장을 그 `currencyId`로 백필한다. manifest·대사(3.5)에 `currencyId`를 추가한다. 활성 잔액 원본은 C6 전에는 reward, 후에는 asset으로 언제나 하나다 | 계획. E6-01 설계 PR에서 확정 |
| 공개·공간 없는 기존 레코드 | V4.1 §11 "기존 공개/공간 없는 레코드 안전 기본값 백필" | 대상 후보: user 프로필(이미 Q-04 공개 범위가 있음), challenge(공개 목록 존재), notification(개인 소유). 백필 기본값은 **현재 노출 범위를 넘지 않는 값**으로 정한다. 예: 공개 챌린지는 PUBLIC+GLOBAL, 개인 데이터는 PRIVATE(SELF). 각 서비스의 Expand 마이그레이션(nullable 추가 → 백필 → 기본값·제약)으로 한다 | 계획. Q-30 확정(2026-12-02: Q-04 값 유지 + 매핑)에 따라 서비스별 값은 각 Expand PR에서 정한다 |
| AI actorKind | V4.1 §11 "AI actorKind 호환 확장" | PrincipalRef enum(USER/GROUP/SYSTEM)은 바꾸지 않는다. AI 사용자는 USER + `actorKind=AI`로 표현하자고 제안한다(CloudEvents 유지는 Q-29로 확정, actorRef 세부는 봉투 1.2.0 계약 리뷰) | 제안 |

운영 데이터 자동 삭제는 하지 않는다(V4.1 §11). 삭제·보관(C7 등)은 기존대로 사용자 승인 대상이다.
