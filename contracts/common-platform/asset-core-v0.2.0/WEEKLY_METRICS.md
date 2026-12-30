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
| `wallet_ledger_entry.entry_type = 'ISSUE'` (`available_delta > 0`, `reserved_delta = 0`) | **발행 포함** | `issuedAmount += available_delta`, `issuedCount += 1` | 정식 재화(`POINT` 등 비-`tmp-*`)의 커밋된 발행만 합산. `DL-AS01c` 백필 행과 이중 집계되지 않도록 백필 식별 기준은 `AS02-D09`에서 `DL-AS01c` 전 확정한다 |
| `wallet_ledger_entry.entry_type = 'DEBIT'` (`available_delta < 0`, `reserved_delta = 0`) | **회수 포함 (1차)** | `recoveredAmount += ABS(available_delta)`, `recoveredCount += 1` | v0.2.0에서는 `DEBIT`만 존재. 향후 `DL-AS01b`(`예정`)에서 유저 간 이전·에스크로가 추가될 때 실제 소각/회수(`D-V41-117` 5% 수수료 소각 등)와 비회수 차감을 분류한다(`AS02-D08`) |
| `wallet_ledger_entry.entry_type = 'VIRTUAL_ZERO_TRANSFER'` (`available_delta = 0`, `reserved_delta = 0`, `DL-AS01b` `예정`) | **발행·회수 제외, 별도 카운트** | `virtualZeroTransferCount += 1` | `D-V41-118` 0원 가상 원장 단계에서 실제 발행·회수액이 0으로 정확히 관측되도록 분리한다 |
| 거부된 요청(`ASSET_INSUFFICIENT_BALANCE`, `ASSET_FEATURE_DISABLED`, `ASSET_CURRENCY_NOT_ACTIVE`, 400/401/403/422 등) | **제외** | 없음 | 원장 행이 생성되지 않으므로 자동 제외 |
| 멱등 재현 응답(HTTP 201 replay) | **제외** | 없음 | 최초 커밋 원장 행 1건만 존재하므로 재현 응답은 집계하지 않음 |
| 임시 `tmp-*` 재화 행 | **제외** | 없음 | 정식 재화 지표 오염 방지 |
| `DL-AS01c` 레거시 `POINT` 백필 이관 항목 *(예정)* | **발행·회수 제외, 별도 카운트** | `excludedBackfillCount += 1` | 기존 `reward-service` 잔액 이관은 신규 주간 발행이 아니므로 합계에서 제외한다(`MIGRATION_PLAN.md §3.3` C3 연계). 일반 `ISSUE`와 구분하는 백필 식별 기준은 `DL-AS01c` 착수 전에 확정한다(`AS02-D09`) |
| `DL-AS01b` 에스크로 예약·반환 및 유저 간 순수 이전 *(예정)* | **회수 제외 (예정)** | `DL-AS01b`에서 정의(`AS02-D08`) | 유통 총량을 줄이지 않는 내부 이동·잠금은 회수(소각)가 아니다 |

### 1.3 파생 지표 계산 규칙

| 필드 | 정의 | 규칙 |
|---|---|---|
| `netFlowAmount` | `issuedAmount - recoveredAmount` | 정수(최소 단위). 회수가 발행을 넘으면 음수가 될 수 있다 |
| `recoveryRateBps` *(계약 제안)* | `issuedAmount == 0`이면 `null`; `issuedAmount > 0`이면 `floor(recoveredAmount * 10000 / issuedAmount)` | **계약 제안**(산식은 `Duet-D21` 원문에 없음). 정수 basis points(`10000` = `100.00%`)로 부동소수점 오차와 0 나눗셈을 막는다. 기존 보유 잔액이 회수되어 `recoveredAmount > issuedAmount`인 주에는 `10000`을 초과할 수 있다 |
| `byReasonCode` | `(direction ∈ {ISSUE, RECOVER}, reasonCode)`별 `amount`·`count` 합계 | `(direction, reasonCode)` 조합은 중복될 수 없다. `ISSUE` 합계·건수는 `issuedAmount`·`issuedCount`와, `RECOVER` 합계·건수는 `recoveredAmount`·`recoveredCount`와 각각 정확히 일치해야 한다 |
| `realCurrencyTransferFlagEnabled` | 집계 계산 시점의 `asset.wallet.real-currency-transfer` flag 관측값 | **관측 메타데이터**이며 해당 주의 흐름이 0이어야 한다는 불변식이 아니다. `D-V41-118`에 따라 해당 주간 구간 전체 동안 flag가 한 번도 켜지지 않았을 때만 실재화 흐름이 0이다. 주중에 ON이었다가 마감 시점 OFF로 바뀐 주나, flag OFF 이후 과거 활성 주를 재계산(`RESTATED`)한 집계는 `realCurrencyTransferFlagEnabled = false`이면서 0이 아닌 정상 발행·회수 흐름을 가질 수 있다 |

## 2. 주 경계와 시간대 (`AS02-D02` 미결 분리)

