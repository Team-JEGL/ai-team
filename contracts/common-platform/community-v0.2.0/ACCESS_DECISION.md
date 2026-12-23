# 노출 근거와 접근 판정 순서 (community-v0.2.0)

기준: V4.1 §5 "접근 검증"·"불확실하면 거부"·"ALL은 전체 비공개 데이터 접근 권한 아님", V4.1 §13 첫 항목, #11 social 그룹 계약(superseded, D-V41-07).
이 문서는 **기본 거부**를 전제로, 무엇을 근거로 무엇을 보여 주는지와 판정 순서를 정한다. 여기 없는 근거로는 아무것도 보여 주지 않는다.
계약 위치: `decideSpaceAccess`, 각 operation 설명, `AccessDecision.reasonCode`. 테스트: CONTRACT_TESTS CT-01~CT-19, CT-23~CT-25, CT-33~CT-35(차단).
v0.1.0과 달라진 것: 역할별 권한이 확정됐고(D-V41-93, [ROLES](ROLES.md)), 초대·승인의 차단 확인(4장, D-V41-94)을 더했다. 판정 순서와 노출 근거는 그대로다.

## 1. 승인된 노출 근거 (전부)

| ID | 근거 | 보이는 것 | 대상 operation | 출처 |
|---|---|---|---|---|
| E1 | 현재 멤버십 + 그 공간 역할의 행동 권한, 공간이 ACTIVE·SCHEDULED | 그 공간의 자원과 행동 | 공간 operation 전부, `decideSpaceAccess` ALLOW `MEMBER_PERMITTED` | V4.1 §5 접근 검증(현재 멤버십·행동별 권한) |
| E2 | 로그인 사용자 + GLOBAL 공간 | GLOBAL 공간 자체의 행동만. 다른 공간은 보이지 않는다 | `getSpace`(GLOBAL), `listChildSpaces`(GLOBAL, 내가 멤버인 하위만), `decideSpaceAccess` ALLOW `GLOBAL_DEFAULT` | V4.1 §5 "ALL은 공용 활동 공간" |
| E3 | 당사자 | 내가 보낸 가입 신청, 내가 받은 초대, 내가 요청한 개설(`SpaceOpening`), 내 멤버십 목록 | `listMySpaces`, `listMySpaceInvitations`, `declineSpaceInvitation`, `acceptSpaceInvitation`, `closeSpaceJoinRequest`(본인), `getSpaceOpening`(요청자) | #11 `listMyGroups`·`listMyInvitations` 등과 같음 |
| E4 | 로그인 사용자 + 공간 ID, 대상이 부모가 GLOBAL인 ACTIVE·SCHEDULED CREW | 가입 신청 결과(`JoinRequest`)만. 공간 이름·구성원·정책은 주지 않는다. 존재 여부는 #11과 같은 수준(404 대 201·409)으로만 드러난다 | `createSpaceJoinRequest` | #11 `createJoinRequest`(초대 없는 신청, `joinPolicy` D-V41-17) 호환. ROADMAP B-3 AC 3 |
| E5 | 현재 멤버 + 공간이 CLOSED·ARCHIVED | 공간 자체의 식별·상태 정보(`CommunitySpace` 응답, `listMySpaces` 항목)만. 공간 안의 기록(구성원 목록·정책·초대·가입 신청, 다른 서비스 소유 리소스)은 아니다 | `getSpace`, `listMySpaces` | V4.1 §5 생명주기(상태 DRAFT~ARCHIVED 확정). 멤버가 자기 공간이 닫혔다는 사실을 알 수 있어야 한다 |
| E6 | 개설 요청자 + 공간이 DRAFT | 개설 중인 공간 자체의 식별·상태 정보 | `getSpace`, `getSpaceOpening` | 개설 흐름(OPENING_FLOW). 요청자 외에는 404 |
| E7 | 플랫폼 관리자 scope `community.space:admin` | 관리자 운영 조치(종료·보관) 결과만. 공간 내용·구성원·판정은 아니다 | `adminChangeSpaceStatus` | V4.1 §10·§13 관리자 권한 격리 |

