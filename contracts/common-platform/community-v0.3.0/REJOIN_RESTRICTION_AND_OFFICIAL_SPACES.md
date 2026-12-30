# 추방 후 90일 재가입 제한 및 AI 공식 모임 3종 정책 경계 (`community-v0.3.0`, DL-CM01)

근거: `Duet-D26`·`D-V41-73`·`DC-06`·`D-V41-118`(추방 후 90일 재가입 제한 및 접수료 20G 0원 가상 원장·flag OFF 경계), `Duet-D23`·`D-V41-28`·`D-V41-92`(AI 공식 모임 3종 정책 경계 및 `게시` 권한 한정).

---

## 1. 추방 후 90일 재가입 제한 (`Duet-D26`, `D-V41-73`, `DC-06`)

### 1.1 책임 경계 (`예정` 분리)
- **`community-service` 책임 (본 계약 범위):** 확정 추방 집행 시 90일(`community.rejoin-restriction.duration`, 기본 `P90D`, 가설 시뮬레이션 값) 재가입 제한 레코드 생성, 대기 중인 가입 신청·초대 정리, 모든 가입 경로(4종)에서의 제한 집행, 만료·조기 해제 상태 전이 및 이벤트 발행.
- **`deliberation-service` (`DL-D01a`, `예정`) · `moderation-service` (`DL-D01b`, `예정`):** 7인 무작위 배심(`Duet-D25`, `Q-19`), 활동 15명 미만 공간 연결 모임의 상위 채널 배심 풀 및 **공간에 연결되지 않은 독립 모임(규모 무관)의 운영자 모더레이션**(`Duet-D27`, `DC-06`), 소명·의결·항소 종료 확정(`D-V41-73`), 재심 취소(`Duet-D47`)는 Wave 3 소관이며 본 계약에서 구현하지 않는다.
- **배심 접수료 20G (`Duet-D26`, `D-V41-118`, `예정`):** 실재화 이동은 **0원 가상 원장·flag OFF**가 확정돼 있으며(`D-V41-118`), 접수료·에스크로는 `DL-D01a`·`DL-AS01b`(`예정`)에서 다룬다.

### 1.2 상태 전이 (`RejoinRestrictionStatus`)

| 상태 | 성격 | 진입 조건 | 허용 다음 상태 |
|---|---|---|---|
| `ACTIVE` | 활성 제한 | 확정 추방 집행(`sourceCaseId` 멱등 키, `restrictedUntil = restrictedAt + P90D`) | `EXPIRED`, `LIFTED_ON_RETRIAL`, `LIFTED_BY_ADMIN` |
| `EXPIRED` | 종결 | `now >= restrictedUntil` 도달(조회·가입 시점 즉시 만료 판정 + 선택적 정리 배치) | 없음(종결) |
| `LIFTED_ON_RETRIAL` | 종결 | Wave 3 재심 취소 확정(`Duet-D47`, `retrialReferenceId` 필수, `예정`) | 없음(종결) |
| `LIFTED_BY_ADMIN` | 종결 | 플랫폼 관리자 예외 해제(`adminAuditRequestId`·사유 필수, V41-C2 감사, `CM03-D12`) | 없음(종결) |

- **기존 일반 내보내기(`removeSpaceMember`, `REMOVED`)와의 구분 (`CM03-D09`):**
  - 현행 `community-service` `MembershipService.kt:98-127`·`SpaceModels.kt:41`의 `REMOVED`는 소명·항소 없는 관리자 단발 내보내기다.
  - `CM03-D09` 권장안은 **확정 추방(`EXPELLED`)에만 90일 제한**을 적용하고 일반 `REMOVED`는 v0.2.0 호환(제한 없음)을 유지한다.
- **`member-left.v1` 이벤트 사유 호환:**
  - `community-v0.2.0`의 `community.membership.member-left.v1`은 `reason` enum을 `LEFT`·`REMOVED`로 고정하고 있다.
  - 따라서 확정 추방으로 활성 멤버십을 종료할 때는 기존 소비자 호환을 깨지 않도록 **`community.membership.member-left.v1`을 `reason: "REMOVED"`(`removedBy: SYSTEM` 또는 운영자)**로 발행하고, 같은 Outbox 트랜잭션·같은 `correlationid`로 **`community.membership.rejoin-restricted.v1`(`restrictionReason: "EXPULSION_CONFIRMED"`)**을 함께 발행한다.
- **추방 대상이 현재 `OWNER`인 경우 (`CM03-D13`):**
  - `ROLES.md:52`와 `MembershipService.kt:106`은 `OWNER` 제거를 금지한다. 확정 추방 대상이 `OWNER`이면 운영자 없는 모임이 생기지 않도록 **자동 집행을 보류하고 플랫폼 관리자에게 알림**을 남긴다(상세 전환 절차는 `CM03-D13`에서 결정).

