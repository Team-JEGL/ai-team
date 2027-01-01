# 기존 user API·이벤트와의 호환성 (ROADMAP T-C AC 2)

비교 기준은 두 가지다.
- 계약: `contracts/common-platform/v0.1.0-draft/user-service/` (이 PR은 이 폴더를 **수정하지 않는다**)
- 구현: user-service `origin/main` 7534006(PR #4 병합)과 병합된 PR #5(head 06dfade, 병합 커밋 `1ea3c23`)

기계 검사는 `tools/check-e1.mjs`의 D·E 항목이다. 아래 표의 "의도된 차이"만 허용하고 나머지 차이는 FAIL로 잡는다.

## 1. 구현된 API

| API | 상태 | e1 계약 |
|---|---|---|
| `GET /api/v1/profiles/me` (`getMyProfile`) | 구현됨 | operation·scope·응답 코드·`Preferences`·`Growth` 동일. `Profile`은 `imageUrl` 형식·경로만 정정 |
| `PATCH /api/v1/profiles/me` (`updateMyProfile`) | 구현됨 | operation·scope·응답 코드 동일. 요청 `nickname`에만 Q-05 규칙 적용(아래 2). 200 응답의 `ETag` 선언 |
| `PUT /api/v1/profiles/me/image` | 구현됨(PR #4, `docs/profile-images.openapi.yaml`) | 처음으로 공통 계약에 옮김. 경로·scope·상태 코드는 구현 그대로 |
| `GET /api/v1/profiles/{userId}/image` | 구현됨(PR #4) | 경로·scope·응답 형식 그대로. 200 응답 헤더 `Cache-Control: no-store` 및 `X-Content-Type-Options: nosniff` 선언. Q-04 적용으로 숨긴 이미지는 이미 정의된 404로 응답(아래 2) |

## 2. 의도된 차이 (확정 결정 반영)

| 대상 | v0.1.0-draft / 구현 | e1-v0.1.0 | 근거·호환성 판단 |
|---|---|---|---|
| `Profile.imageUrl`·`PublicProfile.imageUrl` | 초안의 `uri` 및 E1 0.2.0-draft의 절대 URL 예시 | 0.2.1-draft부터 `uri-reference`와 패턴으로 응답의 `userId`를 넣은 루트 상대 경로 `/api/v1/profiles/{userId}/image`만 허용 | 기존 응답 경로 유지. 이미지가 없으면 `null`, 공개 프로필에서 볼 권한이 없으면 키 생략. 이미지 조회에는 기존 `user.profile:read` 필요 |
| `ProfilePatch.nickname` | 1~64자(기술 상한, D-B15 미확정) | 신규·변경 시 2~10자, 한글(완성형)·영문·숫자·밑줄 | R-20은 11~20자 신규 입력을 거부한다. 기존 값은 생략하거나 그대로 재전송할 수 있다. 검색어는 서버 기준 2~20자(이전 명세 1~20자)다. 초안이 "값은 D-B15 결정 후"로 예약한 자리를 채운 것. 응답 `Profile.nickname`은 1~64자 유지(자동 생성 닉네임 E1-D01) |
| `updateMyProfile` 409 | 대표 배지 미보유 또는 "닉네임 중복(D-B15)" | 대표 배지 미보유 또는 `USER_NICKNAME_CHANGE_TOO_SOON` | Q-05: 중복 허용, 30일 제한. 409 코드는 이미 선언돼 있어 상태 코드 추가 없음 |
| `GET /api/v1/profiles/{userId}` (`getPublicProfile`) | 비로그인 허용(`security: {}`), `nickname` 필수 | 로그인 필수(`user.profile.public:read`), `userId`만 필수·숨긴 항목은 키 생략 | Q-04 확정(비로그인 노출 없음, 항목별 공개 범위). **구현된 적이 없는 초안 operation**이라 실제 소비자가 없다 |
| `GET /api/v1/profiles/{userId}/image` 동작 | 로그인 사용자 누구나 조회 | 이미지 항목을 볼 수 없으면 404 | Q-04. 응답 형식·scope·상태 코드 목록은 그대로(404 기존 선언) |

## 3. 추가만 한 것 (하위 호환)

- 경로: `GET/PATCH /api/v1/profiles/me/privacy`, `GET /api/v1/profiles?query=`
- scope: `user.profile.public:read`, `user.privacy:read`, `user.privacy:write` (기존 scope 값은 그대로, E 항목 검사)
- 스키마: `Nickname`, `Visibility`, `ProfileFieldVisibility`, `ProfilePrivacy`, `ProfilePrivacyPatch`, `ProfileSearchPage`

## 4. 프로필 이벤트 — user-service PR #5 형식으로 정의

user-service PR #5(06dfade, `ProfileOutbox.kt`)는 개인정보를 이벤트에 넣지 않는 설계 결정(T-E)에 따라
`user.profile.created.v1` 본문에서 초안의 필수 필드 `nickname`·`locale`을 뺀다. e1 계약은 이 실제 발행 형식을 계약으로 삼는다.

| 항목 | v0.1.0-draft | e1-v0.1.0 (= PR #5 발행 형식) |
|---|---|---|
| `user.profile.created.v1` data | `userId`, `nickname`(1~64), `locale`, `createdAt` 모두 필수 | `userId`, `createdAt`만. 다른 필드 금지 |
| `user.profile.created.v1` 봉투 | 초안 봉투 `…:cloudevent-envelope:1`, causationid는 조건부 | T-A `…:cloudevent-envelope:1.0.0`(내용 동일), `correlationid`·`causationid`(= 원인 `auth.account.activated.v1` id) 필수 |
| `user.profile.updated.v1` | 예약 type(스키마 없음) | data `userId`, `updatedAt`. `correlationid` 필수. 프로필 PATCH의 실제 변경, 이미지 교체, (E1-01) 공개 범위 변경 때 발행 |
| type·Topic·subject·partitionkey·dataschema | `user.profile.events`, `profile/<userId>`, key = userId | 동일 |

**버전 처리.**
- type은 **`v1`을 유지한다.** `user.profile.created.v1`은 운영에 배포·발행된 적이 없고(EVENT_CONTRACT_PLAN §1) 초안의 `x-consumers`도 비어 있어 깨질 소비자가 없다. PR #5가 이미 `v1`로 발행한다.
- 스키마 `$id`(= `dataschema`)는 type 규칙상 초안과 같은 `urn:team-jegl:contracts:user-service:event:user.profile.created.v1`이다. **e1-v0.1.0 계약 세트가 v0.1.0-draft의 이 스키마를 대체한다.** 초안 파일은 기록으로 남기고 수정하지 않는다. 같은 `$id`를 가진 두 스키마의 동일 레지스트리 동시 등록은 금지한다.
- 필드를 뺀 것은 CONVENTIONS §5 기준 비호환 변경이지만, 위 이유로 `.v2` 병행 발행 대신 계약 세트 버전(e1-v0.1.0)으로 처리한다. 운영 발행이 시작된 뒤의 같은 종류 변경은 `.v2` 병행 규칙을 따른다.
- user-service 저장소로 옮길 때(D-V3-11 `contracts/events`) e1-v0.1.0 스키마를 원본으로 쓴다.

**소비자 지침.** 닉네임·로케일·이미지·공개 범위가 필요한 소비자(예: social 표시용 요약)는 이벤트를 "프로필이 생겼다/바뀌었다" 신호로만 쓰고
user-service API(`getPublicProfile` 등)로 조회한다. 조회 결과에는 Q-04 공개 범위가 이미 적용돼 있다.

## 5. 다른 서비스

auth·challenge·reward·badge·notification 계약은 바꾸지 않았다. `auth-service/scopes.yaml`은 기존 항목을 값 그대로 두고 E1 항목만 덧붙였다.
