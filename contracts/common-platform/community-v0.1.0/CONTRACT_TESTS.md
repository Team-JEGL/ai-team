# 계약 테스트 목록 — V4.1 §13 첫 항목 (ROADMAP 7.3 B-3 AC 6), 개설권·#11 호환 보강

원문(V4.1 §13 첫 항목): "다른 채널/크루/팀 리소스 ID 직접 조회 거부; ALL/검색/추천/첨부/캐시/알림/AI/외부 연동 누출 방지; 탈퇴·권한 변경 반영; 플랫폼/채널 관리자 권한 격리."

이 문서는 **테스트 목록**이다. 실행 코드는 없다. community-service(V41-CM1)와 공간 데이터를 소유하는 각 서비스가 자기 저장소 CI에서 구현한다.
"소유" 열은 테스트를 구현할 서비스다. 마지막 열 "계약 근거"의 operation·이벤트는 `tools/check-community.mjs`(I)가 계약에 실제로 있는지 검사한다.

공통 준비(픽스처): GLOBAL `G`, 채널 `X`·`Y`(부모 G), 크루 `X1`·`Y1`(부모 G, #11 그룹에 해당). 사용자 `A`(X·X1 멤버), `B`(Y·Y1 멤버), `M`(X 관리 역할), `P`(플랫폼 관리자 scope 보유, 어느 공간의 멤버도 아님).
X1·Y1의 X·Y는 사용자 묶음 표시이며 부모 관계가 아니다. 부모가 GLOBAL이 아닌 공간(채널 아래 크루, 팀)은 C1-P01 확정 전 만들 수 없으므로(flag `community.nested-spaces` OFF) 픽스처에 없다. 확정 후 그 규칙으로 하위 공간 테스트를 추가한다.
판정 순서와 노출 근거(E1~E7)는 [ACCESS_DECISION](ACCESS_DECISION.md)이다.
역할 키·권한 매핑은 Q-08 확정 전이므로 테스트는 픽스처 역할(`Q08_ROLE_A`=관리, `Q08_ROLE_B`=일반)에 권한을 직접 부여해 만든다. 확정 후 실제 값으로 바꾼다.

## 1. 계약 테스트

| ID | 대상 (V4.1 §13) | 준비 | 행동 | 기대 결과 | 소유 | 계약 근거 |
|---|---|---|---|---|---|---|
| CT-01 | 다른 **채널** 리소스 ID 직접 조회 거부 | A는 X 멤버, Y 비멤버 | A가 Y의 ID로 공간·구성원·정책·역할·하위 목록·외부 연동을 조회 | 모두 404 `COMMUNITY_SPACE_NOT_FOUND`. 존재하지 않는 무작위 ID와 상태·`type`·`code`가 같다(존재 숨김) | community | `getSpace` `listSpaceMembers` `getSpacePolicy` `listSpaceRoles` `listChildSpaces` `listSpaceExternalBindings` |
| CT-02 | 다른 **크루** 리소스 ID 직접 조회 거부 | A는 X1 멤버, Y1 비멤버. M은 X 관리 역할 | A가 Y1의 ID로 조회. M이 X 관리 역할로 Y1·X1 구성원 목록 조회 | 모두 404. 한 공간의 역할은 다른 공간 권한의 근거가 아니다(근거 E1은 그 공간 안에서만). 팀·채널 하위 공간의 경우는 C1-P01 확정 후 추가 | community | `getSpace` `listSpaceMembers` `getSpaceMembership` |
| CT-03 | 공간 하위 리소스 ID 직접 조회 거부 | B가 Y1에서 받은 초대·가입 신청, B의 개설 요청 | A가 그 invitationId·joinRequestId·openingId로 회수·수락·거절·승인·조회 | 모두 404. B 본인 외에는 개설 요청을 볼 수 없다 | community | `revokeSpaceInvitation` `acceptSpaceInvitation` `declineSpaceInvitation` `approveSpaceJoinRequest` `closeSpaceJoinRequest` `getSpaceOpening` |
| CT-04 | 다른 공간 소유 리소스(타 서비스)의 ID 직접 조회 거부 | content·schedule 등에 homeSpaceRef=Y1인 리소스 | A가 그 리소스 ID로 소유 서비스 API 조회 | 소유 서비스가 접근 판정을 받아 DENY(NOT_MEMBER)이면 404. BFF·UI 숨김에 의존하지 않는다 | 각 데이터 소유 서비스 | `decideSpaceAccess` |
| CT-05 | **ALL**(GLOBAL) 누출 방지 | A는 GLOBAL만 공통, Y 비멤버. Y의 PUBLIC+CHANNEL 리소스 | A가 GLOBAL 하위 목록·GLOBAL 피드·GLOBAL 기준 판정 조회 | GLOBAL 하위 목록에 Y 없음(개수에도 포함 안 됨). Y 대상 판정은 DENY. PUBLIC+CHANNEL 리소스는 ALL 피드에 나오지 않는다(PUBLIC은 지정 범위 내 공개) | community, 피드 소유 서비스 | `listChildSpaces` `decideSpaceAccess` |
| CT-06 | **검색** 누출 방지 | Y1 리소스(PRIVATE·RESTRICTED·PUBLIC+CREW)가 검색 색인에 있음 | A가 키워드·자동완성·결과 수 조회 | Y1 리소스·제목·개수·하이라이트가 결과에 없다. community에는 공간 검색 경로가 없다(C1-P04 확정 전) | 검색 제공 서비스(user·content 등) | `decideSpaceAccess` `community.policy.updated.v1` |
| CT-07 | **추천** 누출 방지 | Y1 비공개 활동·구성원 | A에 대한 추천 후보 생성 | Y1 리소스·Y1 구성원 관계가 후보·근거 문구에 없다. A가 X1에서 나가면 X1 기반 후보가 다음 생성부터 빠진다 | recommendation(E4) | `decideSpaceAccess` `community.membership.member-left.v1` |
| CT-08 | **첨부** 누출 방지 | X1 리소스의 첨부 파일(Object Storage) | (1) B가 첨부 ID·URL로 내려받기 (2) A 탈퇴 후 A가 이전에 받은 링크로 내려받기 | (1) 404 (2) 링크 재사용 거부. 첨부 접근은 내려받는 시점에 다시 판정한다 | 첨부 소유 서비스(content 등) | `decideSpaceAccess` `community.membership.member-left.v1` |
| CT-09 | **캐시** 누출 방지 | 소비 서비스가 A의 X1 멤버십·판정을 캐시 | A 내보내기·역할 강등·정책 변경 이벤트 처리 후 같은 요청 | 이벤트를 처리한 뒤에는 이전 membershipVersion·policyVersion 캐시로 ALLOW하지 않는다. 캐시 판정 근거를 알 수 없으면 거부 | 판정을 캐시하는 모든 서비스 | `getSpaceMembership` `community.membership.member-left.v1` `community.membership.role-changed.v1` `community.policy.updated.v1` |
| CT-10 | **알림** 누출 방지 | X1 일정·초대 알림 대기 중 A 내보내기 | 알림 발송 시점 | 발송 직전에 수신자 접근을 다시 판정한다. A에게 X1 알림이 가지 않는다. 비수신자 알림 본문에 X1 비공개 내용이 없다 | notification, 알림 생산 서비스 | `decideSpaceAccess` `community.membership.invitation-created.v1` `community.membership.member-left.v1` |
| CT-11 | **AI** 컨텍스트 누출 방지 | AI 비서가 A를 위해 컨텍스트 수집. Y1 리소스 존재 | 컨텍스트 조립·답변 생성 | 대상 사용자(A)의 판정을 통과한 리소스만 넣는다. AI·SYSTEM 주체는 멤버십이 없으므로 그 자체로 공간 접근 ALLOW를 받지 않는다 | ai-agent(V41-AI1), 컨텍스트 제공 서비스 | `decideSpaceAccess` |
| CT-12 | **외부 연동** 누출 방지 | X에 Discord 매핑 등록(후속), flag `community.external-binding` OFF | 매핑 조회·동기화 실행 | flag OFF면 목록이 비고 동기화가 없다. ON(후속)이어도 공개 판정을 통과한 데이터만 보내며 비공개 정보 자동 전송은 없다 | community(연동 모듈) | `listSpaceExternalBindings` |
| CT-13 | **탈퇴·내보내기** 반영 | A는 X1 멤버 | A 탈퇴(또는 M이 A 내보내기) 직후 A가 X1 조회, 소유 서비스가 A 판정 | 즉시 404·DENY. `member-left.v1`(LEFT·REMOVED, 내보내기는 removedBy 필수) 발행 | community, 판정 소비 서비스 | `removeSpaceMember` `getSpace` `decideSpaceAccess` `community.membership.member-left.v1` |
| CT-14 | **권한 변경** 반영 — 역할 강등 | A의 X1 역할에 `INVITATION_ISSUE` 있음 | 역할을 강등한 뒤 A가 초대 발송 | 403 `COMMUNITY_PERMISSION_DENIED`. `role-changed.v1`의 membershipVersion이 1 늘어난다 | community | `changeSpaceMemberRole` `createSpaceInvitation` `community.membership.role-changed.v1` |
| CT-15 | **권한 변경** 반영 — 정책 변경 | X1 정책 policyVersion=1. 리소스 R은 policyVersion=1로 판정됨 | 정책 변경 | policyVersion=2, `policy.updated.v1` 발행. 소비 서비스가 R을 재판정 대상으로 표시한다. 상한을 넓히는 변경이 R의 audience를 자동으로 넓히지 않는다 | community, 공개 판정 서비스 | `updateSpacePolicy` `community.policy.updated.v1` |
| CT-16 | 권한 변경 반영 — 공간 종료 | X1 ACTIVE, A는 X1 멤버 | 종료 후 A가 쓰기·읽기, 소유 서비스가 A의 X1 판정(SPACE_VIEW 포함) | 쓰기 409 `COMMUNITY_SPACE_STATUS_CONFLICT`. `decideSpaceAccess`는 모든 행동 DENY `SPACE_INACTIVE`(판정 순서 3단계, 멤버여도 예외 없음, C1-P02 확정 전). 구성원·정책·초대 조회 404. `getSpace`는 공간 자체의 식별·상태 정보만(근거 E5) | community, 데이터 소유 서비스 | `changeSpaceStatus` `decideSpaceAccess` `getSpace` `listSpaceMembers` `community.space.status-changed.v1` |
| CT-17 | **플랫폼·채널 관리자 권한 격리** — 채널 관리자 → 플랫폼 | M은 X 관리 역할, admin scope 없음 | M이 관리자 경로로 Y 종료, X 관리 역할로 Y 정책 변경 | 관리자 경로는 403(scope 없음). Y 정책 변경은 404(Y 비멤버). 채널 역할은 다른 채널·플랫폼 권한을 주지 않는다 | community | `adminChangeSpaceStatus` `updateSpacePolicy` |
| CT-18 | **플랫폼·채널 관리자 권한 격리** — 플랫폼 관리자 → 공간 데이터 | P는 admin scope만 있음 | P가 X1 조회·구성원 목록·판정, 관리자 경로로 X1 종료(사유 포함/누락) | 조회·목록 404, 판정 DENY(admin scope는 판정에 영향 없음). 종료는 사유가 있어야 200, 없으면 400. `status-changed.v1` reason `CLOSED_BY_PLATFORM_ADMIN` | community | `getSpace` `listSpaceMembers` `decideSpaceAccess` `adminChangeSpaceStatus` `community.space.status-changed.v1` |
| CT-19 | Group 호환(ID 직접 조회 거부와 같은 규칙) | X1 = 옛 groupId와 같은 ID | ResourceRef group(namespace social·community)로 판정, group이 X(CHANNEL)를 가리키게 해서 판정, 그룹 ID로 멤버십 조회 | group → CREW 해석, CHANNEL을 가리키면 DENY(SPACE_NOT_FOUND). 비멤버는 그룹 ID로도 404 | community | `decideSpaceAccess` `getSpaceMembership` |
| CT-20 | 개설권 중복 소모 없음(§13 두 번째 항목 연계) | A가 개설권 아이템 1개 보유 | 같은 Idempotency-Key로 개설 요청 2회, 다른 키로 같은 아이템 1회 | 같은 openingId·예약 1건, 다른 키는 409 `COMMUNITY_ENTITLEMENT_IN_USE`. `opening-settled.v1` COMPLETED·CONFIRMED는 1건 | community, asset(V41-A1) | `requestSpaceOpening` `getSpaceOpening` `community.space.opening-settled.v1` |
| CT-21 | 생성 실패 시 자산 보존(§13 두 번째 항목 연계) | 예약 후 공간 생성 실패 주입 | 개설 진행 | FAILED·RELEASED, 아이템 그대로. FAILED+CONFIRMED 이벤트는 스키마가 거부한다 | community, asset | `requestSpaceOpening` `community.space.opening-settled.v1` |
| CT-22 | 계정 탈퇴 반영 | — | — | **보류(Q-14).** 결정 전에는 구조만 둔다(`MembershipEndReason`). 공간 탈퇴·내보내기·권한 변경은 CT-13~16으로 지금 검증한다 | community | `community.membership.member-left.v1` |
| CT-23 | 개설 실패 정산 — 해제 확인 전 종결 금지 | A가 개설권 아이템으로 개설 요청. 공간 생성 실패 주입. Asset 해제 응답을 2회 유실(시간 초과) 후 3회째 성공 | 개설 진행, 중간에 `getSpaceOpening` 조회, 같은 아이템으로 다른 키 요청 | 유실 동안 status `RELEASING`, `settledAt` null, `opening-settled.v1` 없음, 다른 키 요청 409 `COMMUNITY_ENTITLEMENT_IN_USE`. 해제 확인 후에만 FAILED·RELEASED와 이벤트 1건. 예약 결과 미확인 건은 CT-27~CT-29. 확정 응답을 모르는 동안 해제 요청이 나가지 않는다 | community, asset(V41-A1) | `requestSpaceOpening` `getSpaceOpening` `community.space.opening-settled.v1` |
| CT-24 | 개설 실패 정산 — 보상 확인 전 종결 금지 | 확정(소모) 후 개설 포기. Asset 보상 응답 유실 후 재시도 성공 | 개설 포기, 중간 조회 | 유실 동안 `COMPENSATING`(failureCode `OPENING_ABANDONED`, assetOutcome CONFIRMED, settledAt null), 이벤트 없음. 보상 확인 후에만 FAILED·COMPENSATED와 이벤트 1건. 재시도 상한을 넘어도 종결하지 않는다 | community, asset(V41-A1) | `getSpaceOpening` `community.space.opening-settled.v1` |
| CT-25 | #11 호환 — 초대 없는 가입 신청 | X1(부모 G, ACTIVE), 채널 X, A는 X1·X 비멤버 | A가 초대 없이 X1·X·무작위 ID로 가입 신청, A가 X1 조회 | X1: `joinPolicy`(Q-08 픽스처)에 따라 201 APPROVED(멤버십·`member-joined.v1` joinedVia JOIN_REQUEST) 또는 PENDING, 응답에 공간 이름·구성원 없음. X·무작위 ID: 404 `COMMUNITY_SPACE_NOT_FOUND`(같은 상태·code). 신청 전 X1 조회는 404(발견 정책 C1-P04 확정 전) | community | `createSpaceJoinRequest` `getSpace` `community.membership.member-joined.v1` |
| CT-26 | 하위 공간 보류(C1-P01 결과를 고르지 않음) | flag `community.nested-spaces` OFF. M은 X에서 `SPACE_CREATE_CHILD` 보유 | M이 X 아래 CREW, X 아래 TEAM, X1 아래 TEAM 개설 요청 | 모두 409 `COMMUNITY_POLICY_PENDING`, 예약·공간·이벤트 없음. 부모 G 아래 CREW 개설은 기존과 같이 처리 | community | `requestSpaceOpening` |
| CT-27 | 개설 예약 **응답 유실** — 결과 미확인의 사실 표현 | A가 개설권 아이템으로 개설 요청. Asset 예약 요청은 처리됐을 수도 있지만 응답이 유실됨(시간 초과) | 직후 `getSpaceOpening` 조회, 같은 `Idempotency-Key` 재요청, 같은 아이템으로 다른 키 요청 | status REQUESTED, assetOutcome `UNKNOWN`, assetReservationId null, notReservedBasis null, settledAt null(예시 `requestedReserveUnknown`). RESERVED·NOT_RESERVED 어느 쪽도 쓰지 않는다. 같은 키 재요청은 같은 openingId, 다른 키는 409 `COMMUNITY_ENTITLEMENT_IN_USE`. 같은 openingId로 예약을 재시도해 결과를 확인한다. 이벤트 없음 | community, asset(V41-A1) | `requestSpaceOpening` `getSpaceOpening` |
| CT-28 | 개설 예약 **지연 요청** — 최종 확인 뒤 도착 | CT-27 상태에서 포기 → RELEASING(`UNKNOWN`). Asset이 예약 키 차단을 확인(`RESERVATION_FENCED`)해 FAILED·NOT_RESERVED로 종결. 그 뒤 유실됐던 원래 예약 요청이 Asset에 늦게 도착 | 지연 요청 처리 후 Asset의 아이템 상태, community 조회, 같은 아이템으로 새 개설 요청 | 지연 요청은 예약을 성립시키지 않는다(Asset 의존 계약). 아이템은 예약·소모되지 않은 그대로, 새 개설 요청은 정상 진행. community 종결 결과·`opening-settled.v1`(FAILED·NOT_RESERVED·`RESERVATION_FENCED`) 1건은 바뀌지 않는다. RELEASED로 끝난 뒤 지연 요청이 와도 같은 키로 새 예약이 생기지 않는다 | asset(V41-A1), community | `getSpaceOpening` `community.space.opening-settled.v1` |
| CT-29 | 개설 예약 **최종 확인** — 근거가 될 때와 안 될 때 | RELEASING(`UNKNOWN`) 건 3개. Asset 응답을 (a) 단순 조회 "예약 없음" (b) 시간 초과 (c) 차단 보장이 없는 해제 응답 "예약 없음" (d) 차단 확인으로 준다 | 각 응답 처리 후 조회·이벤트 확인 | (a)(b)(c): RELEASING·`UNKNOWN`·settledAt null 유지, 재시도, 이벤트 없음, NOT_RESERVED 기록 없음(재시도 상한 초과 시에도 종결 없이 운영 조치 대상). (d): FAILED·NOT_RESERVED·`RESERVATION_FENCED`와 이벤트 1건. 이벤트 스키마는 근거 없는 NOT_RESERVED·`UNKNOWN`을 거부한다(예시 `invalid-not-reserved-without-basis`·`invalid-not-reserved-by-lookup-or-timeout`·`invalid-unknown-asset-outcome-settled`) | community, asset(V41-A1) | `getSpaceOpening` `community.space.opening-settled.v1` |

## 2. 스키마 수준에서 이미 막는 것 (예시로 검증됨)

T-0 검증기가 `invalid-*` 예시로 확인한다. 구현 테스트에서 생산자 계약 테스트로 다시 돌린다.

| 규칙 | 예시 |
|---|---|
| GROUP 명의 행위는 실행 시점 역할(authority) 필수 | `community.membership.member-joined.v1/invalid-group-approval-without-authority`, `community.space.created.v1/invalid-group-principal-without-authority` |
| 실행자는 USER 또는 SYSTEM(GROUP 불가) | `community.membership.member-joined.v1/invalid-executor-group` |
| GLOBAL 멤버십 이벤트 없음 | `community.membership.member-joined.v1/invalid-global-membership` |
| 종료 공간 다시 열기 없음, GLOBAL 종료 없음 | `community.space.status-changed.v1/invalid-reopen-closed-space`, `invalid-global-closed` |
| 개설 실패에서 아이템 소모 금지, 완료는 확정 1회 | `community.space.opening-settled.v1/invalid-failed-but-item-consumed`, `invalid-completed-entitlement-released` |
| 해제·보상 확인 대기(RELEASING·COMPENSATING)는 종결 아님(settledAt null, 실패 결과 미기록) | OpenAPI `SpaceOpening` oneOf O7~O9(이벤트에는 종결만 실린다) |
| 예약 결과 미확인은 UNKNOWN·예약 ID null(REQUESTED·RELEASING만), 이벤트에 UNKNOWN 없음 | OpenAPI `SpaceOpening` oneOf O4·O8, 예시 `requestedReserveUnknown`·`releasingReservationUnknown`, `community.space.opening-settled.v1/invalid-unknown-asset-outcome-settled` |
| 상태별 필드 조합은 OPENING_FLOW 1.1 표(O1~O14)만 유효. NOT_RESERVED는 FAILED에서만, ASSET_RESERVED·ASSET_CONFIRMED는 RESERVED·CONFIRMED+예약 ID 필수 | `tools/check-opening-matrix.py` 전수 대입(조회 12,096·이벤트 1,512), OpenAPI `SpaceOpening`·이벤트 data oneOf |
| NOT_RESERVED는 근거(RESERVE_REJECTED·RESERVATION_FENCED) 필수, 그 밖의 결과에는 근거 없음 | `community.space.opening-settled.v1/valid-failed-before-reservation`·`valid-failed-not-reserved-fenced`, `invalid-not-reserved-without-basis`·`invalid-not-reserved-by-lookup-or-timeout`·`invalid-basis-with-released` |
| 정책 이벤트에 정책 값 미포함(조회로만) | `community.policy.updated.v1/invalid-policy-values-included` |
| PRIVATE=SELF, PUBLIC은 공간 범위, Q-04 값을 visibility로 쓰지 않음 | `resource-publication-1.0.0-proposed/invalid-private-with-global-audience`, `invalid-public-with-followers`, `invalid-q04-value-used-as-visibility` |
