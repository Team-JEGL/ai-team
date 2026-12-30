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
  - 확정 추방 시에도 기존 `community.membership.member-left.v1`은 `reason: "REMOVED"`를 그대로 사용해 기존 소비자와 호환하고, 같은 트랜잭션·`correlationid`로 `community.membership.rejoin-restricted.v1`(`restrictionReason: "EXPULSION_CONFIRMED"`)을 병행 발행한다.
  - 신규 이벤트 4종은 기존 토픽(`community.space.events`, `community.membership.events`)과 봉투 `1.5.0`(`c51cb9c`)을 그대로 사용한다.
  - 기존 `v0.2.0` operation의 확장 동작은 모두 **feature flag 기본 OFF** 뒤에 격리되어 flag가 `false`인 동안 v0.2.0과 100% 동일하게 동작한다.

### 기존 v0.2.0 operation 동작 확장 요약 (flag ON 시 적용)

| v0.2.0 `operationId` | v0.3.0 확장 동작 | 제어 flag (기본 OFF) |
|---|---|---|
| `createSpaceJoinRequest` | 활성 90일 재가입 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `approveSpaceJoinRequest` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `createSpaceInvitation` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `acceptSpaceInvitation` | `D-V41-94` 차단 확인(404) 후 활성 제한 시 `409 COMMUNITY_REJOIN_RESTRICTED` | `community.membership.rejoin-restriction` |
| `changeSpaceMemberRole` | ① `OWNER` 수동 이전(`ADMIN` 강등 유지) 시 진행 중 선출을 `CANCELLED_OWNER_RETURNED`로 종결 ② AI 공식 모임에서 AI 계정에 `OWNER`·`ADMIN` 부여 시 `403 COMMUNITY_OFFICIAL_SPACE_ROLE_FORBIDDEN` | `community.governance.succession-election`, `community.official-ai-spaces` |
| `removeSpaceMember` | 탈퇴·내보내기 시 진행 중 선출 후보 무효화; `CM03-D09` 권장안에 따라 일반 `REMOVED`는 90일 제한 미적용 | `community.governance.succession-election` |
| `changeSpaceStatus` / `adminChangeSpaceStatus` | `CLOSED`·`ARCHIVED` 전이 시 진행 중 승계·일반 안건을 `CANCELLED_SPACE_CLOSED`로 원자적 종결 | `community.governance.auto-succession`, `community.governance.succession-election`, `community.governance.voting` |
| `decideSpaceAccess` | 공식 모임 AI 관리 권한 거부 및 공지 작성 경계 참조(`DL-SO01` `예정`) | `community.official-ai-spaces` |

---

## 2. `community-service` `main` (`317b936`) 및 연계 코드 충돌 근거 (`파일:줄`)

