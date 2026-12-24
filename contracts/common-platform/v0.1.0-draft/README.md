# 공통 플랫폼 서비스 간 계약 초안 v0.1.0-draft

작성 2026-11-28 · 상태 **초안(리뷰 전, 미승인)** · 근거 문서: `docs/common-platfom/` 8종 + `policies/global-instructions.md`

실제 개발의 선행 산출물. 각 최상위 폴더는 **같은 이름의 Team-JEGL 저장소로 그대로 옮길 수 있게** 구성했다
(권장 위치: 각 저장소의 `contracts/`). 저장소 생성·commit·push는 하지 않았다.

## 구성

| 폴더 | 이동 대상 저장소 | 내용 |
|---|---|---|
| `platform-common/` | platform-common | [CONVENTIONS](platform-common/CONVENTIONS.md)(RFC 9457·UUID v7·페이지네이션·버전·멱등성), [ERROR_CODES](platform-common/ERROR_CODES.md), [EVENTS](platform-common/EVENTS.md)(CloudEvents 봉투·Topic 카탈로그·핵심 흐름), `schemas/`(Problem·봉투 JSON Schema), `openapi/common-components.yaml`, `examples/` |
| `auth-service/` | auth-service | [AUTH_INTERFACE](auth-service/AUTH_INTERFACE.md)(issuer·JWKS·claim·aud·scope·서비스 간 인증·오류, 권한 매트릭스 빈칸), `scopes.yaml`, `openapi/`, `events/`(registered·activated·withdrawn) |
| `user-service/` | user-service | `openapi/`, `events/`(profile.created) |
| `challenge-service/` | challenge-service | `openapi/`, `events/`(participation.completed) |
| `reward-service/` | reward-service | `openapi/`, `events/`(experience.granted·point.credited·level.increased), [배지·칭호 정의 노출과 배지 공개 보상 확인](reward-service/BADGE_DEFINITION_EXPOSURE.md)(D-V41-105~110) |
| `badge-service/` | badge-service | `openapi/`, `events/`(award.granted) |
| `notification-service/` | notification-service | `openapi/`(알림·SSE·이메일 발송), `events/`(delivery.sent) |
| `web-bff/` | web-bff | [BFF_INTERFACE](web-bff/BFF_INTERFACE.md), [OpenAPI 3.1](web-bff/openapi/web-bff.openapi.yaml), 서버 측 OAuth 토큰 관리·세션 쿠키·CSRF·하위 API 조합 |
| `ai-gateway/` | ai-agent-service의 Gateway 모듈(D-V41-26) | [Mock 추론 내부 계약](ai-gateway/README.md), [OpenAPI 3.1](ai-gateway/openapi/ai-gateway.openapi.yaml) |
| `tools/` | platform-common (계약 CI) | `validate-contracts.mjs` 검증 스크립트 |
| 루트 문서 | ai-team 또는 platform-common `docs/` | [DEPENDENCY_MAP](DEPENDENCY_MAP.md), [DECISIONS_PENDING](DECISIONS_PENDING.md), [VERIFICATION](VERIFICATION.md) |

각 서비스 `events/` 구조: `schemas/<type>.schema.json` + `examples/<type>/valid-*.json`(통과해야 함) / `invalid-*.json`(거부돼야 함).
예시는 생산자·소비자 계약 테스트 픽스처로 그대로 쓸 수 있다. **예시 속 수치(XP 10, 레벨 2 등)는 픽스처이며 정책 값이 아니다.**

## 이식 시 주의

- 이벤트 스키마는 봉투를 `urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1`로 참조한다. 서비스 저장소에서는 이 `$id`를 platform-common이 배포한 스키마로 등록해 해석한다(D-C11, P1).
- 서비스 OpenAPI는 **자체 완결**(외부 `$ref` 없음)이다. 공통 컴포넌트는 같은 이름으로 복사돼 있으며 검증 스크립트가 원본과의 불일치를 실패로 보고한다. 공통 항목의 원본은 `platform-common/openapi/common-components.yaml`에서 관리한다. BFF의 하위 스키마 복사본(`x-copied-from`)도 하위 서비스의 원본이 변경되면 동기화한다. 전체 교차 검증은 서비스 폴더를 함께 둔 이 계약 트리에서 실행한다.
- 서버 URL·issuer 호스트는 `*.invalid` 자리표시자다(도메인 미확정 D-B08).

## 범위 밖 (이번 초안에 없음)

소셜 연동·비밀번호 재설정·MFA 등록 API, 관리자 API(권한 매트릭스 D-B16 대기), 이미지 업로드, 예약(reserved) 이벤트 스키마, 시스템 이벤트 기반 챌린지 진행 입력.

## 검증

```
node tools/validate-contracts.mjs . --yaml <eemeli/yaml 패키지의 dist/index.js 경로>
```

결과와 미검증 항목은 [VERIFICATION.md](VERIFICATION.md).
