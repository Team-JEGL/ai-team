# 대응표 — V4.1 §5 항목별, #11 social 그룹 계약 (ROADMAP 7.3 B-3 AC 2·3)

원문: `docs/common-platfom/PLATFORM_REQUIREMENTS.md` "V4.1 기능 요구" §5, `contracts/common-platform/e1-v0.1.0/social-service/`(ai-team #11, 그룹 부분은 superseded 대상).
상태 값: **계약** = 경로·스키마·이벤트로 정의 / **예약** = 미결 정책 때문에 구조만 둠(`x-pending-decision`) / **요청** = platform-common 변경 요청 / **범위 밖** = 다른 Task가 정의.
2장의 대응은 `tools/check-community.mjs`(D)가 `x-supersedes`와 오류 코드·scope 표로 기계 검사한다.

## 1. V4.1 §5 항목별 대응

### 1.1 공통 CommunitySpace와 구성 요소

| V4.1 §5 항목 | 상태 | 계약 위치 |
|---|---|---|
| CommunitySpace `type` GLOBAL/CHANNEL/CREW/TEAM | 계약 | `SpaceType`, `CommunitySpace.type`, `space.created.v1.type` |
| `parentId` | 계약(하위 공간은 C1-P01 확정 전 보류) | `CommunitySpace.parentId` + allOf 계층 규칙, `listChildSpaces`, `space.created.v1`(TEAM 부모 없음 거부 예시). 부모가 GLOBAL이 아닌 공간은 flag `community.nested-spaces` OFF(409 `COMMUNITY_POLICY_PENDING`) |
| `rootChannelId` | 계약 | `CommunitySpace.rootChannelId`(CHANNEL은 자기 자신, GLOBAL 아래 CREW는 null), `AccessDecision.rootChannelId`, `space.status-changed.v1` |
| `ownerRef` | 계약 | `CommunitySpace.ownerRef`(PrincipalRef 1.0.0), 공통 공개 계약 `ownerRef` |
| `status` DRAFT/SCHEDULED/ACTIVE/CLOSED/ARCHIVED | 계약 | `SpaceStatus`(허용 전이 포함), `changeSpaceStatus`, `adminChangeSpaceStatus`, `space.status-changed.v1`(다시 열기 거부 예시) |
| `policyVersion` | 계약 | `CommunitySpace.policyVersion`, `SpacePolicy.policyVersion`, `Membership.policyVersion`, `policy.updated.v1`, 공통 공개 계약 `policyVersion` |
| Membership | 계약 | `Membership`(role·permissions·joinedVia·membershipVersion), `listMySpaces`, `listSpaceMembers`, `getSpaceMembership`, `removeSpaceMember`, `membership.member-joined.v1`·`member-left.v1` |
| SpaceRole | 계약(OWNER·ADMIN·MEMBER, D-V41-17) | `SpaceRoleKey`, `SpaceRole`, `listSpaceRoles`, `changeSpaceMemberRole`, `membership.role-changed.v1` |
| Permission | 계약(역할→권한 매핑 D-V41-93, ROLES.md) | `PermissionKey`(행동 15종, `SpaceRoleKey.x-role-permissions`), `Membership.permissions`, `AccessDecisionRequest.action` |
| SpacePolicy | 계약(joinPolicy·memberLimit 확정 D-V41-17, 나머지 값 예약 C1-P01·C1-P02·C1-P04) | `SpacePolicy`, `getSpacePolicy`, `updateSpacePolicy`, `policy.updated.v1` |
| ExternalBinding | 예약(C1-P03) | `ExternalBinding`, `listSpaceExternalBindings`(조회만, flag OFF) |
| ALL은 공용 활동 공간이며 전체 비공개 데이터 접근 권한 아님 | 계약 | OpenAPI 머리말, `listChildSpaces`(GLOBAL 하위는 내가 멤버인 공간만), `decideSpaceAccess`(GLOBAL만으로 다른 공간 ALLOW 없음), CT-05 |
| 다중 가입 허용 방향 | 계약 | `listMySpaces`(여러 공간 멤버십), 공간별 독립 `Membership` |
| 채널 직속 팀 및 상위 가입 규칙(상세 정책 후보) | 예약(C1-P01) | `SpacePolicy.parentMembershipRule`, `CommunitySpace` 계층 자리, flag `community.nested-spaces`(기본 OFF), 오류 `COMMUNITY_POLICY_PENDING`(확정 전)·`COMMUNITY_PARENT_NOT_ALLOWED`·`COMMUNITY_PARENT_MEMBERSHIP_REQUIRED`(결정 후). 확정 전 동작은 어느 답도 고르지 않는다(DECISIONS_PENDING 2.1, ACCESS_DECISION 3장) |

### 1.2 채널 개설·생명주기

| V4.1 §5 항목 | 상태 | 계약 위치 |
|---|---|---|
| 채널 개설: 권한 유저 | 계약(2차, D-V41-92. 권한 매핑 D-B16) | `requestSpaceOpening` method PERMISSION, flag `community.opening.channel`(기본 OFF). 1차는 GLOBAL 아래 CREW 개설만(로그인 사용자 누구나, 개설 수 상한 설정값, D-V41-93) |
| 채널 개설: 권한 아이템 보유 유저 | 계약(소모·양도 규칙 예약 C1-P05) | method ENTITLEMENT_ITEM, `entitlementItemRef`, OPENING_FLOW |
| 채널 개설: 승인된 AI 이벤트 | 예약(C1-P06, flag OFF) | method AI_EVENT, `aiEventRef`, scope `community.opening:system`(허용 클라이언트 없음) |
| 임시 채널 | 계약 | `CommunitySpace.temporary`·`scheduledEndAt`(temporary면 필수), `space.status-changed.v1` reason SCHEDULE_ENDED(SYSTEM) |
| 숨김 채널 | 예약(C1-P04) | `SpacePolicy.discoveryPolicy` |
| 초대형 채널 | 계약(인원 상한 설정값, D-V41-17) | `MemberLimit`(null = 공간별 상한 없음, 서버 최대값 설정), Cursor 페이지 |
| 유형·발견·가입 정책 분리 | 계약(값 예약) | `type`(공간), `discoveryPolicy`(발견, C1-P04), `joinPolicy`(가입, OPEN·APPROVAL_REQUIRED·INVITATION_ONLY, D-V41-17)를 서로 다른 필드로 둠 |
| DRAFT/SCHEDULED/ACTIVE/CLOSED/ARCHIVED 상태 | 계약 | 1.1 `status` 행 |
| 종료 시 진행 거래·퀘스트·일정 정리, 획득 보상 유지 | 계약(정리는 각 소유 서비스) | `space.status-changed.v1`(소비자: asset·commerce·adventure·schedule), `changeSpaceStatus` 설명, CT-16 |
| 기록은 접근·보존 정책 준수 | 예약(C1-P02) | `SpacePolicy.retentionPolicy`, `decideSpaceAccess` 판정 순서 3단계(종료·보관 공간 기록 DENY, 예외 없음), 공간 자체 정보만 현재 멤버에게(ACCESS_DECISION E5). 보존 기간·열람 범위·삭제 시점은 고르지 않음 |

### 1.3 개설권 흐름

| V4.1 §5 항목 | 상태 | 계약 위치 |
|---|---|---|
| Asset 예약 | 계약(Asset 인터페이스는 V41-A1) | `OpeningStatus.ASSET_RESERVED`, `SpaceOpening.assetReservationId`, OPENING_FLOW 3장 |
| Community 생성 대기 | 계약 | `OpeningStatus.SPACE_DRAFTED`, 공간 DRAFT, `space.created.v1`(DRAFT) |
| Asset 확정 | 계약 | `OpeningStatus.ASSET_CONFIRMED`, `AssetOutcome.CONFIRMED` |
| 활성화 | 계약 | `OpeningStatus.COMPLETED`, `space.status-changed.v1`(OPENING_COMPLETED), `space.opening-settled.v1` |
| 실패 시 예약 해제 | 계약 | `OpeningStatus.RELEASING`(해제 확인 대기, 비종결) → Asset 확인 후에만 `AssetOutcome.RELEASED`와 FAILED. 예약 결과 미확인은 `AssetOutcome.UNKNOWN`(예약 ID null). `NOT_RESERVED`는 `notReservedBasis`(RESERVE_REJECTED·RESERVATION_FENCED) 필수, 단순 조회 없음·시간 초과는 근거 아님. 차단 보장은 Asset 의존 계약(OPENING_FLOW 3장). `opening-settled.v1`(FAILED+CONFIRMED·UNKNOWN·근거 없는 NOT_RESERVED 거부), CT-23·CT-27~CT-29 |
| 실패 시 보상 처리 | 계약 | `OpeningStatus.COMPENSATING`(보상 확인 대기, 비종결) → Asset 확인 후에만 `AssetOutcome.COMPENSATED`와 FAILED, `OpeningFailureCode.OPENING_ABANDONED`, CT-24 |
| 동일 요청 재처리 안전 | 계약 | `Idempotency-Key` 필수, Asset 멱등 키 = `openingId`(예약)·예약 ID(확정·해제·보상), 결과 미확인 시 추정 없이 같은 키로 재시도, 409 `COMMUNITY_ENTITLEMENT_IN_USE`, CT-20·CT-23 |
| 개설 완료 후 소유권은 Community 관리 | 계약 | `CommunitySpace.ownerRef`, OPENING_FLOW 2장 "소유권 분리" |

### 1.4 Group 이전·공개 계약·접근 검증·기본값·Discord

| V4.1 §5 항목 | 상태 | 계약 위치 |
|---|---|---|
| 기존 Group 데이터·ID 계약 보존, Social → Community | 계약 | 2장 전체, `SpaceId` 파라미터(그룹 ID = 공간 ID), `SpaceRef` group 별칭 |
| 기존 데이터를 임의 GLOBAL로 공개하지 않음 | 계약 | 그룹 데이터 없음(MIGRATION_PLAN 5장). CREW·TEAM은 GLOBAL 멤버십이 아니며, 발견 정책 확정 전 비멤버 비노출 |
| 공개 가능한 리소스 공통 계약(ownerRef·homeSpaceRef·visibility·audienceScopeRef·policyVersion) | 배포됨(platform-common #6) | PLATFORM_COMMON_CHANGES 2장, `resource-publication-1.0.0` 배포본 사본 |
| PUBLIC은 지정 범위 내 공개, PRIVATE=SELF, 추가 대상 제한(교집합) | 배포됨 | 같은 스키마의 조합 규칙과 예시 |
| 채널 생성 데이터 기본 해당 채널, 하위 공간 데이터는 그 공간으로 좁힘 | 계약(기본 visibility·audience 값은 C1-P04) | `SpacePolicy.defaultPublication` 설명, `homeSpaceRef` 정의, `valid-channel-data-public-in-channel` |
| 공개 상한 임의 확대 금지, 별도 명시적 공유 정책 | 계약(외부 공유 C1-P04) | `updateSpacePolicy` 설명, CT-15 |
| 접근 검증(인증·차단/제한·현재 멤버십·원본 공간 상한·공개 상태·행동별 권한) | 계약 | `decideSpaceAccess` 판정 순서(판정 불가 → 공간 없음 → 상태 → 멤버십 → 권한, 앞 단계 DENY 우선), 승인된 노출 근거 E1~E7(ACCESS_DECISION). 리소스 공개 판정은 데이터 소유 서비스(공통 공개 계약). 차단은 social(Q-07). 초대·가입 승인의 차단 확인은 community(D-V41-94, ACCESS_DECISION 4장) |
| 데이터 소유 서비스에서 검사, BFF/UI 숨김으로 대체 금지 | 계약 | OpenAPI 머리말, CT-04 |
| 검색·추천·피드·첨부·캐시·알림·AI 컨텍스트·통계·외부 연동에도 같은 정책 | 계약 | CONTRACT_TESTS CT-05~CT-12 |
| 탈퇴·차단·권한 변경 즉시 또는 안전한 무효화 | 계약(계정 탈퇴 Q-14 보류) | `membershipVersion`·`policyVersion`, 이벤트 member-left·role-changed·policy.updated, CT-09·CT-13~CT-16·CT-22 |
| 불확실하면 거부 | 계약 | `AccessDecision` UNDETERMINED → DENY, 존재 숨김 404, 각 "확정 전 동작" |
| 기본값 제안(닉네임 등 GLOBAL, 포인트 등 SELF …) | 범위 밖(각 데이터 소유 서비스) · 공간 생성 데이터 기본값은 예약(C1-P04) | 공통 공개 계약은 기본값을 두지 않는다 |
| 공개 설정과 AI 개인화 동의는 별개 | 범위 밖(ai-agent V41-AI1) | 공통 공개 계약에 동의 필드를 넣지 않음 |
| 정답·숨은 아이템 속성·내부 보안 정보는 공개 설정 대상 아님 | 범위 밖(activity·asset) | — |
| Discord Guild 연동 후속, Channel↔Guild, Crew/Team↔Role/Category/Channel 매핑 | 예약(C1-P03) | `ExternalBinding.externalKind`(GUILD·ROLE·CATEGORY·CHANNEL) |
| 계정 연결·역할 동기화·오류·철회 처리 | 예약(C1-P03) | `ExternalBinding.status`(PENDING·ACTIVE·ERROR·REVOKED)·`lastErrorCode`·`syncPolicy` |
| 비공개 정보 자동 전송 금지 | 계약 | `ExternalBinding` 설명, CT-12 |
| 실제 API 및 권한 계약 검토 필요 | 범위 밖 | 등록·동기화 API는 C1-P03 확정과 Discord API 검토 후 |

## 2. #11 social 그룹 계약 대응 (100%, superseded → community)

### 2.1 operation (18개)

| #11 social operation | 경로(#11) | community operation | 비고 |
|---|---|---|---|
| `createGroup` | POST /groups | `requestSpaceOpening` | type CREW·method PERMISSION. 초기 joinPolicy·memberLimit은 `initialPolicy` |
| `listMyGroups` | GET /me/groups | `listMySpaces` | type 필터 추가 |
| `getGroup` | GET /groups/{groupId} | `getSpace` | 비멤버 404 유지(E1-D07 → C1-P04) |
| `updateGroup` | PATCH /groups/{groupId} | `updateSpace` + `updateSpacePolicy` | 이름·설명과 정책(가입 방식·상한) 분리 |
| `listGroupMembers` | GET /groups/{groupId}/members | `listSpaceMembers` | |
| `getGroupMembership` | GET /groups/{groupId}/members/{userId} | `getSpaceMembership` | 서비스 scope `community.membership:read`. 권한 목록·버전 추가 |
| `changeGroupMemberRole` | PATCH …/members/{userId} | `changeSpaceMemberRole` | |
| `removeGroupMember` | DELETE …/members/{userId} | `removeSpaceMember` | LEFT·REMOVED 유지 |
| `createJoinRequest` | POST /groups/{groupId}/join-requests | `createSpaceJoinRequest` | 초대 없이 그룹 ID로 신청하는 흐름 유지(부모 GLOBAL인 CREW, 노출 근거 E4) |
| `listGroupJoinRequests` | GET …/join-requests | `listSpaceJoinRequests` | |
| `closeJoinRequest` | DELETE …/join-requests/{id} | `closeSpaceJoinRequest` | |
| `approveJoinRequest` | POST …/join-requests/{id}/approval | `approveSpaceJoinRequest` | 그룹 명의 실행자 기록 유지 |
| `createGroupInvitation` | POST /groups/{groupId}/invitations | `createSpaceInvitation` | `kind` GROUP_INVITATION → SPACE_INVITATION |
| `listGroupInvitations` | GET …/invitations | `listSpaceInvitations` | |
| `revokeGroupInvitation` | DELETE …/invitations/{id} | `revokeSpaceInvitation` | |
| `listMyInvitations` | GET /me/invitations | `listMySpaceInvitations` | 경로 /me/space-invitations(social 경로와 구분) |
| `declineInvitation` | DELETE /me/invitations/{id} | `declineSpaceInvitation` | |
| `acceptInvitation` | POST /me/invitations/{id}/acceptance | `acceptSpaceInvitation` | |

### 2.2 기능 (ROADMAP AC 3이 지정한 5가지)

| 기능 | #11 | community |
|---|---|---|
| 역할 | `GroupRoleKey`(Q-08), `changeGroupMemberRole`, `role-changed.v1` | `SpaceRoleKey`(OWNER·ADMIN·MEMBER, D-V41-17), `SpaceRole`·`PermissionKey`(매핑 D-V41-93), `changeSpaceMemberRole`(OWNER 이전 포함), `membership.role-changed.v1` |
| 가입 방식 | `Group.joinPolicy`(Q-08), `memberLimit` | `SpacePolicy.joinPolicy`(`JoinPolicy`)·`memberLimit`(`MemberLimit`), D-V41-17, `SpacePolicyInput` |
| 가입 신청 | join-requests 4개 operation, `JoinRequest`, `JoinRequestStatus`. 비멤버는 그룹 조회 404(E1-D07)지만 그룹 ID로 초대 없이 신청, `joinPolicy`에 따라 즉시 승인 또는 PENDING | 같은 4개(`createSpaceJoinRequest`·`listSpaceJoinRequests`·`closeSpaceJoinRequest`·`approveSpaceJoinRequest`), 상태 값 보존. 초대 없는 ID 기반 신청을 부모 GLOBAL인 CREW에 그대로 유지(발견 정책 C1-P04와 무관, ACCESS_DECISION E4). 공간 조회는 여전히 비멤버 404 |
| 초대 | invitations 6개 operation, `Invitation`, `InvitationStatus`, `invitation-created.v1`, 만료 E1-D04 | 같은 6개, 상태 값 보존, 만료 7일(설정값, D-V41-96)로 확정, `membership.invitation-created.v1`. 초대 발송·수락 때 차단 확인(D-V41-94) |
| 그룹 명의 실행자 기록 | `ActorContext{principal, executedBy USER, authority{groupId, role}}`, GROUP이면 authority 필수 | `ActorContext{principal, executedBy USER·SYSTEM, authority{spaceId, role}}`, GROUP이면 authority 필수(예시로 검증) |

### 2.3 이벤트 (`social.group.events` 5종 → `community.*`)

| #11 이벤트 | community 이벤트 | 차이 |
|---|---|---|
| `social.group.created.v1` | `community.space.created.v1` | 공간 유형·계층·상태(DRAFT)·openingId 추가. Topic `community.space.events` |
| `social.group.member-joined.v1` | `community.membership.member-joined.v1` | spaceType·membershipVersion 추가. Topic `community.membership.events` |
| `social.group.member-left.v1` | `community.membership.member-left.v1` | spaceType·membershipVersion 추가 |
| `social.group.role-changed.v1` | `community.membership.role-changed.v1` | previousRole·newRole 이름 유지, membershipVersion 추가 |
| `social.group.invitation-created.v1` | `community.membership.invitation-created.v1` | CHANNEL 초대는 principal USER + authority(채널 역할) |

`social.group.events`는 발행된 적이 없어 소비자 이전이 필요 없다(EVENT_CONTRACT_PLAN 1장). Topic 선언의 `superseded` 표시와 `community.*` 추가는 infrastructure 별도 PR이다(MIGRATION_PLAN 5장 G2).

### 2.4 오류 코드

| #11 code | 상태 | community code |
|---|---|---|
| `SOCIAL_GROUP_NOT_FOUND` | 404 | `COMMUNITY_SPACE_NOT_FOUND` |
| `SOCIAL_GROUP_MEMBERSHIP_NOT_FOUND` | 404 | `COMMUNITY_MEMBERSHIP_NOT_FOUND` |
| `SOCIAL_GROUP_PERMISSION_DENIED` | 403 | `COMMUNITY_PERMISSION_DENIED` |
| `SOCIAL_GROUP_FULL` | 409 | `COMMUNITY_SPACE_FULL` |
| `SOCIAL_GROUP_ALREADY_MEMBER` | 409 | `COMMUNITY_ALREADY_MEMBER` |
| `SOCIAL_GROUP_JOIN_NOT_ALLOWED` | 409 | `COMMUNITY_JOIN_NOT_ALLOWED` |
| `SOCIAL_GROUP_LAST_MANAGER` | 409 | `COMMUNITY_LAST_MANAGER` |
| `SOCIAL_INVITATION_NOT_PENDING` | 409 | `COMMUNITY_INVITATION_NOT_PENDING` |

### 2.5 scope

| #11 scope | community scope |
|---|---|
| `social.group:read` | `community.space:read` |
| `social.group:write` | `community.space:write` |
| `social.membership:read` (service) | `community.membership:read` (service, 허용 클라이언트 없음) |

e1 `auth-service/scopes.yaml`의 social 그룹 scope는 파일 보존 원칙에 따라 이 폴더 사본에도 그대로 있다(삭제하지 않음). auth 실제 등록 때 그룹 scope는 등록하지 않는다.

### 2.6 공통 참조 호환 (PrincipalRef `GROUP`, ResourceRef `group`)

| 대상 | 규칙 | 계약 위치 | 검증 |
|---|---|---|---|
| PrincipalRef `GROUP` | T-A 1.0.0 그대로. `id`는 CREW/TEAM 공간 ID | `PrincipalRef`(x-schema-id 사본), `ActorContext`, 공통 공개 계약 `ownerRef` | check-community B·D, 예시 `valid-join-request-approved-by-crew` |
| ResourceRef `type=group` | namespace `community`·`social` 모두 수용, CREW/TEAM으로 해석. CHANNEL·GLOBAL을 가리키면 DENY·404 | `SpaceRef`, `AccessDecisionRequest.spaceRef`, 공통 공개 계약 `spaceRef` | check-community D, 예시 `valid-crew-via-group-alias`·`valid-legacy-social-group-ref`, CT-19 |
| `groupId` 경로 값 | 그대로 `{spaceId}`로 쓴다 | 파라미터 `SpaceId` | check-community D |
| 소비 서비스(challenge V2·schedule·deliberation·social 추천서) | 멤버십 조회는 `getSpaceMembership` 또는 `community.membership.events` 조회 모델 | MIGRATION_PLAN 5장 G4 | 각 작업의 계약 테스트 |
