# platform-common 변경 요청 — CloudEvent 봉투 1.1.0 (E1 생산자 추가)

상태: **요청(이 PR은 platform-common을 수정하지 않는다).** 대상: Team-JEGL/platform-common `common-contracts`.
기준: platform-common `origin/main` d59dc34(PR #4 병합, head 59a5204와 `common-contracts` 내용 동일), `common-contracts` 1.0.0.

## 1. 문제

`cloudevent-envelope.schema.json` 1.0.0(`urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.0.0`)은
`source`와 `type`의 도메인을 기존 6개 서비스로 고정한다.

```text
source: ^/(auth|user|challenge|reward|badge|notification)-service$
type:   ^(auth|user|challenge|reward|badge|notification)\.[a-z]+(-[a-z]+)*\.[a-z]+(-[a-z]+)*\.v[1-9][0-9]*$
```

그래서 E1의 social-service·content-service 이벤트 14종은 1.0.0 봉투로는 생산자 계약 테스트를 통과할 수 없다.
이 계약 트리의 검증 출력이 이를 보여 준다(`platform-common/examples/cloudevent-envelope/`).

| 예시 | 1.0.0 결과 |
|---|---|
| `invalid-social-source-under-1.0.0.json` (`social.relationship.follow-created.v1`) | 거부: `/source` 패턴 위반 `/social-service` |
| `invalid-content-source-under-1.0.0.json` (`content.catalog.item-registered.v1`) | 거부: `/source` 패턴 위반 `/content-service` |
| `invalid-social-type-under-1.0.0.json` (source는 허용값, type만 social) | 거부: `/type` 패턴 위반 |

user-service 이벤트(`user.profile.created.v1`·`updated.v1`)는 1.0.0으로 통과하므로 1.0.0을 그대로 참조한다.

## 2. 요청하는 변경 (정확한 차이)

새 스키마 `cloudevent-envelope` **1.1.0**을 추가한다. 1.0.0 파일과 `$id`는 그대로 둔다(이미 소비 중인 `$id`를 바꾸지 않는다).

| 위치 | 1.0.0 | 1.1.0 |
|---|---|---|
| `$id` | `…:cloudevent-envelope:1.0.0` | `…:cloudevent-envelope:1.1.0` |
| `properties.source.pattern` | `^/(auth\|user\|challenge\|reward\|badge\|notification)-service$` | `^/(auth\|user\|social\|content\|challenge\|reward\|badge\|notification)-service$` |
| `properties.type.pattern` | `^(auth\|user\|challenge\|reward\|badge\|notification)\.…` | `^(auth\|user\|social\|content\|challenge\|reward\|badge\|notification)\.…` (뒤는 동일) |
| 그 밖의 키워드 | — | 변경 없음 (`tools/check-e1.mjs` A 항목이 기계적으로 확인) |

제안 사본: [`platform-common/schemas/cloudevent-envelope-1.1.0-proposed.schema.json`](platform-common/schemas/cloudevent-envelope-1.1.0-proposed.schema.json)
(`x-status`, `x-base` 주석 키만 추가. 배포본에서는 빼도 된다).

호환성: 허용 범위만 넓히는 변경이라 1.0.0을 통과하던 이벤트는 1.1.0도 통과한다
(`cloudevent-envelope-1.1.0-proposed/valid-existing-challenge-completed.json`, `valid-existing-badge-awarded.json`).
목록에 없는 서비스(`/schedule-service`)와 접미사 없는 source(`/social`)는 계속 거부한다. 그래서 SemVer minor(1.1.0)로 본다.

## 3. platform-common에서 할 일 (T-A 후속)

1. `common-contracts/src/main/resources/schemas/cloudevent-envelope-1.1.0.schema.json`(파일 이름은 platform-common 규칙에 따름) 추가, 모듈 버전 1.1.0.
2. 예시 추가(통과): social·content 이벤트 봉투 각 1건. 1.0.0 예시도 1.1.0으로 통과하는 회귀 테스트.
3. 예시 추가(거부): 목록에 없는 서비스(`/schedule-service`), 접미사 없는 source.
4. README의 소비 방법에 "새 생산자 서비스는 봉투 minor 버전으로 추가한다"를 적는다.
5. GitHub Packages 배포는 T-A와 같은 조건(권한·자격 증명 확인 시)으로 한다.

## 4. 함께 결정할 대안 (platform-common 리뷰에서 선택)

| 안 | 내용 | 장단점 |
|---|---|---|
| A (요청안) | E1에 필요한 social·content만 추가. Phase마다 minor 증가 | 서비스 경계와 1:1 검사를 유지한다. Phase마다 platform-common 릴리스가 필요하다 |
| B | v3 ADR 039의 서비스 전체(recommendation·activity·schedule·deliberation·moderation·asset·commerce 포함)를 한 번에 추가 | 릴리스 횟수가 줄어든다. 아직 없는 서비스 이름이 허용된다 |
| C | `^/[a-z][a-z0-9-]*-service$` 일반 패턴 | 변경이 다시 필요 없다. 오타 source를 봉투 단계에서 못 잡는다(각 이벤트 스키마의 `source` const가 대신 잡는다) |

E1 계약은 A를 전제로 `…:cloudevent-envelope:1.1.0`을 참조한다. B나 C로 정하면 platform-common이 정한 `$id`로 이벤트 스키마의 `allOf[0].$ref`만 바꾸면 된다(데이터 스키마 변경 없음).
