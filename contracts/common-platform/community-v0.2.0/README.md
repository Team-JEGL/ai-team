# Community/Privacy 계약 community-v0.2.0 (C0)

작성 2026-12-23 · 상태 **계약 작성, 독립 리뷰 대기** · 작성 Claude.

[community-v0.1.0](../community-v0.1.0/README.md)(V41-C1, 2026-12-07 승인·병합)을 바탕으로 사용자 결정(2026-12-23)을 반영한 새 버전이다. v0.1.0 폴더는 고치지 않았다(D-V41-97).

## v0.1.0에서 바뀐 것

| 결정 | 내용 | 반영 |
|---|---|---|
| Q-08 확정(D-V41-17) | SpaceRole OWNER·ADMIN·MEMBER, 가입 방식 3종, 인원 상한 설정값 | `SpaceRoleKey`·`JoinPolicy`·`MemberLimit` enum·스키마, 이벤트 `roleKey`·`joinPolicy`, 예시의 `Q08_*` 자리표시자를 확정값으로 교체 |
| D-V41-92 (CD1) | 1차 개설은 GLOBAL 아래 CREW·`PERMISSION`만. CHANNEL(관리자 위임)·개설권(O4~O14)은 2차 | operation별 `x-phase`, flag `community.opening.channel`·`community.opening.entitlement-item`(기본 OFF), [PHASES](PHASES.md) |
| D-V41-93 (CD2) | OWNER 전부, ADMIN은 정책 변경·OWNER 이전을 뺀 관리, MEMBER는 조회·탈퇴. CREW 개설은 로그인 사용자 누구나, 사용자당 개설 수 상한 설정값 | `SpaceRoleKey.x-role-permissions`, `PermissionKey`에 `SPACE_OWNERSHIP_TRANSFER` 추가, 409 `COMMUNITY_SPACE_LIMIT_EXCEEDED`, [ROLES](ROLES.md) |
| D-V41-94 (CD3) | 초대·승인 때 social 내부 관계 일괄 조회로 차단 확인, 차단이면 존재를 숨긴 채 거부, 방향 비노출 | `createSpaceInvitation`·`acceptSpaceInvitation`·`approveSpaceJoinRequest`, 두 목록 제외 규칙, 404 `COMMUNITY_INVITEE_NOT_FOUND`, 503, [ACCESS_DECISION](ACCESS_DECISION.md) 4장 |
| D-V41-95 (CD3 권한) | 클라이언트 `svc-community`에 `social.relationship.internal:read` 허용 | `auth-service/scopes.yaml`(이 폴더 사본) |
| D-V41-96 (CD4) | 초대 만료 7일(설정값), 만료 초대 수락은 409 `COMMUNITY_INVITATION_NOT_PENDING` | `Invitation.expiresAt`(null 없음), `invitation-created.v1.expiresAt` |
| D-V41-97 (CD7) | 새 폴더, v0.1.0 보존, 이벤트 스키마의 common-contracts 승격은 2차 | 이 폴더. 봉투 참조를 1.2.0 제안 사본에서 **1.5.0 배포본**으로 정리([PLATFORM_COMMON_CHANGES](PLATFORM_COMMON_CHANGES.md)) |

**이번 범위 밖(표시만).**
- web-bff 중계(CD5): 사용자 경로 `/api/v1/spaces/**`, `/api/v1/me/spaces`, `/api/v1/me/space-invitations/**`, `/api/v1/space-openings/**`의 세션 위임 중계는 **C3** web-bff PR에서 한다. 관리자·서비스 간 경로는 중계하지 않는다.
- `community.space:admin` 발급 조건(CD6): 기존 관리자 scope와 같은 HUMAN+ADMIN+MFA+재조회로 가정한다. **D-B16 확정 대기.**
- auth-service 실제 등록(community scope, `svc-community`)과 Kafka 토픽·ACL은 C3에서 한다.
- social-service 코드 PR: social-service 허용 클라이언트 목록(`allowedInternalLookupClients`)에 `svc-community`를 추가해야 한다. social-service는 허용 클라이언트를 코드에 고정하므로 auth 등록만으로는 community의 관계 조회가 403이 된다. `svc-user`를 추가한 social-service #6과 같은 형태의 PR이 필요하다.

