# Community/Privacy 계약 초안 community-v0.1.0 (ROADMAP 7.3 B-3, V41-C1)

작성 2026-12-04 · 재검증·리뷰 반영 2026-12-07 · 상태 **계약 승인·병합(V41-C1), 구현·배포 전** · 작성 Claude(Architect), 리뷰 Codex.

**상태 (2026-12-07).**
- 승인: 독립 리뷰 cezar task `971199c3`가 PR #24 HEAD `4220f8f`를 승인했다(GitHub 리뷰 기록이 아닌 cezar task 리뷰). 같은 날 squash 병합 `840ef90`. **PR #24 병합 시점(`840ef90`)** 이 폴더의 계약 트리는 `4220f8f`와 같다. 그 뒤의 변경(이 상태 절 등)은 그 승인 범위에 들어가지 않는다.
- 병합 커밋 재검증: T-0 PASS 249 / FAIL 0, 보조 검사 PASS 212 / FAIL 0, `check-opening-matrix` PASS 37 / FAIL 0, `npm test` 31/31.
- 아직 안 된 것:
  - Asset 실제 연동: V41-C1 병합 시점에는 Asset 계약과 서비스가 없었다. 이후 Asset HTTP·이벤트 계약이 #31·#32로 병합됐다. CT-20·21·23·24·27~29의 서비스 검증은 [Asset·Community 통합 검증 인계](../../../docs/common-platfom/ASSET_COMMUNITY_INTEGRATION_HANDOFF.md)의 선행 조건을 충족한 뒤 실행한다.
  - 공통 계약: 봉투 1.2.0과 `resource-publication` 1.0.0은 제안 사본이다. platform-common에 반영·배포되지 않았다(main `a90da95` 기준).
  - 연결 작업: community-service 저장소, community DB, infrastructure Topic 선언이 없다. 저장소는 Q-32 community 부분이 확정됐다(2026-12-07, D-V41-13). Community 개발 착수 때 `Team-JEGL/community-service`를 공개로 생성하며, 아직 만들지 않았다.
- Q-08 확정(D-V41-17, 2026-12-10): SpaceRole은 OWNER·ADMIN·MEMBER이며, 가입 방식은 공간별 자유 가입·신청 후 승인·초대 전용 중 선택한다. 인원 상한은 설정값이다. #11 그룹 계약과 대응하며, 확정 정책은 후속 계약에 반영한다. C1-P01~P06 등 미결 정책은 구조를 예약했다(DECISIONS_PENDING).
요구: `docs/common-platfom/ROADMAP.md` 7.3 B-3, `PLATFORM_REQUIREMENTS.md` V4.1 §5, `ARCHITECTURE_GAP_ANALYSIS.md` C-02·C-06a·G41-04·G41-17, `MIGRATION_PLAN.md` 5장 G1.
확정 결정: Q-27(Group은 Community로 시작, D-V41-07), Q-30(공개 모델은 Q-04 값 유지 + 매핑, D-V41-09), Q-29(CloudEvents 유지, D-V41-10).

계약 문서만 있다. 서비스 코드와 저장소는 만들지 않았다(community-service 저장소는 D-V41-13에 따라 Community 개발 착수 때 공개 생성). platform-common은 고치지 않았고 변경 요청 문서만 냈다.
`community-service/` 폴더는 저장소가 생기면 그 저장소의 `contracts/`로 옮긴다(D-V3-11).

## 입력 (고정)

