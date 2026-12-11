# 결정 반영·예약 목록 (E1 계약 초안 e1-v0.1.0)

기준: `docs/common-platfom/DECISIONS.md`(2026-12-11), `v0.1.0-draft/DECISIONS_PENDING.md`.
`tools/check-e1.mjs`는 계약 파일의 `x-pending-decision`·`x-decision` 값이 모두 아래 표의 첫 열에 있는지 검사한다.

## 1. 확정 결정 — 값을 계약에 반영함

| ID | 확정 내용 (DECISIONS) | 계약 반영 위치 |
|---|---|---|
| Q-04 | 닉네임·이미지·자기소개·레벨은 로그인 사용자에게 기본 공개. 항목별 PUBLIC·FOLLOWERS·PRIVATE, 검색 노출 끄기, 비로그인 노출 없음 | user OpenAPI `Visibility`(3단계), `ProfileFieldVisibility`(4항목), `ProfilePrivacy.searchable`, `GET/PATCH /profiles/me/privacy`, `getPublicProfile`·`searchProfiles`·`getProfileImage`의 노출 규칙과 로그인 필수 security |
| Q-05 | 2~20자, 한글·영문·숫자·밑줄, 중복 허용, 30일에 한 번 변경 | user OpenAPI `Nickname`(ProfilePatch.nickname), `updateMyProfile` 409 `USER_NICKNAME_CHANGE_TOO_SOON`, `searchProfiles` 결과 구분(`userId`) |
| Q-37 | 사용자가 2026-12-11에 유지로 결정했다(D-V41-24). `followApproval`을 `PRIVATE`에서 `PUBLIC`으로 바꿔도 기존 대기 요청은 대기 상태로 유지되며 계정 주인이 직접 승인하거나 거절한다 | social OpenAPI의 `updateMySocialSettings`와 `SocialSettings.followApproval` 설명 |

## 2. 정책 확정 — 후속 계약 반영 (2026-12-10)

