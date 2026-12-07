# V41-C2 관리자 감사·feature flag 공통 계약 초안

상태 **독립 리뷰 전**. [ROADMAP §7.3](../../../docs/common-platfom/ROADMAP.md#73-v41-첫-병렬-묶음-동시-3개)의 V41-C2는 선행 의존성이 없다. 기계 판독 계약은 [관리자 감사 레코드 JSON Schema](schemas/admin-audit-record.schema.json)다. 서비스별 감사 저장소에 남기는 논리 레코드 형식이다.

## 근거와 필드

[V4.1 §10 관리자 조치 감사](../../../docs/common-platfom/PLATFORM_REQUIREMENTS.md#10-ai-agent--admin-console)와 [§11 공통 연동](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md#11-공통-연동--migration)의 민감 원문 최소화를 적용한다. [EVENT_CONTRACT_PLAN §3·§4.3](../../../docs/common-platfom/EVENT_CONTRACT_PLAN.md)의 서비스별 감사 저장, `PrincipalRef`·`ResourceRef`·`correlationid`를 재사용한다. 식별자와 시각은 [공통 규약 §2·§3](../v0.1.0-draft/platform-common/CONVENTIONS.md)을 따른다. 아래 필드는 모두 필수다.

| 필드 | 작성 규칙 |
| --- | --- |
| `actor` | 인증·실행 문맥에서 확인한 `PrincipalRef {type,id}`. 위임 호출에서도 실제 실행 주체를 식별한다. 공통 참조 모델의 UUID 형식을 바탕으로, 이 감사 레코드의 플랫폼 발급 주체 ID에는 공통 식별자 규약의 소문자 UUID v7 정규형을 적용한다. |
| `action` | 처리 서비스에서 정의한 안정적인 행위 코드. |
| `target` | 소유 서비스가 확인한 `ResourceRef {namespace,type,id}`. 플랫폼 대상 ID는 소문자 UUID v7. 외부 ID도 민감 정보가 없는 불투명 식별자여야 한다. |
| `reason` | 서버가 허용 목록에서 확인한 사유 코드. 사용자 입력 설명을 복사하지 않는다. |
| `time` | 변경 확정 시각. 서버가 기록한 RFC 3339 UTC(`Z`). |
| `before`, `after` | 감사 목적에 필요한 요약 상태. 일반 대상은 서비스가 허용한 상태 코드 `{"state":"ACCOUNT_ACTIVE"}` 형태를 사용한다. `null`은 해당 상태의 부재를 뜻한다. 원문을 생략해야 할 때는 `{"state":"VALUE_REDACTED"}`로 표시한다. |
| `requestId` | 요청 경계에서 생성하거나 신뢰할 수 있는 호출 경계에서 전달받은 UUID v7. 관리 요청의 추적에 사용한다. |
| `correlationid` | 동일 실행 흐름을 묶는 UUID v7. 이벤트가 있는 흐름은 [공통 CloudEvents 봉투 규약](../v0.1.0-draft/platform-common/schemas/cloudevent-envelope.schema.json)의 최초 이벤트 ID를 사용하고, 이어지는 작업은 기존 값을 승계한다. 이벤트 없는 독립 흐름은 경계에서 UUID v7을 발급한다. |

[SECURITY](../../../docs/common-platfom/SECURITY.md)에 따라 요청·응답 본문, 자유 입력 사유, 인증 헤더·쿠키·토큰·자격 증명, 개인정보·비공개 콘텐츠 원문, 전체 설정을 감사 기록에 복사하지 않는다. 서비스별 허용 목록에서 상태와 사유 코드를 선택한다. 코드 형식 검증만으로 원문이나 비밀의 혼입을 판별할 수 없으므로, 임의 문자열이 코드 필드에 들어오지 않도록 생산자가 확인한다.

## Flag 기본 OFF와 변경 감사

1. 신규 flag의 기본값은 OFF다. 유효하고 승인된 설정에서 명시적으로 `true`가 확인된 경우에만 서버가 해당 기능을 허용한다. 누락, 미등록, 판독 실패, 잘못된 값은 OFF로 처리한다. UI 노출도 같은 유효 상태를 따르며, 서버 API가 직접 호출을 차단한다. ON은 기존 인증·인가·승인 조건을 대체하지 않는다.
2. 관리 경로에서 값을 설정·해제하거나 롤백해 저장 상태가 달라지면 `FEATURE_FLAG_CHANGED`를 기록한다. 대상은 `platform/feature-flag`와 등록된 flag의 안정적인 UUID v7이다. 전후 스냅샷은 각각 `{"enabled":true}`, `{"enabled":false}`, `{"enabled":null}` 중 하나다. 내부 `null`은 명시 설정 없음(유효 기본값 OFF)을 의미한다. 따라서 미설정에서 명시 OFF로 바뀌는 경우도 감사한다.
3. 소유 서비스는 확정된 전후 값으로 기록을 생성하고, 변경과 감사 기록을 함께 내구성 있게 확정한다. 감사 기록을 내구성 있게 남길 수 없으면 flag 변경을 확정하지 않는다. 동일 변경의 재시도는 성공 감사 기록을 중복 생성하지 않는다. 동일 값 재설정이나 거절·실패는 성공한 변경으로 기록하지 않는다.

## 미결 정책

| 참조 | 확정 후 적용할 사항 |
| --- | --- |
| D-B13 · Q-36 | 감사 데이터 보존 기간 및 삭제·익명화 정책 |
| D-B16 · Q-13 · Q-36 | 변경·조회·승인 권한과 역할 매트릭스, 고위험 승인 범위. [기존 권한 초안 §6](../v0.1.0-draft/auth-service/AUTH_INTERFACE.md#6-권한-매트릭스--미확정-d-b16)과 관리자 MFA 요구를 따른다. |
| Q-36 | 환경별 사용 승인, 배포 순서·시점, 점진 적용 범위와 롤백 정책 |

결정 출처는 [V4.1 §14 Decision Log](../../../docs/common-platfom/DECISIONS.md#14-decision-log--확정-방향과-미결-상세-정책)와 [기존 계약의 미결 목록](../v0.1.0-draft/DECISIONS_PENDING.md)이다.

## 검증

저장소 루트에서 Python 3.10 이상과 `venv`·`pip`로 격리 환경을 만든다. 날짜·시간 검증에는 `rfc3339-validator`가 필요하며, UUID 검증은 `jsonschema`에 포함된다.

```bash
v41c2_venv=$(mktemp -d)
python3 -m venv "$v41c2_venv"
"$v41c2_venv/bin/python" -m pip install 'jsonschema==4.25.1' 'rfc3339-validator==0.1.4'
"$v41c2_venv/bin/python" contracts/common-platform/admin-audit-v0.1.0/verify.py
```

Draft 2020-12 메타스키마와 레코드 형식, 필수 필드 누락, 민감 원문 속성, flag 형식·무변경 거부를 확인한다. 별도 구현 검증에서 유효값 판정, 서버 게이트, 변경과 감사의 동시 확정, 재시도 및 코드 허용 목록을 확인할 수 있다.
