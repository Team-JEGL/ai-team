# asset-core-v0.1.0 오류 코드

모든 오류 응답은 `application/problem+json`(RFC 9457 + `code`·`traceId`)이다. `type`은 `urn:team-jegl:problem:<code를 소문자·하이픈으로>`, `title`은 `code`와 같다. 공통 응답(400 `VALIDATION_FAILED`, 401 `AUTH_UNAUTHENTICATED`, 404, 422 `IDEMPOTENCY_KEY_MISMATCH`, 503 `DEPENDENCY_UNAVAILABLE`)은 [asset-opening-v0.1.0](../asset-opening-v0.1.0/README.md)과 같은 공통 컴포넌트를 쓴다.

**판정 순서.** 인증·토큰 종류·scope(401·403) → flag(409 `ASSET_FEATURE_DISABLED`) → 허용 목록(403 `ASSET_*_NOT_PERMITTED`) → 멱등 조회(재현·422·409 처리 중) → 업무 판정. 앞 단계에서 거부된 요청은 뒤 단계의 코드를 받지 않는다. 허용 목록을 멱등 조회보다 먼저 보는 것은 허용 목록에서 빠진 호출자가 예전 키로 결과를 재현하지 못하게 하고 권한 거부를 멱등 기록에 남기지 않기 위해서다. 멱등 결과는 호출 client_id(관리자 발급은 관리자)·행위·키에 귀속한다.

**멱등 재현 열.** "재현"은 같은 `Idempotency-Key`와 같은 본문에 최초 결과를 다시 돌려준다는 뜻이다(확정 거부). "저장 안 함"은 결과를 멱등 기록으로 남기지 않으므로 같은 키로 다시 시도하면 새로 판정한다.

아래 표의 코드 목록은 `tools/check-asset-core.mjs`가 OpenAPI 응답 enum과 양방향으로 대조한다.

| 코드 | HTTP | 경로 | 의미 | 멱등 재현 |
|---|---|---|---|---|
| `ASSET_ITEM_NOT_LOCKABLE` | 409 | `lockMyInventoryItem` | CONSUMED 등 잠글 수 없는 상태 | 해당 없음(멱등 키 없음) |
| `ASSET_FEATURE_DISABLED` | 409 | `adminGrantItem`, 지갑 3종 | feature flag OFF. 효과·감사 없음 | 저장 안 함 |
| `ASSET_ITEM_DEFINITION_NOT_GRANTABLE` | 409 | `adminGrantItem` | 정의가 없거나 비활성이거나 발급 허용 목록(1차는 개설권만)에 없음 | 재현 |
| `ASSET_ISSUANCE_NOT_PERMITTED` | 403 | `issueWalletCurrency` | 호출 클라이언트·재화·사유 코드 조합이 허용 목록에 없음. 0.1.0 허용 목록은 비어 있음(Q-36) | 저장 안 함 |
| `ASSET_DEBIT_NOT_PERMITTED` | 403 | `debitWalletCurrency` | 차감 허용 목록에 없음 | 저장 안 함 |
| `ASSET_CURRENCY_NOT_ACTIVE` | 409 | 발행·차감 | 재화 정의가 없거나 비활성 | 재현 |
| `ASSET_BALANCE_LIMIT_EXCEEDED` | 409 | `issueWalletCurrency` | 발행 후 가용 잔액이 표현 상한(2^53−1)을 넘음 | 재현 |
| `ASSET_ISSUANCE_QUOTA_EXCEEDED` | 409 | `issueWalletCurrency` | **예약 코드.** 쿼터(Q-36)가 정해지기 전에는 반환하지 않는다 | 재현(사용 시작 후) |
| `ASSET_INSUFFICIENT_BALANCE` | 409 | `debitWalletCurrency` | 가용 잔액 < 차감액. 동시 차감에서 진 요청도 이 코드다. 예약 잔액은 차감에 쓰지 않는다 | 재현 |
| `IDEMPOTENCY_REQUEST_IN_PROGRESS` | 409 | 관리자 발급, 발행·차감 | 같은 키의 요청이 처리 중. 같은 키·본문으로 재시도한다 | 저장 안 함 |
| `AUTH_INSUFFICIENT_SCOPE` | 403 | 발행·차감, 잔액 조회(공통 403 응답) | scope 없음. 사용자 토큰도 여기에 해당한다 | 저장 안 함(잔액 조회는 멱등 없음) |
| `AUTH_FORBIDDEN` | 403 | 발행·차감, 잔액 조회(공통 403 응답) | 서비스 토큰 종류·허용 client_id 검사 실패 | 저장 안 함(잔액 조회는 멱등 없음) |

## 기존 개설권 계약의 코드와 관계

| asset-opening 코드 | asset-core에서 생기는 원인 |
|---|---|
| `ASSET_RESERVE_REJECTED` | 대상 아이템에 User Lock이 있음, 소유자가 아님, CONSUMED |
| `ASSET_CONFIRM_REJECTED` | 예약 뒤 사용자가 User Lock을 걸었음(확정 재검증) |

User Lock 해제는 개설권 예약(System Lock)을 풀지 않는다. 예약 해제는 asset-opening의 해제 명령만 한다.
