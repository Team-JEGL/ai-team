# asset-core-v0.1.0 → v0.2.0 호환성·전환·롤백 명세

이 문서는 [asset-core-v0.1.0](../asset-core-v0.1.0/README.md)과 `asset-service` 기준 스키마(`V1__asset_core.sql`~`V3__early_compensation_input.sql`)를 바탕으로 `asset-core-v0.2.0`(`DL-AS01a`)에서 달라지는 점, `tmp-*` 임시 식별자 처리, 전환 순서와 되돌리는 방법, 향후 다중 재화 확장 조건, 그리고 미구현 소비자·기능(`예정`)을 정의한다.

## 1. v0.1.0 대비 변경점 (API · 이벤트 · DB)

### 1.1 HTTP API 변경점

| 영역 | v0.1.0 | v0.2.0 | 호환성 성격 |
|---|---|---|---|
| 경로·operationId (8개) | `/api/v1/me/inventory*`, `/api/v1/admin/items/grants`, `/api/v1/internal/wallets/*`, `/api/v1/internal/users/{userId}/wallet/balances` | **동일(변경 없음)** | 하위 호환 |
| `auth-service/scopes.yaml` | 6개 scope(사용자 2, 관리자 1, 서비스 3, `clients: []`) | **동일(새 scope 없음, `clients: []` 유지)** | 하위 호환 |
| `asset-opening-v0.1.0` 교차 경계 | 개설권 6개 operation·공통 컴포넌트 일치 | **동일(변경 없음)** | 하위 호환 |
| `CurrencyId` 스키마 | `pattern: ^tmp-[a-z0-9]+(-[a-z0-9]+)*$` (`tmp-*`만 허용, `POINT` 거부) | `enum: [POINT]` (기본 공통 재화 `POINT` 허용, 표시 이름 `G`, **`tmp-*` 거부**) | **Breaking** (단, v0.1.0 지갑 API는 운영 flag OFF·허용 클라이언트 0개이므로 운영 소비자 영향 0건) |
| 지갑 발행·차감 feature flag | `asset.wallet.internal-api` (`default: false`) | `asset.wallet.internal-api` (`default: false`) 및 `asset.wallet.real-currency-transfer` (`default: false`, `D-V41-118`) | 구현은 `asset.wallet.internal-api`와 `asset.wallet.real-currency-transfer` 두 flag를 모두 확인해야 하며, 둘 중 하나라도 OFF이면 `409 ASSET_FEATURE_DISABLED`를 반환한다 |
| `listUserWalletBalances` 응답 | `currencyId`가 `tmp-*`인 행만 노출 | 정식 재화(`POINT`)만 노출(`tmp-*` 행 제외). `currencyId=tmp-*` 쿼리는 `400 VALIDATION_FAILED` | **Breaking** (`tmp-*` 테스트 호출 기준) |
| `x-decision` / `x-pending-decision` | `CurrencyId`·지갑 경로에 `Q-26`·`Q-36` 미결 | 기본 재화 명칭(`D-V41-116`·`Duet-D01`), 실재화 0원 가상 원장(`D-V41-118`), 주간 지표 주 경계(`D-V41-127`), `G` 정수 단위 `precision = 0`(`D-V41-128`) 확정 반영. 잔여 미결은 `Q-36`, `D-B16`, `AS02-D01`·`D03`·`D05`~`D09`로 분리 | 문서·메타 정비 |
| 인벤토리·User Lock·관리자 발급 | 개체형 `INSTANCE`만, `expiresAt` null, `asset.admin-item-grant` 기본 OFF | **동일(변경 없음)** | 하위 호환 |

### 1.2 이벤트 변경점

| 이벤트 / 토픽 | v0.1.0 | v0.2.0 | 비고 |
|---|---|---|---|
| `asset.reservation.changed.v1` (`asset.transaction.events`) | `asset-opening-v0.1.0` 정의, 승격 미결(`AD7`) | **변경 없음** (아이템 개체 이벤트이며 `currencyId` 미포함) | 하위 호환 |
| `asset.item.granted.v1` | 미발행(`예정`) | **미발행 유지(`예정`)** | `AD7` 미결 |
| `asset.wallet.*` | 미발행(후보 유지) | **미발행 유지(`예정`)** | `AD7`, `D-V41-118` 실재화 활성화 후 검토 |
| 주간 지표 이벤트·토픽 | 없음 | **추가하지 않음** (새 Kafka 토픽·ACL 생성 금지) | DB `wallet_ledger_entry` 기반 배치·조회 집계 계약만 정의 |
| `reward.grant.issued.v1` 소비 | 범위 밖 | **범위 밖(`예정`, `DL-AS01c`)** | E6-02 이관 단계 |

