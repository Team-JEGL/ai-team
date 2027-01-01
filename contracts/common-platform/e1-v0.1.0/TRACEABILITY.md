# v3 §6.2~§6.4 항목별 대응표 (ROADMAP T-C AC 5)

원문: `docs/common-platfom/PLATFORM_REQUIREMENTS.md` 1장 §6.2~§6.4. 상태 값:
**계약** = 경로·스키마·이벤트로 정의 / **예약** = 미확정 결정 때문에 구조만 둠 / **범위 밖(E1)** = 다른 Phase 작업이 정의.

## §6.2 User Service

| v3 항목 | 상태 | 계약 위치 |
|---|---|---|
| 사용자 프로필 | 계약(기존 유지) | user `getMyProfile`, `updateMyProfile`, `Profile` |
| 닉네임 및 자기소개 | 계약(Q-05 반영) | `ProfilePatch.nickname` → 변경 시 `Nickname`, 동일 값은 `Profile.nickname`, `bio`; 30일 제한 409 |
| 프로필 이미지 | 계약(구현 이관) | `replaceOwnProfileImage`, `getProfileImage`(Q-04 적용) |
| 다른 사용자 프로필 조회 | 계약(Q-04 반영) | `getPublicProfile`, `PublicProfile` |
| 사용자 검색 | 계약(Q-04·Q-05 반영) | `searchProfiles`, `ProfileSearchPage` |
| 언어 및 시간대 | 계약(기존 유지) | `Preferences`(locale·timeZone), 타인에게 비공개 |
| 개인정보 및 공개 범위 설정 | 계약(Q-04 반영) | `getMyProfilePrivacy`, `updateMyProfilePrivacy`, `ProfilePrivacy` |
| 레벨·경험치·포인트·아이템 원본은 해당 도메인 소유 | 계약 | `Growth`·`level`은 조회 모델로 명시, `user.profile.updated.v1`은 성장 변경으로 발행하지 않음 |
| (ROADMAP E1 완료 기준) 프로필 이벤트 발행 | 계약(PR #5 형식) | `user.profile.created.v1`, `user.profile.updated.v1` — data는 userId·시각만, 내용은 API 조회(COMPATIBILITY §4) |

## §6.3 Social Service

| v3 항목 | 상태 | 계약 위치 |
|---|---|---|
| 모듈 Relationship | 계약 | `/me/following`, `/me/followers`, `/me/follow-requests`, `/me/relationships`, `/me/blocks`, `/me/mutes`, `social.relationship.events` |
| 모듈 Group | 계약(역할·가입 방식 Q-08 예약) | `/groups`, `/groups/{id}/members`, `social.group.events` |
| 모듈 Invitation | 계약 | `/groups/{id}/invitations`, `/groups/{id}/join-requests`, `/me/invitations`, `social.group.invitation-created.v1` |
| 모듈 Recommendation Letter | 범위 밖(E4-02), 구분용 예약 | `RecommendationLetterReserved` 스키마만 |
| 모듈 Social Feed | 범위 밖(E4 이후) | — |
| 모듈 Privacy | 값·기본값 명시(D-V41-11·D-V41-23), `PRIVATE`에서 `PUBLIC`으로 전환해도 기존 대기 요청 유지 및 계정 주인의 수동 승인·거절(D-V41-24, Q-37) | `SocialSettings.followApproval`(`PUBLIC` 기본, `PRIVATE`); 프로필 공개 범위 자체는 user 소유(Q-04) |
| 팔로우 및 언팔로우 | 계약 | `followUser`, `unfollowUser`, `follow-created.v1`, `follow-deleted.v1` |
| 팔로워 및 팔로잉 목록 | 계약(내 목록) / 예약(타인 목록 E1-D03) | `listMyFollowing`, `listMyFollowers` |
| 맞팔로우 | 계약 | `Follow.mutual`, `RelationshipStatus.mutual`, `follow-created.v1.mutual` |
| 팔로우 요청 | 계약(적용 기준 Q-07 예약) | `FollowState.REQUESTED`, `listReceivedFollowRequests`, `approveFollowRequest`, `rejectFollowRequest`, `follow-requested.v1` |
| 차단 및 뮤트 | 계약(차단 효과: 관계 해제·통지 없음은 D-V41-16, content 후기 조회는 D-V41-47로 확정. 그 밖의 차단·뮤트 효과는 예약) | `blockUser`(두 사용자 사이 관계 해제, E1-02 완료 기준), `muteUser`, `block-created/deleted.v1`(뮤트는 비발행). content 후기 차단 효과·내부 조회: `lookupRelationshipsInternal`, [INTERNAL_RELATIONSHIP_LOOKUP](social-service/INTERNAL_RELATIONSHIP_LOOKUP.md), [REVIEW_VISIBILITY](content-service/REVIEW_VISIBILITY.md)(D-V41-46~48) |
| 그룹 생성 및 관리 | 계약 | `createGroup`, `getGroup`, `updateGroup`, `social.group.created.v1` |
| 그룹 구성원 및 역할 | 계약(역할 값 Q-08 예약) | `listGroupMembers`, `getGroupMembership`(서비스 조회 포함), `changeGroupMemberRole`, `removeGroupMember`, `member-joined/left.v1`, `role-changed.v1` |
| 그룹 가입 및 초대 | 계약(가입 방식 Q-08 예약) | `createJoinRequest`, `approveJoinRequest`, `closeJoinRequest`, `createGroupInvitation`, `acceptInvitation`, `declineInvitation`, `revokeGroupInvitation` |
| 활동 피드 | 범위 밖(E4 이후, Q-15) | — |
| 범용 추천서 발송 및 수신, 추천 대상 10종 | 범위 밖(E4-02), 구조 예약 | `RecommendationLetterReserved.resources[]`(ResourceRef — 새 리소스 종류에 스키마 변경 불필요) |
| 개인과 그룹 사이 모든 발송 조합 | 예약(E4-02) | `sender: ActorContext`(USER·GROUP 명의), `recipient: PrincipalRef` |
| 하나의 추천서에 여러 종류의 리소스 | 예약(E4-02) | `resources: ResourceRef[]` minItems 1 |
| 추천 사유·보낸/받은·읽음·반응·수신 정책 | 범위 밖(E4-02) | `reason`만 예약 |
| **그룹 명의로 발송할 경우 실제 실행 사용자와 그룹 권한 기록** | 계약 | `ActorContext{principal, executedBy(USER 고정), authority{groupId, role}}` — principal GROUP이면 authority 필수. 사용처: `Invitation.issuedBy`, `JoinRequest.decidedBy`, `member-joined.v1.approvedBy`, `member-left.v1.removedBy`, `role-changed.v1.changedBy`, `invitation-created.v1.issuedBy`. 음성 예시: authority 누락·executedBy GROUP 거부 |
| **추천과 초대를 구분. 추천서 수신만으로 가입·참석 확정 안 됨** | 계약 | `Invitation.kind = GROUP_INVITATION` vs `RecommendationLetterReserved.kind = RECOMMENDATION_LETTER`. 멤버십은 `acceptInvitation`·가입 신청으로만 생김(`JoinedVia`에 추천 경로 없음). 음성 예시: `follow-created.v1`의 via `RECOMMENDATION` 거부 |
| 실시간 채팅 및 일반 DM 제외 | 준수 | 관련 경로 없음 |

## §6.4 Content Service

| v3 항목 | 상태 | 계약 위치 |
|---|---|---|
| 콘텐츠 범위 12종(Movie~Custom) | 계약(데이터) | 초기 카테고리 데이터. 계약에 enum 없음(`CategoryKey` 패턴) |
| 카테고리는 확장 가능한 구조 | 계약 | `createCategory`·`updateCategory`(코드 변경 없이 추가), 상하위 `parentKey`, `ContentAttributes`(카테고리별 속성은 데이터) |
| 콘텐츠 카탈로그 | 계약 | `registerContent`, `getContent`, `updateContent`, `content.catalog.events` |
| 카테고리 및 태그 | 계약(태그 규칙 E1-D05 예약) | `listCategories`, `searchTags`, `Content.tags` |
| 콘텐츠 검색 | 계약 | `searchContents`(query·category·tag·parent·mine, Offset) |
| 외부 API 및 식별자 연동 | 계약(식별자) / 예약(제공자·API 호출 Q-09) | `ExternalId`, `getContentByExternalId`, 중복 409 |
| 콘텐츠 상하위 관계 | 계약 | `Content.parentId`, `listContentChildren`, 순환 409 |
| 콘텐츠 등록 및 검수 | 계약(권한·필요 여부 Q-09 예약) | `ReviewStatus`, `listContentReviewQueue`, `decideContentReview`(PENDING→APPROVED·REJECTED), `item-registered/approved/rejected.v1` |
| 좋아요 및 평점, 개인별·카테고리별·사용자 정의 순위, 컬렉션, 관심 콘텐츠 | 범위 밖(E4-01) | — |
| 공개 및 비공개 설정 | 계약 | `ContentVisibility`(PUBLIC·PRIVATE), 볼 수 없으면 404(E1-05 "비공개 접근 차단") |
| 콘텐츠와 실제 활동 구분 | 계약(경계 명시) | content OpenAPI 설명: 활동 기록은 activity-service(E2). 콘텐츠 이벤트 소비자로 activity 예정 |

## 공통 참조 모델 (v3 §7)

| 항목 | 계약 위치 |
|---|---|
| PrincipalRef | T-A 1.0.0 사본(`x-schema-id`), 이벤트는 `…:principal-ref:1.0.0`을 `$ref` |
| ResourceRef | T-A 1.0.0 사본, `RecommendationLetterReserved.resources` |
| ParticipationScope | E1 계약에서는 쓰지 않음(E3 챌린지 범위). 사본만 `platform-common/schemas/`에 둠 |
