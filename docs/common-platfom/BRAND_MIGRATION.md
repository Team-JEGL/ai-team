# 꺌 명칭 이전 계획

[브랜드 정책](BRAND.md) · D-V41-51 · 2026-12-15

> **정책 결정 (2026-12-15):** **Common Platform 명칭 유지, CDS→GDS만 적용(2026-12-15 사용자 결정)**.
> - `Common Platform` 명칭과 저장소·공용 모듈명 `platform-common`, 문서·계약 경로, Maven/Gradle 좌표, JVM 패키지, Kafka 설정, 스키마 URN, MN56 경로, Cezar 프로젝트 ID 및 코드 식별자는 **모두 현행 유지**하며 이전하지 않는다.
> - 명칭 변경 적용 범위는 **디자인 시스템(`Common Design System (CDS)` → `Ggyaal Design System (GDS)`)** 과 꺌(ggyaal) 공식 서비스명·도메인(`ggyaal.com`) 정책으로 한정한다.

## 실행 순서와 전환 조건

1. `ai-team` 문서에서 `Common Platform` 명칭을 유지하고 `CDS` → `GDS` (`Ggyaal Design System`) 표기와 꺌(ggyaal) 브랜드 정책을 반영한다.
2. 다른 저장소의 산문 변경은 `reward-service`의 `CDS` → `GDS` 표기 갱신만 후속 승인 후 진행하며, `Common Platform` / `platform-common` 산문과 코드 식별자는 건드리지 않는다.
3. Figma 팀 라이브러리 `Common Design System` → `Ggyaal Design System` 개명·게시는 별도 승인 후 진행한다.
4. 공식 도메인 `ggyaal.com`의 실제 인프라·인증 전환은 별도 운영 승인 절차로 진행한다.

## 적용 대상 (CDS → GDS 및 공식 도메인)

### ai-team 문서

- **적용:** 디자인 시스템 표기 `CDS` → `GDS` (`Ggyaal Design System`) 및 꺌(ggyaal) 브랜드 정책([BRAND.md](BRAND.md), [DECISIONS.md](DECISIONS.md) D-V41-51).
- **제외(일반 기술 약어):** JVM Class Data Sharing 약어 `CDS` (`docs/common-platfom/INFRASTRUCTURE.md:83`, `docs/common-platfom/ARCHITECTURE_GAP_ANALYSIS.md:319`)는 기존 표기를 유지한다.

### 다른 저장소의 GDS 산문 변경 (승인 후 적용)

| 저장소 | 승인 후 변경과 근거 |
| --- | --- |
| reward-service | `themeKey.description`의 CDS 표기를 GDS로 갱신하고 계약 원본과 동기화. `contracts/openapi/reward-service.openapi.yaml:311` (`ec76615`) |

그 외 저장소(`auth-service`, `platform-common`, `challenge-service`, `content-service`, `social-service`, `web-bff`, `infrastructure`, `ai-team-discord-bot`, `activity-service`, `ai-agent-service`, `asset-service`, `community-service`, `notification-service`, `user-service`)는 `Common Platform` / `platform-common` 명칭 유지 결정에 따라 산문·식별자 이전 대상에서 제외한다.

### Figma 게시 라이브러리 이전안 (승인 후 적용)

| 대상 | 영향·작업 순서 | 호환과 롤백 | 작업량 및 승인 |
| --- | --- | --- | --- |
| Figma 게시 라이브러리: `Common Design System` → `Ggyaal Design System` | Figma 팀 라이브러리와 구독 클라이언트. 구독 파일 목록과 파일·라이브러리·컴포넌트 키 확보 → 동일 라이브러리의 표시명 변경·게시 → 검색과 인스턴스 연결 비교 | 최소 다음 게시 주기까지 구독·키·검색 검증. 연결 손상 시 이전 표시명과 인계 문서를 복원하고 이전 게시 상태에서 연결 재확인 | 1–3일. Figma 개명·게시 범위 승인 |

