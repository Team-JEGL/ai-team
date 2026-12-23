# 공간 역할과 권한 (community-v0.2.0)

근거: Q-08 확정(D-V41-17, 2026-12-10), 역할→권한 매핑과 CREW 개설 대상(D-V41-93, 사용자 결정 2026-12-23).
계약 위치: OpenAPI `SpaceRoleKey`(enum과 `x-role-permissions`), `PermissionKey`, `listSpaceRoles`, 각 operation 설명. 아래 표와 `x-role-permissions`가 같은지는 `tools/check-community.mjs`(K4)가 검사한다.

## 1. 역할

| 역할 | 뜻 |
|---|---|
| OWNER | 공간 소유자. 모든 권한을 가진다. 공간마다 정확히 1명이다. 공간을 개설한 사용자가 OWNER가 된다(joinedVia FOUNDER) |
| ADMIN | 운영 관리자. 정책 변경과 OWNER 이전을 뺀 관리(초대, 가입 승인, 내보내기, MEMBER 역할 변경)를 한다 |
| MEMBER | 일반 구성원. 조회와 탈퇴만 한다 |

CHANNEL·CREW·TEAM이 같은 세 역할을 쓴다. GLOBAL에는 역할과 멤버십 행이 없다(로그인 사용자 전체).
매핑은 모든 공간에서 같다. 공간별로 역할이나 권한을 바꾸는 기능은 없다.

## 2. 역할→권한 표

O = 가진다, - = 없다. 행은 `PermissionKey` 전체다.

| 권한 | OWNER | ADMIN | MEMBER | 쓰는 operation |
|---|---|---|---|---|
| `SPACE_VIEW` | O | O | O | `getSpace`, `getSpacePolicy`, `listSpaceRoles`, `decideSpaceAccess` 판정 |
| `SPACE_UPDATE` | O | - | - | `updateSpace` |
| `SPACE_CLOSE` | O | - | - | `changeSpaceStatus`(→CLOSED) |
| `SPACE_ARCHIVE` | O | - | - | `changeSpaceStatus`(CLOSED→ARCHIVED) |
| `SPACE_POLICY_UPDATE` | O | - | - | `updateSpacePolicy` |
| `SPACE_CREATE_CHILD` | O | - | - | `requestSpaceOpening`(부모가 GLOBAL이 아닌 공간, 2차) |
| `SPACE_OWNERSHIP_TRANSFER` | O | - | - | `changeSpaceMemberRole`(대상을 OWNER로) |
| `MEMBER_LIST` | O | O | O | `listSpaceMembers`, `getSpaceMembership` |
| `MEMBER_REMOVE` | O | O | - | `removeSpaceMember`(다른 구성원) |
| `MEMBER_ROLE_CHANGE` | O | O | - | `changeSpaceMemberRole` |
| `JOIN_REQUEST_REVIEW` | O | O | - | `listSpaceJoinRequests`, `approveSpaceJoinRequest`, `closeSpaceJoinRequest`(거절) |
| `INVITATION_ISSUE` | O | O | - | `createSpaceInvitation`, `revokeSpaceInvitation` |
| `INVITATION_LIST` | O | O | - | `listSpaceInvitations` |
| `EXTERNAL_BINDING_VIEW` | O | - | - | `listSpaceExternalBindings`(2차) |
| `EXTERNAL_BINDING_MANAGE` | O | - | - | 외부 연동 등록·동기화(2차, 경로 미정) |

## 3. 대상 규칙

권한이 있어도 대상에 따라 막는 경우가 있다. 막히면 403 `COMMUNITY_PERMISSION_DENIED`다(대상이 보이지 않으면 404).

| 행동 | OWNER | ADMIN |
|---|---|---|
| 내보내기(`MEMBER_REMOVE`) | ADMIN·MEMBER를 내보낸다 | 현재 MEMBER인 구성원만 내보낸다 |
| 역할 변경(`MEMBER_ROLE_CHANGE`) | 다른 구성원을 ADMIN·MEMBER로 바꾼다 | 현재 MEMBER인 구성원을 ADMIN으로만 바꾼다 |
| OWNER 이전(`SPACE_OWNERSHIP_TRANSFER`) | 다른 구성원을 OWNER로 바꾼다. 같은 트랜잭션에서 이전 OWNER는 ADMIN이 되고 `role-changed.v1`이 2건 나간다 | 없음 |

- **탈퇴.** 모든 역할이 권한 없이 스스로 탈퇴한다(`removeSpaceMember` 본인). OWNER는 OWNER를 이전한 뒤에만 탈퇴한다(이전 전에는 409 `COMMUNITY_LAST_MANAGER`). 그래서 OWNER가 없는 공간은 생기지 않는다.
- **자기 역할.** 자기 역할은 바꾸지 않는다. OWNER가 자기 역할을 낮추려 하면 409 `COMMUNITY_LAST_MANAGER`, 그 밖은 403이다.
- **ADMIN 강등은 OWNER만 한다.** ADMIN은 MEMBER를 ADMIN으로 올릴 수 있지만 ADMIN을 MEMBER로 내릴 수는 없고, 강등은 OWNER만 한다. ADMIN이 다른 ADMIN을 내보낼 수도 없다. 따라서 늘어난 ADMIN을 되돌릴 수 있는 사람은 OWNER뿐이다(사용자 확인 2026-12-24, 계약 변경 없음).
- **OWNER는 내보낼 수 없다.** OWNER를 바꾸려면 OWNER가 이전한다. 계정 탈퇴 때의 처리는 Q-14 결정까지 보류한다.

**해석 메모.** 사용자 결정의 ADMIN 범위는 "정책 변경과 OWNER 이전을 뺀 관리(초대, 승인, 내보내기, MEMBER 역할 변경)"다. 이 계약은 괄호 안 네 가지를 ADMIN의 관리 범위로 보고, 공간 정보 수정·종료·보관은 목록에 없어 OWNER만 하게 했다. "MEMBER 역할 변경"은 MEMBER인 대상의 역할 변경(MEMBER→ADMIN)으로, "내보내기"는 MEMBER인 대상의 내보내기로 읽었다. 넓히려면 사용자 결정이 필요하다.

## 4. CREW 개설 (D-V41-93)

- GLOBAL 아래 CREW 개설은 로그인 사용자 누구나 할 수 있다. GLOBAL에는 역할이 없으므로 `SPACE_CREATE_CHILD`를 요구하지 않는다.
- 사용자당 개설 수 상한은 서버 설정 `community.crew.max-open-per-user`다. 요청자가 OWNER인 CREW 중 CLOSED·ARCHIVED가 아닌 것과 요청자의 진행 중 CREW 개설 요청을 합쳐 센다. 상한 이상이면 409 `COMMUNITY_SPACE_LIMIT_EXCEEDED`다. 설정 수치는 운영 설정이며 이 계약은 정하지 않는다.
- OWNER 이전으로 받은 CREW도 센다. 상한을 넘게 되는 OWNER 이전을 막을지는 정하지 않았다(DECISIONS_PENDING 2.2).

## 5. 플랫폼 관리자와의 분리

공간 역할은 플랫폼 관리자 권한을 주지 않는다. 플랫폼 관리자 scope `community.space:admin`은 공간 역할을 주지 않는다(ACCESS_DECISION E7).
그 scope의 발급 조건은 기존 관리자 scope와 같은 HUMAN+ADMIN+MFA+재조회로 가정하며 D-B16 확정 대기다.