### 1.3 DB 스키마 변경점 (`asset-service` `V1`~`V3` 기준)

이미 적용된 Flyway 파일(`V1__asset_core.sql`, `V2__opening_reservations.sql`, `V3__early_compensation_input.sql`)은 수정하지 않는다([MIGRATION_PLAN.md §1](../../../docs/common-platfom/MIGRATION_PLAN.md#1-원칙)). 모든 DB 변경은 새 버전 마이그레이션(`V4+`, 구현 단계 `예정`)으로 추가한다.

| 테이블 / 제약 | `V1` 스키마 기준 | v0.2.0 구현 시 변경 방향 (Expand → Contract) | 직전 버전 호환 |
|---|---|---|---|
| `currency_definition` | `id CHECK (id ~ '^(POINT|tmp-[a-z0-9]+(-[a-z0-9]+)*)$' AND length(id) <= 40)`, `display_name`, `precision DEFAULT 0`, `active`, `created_at`, `updated_at` | **Expand(`V4+`):** `('POINT', 'G', 0, TRUE)` 행을 멱등 시드(`ON CONFLICT (id) DO NOTHING`, `D-V41-128` 확정 `precision = 0`). `V1` CHECK는 `POINT`와 `tmp-*`를 모두 허용하므로 유지. **Contract(별도 승인 후):** 모든 환경(MN56 포함) `tmp-*` 데이터 0건 확인 뒤 CHECK에서 `tmp-*` 제거 | Expand 호환(구버전은 `tmp-*`만 노출하고 `POINT` 무시). Contract는 비호환·별도 승인 필수 |
| `wallet_balance` | PK `(owner_type, owner_id, currency_id)`, `available/reserved` 0..`2^53-1` CHECK | 스키마 변경 없음. 다중 재화 키 구조 유지. `wallet_ledger_entry`의 FK 제약 때문에 0원 가상 원장(`VIRTUAL_ZERO_TRANSFER`, `DL-AS01b` `예정`) 기록에도 해당 `(USER, owner_id, currency_id)`의 `wallet_balance` 행(예: `0/0` upsert)이 필요하다 | 호환 |
| `wallet_ledger_entry` | `entry_type IN ('ISSUE', 'DEBIT', 'VIRTUAL_ZERO_TRANSFER')`, append-only 트리거, `(owner_type, owner_id, currency_id, entry_number DESC)` 인덱스 | **Expand(`V4+`, 선택):** 주간 지표 기간 집계를 위한 `(currency_id, created_at, entry_number)` 보조 인덱스 추가 가능. 기존 제약·append-only 트리거 유지 | 호환 |
| `wallet_audit_record` | `action IN ('WALLET_ISSUE', 'WALLET_DEBIT', 'WALLET_VIRTUAL_ZERO_TRANSFER')`, `amount >= 0`, `entry_id UNIQUE`, append-only 트리거 | 스키마 변경 없음. `DL-AS01b`(`예정`)에서 0원 가상 원장을 기록할 때는 원장 유형(`VIRTUAL_ZERO_TRANSFER`)과 감사 행위(`WALLET_VIRTUAL_ZERO_TRANSFER`) 및 감사 금액 `0` 허용 제약을 일관되게 적용해야 한다 | 호환 |
| `idempotency_record` | PK `(caller_id, operation, idempotency_key)` | 스키마 변경 없음 | 호환 |
| 주간 지표 스냅샷 테이블 *(예정)* | 없음 | 저장형 집계를 채택할 경우 `V4+` Expand 마이그레이션으로 신규 테이블 추가(`AS02-D07` 연계). `PROVISIONAL` 중간 집계와 `FINAL`(`revision = 1`)의 번호 충돌을 피하기 위해 확정 스냅샷(`FINAL`·`RESTATED`)만 `(currency_id, window_start, window_end, timezone, revision)` 이력 테이블에 저장하거나 키에 `status`를 포함한다([WEEKLY_METRICS.md §3·§4](WEEKLY_METRICS.md)) | 호환(신규 테이블) |

### 1.4 향후 추가 다중 재화 도입 시 호환성 조건 (`AS02-D06` 연계)

DB 키(`(owner_type, owner_id, currency_id)`)와 응답 구조(`WalletBalanceList`)는 다중 재화를 유지하지만, 출시 1차의 `CurrencyId`가 닫힌 `enum: [POINT]`이므로 향후 비-`POINT` 재화(채널·크루·팀·이벤트 전용)를 추가할 때는 아래 두 조건을 먼저 충족해야 한다.

1. **엄격한 응답 소비자 호환성:** 닫힌 `CurrencyId` enum에 값을 추가하는 변경은 응답 스키마를 엄격하게 검증하는 소비자에게 **호환성 파괴(breaking change)**가 된다. 새 재화를 노출하기 전에 소비자가 모르는 `currencyId`를 안전하게 수용·무시할 수 있도록 사전 배포하거나 새 계약 버전으로 전환해야 한다.
2. **`V1` DB CHECK 선확장:** `V1__asset_core.sql`의 `currency_definition.id` CHECK는 `^(POINT|tmp-[a-z0-9]+(-[a-z0-9]+)*)$`만 허용한다. 따라서 비-`POINT` 정식 재화를 등록·노출하기 전에 반드시 새 Flyway Expand 마이그레이션으로 DB CHECK를 먼저 확장해야 한다.

## 2. 임시 `tmp-*` 식별자 거부 및 환경별 처리 규칙

### 2.1 새 환경 (로컬 · 신규 스테이징 · 향후 운영)

1. **시드 금지:** `currency_definition`에 `tmp-*` 재화를 시드하지 않는다. 출시 기본 활성 재화는 `POINT`(표시 이름 `G`) 1종뿐이다.
2. **API 입력 검증 거부:** `issueWalletCurrency`·`debitWalletCurrency` 요청 본문의 `currencyId`, `listUserWalletBalances` 쿼리 파라미터 `currencyId`에 `tmp-*`가 들어오면 입력 검증 단계에서 **`400 VALIDATION_FAILED`**를 반환한다. (단, 지갑 flag가 OFF이면 판정 순서에 따라 입력 검증보다 먼저 `409 ASSET_FEATURE_DISABLED`를 반환한다.)
3. **신규 입력 검증과 저장된 DB 행 읽기 분리:** `DL-AS01a` 구현에서는 **신규 API 입력 검증(`POINT` 등 정식 재화만 허용, `tmp-*` 거부)**과 **저장된 DB 행 읽기(폐기 전 잔여 `tmp-*` 원장·감사·잔액의 내부 조회 및 대사)**의 `currencyId` 검증을 분리해야 한다. 도메인 객체가 DB 조회 시에도 `POINT` 전용 규칙만 허용하면 `tmp-*` 폐기 전 내부 대사와 감사 조회가 실패한다.
4. **목록 조회 격리:** `listUserWalletBalances`에서 `currencyId` 쿼리를 생략해도 정식 재화(`POINT` 등 비-`tmp-*`) 행만 반환한다. DB에 잔여 `tmp-*` 행이 있더라도 API 응답에 노출하지 않는다.
5. **허용 목록 설정 차단:** `asset.wallet.issuance-permissions`·`asset.wallet.debit-permissions` 설정에 `tmp-*` `currencyId`가 포함되면 설정 검증에서 기동을 거부한다(fail-fast). 따라서 `tmp-*` 허용 설정이 남아 있는 환경은 v0.2.0 배포 전에 해당 설정을 먼저 제거해야 한다(§3.1 단계 2).
6. **주간 지표 제외:** 주간 지표 집계 대상은 정식 재화(`POINT`, 향후 승인된 다중 재화)에 한정하며 `tmp-*` 행은 집계하지 않는다.

### 2.2 기존 MN56 환경 (`D-V41-116`, `AS02-D01`)

1. `D-V41-116`에 따라 MN56에 `tmp-*` ID로 쌓인 원장·잔액·감사 데이터는 **이관하지 않고 폐기**한다.
2. **단, 이 계약 단계에서는 MN56의 `tmp-*` 데이터를 조회·폐기·변경하지 않는다.** 실제 존재 여부 확인 및 폐기 실행은 `DL-AS01a` 진행 시 **별도 사용자 확인(`AS02-D01`)**을 받은 뒤 수행한다.
3. 폐기 전까지는 `V1__asset_core.sql`의 `currency_definition` CHECK를 유지해 기존 행과의 DB 충돌을 피하고, v0.2.0 애플리케이션 계층에서는 신규 API 입력 거부(`400`)·목록 조회 비노출·지표 제외로 격리하되 내부 대사·감사 읽기는 저장 행 검증 분리(§2.1-3)로 깨지지 않게 유지한다.
4. 실제 폐기 실행 시에는 `wallet_audit_record`와 `wallet_ledger_entry`에 걸린 `asset_prevent_mutation()` append-only 트리거 및 FK 참조 순서(`wallet_audit_record` → `wallet_ledger_entry` → `wallet_balance` → `currency_definition`, 필요 시 `idempotency_record` 정리)를 반영한 별도 승인 절차를 따른다.

## 3. 전환 순서와 되돌리는 방법

### 3.1 전환 순서 (Expand → 사전 드레인·설정 정리 → Switch → 별도 승인 후 폐기/Contract)

| 단계 | 작업 내용 | 선행 조건 | 완료 확인 |
|---|---|---|---|
| **0. 계약 확정** | `asset-core-v0.2.0` 계약 리뷰·승인 (`D-V41-127`·`D-V41-128` 확정 반영 완료) | `asset-core-v0.1.0` 보존, CI 통과 | 리뷰 승인 및 결정 기록 |
| **1. Expand (DB)** | `asset-service` 새 마이그레이션(`V4+`, `예정`): `currency_definition('POINT', 'G', 0, TRUE)` 멱등 등록(`D-V41-128`) + 주간 지표 인덱스 추가. `V1`~`V3` 무변경, `V1` CHECK 유지 | 단계 0 | 마이그레이션 성공, 직전 앱 버전 정상 기동 확인 |
| **2. 전환 전 드레인·대사·설정 정리** | v0.2.0 배포 전에 아래 순서를 반드시 완료한다: ① **호출자의 신규 `tmp-*` 요청 중단** → ② **flag ON인 구버전에서 응답 유실 `tmp-*` 건 재시도**(저장된 멱등 결과 재현·종결) → ③ **모든 인스턴스에 지갑 API flag OFF 반영**(`asset.wallet.internal-api = false`, `asset.wallet.real-currency-transfer = false`; 기동 시 설정 로드이므로 전 인스턴스 반영 확인) → ④ **진행 중 트랜잭션 종료 대기** → ⑤ **남은 미확인 건을 원장(`wallet_ledger_entry`)·멱등 기록(`idempotency_record`)으로 대사** → ⑥ **`asset.wallet.issuance-permissions`·`debit-permissions`에서 모든 `tmp-*` 허용 설정 제거** | 단계 1 | 전 인스턴스 flag OFF 반영, 진행 중 지갑 쓰기 트랜잭션 0건, 응답 유실 `tmp-*` 미확인 건 0건, 설정에 `tmp-*` 항목 0건 |
| **3. Switch (앱 배포)** | ⑦ `asset-service` v0.2.0 코드 배포(`예정`): `CurrencyId = POINT` 수용, 신규 `tmp-*` 입력 `400` 거부·목록 비노출(저장 행 내부 읽기는 분리 유지), 구현은 `asset.wallet.internal-api`와 `asset.wallet.real-currency-transfer` 두 flag를 모두 확인, 주간 지표 집계(`D-V41-127` 월요일 0시 `Asia/Seoul`) 반영 | 단계 2 | 기동 성공(fail-fast 통과), 계약 테스트·flag OFF 회귀 테스트·주간 지표 테스트 통과 |
| **4. MN56 `tmp-*` 폐기 (게이트)** | MN56 `tmp-*` 데이터 존재 여부 확인 및 이관 없는 폐기 실행(`예정`) | **별도 사용자 확인(`AS02-D01`, `D-V41-116`)** | MN56 모든 지갑 테이블에 `tmp-*` 행 0건 확인 |
| **5. Contract (DB 제약 축소, 게이트)** | 별도 마이그레이션 PR로 `currency_definition.id` CHECK에서 `tmp-*` 허용 패턴 제거(`예정`) | 단계 4 완료(전 환경 `tmp-*` 0건) + 별도 PR 승인(`MIGRATION_PLAN.md §1`) | `tmp-*` DB INSERT 거부 테스트 통과 |
| **6. 후속 연계 (`예정`)** | `DL-AS01b`(에스크로·5% 수수료 소각, 0원 가상 원장·flag OFF) → `DL-AS01c`(`reward` `POINT` → `asset` `POINT` C0~C6 이관) → 실재화 이동 flag ON(별도 사용자 결정 `D-V41-118`) | 각 작업 선행 게이트 | 각 작업 종료 게이트 |

#### 응답을 잃은 `tmp-*` 요청과 멱등 키 재사용 규칙
- **응답 유실 `tmp-*` 요청 처리:** 구버전(v0.1.0)도 멱등 조회 전에 `asset.wallet.internal-api` flag를 먼저 확인하므로(`WalletController.kt`), flag를 끈 뒤에는 구버전에서도 `409 ASSET_FEATURE_DISABLED`가 반환되어 재시도로 결과를 재현할 수 없다. 신버전(v0.2.0)에서는 flag OFF 시 `409 ASSET_FEATURE_DISABLED`, flag ON 시 입력 검증 단계에서 `400 VALIDATION_FAILED`를 받는다. 따라서 응답 유실 `tmp-*` 건은 **단계 2-①(신규 요청 중단) 직후 flag ON인 구버전에서 재시도(②)**로 먼저 종결하고, 전 인스턴스 flag OFF 반영(③)·진행 중 트랜잭션 종료(④) 이후에도 남은 건은 **원장·멱등 기록 직접 대사(⑤)**로 종결해야 하며, v0.2.0 배포 후에는 `tmp-*` 요청을 재시도하지 않는다.
- **기존 키의 `POINT` 재사용 금지 (`422`):** `idempotency_record`의 PK는 `(caller_id, operation, idempotency_key)`다. 구버전에서 `tmp-*` 본문으로 이미 기록된 키를 동일 호출자가 `POINT` 본문으로 재사용할 때, **두 지갑 flag(`asset.wallet.internal-api`, `asset.wallet.real-currency-transfer`)가 모두 ON이고 허용 목록 검사를 통과해 멱등 조회 단계에 도달하면** `request_hash` 불일치로 **`422 IDEMPOTENCY_KEY_MISMATCH`**가 반환된다(그 앞 단계에서는 flag OFF 시 `409 ASSET_FEATURE_DISABLED`, 허용 목록 미포함 시 `403 ASSET_*_NOT_PERMITTED`가 선행한다). 전환 후 `POINT` 요청은 반드시 새 `Idempotency-Key`(UUID v7)를 생성해 보내야 한다.

### 3.2 되돌리는 방법 (Rollback)

| 시점 | 되돌리기 가능 여부 | 절차 | 데이터·응답 유실 영향 |
|---|---|---|---|
| **단계 0 (계약 PR)** | 가능 | `contracts/common-platform/asset-core-v0.2.0/` 제거 및 `scripts/verify-common-platform-contracts.mjs`·`contracts/common-platform/README.md` 원복 | 없음 (`asset-core-v0.1.0` 무변경) |
| **단계 1~3 (Expand · 드레인 · v0.2.0 앱 배포, flag OFF 유지)** | **가능** | Flyway down 마이그레이션은 사용하지 않는다(`MIGRATION_PLAN.md §1`). ① 직전 `asset-service` 이미지를 재배포한다. ② 필요 시 직전 환경의 지갑 설정(`tmp-*` 테스트 허용 설정 포함)을 복원한다. `V4+` Expand 변경(`POINT` 시드 행·보조 인덱스)은 구버전(`tmp-*`만 노출)과 호환된다. 단계 4 폐기 전이라면 미확인 `tmp-*` 응답 유실 건은 원장·멱등 기록 대사로 확인할 수 있으며, HTTP 재시도로 재현해야 하는 경우에는 구버전 복귀 및 전 인스턴스 설정 복원(`internal-api = true` 및 해당 `tmp-*` 허용 설정) 뒤에만 재시도할 수 있다 | 두 지갑 flag가 OFF였으므로 `POINT` 실재화 잔액·원장 변경 0건 |
| **단계 4 (MN56 `tmp-*` 폐기 후)** | **불가(비가역)** | 폐기된 임시 테스트 데이터는 복구하지 않는다. 따라서 단계 4는 반드시 별도 사용자 확인 후 실행한다 | MN56 `tmp-*` 데이터 영구 제거 |
| **단계 5 (Contract CHECK 축소 후)** | **불가(직전 앱의 `tmp-*` 쓰기 불가)** | `tmp-*` 재허용이 필요하면 새 Flyway 마이그레이션(fix-forward)으로만 변경한다 | 별도 승인 후에만 도달 |

## 4. 미구현 소비자 및 후속 기능 현황 (`예정`)

이 계약 단계에서는 아래 소비자와 기능이 아직 구현·연결되지 않았으므로 모두 **`예정`**으로 관리한다.

| 대상 | 관련 작업 | 현재 상태 | 비고 |
|---|---|---|---|
| `asset-service` v0.2.0 구현 (정식 `POINT` 전환, 주간 지표 집계) | `DL-AS01a` 구현 단계 | **예정** | 본 PR은 계약 단계만 포함(`asset-service` 코드 무변경). 구현은 `asset.wallet.internal-api`와 `asset.wallet.real-currency-transfer` 두 flag를 모두 확인해야 한다 |
| 0원 가상 원장(`VIRTUAL_ZERO_TRANSFER`) 기록 경로 | `DL-AS01b` (`D-V41-118`, `AS02-D05`) | **예정** | `wallet_balance` FK 선행 행 생성, 원장 유형 `VIRTUAL_ZERO_TRANSFER`, 감사 행위 `WALLET_VIRTUAL_ZERO_TRANSFER` 및 감사 금액 `0` 제약을 함께 구현한다 |
| 에스크로 예약·정산·반환·이월 및 5% 거래 수수료 소각 | `DL-AS01b` (`D-V41-117`·`118`) | **예정** | 0원 가상 원장·flag OFF로 별도 계약·구현 |
| `reward-service` `POINT` → `asset-service` `POINT`(G) 원장 이관 | `DL-AS01c` (E6-02) | **예정** | `MIGRATION_PLAN` C0~C6 쓰기 중지 전환, 백필 식별 기준(`AS02-D09`) 선확정 |
| `auth-service` 지갑 scope 등록 및 서비스 클라이언트 허용 | `DL-A01` | **예정** | 현재 `clients: []`, 새 scope 추가 금지 |
| `community-service` 접수료 20G 연동 | `DL-CM01` (`Duet-D26`) | **예정** | 0원 가상 원장·flag OFF 유지(`D-V41-118`) |
| `challenge-service` 대회 참가비·5% 수수료 소각 정산 연동 | `DL-CH01` (`Duet-D36~39`) | **예정** | 0원 가상 원장·flag OFF 유지(`D-V41-118`) |
| `deliberation-service` 접수료 20G 연동 | `DL-D01a` (`Duet-D26`) | **예정** | 미생성 저장소(Wave 3 개별 승인 `D-V41-121`), 0원 가상 원장·flag OFF |
| `commerce-service` 직업 계약·보증금·의뢰 보상·수수료 정산 연동 | `DL-CO01a~c` (`Duet-D11·20·30`) | **예정** | 미생성 저장소(Wave 3 개별 승인 `D-V41-121`), 0원 가상 원장·flag OFF |
| `web-bff` 지갑·잔액 중계(`pointBalance` 유지, 화면 표시 `G`) | `DL-BF01` (`Duet-D01`) | **예정** | 프론트 UI는 `D-V41-04` 게이트 유지 |
| 주간 지표 관리자 조회 API / 대시보드 연동 | `DL-AS01a` 후속 (`AS02-D07`) | **예정** | 새 scope 미생성, `D-B16` 확정 후 검토 |
| 지갑 이벤트(`asset.wallet.*`) 발행 및 `platform-common` 승격 | `AD7` | **예정** | 새 토픽·ACL 미생성 |
