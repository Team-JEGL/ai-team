# 검증 결과 (community v0.2.0, 2026-12-24)

v0.2.0은 v0.1.0 폴더를 복사한 뒤 D-V41-92~97(2026-12-23 사용자 결정)을 반영해 만들었다. v0.1.0의 검증 기록은 `../community-v0.1.0/VERIFICATION.md`에 남아 있다. 아래 결과는 v0.2.0 폴더만을 대상으로 다시 실행한 것이다.

## 실행 환경과 입력

- Node.js v26.14.0. YAML 파서는 T-0·e1과 같은 eemeli `yaml`이다. `--yaml`에는 `…/node_modules/yaml/dist/index.js` 파일 경로를 넘긴다.
- T-0 검증기: `contracts/common-platform/v0.1.0-draft/tools/validate-contracts.mjs`(수정하지 않음).
- platform-common 기준 스키마: Team-JEGL/platform-common main `c51cb9c7b9bd37e046975cb049c665ed2a9455bb`(봉투 1.5.0 배포본, `resource-publication-1.0.0` 포함)의 `common-contracts/src/main/resources/schemas/`.
- e1 기준: `contracts/common-platform/e1-v0.1.0/`(수정하지 않음).
- python `jsonschema` 4.19.2(행렬 검사). 공식 실행은 `.github/contract-ci/verify.sh`의 잠금 venv를 쓴다.

## 1. T-0 검증기

```
cd contracts/common-platform/community-v0.2.0
node ../v0.1.0-draft/tools/validate-contracts.mjs . --yaml <yaml/dist/index.js> --platform-common <c51cb9c 스키마 폴더>
→ 합계: PASS 246 / FAIL 0 (exit 0)
```

| 항목 | 결과 |
|---|---|
| JSON·YAML 파싱(중복 키 금지) | 93개 파일 통과 |
| 이벤트 스키마 메타 일관성 | 8/8 |
| 유효 예시 통과 | 29/29 |
| 무효 예시 거부 | 46/46. 새 무효 예시 3건: `invitation-created.v1/invalid-expires-at-null`(만료 시각 필수), `member-joined.v1/invalid-unknown-role`(MODERATOR는 enum 밖), `space.created.v1/invalid-unregistered-join-policy`(FREE_JOIN은 enum 밖) |
| OpenAPI 구조·scope·예시 검증 | 72건 통과 |

## 2. 보조 검사 `tools/check-community.mjs`

```
node tools/check-community.mjs . --e1 ../e1-v0.1.0 --platform-common <c51cb9c 스키마 폴더> --yaml <yaml/dist/index.js>
→ 합계: PASS 254 / FAIL 0 (exit 0)
```

| 묶음 | v0.2.0에서 바뀐 내용 | PASS |
|---|---|---|
| A | 봉투 1.5.0·resource-publication 1.0.0 사본이 배포본과 같다. 제안 사본과 이전 봉투 파일이 없다 | 9 |
| B | `x-published-schema-ref`가 배포본을 가리킨다 | 5 |
| C | 이벤트 8종이 봉투 1.5.0을 참조한다 | 16 |
| D | #11 대응(변경 없음) | 49 |
| E | e1과 다른 점은 `svc-community-service` 클라이언트 하나뿐이고, 이 클라이언트에는 `social.relationship.internal:read`만 있다. `community.space:admin` 설명에 D-B16 대기와 HUMAN+ADMIN+MFA 가정이 들어 있다 | 48 |
| F | 결정 ID 정규식이 `D-V41-NN`을 인식한다. 확정된 joinPolicy·memberLimit은 미결 자리 목록에서 뺐다 | 33 |
| G | Q-04 매핑. 경로를 `resource-publication-1.0.0`으로 고쳤다 | 10 |
| H | 개설 상태·결과(변경 없음) | 27 |
| I | CONTRACT_TESTS(CT-30~CT-38 추가) | 14 |
| J | 노출 근거·판정 순서 | 8 |
| K1 | 역할 enum OWNER/ADMIN/MEMBER(OpenAPI와 이벤트) | 2 |
| K2 | JoinPolicy enum 3종, MemberLimit, `Q08_` 자리표시자 없음 | 5 |
| K3 | 확정값 예시 | 1 |
| K4 | `x-role-permissions` == ROLES.md 표 == `listSpaceRoles` 예시 | 8 |
| K5 | 모든 operation의 `x-phase` == PHASES.md 표. O1~O3은 1차이고, CHANNEL·개설권 flag는 기본 false다 | 6 |
| K6 | 개설 상한 409. 초대·수락·승인의 차단 확인, 503, ACCESS_DECISION 4장 | 6 |
| K7 | 초대 만료 7일(OpenAPI·이벤트·예시 +7일) | 4 |
| K8 | README 오류 코드·flag·C3 표시, admin D-B16 | 3 |