## 입력 (고정)

| 입력 | 버전 |
|---|---|
| 계약 형식·검증기 | `contracts/common-platform/v0.1.0-draft/` (T-0). 수정하지 않았다 |
| 공통 참조 모델·봉투·Problem·공통 공개 계약 | platform-common main `c51cb9c`(#9): `common-contracts` 1.0.0 스키마 5종, 봉투 **1.5.0**, `resource-publication` 1.0.0 |
| 바탕 계약 | `community-v0.1.0`(수정하지 않음) |
| 대체 대상(superseded) | `e1-v0.1.0/social-service/`의 그룹 부분(ai-team #11). 수정하지 않았다 |
| auth scope 기준 | `e1-v0.1.0/auth-service/scopes.yaml`. 이 폴더 사본과의 차이는 D-V41-95 한 가지다 |

## 구성

| 경로 | 내용 |
|---|---|
| `community-service/openapi/community-service.openapi.yaml` | 0.2.0. 경로 21개, operation 27개(1차 25, 2차 2) |
| `community-service/events/` | 이벤트 8종(`community.space.events` 3, `community.membership.events` 4, `community.policy.events` 1)과 예시 55건(valid 20, invalid 35) |
| `platform-common/schemas/` | 배포본 사본 7종: T-A 1.0.0 5종, 봉투 1.5.0, `resource-publication` 1.0.0(원본과 일치 검사) |
| `platform-common/openapi/common-components.yaml` | v0.1.0-draft 공통 컴포넌트 사본(그대로) |
| `platform-common/examples/` | 봉투 1.5.0이 community 이벤트를 받고 목록 밖 서비스를 거부함(4건), 공통 공개 계약 예시(Q-04 매핑 3건 포함, 16건). 20건(valid 9, invalid 11). 폴더 전체 예시는 75건(valid 29, invalid 46) |
| `auth-service/scopes.yaml` | e1 scope 카탈로그 + community audience·scope 6개(제안) + `svc-community`(D-V41-95) |
| `tools/check-community.mjs` | T-0 검증기가 보지 않는 보조 검사(A~K) |
| `tools/check-opening-matrix.py` | OPENING_FLOW 1.1 상태별 필드 조합 표 기준 개설 조회·정산 이벤트 전수 검증(v0.1.0과 같음) |
| [ROLES](ROLES.md) | 역할→권한 표, 대상 규칙, CREW 개설 상한 (D-V41-93) |
| [PHASES](PHASES.md) | operation·개설 행·계약 테스트의 1차·2차 구분 (D-V41-92) |
| [TRACEABILITY](TRACEABILITY.md) | V4.1 §5 항목별 대응표, #11 그룹 계약 100% 대응표 |
| [OPENING_FLOW](OPENING_FLOW.md) | 개설 흐름과 상태별 필드 조합 표 O1~O14(1차는 O1~O3) |
| [ACCESS_DECISION](ACCESS_DECISION.md) | 노출 근거 E1~E7, 판정 순서, 차단 확인(4장) |
| [PLATFORM_COMMON_CHANGES](PLATFORM_COMMON_CHANGES.md) | platform-common 반영 상태(봉투 1.5.0·공통 공개 계약 배포본), Q-04 매핑 |
| [DECISIONS_PENDING](DECISIONS_PENDING.md) | 확정 반영(Q-08, D-V41-92~97), 예약(C1-P01~P06, Q-14 등), 기술 선택 |
| [CONTRACT_TESTS](CONTRACT_TESTS.md) | CT-01~CT-29(v0.1.0), CT-30~CT-38(C0 결정) |
| [VERIFICATION](VERIFICATION.md) | 검증 명령과 결과 |

## 이벤트 type과 Topic

v0.1.0과 같다. 파티션 키는 모두 `spaceId`다.

| Topic | 이벤트 | 대체하는 #11 이벤트 |
|---|---|---|
| `community.space.events` | `community.space.created.v1`, `community.space.status-changed.v1`, `community.space.opening-settled.v1` | `social.group.created.v1` |
| `community.membership.events` | `community.membership.member-joined.v1`, `…member-left.v1`, `…role-changed.v1`, `…invitation-created.v1` | `social.group.member-joined.v1`, `…member-left.v1`, `…role-changed.v1`, `…invitation-created.v1` |
| `community.policy.events` | `community.policy.updated.v1` | — (신규) |

v0.1.0과 달라진 이벤트 데이터: `roleKey`·`joinPolicy`가 enum으로 좁아졌고 `invitation-created.v1.expiresAt`이 null을 받지 않는다. 발행·구현 이력이 없어 소비자 영향이 없다.
1차 community-service가 실제로 내는 정산 이벤트(`opening-settled.v1`)는 O2·O3(PERMISSION)뿐이다.

## 오류 코드

| code | 상태 | 뜻 |
|---|---|---|
| `COMMUNITY_SPACE_NOT_FOUND`, `COMMUNITY_MEMBERSHIP_NOT_FOUND`, `COMMUNITY_OPENING_NOT_FOUND`, `COMMUNITY_INVITATION_NOT_FOUND`, `COMMUNITY_JOIN_REQUEST_NOT_FOUND` | 404 | 없음 또는 접근 불가(존재 숨김). 초대·가입 신청은 차단 관계일 때도 같다(D-V41-94) |
| `COMMUNITY_INVITEE_NOT_FOUND` | 404 | **신규(C0).** 초대받을 사용자가 없거나 초대하는 사용자와 차단 관계다(같은 응답, D-V41-94) |
| `COMMUNITY_PERMISSION_DENIED` | 403 | 대상은 보이지만 행동 권한(Permission)이 없거나 대상 규칙(ROLES 3장)에 걸림 |
| `COMMUNITY_SPACE_FULL`, `COMMUNITY_ALREADY_MEMBER`, `COMMUNITY_JOIN_NOT_ALLOWED`, `COMMUNITY_LAST_MANAGER`, `COMMUNITY_INVITATION_NOT_PENDING` | 409 | #11 그룹 오류 대체(TRACEABILITY 2.4). `COMMUNITY_INVITATION_NOT_PENDING`은 만료된 초대에도 쓴다(D-V41-96) |
| `COMMUNITY_SPACE_LIMIT_EXCEEDED` | 409 | **신규(C0).** 사용자당 CREW 개설 수 상한(서버 설정 `community.crew.max-open-per-user`) 도달(D-V41-93) |
| `COMMUNITY_SPACE_STATUS_CONFLICT` | 409 | 허용되지 않은 상태 전이, 종료 공간 쓰기 |
| `COMMUNITY_POLICY_PENDING` | 409 | 결과가 미결 정책에 달린 기능을 결정 전에 요청함(하위 공간 개설, C1-P01, flag `community.nested-spaces` OFF) |
| `COMMUNITY_PARENT_NOT_ALLOWED`, `COMMUNITY_PARENT_MEMBERSHIP_REQUIRED` | 409 | 계층·상위 가입 규칙. C1-P01 결정 후에만 쓴다(자리 예약) |
| `COMMUNITY_OPENING_METHOD_NOT_ALLOWED` | 409 | 허용되지 않은 개설 경로. 1차에는 CHANNEL·`ENTITLEMENT_ITEM`·`AI_EVENT` 요청(D-V41-92, C1-P05·C1-P06) |
| `COMMUNITY_ENTITLEMENT_IN_USE` | 409 | 같은 개설권 아이템을 쓰는 다른 진행 중 요청(2차) |
| `DEPENDENCY_UNAVAILABLE` | 503 | 공통 코드. 초대·승인 때 social 관계 확인 실패(D-V41-94) |

## 서버 설정값 (수치는 운영 설정, 이 계약은 정하지 않음)

| 설정 | 뜻 | 근거 |
|---|---|---|
| `community.invitation.ttl` | 초대 만료 기간. **기본 P7D** | D-V41-96 |
| `community.space.member-limit.max` | 모든 공간의 인원 상한 최대값 | D-V41-17 |
| `community.space.member-limit.default` | 개설 때 memberLimit을 생략하면 쓰는 값 | D-V41-17 |
| `community.crew.max-open-per-user` | 사용자당 CREW 개설 수 상한 | D-V41-93 |

## Feature flag (기본 OFF)

| flag | 대상 | 해제 조건 |
|---|---|---|
| `community.opening.channel` | **신규(C0).** CHANNEL 개설(관리자 위임 `PERMISSION`) | 2차. D-B16 결정 |
| `community.opening.entitlement-item` | **신규(C0).** 개설권 경로 `ENTITLEMENT_ITEM`(O4~O14) | 2차. Asset A2(예약·확정·해제·fence) |
| `community.opening.ai-event` | AI_EVENT 개설 경로 | C1-P06 결정 |
| `community.external-binding` | 외부 연동(Discord) 등록·동기화 | C1-P03 결정, Discord API·권한 계약 검토 |
| `community.nested-spaces` | 부모가 GLOBAL이 아닌 공간(채널 아래 크루·팀, 크루 아래 팀) 개설 | C1-P01 결정(채널 직속 팀, 상위 가입 요건, 상위 탈퇴 시 하위 멤버십 처리, 권한 상속) |

## 이식 시 주의

- 이벤트 스키마는 봉투·PrincipalRef·ResourceRef를 `$id`(URN)로 참조한다. 봉투는 `…:cloudevent-envelope:1.5.0`(platform-common 배포본)이다.
- OpenAPI는 자체 완결이다. 공통 컴포넌트는 `common-components.yaml` 복사본, PrincipalRef·ResourceRef는 `x-schema-id`가 붙은 T-A 사본, SpaceRef·PublicationVisibility·AudienceKind는 `x-published-schema-ref`가 붙은 `resource-publication` 1.0.0 배포본 사본이다(드리프트는 보조 검사가 FAIL로 잡는다).
- 예시의 `C1P0n_*` 값은 미결 정책 자리의 픽스처다. 정책 값이 아니다.
- `community-service/` 폴더는 community-service 저장소의 `contracts/`로 옮긴다(D-V3-11). 이벤트 스키마의 common-contracts 승격은 2차다(D-V41-97).
- e1 `scopes.yaml`의 일부 설명은 YAML flow 매핑 안의 쉼표 때문에 잘려 파싱된다(예: `social.group:write`). e1 항목은 값 그대로 보존해야 해서 고치지 않았다.

## 마이그레이션·롤백

데이터·스키마 마이그레이션 없음. 계약 폴더 추가와 DECISIONS 기록만 있다(v0.1.0 폴더 무변경). 되돌리기는 이 폴더 삭제와 DECISIONS 행 되돌리기로 충분하다. community-service는 아직 구현 전이다.

## 검증

```
cd contracts/common-platform/community-v0.2.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml/dist/index.js>
node tools/check-community.mjs . --e1 ../e1-v0.1.0 --platform-common <c51cb9c common-contracts 스키마 폴더> --yaml <yaml/dist/index.js>
python3 -I tools/check-opening-matrix.py .
# 저장소 전체(패키지별 공식 진입점): scripts/verify-common-platform-contracts.mjs
```

결과는 [VERIFICATION.md](VERIFICATION.md).
