# 공통 API 규약 (초안 v0.1.0-draft)

상태: **초안 — 리뷰 전**. 대상 저장소: `platform-common` (기술 규약만 공유. 도메인 모델·DTO는 공유하지 않는다 — ARCHITECTURE).
근거 문서: DEVELOPMENT_STANDARDS(REST API, Kafka), DECISIONS ADR 018·019·020.
기계 판독 원본: [`openapi/common-components.yaml`](openapi/common-components.yaml), [`schemas/problem-details.schema.json`](schemas/problem-details.schema.json).

> 표기: **MUST/SHOULD/MAY**는 RFC 2119 의미. `(제안)`은 이 초안이 처음 정하는 기술 기본값으로 리뷰에서 바뀔 수 있다. `D-…`는 [결정 목록](../DECISIONS_PENDING.md) 항목.

## 1. 오류 응답 — RFC 9457 Problem Details

- 모든 4xx/5xx 응답은 `Content-Type: application/problem+json` 본문을 MUST 반환한다.
  예외: OAuth 2.0/OIDC 프로토콜 엔드포인트(token, authorize 등)는 RFC 6749 §5.2 오류 형식을 따른다(OAuth 표준 우선 — DEVELOPMENT_STANDARDS).
- 필드

| 필드 | 필수 | 규칙 |
|---|---|---|
| `type` | MUST | 문제 유형 URI. `urn:team-jegl:problem:<kebab-case-code>` (제안, 도메인 확정 전 URN 사용 — D-C05). `about:blank` 사용 금지 |
| `title` | MUST | 유형별 고정 영문 요약. 사용자 표시용 아님 |
| `status` | MUST | HTTP 상태 코드와 동일 |
| `detail` | MAY | 개발자용 설명. 개인정보·비밀·스택트레이스 금지 |
| `instance` | MUST | 요청 경로(쿼리 제외) |
| `code` | MUST | 확장. `UPPER_SNAKE`, 최소 두 토큰 (`CHALLENGE_NOT_FOUND`). **클라이언트는 `code`로 표시 메시지를 i18n 매핑**한다(오류 코드와 표시 메시지 분리) |
| `traceId` | MUST | 확장. W3C Trace Context trace-id(32 hex). 로그의 `traceId`와 동일 |
| `errors` | MAY | 확장. 입력 검증 오류 목록 `[{pointer, code, detail?}]`. `pointer`는 RFC 6901 JSON Pointer(본문) 또는 `#/query/<name>`·`#/header/<name>` |

- 추가 확장 필드 MAY. 소비자는 모르는 필드를 무시해야 한다.
- 오류 코드 목록: [ERROR_CODES.md](ERROR_CODES.md).

예시 (`application/problem+json`):

```json
{
  "type": "urn:team-jegl:problem:validation-failed",
  "title": "Validation failed",
  "status": 400,
  "instance": "/api/v1/profiles/me",
  "code": "VALIDATION_FAILED",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "errors": [{ "pointer": "/nickname", "code": "LENGTH_OUT_OF_RANGE" }]
}
```

## 2. 식별자 — UUID v7

- 모든 엔티티 ID, 사용자 ID(JWT `sub`), 이벤트 `id`, `Idempotency-Key`는 **애플리케이션이 생성한 UUID v7(RFC 9562)**.
- 직렬화: 소문자 정규형 `xxxxxxxx-xxxx-7xxx-[89ab]xxx-xxxxxxxxxxxx`. 정규식:
  `^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`
- 서버는 경로·본문의 대문자 UUID를 MUST 거부한다(400 `VALIDATION_FAILED`) — 정규형 하나만 허용해 비교·캐시 키 불일치를 막는다. (제안)
- UUID에 포함된 타임스탬프를 비즈니스 로직(정렬 외)에 사용하지 않는다. 생성 시각은 별도 필드(`createdAt` 등)로 제공한다.
- PostgreSQL `uuid` 타입 저장(DEVELOPMENT_STANDARDS DB).

## 3. 시간

- 시각: ISO 8601 / RFC 3339 **UTC, `Z` 접미사**, 밀리초까지 MAY (`2026-11-28T09:00:00Z`). JSON Schema `format: date-time`.
- 날짜만 필요한 값: `format: date` (`2026-11-28`) — 시각으로 변환해 저장하지 않는다.
- 반복 일정: 현지 시각 + IANA 시간대 ID를 함께 보존(`"resetLocalTime":"05:00","timeZone":"Asia/Seoul"` 형태). **초기화 시각/시간대 값은 미확정(D-B09)** 이므로 계약은 구조만 예약한다.

## 4. 페이지네이션

