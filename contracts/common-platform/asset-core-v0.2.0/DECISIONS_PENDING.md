# 결정 반영·미결 목록 (`asset-core-v0.2.0`, DL-AS01a)

기준: [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md)(2026-12-29 기준), [DUET_LAB_IMPLEMENTATION_PLAN.md](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) §2.3(61~63행)·§4 `DL-AS01a` 행(146행).

**원칙.**
- 이미 확정된 결정은 §1에만 기록하고 미결 표에 중복 적지 않는다.
- 결정이 없는 내용은 임의로 확정하지 않고 §2(지금 꼭 필요한 결정)와 §3(나중에 정해도 되는 결정)으로 분리한다.
- `tools/check-asset-core.mjs`는 OpenAPI와 JSON Schema의 모든 `x-decision` ID가 §1에, 모든 `x-pending-decision` ID가 §2 또는 §3에 정확히 등록되어 있으며 두 집합이 겹치지 않는지 검사한다.

## 1. 확정 결정 — 이미 결정됨 (미결 아님, 계약에 반영)

| ID | 확정 내용 (DECISIONS.md) | 0.2.0 계약 반영 위치 |
|---|---|---|
| `D-V41-29` | 비용 0의 모의 보상은 테스트 전용이며 격리된 가상 원장에만 기록. 실제 잔액 미변경 | `virtual-zero-ledger-entry.v1`, `issueWalletCurrency`·`debitWalletCurrency` 이중 flag OFF |
| `D-V41-98` | 다중 재화 지갑 구조(`currencyId` 분리, 가용·예약 분리, 음수 금지, 서비스 전용 내부 API, 허용 클라이언트 빈 목록, `asset.wallet.internal-api` 기본 OFF, ADR 047 환전 제외) 유지 | `asset-core.openapi.yaml`, `scopes.yaml`, `currency-definition.v1`, `COMPATIBILITY.md` |
| `D-V41-99` | 관리자 개설권 발급 `POST /api/v1/admin/items/grants`, `asset.admin-item-grant` 기본 OFF(MN56에서만 ON), 사유 코드 필수, V41-C2 감사 | `adminGrantItem`, `GrantReasonCode`, `ERROR_CODES.md` |
| `D-V41-100` | 1차 예약 만료 없음(`expiresAt` 스키마는 `null` 또는 `Instant`, 1차 값은 항상 `null`) | `ItemReservationView.expiresAt` |
| `D-V41-101` | 개설권 보상 1차는 확정된 예약에 항상 `202 APPROVAL_PENDING` | `asset-opening-v0.1.0` 교차 검증 유지 |
| `D-V41-102` | 개체형(`INSTANCE`)만 포함(Stack·`quantity` 제외), User Lock `POST`/`DELETE` 포함 | `InventoryItem`, `lockMyInventoryItem`, `unlockMyInventoryItem` |
| `D-V41-103` | 본인 인벤토리 조회는 `GET`만 포함, 타인 인벤토리 조회 없음 | `listMyInventoryItems`, `getMyInventoryItem` |
| `D-V41-116` | 기본 공통 재화 정식 표시 이름 **`G`** 확정, 내부 식별자 **`POINT`** 유지(`Q-26` 기본 재화 부분 및 `D-B02` 해소). MN56 `tmp-*` 데이터는 이관 없이 폐기하되 실제 폐기는 `DL-AS01a` 진행 시 별도 확인 후 실행 | `CurrencyId` (`POINT`), `currency-definition.v1` (`displayName: "G"`, `internalCode: "POINT"`), `COMPATIBILITY.md` §2 |
| `D-V41-117` | 거래 수수료 5% 소각 확정(경매 규칙은 Wave 3). 구현 범위는 `DL-AS01b`(`예정`)이며 본 계약에서는 구현하지 않음 | `COMPATIBILITY.md` §4(`DL-AS01b` 예정), `WEEKLY_METRICS.md` §1.2 |
| `D-V41-118` | 실재화 이동은 **0원 가상 원장으로만** 수행하며 기능 flag는 **OFF** 유지(실제 `G` 잔액 미변경). 실재화 이동 활성화는 별도 사용자 결정 필요 | `issueWalletCurrency`·`debitWalletCurrency`의 `asset.wallet.real-currency-transfer` (`default: false`), `virtual-zero-ledger-entry.v1`, `weekly-currency-flow-metrics.v1` |
| `D-V41-123` | 개설권 보상 확정 후 재판정(RESERVED 409 미저장·재판정, RELEASED 409 저장·재현) | `asset-opening-v0.1.0` 교차 검증 유지 |
| `Duet-D01` | 재화 단위 `G`, 화면 표시만 `G`이고 내부 `POINT`와 BFF `pointBalance`는 그대로 유지 | `CurrencyId`, `currency-definition.v1`, `weekly-currency-flow-metrics.v1` |
| `Duet-D21` | 발행·회수 주간 지표 집계 도입. 재화 회수율 목표 80~90%는 가설 시뮬레이션 참고치이며 출시 뒤 실데이터로 조정(하드코딩 금지) | `WEEKLY_METRICS.md`, `weekly-currency-flow-metrics.v1` |

