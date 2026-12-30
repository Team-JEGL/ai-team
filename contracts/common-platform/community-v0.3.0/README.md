# Community 거버넌스 확장 계약 community-v0.3.0 (DL-CM01 계약 단계)

작성 2026-12-30 · 갱신 2026-12-30(독립 검토 반영 및 `D-V41-129~131` 확정 반영) · 상태 **계약 초안(Draft PR), 재검토 대기**

Wave 2 `DL-CM01` 범위의 계약 패키지다. 승인·구현 기준선인 [`community-v0.2.0`](../community-v0.2.0/README.md)(수정하지 않고 보존)과 `community-service` 원격 `main`(`317b936`, C1·C2 및 후속 PR 병합 완료)을 바탕으로 2차 거버넌스 확장 4개 영역을 정의한다.

> **주의:** `DECISIONS.md`·`DUET_LAB_IMPLEMENTATION_PLAN.md`에 따라 모든 랩 수치(14일, 7+3+3일, 30%, 90일)는 **가설 시뮬레이션 값**이며 출시 뒤 실데이터로 조정한다. 하드코딩하지 않고 운영 설정값으로 외부화한다.

## 1. 이번 범위 (`DL-CM01`)

| # | 영역 | 확정 근거 | 계약 위치 |
|---|---|---|---|
| 1 | 운영자 14일 미접속 시 부운영자 자동 승계와 선출(7+3+3일) | `Duet-D22`, `D-V41-17`, `D-V41-93`, `D-V41-124`, `D-V41-129`, `D-V41-130` | [SUCCESSION_AND_VOTING.md](SUCCESSION_AND_VOTING.md), `community-governance.openapi.yaml`, `community.space.succession-changed.v1` |
| 2 | 일반 안건 투표: 정족수 30%(최근 30일 모임 내 활동 구성원 분모, 개설 시점 재적자 전원 투표 및 정족수 포함) | `Duet-D24`, `DC-06`, `D-V41-72`, `D-V41-131` | [SUCCESSION_AND_VOTING.md](SUCCESSION_AND_VOTING.md), `community-governance.openapi.yaml`, `community.space.proposal-settled.v1` |
| 3 | 추방 후 90일 재가입 제한 | `Duet-D26`, `D-V41-73`, `DC-06`, `D-V41-118` | [REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md](REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md), `community-governance.openapi.yaml`, `community.membership.rejoin-restricted.v1`·`rejoin-restriction-lifted.v1` |
| 4 | AI 공식 모임 3종 정책 경계(신규 환영, 도서관 낭독회, 운영자 학교) | `Duet-D23`, `D-V41-28`, `D-V41-92` | [REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md](REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md), `community-governance.openapi.yaml`, `official-space-policy.v1` |

## 2. 범위 외 및 `예정` 경계