용도별로 Offset 또는 Cursor를 선택한다(DEVELOPMENT_STANDARDS). 단건 응답은 래퍼 없이 리소스를 직접 반환하고, **목록만** 메타데이터 래퍼를 쓴다.

| | Offset | Cursor |
|---|---|---|
| 용도 | 관리자 목록, 공개 카탈로그(챌린지·배지) 등 총 개수·페이지 이동이 필요한 곳 | 원장, 알림, 참여 이력 등 계속 추가되는 시계열 |
| 요청 | `page`(0부터, 기본 0), `size`(기본 20, 최대 100), `sort=<field>,<asc\|desc>` | `cursor`(불투명 문자열, 최대 512자), `limit`(기본 20, 최대 100) |
| 응답 | `{ "items": [...], "page": { "number", "size", "totalElements", "totalPages" } }` | `{ "items": [...], "nextCursor": string\|null, "hasNext": boolean }` |

- 기본/최대 크기 20/100은 (제안) — D-C10.
- 커서는 서버가 발급한 불투명 값(base64url)이며 클라이언트는 해석·조작하지 않는다. 변조·만료 커서는 400 `PAGINATION_CURSOR_INVALID`.
- Cursor 목록의 정렬은 엔드포인트가 고정한다(일반적으로 최신순 `createdAt desc, id desc`).
- 허용되지 않은 `sort` 필드는 400 `VALIDATION_FAILED`.

## 5. 버전 관리

| 대상 | 규칙 |
|---|---|
| REST URL | 메이저만 경로에 `/api/v1/`. 하위 호환 변경(필드·엔드포인트 추가, 선택 파라미터 추가)은 같은 메이저 |
| REST 비호환 변경 | 필드 삭제/이름·타입·의미 변경, 필수화, enum 값 제거 → `/api/v2/` 병행 운영. 구 버전 응답에 `Deprecation`(RFC 9745)·`Sunset`(RFC 8594) 헤더 |
| enum 확장 | 응답 enum에 값 추가는 하위 호환으로 본다 → **소비자는 모르는 enum 값을 MUST 허용**(무시 또는 기본 처리) |
| 이벤트 type | `<domain>.<aggregate>.<event>.v<N>`. 비호환 변경은 새 type(`.v2`)을 발행하고 전환 기간 동안 v1·v2 병행 발행 |
| 이벤트 data 필드 추가 | 하위 호환. 같은 type 버전 유지, 계약 SemVer minor 증가 |
| 계약 산출물 | 서비스별 OpenAPI `info.version` 및 이벤트 스키마 묶음은 SemVer. 서비스 저장소가 소유·배포(ARCHITECTURE) |
| 소비자 원칙 | Tolerant Reader: 모르는 필드 무시, 필요한 필드만 읽기. 스키마 검증은 **생산자 계약 테스트**에서 수행(스키마의 `additionalProperties:false`는 생산자 측 제약) |

## 6. HTTP 공통

- 필드 이름 camelCase, 리소스 경로 복수형 kebab-case(`/badge-awards`).
- 인증: `Authorization: Bearer <JWT>` — [AUTH_INTERFACE](../auth-service/AUTH_INTERFACE.md).
- 추적: 수신한 `traceparent`(W3C Trace Context)를 전파. 없으면 생성.
- 언어: `Accept-Language`(BCP 47). 기본 `ko-KR`. 서버 표시 문자열은 최소화하고 `code`·`category` 기반 클라이언트 번역을 우선.
- 부분 수정: `PATCH` + `application/merge-patch+json`(RFC 7396). 낙관적 동시성이 필요한 리소스는 `ETag`/`If-Match`, 불일치 시 412 `PRECONDITION_FAILED`.
- **멱등성**: 재시도 가능한 비멱등 `POST`(참여, 완료, 재화 차감, 이메일 발송 요청)는 `Idempotency-Key` 헤더(UUID v7)를 MUST 받는다.
  - 같은 키 + 같은 요청 → 최초 응답을 재현(상태 코드·본문).
  - 같은 키 + 다른 요청 본문 → 422 `IDEMPOTENCY_KEY_MISMATCH`.
  - 처리 중 같은 키 → 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`.
  - 키 보존 기간은 D-C09.
  - `Idempotency-Key`가 없는 비멱등 요청은 클라이언트가 자동 재시도하지 않는다(DEVELOPMENT_STANDARDS).
- Rate limit 초과 429 + `Retry-After`.

## 7. 비동기 이벤트 규약 요약

상세는 [EVENTS.md](EVENTS.md). CloudEvents 1.0 JSON structured mode, 이벤트 `id`=UUID v7, Kafka key = 집계 ID(`partitionkey`), At-least-once + Outbox/Inbox, 소비자는 `id`로 중복 제거.
