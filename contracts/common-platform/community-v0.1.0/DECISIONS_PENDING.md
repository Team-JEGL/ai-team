# 결정 반영·예약 목록 (community 계약 초안 community-v0.1.0)

기준: `docs/common-platfom/DECISIONS.md`(2026-12-10 갱신), `e1-v0.1.0/DECISIONS_PENDING.md`.
`tools/check-community.mjs`(F)는 계약 파일의 `x-pending-decision`·`x-decision` 값이 모두 아래 표의 첫 열에 있는지, AC 5의 미결 정책 4종(C1-P01~P04)이 실제로 예약됐는지, 미결 값 자리에 enum이 없는지 검사한다.

**원칙.** 미결 정책은 값 없이 구조만 둔다(`x-pending-decision`). 값 자리는 `PolicyKey` 문자열 패턴(`^[A-Z][A-Z0-9_]{1,39}$`)이나 null이다. 예시의 `Q08_*`·`C1P0n_*`는 자리표시자 픽스처다. 추천 기본값을 운영 확정 정책으로 쓰지 않는다(V4.1 §14).
"확정 전 동작"은 정책 값이 아니라 **값이 없을 때 안전하게 거부하는 방향의 계약 동작**이다(V4.1 §5 "불확실하면 거부"). 리뷰에서 바꿀 수 있다.
확정 전 동작은 결정할 질문의 **어느 답도 고르지 않아야 한다**. 답에 따라 결과가 달라지는 상황이면, 그 상황이 생기지 않게 기능을 보류(flag OFF, 409 `COMMUNITY_POLICY_PENDING`)하거나 노출 근거 없음으로 거부한다.
노출 근거 전체와 판정 순서는 [ACCESS_DECISION](ACCESS_DECISION.md)에 있다.

## 1. 확정 결정 — 계약에 반영함

| ID | 확정 내용 (DECISIONS) | 계약 반영 위치 |
|---|---|---|
| Q-27 | Group은 처음부터 community에서 시작(D-V41-07). #11 그룹 계약은 superseded, PrincipalRef `GROUP`·ResourceRef `group` 유지 | 이 계약 전체. 대응표 TRACEABILITY 2장, `x-supersedes`, `SpaceRef`(group 별칭), `SpaceId` 파라미터 |
| Q-30 | 공개 모델은 Q-04 값 유지 + 매핑(D-V41-09). 공통 필드는 선택 필드로 추가 | PLATFORM_COMMON_CHANGES 1장, `resource-publication-1.0.0-proposed`(`x-decision`), Q-04 매핑 예시 3건 |
| Q-29 | CloudEvents 유지 + 매핑(D-V41-10). 세부는 봉투 1.2.0 리뷰 | 이벤트 8종이 CloudEvents 봉투 1.2.0(제안) 참조. 세부(actorKind 위치, 허용 목록 방식)는 아래 2장 |
| Q-35 | ROADMAP Phase 행 추가 안 함 | 해당 없음(문서 변경 없음) |

### 1.1 개설권 확정 결과 미확인 중 취소 접수

사용자 결정(2026-12-08) **취소 요청을 접수하고 요청자에게 결과를 통지한다.** 적용 범위는 예약 ID가 있고 Asset 확정 명령을 이미 보냈으나 결과가 미확인인 O5다.