### 1.3 4개 가입 경로 일관 차단 및 차단 확인(`D-V41-94`) 우선순위

활성 제한(`status == ACTIVE && now < restrictedUntil`)이 있는 `(spaceId, userId)` 쌍에 대해 기존 `v0.2.0` 가입·초대 4개 경로 모두를 일관 차단한다.

| 기존 v0.2.0 operation | 검사 순서 | 제한 중 응답 | 비고 |
|---|---|---|---|
| `createSpaceJoinRequest` (`OPEN` 즉시 가입 포함) | 공간 상태·`joinPolicy` 확인 → 활성 재가입 제한 확인 → 정원 확인 | `409 COMMUNITY_REJOIN_RESTRICTED` | `AdmissionService.kt:37-49` 확장; 당사자 본인 요청 |
| `approveSpaceJoinRequest` | 관리자 권한 확인 → **차단 확인(`D-V41-94`, 차단 시 `404`)** → 활성 재가입 제한 확인 | `409 COMMUNITY_REJOIN_RESTRICTED` | 추방 시 기존 대기 신청은 자동 `REJECTED` 정리 + 방어적 재검사 |
| `createSpaceInvitation` | 관리자 권한 확인 → **차단 확인(`D-V41-94`, 차단 시 `404`)** → 프로필 존재 확인 → 활성 재가입 제한 확인 | `409 COMMUNITY_REJOIN_RESTRICTED` | 차단 사실·방향 비노출 규칙(`D-V41-94`)이 90일 제한보다 항상 우선 |
| `acceptSpaceInvitation` | 수신자 확인 → **차단 확인(`D-V41-94`, 차단 시 `404`)** → 초대 상태·만료 확인 → 활성 재가입 제한 확인 | `409 COMMUNITY_REJOIN_RESTRICTED` | 추방 시 기존 대기 초대는 자동 `REVOKED` 정리 + 방어적 재검사 |

### 1.4 동시 요청·중복 집행·재가입 판별(`targetJoinedAt`) 및 집행 전 자진 탈퇴(`CM03-D14`)
- **대기 신청·초대 정리:** 확정 추방 집행 트랜잭션(`spaces.lock(spaceId)`) 안에서 해당 `(spaceId, userId)`의 `PENDING` 가입 신청은 `REJECTED`, `PENDING` 초대는 `REVOKED`로 함께 정리한다(`AdmissionStore.kt:104-120` 패턴 확장).
- **중복 집행 방지:** 멱등 키 `UNIQUE(space_id, user_id, source_case_id)`로 동일 추방 사건의 중복 집행 시 기존 제한 레코드를 유지하고 이벤트를 중복 발행하지 않는다.
- **과거 결론 재집행 금지 (`targetJoinedAt`, `GGYAAL_EXPANSION.md:67`):**
  - `MembershipStore.kt:105`의 `membership_version`은 역할만 바뀌어도(`MEMBER ↔ ADMIN`) 증가하므로 재가입 여부를 판별하는 데 **사용하지 않는다**(사용하면 심의 중 역할이 바뀐 대상의 확정 추방이 오거부된다).
  - 대신 `MembershipStore.kt:88-90`에서 가입·재가입 때만 갱신되는 **`space_membership.joined_at`**을 가입 회차 식별자(`targetJoinedAt`)로 대조한다.
  - 현재 활성 멤버십의 `joined_at != targetJoinedAt`이면 이미 탈퇴 후 새로 가입한 회차이므로 **과거 추방 결론을 재집행하지 않고 거부**한다. 반대로 심의 중 역할만 바뀐 경우 `joined_at == targetJoinedAt`이므로 확정 추방이 정상 집행된다.
- **집행 전 자진 탈퇴 및 심의 중 탈퇴 후 재가입 (`CM03-D14`):** 확정 추방 집행이 도착하기 전에 대상자가 이미 스스로 탈퇴(`ended_at IS NOT NULL`)했거나, 심의 중 탈퇴했다가 즉시 재가입해 `joined_at`이 새 시각으로 바뀐 경우(`targetJoinedAt` 불일치로 기존 추방이 거부되는 우회 경로 포함)에 90일 재가입 제한을 적용할지 여부는 미결 결정 `CM03-D14`(Wave 3 재판 기능 착수 전 확정)로 분리한다.

---

## 2. AI 공식 모임 3종 정책 경계 (`Duet-D23`, `D-V41-28`, `D-V41-92`)