| 입력 | 버전 |
|---|---|
| 계약 형식·검증기 | `contracts/common-platform/v0.1.0-draft/` (T-0). 이 폴더는 수정하지 않았다 |
| 공통 참조 모델·봉투·Problem | platform-common `common-contracts` 1.0.0 스키마 5종 + 봉투 1.1.0 = platform-common main `a90da95`(PR #5 병합) |
| 대체 대상(superseded) | `contracts/common-platform/e1-v0.1.0/social-service/`의 그룹 부분(ai-team #11). 이 폴더는 수정하지 않았다 |
| 공개 모델 기준 | `e1-v0.1.0/user-service`의 `Visibility`(Q-04: PUBLIC·FOLLOWERS·PRIVATE) |

## 구성

| 경로 | 내용 |
|---|---|
| `community-service/openapi/community-service.openapi.yaml` | 0.1.0-draft. 공간 개설(개설권 흐름)·조회·수정·상태 전이, 정책, 역할, 구성원, 가입 신청, 초대, 외부 연동 조회, 서비스 간 멤버십 조회·접근 판정, 플랫폼 관리자 조치. 경로 21개, operation 27개 |
| `community-service/events/` | 이벤트 8종(`community.space.events` 3, `community.membership.events` 4, `community.policy.events` 1)과 예시 52건(valid 20, invalid 32) |
| `platform-common/schemas/` | T-A 1.0.0 스키마 5종·봉투 1.1.0 사본(원본과 일치 검사), **제안** 2종: 공통 공개 계약 `resource-publication` 1.0.0, 봉투 1.2.0 |
| `platform-common/openapi/common-components.yaml` | v0.1.0-draft 공통 컴포넌트 사본(그대로) |
| `platform-common/examples/` | 봉투 1.1.0이 community 이벤트를 거부함 / 1.2.0 제안이 받아들임, 공통 공개 계약 예시(Q-04 매핑 3건 포함). 24건(valid 11, invalid 13). 폴더 전체 예시는 76건(valid 31, invalid 45) |
| `auth-service/scopes.yaml` | e1 scope 카탈로그 그대로 + community audience·scope 6개(제안) |
| `tools/check-community.mjs` | T-0 검증기가 보지 않는 보조 검사(A~J) |
| `tools/check-opening-matrix.py` | OPENING_FLOW 1.1 상태별 필드 조합 표를 기준으로 개설 조회·정산 이벤트 스키마의 상태×결과 조합을 Draft 2020-12로 전수 검증(python `jsonschema`·`referencing`·PyYAML) |
| [TRACEABILITY](TRACEABILITY.md) | V4.1 §5 항목별 대응표, #11 그룹 계약 100% 대응표 (AC 2·3) |
| [OPENING_FLOW](OPENING_FLOW.md) | 개설권 흐름(Asset 예약 → 생성 대기 → Asset 확정 → 활성화, 실패 시 해제·보상 확인 후 종결, 예약 결과 미확인 `UNKNOWN` 표현과 재시도, 예약 없음 종결 근거 `notReservedBasis`, Asset 의존 계약(예약 키 단일 성립·차단)) 상태별 필드 조합 표 O1~O14(1.1)) (AC 2) |
| [ACCESS_DECISION](ACCESS_DECISION.md) | 승인된 노출 근거 E1~E7, 접근 판정 순서(앞 단계 DENY 우선), 미결 정책과의 관계 (AC 2·3·5) |
| [PLATFORM_COMMON_CHANGES](PLATFORM_COMMON_CHANGES.md) | 공통 공개 계약과 Q-04 매핑(C-06a), 봉투 1.2.0 변경 요청 (AC 4) |
| [DECISIONS_PENDING](DECISIONS_PENDING.md) | 확정 반영, Q-08 확정 정책의 후속 계약 반영, `x-pending-decision` 예약(C1-P01~P06, Q-08 잔여 세부, Q-14 등), 기술 선택 (AC 5) |
| [CONTRACT_TESTS](CONTRACT_TESTS.md) | V4.1 §13 첫 항목 계약 테스트 목록 CT-01~CT-22, 개설권 정산·#11 호환·하위 공간 보류 CT-23~CT-26, 예약 응답 유실·지연 요청·최종 확인 CT-27~CT-29 (AC 6) |
| [VERIFICATION](VERIFICATION.md) | 검증 명령과 결과 (AC 1) |

## 이벤트 type과 Topic

T-0 검증기 규칙(type은 Topic 접두어로 시작)에 맞췄다. Topic 이름은 EVENT_CONTRACT_PLAN 8.3 후보를 그대로 쓴다. 파티션 키는 모두 `spaceId`다(개설 요청도 공간 ID를 미리 정한다).

| Topic | 이벤트 | 대체하는 #11 이벤트 |
|---|---|---|
| `community.space.events` | `community.space.created.v1`, `community.space.status-changed.v1`, `community.space.opening-settled.v1` | `social.group.created.v1` |
| `community.membership.events` | `community.membership.member-joined.v1`, `…member-left.v1`, `…role-changed.v1`, `…invitation-created.v1` | `social.group.member-joined.v1`, `…member-left.v1`, `…role-changed.v1`, `…invitation-created.v1` |
| `community.policy.events` | `community.policy.updated.v1` | — (신규) |

Topic 선언(infrastructure `config/kafka/topic-contracts.json`)의 `community.*` 추가와 `social.group.events` superseded 표시는 이 계약 승인 후 infrastructure 별도 PR이다(MIGRATION_PLAN 5장 G2). `EVENT_CONTRACT_PLAN.md` 표 갱신은 승인 뒤 문서 PR(ai-team #26)에서 한다.

## 오류 코드 (신규)

| code | 상태 | 뜻 |
|---|---|---|
| `COMMUNITY_SPACE_NOT_FOUND`, `COMMUNITY_MEMBERSHIP_NOT_FOUND`, `COMMUNITY_OPENING_NOT_FOUND`, `COMMUNITY_INVITATION_NOT_FOUND`, `COMMUNITY_JOIN_REQUEST_NOT_FOUND` | 404 | 없음 또는 접근 불가(존재 숨김) |
| `COMMUNITY_PERMISSION_DENIED` | 403 | 대상은 보이지만 행동 권한(Permission) 없음 |
| `COMMUNITY_SPACE_FULL`, `COMMUNITY_ALREADY_MEMBER`, `COMMUNITY_JOIN_NOT_ALLOWED`, `COMMUNITY_LAST_MANAGER`, `COMMUNITY_INVITATION_NOT_PENDING` | 409 | #11 그룹 오류 대체(TRACEABILITY 2.4) |
| `COMMUNITY_SPACE_STATUS_CONFLICT` | 409 | 허용되지 않은 상태 전이, 종료 공간 쓰기 |
| `COMMUNITY_POLICY_PENDING` | 409 | 결과가 미결 정책에 달린 기능을 결정 전에 요청함(하위 공간 개설, C1-P01, flag `community.nested-spaces` OFF) |
| `COMMUNITY_PARENT_NOT_ALLOWED`, `COMMUNITY_PARENT_MEMBERSHIP_REQUIRED` | 409 | 계층·상위 가입 규칙. C1-P01 결정 후에만 쓴다(자리 예약) |
| `COMMUNITY_OPENING_METHOD_NOT_ALLOWED` | 409 | 허용되지 않은 개설 경로(C1-P05·C1-P06) |
| `COMMUNITY_ENTITLEMENT_IN_USE` | 409 | 같은 개설권 아이템을 쓰는 다른 진행 중 요청 |

## Feature flag (기본 OFF)

| flag | 대상 | 해제 조건 |
|---|---|---|
| `community.opening.ai-event` | AI_EVENT 개설 경로 | C1-P06 결정 |
| `community.external-binding` | 외부 연동(Discord) 등록·동기화 | C1-P03 결정, Discord API·권한 계약 검토 |
| `community.nested-spaces` | 부모가 GLOBAL이 아닌 공간(채널 아래 크루·팀, 크루 아래 팀) 개설 | C1-P01 결정(채널 직속 팀, 상위 가입 요건, 상위 탈퇴 시 하위 멤버십 처리, 권한 상속) |

## 이식 시 주의

- 이벤트 스키마는 봉투·PrincipalRef·ResourceRef를 `$id`(URN)로 참조한다. 봉투는 `…:cloudevent-envelope:1.2.0`(platform-common 릴리스 전까지 제안 사본)이다.
- OpenAPI는 자체 완결이다. 공통 컴포넌트는 `common-components.yaml` 복사본, PrincipalRef·ResourceRef는 `x-schema-id`가 붙은 T-A 사본, SpaceRef·PublicationVisibility·AudienceKind는 `x-proposed-schema-ref`가 붙은 제안 사본이다(드리프트는 검증기·보조 검사가 FAIL로 잡는다).
- 예시의 `Q08_*`·`C1P0n_*` 값은 미결 정책 자리의 픽스처다. 정책 값이 아니다.
- e1 `scopes.yaml`의 일부 설명은 YAML flow 매핑 안의 쉼표 때문에 잘려 파싱된다(예: `social.group:write`). 이 폴더는 e1 항목을 값 그대로 보존해야 해서 고치지 않았다. community scope는 설명을 따옴표로 감쌌다(check-community E가 확인).

## 마이그레이션·롤백

데이터·스키마 마이그레이션 없음. 계약 문서 추가만 있다(기존 계약 폴더 무변경). 되돌리기는 이 폴더 삭제 커밋으로 충분하다. #11 그룹 계약은 발행·구현 이력이 없어 소비자 이전이 없다(MIGRATION_PLAN 5장).

## 검증

```
cd contracts/common-platform/community-v0.1.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml/dist/index.js>
node tools/check-community.mjs . --e1 ../e1-v0.1.0 --platform-common <common-contracts 스키마 폴더> --yaml <yaml/dist/index.js>
python3 -I tools/check-opening-matrix.py .
```

결과는 [VERIFICATION.md](VERIFICATION.md).