## 3. 상태·결과 조합 전수 검사

```
python3 -I tools/check-opening-matrix.py .
→ 합계: PASS 37 / FAIL 0 (exit 0)
```

개설 흐름(OPENING_FLOW 1.1 표와 oneOf)은 v0.1.0과 같다. 봉투만 바꾼 뒤 다시 돌려 그대로 통과함을 확인했다.

## 4. 검사기 음성 테스트 (결함 주입)

임시 사본에 결함을 하나씩 넣고 두 검사기를 돌렸다. 원본은 바꾸지 않았고 사본은 지웠다. 결함을 넣지 않은 기준 실행에서는 FAIL이 없었다.

| 주입한 결함 | check-community | T-0 |
|---|---|---|
| ADMIN 권한에 `SPACE_POLICY_UPDATE` 추가 | K4 FAIL | 통과(못 잡음) |
| `updateSpace`의 `x-phase` 삭제 | K5 FAIL | 통과 |
| `Invitation.expiresAt`에 null 허용 | K7 FAIL | 통과 |
| `svc-community-service`에 `community.membership:read` 부여 | E FAIL | 통과 |
| social scope 클라이언트에서 `svc-community-service` 제거 | E FAIL | 통과 |
| ROLES.md 표의 셀 하나 변경 | K4 FAIL | 통과 |
| 가입 승인 operation에서 D-V41-94 삭제 | K6 FAIL | 통과 |
| 이벤트 봉투 참조를 1.2.0으로 되돌림 | C FAIL | FAIL |
| `listSpaceRoles`를 2차로 표시 | K5 FAIL | 통과 |
| `community.opening.channel` flag 삭제 | K5 FAIL | 통과 |
| JoinPolicy enum에 `FREE` 추가 | K2 FAIL | 통과 |
| `role-changed`의 roleKey를 enum에서 pattern으로 바꿈 | K1 FAIL | 통과 |
| 봉투 1.5.0 사본의 source 목록에 adventure 추가 | A FAIL | FAIL |

check-community는 13종을 모두 잡았다. T-0는 2종만 잡았다.

## 5. 저장소 검사

```
bash .github/contract-ci/verify.sh
→ 공식 검사 13/13 PASS (exit 0)
   draft 1/1, e1 2/2, community-v0.1.0 3/3, community-v0.2.0 3/3, asset 2/2, activity 1/1, admin-audit 1/1

npm test   (ai-team 루트)
→ tests 43, pass 43, fail 0
```

`scripts/verify-common-platform-contracts.mjs`에 community-v0.2.0 패키지(T-0, check-community, check-opening-matrix)와 platform-common pin `c51cb9c`를 추가했다. 시스템 python3으로 돌리면 admin-audit 검사가 `jsonschema[format]`이 없어 실패한다. 이는 환경 문제이고, 잠금 venv를 쓰는 `verify.sh`에서는 통과한다.

## 미검증 (해야 할 것)

| 항목 | 이유 / 권장 |
|---|---|
| 차단 확인의 실제 동작(CT-33~CT-35) | social 내부 관계 일괄 조회 API는 social 계약 범위다. community-service 구현 저장소의 계약 테스트에서 확인한다 |
| `community.space:admin` 주체 조건 | D-B16 확정 대기. 지금은 HUMAN+ADMIN+MFA로 가정한다 |
| web-bff 중계 | C3 범위(CD5) |
| 이벤트 스키마의 common-contracts 승격 | 2차(D-V41-97) |
| OpenAPI 3.1 공식 린트(Redocly·Spectral) | 설치하지 않았다. 스크립트 구조 검사 범위까지만 확인했다 |
