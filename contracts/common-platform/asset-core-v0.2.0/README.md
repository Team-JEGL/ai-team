# Asset core 계약 0.2.0-draft (DL-AS01a)

Wave 2 `DL-AS01a` 1단계 계약 초안이다. [asset-core-v0.1.0](../asset-core-v0.1.0/README.md)을 수정하지 않고 보존한 채, 다중 재화 지갑 구조를 유지하면서 기본 공통 재화의 정식 `currencyId`(`POINT`, 표시 이름 `G`, 내부 이름 `POINT` 유지), v0.1.0 호환·전환·롤백 규칙, 발행·회수 주간 지표 집계 정의, 0원 가상 원장 및 feature flag OFF 유지 경계를 정의한다. 개설권 예약·확정·해제·fence·보상은 [asset-opening-v0.1.0](../asset-opening-v0.1.0/README.md)이 정의하며 이 계약은 그 경로를 바꾸지 않는다.

근거 문서는 [DUET_LAB_IMPLEMENTATION_PLAN.md](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) §2.3(61~63행)·§4 `DL-AS01a` 행(146행), [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md)(`D-V41-29`, `D-V41-98`~`103`, `D-V41-116`~`118`, `D-V41-123`, `Duet-D01`, `Duet-D21`), [E6-01_ASSET_DESIGN.md](../../../docs/common-platfom/E6-01_ASSET_DESIGN.md), [MIGRATION_PLAN.md](../../../docs/common-platfom/MIGRATION_PLAN.md) §1·§3·§6이다. 계약 폴더 버전과 HTTP 경로의 `v1`은 별개다.

| 파일 | 내용 |
|---|---|
| [asset-service/openapi/asset-core.openapi.yaml](asset-service/openapi/asset-core.openapi.yaml) | OpenAPI 3.1. 기존 operation 8개 유지(새 경로·새 scope 없음), 정식 `CurrencyId`(`POINT`), 이중 flag OFF 선언, 유효·무효 예시 |
| [auth-service/scopes.yaml](auth-service/scopes.yaml) | 기존 scope 초안 6개 유지(사용자 2, 관리자 1, 서비스 3, `clients: []` 유지). 새 scope 추가 없음 |
| [ERROR_CODES.md](ERROR_CODES.md) | 오류 코드 12종, 판정 순서, 멱등 재현 여부, `tmp-*` 400 거부 및 이중 flag OFF 규칙 |
| [COMPATIBILITY.md](COMPATIBILITY.md) | v0.1.0 → v0.2.0 API·이벤트·DB 변경점, `tmp-*` 거부·격리 규칙, 전환 순서와 되돌리는 방법, 미구현 소비자·기능(`예정`) 목록 |
| [WEEKLY_METRICS.md](WEEKLY_METRICS.md) | 발행·회수 주간 지표(`Duet-D21`)의 집계 대상, 주 경계·시간대, 중복 방지, 정정 처리 규범 |
| [DECISIONS_PENDING.md](DECISIONS_PENDING.md) | 확정 결정(§1), 구현 전 필수 결정(§2, `AS02-D01`~`AS02-D05`), 후속 결정(§3, `AS02-D06`~`AS02-D08` 및 상위 잔여 미결) |
| `asset-service/schemas/` | JSON Schema 2020-12 3종: `currency-definition.v1`, `virtual-zero-ledger-entry.v1`, `weekly-currency-flow-metrics.v1` |
| `asset-service/examples/` · `asset-service/semantic-invalid/` | JSON Schema 유효·무효 예시 및 교차 필드 의미 무효 예시 |
| [tools/check-asset-core.mjs](tools/check-asset-core.mjs) | `asset-opening-v0.1.0`·`asset-core-v0.1.0` 교차 검증, 정식 `currencyId`·`tmp-*` 거부, 0원 가상 원장·flag OFF, 주간 지표 의미 검사, 결정 ID·오류 코드 정합성 검사 |

## 범위 요약