**근거가 아닌 것.** 아래는 어느 단계에서도 ALLOW나 노출의 근거가 되지 않는다.
- 부모·상위 공간의 멤버십이나 역할(상속은 C1-P01. 확정 전에는 하위 공간 자체가 생기지 않는다).
- 발견 정책 값(`discoveryPolicy`, C1-P04). 확정 전에는 어떤 값이든 비멤버에게 공간을 보이지 않는다.
- 종료·보관 공간의 기록 보존 정책(`retentionPolicy`, C1-P02). 확정 전에는 null이며 접근 근거가 없다.
- 플랫폼 관리자 scope(E7의 운영 조치 외), AI·SYSTEM 주체, 외부 연동(`ExternalBinding`, C1-P03, flag OFF).
- 이전 `membershipVersion`·`policyVersion`으로 만든 캐시, BFF·UI 숨김 여부.

## 2. 판정 순서

### 2.1 `decideSpaceAccess` (데이터 소유 서비스가 쓰는 판정)

위에서부터 처음 걸리는 단계에서 끝난다. 앞 단계의 DENY를 뒤 단계나 다른 근거가 뒤집지 않는다. **이 판정에는 예외 경로가 없다**(E3~E7은 이 판정에 쓰지 않는다).

| 순서 | 조건 | 결과 `reasonCode` |
|---|---|---|
| 1 | 요청을 해석할 수 없거나, 내부 오류·시간 초과로 근거를 확인하지 못함 | DENY `UNDETERMINED` |
| 2 | 공간 없음, ResourceRef `group`이 CREW·TEAM이 아닌 공간을 가리킴 | DENY `SPACE_NOT_FOUND` |
| 3 | 공간 상태가 ACTIVE·SCHEDULED가 아님(DRAFT·CLOSED·ARCHIVED) | 모든 행동 DENY `SPACE_INACTIVE` |
| 4 | GLOBAL이 아니고 현재 멤버가 아님 | DENY `NOT_MEMBER` |
| 5 | 그 공간 역할에 요청 행동의 권한이 없음 | DENY `PERMISSION_MISSING` |
| 6 | 위에 걸리지 않음 | ALLOW `MEMBER_PERMITTED`(E1) 또는 `GLOBAL_DEFAULT`(E2) |

3단계가 멤버십보다 앞선다. 그래서 종료·보관 공간은 현재 멤버에게도 기록 접근이 DENY다. 이전 초안의 "현재 멤버 `SPACE_VIEW`만 ALLOW" 예외는 승인된 근거가 없어(C1-P02 미결) 뺐다.

### 2.2 데이터 소유 서비스의 최종 노출

리소스 노출 = `decideSpaceAccess` ALLOW **AND** 리소스 공개 판정(공통 공개 계약: `visibility`·`audienceScopeRef` ∩ `homeSpaceRef` 상한) **AND** 차단·제한(social, Q-07 잔여) 통과.
하나라도 DENY이거나 판정하지 못하면 노출하지 않는다. 존재 숨김이 필요한 경로는 404로 응답한다.

### 2.3 community 자체 operation

각 operation은 위 2.1의 순서로 판정한 뒤, 1장 표의 그 operation에 적힌 근거(E3~E7)만 추가로 쓸 수 있다. 근거는 표에 적힌 정보만 보여 준다.
- E4(초대 없는 가입 신청)는 2.1의 4단계(비멤버)를 건너뛰는 유일한 쓰기 경로다. 대상은 부모가 GLOBAL인 ACTIVE·SCHEDULED CREW로 한정한다. 그 밖(CHANNEL·GLOBAL·DRAFT·CLOSED·ARCHIVED)은 404다.
- E5·E6은 공간 자체 정보만 주며 2.1의 결과를 바꾸지 않는다. 같은 사용자가 같은 공간에 `decideSpaceAccess`를 부르면 여전히 DENY `SPACE_INACTIVE`다.

## 3. 미결 정책과의 관계