- 원 개설 요청자 본인의 취소 의사를 개설 건별로 영속 저장한다. 저장에 성공한 뒤 HTTP 202와 접수 ID를 반환하고, 접수 사실과 확정 결과 확인 중임을 알린다. 중복 요청에는 기존 접수의 동일한 접수 ID를 재현한다. 원 개설 요청자 본인은 재시작이나 응답 유실 후에도 접수와 처리 결과를 조회할 수 있으며, 최종 처리 결과를 통지받는다.
- 확정 결과 미확인 중에는 O5 `SPACE_DRAFTED/RESERVED`와 예약 ID를 유지하고 같은 예약 ID·키·입력으로 확정 명령을 재시도한다. O7 전이·해제·종결 정산은 확정 결과 확인 전까지 금지한다.
- 확정 성공 확인 시 O6 `ASSET_CONFIRMED/CONFIRMED`로 진행하며, 요청자에게 개설권이 확정되어 취소할 수 없고 개설이 계속된다고 통지한다. 앞선 취소 접수로 해제·자동 보상·`FAILED/CANCELLED` 정산을 일으키지 않는다. 활성화 완료 시 O10에서 정산한다.
- 확정 거부 확인 시 O7 `RELEASING/RESERVED`에 `RESERVATION_FAILED`를 기록하고 기존 예약 ID로 해제한다. 해제 확인 중임을 요청자가 확인할 수 있게 하고, Asset HTTP 해제 성공을 확인해 O13 `FAILED/RELEASED`로 종결한 뒤 개설 실패와 예약 해제를 통지한다.
- 취소 접수 결과와 개설 정산은 별개다. 중복 접수나 통지 재시도는 Asset 효과나 논리 정산 이벤트를 추가하지 않는다.