| 항목 | 0.2.0 계약 | 근거 결정 |
|---|---|---|
| 다중 재화 구조 | 유지(`CurrencyDefinition`, `WalletBalance(ownerRef, currencyId)`, `currencyId` 필터, `WalletBalanceList`). 출시 시점 활성 재화는 기본 공통 재화 1종 | `D-V41-98`, `DUET_LAB_IMPLEMENTATION_PLAN.md` 62행 |
| 기본 공통 재화 정식 ID | `currencyId: "POINT"`, 내부 코드 `POINT` 유지, 정식 표시 이름 `G`, `reward-service` `POINT`·`web-bff` `pointBalance` 유지 | `D-V41-116`, `Duet-D01` |
| 임시 `tmp-*` 식별자 | 새 환경 API 요청·쿼리에서 `400 VALIDATION_FAILED` 거부, 목록 조회 비노출, 허용 목록 설정 금지. MN56 기존 `tmp-*` 데이터는 이관 없이 폐기 방침이나 실제 조회·폐기는 별도 사용자 확인 후 실행(`AS02-D01`) | `D-V41-116`, `D-V41-98` |
| 실제 재화 이동 제한 | **0원 가상 원장과 flag OFF 유지.** `asset.wallet.internal-api`·`asset.wallet.real-currency-transfer` 모두 기본 `false`. 둘 중 하나라도 OFF이면 실재화 발행·차감은 `409 ASSET_FEATURE_DISABLED`이며 잔액·원장·감사·멱등 기록 없음. 실제 `G` 잔액은 움직이지 않음 | `D-V41-118`, `D-V41-29`, `D-V41-98` |
| 발행·회수 주간 지표 | `wallet_ledger_entry` 단일 정본 기반 재화별(`currencyId`) 주간 집계 규약(`weekly-currency-flow-metrics.v1`). `VIRTUAL_ZERO_TRANSFER`는 발행·회수 합계에서 제외하고 별도 건수로 관측. 회수율 목표 80~90%는 가설 시뮬레이션 참고치이며 하드코딩 금지 | `Duet-D21` |
| 새 scope · 토픽 · ACL | 추가하지 않음. 기존 6개 scope(`clients: []` 유지), 기존 이벤트(`asset.wallet.*` 미발행) 유지 | 작업 범위 경계, `D-V41-98` |

**범위 밖 (`예정` 또는 별도 작업).**
- `DL-AS01b` (`예정`): 에스크로 예약·정산·반환·이월, 거래 수수료 5% 소각(`D-V41-117`) 구현.
- `DL-AS01c` (`예정`): `reward-service` 레거시 `POINT` → `asset-service` `POINT`(G) 쓰기 중지 전환(`MIGRATION_PLAN` C0~C6).
- `MN56 tmp-*` 실제 조회·폐기·DB CHECK 축소(별도 사용자 확인 필수, `AS02-D01`).
- `auth-service` scope 실제 등록(`DL-A01`, `예정`), `web-bff` 지갑 중계(`DL-BF01`, `예정`), Kafka 토픽·ACL 및 이벤트 승격(`AD7`, `예정`), Stack(수량형) 아이템, 상점·경매·거래·양도·변환, `GROUP`/공간 소유 지갑, 실재화 이동 flag ON(별도 사용자 결정 `D-V41-118`).

## 기존 8개 HTTP operation (경로·scope 무변경)

| 묶음 | operationId | 경로 | scope(종류) | feature flag(모두 기본 OFF) |
|---|---|---|---|---|
| 인벤토리 조회 | `listMyInventoryItems`, `getMyInventoryItem` | `GET /api/v1/me/inventory`, `GET /api/v1/me/inventory/{itemId}` | `asset.inventory:read`(user) | 없음 |
| User Lock | `lockMyInventoryItem`, `unlockMyInventoryItem` | `POST`·`DELETE /api/v1/me/inventory/{itemId}/lock` | `asset.inventory:write`(user) | 없음 |
| 관리자 발급 | `adminGrantItem` | `POST /api/v1/admin/items/grants` | `asset.item:grant`(admin) | `asset.admin-item-grant` |
| 지갑 발행 | `issueWalletCurrency` | `POST /api/v1/internal/wallets/issuances` | `asset.wallet:issue`(service, `clients: []`) | `asset.wallet.internal-api`, `asset.wallet.real-currency-transfer` |
| 지갑 차감 | `debitWalletCurrency` | `POST /api/v1/internal/wallets/debits` | `asset.wallet:debit`(service, `clients: []`) | `asset.wallet.internal-api`, `asset.wallet.real-currency-transfer` |
| 잔액 조회 | `listUserWalletBalances` | `GET /api/v1/internal/users/{userId}/wallet/balances` | `asset.wallet:read`(service, `clients: []`) | `asset.wallet.internal-api` |

