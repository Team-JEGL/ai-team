# 발행·회수 주간 지표 집계 정의 (`Duet-D21`)

`asset-core-v0.2.0`(`DL-AS01a`)에서 기본 공통 재화 `POINT`(표시 이름 `G`) 및 향후 다중 재화의 **주간 발행량·회수량·순유입량·회수율**을 집계하기 위한 규범 정의다. JSON Schema는 [weekly-currency-flow-metrics.v1.schema.json](asset-service/schemas/weekly-currency-flow-metrics.v1.schema.json)에 있다.

- **근거:** [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md) `Duet-D21`(재화 회수율 목표 80~90%는 가설 시뮬레이션 기준값이며 출시 뒤 실데이터로 조정, 발행·회수 주간 지표), `D-V41-98`(재화별 원장 분리), `D-V41-116`(기본 재화 `POINT` / 표시 `G`), `D-V41-118`(실재화 이동 0원 가상 원장·flag OFF 유지).
- **원칙:** 회수율 목표 80~90%는 운영 관측 기준치이며 계약 스키마나 코드에 하드코딩하지 않는다. 새 Kafka 토픽·ACL·HTTP scope는 생성하지 않는다(외부 조회 노출 채널은 `AS02-D07` `예정`).

## 1. 집계 원천과 집계 대상

### 1.1 단일 정본 원천 (`sourceTable`)
- 집계 원천은 `asset-service`의 append-only **`wallet_ledger_entry`** 테이블 하나다(`sourceTable: "wallet_ledger_entry"`).
- `wallet_audit_record`는 원장 1:1 보조 감사 기록이며 집계 원천으로 사용하지 않는다(원장과 감사를 합산하는 이중 집계 금지).
- 집계 단위는 **재화별(`currencyId`)**이다. 출시 기본 재화는 `POINT`(표시 이름 `G`) 1종이며, 향후 추가 재화가 승인되면(`AS02-D06`) 동일 모델로 재화별 집계 행을 분리 산출한다.

### 1.2 포함 대상 · 제외 대상 · 향후 확장(`예정`)

| 원장/사건 구분 | 집계 포함 여부 | 반영 필드 | 규칙 |
|---|---|---|---|
| `wallet_ledger_entry.entry_type = 'ISSUE'` (`available_delta > 0`, `reserved_delta = 0`) | **발행 포함** | `issuedAmount += available_delta`, `issuedCount += 1` | 정식 재화(`POINT` 등 비-`tmp-*`)의 커밋된 발행만 합산 |
| `wallet_ledger_entry.entry_type = 'DEBIT'` (`available_delta < 0`, `reserved_delta = 0`) | **회수 포함 (1차)** | `recoveredAmount += ABS(available_delta)`, `recoveredCount += 1` | v0.2.0에서는 `DEBIT`만 존재. 향후 `DL-AS01b`(`예정`)에서 유저 간 이전·에스크로가 추가될 때 실제 소각/회수(`D-V41-117` 5% 수수료 소각 등)와 비회수 차감을 분류한다(`AS02-D08`) |
| `wallet_ledger_entry.entry_type = 'VIRTUAL_ZERO_TRANSFER'` (`available_delta = 0`, `reserved_delta = 0`) | **발행·회수 제외, 별도 카운트** | `virtualZeroTransferCount += 1` | `D-V41-118` 0원 가상 원장 단계에서 실제 발행·회수액이 0으로 정확히 관측되도록 분리한다 |
| 거부된 요청(`ASSET_INSUFFICIENT_BALANCE`, `ASSET_FEATURE_DISABLED`, `ASSET_CURRENCY_NOT_ACTIVE`, 400/401/403/422 등) | **제외** | 없음 | 원장 행이 생성되지 않으므로 자동 제외 |
| 멱등 재현 응답(HTTP 201 replay) | **제외** | 없음 | 최초 커밋 원장 행 1건만 존재하므로 재현 응답은 집계하지 않음 |
| 임시 `tmp-*` 재화 행 | **제외** | 없음 | 정식 재화 지표 오염 방지 |
| `DL-AS01c` 레거시 `POINT` 백필 이관 항목 *(예정)* | **발행·회수 제외, 별도 카운트** | `excludedBackfillCount += 1` | 기존 `reward-service` 잔액 이관은 신규 주간 발행이 아니므로 합계에서 제외한다(`MIGRATION_PLAN.md §3.3` C3 연계) |
| `DL-AS01b` 에스크로 예약·반환 및 유저 간 순수 이전 *(예정)* | **회수 제외 (예정)** | `DL-AS01b`에서 정의(`AS02-D08`) | 유통 총량을 줄이지 않는 내부 이동·잠금은 회수(소각)가 아니다 |