- **배심·운영자 모더레이션(`DL-D01a`·`DL-D01b`, `예정`):** 7인 무작위 배심(`Duet-D25`, `Q-19`), 활동 15명 미만 공간 연결 모임의 상위 채널 배심 풀 및 공간 미연결 독립 모임의 운영자 모더레이션(`Duet-D27`, `DC-06`), 꺌 신문 법정 기록란(`DL-D01c`, `Duet-D31`)은 Wave 3 소관이며 본 계약에서 구현하지 않는다.
- **배심 접수료 20G·에스크로(`Duet-D26`, `DL-AS01b`, `예정`):** `D-V41-118`에 따라 실재화 이동은 **0원 가상 원장·flag OFF**를 유지하며 본 계약에 접수료·에스크로 인터페이스를 포함하지 않는다.
- **AI 공지·안내 게시 및 실행기(`DL-SO01`·`DL-AI03`, `예정`):** 실제 공지·안내 게시글 작성 경로는 `social-service`(`DL-SO01`, `예정`), 실행기(AMC-U2)와 AI 유저 프로비저닝은 `ai-agent-service`(`DL-AI03`, `예정`) 소관이다. `community-service`는 소유·관리 권한 격리와 정책 경계만 다룬다.
- **web-bff 중계(`DL-BF01`, `예정`):** 외부 브라우저 중계는 별도 `web-bff` 계약·PR에서 다룬다.
- **새 scope·토픽·ACL 미생성:** `auth-service/scopes.yaml`은 `community-v0.2.0`과 동일하게 유지한다. 이벤트는 기존 3개 토픽(`community.space.events`, `community.membership.events`, `community.policy.events`)만 사용한다. 향후 필요 후보는 [COMPATIBILITY.md §4](COMPATIBILITY.md#4-향후-필요-scope토픽acl-후보-목록-미생성)에 목록만 기록한다.
- **`community-service` 코드 무변경:** 본 PR은 계약·문서·검증 스크립트만 추가한다.

## 3. 구성

| 경로 | 내용 |
|---|---|
| `community-service/openapi/community-governance.openapi.yaml` | `0.3.0`. DL-CM01 신규 경로 11개·operation 14개(선출 후보 목록 조회·내부 공식 정책 조회 포함), 기존 v0.2.0과 비충돌 확장 |
| `community-service/events/schemas/` | 신규 이벤트 4종(기존 토픽 재사용, 봉투 `1.5.0` 배포본 참조) |
| `community-service/events/examples/` | 이벤트 유효·스키마 무효 예시 |
| `community-service/events/semantic-invalid/` | 스키마는 통과하지만 의미 규칙 위반인 음수 예시(`check-community-v030.mjs` 기대 오류 대조 검증) |
| `community-service/schemas/official-space-policy.v1.schema.json` | AI 공식 모임 3종 관리자·내부 서비스 정책 경계 스키마 및 유효/무효/의미 무효 예시 |
| `platform-common/` | `c51cb9c` 배포본 사본(`cloudevent-envelope-1.5.0`, T-A 1.0.0 5종, `resource-publication-1.0.0`, `common-components.yaml`) |
| `auth-service/scopes.yaml` | `community-v0.2.0` 사본과 동일(신규 scope 없음) |
| [SUCCESSION_AND_VOTING.md](SUCCESSION_AND_VOTING.md) | 승계·선출·일반 안건 투표 상태 전이, 공급 장애 안전 정지, 운영자·부운영자 접속 날짜 최소 저장(`D-V41-129`), 운영자 탈퇴·정지·추방 기본 동작, 정족수 산식(`D-V41-131` + `계약 제안`), 동시 요청, 시각·시간대, 재시도·중복 처리 |
| [REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md](REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md) | 90일 재가입 제한 상태 전이·4개 진입 경로 차단·`targetJoinedAt` 재가입 판별·`member-left.v1` 사유 호환, AI 공식 모임 3종 정책 경계 |
| [COMPATIBILITY.md](COMPATIBILITY.md) | `community-v0.2.0` 호환성, `community-service` `main`(`317b936`) 코드 충돌 근거(`파일:줄`), `예정` 소비자·생산자, 향후 scope·토픽·ACL 후보 목록 |
| [ERROR_CODES.md](ERROR_CODES.md) | 신규 오류 코드 14종 및 기존 코드 매핑 |
| [DECISIONS_PENDING.md](DECISIONS_PENDING.md) | 확정 결정(§1: `D-V41-129~131` 포함)과 지금 꼭 필요한 미결 결정(§2)·후속 미결 결정(§3) 분리 |
| `tools/check-community-v030.mjs` | v0.2.0 호환·무신규 scope/토픽·flag OFF·결정 ID·이벤트/OpenAPI enum·문서 규칙·기대 실패 이유 대조 검증 스크립트 |

## 4. 이벤트 type과 Topic (신규 토픽 없음)

모든 이벤트는 `community-v0.2.0`과 동일하게 파티션 키 `spaceId`, 봉투 `1.5.0`(`c51cb9c`)을 사용한다.

| 기존 Topic | 신규 이벤트 type | 성격 | 소비자 (`예정`) |
|---|---|---|---|
| `community.space.events` | `community.space.succession-changed.v1` | 운영자 자동 승계·선출(7+3+3일) 상태 전이·종결 | `notification-service`(`예정`), `web-bff`(`예정`) |
| `community.space.events` | `community.space.proposal-settled.v1` | 일반 모임 안건 투표 종결(정족수 30%·가결/부결/미달/취소) | `notification-service`(`예정`), `web-bff`(`예정`) |
| `community.membership.events` | `community.membership.rejoin-restricted.v1` | 확정 추방 후 90일 재가입 제한 등록 | `notification-service`(`예정`), `deliberation-service`(`예정`), `moderation-service`(`예정`) |
| `community.membership.events` | `community.membership.rejoin-restriction-lifted.v1` | 재심 취소·관리자 예외 해제로 재가입 제한 조기 해제(Wave 3 구현) | `notification-service`(`예정`), `deliberation-service`(`예정`), `moderation-service`(`예정`) |

실제 `OWNER` 역할 변경 시에는 기존 `community.membership.role-changed.v1`(2건: 기존 `OWNER`→`MEMBER` 강등(`D-V41-130`) + 신규 `OWNER` 승격, `changedBy = SYSTEM`)을 그대로 발행해 기존 소비자와 호환한다. 확정 추방 시에는 기존 `community.membership.member-left.v1`(`reason: REMOVED`)과 `community.membership.rejoin-restricted.v1`을 같은 Outbox 트랜잭션·`correlationid`로 함께 발행한다.

## 5. Feature flag (전부 기본 OFF)

| flag | 기본값 | 대상 | 해제 조건 |
|---|---|---|---|
| `community.governance.liveness-collection` | `false` | 운영자(`OWNER`)·부운영자(`ADMIN`) 마지막 접속 날짜 1개 수집·저장(PR 2) | **서비스 안내문 고지 완료** + `CM03-D01` 확정 + `auth-service` 대상자 한정 연동 |
| `community.governance.auto-succession` | `false` | 운영자 14일 미접속 시 적격 부운영자 자동 승계(PR 3) | PR 2 + `CM03-D02` 확정 + 구현·검증 |
| `community.governance.succession-election` | `false` | 적격 부운영자 부재 시 7+3+3일 운영자 선출(PR 5) | PR 3 + `CM03-D04` 확정 + 구현·검증 |
| `community.governance.voting` | `false` | 일반 모임 안건 투표(정족수 30%, PR 4) | **모임 활동 이벤트 연동 선행** + `CM03-D06`·`CM03-D15` 확정 + 구현·검증 |
| `community.membership.rejoin-restriction` | `false` | 추방 후 90일 재가입 제한(PR 1) | `CM03-D09` 확정 + 구현·검증(추방 생산자 연동은 Wave 3 `DL-D01a`·`DL-D01b`) |
| `community.official-ai-spaces` | `false` | AI 공식 모임 3종 정책 경계(PR 6) | `CM03-D10` 확정 + 구현·검증(실제 게시는 `DL-SO01`·`DL-AI03` `예정`) |

## 6. 운영 설정값 (수치 외부화)

| 설정 키 | 기본값(가설 시뮬레이션 / 계약 제안) | 근거 |
|---|---|---|
| `community.succession.owner-inactivity-days` | `14` | `Duet-D22` |
| `community.succession.vacancy-grace-days` | `7` | `Duet-D22` |
| `community.succession.candidacy-days` | `3` | `Duet-D22` |
| `community.succession.voting-days` | `3` | `Duet-D22` |
| `community.succession.liveness-freshness-max-lag` | `PT24H` (`계약 제안`, 미결) | `CM03-D01` |
| `community.succession.final-check-max-age` | `PT1M` (`계약 제안`, 미결) | `CM03-D01` |
| `community.succession.retry-cooldown-days` | `14` (`계약 제안`, 미결) | `CM03-D04` |
| `community.voting.quorum-percent` | `30` | `Duet-D24` |
| `community.voting.active-member-window-days` | `30` | `D-V41-131` |
| `community.voting.default-duration` | `P3D` (`계약 제안`, 미결) | `CM03-D08` |
| `community.rejoin-restriction.duration` | `P90D` | `Duet-D26` |

## 7. 구현 PR 분할 순서 (권장)

API 14개와 이벤트 4종을 단일 PR로 묶지 않고, 모든 기능을 기본 flag OFF 상태로 작은 PR 6단계로 나누어 안전하게 구현한다.

| 순서 | 구현 PR 범위 (`community-service`) | 포함 API·이벤트·테이블 | 선행 조건 |
|---|---|---|---|
| **PR 1** | **추방 후 90일 재가입 제한 기반** | `space_rejoin_restriction`(유니크 `(space_id, user_id, source_case_id)`), 기존 가입·초대 4개 경로 제한 검사(`community.membership.rejoin-restriction` OFF), 조회 API 2개(`listSpaceRejoinRestrictions`·`listMyRejoinRestrictions`), `rejoin-restricted.v1` | `CM03-D09` 확정(실제 추방 생산자 연동 전까지 OFF 유지) |
| **PR 2** | **운영자·부운영자 접속 날짜 수신 및 안전 정지** | `space_manager_liveness`(`OWNER`·`ADMIN` 접속 날짜 1개 `D-V41-129` + 접속과 무관한 관측 시작일·공급 확인일·임명 회차 번호), `liveness_feed_watermark`(`last_synced_at`·`last_observed_date`·`resync_required`), 장기 미접속 확인과 미확인의 구별(§4.4), 공급 지연·노후 날짜·재동기화 미완료·대상자 미확인 안전 정지(fail-closed), 확정 직전 조회(§4.3), 진행 중 승계의 복귀 취소 판정(§4.4), 90일 삭제 배치(`D-V41-124`), 수집 제어 flag(`community.governance.liveness-collection` OFF) | **서비스 안내문 고지 완료**, `CM03-D01` 확정, `auth-service`의 **`OWNER`·`ADMIN` 한정** 마지막 접속 날짜 보관·전달 및 대상자 동기화 선행 |
| **PR 3** | **부운영자 자동 승계** | **`space_succession` 테이블(접속일·미접속 일수 컬럼 없음) 및 `space_succession_one_active_idx` 부분 유니크 인덱스**, 14일 미접속 적격 `ADMIN` 자동 승계 배치(`D-V41-130` 이전 운영자 `MEMBER` 강등), `getSpaceSuccession`, `succession-changed.v1` + 기존 `role-changed.v1` 2건(`community.governance.auto-succession` OFF) | PR 2, `CM03-D02` 확정 |
| **PR 4** | **일반 모임 안건 투표** | `space_proposal`·`space_proposal_ballot`, 최근 30일 모임 내 활동 구성원 스냅샷·개설 시점 재적자 투표(`D-V41-131`), API 4개, `proposal-settled.v1`(`community.governance.voting` OFF) | **모임 활동 이벤트 연동 선행**(연동 전 flag OFF 유지), `CM03-D06`·`CM03-D15` 확정 |
| **PR 5** | **7+3+3일 운영자 선출** | PR 3의 `space_succession`·`space_succession_one_active_idx` 활용 + `space_succession_candidate`·`space_succession_ballot`, 후보 등록·철회·**목록 조회**(`listSuccessionCandidates`)·투표 API 4개, 7+3+3일 단계 전환 및 `EXPIRED_NO_SUCCESSOR` 재개시 대기(`community.governance.succession-election` OFF) | PR 3, `CM03-D04` 확정 |
| **PR 6** | **AI 공식 모임 3종 정책 경계** | `official_space_policy`, 멤버 조회·내부 서비스 조회(`getSpaceOfficialPolicyInternal`)·관리자 등록 API 3개(`community.official-ai-spaces` OFF) | `CM03-D10` 확정(`DL-SO01`·`DL-AI03`은 후속 `예정`) |
| *(Wave 3)* | **재가입 제한 조기 해제 및 추방·재심 소비** | `rejoin-restriction-lifted.v1` 발행·`deliberation`/`moderation` 이벤트 소비 | Wave 3 `DL-D01a`·`DL-D01b` 저장소 승인(`D-V41-121`), `CM03-D12`~`D14` |

**타 서비스 선행 작업:**
- **`auth-service` (`OWNER`·`ADMIN` 한정):** **운영자(`OWNER`)·부운영자(`ADMIN`)에 한정해** 일 단위 마지막 접속 날짜(`YYYY-MM-DD`) 1개만 보관·전달한다(현행 `oauth/LoginSessions.kt:185-189`는 만료·폐기 세션을 제외하므로 별도 경량 저장 필요). **전체 계정의 접속 날짜 저장이나 이벤트 이력은 `D-V41-129` 범위 밖이므로 하지 않는다.** 대상자 등록 및 역할 해제·모임 종료 시 삭제 방식은 `CM03-D01` 선행 설계 항목에서 확정한다.
- **모임 활동 이벤트 연동 (`social`/`schedule`/`activity`, `예정`):** 최근 30일 내 신규 가입자가 없는 기존 모임도 첫 안건을 열 수 있도록 일반 안건 투표(PR 4) 활성화 전 해당 모임 활동 신호 연동을 선행한다.
- **`infrastructure`:** `config/kafka/topic-contracts.json`의 기존 `community.space.events`·`community.membership.events` `eventTypes` 목록에 신규 이벤트 4종 등록.
- **Wave 3 `deliberation-service`·`moderation-service`:** 확정 추방(`targetJoinedAt` 포함) 및 재심 결과 전달.

## 8. 검증

```bash
cd contracts/common-platform/community-v0.3.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml/dist/index.js>
node tools/check-community-v030.mjs . --v020 ../community-v0.2.0 --platform-common <c51cb9c common-contracts 스키마 폴더> --yaml <yaml/dist/index.js>
# 저장소 전체 공식 진입점: scripts/verify-common-platform-contracts.mjs
```
