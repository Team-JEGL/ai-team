# E1 계약 초안 e1-v0.1.0 — user 확장, social, content (ROADMAP T-C)

작성 2026-12-01 · 상태 **승인·병합됨(독립 재검토 승인, T-A 1.0.0 기준 검증 PASS)** · 작성 Claude(Architect), 리뷰 Codex.

승인 근거:
- 독립 재검토: Codex Cezar 태스크 `893495cb`가 ai-team PR #11 HEAD `270c46a`를 재검토해 승인했다(2026-12-01 12:24 UTC). 기록은 "차단 3건 해소, 신규 차단 없음, 검증 PASS 292/118·FAIL 0"이다.
- 병합: PR #11은 2026-12-01 12:36 UTC에 main에 병합됐다(병합 커밋 `30e9f99`).
- T-A 기준 재검증(ROADMAP Wave 1 승인 조건): platform-common `common-contracts` 1.0.0(origin/main `d59dc34`) 스키마로 다시 실행해 통과했다. T-0 검증기는 PASS 292 / FAIL 0, `tools/check-e1.mjs`는 PASS 118 / FAIL 0이다(ai-team PR #14 재실행, 2026-12-01).
- 범위 주의: social 그룹 부분은 V4.1 "Group → Community" 확정(`docs/common-platfom/DECISIONS.md` Q-27, D-V41-07, 2026-12-02)에 따라 **superseded 예정**이다. social에는 Group을 구현하지 않고, 그룹 기능은 community 계약(V41-C1)으로 옮긴다. 이 계약 버전의 본문·스키마는 바꾸지 않는다. 승인은 이 계약 버전에 대한 것이다. V4.1 공개 계약 필드(Q-30), Q-07 팔로우·차단·뮤트(D-V41-11·16), Q-09 사용자 등록·관리자 검수 후 공개 및 외부 식별자 저장(D-V41-18)은 후속 계약에 반영한다. Q-08 Community 역할·가입 방식·인원 상한(D-V41-17)은 Community 계약 반영 대상이다. Q-09 외부 API 호출은 하지 않으며, 제공자는 비용 확인 후 결정한다.
요구: `docs/common-platfom/ROADMAP.md` 4.1·4.2(T-C)·5장 T-C, `DECISIONS.md`의 확정 결정(Q-04 공개 범위, Q-05 닉네임 규칙).

계약 문서만 있다. 서비스 코드와 저장소는 만들지 않았다. 각 서비스 폴더는 저장소가 생기면 그 저장소의 `contracts/`로 옮긴다(D-V3-11).

## 입력 (고정)

| 입력 | 버전 |
|---|---|
| 계약 형식·검증기 | `contracts/common-platform/v0.1.0-draft/` (T-0, ai-team 7d21bf9). 이 폴더는 수정하지 않았다 |
| 공통 참조 모델·봉투·Problem | platform-common `common-contracts` **1.0.0** = `origin/main` d59dc34 (PR #4 병합, head 59a5204와 내용 동일) |
| user 구현 기준 | user-service `origin/main` 7534006, 프로필 이벤트는 PR #5 head 06dfade(병합 커밋 `1ea3c23`)의 발행 형식 |

## 구성

| 경로 | 내용 |
|---|---|
| `user-service/openapi/user-service.openapi.yaml` | 0.2.1-draft. 프로필 `imageUrl`을 루트 상대 경로로 정정. 기존 `/profiles/me` 유지 + 공개 범위 설정, 타인 조회, 검색, 이미지 API(구현 이관) |
| `user-service/events/` | `user.profile.created.v1`(PR #5 형식으로 재정의), `user.profile.updated.v1` |
| `social-service/openapi/social-service.openapi.yaml` | 0.1.0-draft. Relationship·Group·Invitation(가입 신청 포함), 추천서 예약 스키마. Group·Invitation 부분은 D-V41-07에 따라 superseded 예정(본문 무변경) |
| `social-service/events/` | `social.relationship.events` 5종, `social.group.events` 5종(superseded 예정, D-V41-07) |
| `content-service/openapi/content-service.openapi.yaml` | 0.1.0-draft. 카테고리·태그·카탈로그·검색·외부 식별자·상하위·검수·공개 설정 |
| `content-service/events/` | `content.catalog.events` 4종 |
| `platform-common/schemas/` | T-A 1.0.0 스키마 5종 사본(검사로 일치 확인) + 봉투 1.1.0 **제안** |
| `platform-common/openapi/common-components.yaml` | v0.1.0-draft 공통 컴포넌트 사본(그대로) |
| `platform-common/examples/` | 봉투 1.0.0이 E1 이벤트를 거부함 / 1.1.0 제안이 받아들임을 보이는 예시 |
| `auth-service/scopes.yaml` | v0.1.0-draft scope 카탈로그 + E1 audience·scope(제안) |
| `tools/check-e1.mjs` | T-0 검증기가 보지 않는 보조 검사(T-A 일치, user 호환, scope 보존, 결정 참조, Q-04·Q-05 값) |
| [DECISIONS_PENDING](DECISIONS_PENDING.md) | 확정 반영(Q-04·Q-05), 후속 계약 반영(Q-07·Q-08·Q-09), 확정(Q-37), 부분 확정(D-B16), 해소(E1-D01), 미결(D-B12·E1-D02~08, Q-09 외부 API 제공자) |
| [COMPATIBILITY](COMPATIBILITY.md) | 기존 user API·이벤트 호환성, created.v1 재정의와 버전 처리 |
| [TRACEABILITY](TRACEABILITY.md) | v3 §6.2~§6.4 항목별 대응표 |
| [PLATFORM_COMMON_CHANGES](PLATFORM_COMMON_CHANGES.md) | 봉투 source·type 허용 범위 확장 요청(platform-common 미수정) |
| [VERIFICATION](VERIFICATION.md) | 검증 명령과 결과 |

## 첫 구현 단위 후속 명문화 (2026-12-11)

content-service PR #1(Category, 병합 `ae7a92d`)과 social-service PR #1(팔로우, 병합 `70eaf33`)에서 나온 계약 차이를 반영했다. 병합된 구현과 같은 동작만 적었다. 스키마 형태와 기존 응답 코드는 바꾸지 않았고 설명과 결정 참조만 보탰다.

### Category 정책

| 항목 | 규칙 | 계약 위치 |
|---|---|---|
| 상위 오류 | `parentKey`의 카테고리가 없으면 400 `VALIDATION_FAILED`(pointer `/parentKey`, code `NOT_FOUND`), 비활성이면 같은 400에 code `INACTIVE` | content OpenAPI `createCategory`·`updateCategory` |
| 비활성 상위 | 비활성 상위에는 새로 연결할 수 없다. 이미 연결된 하위는 유지한다. 같은 상위를 다시 지정하는 PATCH와 이름·사용 여부 변경은 허용한다. 판정은 직계 상위만 보며 조상의 비활성은 하위로 전파하지 않는다 | `updateCategory`, `Category.active` |
| 순환 | 카테고리 상하위 순환도 409 `CONTENT_PARENT_CYCLE`이다(아래 오류 코드 표) | `updateCategory` |
| 없는 key | 404 `RESOURCE_NOT_FOUND`. 경로 key가 `CategoryKey` 형식에 맞지 않아도 400으로 나누지 않고 같은 404를 반환한다 | `updateCategory` |
| `names` PATCH | 언어별 추가·교체만 한다. 요청에 없는 언어는 유지한다. 언어 삭제는 지원하지 않는다 | `updateCategory`, `CategoryPatch.names` |
| 권한 | 관리 API(POST·PATCH)는 사용자 토큰, `content.category:manage`, MFA(`amr`)가 모두 필요하다. D-B16 부분 확정(2026-12-11)에 따라 auth-service는 `ADMIN` 역할을 보유하고 이번 인증에서 MFA를 완료했으며 DB의 `administrator` 값을 재조회한 결과가 `true`일 때만 이 scope를 발급한다. 하나라도 충족하지 않으면 이 scope를 제외한 토큰을 발급한다. | `createCategory`·`updateCategory` |
| 목록 | `key` 오름차순. 비활성 카테고리도 포함한다. `parentKey`가 없으면 전체 평면 목록, 있으면 직속 하위만 반환한다 | `listCategories` |
| 이벤트 | `content.category.*`는 이 버전에 추가하지 않는다. 카테고리 변경은 이벤트를 남기지 않는다. 도입 여부는 E1-D08(미정) | [DECISIONS_PENDING](DECISIONS_PENDING.md#3-e1-계약-작성-중-드러난-새-미확정-항목-e1-d) |

**경로 key 형식 오류를 404로 둔 이유.** 형식에 맞지 않는 key로는 카테고리를 만들 수 없으므로 그 경로의 리소스는 항상 없다. 그래서 "리소스 없음"이 사실과 맞는다. 병합된 content-service 구현이 이미 404를 반환하므로 계약을 구현에 맞추면 소비자가 새로 분기할 일이 없다. 400과 404를 나누면 클라이언트가 같은 "없음" 상황을 두 갈래로 처리해야 하는데, 얻는 정보는 형식 검사 결과뿐이다. 본문 입력(`parentKey` 등)의 형식 오류는 그대로 400 `VALIDATION_FAILED`다.

### Social 관계 규칙

| 항목 | 규칙 | 계약 위치 |
|---|---|---|
| 차단에 따른 관계 해제 알림 | 차단 때문에 해제된 관계의 `social.relationship.follow-deleted.v1`(reason `BLOCKED`)로는 어느 쪽 사용자에게도 알림을 보내지 않는다. notification-service 등 소비자는 이 이벤트를 알림 없이 건너뛴다. 근거는 D-V41-16(차단 사실 비통지)이다 | follow-deleted·block-created 스키마 `description`, follow-deleted `x-consumers` |
| `followApproval` 기본값 | 값은 `PUBLIC`(즉시 팔로우)·`PRIVATE`(요청·승인)이다(D-V41-11). 설정한 적 없는 계정의 기본값은 `PUBLIC`이다(D-V41-23) | social OpenAPI `SocialSettings`, `getMySocialSettings`·`updateMySocialSettings` |
| 비공개 → 공개 전환 시 대기 요청 | 기존 요청은 대기 상태를 유지한다. 계정 주인이 직접 승인하거나 거절한다(Q-37, D-V41-24) | `updateMySocialSettings` |

## 이벤트 일반 규칙

[platform-common 1.1.0 공통 이벤트 봉투](platform-common/schemas/cloudevent-envelope-1.1.0-proposed.schema.json)를 참조하는 E1 social·content outbox의 전달 규칙은 [D-V41-25](../../../docs/common-platfom/DECISIONS.md#v41-결정-2026-12-01)를 따른다.

- 전달 수준은 **at-least-once**이며, 같은 파티션 키 안에서 각 이벤트의 **최초 발행 순서**를 보장한다.
- 리스가 다른 워커로 넘어간 뒤 이전 워커의 Kafka 전송이 늦게 완료되면 이미 발행된 이벤트가 같은 CloudEvent `id`로 다시 도착할 수 있다. 이 중복은 이후 이벤트보다 늦게 도착할 수 있다.
- 모든 소비자는 CloudEvent `id`로 중복을 걸러낸다. 상태 변경 이벤트는 엔터티에 마지막으로 적용한 `version`(또는 기존 계약에서 정한 순번) 이하의 값을 폐기한다. 더 큰 값만 적용하고 상태·마지막 적용 버전·Inbox를 원자적으로 기록한 뒤 오프셋을 확정한다. 삭제 이후에도 마지막 버전을 보존한다. 저장된 버전이 없으면 0으로 간주하며 첫 수신 버전이 1이면 일반 규칙대로 적용한다. 첫 수신 버전이 1보다 크면 선행 이벤트 누락 여부를 확인한다. 이벤트만으로 조회 상태를 구성할 수 있으면 적용하고, 선행 상태가 필요하면 적용을 보류하고 권위 원본에서 상태와 버전을 대사한다. 선행 상태가 필요한 부분 변경에서 누락이 의심되면 적용을 보류하고 권위 원본과 대사한다.
- 독립 발생 사실 이벤트는 상태 갱신에 사용하지 않는 조건으로 `id` 중복 제거만 적용한다. 대상은 `social.group.created.v1` 1종이다. 조회 모델은 해당 기록이 없을 때만 한 번 삽입할 수 있고, 기존 기록을 덮어쓸 수 없다. 재전송·재생에 걸쳐 중복 키를 유지하며 기록 또는 외부 효과에 같은 멱등 키를 사용한다.
- [E1-D09](DECISIONS_PENDING.md#1-확정-결정--값을-계약에-반영함)의 상태 변경 12종(content 3종, social 9종)은 v2에서 `data.version`을 필수로 값 1 이상의 정수로 보낸다. 생산자는 상태 변경, 엔터티별 버전 증가 및 outbox 삽입을 같은 트랜잭션에서 저장한다. 생산자는 삭제 또는 종료 후에도 엔터티별 마지막 버전을 보존한다. 같은 키(예: `relationshipId`, 구성원의 `groupId` + `userId`)로 재생성하면 버전을 1로 초기화하지 않고 보존한 버전에서 이어서 증가시킨다. 재전송은 기존 `id`와 버전을 유지한다. 순번 없는 v1은 타임스탬프나 Kafka 오프셋에서 버전을 추정해 상태에 적용하지 않는다.
- Kafka 트랜잭션 fencing은 도입하지 않는다.

### v1에서 v2로 전환하는 방안 (제안)

소비자의 v2 지원 및 권위 원본의 상태·버전 기준점 준비를 먼저 끝낸 뒤 생산자를 전환한다. 모든 소비자를 같은 시점에 전환할 수 있으면 v2 단독 발행을 검토한다. 기존 v1 소비자를 유지해야 하면 제한된 이행 기간에 같은 변경에서 두 버전을 발행하는 방안을 검토한다. 이 기간에는 두 표현을 같은 조회 모델이나 부수 효과에 함께 적용하지 않도록 소비 경로를 분리한다. 전환 시점과 병행 발행 여부는 서비스 구현에서 결정한다.

## 이벤트 type 이름 (EVENT_CONTRACT_PLAN §5 후보와의 차이)

T-0 검증기는 type이 Topic 접두어(`<topic>`에서 `.events`를 뺀 값)로 시작해야 한다고 검사한다. Topic 이름은 ROADMAP 계약 인계점이라 그대로 두고 type을 맞췄다.

| Topic | §5 후보 | 이 계약 |
|---|---|---|
| `user.profile.events` | `user.profile.created.v1`, `user.profile.updated.v1` | 같음 |
| `social.relationship.events` | `social.follow.created.v1`, `social.follow.deleted.v1`, `social.follow.requested.v1`, `social.block.created.v1` | `social.relationship.follow-created.v1`, `…follow-deleted.v1`, `…follow-requested.v1`, `…block-created.v1`, **추가** `…block-deleted.v1`(user 공개 범위 조회 모델이 차단 해제를 알아야 함) |
| `social.group.events` | `social.group.created.v1`, `…member-joined.v1`, `…member-left.v1`, `…role-changed.v1` | 같음 + **추가** `social.group.invitation-created.v1`(그룹 명의 초대의 실제 실행자 기록), `social.group.invitation-created.v2`(`invitationId`별 버전 추가). Topic 전체 superseded 예정(D-V41-07, community.* 로 이전) |
| `content.catalog.events` | `content.item.registered.v1`, `content.item.approved.v1`, `content.item.updated.v1` | `content.catalog.item-registered.v1`, `…item-approved.v1`, `…item-updated.v1` + **추가** `…item-rejected.v1`(검수 상태 전이) |

`EVENT_CONTRACT_PLAN.md` §5 표의 갱신은 이 계약 승인 후 별도 문서 PR로 한다.

## 오류 코드 (신규)

| 서비스 | code | 상태 |
|---|---|---|
| user | `USER_NICKNAME_CHANGE_TOO_SOON` (+ Problem 확장 `nicknameChangeAvailableAt`) | 409 |
| social | `SOCIAL_SELF_RELATION_NOT_ALLOWED` | 400 |
| social | `SOCIAL_USER_NOT_FOUND`, `SOCIAL_FOLLOW_REQUEST_NOT_FOUND`, `SOCIAL_GROUP_NOT_FOUND`, `SOCIAL_GROUP_MEMBERSHIP_NOT_FOUND` | 404 |
| social | `SOCIAL_GROUP_PERMISSION_DENIED` | 403 |
| social | `SOCIAL_RELATIONSHIP_BLOCKED`, `SOCIAL_GROUP_FULL`, `SOCIAL_GROUP_ALREADY_MEMBER`, `SOCIAL_GROUP_JOIN_NOT_ALLOWED`, `SOCIAL_GROUP_LAST_MANAGER`, `SOCIAL_INVITATION_NOT_PENDING` | 409 |
| content | `CONTENT_NOT_FOUND` | 404 |
| content | `CONTENT_CATEGORY_KEY_EXISTS`, `CONTENT_PARENT_CYCLE`, `CONTENT_EXTERNAL_ID_EXISTS`, `CONTENT_REVIEW_NOT_PENDING` | 409 |

`CONTENT_PARENT_CYCLE`은 콘텐츠 상하위(`parentId`)와 카테고리 상하위(`parentKey`) 순환에 모두 쓴다. 존재하지 않는 카테고리 key는 공통 code `RESOURCE_NOT_FOUND`(404)로 응답한다.

## 이식 시 주의

- 이벤트 스키마는 봉투·PrincipalRef를 `$id`(URN)로 참조한다. user는 `…:cloudevent-envelope:1.0.0`, social·content는 `…:cloudevent-envelope:1.1.0`(platform-common 릴리스 전까지 제안 사본)이다.
- OpenAPI는 자체 완결이다. 공통 컴포넌트는 `common-components.yaml` 복사본이고, PrincipalRef·ResourceRef는 `x-schema-id`가 붙은 T-A 사본이다(드리프트는 검증기·보조 검사가 FAIL로 잡는다).
- 예시의 `Q07_*`·`Q08_*` 값은 미확정 정책 자리의 픽스처다. 정책 값이 아니다.
- `user.profile.created.v1`은 v0.1.0-draft와 `$id`가 같다. 같은 `$id`를 가진 두 버전의 스키마를 동일 레지스트리에 동시에 등록하는 것은 금지한다(COMPATIBILITY §4).

## 검증

```
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml-dist-path>
node tools/check-e1.mjs . --draft ../v0.1.0-draft --platform-common <common-contracts schemas 폴더> --yaml <yaml-dist-path>
```

결과는 [VERIFICATION.md](VERIFICATION.md).
