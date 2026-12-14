# Activity 이벤트 봉투 제안

[DECISIONS D-V41-30~32](../../../docs/common-platfom/DECISIONS.md)과 [ROADMAP E2-01·E3-02](../../../docs/common-platfom/ROADMAP.md#4-신규-개발-task-목록)에 따라 감상 기록과 인증은 `activity-service`가 소유한다. `content-service`의 콘텐츠 메타데이터 이벤트는 E2-01의 콘텐츠 승인 여부 조회 모델에 사용한다.

| 항목 | 계약 |
| --- | --- |
| Kafka 토픽 | `activity.record.events` |
| CloudEvent `source` | `/activity-service` |
| CloudEvent `type` | `activity.record.created.v1`, `activity.record.verified.v1`, `activity.record.corrected.v1` ([이벤트 계약 계획](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md)) |
| CloudEvent `specversion` | `1.0` |

`type`의 `v1`은 개별 이벤트의 버전이다. 봉투는 서비스와 도메인을 각각 허용하며 개별 이벤트의 정확한 source/type 조합과 payload는 생산자 계약에서 정의한다.

[공통 봉투 1.4.0 제안](platform-common/schemas/cloudevent-envelope-1.4.0-proposed.schema.json)은 platform-common main의 고정 커밋 `00acb0329a3ebe0de375d39c2b87ab29e7a492d2`에 있는 1.3.0을 기준으로 `source`에 Activity 서비스, `type`에 Activity 도메인을 추가한다. 공통 봉투 1.0.0~1.3.0과 T-0·E1·Community의 고정 사본·제안본, Asset의 1.3.0 참조는 각각 기존 버전을 유지한다. E2-01의 생산자 이벤트 계약이 1.4.0을 사용하려면 platform-common에서 해당 봉투를 먼저 릴리스해야 한다.

## E2-01 감상 기록 API 인증

`web-bff`는 `aud`에 `activity-service`가 포함된 사용자 Access Token을 전달한다. 조회(GET)는 `activity.record:read`, 생성·정정(POST)은 `activity.record:write`를 요구한다. 발급 대상과 grant는 [AUTH_INTERFACE §5](../v0.1.0-draft/auth-service/AUTH_INTERFACE.md#5-scope)와 [scope 카탈로그](../v0.1.0-draft/auth-service/scopes.yaml)를 따른다(D-V41-49).

## E2-01 감상 기록 조회 가시성

Q-07과 D-V41-50에 따라 열람자와 기록 작성자 중 어느 한쪽이라도 상대를 차단하면 서로의 감상 기록을 숨긴다. 타인의 `PUBLIC` 및 `FOLLOWERS` 기록에는 [social 내부 관계 일괄 조회](../e1-v0.1.0/social-service/INTERNAL_RELATIONSHIP_LOOKUP.md)를 적용한다. `svc-activity`가 `client_credentials`로 발급받은 `aud=social-service`, `scope=social.relationship.internal:read` 서비스 토큰을 사용한다.

- 조회 실패 또는 해당 작성자의 관계를 확인할 수 없는 응답은 fail-closed로 처리한다. 차단 여부가 불확실한 타인 기록은 공개 범위가 `PUBLIC`이어도 숨긴다.
- 본인 기록은 social 조회 결과와 무관하게 기존 규칙을 적용한다. 타인의 `PRIVATE` 기록은 숨긴다. 타인의 `FOLLOWERS` 기록은 차단이 없고 열람자가 작성자를 팔로우하는 경우에만 보여 준다.
- 숨긴 기록의 상세 조회는 없는 기록과 같은 `404 RECORD_NOT_FOUND`를 반환한다. 목록과 조회 결과에 포함하는 합계에서는 숨긴 기록을 제외한다. 응답에 차단 여부·방향이나 숨김 사유를 드러내지 않는다.

## Challenge SYSTEM_EVENT 입력

| 입력 | E3-02 자동 진행 |
| --- | --- |
| `activity.record.created.v1` | 1차 입력. 해당 챌린지의 유효성 조건과 최소 인증 수준을 충족할 때 진행을 반영한다. |
| `activity.record.verified.v1` | 후속 인증 이벤트. 1차 자동 진행 입력 목록에서 제외한다. |
| `activity.record.corrected.v1` | 후속 정정 이벤트. 진행 재계산·취소 정책은 후속 계약에서 정의한다. |

`challenge-service`는 `SYSTEM_EVENT` 진행에 한해 첫 행의 이벤트를 소비하며, 동일 Activity 이벤트 재수신으로 진행이 중복 반영되지 않아야 한다. E2-01 1차 기록의 인증 상태와 수준은 각각 `SELF_REPORTED`다. 최소 수준은 소비 도메인이 정하므로 더 높은 수준이 필요한 챌린지의 진행 조건을 이 입력만으로 충족할 수 없다. 수동 진행과 반복형 초기화 시각·시간대(Q-16/D-B09)는 기존 Challenge 계약을 따른다.

검증은 [공통 플랫폼 계약 로컬 검증](../README.md)을 따른다.
