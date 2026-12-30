# 공통 플랫폼 계약 로컬 검증

Node.js 20 이상과 Git이 필요합니다. 아래 명령을 저장소 루트에서 실행합니다. 경로는 절대 경로를 권장하며 상대 경로는 명령을 실행한 디렉터리 기준입니다.

```bash
YAML_DIST=/path/to/node_modules/yaml/dist/index.js \
PLATFORM_COMMON_REPO=/path/to/platform-common \
COMMUNITY_PYTHON=/path/to/community-venv/bin/python \
ASSET_PYTHON=/path/to/asset-venv/bin/python \
AUDIT_PYTHON=/path/to/audit-venv/bin/python \
node scripts/verify-common-platform-contracts.mjs
```

- `YAML_DIST`에는 eemeli/yaml 2.x의 `dist/index.js`를 지정합니다. 예를 들어 저장소 밖의 임시 디렉터리에 `npm install --prefix "$deps" yaml@2`로 준비할 수 있습니다.
- `PLATFORM_COMMON_REPO`에는 E1 기준 `d59dc34`, Community v0.1.0 기준 `a90da95`, Community v0.2.0 기준 `c51cb9c`(봉투 1.5.0), Asset 봉투 1.3.0 및 Activity 제안의 비교 기준 `00acb0329a3ebe0de375d39c2b87ab29e7a492d2`의 Git 객체가 모두 있는 로컬 저장소를 지정합니다. 명령은 고정 SHA에서 읽으므로 해당 저장소의 체크아웃 브랜치에 의존하지 않습니다. 얕은 복제본에 객체가 빠져 있으면 실행 전에 가져옵니다.
- Python 경로는 의존성을 설치한 각 가상환경의 실행 파일을 지정합니다. 새 가상환경에는 Community용으로 `jsonschema==4.19.2`, `referencing==0.36.2`, `PyYAML==6.0.3`을 설치합니다. Asset은 [해시 잠금 설치 절차](asset-opening-v0.1.0/asset-service/events/README.md#로컬-검증)를 따릅니다(CPython 3.14, glibc Linux x86_64). Audit은 [감사 계약의 설치 절차](admin-audit-v0.1.0/README.md#검증)를 따릅니다.

| 패키지 | 실행하는 공식 검사 |
| --- | --- |
| `v0.1.0-draft` | T-0 |
| `e1-v0.1.0` | T-0, `check-e1.mjs` |
| `community-v0.1.0` | T-0, `check-community.mjs`, `check-opening-matrix.py` |
| [`community-v0.2.0`](community-v0.2.0/README.md) | T-0, `check-community.mjs`(A~K), `check-opening-matrix.py` (`COMMUNITY_PYTHON` 재사용) |
| [`community-v0.3.0`](community-v0.3.0/README.md) | T-0, `check-community-v030.mjs`(A~G, `community-v0.2.0` 호환·의미 규칙·결정 ID 교차 검증) |
| `asset-opening-v0.1.0` | T-0, `check-reservation-event.py`, `check-compensation.py` |
| [`asset-core-v0.1.0`](asset-core-v0.1.0/README.md) | T-0, `check-asset-core.mjs`(asset-opening 교차 검증) |
| [`asset-core-v0.2.0`](asset-core-v0.2.0/README.md) | T-0, `check-asset-core.mjs`(asset-opening·v0.1.0 교차 검증, 정식 `POINT`/G, 두 flag OFF, 주간 지표, 결정 ID 정합성) |
| [`activity-v0.1.0-draft`](activity-v0.1.0-draft/README.md) | `check-activity-envelope.py` (`ASSET_PYTHON` 재사용) |
| `admin-audit-v0.1.0` | `verify.py` |
| `asset-opening-draft` | 문서에 정산 의미와 연동 시나리오를 정의합니다. 실행 가능한 계약 파일과 전용 검사기가 없으며 개설 상태와 응답 예시는 Community와 Asset 검사에서 검증합니다. |

검사마다 해당 패키지 루트에서 별도 프로세스를 실행합니다. T-0과 E1의 동일 ID 스키마는 각자의 레지스트리에서 검증합니다. 개별 검사 출력에 이어 패키지별로 통과한 진입점 수를 표시합니다. 문서 전용 항목은 실행 결과 집계에서 제외합니다.

종료 코드 `0`은 공식 검사 21개 모두 통과, `1`은 검사 실패 또는 실행 오류(시간 초과 포함), `2`는 필수 경로나 고정 Git 객체 누락 등 준비 실패입니다. 준비에 성공하면 앞선 검사가 실패해도 뒤의 검사를 실행합니다.
