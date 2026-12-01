# 결정 반영·예약 목록 (E1 계약 초안 e1-v0.1.0)

기준: `docs/common-platfom/DECISIONS.md`(2026-11-30), `v0.1.0-draft/DECISIONS_PENDING.md`.
`tools/check-e1.mjs`는 계약 파일의 `x-pending-decision`·`x-decision` 값이 모두 아래 표의 첫 열에 있는지 검사한다.

## 1. 확정 결정 — 값을 계약에 반영함

| ID | 확정 내용 (DECISIONS) | 계약 반영 위치 |
|---|---|---|
| Q-04 | 닉네임·이미지·자기소개·레벨은 로그인 사용자에게 기본 공개. 항목별 PUBLIC·FOLLOWERS·PRIVATE, 검색 노출 끄기, 비로그인 노출 없음 | user OpenAPI `Visibility`(3단계), `ProfileFieldVisibility`(4항목), `ProfilePrivacy.searchable`, `GET/PATCH /profiles/me/privacy`, `getPublicProfile`·`searchProfiles`·`getProfileImage`의 노출 규칙과 로그인 필수 security |
| Q-05 | 2~20자, 한글·영문·숫자·밑줄, 중복 허용, 30일에 한 번 변경 | user OpenAPI `Nickname`(ProfilePatch.nickname), `updateMyProfile` 409 `USER_NICKNAME_CHANGE_TOO_SOON`, `searchProfiles` 결과 구분(`userId`) |

## 2. 미확정 사용자 결정 — 값 없이 구조만 예약함 (ROADMAP T-C AC 3)

| ID | 결정할 것 | 예약한 구조 (값 없음) | 확정 시 할 일 |
|---|---|---|---|
| Q-07 | 팔로우 정책: 즉시 팔로우/요청·승인 기준, 차단 효과(재팔로우·조회·검색 제한, 차단 사실 노출), 뮤트가 숨기는 범위 | social `SocialSettings.followApproval`(PolicyKey, enum 없음), `followUser`의 ACTIVE/REQUESTED 분기, `blockUser`·`muteUser` 설명, `social.relationship.follow-requested.v1`·`block-created.v1`, user `getPublicProfile`·`searchProfiles`의 차단 관계 처리 | PolicyKey를 enum으로 좁힌다(응답 enum 추가는 하위 호환). 차단 효과를 user·social 계약 테스트로 고정 |
| Q-08 | 그룹 기본 역할·권한, 가입 방식, 인원 상한 | social `GroupRoleKey`·`Group.joinPolicy`(PolicyKey), `Group.memberLimit`(null 허용), 역할 권한이 필요한 operation 전부(`updateGroup`, `changeGroupMemberRole`, `removeGroupMember`, `createJoinRequest`, `approveJoinRequest`, `createGroupInvitation`, 목록 조회), `ActorContext.authority.role`, `social.group.*` 이벤트의 role·joinPolicy | 역할·가입 방식 enum 확정, operation별 권한 표 추가, `getGroupMembership`에 권한 목록 추가 |
| Q-09 | 콘텐츠 등록 권한·검수 필요 여부, 외부 API 제공자 **[비용 가능]** | content `registerContent`의 결과 `reviewStatus`(PENDING 또는 APPROVED), `updateContent` 권한·재검수, `ExternalProviderKey`(enum 없음), `ReviewDecision.reasonCode`, `content.catalog.*` 이벤트 | 등록 scope 허용 대상, 검수 상태 전이 추가(반려 후 재신청 등), 제공자 목록. 외부 API 호출은 비용 확인 후 별도 계약 |
| D-B12 | (Q-04 밖 잔여) 대표 배지 등 네 항목 외 프로필 필드의 타인 노출 | user `PublicProfile.representativeBadgeId` — 확정 전 생산자는 내보내지 않음 | 노출 규칙 확정 후 `ProfileFieldVisibility`에 항목 추가 여부 결정 |
| D-B16 | 관리자 권한 매트릭스 | `content.review:manage`, `content.category:manage` admin scope(역할 매핑 없음) | AUTH_INTERFACE §6 표와 함께 확정 |

