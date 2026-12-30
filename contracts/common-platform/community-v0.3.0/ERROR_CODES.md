# 오류 코드 목록 (`community-v0.3.0`, DL-CM01)

`community-v0.2.0`의 모든 오류 코드는 그대로 유지한다. 아래 표는 `DL-CM01` 거버넌스 확장에서 추가되는 오류 코드와 기존 코드와의 상호작용 규칙을 정의한다. 모든 4xx·5xx 응답은 RFC 9457 `application/problem+json`(`ProblemDetails`, `type: urn:team-jegl:problem:<slug>`)을 따른다(`community-service` `Problems.kt:82-102`).

## 1. 신규 오류 코드 (14종)

| code | HTTP | 발생 조건 | 멱등·재시도 | 존재 숨김 규칙 |
|---|---|---|---|---|
| `COMMUNITY_SUCCESSION_NOT_FOUND` | 404 | 해당 공간에 진행 중이거나 조회 가능한 승계·선출 레코드가 없음 | 재시도 불필요 | 공간 자체가 보이지 않으면 `COMMUNITY_SPACE_NOT_FOUND` 우선 |
| `COMMUNITY_PROPOSAL_NOT_FOUND` | 404 | 일반 안건이 없거나 해당 공간에 속하지 않음 | 재시도 불필요 | 공간 자체가 보이지 않으면 `COMMUNITY_SPACE_NOT_FOUND` 우선 |
| `COMMUNITY_RESTRICTION_NOT_FOUND` | 404 | 재가입 제한 레코드 없음 | 재시도 불필요 | 비멤버·비관리자에게 타인 제한 존재 숨김 |
| `COMMUNITY_FEATURE_DISABLED` | 409 | 해당 `DL-CM01` 기능 flag가 `false`(기본 OFF)임 | flag 활성화 전 재시도 무의미 | 인증·범위 검증 후 또는 기능 게이트에서 반환 |
| `COMMUNITY_SUCCESSION_NOT_ELIGIBLE` | 409 | `GLOBAL` 공간, AI 공식 모임 3종 등 승계·선출 제외 공간에 승계 동작 요청 | 재시도 불가 | 멤버에게만 반환(비멤버 404) |
| `COMMUNITY_SUCCESSION_IN_PROGRESS` | 409 | 공간당 진행 중 승계 1건 제약(`space_succession_one_active_idx`) 또는 진행 중 승계·선출과 충돌 | 상태 재조회 필요 | 멤버에게만 반환 |
| `COMMUNITY_SUCCESSION_PHASE_CLOSED` | 409 | 후보 등록(`CANDIDACY` 외) 또는 선출 투표(`VOTING` 외) 단계가 아니거나 `phaseEndsAt` 경과 | 재시도 불가 | 마감 시각 경계 `now >= phaseEndsAt` |
| `COMMUNITY_ALREADY_CANDIDATE` | 409 | 동일 선출 회차에 이미 후보로 등록됨(다른 `Idempotency-Key` 재요청) | 동일 `Idempotency-Key`는 기존 응답 재현 | — |
| `COMMUNITY_ALREADY_VOTED` | 409 | 동일 선출 또는 일반 안건에 이미 투표함(다른 `Idempotency-Key` 재요청) | 동일 `Idempotency-Key`는 기존 응답 재현 | — |
| `COMMUNITY_VOTING_CLOSED` | 409 | 일반 안건이 `OPEN`이 아니거나 `now >= closesAt`으로 투표 마감됨 | 재시도 불가 | 반열린 구간 `[openedAt, closesAt)` |
| `COMMUNITY_NO_ACTIVE_MEMBERS` | 409 | 안건 개설 시점 최근 30일 모임 내 활동 구성원 스냅샷(`D-V41-131`)이 0명이라 정족수 30% 산정 불가 | 활동 발생 후 재시도 | — |
| `COMMUNITY_PROPOSAL_SCOPE_FORBIDDEN` | 403 | 일반 안건으로 추방·제재(`Duet-D25` 7인 배심·`Duet-D27` 공간 미연결 독립 모임 운영자 모더레이션 소관) 또는 AI 공식 모임 소유권/폐쇄 안건 발의 시도 | 재시도 불가 | `DC-06`·`Duet-D23` 경계 보호 |
| `COMMUNITY_REJOIN_RESTRICTED` | 409 | 추방 후 90일 재가입 제한 활성 기간(`now < restrictedUntil`) 중 가입 신청·승인·초대 발송·초대 수락 시도 | `restrictedUntil` 이후 재시도 가능 | **차단 확인(`D-V41-94`)을 먼저 실행**해 차단 관계면 `404` 유지, 차단 방향·사실 비노출 |
| `COMMUNITY_OFFICIAL_SPACE_ROLE_FORBIDDEN` | 403 | AI 공식 모임에서 AI 계정에 `OWNER`·`ADMIN` 역할 부여 또는 AI의 관리 권한 행사 시도 | 재시도 불가 | `D-V41-28`·`Duet-D23` 관리 권한 격리 |

## 2. 기존 v0.2.0 코드 재사용 규칙

| code | HTTP | v0.3.0 적용 맥락 |
|---|---|---|
| `VALIDATION_FAILED` | 400 | 잘못된 UUIDv7·본문·필드 길이·열거형·누락 `Idempotency-Key` |
| `AUTH_UNAUTHENTICATED` | 401 | 인증 토큰 누락·무효·만료 |
| `AUTH_INSUFFICIENT_SCOPE` | 403 | `community.space:read`·`write`·`admin`·`community.access:check` scope 부족 |
| `COMMUNITY_PERMISSION_DENIED` | 403 | 공간은 보이지만 행동 권한 없음(예: `MEMBER`의 재가입 제한 목록 조회, 안건 개설 시점 `openedAt` 이후 신규 가입자의 투표 시도) |
| `COMMUNITY_SPACE_NOT_FOUND` | 404 | 공간 미존재 또는 비멤버·종료 공간 내부 기록 숨김(`ACCESS_DECISION.md` §2) |
| `COMMUNITY_INVITEE_NOT_FOUND` | 404 | 초대 대상 미존재 또는 차단 관계(`D-V41-94`, 90일 제한 검사보다 우선) |
| `COMMUNITY_SPACE_STATUS_CONFLICT` | 409 | `CLOSED`·`ARCHIVED`·`DRAFT` 공간에 승계·투표·공식 정책 쓰기 시도 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | `application/json` 외 Content-Type |
| `IDEMPOTENCY_KEY_MISMATCH` | 422 | 같은 `Idempotency-Key`에 다른 요청 본문 전송(`Idempotency.kt:59`) |
| `DEPENDENCY_UNAVAILABLE` | 503 | DB 장애(`Problems.kt:57-58`) 또는 `social` 차단 확인 실패(`D-V41-94`) |