| # | 충돌 항목 | 기존 코드·마이그레이션 근거 (`파일:줄`) | 충돌 내용 및 해결 방향 | 관련 결정 |
|---|---|---|---|---|
| 1 | **비-GLOBAL 공간 소유 주체 `USER` 고정** | `community-service` `src/main/resources/db/migration/V1__spaces.sql:6-7`, `src/main/kotlin/com/github/teamjegl/community/space/SpaceStore.kt:212` | `V1__spaces.sql:6-7`은 `GLOBAL`만 `SYSTEM` 소유이고 나머지 공간은 `USER` 소유로 설계했고, `SpaceStore.kt:212`는 `if (type == SpaceType.GLOBAL) PrincipalType.SYSTEM else PrincipalType.USER`로 고정한다. AI 공식 모임 3종을 서버(`SYSTEM`)가 소유·관리(`Duet-D23`)하려면 `owner_type` 컬럼 또는 공식 정책 테이블 확장이 필요하다. | `CM03-D01`, `CM03-D10` |
| 2 | **단일 `OWNER` 필수, 수동 `roleHolder` 이전(`ADMIN` 강등) 및 `OWNER` 제거 금지** | `community-service` `src/main/resources/db/migration/V1__spaces.sql:51-52`, `src/main/kotlin/com/github/teamjegl/community/space/MembershipService.kt:69-78,92,106`, `community-v0.2.0/ROLES.md:52` | `space_membership_single_owner_idx`는 공간당 활성 `OWNER` 최대 1명을 강제하고 `MembershipService.kt:75,92`는 수동 `roleHolder` 이전(`ADMIN` 강등)만 지원하며 `:106`은 `OWNER` 탈퇴를 막는다. 자동 승계와 선출 승계는 `ActorContext.system` 경로와 이전 `OWNER`→`MEMBER` 강등(`D-V41-130` 확정)을 추가하고 수동 이전 `ADMIN`은 유지하며, `OWNER` 계정 탈퇴·정지·추방 확정 시에는 자동 제거하지 않고 보류+관리자 알림을 기본 동작으로 둔다(`CM03-D13`). | `D-V41-130`, `CM03-D01`, `CM03-D13` |
| 3 | **일반 내보내기(`REMOVED`) vs 90일 추방 및 `membership_version` 재가입 판별 불가** | `community-service` `src/main/kotlin/com/github/teamjegl/community/space/SpaceModels.kt:41`, `MembershipService.kt:98-127`, `MembershipStore.kt:88-90,105`, `event/CommunityEvents.kt:150-169`, `AdmissionService.kt:37-49,118-124,157-205,212-232` | `MembershipStore.kt:105`는 역할만 바뀌어도 `membership_version`을 증가시키므로 재가입 판별에 쓸 수 없다. 대신 가입·재가입 때만 갱신되는 `joined_at`(`MembershipStore.kt:88-90`)을 `targetJoinedAt`으로 대조한다. `AdmissionService` 4개 경로에 90일 재가입 제한 검사를 추가하고 `member-left.v1`은 `REMOVED` 유지 + `rejoin-restricted.v1`을 병행 발행한다. | `CM03-D09`, `CM03-D14` |
| 4 | **Phase 2 flag 기동 실패 가드** | `community-service` `src/main/kotlin/com/github/teamjegl/community/CommunitySettings.kt:23-31`, `src/main/resources/application.yml:64-70` | `CommunitySettings.kt:31`은 미구현 flag가 하나라도 `true`이면 기동을 실패시킨다. DL-CM01 신규 flag 6종도 기본 `false`로 선언한다. | `README.md` §5 |
| 5 | **보안 경로 화이트리스트 고정** | `community-service` `src/main/kotlin/com/github/teamjegl/community/web/CommunitySecurity.kt:67-84,186-210` | 허용 경로를 명시 고정하고 `anyRequest().denyAll()`을 적용한다. DL-CM01 구현 시 신규 경로 11개를 기존 `community.space:read`·`write`·`admin`·`community.access:check` 규칙에 추가한다(새 scope 미생성). | `ERROR_CODES.md` |
| 6 | **접속 날짜 공급 부재 및 AI 계정 구분 데이터 부재** | `community-service` `V3__admissions.sql:27-29`, `ProfileProjection.kt:45-54`; `user-service` `ProfileOutbox.kt:58`; `auth-service` `oauth/LoginSessions.kt:185-189`; `activity-service` `V1__activity.sql:5` | `auth-service` `oauth/LoginSessions.kt:185-189`는 만료·폐기된 세션을 집계에서 제외하고 타 서비스 조회 API가 없어 14일 미접속 판정에 바로 쓸 수 없다. `D-V41-129`에 따라 `auth-service` 선행 작업도 **`OWNER`·`ADMIN`만** 날짜 1개 보관·전달(역할 해제 시 삭제, 전체 계정 저장·이벤트 이력 금지)로 한정하며 대상자 동기화 방식은 `CM03-D01` 선행 설계 항목으로 둔다. `community_profile`과 `user.profile.events`에는 `actorKind`가 없다. | `D-V41-129`, `CM03-D01`, `CM03-D10` |

---

## 3. 미구현 소비자·생산자 목록 (전부 `예정`)

| 서비스 / 작업 | 역할 | 연결 대상 | 상태 |
|---|---|---|---|
| `social-service` (`DL-SO01`) | AI 공식 모임 3종 공지·안내 게시글 작성 및 `decideSpaceAccess`·`getSpaceOfficialPolicyInternal` 소비자 | `decideSpaceAccess`, `getSpaceOfficialPolicyInternal` | **`예정`** |
| `ai-agent-service` (`DL-AI03`) | 공식 모임 3종 공지·안내 실행기(AMC-U2) | `DL-SO01` 경유 공지 작성 | **`예정`** |
| `deliberation-service` (`DL-D01a`, 미생성 저장소 `D-V41-121`) | 7인 무작위 배심 확정 추방 명령 생산자(`deliberation.execution.requested.v1`)·재가입 제한 이벤트 소비자 | 90일 재가입 제한 집행(`targetJoinedAt`), `community.membership.rejoin-restricted.v1` | **`예정`** |
| `moderation-service` (`DL-D01b`, 미생성 저장소 `D-V41-121`) | 공간 미연결 독립 모임 운영자 모더레이션 추방·재심 취소(`Duet-D47`) 생산자 | 90일 재가입 제한 집행·`LIFTED_ON_RETRIAL` | **`예정`** |
| `deliberation-service` (`DL-D01c`, `Duet-D31`) | 꺌 신문 법정 기록란 익명 요약 | `Q-14` 재결정 후 | **`예정`** |
| `asset-service` (`DL-AS01b`, `Duet-D26`·`D-V41-118`) | 배심 접수료 20G 0원 가상 원장·에스크로(flag OFF) | `DL-D01a` 연동 | **`예정`** |
| `notification-service` | 승계·선출·안건 종결·재가입 제한·조기 해제 알림 소비자 | 신규 이벤트 4종 | **`예정`** |
| `web-bff` (`DL-BF01`) | DL-CM01 사용자 경로 중계 | `community-governance.openapi.yaml` 사용자 경로 | **`예정`** |

