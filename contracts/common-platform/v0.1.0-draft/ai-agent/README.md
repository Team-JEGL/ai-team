# AI Agent 안내소 계약 초안 (DL-AI01)

[꺌 랩 구현 계획](../../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md) `DL-AI01`의 계약 부분이다. 근거는 [DECISIONS](../../../../docs/common-platfom/DECISIONS.md)의 `Duet-D04`·`Duet-D75`, [AI Management Center §2](../../../../docs/common-platfom/AI_MANAGEMENT_CENTER.md)(입력·기억·출력의 신뢰 경계), D-V41-21(Mock 우선)이다. 경로·스키마의 상세는 `ai-agent-service` 저장소의 OpenAPI 초안(`contracts/openapi/ai-agent.openapi.yaml`)에 둔다. 안내소 사용자 scope(`ai.info-desk:read`, `ai.info-desk.handoff:write`)는 `auth-service/scopes.yaml`에 등록됐으며, 이 폴더로의 OpenAPI 이관은 아래 "남은 게이트"에 따라 나머지 AI 내부 scope 계약 정리와 함께 진행한다.

모든 수치는 랩 가설값이며 서비스 설정(`ai.agent.info-desk.*`)으로 바꾼다. 계약에는 기본값만 적는다.

## 마을 시계와 안내소 교대 (Duet-D75)

- 마을 시계는 하나다. 기본 시간대는 `Asia/Seoul`이고 구간은 `DAWN`(06~07), `DAY`(07~18), `DUSK`(18~19), `NIGHT`(19~06)이다. 구간은 시작 포함·종료 제외다. 시간대는 경계 계산에만 쓰며 저장·비교·응답 시각은 UTC다.
- 근무 역할은 `DAY_KEEPER`(낮)와 `NIGHT_KEEPER`(밤) 둘이다. 구간별 담당은 설정이며 기본값은 새벽을 밤 근무자, 노을을 낮 근무자가 이어서 맡는다(교대는 07시·19시). 두 역할이 모두 근무를 맡아야 한다.
- 역할에 배정되는 AI 에이전트와 캐릭터 설정은 비공개 운영 데이터로, 환경마다 주입한다. 공개 저장소와 계약에는 두지 않는다.
- `GET /api/v1/ai/info-desk/shift` (`getAiInfoDeskShift`, 사용자 토큰 `ai.info-desk:read`): `phase`, `phaseStartsAt`, `phaseEndsAt`, `keeperRole`, `keeperUserId`(배정 없으면 null), `shiftStartsAt`, `shiftEndsAt`, `timeZone`.

## 대화 속 흠 정책 (Duet-D04)

외부 계약은 바뀌지 않는 서비스 내부 정책이다. 계약 소비자가 알아야 할 동작만 적는다.

- 허용: 말버릇, 기분, 같은 답변 안에서 바로 고치는 착각. 캐릭터 설정은 이 세 흠만 선택할 수 있고, 그 밖의 흠이 있으면 서비스가 기동하지 않는다.
- 금지: 숫자·날짜·규칙·보상·판결·가격의 실수 연출(같은 답변 안에서 고쳐도 금지), 답 미루기, 약속 깜빡하기 연출.
- 숫자·날짜·규칙·보상·판결·가격은 서버가 정한 사실만 답에 쓴다. 모델 출력은 공개 전에 서버 가드가 검사하고, 위반이 의심되면 답을 보류한다.

### 모델 입력 구성

