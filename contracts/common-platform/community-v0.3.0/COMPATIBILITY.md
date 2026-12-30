# 호환성, 기존 코드 충돌 근거 및 미생성 인프라 후보 (`community-v0.3.0`, DL-CM01)

기준선:
- 계약: `contracts/common-platform/community-v0.2.0/` (수정하지 않고 보존, `D-V41-97`)
- 서비스 코드: `community-service` 원격 `main` `317b936` (C1·C2 및 후속 PR #1~#6 병합 완료)
- 연계 서비스 코드: `auth-service` `origin/main` `2940bdf`, `user-service` `origin/main` `3fd9711`, `activity-service` `origin/main` `a93e5b8`, `infrastructure` `origin/main` `10ca7ce`

---

## 1. `community-v0.2.0`과의 호환성

- **무변경 보존:** `contracts/common-platform/community-v0.2.0/`의 OpenAPI·이벤트 8종·문서·검증기는 수정하지 않는다.
- **비파괴 확장(Expand-only):**
  - v0.2.0의 경로 21개·operation 27개와 URI·`operationId`가 하나도 충돌하지 않는다(`tools/check-community-v030.mjs` 검증).
  - v0.2.0의 이벤트 8종(`community.space.events` 3종, `community.membership.events` 4종, `community.policy.events` 1종)의 필수 필드·enum 의미를 깨지 않는다.
  - 신규 이벤트 4종은 기존 토픽(`community.space.events`, `community.membership.events`)과 봉투 `1.5.0`(`c51cb9c`)을 그대로 사용한다.
  - 기존 `v0.2.0` operation의 확장 동작(4개 가입 경로의 `409 COMMUNITY_REJOIN_RESTRICTED`, `changeSpaceMemberRole`의 진행 중 선출 취소, `changeSpaceStatus`·`adminChangeSpaceStatus`의 진행 중 승계·안건 취소)은 모두 **feature flag 기본 OFF** 뒤에 격리되어 flag가 `false`인 동안 v0.2.0과 100% 동일하게 동작한다.

### 기존 v0.2.0 operation 동작 확장 요약 (flag ON 시 적용)

| v0.2.0 `operationId` | v0.3.0 확장 동작 | 제어 flag (기본 OFF) |
|---|---|---|
| `createSpaceJoinRequest` | 활성 90일 재가입 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `approveSpaceJoinRequest` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `createSpaceInvitation` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `acceptSpaceInvitation` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `changeSpaceMemberRole` | ① `OWNER` 수동 이전 시 진행 중 선출을 `CANCELLED_OWNER_RETURNED`로 종결 ② AI 공식 모임에서 AI 계정에 `OWNER`·`ADMIN` 부여 시 `403 COMMUNITY_OFFICIAL_SPACE_ROLE_FORBIDDEN` | `community.governance.succession`, `community.official-ai-spaces` |
| `removeSpaceMember` | 탈퇴·내보내기 시 진행 중 선출 후보 무효화; `CM03-D09` 권장안에 따라 일반 `REMOVED`는 90일 제한 미적용 | `community.governance.succession` |
| `changeSpaceStatus` / `adminChangeSpaceStatus` | `CLOSED`·`ARCHIVED` 전이 시 진행 중 승계·일반 안건을 `CANCELLED_SPACE_CLOSED`로 원자적 종결 | `community.governance.succession`, `community.governance.voting` |
| `decideSpaceAccess` | 공식 모임 AI 관리 권한 거부 및 공지 작성 경계 참조(`DL-SO01` `예정`) | `community.official-ai-spaces` |

---

## 2. `community-service` `main` (`317b936`) 및 연계 코드 충돌 근거 (`파일:줄`)

| # | 충돌 항목 | 기존 코드·마이그레이션 근거 (`파일:줄`) | 충돌 내용 및 해결 방향 | 관련 결정 |
|---|---|---|---|---|
| 1 | **비-GLOBAL 공간 소유 주체 `USER` 고정** | `community-service` `src/main/resources/db/migration/V1__spaces.sql:6-7`, `src/main/kotlin/com/github/teamjegl/community/space/SpaceStore.kt:212` | `V1__spaces.sql:6-7`은 `GLOBAL`만 `SYSTEM` 소유이고 나머지 공간은 `USER` 소유로 주석·설계했고, `SpaceStore.kt:212`는 `if (type == SpaceType.GLOBAL) PrincipalType.SYSTEM else PrincipalType.USER`로 하드코딩한다. AI 공식 모임 3종을 서버(`SYSTEM`)가 소유·관리(`Duet-D23`)하거나 선출 공백 중 `SYSTEM` 소유를 쓰려면 `owner_type` 컬럼(또는 공식 모임 정책 테이블) 확장이 필요하다. | `CM03-D01`, `CM03-D10` |
| 2 | **단일 `OWNER` 필수 및 수동 `roleHolder` 전용 이전** | `community-service` `src/main/resources/db/migration/V1__spaces.sql:51-52`, `src/main/kotlin/com/github/teamjegl/community/space/MembershipService.kt:69-78,92,106` | `space_membership_single_owner_idx`는 공간당 활성 `OWNER` 최대 1명을 강제하고, `MembershipService.kt:75,92`는 사용자 `roleHolder`만 `changedBy`로 생성한다. `Duet-D22` 자동 승계·선출 승계는 `ActorContext.system(settings.systemPrincipalId)` 경로를 추가해야 하며, `CM03-D03`에서 강등 역할을 `MEMBER`로 정하면 수동 이전(`ADMIN`, 75행)과 분기해야 한다. | `CM03-D01`, `CM03-D03` |
| 3 | **일반 내보내기(`REMOVED`) vs 90일 추방(`EXPELLED`)** | `community-service` `src/main/kotlin/com/github/teamjegl/community/space/SpaceModels.kt:41`, `MembershipService.kt:98-127`, `event/CommunityEvents.kt:150-169`, `MembershipStore.kt:82-99` | 현행 `MembershipEndReason`은 `LEFT`·`REMOVED`뿐이고 `MembershipStore.kt:88-90`은 종료된 멤버십의 즉시 재가입을 허용한다. `Duet-D26`·`D-V41-73`의 90일 재가입 제한은 확정 추방 전용 테이블(`space_rejoin_restriction`)과 `AdmissionService.kt:37-49,118-124,157-205,212-232`의 4개 진입 경로 검사가 필요하다. | `CM03-D09` |
| 4 | **Phase 2 flag 기동 실패 가드** | `community-service` `src/main/kotlin/com/github/teamjegl/community/CommunitySettings.kt:23-31`, `src/main/resources/application.yml:64-70` | `CommunitySettings.kt:31`은 미구현 flag가 하나라도 `true`이면 기동을 실패시킨다. DL-CM01의 신규 flag 4종도 구현·승인 전까지 기본 `false`로 선언해야 한다. | `README.md` §5 |
| 5 | **보안 경로 화이트리스트 고정** | `community-service` `src/main/kotlin/com/github/teamjegl/community/web/CommunitySecurity.kt:67-84,186-210` | 허용 경로를 `readPaths`·`postPaths`·`patchPaths`·`DELETE`로 명시 고정하고 `anyRequest().denyAll()`을 적용한다. DL-CM01 구현 시 신규 경로 10개를 기존 `community.space:read`·`write`·`admin` 규칙에 추가해야 한다(새 scope 불필요). | `ERROR_CODES.md` |
| 6 | **접속 시각·AI 계정 구분 데이터 부재** | `community-service` `src/main/resources/db/migration/V3__admissions.sql:27-29`, `space/ProfileProjection.kt:45-54`; `user-service` `src/main/kotlin/com/github/teamjegl/user/profile/ProfileOutbox.kt:58`; `auth-service` `src/main/kotlin/com/github/teamjegl/auth/oauth/LoginSessions.kt:19,185-189`; `activity-service` `src/main/resources/db/migration/V1__activity.sql:5` | `community_profile`은 `user_id`만 저장하고 `user.profile.events`는 `actorKind`를 싣지 않는다. `auth-service`는 활성 세션의 토큰 발급 시각만 내부 보유하고 타 서비스 조회 API·이벤트가 없으며, `activity-service` Presence는 미구현(`PB-D-05/06` 미결)이다. | `CM03-D01`, `CM03-D10` |

---

## 3. 미구현 소비자·생산자 목록 (전부 `예정`)

| 서비스 / 작업 | 역할 | 연결 대상 | 상태 |
|---|---|---|---|
| `social-service` (`DL-SO01`) | AI 공식 모임 3종 공지·안내 게시글 작성 및 `decideSpaceAccess`·공식 정책 조회 소비자 | `decideSpaceAccess`, `getSpaceOfficialPolicy` | **`예정`** |
| `ai-agent-service` (`DL-AI03`) | 공식 모임 3종 공지·안내 실행기(AMC-U2) | `DL-SO01` 경유 공지 작성 | **`예정`** |
| `deliberation-service` (`DL-D01a`, 미생성 저장소 `D-V41-121`) | 7인 무작위 배심 확정 추방 명령 생산자(`deliberation.execution.requested.v1`)·재가입 제한 이벤트 소비자 | 90일 재가입 제한 집행, `community.membership.rejoin-restricted.v1` | **`예정`** |
| `moderation-service` (`DL-D01b`, 미생성 저장소 `D-V41-121`) | 15명 미만 독립 모임 운영자 모더레이션 추방·재심 취소(`Duet-D47`) 생산자 | 90일 재가입 제한 집행·`LIFTED_ON_RETRIAL` | **`예정`** |
| `deliberation-service` (`DL-D01c`, `Duet-D31`) | 꺌 신문 법정 기록란 익명 요약 | `Q-14` 재결정 후 | **`예정`** |
| `asset-service` (`DL-AS01b`, `Duet-D26`·`D-V41-118`) | 배심 접수료 20G 0원 가상 원장·에스크로(flag OFF) | `DL-D01a` 연동 | **`예정`** |
| `notification-service` | 승계·선출·안건 종결·재가입 제한·조기 해제 알림 소비자 | 신규 이벤트 4종 | **`예정`** |
| `web-bff` (`DL-BF01`) | DL-CM01 사용자 경로 중계 | `community-governance.openapi.yaml` 사용자 경로 | **`예정`** |

---

## 4. 향후 필요 scope·토픽·ACL 후보 목록 (미생성 — 보고 전용)

본 PR에서는 새 scope·Kafka 토픽·ACL을 **생성하지 않는다**. `auth-service/scopes.yaml`은 `community-v0.2.0`과 동일하게 유지한다. 향후 `DL-A01`·`DL-P01`·`infrastructure` 후속 PR에서 검토할 후보만 기록한다.

| 구분 | 후보 이름 | 용도 | 필요 시점 |
|---|---|---|---|
| **scope 후보** | `auth.liveness.internal:read` (또는 `activity.presence.date:read`, `CM03-D01` 결정에 따름) | `svc-community`가 운영자 `lastActiveDate`(일 단위 날짜, 최소 정보)를 조회하기 위한 `client_credentials` 서비스 전용 scope | `CM03-D01` 확정 후 `DL-A01` |
| **scope 클라이언트 부여 후보** | 기존 `community.access:check`에 `svc-social` 추가 | `social-service`(`DL-SO01`)가 AI 공식 모임 공지 게시 전 공간 접근 판정 호출 | `DL-SO01` 착수 시 `DL-A01` |
| **scope 클라이언트 부여 후보** | 기존 `community.membership:read`에 `svc-deliberation`·`svc-moderation` 추가 | 7인 배심·운영자 모더레이션의 멤버십·활동 15명 미만 판정 조회 | Wave 3 저장소 승인(`D-V41-121`) 후 |
| **Kafka 토픽·ACL 후보** | `infrastructure` `config/kafka/topic-contracts.json`·`acls.json`의 기존 `community.space.events`·`community.membership.events` `eventTypes` 목록에 신규 4종 추가 및 `notification-service` READ ACL | 기존 토픽 재사용(신규 토픽 불필요). 향후 거버넌스 트래픽 분리 필요 시에만 `community.governance.events` 별도 검토 | `community-service` DL-CM01 구현 PR |
| **Kafka 소비 ACL 후보** | `community-service`의 `deliberation.resolution.events` / `moderation.sanction.events` READ ACL | 확정 추방 집행 및 재심 취소(`LIFTED_ON_RETRIAL`) 이벤트 소비 | Wave 3 `DL-D01a`·`DL-D01b` |
| **Kafka 생산/소비 후보** | `auth.liveness.events` (선택, `CM03-D01`에서 이벤트 방식 채택 시) | 일 1회 중복 제거 `userId + activeDate` 경량 신호 전달(IP·세션·시각 제외) | `CM03-D01`에서 이벤트 방식 선택 시 `DL-P01` |
