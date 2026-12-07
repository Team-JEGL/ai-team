# 개설권 예약 상태 이벤트 생산자 계약 초안

ai-team main `5f7f653df42faca525cdf25c0a93003ecec3eb20`의 [Asset OpenAPI](../openapi/asset-opening.openapi.yaml)와 [개설권 정산 의미 계약](../../../asset-opening-draft/README.md)을 기준으로 한다. [이벤트 계획](../../../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md)의 Asset 라우팅과 [공통 이벤트 규칙](../../../v0.1.0-draft/platform-common/EVENTS.md)의 CloudEvents JSON structured mode를 사용한다.

## 봉투와 라우팅

| 항목 | 생산자 규칙 |
|---|---|
| source / type / Kafka topic | `/asset-service` / `asset.reservation.changed.v1` / `asset.transaction.events` |
| value / Kafka 헤더 | CloudEvent JSON 전체 / `content-type: application/cloudevents+json; charset=UTF-8` |
| subject | `reservation/<data.reservationId>` |
| partitionkey / Kafka record key | 둘 다 `data.reservationId`의 소문자 UUID v7 문자열 |
| dataschema | `urn:team-jegl:contracts:asset-service:event:asset.reservation.changed.v1` |
| id / time | 전이별 UUID v7 / 사건 발생 UTC 시각 |
| specversion / datacontenttype | `1.0` / `application/json` |

[이벤트 스키마](schemas/asset.reservation.changed.v1.schema.json)는 `$defs/data`에 payload를 정의하고, `allOf`에서 공통 봉투 `urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.3.0`을 참조한다. 이 참조는 platform-common PR #7 병합 SHA `00acb0329a3ebe0de375d39c2b87ab29e7a492d2`의 `common-contracts/src/main/resources/schemas/cloudevent-envelope-1.3.0.schema.json`으로 해석한다. GitHub 태그·릴리스 및 해당 스키마를 담은 산출물의 배포 여부는 미확인이다. 봉투 버전 1.3.0, CloudEvents 규격 버전 1.0, 이벤트 타입의 v1은 각각 독립적이다.

예약 변경과 발행 의도를 같은 트랜잭션에 기록한다. 논리 이벤트 ID는 해당 전이의 Outbox 기록에 한 번 부여한다. 발행 확인 유실, 릴레이 재시작 등으로 동일 Outbox 기록을 재전달할 때 최초 ID를 유지한다. 같은 예약의 다른 전이는 별도 이벤트 ID를 사용한다. 같은 예약의 순서는 해당 Kafka 파티션 범위에서 다룬다. 다른 이벤트가 직접 원인이면 공통 규칙에 따라 `causationid`를 기록한다.

## payload와 발행 조건

`openingId`는 OpenAPI 개설 요청의 UUID v7이고, `reservationId`는 Asset이 성립시킨 예약의 UUID v7이다. 파티셔닝 기준은 예약 ID다. `previousStatus`와 `reservationStatus`는 커밋 직전과 직후 상태다. 두 상태 필드는 필수이며 최초 예약의 직전 상태만 null이다. 값은 OpenAPI `ExistingReservation.reservationStatus` 및 성공 응답 결과에서 재사용한다.

| 상황 | 허용 전이 또는 발행 결과 |
|---|---|
| 예약 성립 커밋 | null → RESERVED, 논리 이벤트 1건 |
| 확정 커밋 | RESERVED → CONFIRMED, 논리 이벤트 1건 |
| 해제 커밋 | RESERVED → RELEASED, 논리 이벤트 1건. 예약 ID·openingId 어느 주소로 해제하더라도 같은 효과는 한 번만 커밋한다. |
| 보상 효과 커밋 | CONFIRMED → COMPENSATED, 논리 이벤트 1건. O9의 보상 효과를 커밋한 경우에 해당한다. |
| openingId 해제의 RESERVATION_ABSENT, 조회의 부재, 404 | 발행 0건. 부재 관찰 후 예약이 성립하면 같은 해제 요청의 재확인에서 실제 해제가 커밋될 때 RELEASED를 발행한다. |
| fence의 EXISTING_RESERVATION, 과거 HTTP 성공·확정 거부 재현, 이미 해제된 예약의 해제 확인 | 새 발행 0건. 반환된 상태나 과거 성공으로 현재 상태 변화 여부를 추정할 수 없다. |
| APPROVAL_PENDING, 처리 중, 거부, 타임아웃, 롤백 | 이 결과 자체로 발행 0건. 응답 유실 전에 이미 전이가 커밋됐다면 당시 기록한 이벤트의 전달만 계속한다. |
| RESERVATION_FENCED | openingId의 영속 차단 커밋이다. Asset 예약 스트림과 별도 Asset 이벤트 모두 발행 0건이다. |

Community의 동기 정산 근거와 O1~O14 상태 흐름은 [기존 계약](../../../community-v0.1.0/OPENING_FLOW.md)을 따른다. Community가 종결 시 발행하는 [opening-settled.v1](../../../community-v0.1.0/community-service/events/schemas/community.space.opening-settled.v1.schema.json)은 개설 집계 이벤트다. O12의 fence 확인 등은 Asset HTTP 결과로 판단한다. Asset 이벤트 수신을 동기 명령의 성공 확인이나 Community 종결 조건으로 추가하지 않는다.