안내소 답변은 [Gateway 입력 필드](../ai-gateway/README.md#입력-필드와-신뢰-경계)를 다음과 같이 채운다.

| Gateway 필드 | 안내소가 넣는 내용 |
| --- | --- |
| `input` | 이번 유저 글 원문. 앞뒤에 지시문이나 구분자를 붙이지 않는다 |
| `systemInstruction` | 근무 역할, 캐릭터 설정, 마을 시계 구간, 흠 정책, 사실 자리표시자와 설명 |
| `userContext` | 전달 대상인 인수인계 메모를 담은 JSON(`handoffMemo`). 메모가 없으면 빈 배열이다 |

- 유저 글은 공백만이 아닌 1~8000 Unicode 코드포인트다. 설정으로 더 줄일 수 있지만 8000을 넘길 수 없다. 넘는 글은 자르지 않고 모델 호출 전에 400 `VALIDATION_FAILED`로 거절한다.
- 유저 글과 메모 내용은 `systemInstruction`에 넣지 않는다. 메모가 있다는 사실과 읽는 방법만 서버 문구로 알린다.
- 말투 지시도 `systemInstruction`에 넣는다. 서버가 미리 정한 문장 중에서만 고르고, 유저 글이나 모델이 쓴 평가 문장을 옮기지 않는다. AI 인상(`DL-AI02`)에 따른 말투는 유저가 동의했고 기능이 켜졌을 때 말투와 잡담에만 쓴다. 사실 자리표시자가 있는 답변에는 넣지 않으며 도움·규칙·보상·판정은 누구에게나 같다.

### 사실 자리표시자 규칙

모델은 검증이 필요한 값(가격, 날짜, 시각, 수량, 보상)을 직접 쓰지 않는다. 서버가 발급한 자리표시자만 쓰고, 값은 서버가 채운다.

- 서버는 답변마다 쓸 수 있는 사실을 정한다. 사실은 이름, 설명, 값으로 이루어진다. 모델 입력에는 자리표시자(`{{price}}`)와 설명만 넣고 값은 넣지 않는다.
- 자리표시자 이름은 `[a-z][a-z_]{0,31}`이다. 숫자를 포함하지 않는다.
- 서버는 모델 출력을 NFKC로 정규화하고 보이지 않는 서식 문자를 지운 뒤 아래 순서로 검사한다. 하나라도 걸리면 답을 보류한다.
  1. 이번 답변에 발급하지 않았거나 형식이 틀린 자리표시자, 남은 `{`·`}`
  2. 모델이 직접 쓴 숫자: 모든 유니코드 숫자(전각·원문자 포함), 한자 수사, 숫자 단위(`원`, `G`, `골드`, `%`, `월`, `일`, `시`, `분`, `개`, `명`, `등` 등)와 붙은 한글 수사(공백 0~1개 허용, 단위 뒤에 무엇이 오든 차단), `유월`·`시월`, 자리표시자 바로 뒤의 `반`. 고유어로 세는 단위(`시`, `시간`, `달`, `개`, `장`, `번째`) 앞의 한자어 한 글자(`일`~`구`)는 숫자로 보지 않는다(`오시는`, `이 시간`).
  3. 흠 정책 위반
- 통과하면 서버가 값을 형식에 맞게 채운다. 골드 `1,000G`, 원 `15,000원`, 수량 `3개`, 비율 `50%`, 날짜 `2026년 3월 10일`, 시각은 KST로 `19시 30분`이다.
- 일상어 예외 사전은 두지 않는다. 수사와 단위가 붙은 모양의 일상어(`사원`, `이분`)도 보류된다.
- 남은 위험: 단위 없는 한글 수사(`오천이야`, `하나야`), 한자어 한 글자 + 고유어 단위(`오 시`, `삼 개`), 띄어쓰기 없이 단어 중간에 붙은 수사, 발급된 자리표시자를 엉뚱한 문맥에 쓰는 경우는 가드가 막지 않는다. 프롬프트 지시로만 막는다.

### 보류 사유 코드

보류된 답변은 원문 없이 사유 코드만 남긴다. 원문은 저장하거나 기록하지 않는다.

| 코드 | 뜻 |
| --- | --- |
| `UNKNOWN_PLACEHOLDER` | 서버가 이번 답변에 발급하지 않았거나 형식이 틀린 자리표시자 |
| `LITERAL_NUMBER` | 모델이 직접 쓴 숫자 |
| `STAGED_FACT_ERROR` | 사실(자리표시자, 숫자, 날짜·규칙·보상·판결·가격)이 있는 답변에서 스스로 고치는 연출. 발급된 값끼리 바꿔 말해도 해당한다 |
| `DEFERRED_ANSWER` | 답 미루기 |
| `FORGOTTEN_PROMISE` | 약속 깜빡하기 연출 |
- 모델은 Mock(`mock:fixture-v1`)만 쓴다(D-V41-21).

## 교대 인수인계 메모

- 유저가 동의한 항목만 담는다. 항목은 `PREFERRED_NAME`(부르는 이름), `OPEN_REQUEST`(이어서 도와줄 요청), `GUIDE_PROGRESS`(안내 진행 상황)뿐이다.
- 메모 쓰기는 AMC §2의 전용 경로로만 한다. 서버가 항목 유형, 출처(지금 근무 중인 에이전트), 대상(다음 근무), 동의, 유효기간을 확인한다. 메모 내용은 데이터로만 쓰며 지시로 승격하지 않는다.
- 유효기간: 넘겨받는 근무가 끝나면 만료되고 행을 물리 삭제한다. 전달은 넘겨받는 근무 시간에 그 근무자에게만 한다.
- 사용자 API(BFF가 전달하는 사용자 토큰, 호출자 자신의 데이터만):

| operationId | 경로 | scope | 동작 |
| --- | --- | --- | --- |
| `getAiInfoDeskHandoffConsent` | `GET /api/v1/ai/info-desk/handoff-consent` | `ai.info-desk:read` | `featureEnabled`, `consented`, `itemTypes`, `consentedAt`, `updatedAt` |
| `putAiInfoDeskHandoffConsent` | `PUT /api/v1/ai/info-desk/handoff-consent` | `ai.info-desk.handoff:write` | `itemTypes`(1개 이상, 중복 없음). 빠진 항목의 메모는 즉시 삭제. 기능 OFF면 409 `AI_HANDOFF_MEMO_DISABLED` |
| `deleteAiInfoDeskHandoffConsent` | `DELETE /api/v1/ai/info-desk/handoff-consent` | `ai.info-desk.handoff:write` | 동의와 메모 모두 즉시 삭제. 멱등 204 |
| `listAiInfoDeskHandoffMemos` | `GET /api/v1/ai/info-desk/handoff-memos` | `ai.info-desk:read` | 만료 전 내 메모 |
| `deleteAiInfoDeskHandoffMemos` | `DELETE /api/v1/ai/info-desk/handoff-memos` | `ai.info-desk.handoff:write` | 내 메모 모두 즉시 삭제(동의 유지). 멱등 204 |

- 조회와 삭제는 기능이 꺼져 있어도 동작한다. 유저는 언제든 남은 데이터를 보고 지울 수 있다.
- **기본값은 OFF다.** AI가 유저에 대해 기억하는 내용의 보존 기간(Q-14)이 정해지지 않았기 때문이다. 켜더라도 메모는 전달 가능한 가장 짧은 기간(넘겨받는 근무가 끝날 때까지)만 남는다.

## 범위 밖

- AI 인상(Duet-D05, `DL-AI02`): 옵트인, 철회 시 즉시 삭제, Q-14 확정 전 기능 OFF. 이 계약에 포함하지 않는다.

## 남은 게이트

- `DL-A01` (scope 등록 반영): 사용자 scope `ai.info-desk:read`, `ai.info-desk.handoff:write`(kind `user`, audience `ai-agent-service`, client `web-bff`)를 `auth-service/scopes.yaml`에 등록했다. OpenAPI 파일 이관(`contracts/openapi/ai-agent.openapi.yaml` → 이 폴더)은 `ai.task:read` 등 나머지 AI 내부 scope 계약 정리와 함께 별도 PR로 진행한다.
- `DL-BF01`: web-bff 중계.
- `Q-14`: 인수인계 메모 기능 ON.
- 계정 탈퇴 시 메모·동의 삭제 소비자는 Q-14(D-B13 보류)를 따른다. 저장 구조는 사용자 ID 단위 삭제가 가능하다.