근거와 검증 시나리오는 [상태 흐름과 정산 행렬](OPENING_FLOW.md#1-상태-흐름), [Asset HTTP 계약](../asset-opening-v0.1.0/README.md#http-명령과-결과), [통합 검증 인계](../../../docs/common-platfom/ASSET_COMMUNITY_INTEGRATION_HANDOFF.md#취소-접수와-통지-검증)에 있다.

### 1.2 Q-08 정책 확정 — 후속 계약 반영

2026-12-10 확정(D-V41-17). SpaceRole은 OWNER·ADMIN·MEMBER다. 공간별 가입 방식은 자유 가입·신청 후 승인·초대 전용 중 선택하고 인원 상한은 설정값으로 둔다. #11 그룹 계약과 대응한다.

이 버전의 `SpaceRoleKey`, `SpacePolicy.joinPolicy`·`memberLimit`은 예약 구조이며, 확정된 값과 동작은 후속 계약에 반영한다.

## 2. 미확정 결정 — 값 없이 구조만 예약함

### 2.1 ROADMAP 7.3 B-3 AC 5가 지정한 미결 정책 (V4.1 §14 → Q-36)

| ID | 결정할 것 | 예약한 구조 (값 없음) | 확정 전 동작 (계약) | 상위 |
|---|---|---|---|---|
| C1-P01 | 채널 직속 팀·상위 가입 규칙: TEAM을 CHANNEL 바로 아래 둘 수 있는지, 하위 공간 가입에 상위 공간 멤버십이 필요한지, 상위 탈퇴 시 하위 멤버십 처리(유지·해제), 권한 상속 | `SpacePolicy.parentMembershipRule`(PolicyKey·null), `CommunitySpace` 계층 자리(CREW 부모 GLOBAL·CHANNEL, TEAM 부모 CREW·CHANNEL), `PermissionKey` 상속 여부, feature flag `community.nested-spaces`(기본 OFF), 오류 `COMMUNITY_PARENT_NOT_ALLOWED`·`COMMUNITY_PARENT_MEMBERSHIP_REQUIRED`(결정 후 사용) | **하위 공간 보류.** 부모가 GLOBAL이 아닌 공간(CHANNEL 아래 CREW·TEAM, CREW 아래 TEAM)은 개설하지 않는다(409 `COMMUNITY_POLICY_PENDING`). 그래서 상위 가입 요건·연쇄 처리·상속이 적용될 관계가 생기지 않는다. 네 질문 모두 답을 고르지 않는다. #11 그룹(= 부모 GLOBAL인 CREW)은 영향 없음 | Q-36 |
| C1-P02 | 보존기간: 종료·보관 공간 기록의 보존 기간, 접근 범위(멤버 열람 허용 여부 포함), 삭제·익명화 시점, 이미 종료된 공간에 대한 적용 | `SpacePolicy.retentionPolicy`(PolicyKey·null), `changeSpaceStatus`·`decideSpaceAccess` 설명, `status-changed.v1` | **노출 근거 없음 → 거부.** CLOSED·ARCHIVED 공간 안 기록의 판정은 현재 멤버에게도 DENY `SPACE_INACTIVE`(판정 순서 3단계, 예외 없음). 공간 자체의 식별·상태 정보만 현재 멤버에게 보인다(근거 E5). 되돌릴 수 없는 보존 만료 처리(삭제·익명화)는 값이 없으므로 실행하지 않는다. 보존 기간·열람 범위·삭제 시점은 고르지 않는다 | Q-36 |
| C1-P03 | Discord 동기화: 계정 연결, 역할 동기화 방향·범위, 오류·철회 처리, 실제 API·권한 계약 | `ExternalBinding`(provider·externalKind·status·`syncPolicy` PolicyKey·null), `listSpaceExternalBindings`(조회만), feature flag `community.external-binding`(기본 OFF) | 등록·동기화 API 없음, 목록은 빈 결과, 비공개 정보 자동 전송 금지 | Q-36, Q-22 |
| C1-P04 | 공개 기본값·외부 공유·발견: 공간 발견 정책 값(공개 목록·숨김), 비멤버 노출 범위, 공간 생성 리소스의 기본 visibility·audience, CUSTOM 대상 목록 계약, 외부 공유 | `SpacePolicy.discoveryPolicy`(PolicyKey), `SpacePolicy.defaultPublication`(null 허용), `SpacePolicyInput.discoveryPolicy`, 공통 공개 계약 `customAudienceId`, `getSpace`·`listChildSpaces`·`createSpaceJoinRequest` 설명 | 비멤버에게 공간이 보이지 않는다(404). 공간 검색 경로 없음. 단 #11에 이미 있던 ID 기반 초대 없는 가입 신청은 부모가 GLOBAL인 CREW에 한해 유지한다(근거 E4, AC 3 호환). CHANNEL에 대한 초대 없는 신청은 받지 않는다. 기본 공개값을 추정하지 않으며 생성 요청에 공개값 명시. 기본 상한은 생성 공간(V4.1 §5 확정 방향) | Q-36 |

### 2.2 그 밖의 미결 결정

개설 취소 접수의 API 상세(경로·메서드·응답과 조회의 세부 형식·접수 성공의 HTTP 202 외 상태 코드·멱등 키 규약), 접수 기록 보존 기간·삭제 기준, 요청자 통지 채널과 재시도 규약은 별도 결정으로 남긴다.

| ID | 결정할 것 | 예약한 구조 (값 없음) | 확정 전 동작 (계약) |
|---|---|---|---|
| Q-08 | 잔여 세부 정책: 공간 유형별 역할 적용, 역할→권한 매핑, 마지막 관리자 처리, GLOBAL 아래 CREW 개설 허용 대상 | `SpaceRole.permissions`, `Membership.permissions`, 권한이 필요한 operation, `ActorContext.authority.role` | 권한은 역할에 부여된 `PermissionKey`로만 판정. 마지막 관리 역할 탈퇴는 409. GLOBAL 아래 CREW 개설은 #11 `createGroup`과 같이 허용(기존 계약 기능 유지) |
| C1-P05 | 개설권 소모·거래·양도, 공간 유형별 허용 개설 경로 | `OpeningMethod`, `SpaceOpeningCreate.entitlementItemRef`, `opening-settled.v1` | CREW·TEAM은 PERMISSION만. CHANNEL은 PERMISSION(관리자 위임) 또는 ENTITLEMENT_ITEM. 소모는 확정 시 1회 |
| C1-P06 | 승인된 AI 이벤트의 공간 개설 승인 범위(관리자 승인 범위) | `OpeningMethod.AI_EVENT`, `SpaceOpeningCreate.aiEventRef`, scope `community.opening:system`(허용 클라이언트 없음), feature flag `community.opening.ai-event`(기본 OFF) | 409 `COMMUNITY_OPENING_METHOD_NOT_ALLOWED` |
| Q-14 | 계정 탈퇴 반영(V4.1 §13 "탈퇴 반영" 중 계정 탈퇴, C-06c) | `MembershipEndReason`(LEFT·REMOVED만), `member-left.v1` reason | 계정 탈퇴 사유 없음(보류). 공간 탈퇴·내보내기·권한 변경은 지금 반영 |
| Q-29 | 봉투 1.2.0 세부: actorRef 위치(`data.actor`+actorKind 권장), 생산자 허용 목록 방식 | `ActorContext`(actorKind 없음), 봉투 1.2.0 제안(허용 목록에 community만 추가) | AI 행위자는 SYSTEM 실행자로만 표현. actorKind는 결정 후 선택 필드로 추가 |
| Q-36 | 관리자 승인 범위(고위험 조치 승인 절차) | `adminChangeSpaceStatus` 설명 | 사유 필수 + 감사(V41-C2). 2인 승인 등은 정하지 않음 |
| D-B16 | 관리자 권한 매트릭스 | `community.space:admin` scope(역할 매핑 없음), CHANNEL `PERMISSION` 개설 위임 권한 | 역할 매핑 없음 |
| E1-D04 | 초대 만료 기간(e1에서 이어짐) | `Invitation.expiresAt`, `invitation-created.v1.expiresAt` | null |

## 3. 이 초안의 기술 선택 (리뷰에서 승인·변경)

추천안 없이 사용자 결정이 필요한 항목은 위 표에 있다. 아래는 계약 리뷰(Codex)에서 바꿀 수 있는 기술 선택이다.

| 선택 | 내용 | 대안 |
|---|---|---|
| #11 그룹 경로 호환 | `/api/v1/groups/**` 호환 경로를 두지 않는다. #11 그룹은 구현·발행 이력이 없어 소비자가 없다(MIGRATION_PLAN 5장). ID 의미만 보존한다 | 호환 경로를 두고 공간 API로 위임 |
| 존재 숨김 | 접근 불가와 미존재를 같은 404로 응답. 403은 공간이 보이는데 행동 권한만 없을 때 | 403으로 구분(존재가 드러남) |
| GLOBAL 멤버십 | GLOBAL은 멤버십 행이 없다(로그인 사용자 전체). 이벤트도 없다 | 모든 사용자에게 GLOBAL 멤버십 행 생성 |
| CHANNEL 명의 행위 | PrincipalRef에 채널 유형이 없어(T-A 1.0.0 유지) CHANNEL 초대·승인은 principal USER + authority(채널 역할)로 기록 | PrincipalRef에 SPACE 유형 추가(platform-common 변경, V4.1 §11 "PrincipalRef 계약 유지"와 충돌) |
| 개설 요청 리소스 | 개설은 `SpaceOpening` 리소스로 받고, 공간 ID를 요청 때 미리 정해 이벤트 파티션 키를 하나로 유지 | 공간 생성 API + 별도 Asset 사가 |
| Asset 연동 | community가 Asset 예약·확정·해제를 동기 호출(멱등 키 = openingId), 결과는 `opening-settled.v1`로 남김. Asset 인터페이스는 V41-A1에서 정함(OPENING_FLOW 3장). 예약 결과 미확인 건의 `NOT_RESERVED` 종결은 Asset의 예약 키 차단 보장(지연 요청 불성립)에 의존하며, 보장이 없으면 비종결을 유지한다 | Kafka 사가(명령 토픽) |
| 정책 이벤트 | `community.policy.events`(EVENT_CONTRACT_PLAN 8.3 후보)를 채택하고 값은 싣지 않는다 | `community.space.events`에 포함 |
| 접근 판정 API | 데이터 소유 서비스용 `decideSpaceAccess`(멤버십·권한·상태만). 리소스 공개 판정은 소유 서비스 몫 | community가 리소스 공개까지 판정(데이터 소유 원칙과 충돌) |
| 미결 값 자리 | e1과 같은 `PolicyKey` 패턴 | 필드 자체를 두지 않음 |