1. **원장 기준 시각과 늦은 커밋 특성:**
   - 집계 기준 시각은 `wallet_ledger_entry.created_at`(서버가 부여한 UTC `TIMESTAMPTZ`)이다. 클라이언트 시각을 쓰지 않는다.
   - `asset-service`의 `WalletLedgerService`는 트랜잭션 내 멱등 락·행 락·커밋보다 먼저 `created_at`을 정하며, PostgreSQL `IDENTITY` 열인 `entry_number` 역시 동시 트랜잭션의 커밋 순서를 따르지 않는다.
   - 따라서 `windowEnd` 직전에 시작된 거래가 `windowEnd` 이후에 커밋되면, `windowEnd` 직후 실행한 집계에서 늦게 커밋된 원장 행이 누락될 수 있다.
2. **반열린 구간 `[windowStart, windowEnd)`:**
   - 포함 조건은 **`created_at >= windowStart AND created_at < windowEnd`**다.
   - `windowStart`와 `windowEnd`는 모두 RFC 3339 UTC(`Z`)로 기록하며, `windowStart`는 `timezone` 기준 `weekStartDay`의 `00:00:00.000`에 정확히 정렬돼야 한다.
   - DST(서머타임) 없는 고정 오프셋 시간대(`Asia/Seoul` UTC+09:00 또는 `UTC`)에서 주 길이는 항상 정확히 **7일(168시간 = 604,800,000ms)**이다.
   - 반열린 구간은 경계 시각과 정확히 일치하는 원장 행(`created_at == windowEnd`)이 인접 두 주에 **중복 집계되지 않도록** 차단한다. 경계 직전 트랜잭션의 **늦은 커밋 누락**은 아래 §2.3 마감 유예와 늦은 커밋 재집계 규칙으로 다룬다.
3. **마감 유예 및 늦은 커밋 재집계 규칙 *(계약 제안)*:**
   - **마감 유예(Grace Period):** `FINAL` 마감 집계는 `windowEnd` 즉시 실행하지 않고, 진행 중 트랜잭션이 커밋 또는 롤백으로 종결되기를 기다리는 설정 가능한 유예 시간(`gracePeriod`) 경과 뒤에 실행한다. 구체 유예 시간 수치는 근거 없이 계약에 고정하지 않으며, **트랜잭션 최대 제한 시간 설정과 마감 유예 시간은 구현 시 함께 정한다**.
   - **늦은 커밋 확인 및 재집계:** 유예 경과 뒤에도 마감된 주 구간(`[windowStart, windowEnd)`)에 뒤늦게 가시화된 원장 행이 존재할 수 있다. 배치가 여러 주 멈춘 경우까지 누락 없이 보정하기 위해, 후속 배치·대사 실행 시에는 직전 1주만이 아니라 **마지막 대조 이후 마감된 모든 주간 구간**의 원장 건수·합계·최대 `entry_number`를 저장된 최신 스냅샷과 대조한다. 미반영 행이 발견되면 기존 `FINAL` 스냅샷을 덮어쓰지 않고 `status = "RESTATED"`, `revision + 1`로 결정적 재계산 스냅샷을 추가한다.
4. **미결 항목 (`AS02-D02` — 사용자 확인 대기):**
   - `DECISIONS.md`에 반복 챌린지 초기화(`D-V41-38`)와 마을 시계(`D-V41-115`)의 KST 기준은 확정되어 있으나, **Asset 주간 지표의 주 시작 요일(`MONDAY` vs `SUNDAY`)과 집계 기준 시간대(`Asia/Seoul` vs `UTC`)**는 미확정이다.
   - 스키마는 `timezone`(`Asia/Seoul` | `UTC`)과 `weekStartDay`(`MONDAY` | `SUNDAY`)를 명시 필드로 두고 `x-pending-decision: [AS02-D02]`로 분리한다.
   - **권장안:** ISO 주 기준 **월요일 00:00:00 `Asia/Seoul`(KST) ~ 다음 주 월요일 00:00:00 `Asia/Seoul`(KST)** (`windowStart` 예: 일요일 `15:00:00Z`, `windowEnd`: 다음 주 일요일 `15:00:00Z`, `weekKey`: `YYYY-Www`).

## 3. 중복 방지