### 1.3 파생 지표 계산 규칙

| 필드 | 정의 | 규칙 |
|---|---|---|
| `netFlowAmount` | `issuedAmount - recoveredAmount` | 정수(최소 단위). 회수가 발행을 넘으면 음수가 될 수 있다 |
| `recoveryRateBps` | `issuedAmount == 0`이면 `null`; `issuedAmount > 0`이면 `floor(recoveredAmount * 10000 / issuedAmount)` | 정수 basis points (`10000` = `100.00%`). 부동소수점 오차와 0 나눗셈을 금지한다. 기존 보유 잔액이 회수되어 `recoveredAmount > issuedAmount`인 주에는 `10000`을 초과할 수 있다 |
| `byReasonCode` | `(direction ∈ {ISSUE, RECOVER}, reasonCode)`별 `amount`·`count` 합계 | `ISSUE` 합계·건수는 `issuedAmount`·`issuedCount`와, `RECOVER` 합계·건수는 `recoveredAmount`·`recoveredCount`와 각각 정확히 일치해야 한다 |
| `realCurrencyTransferFlagEnabled` | 해당 집계 시점 `asset.wallet.real-currency-transfer` flag 상태 | `false`(OFF)인 주간 구간에서는 실재화 이동이 차단되므로(`D-V41-118`) `issuedAmount == 0`, `recoveredAmount == 0`, `issuedCount == 0`, `recoveredCount == 0` 불변식을 만족해야 한다 |

## 2. 주 경계와 시간대 (`AS02-D02` 미결 분리)

1. **원장 기준 시각:** `wallet_ledger_entry.created_at`(효과·원장·감사가 커밋되는 트랜잭션에서 서버가 한 번 정한 UTC `TIMESTAMPTZ`). 클라이언트 시각이나 요청 수신 시각을 쓰지 않는다.
2. **반열린 구간 `[windowStart, windowEnd)`:**
   - 포함 조건은 **`created_at >= windowStart AND created_at < windowEnd`**다.
   - `windowStart`와 `windowEnd`는 모두 RFC 3339 UTC(`Z`)로 기록한다.
   - DST(서머타임) 없는 고정 오프셋 시간대(`Asia/Seoul` UTC+09:00 또는 `UTC`)에서 주 길이는 항상 정확히 **7일(168시간 = 604,800,000ms)**이다.
   - 경계 시각과 정확히 일치하는 원장 행(`created_at == windowEnd`)은 이전 주가 아니라 다음 주에만 속하므로 경계 누락·이중 집계가 발생하지 않는다.
3. **미결 항목 (`AS02-D02` — 구현 전 결정 필요):**
   - `DECISIONS.md`에 반복 챌린지 초기화(`D-V41-38`)와 마을 시계(`D-V41-115`)의 KST 기준은 확정되어 있으나, **Asset 주간 지표의 주 시작 요일(`MONDAY` vs `SUNDAY`)과 집계 기준 시간대(`Asia/Seoul` vs `UTC`)**는 별도 확정 기록이 없다.
   - 따라서 스키마는 `timezone`(`Asia/Seoul` | `UTC`)과 `weekStartDay`(`MONDAY` | `SUNDAY`)를 명시 필드로 두고 `x-pending-decision: [AS02-D02]`로 분리한다.
   - **권장안:** ISO 주 기준 **월요일 00:00:00 `Asia/Seoul`(KST) ~ 다음 주 월요일 00:00:00 `Asia/Seoul`(KST)** (`windowStart` 예: 일요일 `15:00:00Z`, `windowEnd`: 다음 주 일요일 `15:00:00Z`, `weekKey`: `YYYY-Www`).