| ID | 확정 정책 | 계약 반영 |
|---|---|---|
| Q-07 | 공개 계정은 즉시 팔로우, 비공개 계정은 요청·승인(D-V41-11). 차단은 양방향 관계 해제, 상호 재팔로우·프로필 조회·검색 금지(재팔로우·조회·검색 금지는 Engineering Manager 해석), 상대 통지 없음. 뮤트는 피드에서만 숨김(D-V41-16). `followApproval` 기본값은 `PUBLIC`(D-V41-23) | 이 버전은 `PolicyKey`와 관련 동작을 예약한다. 2026-12-11에 `followApproval` 값(`PUBLIC`·`PRIVATE`)과 기본값, reason `BLOCKED` 관계 해제 이벤트의 알림 금지를 설명에 명시했다([README](README.md#social-관계-규칙)). enum 축소와 나머지 동작은 후속 Social·User 계약과 테스트에 반영한다 |
| Q-08 | Community SpaceRole은 OWNER·ADMIN·MEMBER. 공간별 자유 가입·신청 승인·초대 전용, 설정 가능한 인원 상한(D-V41-17) | #11 그룹 계약과 대응한다. 후속 반영 위치는 [Community 결정 목록](../community-v0.1.0/DECISIONS_PENDING.md)이다 |
| Q-09 | 사용자 등록 후 관리자 검수를 거쳐 공개한다. 외부 API 식별자만 저장하며 호출하지 않는다. 제공자 선택은 비용 확인 후 별도 결정한다(D-V41-18) | 후속 Content 계약에 등록·검수·공개 흐름과 식별자 저장 정책을 반영한다 |

### 2.1 미확정 사용자 결정 — 값 없이 구조만 예약함

| ID | 결정할 것 | 예약한 구조 (값 없음) | 확정 시 할 일 |
|---|---|---|---|
| D-B12 | (Q-04 밖 잔여) 대표 배지 등 네 항목 외 프로필 필드의 타인 노출 | user `PublicProfile.representativeBadgeId` — 확정 전 생산자는 내보내지 않음 | 노출 규칙 확정 후 `ProfileFieldVisibility`에 항목 추가 여부 결정 |
| D-B16 | 관리자 권한 매트릭스 | `content.review:manage`, `content.category:manage` admin scope(역할 매핑 없음). Category 관리 API는 사용자 토큰 + scope + MFA를 요구한다(2026-12-11 명시). 역할 매핑은 **미결** | AUTH_INTERFACE §6 표와 함께 확정 |

## 3. E1 계약 작성 중 드러난 새 미확정 항목 (E1-D)

확정 전에는 아래 "확정 전 동작"을 계약에 둔다. E1-D09의 선택지와 추천안은 표 아래에 적었다.

| ID | 항목 | 왜 필요한가 | 확정 전 동작 (계약) |
|---|---|---|---|
| E1-D01 | 자동 생성 초기 닉네임과 Q-05의 불일치 | 구현(user-service)은 `<prefix><UUID>`(36자 이상, 하이픈 포함)로 초기 닉네임을 만든다. Q-05(2~20자, 하이픈 불허)를 어긴다. 기존 프로필 이행 방법과 새 생성 형식을 정해야 한다(D-C04 "형식은 D-B15 따름") | 응답 `Profile.nickname`은 1~64자 기술 상한 유지. 프로필 이벤트는 닉네임 필드를 두지 않는다. 사용자가 PATCH로 바꾸는 값에만 Q-05 적용 |
| E1-D02 | 닉네임 30일 제한의 기산점 | 자동 생성 닉네임에서 처음 바꿀 때도 30일 제한을 적용하는지, 기산점이 생성 시각인지 마지막 사용자 변경 시각인지 | "직전 사용자 변경 시각부터 30일"로 서술하고 첫 변경 처리는 미정 |
| E1-D03 | 다른 사용자의 팔로워·팔로잉 목록 공개 범위 | v3 §6.3 "팔로워 및 팔로잉 목록"이 타인 목록 조회를 포함하는지, 포함하면 공개 범위 | 내 목록(`/me/following`, `/me/followers`)만 정의 |
| E1-D04 | 그룹 초대 만료 기간 | 오래된 PENDING 초대 처리 | `Invitation.expiresAt`·이벤트 `expiresAt` 필드만 두고 null |
| E1-D05 | 태그 생성 권한·정규화 규칙 | 대소문자·공백·동의어 처리, 자유 생성 허용 여부 | 1~50자 기술 형식만, 자동완성은 조회 가능한 콘텐츠에 붙은 값만 |
| E1-D06 | Q-05 "한글"의 범위 | 완성형 음절만인지, 자모 단독도 허용하는지 | 완성형(가-힣)만 허용으로 해석. 확인 필요 |
| E1-D07 | 그룹 공개 여부와 그룹 검색(발견) | 비멤버가 그룹을 보고 가입 신청하려면 그룹을 찾을 수 있어야 한다 | 그룹 조회는 멤버만, 검색 경로 없음 |
| E1-D08 | 카테고리 이벤트(`content.category.*`) 도입 여부 | 카테고리 추가·변경을 다른 서비스가 알아야 하는지 아직 소비자가 없다. infrastructure draft topic에도 item 4종만 있다(content-service PR #1 "계약 대비 차이" 1) | 카테고리 변경은 이벤트를 남기지 않는다. 도입하려면 별도 계약 PR로 type·스키마·topic을 추가한다 |
| E1-D09 | D-V41-25 대상 이벤트의 version 또는 순번 | 14개 중 13개에 `version`이나 순번 필드가 없다. content의 `item-registered`, `item-approved`, `item-rejected`와 social 관계 이벤트 5개, social 그룹 이벤트 5개가 해당한다 | 결정 전까지 해당 13개 이벤트의 소비자를 구현하지 않는다 |

### E1-D09 선택지

- **A (추천안).** 소비자 구현 전에 대상 13개 이벤트의 다음 스키마 버전에 `version` 또는 `sequence` 필드를 추가한다.
- **B (기각).** CloudEvent `id` 중복 제거만 하는 임시 규칙을 둔다. 워커 정지나 브로커 장애가 발생하면 늦은 중복의 도착 시간에 상한이 없어, 유한한 Inbox `id` 보존 기간을 정해도 중복 처리를 막을 수 없다.

참고로 현재 설정은 리스 120초, 전송 한도 85초, `max.block.ms` 5초, `delivery.timeout.ms` 10초다. 정상 경로의 최대값은 약 220초이며 워커 정지나 브로커 장애 시에는 상한이 없다.

## 4. 이 초안의 기술 선택 (리뷰에서 승인·변경)

| 선택 | 내용 | 대안 |
|---|---|---|
| 프로필 이벤트 형식 | user-service PR #5(06dfade)의 실제 발행 형식을 계약으로 삼는다. data = `userId` + `createdAt`/`updatedAt`. 프로필 내용은 API 조회 | 초안처럼 닉네임·로케일 포함(개인정보 비포함 설계와 충돌) |
| 공개 범위 판정 데이터 | user-service가 `social.relationship.events`(follow-created·deleted, block-*)로 팔로워 조회 모델을 만든다 | 조회마다 social 동기 호출(결합·지연 전파) |
| 미확정 값의 자리 | `PolicyKey` 문자열 패턴(`^[A-Z][A-Z0-9_]{1,39}$`)으로 두고, 확정 후 enum으로 좁힌다 | 필드 자체를 두지 않음(확정 후 필드 추가) |
| 그룹 명의 행위 기록 | `ActorContext{principal, executedBy(USER), authority{groupId, role}}`, principal GROUP이면 authority 필수 | 실행자만 기록 |
| 관계 이벤트 집계 | 같은 팔로워→대상 쌍은 relationshipId를 재사용해 같은 파티션 키 안에서 최초 발행 순서를 보장한다. 같은 CloudEvent `id`의 중복은 늦게 도착할 수 있다(D-V41-25). blockId는 차단 하나의 식별자로, 차단 중 재요청은 기존 값을 돌려주고 해제 후 재차단은 새 값을 쓴다(재차단 이벤트는 다른 파티션일 수 있음, social-service PR #1 구현) | 매번 새 ID |
| 이벤트 type 이름 | `EVENT_CONTRACT_PLAN` §5 후보를 T-0 검증기 규칙(type은 Topic 접두어로 시작)에 맞춰 조정(README 표) | Topic 이름을 바꾼다(ROADMAP 계약 인계점과 충돌) |
