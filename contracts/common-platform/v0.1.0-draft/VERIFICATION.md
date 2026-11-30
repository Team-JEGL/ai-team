# 검증 결과 (2026-11-28)

## 실행 환경과 도구

- Node.js v26.13.1 (설치돼 있던 것). Python 없음.
- YAML 파서: 로컬에 이미 있던 `yaml` 2.9.1 (cezar 패키지에 포함된 eemeli/yaml). **새로 설치한 도구 없음.**
- JSON Schema 검증기: ajv 등 정식 구현을 쓸 수 없어 `tools/validate-contracts.mjs`에 **2020-12 부분 구현**을 직접 작성했다.
  지원 키워드 밖의 키워드가 나오면 실패로 처리해 조용히 통과하는 일을 막는다. `format`은 assertion으로 취급한다.

```
node tools/validate-contracts.mjs . --yaml <yaml-dist-path>
→ 합계: PASS 224 / FAIL 0 (exit 0)   전체 출력: tools/last-run-output.txt
```

## 검증됨

| 항목 | 결과 |
|---|---|
| JSON 57개 + YAML 9개(서비스·BFF OpenAPI 7, 공통 컴포넌트 1, scopes.yaml 1) 파싱 (YAML은 중복 키 금지 모드) | 66개 파일 전부 통과 |
| 이벤트 스키마 10종 메타 일관성 ($id↔파일명, `type`/`source`/`dataschema` const, `x-topic`↔type 접두어, 생산 서비스 디렉터리) | 10/10 |
| 유효 예시 15개 통과 (이벤트 12, 봉투 1, Problem 2) | 15/15 |
| 무효 예시 30개 거부 — **의도한 이유로 거부됐는지 출력으로 1건씩 확인** (예: `invalid-contains-email` → `허용되지 않은 속성 email`, `invalid-partitionkey-mismatch` → 의미 검사) | 30/30 |
| 이벤트 의미 검사: `partitionkey` == `x-partition-key` 값 == subject의 ID | 유효 예시 전부 일치 |
| OpenAPI 7개 + 공통: 3.1.x, 로컬 `$ref` 해석, operationId 전역 유일, path 파라미터 선언, 경로·응답 구조 검사(OIDC 리다이렉트·프로토콜 응답 예외 포함) | 통과 |
| OpenAPI media-type 예시 93건을 해당 스키마로 검증(BFF 40건 포함) | 93/93 |
| OpenAPI security scope ⊆ `auth-service/scopes.yaml` | 통과 |
| 서비스 OpenAPI의 공통 컴포넌트 복사본 == `common-components.yaml` 원본 | 7/7 |
| BFF 교차 검사: 하위 operation·scope, 스키마 복사본, 브라우저 응답의 토큰 필드·헤더, 상태 변경의 세션/CSRF 선언 | 스크립트 기준 85건 통과 |
| OpenAPI `Problem`·`FieldError` == `problem-details.schema.json` (주석 제외) | 일치 |
| 결정 ID 교차 확인: 문서에서 참조한 `D-B*`/`D-C*`가 모두 DECISIONS_PENDING에 정의됨 | 미정의 0건 |

### 검증기 자체 음성 테스트

산출물을 임시 사본으로 복사해 결함 9종을 주입하고 실행 → **9종 모두 FAIL로 검출**(PASS 173 / FAIL 12), 사본은 삭제했다.
주입한 결함: 공통 Problem `maximum` 변조(드리프트), 미등록 scope, path 파라미터 이름 불일치, 깨진 `$ref`, 유효 예시의 `amount: 0`,
미지원 키워드 `unevaluatedProperties`, `partitionkey` 불일치, OpenAPI 예시 타입 오류(`level: "2"`), 깨진 JSON.

후속 검증에서는 임시 사본의 `POST /api/v1/auth/logout`에 `security: []`를 지정해 세션과 CSRF 요구가 빠진 경우를 재현했다. 보완한 검사에서 해당 결함을 검출했다(종료 코드 1).

## 미검증 (해야 할 것)

| 항목 | 이유 / 권장 |
|---|---|
| 정식 JSON Schema 2020-12 구현(ajv 등)으로 재검증 | 도구 설치 금지. 서비스 저장소 CI(WU-03e)에서 ajv 2020 + ajv-formats로 같은 예시 재실행 권장 |
| OpenAPI 3.1 공식 스키마·린트(Redocly/Spectral 등) | 미설치. 위 구조 검사는 스크립트가 구현한 범위만 확인 |
| Mermaid 다이어그램 렌더링(EVENTS.md, DEPENDENCY_MAP.md) | 렌더러 없음. 문법은 육안 확인만 |
| 발급자가 AUTH_INTERFACE §4.1 claim(`roles`·`amr`·`sid`·다중 `aud`)을 실제로 발급할 수 있는지 | 구현 전. 기술 검증 항목으로 DECISIONS_PENDING에 기재 |
| JWT 즉시 폐기, Refresh 재사용 감지 | DECISIONS 기술 검증 항목 그대로 |
| CloudEvents 공식 SDK(Kotlin/Java)로 직렬화·역직렬화 호환성 | 구현 단계(WU-03c) |
| SSE 메시지 형식(`text/event-stream`) | OpenAPI로 표현 한계, 문서 규칙만 존재 |
| 단계별 구현·완료 기준과 계약의 대조 | 의존성 맵에 PR 진행 상태 반영. 구현 코드 및 통합 동작은 미검증 |
| 브라우저에서 세션 고정 방어·쿠키 속성·CSRF/Origin 차단·OAuth 토큰 미노출, 실제 OP 로그인·로그아웃과 SSE | 명세와 예시를 정적 검사했다. 브라우저·실제 발급자 통합 테스트는 구현 시 필요 |
| `if/then` 조건부 `causationid` 규칙의 ajv 동작 일치 | 부분 구현 검증기 기준으로만 확인 |