## 0원 가상 원장과 지갑 원장 감사 (`D-V41-118`, `D-V41-29`)

1. `issueWalletCurrency`와 `debitWalletCurrency`는 실제 잔액을 바꾸는 `amount >= 1` 명령이며, `asset.wallet.internal-api`와 `asset.wallet.real-currency-transfer` 두 flag가 **모두 ON**이고 호출자·재화·사유 코드가 서버 허용 목록에 등록돼 있을 때만 실행할 수 있다. 두 flag의 기본값은 모두 `false`(OFF)이며 0.2.0의 허용 목록도 비어 있다.
2. 실재화 이동 활성화 결정(`D-V41-118`) 전에는 실제 `G`(`POINT`) 잔액을 변경하지 않고 **0원 가상 원장(`VIRTUAL_ZERO_TRANSFER`)**으로만 흐름을 검증한다.
3. 0원 가상 원장 항목은 [virtual-zero-ledger-entry.v1.schema.json](asset-service/schemas/virtual-zero-ledger-entry.v1.schema.json)의 불변식을 만족해야 한다: `entryType = "VIRTUAL_ZERO_TRANSFER"`, `auditAction = "WALLET_VIRTUAL_ZERO_TRANSFER"`, `currencyId = "POINT"`, `amount = 0`, `availableDelta = 0`, `reservedDelta = 0`, `beforeAvailable == afterAvailable`, `beforeReserved == afterReserved`, `realCurrencyTransferFlagEnabled = false`.
4. 지갑 원장 감사 기록(`wallet_audit_record`)은 v0.1.0과 마찬가지로 V41-C2(`admin_audit_record`)와 별개이며 원장 항목과 1:1로 같은 트랜잭션에 커밋한다. 0.2.0에서는 `currencyId`에 정식 ID(`POINT`)를 기록하고, 0원 가상 원장 행의 경우 `action = WALLET_VIRTUAL_ZERO_TRANSFER`, `amount = 0`을 기록한다.
5. `DL-AS01a`에서 0원 가상 원장을 서비스 내부 경로로 유지할지 별도 연동 인터페이스를 둘지는 [DECISIONS_PENDING.md](DECISIONS_PENDING.md)(`AS02-D05`)에 분리했다.

## 검증

저장소 루트의 [공통 검증 명령](../README.md)이 이 패키지에서 T-0과 `check-asset-core.mjs`를 실행한다. 단독 실행은 이 폴더에서 아래와 같다(`YAML_DIST`는 eemeli/yaml 2.x의 `dist/index.js`).

```bash
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml "$YAML_DIST"
node tools/check-asset-core.mjs . --opening ../asset-opening-v0.1.0 --v1 ../asset-core-v0.1.0 --yaml "$YAML_DIST"
```

T-0은 OpenAPI 3.1 구조, `$ref`, operationId 유일성, OpenAPI 유효·무효 예시(`x-invalid-examples`), JSON Schema 2020-12 유효·무효 예시, scope 등록 여부를 검사한다. `check-asset-core.mjs`는 `asset-opening-v0.1.0`·`asset-core-v0.1.0` 교차 검증, 정식 `currencyId`(`POINT`)와 `tmp-*` 거부, 이중 flag OFF, 0원 가상 원장 불변식, 주간 지표 의미 규칙(168시간 반열린 구간, `netFlowAmount`, `recoveryRateBps`, flag OFF 시 0 흐름, 사유 코드 합계 일치), `x-decision`/`x-pending-decision` ↔ `DECISIONS_PENDING.md` 정합성, `ERROR_CODES.md` ↔ OpenAPI 양방향 일치를 검사한다.

트랜잭션 원자성, 동시 차감 경합에서 음수 잔액 0건, 응답 유실 뒤 재현, 실제 DB 마이그레이션 및 배치 집계 성능은 계약 파일로 입증할 수 없으며 `asset-service` 구현·통합 테스트(`DL-AS01a` 구현 단계, `예정`)에서 입증한다.