## 3. E1 계약 작성 중 드러난 새 미확정 항목 (E1-D)

추천안을 적지 않는다. 확정 전에는 아래 "확정 전 동작"만 계약에 둔다.

| ID | 항목 | 왜 필요한가 | 확정 전 동작 (계약) |
|---|---|---|---|
| E1-D01 | 자동 생성 초기 닉네임과 Q-05의 불일치 | 구현(user-service)은 `<prefix><UUID>`(36자 이상, 하이픈 포함)로 초기 닉네임을 만든다. Q-05(2~20자, 하이픈 불허)를 어긴다. 기존 프로필 이행 방법과 새 생성 형식을 정해야 한다(D-C04 "형식은 D-B15 따름") | 응답 `Profile.nickname`은 1~64자 기술 상한 유지. 프로필 이벤트는 닉네임 필드를 두지 않는다. 사용자가 PATCH로 바꾸는 값에만 Q-05 적용 |
| E1-D02 | 닉네임 30일 제한의 기산점 | 자동 생성 닉네임에서 처음 바꿀 때도 30일 제한을 적용하는지, 기산점이 생성 시각인지 마지막 사용자 변경 시각인지 | "직전 사용자 변경 시각부터 30일"로 서술하고 첫 변경 처리는 미정 |
| E1-D03 | 다른 사용자의 팔로워·팔로잉 목록 공개 범위 | v3 §6.3 "팔로워 및 팔로잉 목록"이 타인 목록 조회를 포함하는지, 포함하면 공개 범위 | 내 목록(`/me/following`, `/me/followers`)만 정의 |
| E1-D04 | 그룹 초대 만료 기간 | 오래된 PENDING 초대 처리 | `Invitation.expiresAt`·이벤트 `expiresAt` 필드만 두고 null |
| E1-D05 | 태그 생성 권한·정규화 규칙 | 대소문자·공백·동의어 처리, 자유 생성 허용 여부 | 1~50자 기술 형식만, 자동완성은 조회 가능한 콘텐츠에 붙은 값만 |
| E1-D06 | Q-05 "한글"의 범위 | 완성형 음절만인지, 자모 단독도 허용하는지 | 완성형(가-힣)만 허용으로 해석. 확인 필요 |
| E1-D07 | 그룹 공개 여부와 그룹 검색(발견) | 비멤버가 그룹을 보고 가입 신청하려면 그룹을 찾을 수 있어야 한다 | 그룹 조회는 멤버만, 검색 경로 없음 |

## 4. 이 초안의 기술 선택 (리뷰에서 승인·변경)

| 선택 | 내용 | 대안 |
|---|---|---|
| 프로필 이벤트 형식 | user-service PR #5(06dfade)의 실제 발행 형식을 계약으로 삼는다. data = `userId` + `createdAt`/`updatedAt`. 프로필 내용은 API 조회 | 초안처럼 닉네임·로케일 포함(개인정보 비포함 설계와 충돌) |
| 공개 범위 판정 데이터 | user-service가 `social.relationship.events`(follow-created·deleted, block-*)로 팔로워 조회 모델을 만든다 | 조회마다 social 동기 호출(결합·지연 전파) |
| 미확정 값의 자리 | `PolicyKey` 문자열 패턴(`^[A-Z][A-Z0-9_]{1,39}$`)으로 두고, 확정 후 enum으로 좁힌다 | 필드 자체를 두지 않음(확정 후 필드 추가) |
| 그룹 명의 행위 기록 | `ActorContext{principal, executedBy(USER), authority{groupId, role}}`, principal GROUP이면 authority 필수 | 실행자만 기록 |
| 관계 이벤트 집계 | 같은 사용자 쌍은 relationshipId·blockId를 재사용해 한 파티션으로 순서 보장 | 매번 새 ID |
| 이벤트 type 이름 | `EVENT_CONTRACT_PLAN` §5 후보를 T-0 검증기 규칙(type은 Topic 접두어로 시작)에 맞춰 조정(README 표) | Topic 이름을 바꾼다(ROADMAP 계약 인계점과 충돌) |
