# 결정 반영·미결 목록 (`community-v0.3.0`, DL-CM01)

기준: [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md)(2026-12-29 기준), [DUET_LAB_IMPLEMENTATION_PLAN.md](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) §2.2·§2.6·§4 `DL-CM01` 행, [`community-v0.2.0/DECISIONS_PENDING.md`](../community-v0.2.0/DECISIONS_PENDING.md).

**원칙.**
- 이미 확정된 결정은 §1에만 기록하며 §2·§3에 중복 기재하지 않는다.
- 결정 근거가 없는 정책·산식은 확정처럼 쓰지 않고 **`계약 제안`**으로 표시한 뒤 §2(지금 꼭 필요한 결정)와 §3(나중에 정해도 되는 결정)으로 분리한다.
- `tools/check-community-v030.mjs`는 OpenAPI와 JSON Schema의 모든 `x-decision` ID가 §1에, 모든 `x-pending-decision` ID가 §2 또는 §3에 등록돼 있으며 두 집합이 서로소인지 검사한다.

## 1. 확정 결정 — 이미 결정됨 (미결 아님, 계약에 반영)

| ID | 확정 내용 (DECISIONS.md) | 0.3.0 계약 반영 위치 |
|---|---|---|
| `Q-08` | SpaceRole은 `OWNER`·`ADMIN`·`MEMBER`, 가입 방식 3종, 인원 상한 설정값 (`D-V41-17`) | v0.2.0 호환 유지, 승계·투표 역할 매핑 |
| `Q-19` | 재판 배심 인원 7인 확정(`Duet-D25`·`DC-06`, 2026-12-24). 소명 72시간·항소 1회 등은 Wave 3 잔여 | 일반 안건 투표와 추방·제재 배심 경계 구분 (`SUCCESSION_AND_VOTING.md` §2) |
| `Q-27` | Group은 처음부터 `community-service`로 시작(`D-V41-07`) | v0.2.0·v0.3.0 전체 |
| `Q-29` | CloudEvents 봉투 유지 + 매핑(`D-V41-10`). `actorKind` 세부 위치는 잔여 | 신규 이벤트 4종 봉투 `1.5.0` 참조 |
| `Q-30` | 공개 모델은 Q-04 값 유지 + 공통 공개 계약 매핑(`D-V41-09`) | v0.2.0 호환 유지 |
| `D-V41-17` | Community 기본 역할(`OWNER`·`ADMIN`·`MEMBER`), 가입 방식 3종, 인원 상한 설정값 | `SpaceRoleKey`, 승계 역할 전이 |
| `D-V41-28` | AI 허용 행동은 읽기·게시·댓글·팔로우(+ 검수 스카우트 제안 `D-V41-75`), 감사 로그 90일, Kill Switch 관리자 전용 | AI 공식 모임 3종에서 AI 관리 권한 금지·`게시` 경계 한정 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2) |
| `D-V41-70` | 접속·활동 통계는 서버에 실시간 상태(TTL)와 동의한 일별 합계만 저장, 원 세션 미저장, 보존 기간 승인 전 저장 시작 금지 | 접속 시각 수신 최소 정보 원칙 (`SUCCESSION_AND_VOTING.md` §4) |
| `D-V41-71` | 모임은 커뮤니티 공간 밖에서도 개설 가능(공간 연결 선택, 독립 ID 유지) | 독립 CREW 모임 승계·투표·재가입 제한 적용 |
| `D-V41-72` | 추방·제재는 7인 무작위 배심이 판정하고 30% 정족수는 일반 모임 안건에만 적용(`DC-06`). 15명 미만 모임은 상위 채널 배심 풀, 공간 미연결 독립 모임은 운영자 모더레이션 | 일반 안건 투표와 추방·제재 절차 분리 (`SUCCESSION_AND_VOTING.md` §2, `community.space.proposal-settled.v1`) |
| `D-V41-73` | 추방은 소명 후 의결하고 항소 절차가 끝난 뒤 집행, 모임 추방과 플랫폼 제재 구분 | 90일 재가입 제한의 확정 추방 집행 경계 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1) |
| `D-V41-92` | Community 1차 개설 경로는 GLOBAL 아래 CREW·`PERMISSION`만, 2차 경로는 flag 기본 OFF | v0.2.0 호환 유지, 공식 모임 개설 경계 |
| `D-V41-93` | 역할→권한 매핑(`OWNER` 전부, `ADMIN`은 정책 변경·OWNER 이전 제외 관리, `MEMBER`는 조회·탈퇴), CREW 개설 상한 설정값 | `COMPATIBILITY.md`, `SUCCESSION_AND_VOTING.md` §1(SYSTEM 승계 확장) |
| `D-V41-94` | 초대 발송·수락 및 가입 신청 승인 시 `social` 내부 관계 일괄 조회로 차단 확인, 차단 시 존재 숨김 404, 방향 비노출 | 90일 재가입 제한과 차단 확인 우선순위 (`REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1.3) |
| `D-V41-95` | `svc-community`에 `social.relationship.internal:read` 허용 | `auth-service/scopes.yaml` (v0.2.0 동일 유지) |
| `D-V41-96` | 공간 초대 만료 7일(`community.invitation.ttl`, 기본 `P7D`), 만료 초대 수락 409 | v0.2.0 호환 유지 |
| `D-V41-97` | Community 계약 버전은 새 폴더에 작성하고 이전 승인본은 무변경 보존 | `community-v0.2.0` 무변경 보존, `community-v0.3.0` 신규 작성 |
| `D-V41-118` | 실재화 이동은 **0원 가상 원장**으로만 구현하며 기능 flag **OFF** 유지(실제 `G` 잔액 미변경, 활성화는 별도 사용자 결정) | `Duet-D26` 배심 접수료 20G를 본 계약에서 미구현·`예정`으로 격리 |
| `D-V41-119` | 개인정보 보존 기간(`Q-14`) 보류 유지(`D-V41-124`로 3개 항목만 부분 확정), Wave 3 `DL-D01b`·`DL-D01c` 전 재결정 | 접속 정보 최소 수집 및 장기 이력 저장 금지 |
| `D-V41-121` | 미생성 신규 저장소 6종(`schedule`, `deliberation`, `moderation`, `commerce`, `adventure`, `media`)은 Wave 2 미생성, 해당 Wave 착수 시 저장소별 사용자 승인 | `deliberation-service`·`moderation-service` 연동 전부를 `예정`으로 표시 |
| `D-V41-124` | 계정(탈퇴 즉시 차단·백업 포함 30일 내 삭제), 본인 글(30일 내 삭제·타인 답글 유지), **접속 기록(90일 뒤 삭제)** 확정. `D-V41-70` 조건 유지, `D-B13` 충돌 미해결 | `space_owner_liveness`의 90일 보관 상한·덮어쓰기 저장 원칙 (`SUCCESSION_AND_VOTING.md` §4) |
| `Duet-D22` | 운영자 승계: **14일 미접속** 시 부운영자 자동 승계, 선출은 **공백 7일 + 후보 3일 + 투표 3일** (가설 시뮬레이션 값) | `SUCCESSION_AND_VOTING.md` §1, `community.space.succession-changed.v1`, `community-governance.openapi.yaml` |
| `Duet-D23` | 출시 때 AI 공식 모임 3종(신규 환영, 도서관 낭독회, 운영자 학교), **운영자/서버가 개설·관리**하고 AI는 관리 권한 없이 **공지·안내(`게시`)**만 수행 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2, `official-space-policy.v1`, `community-governance.openapi.yaml` |
| `Duet-D24` | 모임 투표 정족수는 **활동 구성원 30%**, **일반 모임 안건에만 적용**(`DC-06`) (가설 시뮬레이션 값) | `SUCCESSION_AND_VOTING.md` §2, `community.space.proposal-settled.v1`, `community-governance.openapi.yaml` |
| `Duet-D25` | 추방·제재는 7인 무작위 배심이 판정(단두대 추방 5/7, 낮은 제재 4/7) | 일반 안건 투표 제외 범위 명시 (`SUCCESSION_AND_VOTING.md` §2) |
| `Duet-D26` | 추방 뒤 **재가입 제한 90일**, 접수료 20G(실재화 이동 0원 가상 원장·flag OFF `D-V41-118`, `DL-D01a` `예정`) | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1, `community.membership.rejoin-restricted.v1`, `community-governance.openapi.yaml` |
| `Duet-D27` | 활동 15명 미만 모임은 상위 채널 배심 풀, 공간 미연결 독립 모임은 운영자 모더레이션(`DC-06`) | 90일 재가입 제한 유발 출처(`DELIBERATION_JURY`·`OPERATOR_MODERATION`, 모두 `예정`) |

## 2. 지금 꼭 필요한 결정 (`DL-CM01` 서비스 코드 착수 전 필수)

아래 8건은 확정되지 않으면 `community-service` 구현 시 DB 스키마·권한·집계 로직이 달라지므로 `DL-CM01` 코드 구현 전에 결정해야 한다.

| ID | 결정할 것 | 선택지 | 선택별 실제 결과(영향) | 권장안 | 계약 참조 위치 |
|---|---|---|---|---|---|
| `CM03-D01` | **운영자 14일 미접속 원천 신호 및 선출 공백 중 `owner_id` 유지 방식** | **(A)** 접속 신호는 `auth-service`/`web-bff`의 일 단위 활성 날짜(`lastActiveDate` 전용 최소 인터페이스, 향후 `DL-A01` scope 등록) + `community-service` 직접 호출 즉시 갱신으로 받고, 선출 중에는 기존 `owner_id`를 유지한 채 승계 상태 머신만 진행(복귀 시 취소, 당선 시 단일 트랜잭션 이전) / **(B)** `activity-service` Presence 일별 합계만 사용(`PB-D-05/06` 대기) / **(C)** `community-service` 자체 호출 시각만 사용 + 선출 공백 기간에 `owner_id`를 `SYSTEM`으로 전환 | **(A)** `V1__spaces.sql:7` `owner_id NOT NULL`·`ROLES.md` 1인 OWNER 불변식 유지, IP·세션 미수집으로 `D-V41-70`·`124` 정합, 단 `auth`/`web-bff` 일 단위 신호 연동 PR 선행 필요 / **(B)** `PB-D-05/06` 미결과 옵트인 미동의 OWNER 누락으로 `DL-CM01`이 무기한 차단됨 / **(C)** 다른 서비스에서 활발히 활동 중인 OWNER를 오판하고 `SpaceStore.kt:212`의 비-GLOBAL `USER` 전제를 깨뜨림 | **(A) 권장** — 개인정보 최소화(`YYYY-MM-DD` 1개 덮어쓰기)와 `V1__spaces.sql` 호환을 동시에 충족 | `SUCCESSION_AND_VOTING.md` §1·§4, `COMPATIBILITY.md` §2, `community.space.succession-changed.v1` |
| `CM03-D02` | **다수 부운영자(`ADMIN`) 자동 승계 우선순위와 적격 기준** | **(A)** 최근 14일 내 활성(또는 최근 접속)인 `ADMIN` 중 가장 먼저 `ADMIN`이 된 구성원(동일 시 `joined_at` 오름차순, `user_id` 오름차순) / **(B)** 최근 활동량이 가장 많은 `ADMIN` / **(C)** 부운영자 간 무작위 추첨 | **(A)** 결정적·예측 가능·재시도 안전, 미접속 `ADMIN`에게 연쇄 승계되는 문제 방지(`ADMIN` 승격 시각 컬럼 1개 추가 필요) / **(B)** 활동량 정의(`CM03-D05`)에 추가 종속되고 조작 시비 가능 / **(C)** 재현성 부족 및 구성원 납득 어려움 | **(A) 권장** — 결정적이고 연쇄 미접속 승계를 방지 | `SUCCESSION_AND_VOTING.md` §1.2, `community.space.succession-changed.v1` |
| `CM03-D03` | **자동 승계·선출 승계 후 기존 미접속 `OWNER`의 변경 역할** | **(A)** `ADMIN`으로 강등(기존 수동 `transferOwnership`과 동일, `MembershipService.kt:75`) / **(B)** `MEMBER`로 강등 | **(A)** 기존 `ROLES.md`·`MembershipService.kt:75`와 일관되나 장기 미접속자가 복귀 즉시 관리 권한을 보유 / **(B)** 비활동 운영자가 복귀 후 즉시 타인 내보내기·초대 권한을 갖지 않아 안전하고 새 운영자가 필요 시 다시 `ADMIN` 임명 가능 | **(B) 권장** — 비활동으로 승계된 운영자의 자동 관리 권한 잔존을 막음(단, `MembershipService.kt:75` 수동 이전의 `ADMIN` 규칙과 구분 명시 필요) | `SUCCESSION_AND_VOTING.md` §1.2, `community.space.succession-changed.v1` |
| `CM03-D04` | **선출 후보 0명·선출 투표 정족수 미달·최다 득표 동률 시 처리** | **(A)** 후보 0명·정족수 미달은 `EXPIRED_NO_SUCCESSOR`로 종결하되 공간은 자동 폐쇄하지 않고 운영자 미접속이 계속되면 쿨다운(예: 14일) 후 재개시(또는 운영 알림), 동률은 후보자 중 해당 모임 최장기 재적자(`joined_at` 오름차순, `user_id` 오름차순) 당선 / **(B)** 동률 시 1회 결선 투표(3일 추가), 후보 0명 시 공간 자동 `CLOSED` | **(A)** 비파괴적이며 상태 머신이 단순(7+3+3 고정)하고 의도치 않은 모임 소멸을 막음 / **(B)** 7+3+3 외 추가 단계가 생기고 자동 폐쇄는 구성원 기록 접근 차단(`ACCESS_DECISION` 3단계) 위험이 큼 | **(A) 권장** — 비파괴 원칙(자동 폐쇄 금지) 및 `Duet-D22` 7+3+3 구조 유지 | `SUCCESSION_AND_VOTING.md` §1.3, `community.space.succession-changed.v1` |
| `CM03-D05` | **일반 안건 투표 '활동 구성원' 정의 및 스냅샷 시점** | **(A)** 안건 개설 시각 `openedAt` 기준 직전 30일(`community.voting.active-member-window-days`) 내에 해당 공간의 활동 신호(가입 완료·투표·게시/공지 참여 이벤트 `예정`, 초기 1차는 가입·투표·공간 API 호출 기준) 또는 플랫폼 일 단위 접속 기록이 있는 현재 재적 구성원을 `openedAt`에 스냅샷 고정 / **(B)** 최근 14일 내 플랫폼 로그인 기록만으로 산정 / **(C)** 마감 시점(`closesAt`)에 재계산 | **(A)** 모임별 실제 활동 인원을 반영하고 마감 중 분모 변동으로 정족수가 흔들리는 경합을 원천 차단 / **(B)** 모임에 전혀 참여하지 않는 유령 회원이 분모에 포함돼 정족수 달성 곤란 / **(C)** 마감 직전 대량 가입·탈퇴로 정족수 조작(분모 공격) 가능 | **(A) 권장** — `openedAt` 스냅샷 고정으로 분모 조작·경합 차단(`계약 제안`) | `SUCCESSION_AND_VOTING.md` §2.2, `community.space.proposal-settled.v1`, `community-governance.openapi.yaml` |
| `CM03-D06` | **정족수 30% 반올림·최소값 및 가결 문턱·기권(`ABSTAIN`) 처리** | **(A)** `quorumRequired = max(1, ceil(activeMemberCountSnapshot * 30 / 100))`, 정족수 판정은 `totalBallotsCast >= quorumRequired`(기권 포함), 가결은 정족수 충족 + 유효 찬반표 중 찬성 과반(`approveCount > rejectCount`, 동률은 부결) / **(B)** 기권을 정족수에서 제외하고 `approveCount > totalBallotsCast / 2` 요구 / **(C)** 소수점 내림(`floor`) 허용 | **(A)** 1~3명 소규모 모임에서도 정족수 0명 오류를 방지하고 기권 표가 실질적 반대표로 왜곡되지 않음 / **(B)** 기권이 사실상 반대표와 같아져 기권 선택지 의미 상실 / **(C)** 3명 이하 모임에서 정족수가 0명이 되는 결함 발생 | **(A) 권장** — 정수 올림·최소 1명·찬성 엄격 과반(`계약 제안`) | `SUCCESSION_AND_VOTING.md` §2.3, `community.space.proposal-settled.v1` |
| `CM03-D09` | **90일 재가입 제한 적용 범위(`EXPELLED` 한정 vs 일반 `REMOVED` 포함) 및 존재 노출** | **(A)** 확정 추방(`EXPELLED` — `deliberation` 7인 배심 또는 `moderation` 운영자 모더레이션, 항소 종료 후 집행)에만 90일 제한 적용. 기존 `removeSpaceMember`(`REMOVED`, `MembershipService.kt:98-127`)는 v0.2.0 호환 유지(재가입 제한 없음). 제한 중 본인 신청·수락 및 관리자 초대·승인은 `409 COMMUNITY_REJOIN_RESTRICTED`(단, 차단 확인 `D-V41-94`를 먼저 수행해 차단 시 기존 `404` 유지) / **(B)** 일반 `removeSpaceMember`(`REMOVED`)에도 동일하게 90일 제한 적용 | **(A)** `Duet-D25`·`D26`·`D-V41-73`(소명·의결·항소 후 추방 집행)과 정확히 정합하며 v0.2.0 기존 동작을 깨지 않음 / **(B)** 소명·항소 없는 관리자 단발 내보내기에 90일 제재가 붙어 `D-V41-73` 취지 및 v0.2.0 테스트와 충돌 | **(A) 권장** — `D-V41-73`·v0.2.0 호환 유지 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §1, `COMPATIBILITY.md` §2, `community.membership.rejoin-restricted.v1` |
| `CM03-D10` | **AI 공식 모임 3종 소유 주체(`SYSTEM` vs 운영자 계정) 및 AI 계정 식별 방법** | **(A)** 공식 모임 3종은 `ownerRef = SYSTEM`(또는 플랫폼 운영 전용 시스템 계정) + `official_space_policy` 테이블로 관리하며, `SpaceStore.kt:212`의 비-GLOBAL `owner` 판정을 `official_policy` 또는 `owner_type` 컬럼으로 확장. AI 계정 식별은 `user.profile.events`에 선택 필드 `actorKind` 추가(또는 공식 모임 정책에 허용된 AI 게시자 UUID 목록을 플랫폼 관리자가 명시 등록)로 처리 / **(B)** 특정 인간 운영자 개인 계정을 `OWNER`로 두고 `community_space` 스키마 변경을 회피 | **(A)** 운영자 개인 퇴사·계정 변경과 공식 모임 소유권이 분리되고 `Duet-D23`("운영자/서버 개설·관리")에 부합, AI 권한 차단을 결정적으로 강제 가능 / **(B)** 운영자 개인 계정에 영구 종속되고 14일 미접속 예외·계정 탈퇴 시 운영 리스크 발생 | **(A) 권장** — 서버 소유(`SYSTEM`) + 관리자 명시 AI 공지 계정 등록으로 `user-service` 의존 없이 1차 경계 확보 | `REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md` §2, `COMPATIBILITY.md` §2, `official-space-policy.v1` |

## 3. 나중에 정해도 되는 결정 (후속 Wave / 확장 시, `DL-CM01` 1차 계약 비차단)

| ID | 결정할 것 | 선택지 | 선택별 실제 결과(영향) | 권장안 | 적용 시점 |
|---|---|---|---|---|---|
| `CM03-D07` | **일반 안건 투표 중 탈퇴·추방된 구성원의 기투표 처리 및 마감 전 표 변경 허용 여부** | **(A)** 투표 시점 재적 확인 통과 후 기록된 표는 불변 유지(표 변경 불가), 투표 후 탈퇴·추방돼도 기투표 유지 / **(B)** 마감 전 표 변경 허용 및 탈퇴·추방 시 기투표 무효화 | **(A)** 멱등성·감사 추적 단순, 마감 직전 대량 표 변경 경합 없음 / **(B)** 집계 재계산과 감사 이력 복잡도 증가 | **(A) 권장** — 불변 투표 + `Idempotency-Key` 멱등 | `DL-CM01` 세부 구현 또는 2차 개선 |
| `CM03-D08` | **일반 안건 발의 권한, 발의자 취소 허용, 기본 투표 기간 및 동시 안건 상한** | **(A)** 현재 재적 구성원 누구나 발의 가능(공간당 동시 `OPEN` 안건 상한 설정값 예: 5건), 기본 투표 기간 `P3D`(최소 24시간~최대 14일 설정값), 첫 투표 전까지만 발의자 취소 허용 / **(B)** `OWNER`·`ADMIN`만 발의 가능, 취소 불가 | **(A)** 일반 구성원 자치 발의를 지원하면서 스팸 방지 / **(B)** 운영자 독점으로 일반 안건 투표 취지 약화 | **(A) 권장** — 구성원 발의 + 상한 설정값 | `DL-CM01` 구현 전 최종 확인 또는 운영 설정 조정 |
| `CM03-D11` | **기간 경계 기준(UTC `Duration` vs `Asia/Seoul` 00:00 일 경계)** | **(A)** 7+3+3일·투표 기간·90일 제한은 정확한 UTC `Duration`(반열린 `[startsAt, endsAt)`), 14일 미접속 일 단위 날짜(`lastActiveDate`)만 `Asia/Seoul` 기준 일 경계 적용 / **(B)** 모든 기간을 UTC `Duration` + UTC 날짜로 통일 | **(A)** `D-V41-38`·`D-V41-115`의 KST 일 경계와 사용자 체감("오늘 접속")이 일치하면서도 API·이벤트 시각은 UTC `Z` 유지 / **(B)** KST 오전 00~09시 접속이 전날로 계산될 수 있음 | **(A) 권장** — 저장/전송은 UTC `Z` 고정, 일 단위 접속 날짜만 KST(설정값 `Asia/Seoul`) | `DL-CM01` 구현 시 설정값으로 고정 |
| `CM03-D12` | **재가입 제한 90일 조기 해제(`LIFTED_BY_ADMIN`·재심 `LIFTED_ON_RETRIAL`) 연동 상세** | **(A)** `DL-CM01`에서는 `RejoinRestriction` 상태 전이(`ACTIVE` → `EXPIRED`·`LIFTED_ON_RETRIAL`·`LIFTED_BY_ADMIN`)와 이벤트 스키마만 계약하고, `deliberation`/`moderation` 재심 이벤트 소비는 Wave 3 `DL-D01b`에서 연결 / **(B)** 관리자 조기 해제 HTTP API까지 `DL-CM01`에 즉시 포함 | **(A)** Wave 3 미생성 저장소 의존을 차단하고 `D-B16` 관리자 권한 미결과 충돌하지 않음 / **(B)** `D-B16` 미결 상태에서 추가 관리자 쓰기 경로가 늘어남 | **(A) 권장** — 상태·이벤트 계약 선행, 소비·관리자 해제는 Wave 3/`D-B16` 후속 | Wave 3 `DL-D01b`·`D-B16` 확정 시 |
| `Q-14` | *(잔여)* 계정 탈퇴 시 소유 공간·투표·재가입 제한 기록의 익명화·삭제 우선순위(`D-B13` 충돌 미해결; 접속 기록 90일은 `D-V41-124` 확정) | Wave 3 `DL-D01b`·`DL-D01c` 전 사용자 재결정(`D-V41-119`) | `DL-CM01` 테이블은 `user_id` 익명화 가능 구조만 유지 | 기존 보류 유지 | Wave 3 전 |
| `Q-36` | *(잔여)* 실재화 이동 flag ON 별도 결정(`D-V41-118`으로 0원 가상 원장·flag OFF 확정), 고위험 관리자 조치 승인 절차 | 단계별 사용자 결정 | 배심 접수료 20G 실재화 이동 비활성 유지 | 기존 보류 유지 | 실재화 이동 활성화 시 |
| `D-B16` | 관리자 권한 매트릭스(`community.space:admin` 발급 조건 확정) | `HUMAN+ADMIN+MFA+DB 재조회` 가정(`community-v0.2.0` CD6) 확정 | 공식 모임 정책 관리자 등록 API 발급 조건에 동일 적용 | 기존 가정 유지 | 관리자 권한 확정 시 |
| `C1-P01` | 채널 직속 팀·하위 공간 가입·권한 상속(`community.nested-spaces` 기본 OFF) | `community-v0.2.0` 예약 유지 | 1차와 동일하게 부모가 GLOBAL인 CREW 중심 적용 | 기존 보류 유지 | 하위 공간 개방 시 |
| `C1-P02` | 종료·보관 공간 기록 보존 기간·열람 범위 | `community-v0.2.0` 예약 유지 | 종료·보관 공간에서는 승계·투표·재가입 제한 조회/쓰기 거부(`SPACE_INACTIVE`) | 기존 보류 유지 | 보존 정책 확정 시 |
| `C1-P04` | 공간 공개 기본값·비멤버 발견 정책 | `community-v0.2.0` 예약 유지 | 비멤버에게 승계·안건·공식 정책 상세 404 숨김 유지 | 기존 보류 유지 | 발견 정책 확정 시 |
| `PB-D-05` | 접속 상태 제공 여부와 소유 서비스(`USER_PRESENCE_AND_HOME_ACTIVITY.md` §5) | `D-V41-70` 완화 범위 내 Presence 통합 결정 | `CM03-D01`에서 (A) 채택 시 `DL-CM01` 비차단 | `CM03-D01` (A)로 독립 진행 | Presence 통합 시 |
| `PB-D-06` | 활동 감지 범위·서버 전송·보존·공개(`USER_PRESENCE_AND_HOME_ACTIVITY.md` §5) | Presence 동의·수집 범위 결정 | 본 계약은 원 세션·OS/앱 감지를 전혀 사용하지 않음 | 기존 보류 유지 | Presence 통합 시 |