---

## 4. 향후 필요 scope·토픽·ACL 후보 목록 (미생성 — 보고 전용)

본 PR에서는 새 scope·Kafka 토픽·ACL을 **생성하지 않는다**. `auth-service/scopes.yaml`은 `community-v0.2.0`과 동일하게 유지한다. 향후 `DL-A01`·`DL-P01`·`infrastructure` 후속 PR에서 검토할 후보만 기록한다.

| 구분 | 후보 이름 | 용도 | 필요 시점 |
|---|---|---|---|
| **scope 후보** | `auth.liveness.internal:read` (`CM03-D01` 확정 시) | `svc-community`가 **`OWNER`·`ADMIN` 대상자만** 대상으로 일 단위 마지막 접속 날짜(`YYYY-MM-DD`, 만료·폐기 세션 포함, `D-V41-129`)와 관측 시작일·관측 완료일·임명 회차 번호를 동기화하고 확정 직전에 조회하기 위한 `client_credentials` 서비스 전용 scope(전체 계정 저장·조회 금지, 대상자 등록·역할 해제 시 삭제 방식은 `CM03-D01` 선행 설계 항목) | PR 2(접속 날짜 수신) 전 `DL-A01` |
| **scope 클라이언트 부여 후보** | 기존 `community.access:check`에 `svc-social` 추가 *(또는 별도 `community.official-policy:read` scope 분리 검토)* | `social-service`(`DL-SO01`)가 AI 공식 모임 공지 게시 전 `decideSpaceAccess`와 `getSpaceOfficialPolicyInternal` 호출 | `DL-SO01` 착수 시 `DL-A01` |
| **scope 클라이언트 부여 후보** | 기존 `community.membership:read`에 `svc-deliberation`·`svc-moderation` 추가 | 7인 배심·독립 모임 운영자 모더레이션의 멤버십·가입 시각(`joined_at`) 조회 | Wave 3 저장소 승인(`D-V41-121`) 후 |
| **Kafka 토픽·ACL 후보** | `infrastructure` `config/kafka/topic-contracts.json`·`acls.json`의 기존 `community.space.events`·`community.membership.events` `eventTypes` 목록에 신규 4종 추가 및 `notification-service` READ ACL | 기존 토픽 재사용(신규 토픽 불필요) | `community-service` DL-CM01 구현 PR |
| **Kafka 소비 ACL 후보** | `auth-service`의 기존 `community.membership.events`·`community.space.events` READ ACL (`CM03-D01`에서 이벤트 기반 대상자 동기화 채택 시) | `auth-service`가 `OWNER`·`ADMIN` 부여·해제·공간 종료를 감지해 **대상자만** 등록·삭제(전체 계정 접속 이벤트 토픽은 `D-V41-129` 범위 밖이므로 생성하지 않음) | PR 2 전 `CM03-D01` 확정 시 |
| **Kafka 소비 ACL 후보** | `community-service`의 `deliberation.resolution.events` / `moderation.sanction.events` READ ACL | 확정 추방 집행(`targetJoinedAt`) 및 재심 취소(`LIFTED_ON_RETRIAL`) 이벤트 소비 | Wave 3 `DL-D01a`·`DL-D01b` |

> **참고 (`D-V41-129` 범위 제한):** 전체 계정의 접속 날짜 저장이나 접속 이벤트 이력 토픽(예: `auth.liveness.events`)은 사용자 결정 `D-V41-129`의 범위 밖이므로 후보 목록에서 제외한다. 전체 계정 저장이 필요해지면 별도 사용자 결정을 먼저 받아야 한다.