## 2. 지금 꼭 필요한 결정 (`DL-AS01a` 구현·전환 착수 전 필수)

아래 5건은 `asset-service` 구현(`DL-AS01a` 코드·마이그레이션 단계)이나 전환 실행 전에 확정해야 한다.

| ID | 결정할 내용 | 선택지 | 권장안 | 계약에서의 처리 |
|---|---|---|---|---|
| `AS02-D01` | **MN56 기존 `tmp-*` 데이터의 실제 조회·폐기 확인 및 실행 시점** (`D-V41-116`으로 "이관 없이 폐기" 방침은 확정됐으나, 실제 조회·폐기 실행과 시점은 별도 사용자 확인 필요) | **(A)** `DL-AS01a` 앱 배포(Expand + 앱 수준 `tmp-*` 차단)를 먼저 진행하고, 별도 사용자 확인 후 MN56 `tmp-*` 데이터 점검·폐기 및 DB CHECK 축소(Contract)를 별도 PR로 실행 / **(B)** 앱 배포 전에 MN56 `tmp-*`를 먼저 점검·폐기한 뒤 앱과 Contract CHECK를 함께 적용 | **(A) 권장** — Expand 단계의 무중단 롤백 경계를 유지하고 데이터 폐기 승인 게이트를 코드 배포와 안전하게 분리 | `COMPATIBILITY.md` §2.2·§3, `asset-core.openapi.yaml` `x-pending-decision` |
| `AS02-D02` | **발행·회수 주간 지표의 주 시작 요일과 기준 시간대** (`Duet-D21` 세부; `D-V41-38`·`115`의 KST 선례는 있으나 Asset 주간 지표의 주 경계는 미확정) | **(A)** ISO 주 **월요일 00:00:00 `Asia/Seoul`(KST)** ~ 다음 주 월요일 00:00:00 KST 반열린 구간 `[start, end)` / **(B)** ISO 주 월요일 00:00:00 `UTC` / **(C)** 일요일 00:00:00 `Asia/Seoul`(KST) | **(A) 권장** — 반복 챌린지(`D-V41-38`)·마을 시계(`D-V41-115`)의 KST 운영 기준과 일치하며 DST가 없어 항상 정확히 168시간 | `weekly-currency-flow-metrics.v1`의 `timezone`·`weekStartDay` enum 분리, `WEEKLY_METRICS.md` §2 |
| `AS02-D03` | **주간 마감(`FINAL`) 이후 정정·보정 원장 항목의 주간 지표 귀속 방식** (원장 append-only·음수 정정 금지는 확정, 지표 귀속 시점은 미확정) | **(A)** **발생 주 귀속 + 정정 전용 필드 분리(`COMMIT_WEEK_SEPARATE`)** — 마감된 과거 주 `FINAL` 수치를 변경하지 않고 정정이 커밋된 주의 `adjustmentSummary`에 분리 집계 / **(B)** **원거래 주 소급 재집계(`ORIGIN_WEEK_RESTATE`)** — 원거래 주의 스냅샷을 `RESTATED`·`revision + 1`로 재생성하고 이전 revision 보존 | **(A) 권장** — 감사 추적성과 마감 수치 불변성을 유지하며 재집계 연쇄 부담이 없음 | `weekly-currency-flow-metrics.v1`의 `status`·`revision`·`adjustmentSummary.policy`, `WEEKLY_METRICS.md` §4 |
| `AS02-D04` | **기본 공통 재화 `POINT`(G)의 정밀도(`precision`) 확정** (`D-V41-98`은 정수 최소 단위, `V1__asset_core.sql` 기본값은 `0`이나 `POINT` 정식 시드 전 확정 필요) | **(A)** **`precision = 0`** (1 최소 단위 = `1 G` 정수) / **(B)** `precision = 2` (1 최소 단위 = `0.01 G` 정수 저장) | **(A) 권장** — `V1__asset_core.sql` 기본값, `reward-service` `POINT` 정수 원장(`DL-AS01c` 1:1 백필), 랩 전 수치(20G·200G·300G·1,000G)와 일치 | `currency-definition.v1` (`precision: 0..8`), `COMPATIBILITY.md` §1.3 |
| `AS02-D05` | **0원 가상 원장(`VIRTUAL_ZERO_TRANSFER`) 호출 인터페이스 범위** (`D-V41-118`으로 0원 가상 원장·flag OFF는 확정, Wave 2~3 호출 경로는 미확정) | **(A)** `DL-AS01a`에서는 서비스 내부 도메인·저장소 계층 및 통합 테스트 경로로만 유지하고 기존 지갑 HTTP API(`amount >= 1`, 이중 flag OFF)를 유지한 채 `DL-AS01b` 계약에서 호출자 연동 방식 확정 / **(B)** 기존 지갑 내부 API에 `amount = 0` 또는 가상 모드 필드를 허용 | **(A) 권장** — `CurrencyAmount.minimum = 1` 기존 계약을 깨지 않으며 새 scope·경로 없이 `D-V41-118` 경계를 유지 | `virtual-zero-ledger-entry.v1`, `README.md`, `asset-core.openapi.yaml` |