- 근거: `docs/common-platfom/AGENTS.md:114–115`. [클라이언트 파일](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg), [라이브러리 파일](https://www.figma.com/design/jZtrjRWTaVPMJJLrWI72qL)의 `get_libraries`에서 동일 키의 팀 라이브러리 구독을 확인했고, 클라이언트의 라이브러리 제한 검색에서 `ContentCard`와 `design_systems/Common Design System/components/ContentCard` 반환을 확인했다.
- 팀 전체 구독 목록과 개명 후 키 보존 여부는 이전 승인 후 확인한다. `Common Platform Client`는 기존 표기를 유지한다.

### 공식 도메인 `ggyaal.com` 운영 전환 (별도 승인)

공식 도메인 `ggyaal.com`의 실제 적용은 브랜드 결정과 별도의 운영 작업이다. 공개 ingress·issuer 전환을 요청하면 DNS/TLS, OIDC discovery/JWKS, 허용 issuer·audience·콜백 및 세션 호환을 조사한 후 전환·복귀 절차를 승인받는다. 현재 근거는 `infrastructure/scripts/mn56-stack.sh:223,268`, `infrastructure/docs/mn56-stack.md:34,45`다. 이 단계에서 현재 DB·토픽·Compose·인증 이름의 전환을 제안하지 않는다.

## 현행 유지 확정 항목 (이전 대상 아님)

2026-12-15 사용자 결정에 따라 아래 `Common Platform` / `platform-common` 관련 경로·패키지·식별자는 모두 현행 그대로 유지한다.

| 구분 | 현행 유지 대상 | 대표 근거 |
| --- | --- | --- |
| ai-team 경로·CI | `docs/common-platfom/`, `contracts/common-platform/`, `scripts/verify-common-platform-contracts.mjs`, `.github/workflows/common-platform-contracts.yml` | `config/repositories.psd1:5`, `.github/contract-ci/package.json:2` |
| 진행 상태 program ID | `common-platform` 및 상태 파일명·CLI 기본 인자 | `scripts/lib/progress.mjs:3,5`, `scripts/TeamJegl.Progress.psm1:28` |
| 저장소 slug | `Team-JEGL/platform-common` | `platform-common/settings.gradle.kts:8`, `platform-common/README.md:25` |
| Maven/Gradle 좌표·태그 | `com.github.teamjegl:common-{bom,core,kafka,test,web,contracts}`, `common-contracts/v*` | `platform-common/settings.gradle.kts:9–10`, `platform-common/build.gradle.kts:10` |
| JVM 패키지·Spring 등록·속성 | `com.github.teamjegl.common.{core,kafka,web,contracts,testing}`, `com.github.teamjegl.common.web.traceId` | `platform-common/common-core/.../UuidV7Generator.kt:1`, `platform-common/common-web/.../ProblemTraceFilter.kt:13` |
| Kafka 재시도 설정 | `platform.common.kafka.retry.{enabled,max-retries,interval-ms,dlt-suffix}`, `PLATFORM_COMMON_KAFKA_RETRY_*` | `platform-common/common-kafka/.../KafkaRetryProperties.kt:5` |
| 스키마 URN | `urn:team-jegl:contracts:platform-common:schema:` | `platform-common/common-contracts/.../cloudevent-envelope-1.5.0.schema.json:3` |
| MN56 캐시·상태 경로 | `common-platform-mn56` | `infrastructure/docs/mn56-stack.md:12–15` |
| Cezar 프로젝트 ID·로드맵 경로 | Cezar 프로젝트 ID `platform-common`, `web-bff/.ai/cezar/config.json:3` | Cezar `GET /api/v1/projects`, `ai-team-discord-bot/src/features/monitoring/projects.ts:17` |

## 후속 승인 목록

- `reward-service` OpenAPI `themeKey.description`의 `CDS` → `GDS` 갱신 및 계약 동기화.
- Figma 동일 라이브러리 내 `Common Design System` → `Ggyaal Design System` 개명 범위와 게시 시점.
- 공식 도메인 `ggyaal.com` 운영 전환의 별도 범위와 일정.
