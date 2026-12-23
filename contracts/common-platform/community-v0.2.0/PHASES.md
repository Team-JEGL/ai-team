# 구현 단계 — 1차·2차 범위 (community-v0.2.0)

근거: D-V41-92(1차 개설 경로, 사용자 결정 2026-12-23), P1 착수 계획(2026-12-23)의 Community 1차 범위(PR C1·C2·C3).
계약은 2차 경로까지 담고 있다. 1차 community-service는 아래 1차 범위만 구현하고, 2차 경로는 구현하지 않거나 feature flag(기본 OFF)로 막는다.
OpenAPI operation의 `x-phase`와 아래 1장 표가 같은지는 `tools/check-community.mjs`(K5)가 검사한다.

## 1. operation별 단계

| operation | 단계 | 비고 |
|---|---|---|
| `requestSpaceOpening` | 1차 | GLOBAL 아래 CREW·`PERMISSION`만. CHANNEL·`ENTITLEMENT_ITEM`·`AI_EVENT`·하위 공간은 2차(flag OFF, 409) |
| `getSpaceOpening` | 1차 | 1차 응답은 O1~O3만 생긴다 |
| `listMySpaces` | 1차 | |
| `getSpace` | 1차 | |
| `updateSpace` | 1차 | OWNER |
| `changeSpaceStatus` | 1차 | OWNER |
| `listChildSpaces` | 2차 | 하위 공간(C1-P01)·발견(C1-P04)에 묶임 |
| `getSpacePolicy` | 1차 | |
| `updateSpacePolicy` | 1차 | OWNER |
| `listSpaceRoles` | 1차 | |
| `listSpaceMembers` | 1차 | |
| `getSpaceMembership` | 1차 | 서비스 호출(`community.membership:read`)은 소비 서비스 클라이언트 등록 뒤 |
| `changeSpaceMemberRole` | 1차 | OWNER 이전 포함 |
| `removeSpaceMember` | 1차 | |
| `listSpaceJoinRequests` | 1차 | 차단 관계 항목 제외(D-V41-94) |
| `createSpaceJoinRequest` | 1차 | |
| `closeSpaceJoinRequest` | 1차 | |
| `approveSpaceJoinRequest` | 1차 | 차단 확인(D-V41-94) |
| `listSpaceInvitations` | 1차 | |
| `createSpaceInvitation` | 1차 | 차단 확인(D-V41-94), 만료 7일(D-V41-96) |
| `revokeSpaceInvitation` | 1차 | |
| `listMySpaceInvitations` | 1차 | |
| `declineSpaceInvitation` | 1차 | |
| `acceptSpaceInvitation` | 1차 | 차단 재확인, 만료 시 409 |
| `listSpaceExternalBindings` | 2차 | 외부 연동(C1-P03) |
| `decideSpaceAccess` | 1차 | E1-03 멤버십 조회의 판정 경로 |
| `adminChangeSpaceStatus` | 1차 | scope 발급 조건은 D-B16 확정 대기(CD6) |

1차 25개, 2차 2개다. P1 착수 계획의 PR 분할로는 공간·정책·역할·멤버십·PERMISSION 개설·상태 전이가 C1, 가입 신청·초대·`decideSpaceAccess`·관리자 상태 전이·차단 확인이 C2다.

## 2. 개설 상태 행(OPENING_FLOW 1.1)별 단계

| 행 | 단계 | 경로 |
|---|---|---|
| O1 | 1차 | PERMISSION 진행 중 |
| O2 | 1차 | PERMISSION 완료 |
| O3 | 1차 | PERMISSION 실패 |
| O4 | 2차 | 개설권 |
| O5 | 2차 | 개설권 |
| O6 | 2차 | 개설권 |
| O7 | 2차 | 개설권 |
| O8 | 2차 | 개설권 |
| O9 | 2차 | 개설권 |
| O10 | 2차 | 개설권 |
| O11 | 2차 | 개설권 |
| O12 | 2차 | 개설권 |
| O13 | 2차 | 개설권 |
| O14 | 2차 | 개설권 |

O1~O3의 `AI_EVENT`도 2차다(flag `community.opening.ai-event` OFF). 1차의 O1~O3은 `PERMISSION`만 쓴다.

## 3. 계약 테스트 단계

| 단계 | 계약 테스트 |
|---|---|
| 1차(community-service) | CT-01~CT-03(CHANNEL 픽스처는 시드), CT-09, CT-13~CT-19, CT-25, CT-26, CT-30~CT-38 |
| 1차(데이터 소유 서비스, 각 서비스 일정) | CT-04~CT-08, CT-10, CT-11 |
| 2차 | CT-12(외부 연동), CT-20·CT-21·CT-23·CT-24·CT-27~CT-29(개설권, Asset 의존) |
| 보류 | CT-22(계정 탈퇴, Q-14) |

## 4. 2차로 미룬 것

| 항목 | 막는 방법 | 풀리는 조건 |
|---|---|---|
| CHANNEL 개설(관리자 위임 `PERMISSION`) | flag `community.opening.channel` OFF → 409 `COMMUNITY_OPENING_METHOD_NOT_ALLOWED` | D-B16(관리자 역할 매핑) |
| 개설권 경로 `ENTITLEMENT_ITEM`(O4~O14) | flag `community.opening.entitlement-item` OFF → 409 `COMMUNITY_OPENING_METHOD_NOT_ALLOWED` | Asset A2(예약·확정·해제·fence) |
| `AI_EVENT` 개설 | flag `community.opening.ai-event` OFF | C1-P06 |
| 하위 공간(CHANNEL 아래 CREW·TEAM, CREW 아래 TEAM) | flag `community.nested-spaces` OFF → 409 `COMMUNITY_POLICY_PENDING` | C1-P01 |
| 외부 연동 | flag `community.external-binding` OFF, 경로 미구현 | C1-P03 |
| 이벤트 스키마 `common-contracts` 승격 | 1차는 서비스 저장소 `contracts/` 사본 | D-V41-97(2차) |
| web-bff 중계 | 이 계약 범위 밖 | C3 web-bff PR(CD5) |