## 3. 나중에 정해도 되는 결정 (`DL-AS01b/c`, Wave 3+, 운영 flag ON 전)

아래 항목은 `DL-AS01a` 계약·구현을 막지 않으며 해당 후속 단계 착수 전에 결정한다.

| ID | 결정할 내용 | 선택지 | 권장안 | 시점 / 계약 처리 |
|---|---|---|---|---|
| `AS02-D06` | **추가 다중 재화(채널·크루·팀·이벤트 전용) 정식 `currencyId` 명명 규칙** (`Q-26` 잔여; 출시 시점은 `POINT` 1종만 활성) | **(A)** 유형 접두어 패턴(예: `channel-*`, `crew-*`, `event-*`) + `tmp-*` 금지 / **(B)** 범용 소문자 kebab-case 패턴 + `tmp-*` 금지 | **(A) 권장** — 공간·이벤트 재화 출처와 범위 권한(`scopeRef`)을 식별자 수준에서 구분 가능 | 추가 재화 도입 시 (`CurrencyId` enum 확장) |
| `AS02-D07` | **발행·회수 주간 지표 노출 채널 및 보관 기간** (`예정`, `Duet-D21`·`Q-14` 연계) | **(A)** `DL-AS01a`는 DB 집계·스냅샷 테이블과 내부 배치 산출로 시작하고, 추후 `D-B16` 확정 후 관리자 조회 HTTP API(새 admin scope) 추가 / **(B)** 처음부터 Prometheus 메트릭 또는 운영 CSV/JSON 내보내기 경로 추가 | **(A) 권장** — 새 scope·토픽 없이 `DL-AS01a`를 완료하고 관리자 권한 체계(`D-B16`)와 정합성 유지 | Wave 3~4 운영 대시보드 착수 전 (`WEEKLY_METRICS.md`) |
| `AS02-D08` | **`DL-AS01b` 도입 시 주간 회수(소각) vs 유저 간 이전·에스크로 분류 및 5% 수수료 절사 규칙** (`예정`, `D-V41-117`·`Duet-D21` 연계) | **(A)** 실제 유통량 감소 항목(`FEE_BURN`·`SINK_DEBIT` 등)만 `recoveredAmount`에 포함하고 에스크로 예약·반환·유저 간 이전은 제외, 5% 수수료는 정수 내림/올림 규칙 별도 확정 / **(B)** 모든 `DEBIT`를 단순 합산 | **(A) 권장** — 순수 이전·에스크로 반환이 회수율을 왜곡하지 않음 | `DL-AS01b` 계약 단계 (`WEEKLY_METRICS.md` §1.2) |
| `Q-26` | *(잔여)* 비-`POINT` 추가 재화 정식 명칭(`AS02-D06`), 아이템 희귀도 체계, 운영 상점 가격, 배지 슬롯 확장(`D-V41-54`). *(기본 재화 `G`/`POINT`는 `D-V41-116`으로 해소됨)* | 별도 경제 설계 문서에서 결정 | — | E6 상점·아이템 희귀도 착수 전 |
| `Q-36` | *(잔여)* 실재화 이동 flag ON 활성화 별도 결정, 발행 권한·허용 클라이언트 목록·쿼터(`ASSET_ISSUANCE_QUOTA_EXCEEDED`), 예약 만료(`D-V41-100`), 보상 승인 정책(`D-V41-101`·`123`). *(0원 가상 원장·flag OFF 유지는 `D-V41-118`로 확정됨)* | 단계별 사용자 결정 | — | 실재화 이동 활성화·운영 개방 전 (`asset-core.openapi.yaml`) |
| `Q-12` | *(잔여)* 재화(포인트) 정정·회수 원장 유형(`REVOKE`/`ADJUSTMENT`) 및 운영자 승인 차감 상세 정책 (`D-B11` 연계) | 별도 운영 정책 결정 | 음수 정정 금지 유지, 별도 append-only 원장 유형 사용(`DECISIONS.md` Q-12 권장안) | 운영 정정 기능 구현 전 (`WEEKLY_METRICS.md` §4) |
| `D-B16` | 관리자 권한 매트릭스(역할 × 작업, `asset.item:grant` 발급 조건 확정) | 역할별 scope 매핑 결정 | `D-V41-42` 선례(`HUMAN+ADMIN+MFA+재조회`) 기준 검토 | 관리자 운영 개방 전 (`adminGrantItem`, `scopes.yaml`) |
| `AD7` | `asset.reservation.changed.v1`·`asset.item.granted.v1`·`asset.wallet.*` 이벤트의 `platform-common` 승격 및 Kafka 토픽·ACL | `platform-common` 릴리스 및 `infrastructure` 선언 | — | 이벤트 발행 개시 전 (`COMPATIBILITY.md` §1.2) |
