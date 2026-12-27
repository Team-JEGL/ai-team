# Asset core 계약 0.1.0-draft (A0)

asset-service 1차 구현(A1·A2)이 따를 HTTP 계약이다. 인벤토리 조회, 관리자 아이템 발급, User Lock, 다중 재화 지갑의 서비스 전용 발행·차감·잔액 조회를 정의한다. 개설권 예약·확정·해제·fence·보상은 [asset-opening-v0.1.0](../asset-opening-v0.1.0/README.md)이 정의하며 이 계약은 그 경로를 바꾸지 않는다. 설계 근거는 [E6-01 Asset 구조 설계](../../../docs/common-platfom/E6-01_ASSET_DESIGN.md)다.

사용자 결정은 [DECISIONS D-V41-98~103](../../../docs/common-platfom/DECISIONS.md#asset-1차-계약-범위-2026-12-23)(2026-12-23)이다. 계약 폴더 버전과 HTTP 경로의 v1은 별개다. 경로·scope·결과 이름은 인터페이스 리뷰 후보이다.

| 파일 | 내용 |
|---|---|
| [asset-service/openapi/asset-core.openapi.yaml](asset-service/openapi/asset-core.openapi.yaml) | OpenAPI 3.1. operation 8개 |
| [auth-service/scopes.yaml](auth-service/scopes.yaml) | scope 초안 6개(사용자 2, 관리자 1, 서비스 3) |
| [ERROR_CODES.md](ERROR_CODES.md) | 오류 코드와 멱등 재현 여부 |
| [tools/check-asset-core.mjs](tools/check-asset-core.mjs) | asset-opening 교차 검증과 결정 경계 검사 |

## 범위

| 묶음 | operationId | 경로 | scope(종류) | flag |
|---|---|---|---|---|
| 인벤토리 조회 | `listMyInventoryItems`, `getMyInventoryItem` | `GET /api/v1/me/inventory`, `GET /api/v1/me/inventory/{itemId}` | `asset.inventory:read`(user) | 없음 |
| User Lock | `lockMyInventoryItem`, `unlockMyInventoryItem` | `POST`·`DELETE /api/v1/me/inventory/{itemId}/lock` | `asset.inventory:write`(user) | 없음 |
| 관리자 발급 | `adminGrantItem` | `POST /api/v1/admin/items/grants` | `asset.item:grant`(admin) | `asset.admin-item-grant` 기본 OFF, MN56에서만 ON |
| 지갑 발행 | `issueWalletCurrency` | `POST /api/v1/internal/wallets/issuances` | `asset.wallet:issue`(service) | `asset.wallet.internal-api` 기본 OFF |
| 지갑 차감 | `debitWalletCurrency` | `POST /api/v1/internal/wallets/debits` | `asset.wallet:debit`(service) | 같은 flag |
| 잔액 조회 | `listUserWalletBalances` | `GET /api/v1/internal/users/{userId}/wallet/balances` | `asset.wallet:read`(service) | 같은 flag |

**범위 밖.** Stack(수량형) 아이템과 부분 잠금, 인벤토리 쓰기(버리기·사용·이동), POINT·공통 P 이관(E6-02), 상점·가격·희귀도, 양도·선물·교환·판매·경매, 변환, GROUP·공간 소유 지갑과 인벤토리, 재화 예약·정산 API, 인벤토리·지갑 화면(Figma 차단).

## 인벤토리와 User Lock

- 응답은 개체형(`instanceType: INSTANCE`)만 담는다. 1차에 노출하는 종류는 권한 부여형(개설권)뿐이다.
- 상태는 AVAILABLE·RESERVED·CONSUMED다. asset-opening 예약 RESERVED·CONFIRMED·RELEASED가 각각 RESERVED·CONSUMED·AVAILABLE에 대응한다. 보상 이후 아이템 상태는 보상 형태(Q-36)가 정해질 때 추가한다.
- 잠금은 보유 주체별 존재 여부(`locks.user`, `locks.system`)만 보여 준다. 예약 ID와 System Lock의 목적·참조는 사용자에게 노출하지 않는다.
- `reservation.expiresAt`은 스키마상 "null 또는 date-time(`Instant`)"이고, 1차에는 항상 null이다(D-V41-100). 만료 값과 자동 해제는 Q-36에서 정한다. 소비자는 지금부터 두 형태를 모두 처리해야 하며, Q-36 확정 때 스키마를 넓히지 않고 값만 채운다.
- User Lock은 결과 상태를 목표로 하는 명령이라 `Idempotency-Key`를 받지 않는다. 이미 잠긴 아이템을 잠그거나 잠금이 없는 아이템을 해제해도 200이다.
- 해제는 사용자 자신의 잠금만 지운다. 개설권 예약(System Lock)과 정의의 행위 정책은 남는다.
- 다른 사용자의 아이템과 없는 아이템은 똑같이 404다.

## 관리자 발급

- 1차에 발급할 수 있는 정의는 서버 허용 목록의 개설권 정의뿐이다. 요청 1건에 개체 1개를 발급한다.
- `Idempotency-Key`가 `grantId`가 된다. 멱등 결과는 "인증된 관리자(actor) × 행위(발급) × 키"에 귀속한다. 다른 관리자가 같은 키를 보내면 별개 요청으로 판정한다. 따라서 `grantId`는 이 범위 안에서만 유일하며(지갑의 `issuanceId`·`debitId`와 같은 규칙), 전역에서 유일한 식별자는 발급된 아이템 개체 ID(`itemId`)다. 사유 코드는 `E2E_TEST_SETUP`·`OPERATIONS_SUPPORT` 중 하나이며 필수다. `note`는 감사에 복사하지 않는다.
- 발급 효과, 원장 GRANT 항목, [V41-C2 감사](../admin-audit-v0.1.0/README.md) 기록(actor=관리자, action, target=아이템, reason=사유 코드, before·after, requestId, correlationid), 멱등 결과를 한 트랜잭션에서 커밋한다. 커밋 전에 실패하면 어느 것도 남기지 않는다.
- 수령자 계정이 있는지는 1차에 확인하지 않는다. 운영 flag가 꺼져 있고 MN56 테스트 준비용이기 때문이다.
- `asset.item:grant`의 발급 조건 후보는 D-V41-42 관리자 scope와 같은 HUMAN+ADMIN+MFA+재조회다. 역할 매핑(D-B16)과 운영 발행 권한(Q-36)은 미결이다.

## 지갑 내부 API (D-V41-98)

**추천안과 다른 결정.** 착수 계획의 추천안은 테이블·불변식만 두는 것이었다. 사용자는 2026-12-23에 서비스 전용 발행·차감 API까지 계약에 넣기로 결정했다. 대신 아래 경계로 격리한다.

| 항목 | 계약 |
|---|---|
| 호출 주체 | 서비스 토큰(client_credentials)만. 사용자 토큰은 scope·토큰 종류 검사에서 403. 세 scope의 허용 클라이언트는 비어 있다 |
| 기능 flag | `asset.wallet.internal-api` 기본 OFF. OFF이면 409 `ASSET_FEATURE_DISABLED`, 효과·감사·멱등 기록 없음. Q-26·Q-36 결정 전에는 운영에서 켜지 않는다 |
| 재화 ID | `tmp-` 접두어 임시 식별자만 허용(`^tmp-[a-z0-9]+(-[a-z0-9]+)*$`). 정식 명칭은 **Q-26 미결**. 정식 ID로 바꿀 때 새 계약 버전에서 대응표를 둔다 |
| 금액 | 재화별 고정 정밀도의 정수 최소 단위. 1 이상 2^53−1 이하 |
| 잔액 | `available`(가용)과 `reserved`(예약)을 분리. 둘 다 0 이상(DB CHECK). 차감은 available에서만. reserved를 바꾸는 API는 이 버전에 없어 1차 구현에서 0이다 |
| 멱등 | `Idempotency-Key`(UUID v7)가 `issuanceId`·`debitId`가 된다. 최초 성공과 확정 거부를 재현하고, 다른 본문은 422, 처리 중은 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`. flag OFF·권한 거부·503은 저장하지 않는다 |
| 멱등 키 귀속 | 결과는 검증한 "호출 client_id × 행위(발행·차감) × 키"에 연결한다(asset-opening의 "호출 서비스·행위·도메인 키"와 같은 규칙). 다른 클라이언트가 같은 키를 보내면 별개 요청으로 새로 판정하며 남의 결과를 재현하지 않는다. 같은 클라이언트가 같은 키로 발행과 차감을 보내도 서로 독립이다. 따라서 `issuanceId`·`debitId`는 이 범위 안에서만 유일하며, 전역에서 유일한 식별자는 원장 항목 ID(`entryId`)다 |
| 판정 순서 | 인증·토큰 종류·scope(401·403) → flag(409 `ASSET_FEATURE_DISABLED`) → 허용 목록(403 `ASSET_*_NOT_PERMITTED`) → 멱등 조회(재현·422·409 처리 중) → 업무 판정. 권한 없는 호출자에게는 flag 상태가 드러나지 않는다. 허용 목록을 멱등 조회보다 먼저 보는 이유는 허용 목록에서 빠진 호출자가 예전 키로 결과를 재현하거나 처리 중 상태를 확인하지 못하게 하고, 권한 거부를 멱등 기록에 남기지 않기 위해서다. 잔액 조회는 멱등 조회 없이 인증 → flag 순이다. 관리자 발급은 허용 목록 단계 없이 인증 → flag → 멱등 조회 → 업무 판정이다 |
| 사유 코드 | 필수. `UPPER_SNAKE` 형식, 호출 클라이언트·재화별 서버 허용 목록으로 검사. 0.1.0 허용 목록은 비어 있다. 자유 입력 사유는 받지 않는다 |
| 원인 참조 | `causeRef`(ResourceRef) 필수. 원장 항목과 지갑 원장 감사 기록에 남겨 대사에 쓴다 |
| 발행 권한·쿼터 | **Q-36 미결.** 허용 목록 밖은 403 `ASSET_ISSUANCE_NOT_PERMITTED`·`ASSET_DEBIT_NOT_PERMITTED`. `ASSET_ISSUANCE_QUOTA_EXCEEDED`는 쿼터가 정해지기 전에는 반환하지 않는 예약 코드다 |
| 음수 잔액 방지 | 같은 트랜잭션에서 지갑 행 잠금 또는 `available >= amount` 조건부 갱신. 동시 차감에서 성립한 합은 직전 가용 잔액을 넘지 않는다. 진 요청은 409 `ASSET_INSUFFICIENT_BALANCE`이며 잔액·원장·성공 감사를 남기지 않는다 |
| 감사 | 효과마다 원장 항목(ISSUE·DEBIT, `balance_after`, 단조 sequence)과 **지갑 원장 감사 기록**을 효과와 함께 커밋한다. 이 기록은 [V41-C2 감사 스키마](../admin-audit-v0.1.0/README.md)와 **별개**다. 필드는 아래 표와 같다 |
| 이벤트 | `asset.wallet.*`는 1차에 발행하지 않는다(후보 유지) |

### 지갑 원장 감사 기록

서비스 호출자는 문자열 `client_id`로 식별되고, 한 효과가 소유자·재화 두 대상과 원인 참조를 함께 가진다. V41-C2 레코드의 `actor`(`PrincipalRef`, UUID v7)와 단일 `target`(`additionalProperties: false`)에는 이를 손실 없이 담을 수 없으므로 지갑 원장 감사는 V41-C2와 별개 형식으로 둔다. 원장 항목과 1:1이며, 아래 필드는 모두 필수다. 이 패키지에는 지갑 원장 감사 기록의 JSON 스키마 파일이 없다. 외부로 발행하거나 다른 서비스가 읽는 형식이 아니라 asset-service 내부 저장 형식이므로 아래 표가 0.1.0의 규범 정의이며, `check-asset-core.mjs`도 이 표를 검사하지 않는다. 다른 서비스가 읽게 되면 그때 새 계약 버전에 스키마를 추가한다.

| 필드 | 작성 규칙 |
|---|---|
| `clientId` | 서비스 토큰에서 검증한 호출 client_id |
| `action` | `WALLET_ISSUE` 또는 `WALLET_DEBIT` |
| `ownerRef` | 지갑 소유자 `PrincipalRef`(1차는 USER) |
| `currencyId` | 재화 ID(1차는 `tmp-` 임시 식별자) |
| `amount` | 발행·차감 금액(최소 단위 정수) |
| `reasonCode` | 서버 허용 목록에서 확인한 사유 코드 |
| `causeRef` | 요청의 원인 참조 `ResourceRef` |
| `entryId` | 원장 항목 ID. 응답의 `entryId`와 같다 |
| `idempotencyKey` | `issuanceId`·`debitId`. `clientId`·`action`과 함께 멱등 귀속 범위를 이룬다 |
| `before`, `after` | 효과 직전·직후의 `available`·`reserved` |
| `requestId`, `correlationid` | V41-C2와 같은 작성 규칙의 UUID v7 |
| `time` | 효과를 확정한 시각. 효과·원장 항목·감사 기록을 커밋하는 트랜잭션 안에서 서버가 한 번 정한 값이며, 같은 원장 항목의 생성 시각과 같다. 요청 수신 시각이나 클라이언트가 보낸 값이 아니다. 형식은 V41-C2 `time`과 같은 RFC 3339 UTC(`Z`) |

거부(확정 거부 포함)는 성공 감사 기록을 남기지 않는다. 자유 입력 원문·토큰·자격 증명을 복사하지 않는 규칙은 V41-C2와 같다.

**V41-C2와의 관계.** 사람이 수행한 행위는 V41-C2에도 남긴다. 관리자 아이템 발급(D-V41-99)은 V41-C2 기록을 남기며, 이후 관리자 화면에서 지갑을 조정하는 기능이 생기면 그 행위도 V41-C2에 남긴다. 서비스 간 자동 호출(`/internal/*`)은 지갑 원장 감사만 남긴다.

### 차감 부족과 재현

차감 부족은 확정 거부다. 같은 키로 다시 보내면 같은 거부가 돌아오므로, 잔액이 생긴 뒤 다시 시도하려면 새 키를 쓴다. 응답의 `balance`는 그 효과를 커밋한 직후 값이며, 재현된 응답에서 현재 잔액을 추정하지 않는다.

## 개설권 계약과 교차 검증

| 항목 | asset-opening-v0.1.0 | asset-core-v0.1.0 |
|---|---|---|
| 경로·operationId·scope | 정산 6개 operation, `asset.opening:*` | 겹치지 않음(검사함) |
| 공통 컴포넌트 | Problem, Uuid7, Instant, ResourceRef, PrincipalRef, IdempotencyKey, 공통 응답 | 동일 복사본(검사함) |
| 잠금 | 예약은 User Lock 아이템을 거부, 확정은 잠금을 재검증 | User Lock 설정·해제 제공. 해제가 예약을 풀지 않음 |
| 예약 만료(D-V41-100) | 확정 재검증에 만료 포함 | `expiresAt` null 고정. 1차에는 만료로 인한 확정 거부가 일어나지 않는다 |
| 보상(D-V41-101) | 200 COMPENSATED 또는 202 APPROVAL_PENDING | 1차 구현은 승인 정책(Q-36)이 없으므로 최초 유효 보상 사유를 유지하며 RESERVED의 409만 확정 후 재판정한다. RELEASED의 409는 저장·재현하고(D-V41-123), **확정된 예약에는 항상 202 `APPROVAL_PENDING`**을 돌려준다. Community는 O9를 유지하고 운영 확인 대상으로 남긴다. 200 경로는 계약에 남기되 승인 정책이 정해질 때까지 쓰지 않는다 |
| 이벤트 | `asset.reservation.changed.v1` | 새 이벤트 없음. 이 스키마를 common-contracts로 승격할지는 **승격 예정, 미결**(AD7, 별도 질문) |

## 미결 표시

| ID | 계약에서의 처리 |
|---|---|
| Q-26 재화 정식 명칭 | D-V41-98의 조건. `CurrencyId`는 `tmp-` 임시 식별자. `x-pending-decision: [Q-26]`. 정식 ID로 바꾸는 것은 요청·응답 패턴이 바뀌는 breaking 변경이다. **운영 flag를 켜기 전에 Q-26을 확정**하고, 그때 MN56에 `tmp-` ID로 쌓인 원장·잔액·감사 데이터를 이관할지 폐기할지 함께 정한다 |
| Q-36 발행 권한·쿼터, 예약 만료, 보상 승인 | 허용 목록 비움, 쿼터 코드 예약, flag OFF, `expiresAt` null, 보상 202 |
| D-B16 관리자 역할 매핑 | `asset.item:grant` 발급 조건은 후보만 적음 |
| AD7 이벤트 승격 | 승격 예정, 미결 |

## 검증

저장소 루트의 [공통 검증 명령](../README.md)이 이 패키지에서 T-0과 `check-asset-core.mjs`를 실행한다. 단독 실행은 이 폴더에서 아래와 같다(`YAML_DIST`는 eemeli/yaml 2.x의 `dist/index.js`).

```bash
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml "$YAML_DIST"
node tools/check-asset-core.mjs . --opening ../asset-opening-v0.1.0 --yaml "$YAML_DIST"
```

T-0은 OpenAPI 구조, `$ref`, operationId 유일성, 예시의 스키마 일치, scope 등록 여부를 본다. `check-asset-core.mjs`는 asset-opening과의 공통 컴포넌트·경로·scope 교차 검증, 경로 계층별 scope 종류, 서비스 scope 허용 클라이언트 없음, flag 기본 OFF와 OFF 오류, 멱등 키·처리 중 구분, 차감 부족 코드, 가용·예약 분리, 임시 재화 ID, 미결 표시, Stack 부재, 멱등 키 귀속 범위(`x-idempotency-scope`), 예약 만료 "null 또는 date-time" 선언과 예시 null, 오류 코드 문서와 OpenAPI의 일치를 본다.

트랜잭션 원자성, 동시 차감 경합에서 음수 잔액 0건, 응답 유실 뒤 재현, 커밋 전 실패 시 감사·멱등 기록 0건은 계약 파일로 입증할 수 없다. Asset CI(A1·A2)에서 테스트로 입증한다.