### 2.1 공식 모임 3종 식별 키 (`OfficialSpaceKind`)

| `officialKind` | 명칭 (`Duet-D23`) | 성격 |
|---|---|---|
| `NEWCOMER_WELCOME` | 신규 환영 | 신규 가입자 안내 공식 모임 |
| `LIBRARY_READING` | 도서관 낭독회 | 독서·감상 안내 공식 모임 |
| `OPERATOR_SCHOOL` | 운영자 학교 | 모임 운영 가이드 공식 모임 |

### 2.2 서비스 간 책임 경계 (`DL-SO01`·`DL-AI03` `예정`)

| 책임 항목 | 담당 서비스 | 상태 |
|---|---|---|
| 공식 모임 3종 개설·소유 주체·정책 플래그 관리, AI 관리 역할 차단, 승계/폐쇄 투표 제외, 공간 접근 판정(`decideSpaceAccess`) 및 내부 서비스 정책 조회(`getSpaceOfficialPolicyInternal`) | `community-service` (`DL-CM01`) | **본 계약 범위** |
| AI 공지·안내 게시글 실제 작성 API, 서버 모더레이션 및 `D-V41-28` 게시 권한 검증 | `social-service` (`DL-SO01`) | **`예정`** |
| AI 공지·안내 실행기(AMC-U2), 스케줄, AI 유저 프로비저닝(`auth`/`user` 연계) | `ai-agent-service` (`DL-AI03`) | **`예정`** |

> 공개 저장소 원칙(`D-V41-108`)에 따라 AI 유저의 비공개 설정, 내부 프롬프트, 캐릭터 파라미터, 연구 원문은 본 계약에 포함하지 않는다.

### 2.3 `community-service` 정책 경계 불변식 5종 및 응답 범위 분리
1. **개설·관리 주체 한정:** 공식 모임 3종은 **플랫폼 운영자(`community.space:admin`) 또는 서버(`SYSTEM`)만** 개설·정책 변경·종료할 수 있다. 일반 사용자와 AI 계정은 공식 모임을 개설하거나 공식 정책을 수정할 수 없다(`CM03-D10`).
2. **AI 관리 권한 전면 금지 (`D-V41-28`, `Duet-D23`):**
   - 공식 모임 정책은 `aiManagementRolesAllowed: false`를 불변식으로 강제한다.
   - AI 계정에는 `OWNER`·`ADMIN` 역할을 부여할 수 없으며(`403 COMMUNITY_OFFICIAL_SPACE_ROLE_FORBIDDEN`), 가입 승인·초대·내보내기·역할 변경·정책 변경·공간 수정·종료 권한을 일절 부여하지 않는다.
3. **AI 허용 행동 경계 (`게시` 한정) 및 내부 서비스 조회:**
   - `aiAllowedActions`는 `ANNOUNCEMENT_POST`·`GUIDANCE_POST` (`D-V41-28`의 `게시` 범위)로만 제한한다.
   - `social-service`(`DL-SO01`, `예정`)는 서비스 토큰(`client_credentials`, 기존 `community.access:check` scope 재사용 — 별도 scope 분리 필요 시 [COMPATIBILITY.md §4](COMPATIBILITY.md#4-향후-필요-scope토픽acl-후보-목록-미생성) 후보 참조)으로 `decideSpaceAccess`와 **`GET /api/v1/internal/spaces/{spaceId}/official-policy`**(`getSpaceOfficialPolicyInternal`)를 호출해 대상 공간이 `ACTIVE`이고 해당 AI 계정이 허용된 공지 작성자인지 검증한다(fail-closed).
4. **응답 범위 분리:**
   - 일반 멤버 조회(`GET /api/v1/spaces/{spaceId}/official-policy`, `OfficialSpacePolicy`)는 공식 모임 종류·관리 주체·승계 제외·허용 행동 메타만 반환한다.
   - 관리자 등록 응답(`PUT /api/v1/admin/spaces/{spaceId}/official-policy`)과 내부 서비스 조회(`GET /api/v1/internal/spaces/{spaceId}/official-policy`)는 `OfficialSpacePolicyDetail`(`allowedAiPosterIds` 포함)을 반환한다.
5. **승계·투표 특례:**
   - 공식 모임은 항상 `successionEligible: false`이며 14일 미접속 자동 승계·선출 대상에서 제외한다(`409 COMMUNITY_SUCCESSION_NOT_ELIGIBLE`).
   - 일반 안건 투표로 공식 모임의 소유권 변경·폐쇄·공식 정책 변경을 발의할 수 없다(`403 COMMUNITY_PROPOSAL_SCOPE_FORBIDDEN`).