1. **원장 층위 유일성:** `wallet_ledger_entry`는 `id`(UUID v7 PK), `entry_number`(`IDENTITY UNIQUE`), `UNIQUE (caller_id, entry_type, idempotency_key)`로 원장 행 자체의 중복 삽입을 차단한다.
2. **집계 키 유일성:** 주간 집계 단위는 `(currencyId, windowStart, windowEnd, timezone)`으로 유일하다.
3. **증분 누적 금지, 결정적 재계산 강제:** 배치 재실행·장애 복구·중복 트리거 시 기존 집계값에 차분을 더하는(`+=`) 방식은 이중 집계를 유발하므로 금지한다. 항상 `wallet_ledger_entry`에서 `[windowStart, windowEnd)` 구간을 조회해 결정적으로 재계산한다. 확정 이후 재산출(`RESTATED`)은 `revision`을 증가시켜 이력으로 추가하고, 진행 중 중간 집계(`PROVISIONAL`)의 저장·`revision` 충돌 방지 규칙은 아래 §4.2 계약 제안을 따른다.
4. **관측 워터마크(`asOfEntryNumber`):** 집계에 포함된 원장 행 중 관측된 최대 `wallet_ledger_entry.entry_number`(행이 0건이면 `0`)와 계산 시각(`computedAt`)을 참고 워터마크로 기록한다. 단, `entry_number`는 커밋 순서가 아니므로 `asOfEntryNumber` 단독으로 완전한 재현성이나 경계 누락 없음을 보장하지 않는다. 늦은 커밋 탐지는 §2.3의 구간 재확인(건수·합계 대조)과 함께 수행한다.
5. **반열린 구간과 단일 정본:** `[windowStart, windowEnd)`와 `sourceTable = "wallet_ledger_entry"` 제약으로 주 경계 중복 집계 및 감사 테이블 이중 합산을 차단한다.

## 4. 정정 처리 (`AS02-D03`·`AS02-D09`·`Q-12` 미결 분리)

1. **원장 불변 및 음수 정정 금지 (`V1__asset_core.sql`, `Q-12`·`D-B11`):**
   - `wallet_ledger_entry`는 DB 트리거(`asset_prevent_mutation()`)로 `UPDATE`/`DELETE`가 금지된 append-only 원장이다.
   - 기존 원장 행을 수정하거나 삭제해 과거 주간 지표를 고치는 방식은 금지한다. 모든 정정·보정·회수 효과는 새 append-only 원장 행으로 기록한다(구체 정정·회수 원장 유형과 승인 정책은 `Q-12`·`D-B11` 미결).
2. **집계 상태와 개정 번호 규칙 *(중간 집계 저장 분리: 계약 제안)*:**
   - `PROVISIONAL`: 진행 중인 주(또는 마감 유예 전)의 중간 집계(`revision = 1`). **`FINAL`과의 `revision` 번호 충돌을 막기 위한 계약 제안:** `PROVISIONAL`은 비저장(실시간 조회)으로 산출하거나 확정 이력 테이블과 분리된 단일 덮어쓰기 슬롯에만 보관하고, 확정 이력 테이블에는 `FINAL`(`revision = 1`)과 `RESTATED`(`revision >= 2`)만 append-only로 저장한다(단일 테이블에 함께 저장하는 방식을 택할 경우 고유 키에 `status`를 포함해 `(currency_id, window_start, window_end, timezone, status, revision)`으로 분리한다; 구체 저장 구조는 `AS02-D07` 구현 시 확정).
   - `FINAL`: `windowEnd` 및 마감 유예 경과 뒤 최초 마감된 확정 집계(**`computedAt >= windowEnd` 및 `revision == 1` 필수**).
   - `RESTATED`: 마감 이후 늦은 커밋 반영(§2.3) 또는 정정 소급 정책(`ORIGIN_WEEK_RESTATE`, `AS02-D03`)으로 재산출된 집계(**`computedAt >= windowEnd` 및 `revision >= 2` 필수**).
3. **정정 귀속 및 합계 포함 여부 (`AS02-D03` — 정정 원장 유형 도입 전 결정):**
   - 마감된 과거 주의 거래에 대해 사후 정정·보정 원장 항목이 커밋될 때의 귀속 방식과 **`issuedAmount`/`recoveredAmount` 포함 여부**는 `DECISIONS_PENDING.md`(`AS02-D03`)로 분리한다.
   - `adjustmentSummary.policy`가 `PENDING`인 동안은 `correctionIssuedAmount`, `correctionRecoveredAmount`, `correctionEntryCount` 모두 반드시 `0`이어야 한다.
   - 결정 시 아래 두 가지를 함께 확정한다:
     - **귀속 시점:** `COMMIT_WEEK_SEPARATE`(권장: 정정이 커밋된 주의 `adjustmentSummary`에 분리 집계, 마감된 과거 주 `FINAL` 불변) vs `ORIGIN_WEEK_RESTATE`(원거래 주의 스냅샷을 `RESTATED`·`revision + 1`로 재산출).
     - **합계 포함 여부:** 정정 금액을 `adjustmentSummary`에만 단독 집계해 `issuedAmount`/`recoveredAmount`와 이중 합산하지 않을지(권장) vs 일반 합계에도 포함할지.
4. **백필 이관 항목 분리 (`AS02-D09` — `DL-AS01c` 착수 전 결정):**
   - 향후 `DL-AS01c`(`예정`)에서 과거 `reward-service` 원장을 백필할 때 이관 행은 `excludedBackfillCount`로만 계수하고 신규 주간 발행액(`issuedAmount`)에 섞지 않는다.
   - 일반 `ISSUE` 행과 백필 행을 구조적으로 구분하는 식별 기준(별도 `entry_type` 또는 `legacy_entry_id`/전용 `caller_id` vs 예약 `reason_code`)은 `DL-AS01c` 전에 확정해(`AS02-D09`) `issuedAmount`와 `excludedBackfillCount`에 이중 집계되는 일을 방지한다.