## 3. 중복 방지

1. **원장 층위 유일성:** `wallet_ledger_entry`는 `id`(UUID v7 PK), `entry_number`(단조 증가 `IDENTITY UNIQUE`), `UNIQUE (caller_id, entry_type, idempotency_key)`로 원장 행 자체의 중복 삽입을 차단한다.
2. **집계 키 유일성:** 주간 집계 단위는 `(currencyId, windowStart, windowEnd, timezone)`으로 유일하다.
3. **증분 누적 금지, 결정적 재계산 강제:** 배치 재실행·장애 복구·중복 트리거 시 기존 집계값에 차분을 더하는(`+=`) 방식은 이중 집계를 유발하므로 금지한다. 항상 `wallet_ledger_entry`에서 `[windowStart, windowEnd)` 구간을 조회해 결정적으로 재계산하고 동일 집계 키에 upsert(또는 `revision` 증가)한다.
4. **컷오프 워터마크(`asOfEntryNumber`):** 집계에 포함된 최대 `wallet_ledger_entry.entry_number`(행이 0건이면 `0`)와 계산 시각(`computedAt`)을 기록해 동일 원장 상태에 대한 재현성과 대사 가능성을 보장한다.
5. **반열린 구간과 단일 정본:** `[windowStart, windowEnd)`와 `sourceTable = "wallet_ledger_entry"` 제약으로 주 경계 중복 및 감사 테이블 이중 합산을 차단한다.

## 4. 정정 처리 (`AS02-D03`·`Q-12` 미결 분리)

1. **원장 불변 및 음수 정정 금지 (`V1__asset_core.sql`, `Q-12`·`D-B11`):**
   - `wallet_ledger_entry`는 DB 트리거(`asset_prevent_mutation()`)로 `UPDATE`/`DELETE`가 금지된 append-only 원장이다.
   - 기존 원장 행을 수정하거나 삭제해 과거 주간 지표를 고치는 방식은 금지한다. 모든 정정·보정·회수 효과는 새 append-only 원장 행으로 기록한다(구체 정정·회수 원장 유형과 승인 정책은 `Q-12`·`D-B11` 미결).
2. **집계 상태와 개정 번호:**
   - `PROVISIONAL`: 현재 진행 중인 주(`computedAt < windowEnd`)의 중간 집계.
   - `FINAL`: `windowEnd` 경과 후 마감된 확정 집계(`revision = 1`).
   - `RESTATED`: 마감 이후 정정 소급 정책(`ORIGIN_WEEK_RESTATE`)이 채택되어 재산출된 집계(`revision >= 2`).
3. **미결 항목 (`AS02-D03` — 구현 전 결정 필요):**
   - 마감된 과거 주의 거래에 대해 사후 정정·보정 원장 항목이 커밋될 때, 주간 지표의 귀속 방식을 `DECISIONS_PENDING.md`(`AS02-D03`)로 분리한다.
   - `adjustmentSummary.policy`는 결정 전까지 `PENDING`(정정 필드 0)으로 두고, 결정 후 아래 둘 중 하나로 확정한다:
     - **`COMMIT_WEEK_SEPARATE` (권장):** 정정 항목이 커밋된 주의 지표에 `adjustmentSummary`로 분리 집계하고, 이미 마감된 과거 주의 `FINAL` 수치는 변경하지 않는다(감사 추적성 보존).
     - **`ORIGIN_WEEK_RESTATE`:** 원거래가 속한 주의 스냅샷을 `status = "RESTATED"`, `revision + 1`로 재생성하고 이전 revision을 보존한다.
4. **백필 이관 항목 분리:** 향후 `DL-AS01c`(`예정`)에서 과거 `reward-service` 원장을 백필할 때 이관 행은 `excludedBackfillCount`로만 계수하고 신규 주간 발행액(`issuedAmount`)에 섞지 않는다.