## 사용자 결정과 운영 정책 경계

예약 ID 없는 fence는 현행 HTTP 확인과 Community O12 정산 이벤트로 유지한다. Asset 예약 스트림만 구독하면 차단 이력을 볼 수 없다. 이 계약의 예약 ID 기반 subject와 키는 유지한다.

승인 주체·범위와 보상 형태는 별도 운영 정책에 남긴다. 이 이벤트는 보상 효과가 커밋된 예약의 `CONFIRMED → COMPENSATED` 전이를 전달한다. 승인 결정과 보상 커밋은 [Asset 내부 감사](../../README.md#보상-승인과-내부-감사)에서 연결한다. Kafka에는 승인 연결 식별자, 승인자, 사유 원문, 감사 레코드를 추가하지 않는다.

## 로컬 검증

ai-team 체크아웃의 계약 폴더(`contracts/common-platform/asset-opening-v0.1.0`)에서 실행한다. 아래 범용 T-0 검사는 Node.js 20 이상과 YAML 파서가 필요하다. `YAML_DIST`를 `yaml/dist/index.js`의 절대 경로로 지정한다. `--platform-common`에는 지정 커밋의 Git 객체를 보유한 저장소 경로를 넘긴다. 범용 검사기는 그 커밋에서 봉투 1.3.0을 읽어 등록하며, Asset 전용 검사기는 같은 커밋에서 구 봉투와 호환성 예시도 읽는다. 이미 객체가 있는 저장소는 두 검사에서 재사용할 수 있다.

```bash
(
  set -e
  scratch=$(mktemp -d)
  pin=00acb0329a3ebe0de375d39c2b87ab29e7a492d2
  export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_TERMINAL_PROMPT=0
  git init --quiet --template= "$scratch/platform-common"
  timeout 60 git -C "$scratch/platform-common" fetch --no-tags --depth=1 \
    https://github.com/Team-JEGL/platform-common.git "$pin"
  fetched=$(git -C "$scratch/platform-common" rev-parse --verify 'FETCH_HEAD^{commit}')
  test "$fetched" = "$pin"
  printf 'platform-common SHA: %s\n' "$fetched"

  timeout 60 node ../v0.1.0-draft/tools/validate-contracts.mjs . \
    --yaml "${YAML_DIST:?yaml/dist/index.js의 절대 경로를 지정하세요}" \
    --platform-common "$scratch/platform-common"

  python3 -m venv "$scratch/venv"
  PIP_CONFIG_FILE=/dev/null timeout 120 "$scratch/venv/bin/python" -m pip --isolated install \
    --index-url https://pypi.org/simple --no-cache-dir --require-hashes --only-binary=:all: \
    -r tools/reservation-event-requirements.lock
  timeout 60 "$scratch/venv/bin/python" -I tools/check-reservation-event.py \
    "$scratch/platform-common"
)
```

[잠금 파일](../../tools/reservation-event-requirements.lock)은 직접·전이 의존성의 버전과 wheel SHA-256을 고정한다. 지원 범위는 CPython 3.14 일반 빌드(cp314)와 glibc 기반 Linux x86_64다. Ubuntu 26.04.1 LTS에서 Git 2.53.0, CPython 3.14.4, pip 25.1.1로 검사 6/6을 확인했다. 다른 Python ABI·운영체제·아키텍처는 별도 잠금과 검증이 필요하다. 공개 HTTPS fetch와 격리 venv는 platform-common 배포 경로 태스크 `5dca00b0-d70d-4449-834d-b5d4fec72e70`에서 검증한 방식이다.

잠금을 갱신할 때는 같은 지원 환경의 새 venv에서 변경할 직접 의존성 버전을 정한다. 위와 같은 PyPI 인덱스에서 `pip download --only-binary=:all: --no-cache-dir --dest <빈-디렉터리>`에 `jsonschema[format]==<버전>`, `referencing==<버전>`, `PyYAML==<버전>`을 넘겨 전이 wheel까지 받는다. 기존 잠금과 버전 차이를 검토하고, 각 wheel의 버전과 `pip hash <wheel>`의 SHA-256으로 잠금 전체를 갱신한다. `jsonschema[format]` extra를 유지하고, 위 해시 검증 설치와 검사 6건을 빈 venv에서 다시 실행한다.

[예시](examples/asset.reservation.changed.v1)의 JSON은 Kafka value다. 검사기는 topic·Kafka key를 별도 인자로 검사하고, 같은 Outbox 전이의 정상 재전달과 ID 변경 반례를 비교한다. 정상·반례, 상태 조합, 구 봉투의 Asset 거부와 1.3.0의 기존 이벤트 수용을 검사한다. 단일 CloudEvent로는 실제 커밋·HTTP 재현·재전달 이력을 판별할 수 없다. 위 발행 건수, 롤백과 재시작, 동시성은 후속 서비스 통합 검증 대상이다.