| 미결 | 이 문서의 처리 | 고르지 않은 것 |
|---|---|---|
| C1-P01 | 부모가 GLOBAL이 아닌 공간을 만들지 않는다(flag `community.nested-spaces` OFF, 409 `COMMUNITY_POLICY_PENDING`). 상속·상위 가입 요건·연쇄 처리가 적용될 관계가 생기지 않는다 | 채널 직속 TEAM 허용, 하위 가입에 상위 멤버십 요구 여부, 상위 탈퇴 시 하위 멤버십 유지·해제, 권한 상속 |
| C1-P02 | 종료·보관 공간 기록에 노출 근거를 두지 않는다(2.1의 3단계). 되돌릴 수 없는 보존 만료 처리(삭제·익명화)를 실행하지 않는다 | 보존 기간, 종료 후 열람 허용 범위(멤버 읽기 허용 여부 포함), 삭제·익명화 시점, 이미 종료된 공간에 대한 소급 적용 |
| C1-P04 | 비멤버에게 공간을 보이지 않는다. E4는 #11에 이미 있던 ID 기반 신청만 유지한다 | 공개 목록·숨김 값, 비멤버 노출 범위, CHANNEL에 대한 초대 없는 신청 |

## 4. 차단 관계 반영 (D-V41-94·95)

초대와 가입 승인은 두 사용자 사이의 일이다. 차단(D-V41-16, 양방향 효과)이 있는 두 사용자 사이에는 초대·승인이 성립하지 않는다.
확인은 social 내부 관계 일괄 조회(`lookupRelationships`, `POST /api/v1/internal/relationships/lookup`)로 한다. community-service는 클라이언트 `svc-community-service`로 `social.relationship.internal:read`를 받는다(D-V41-95).
응답의 `blocked`는 어느 쪽이든 차단이 있으면 true이며 방향을 주지 않는다. community도 방향과 차단 사실을 응답·헤더·이벤트·오류 코드에 드러내지 않는다.

| 시점 | 확인하는 두 사용자(열람자 → 대상) | 차단이면 | 확인 실패 |
|---|---|---|---|
| 초대 발송 `createSpaceInvitation` | 요청 사용자 → 초대받을 사용자 | 404 `COMMUNITY_INVITEE_NOT_FOUND`(존재하지 않는 사용자와 같은 응답). 초대·이벤트 없음 | 503 `DEPENDENCY_UNAVAILABLE`, 초대 없음 |
| 초대 수락 `acceptSpaceInvitation` | 수락하는 사용자 → 초대한 사용자(`issuedBy.executedBy`) | 404 `COMMUNITY_INVITATION_NOT_FOUND`. 멤버십·이벤트 없음 | 503, 멤버십 없음 |
| 받은 초대 목록 `listMySpaceInvitations` | 조회자 → 각 초대의 초대한 사용자 | 목록에서 뺀다 | 그 항목을 뺀다(fail-closed) |
| 가입 승인 `approveSpaceJoinRequest` | 승인자 → 신청자 | 404 `COMMUNITY_JOIN_REQUEST_NOT_FOUND`. 상태는 PENDING 그대로이며 차단 관계가 없는 다른 관리 역할은 승인할 수 있다 | 503, 상태 변경 없음 |
| 가입 신청 목록 `listSpaceJoinRequests` | 조회자 → 각 신청자 | 목록에서 뺀다 | 그 항목을 뺀다(fail-closed) |

- 목록에서 뺀 항목은 개수·커서·`hasNext`에도 드러나지 않는다.
- 결정 범위는 초대와 승인이다. OPEN 공간의 즉시 가입(승인자 없음)과 이미 같은 공간에 있는 구성원 사이의 차단은 확인하지 않는다(DECISIONS_PENDING 2.2 D-V41-94 잔여).
- 차단은 공간 접근 판정(2.1)의 단계가 아니다. `decideSpaceAccess`의 결과는 차단과 무관하며, 공간 리소스의 차단 처리는 데이터 소유 서비스가 2.2에 따라 한다.
