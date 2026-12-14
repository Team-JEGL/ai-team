# 꺌 명칭 이전 계획

[브랜드 정책](BRAND.md) · D-V41-51 · 2026-12-15

## 실행 순서와 전환 조건

1. 1단계에서 ai-team 산문을 갱신하고 계약 검증을 통과시킨다. 다른 저장소 산문은 아래 변경 목록을 바탕으로 승인 후 저장소별 PR로 진행한다.
2. social #5와 activity #1이 병합 또는 종료되고 최신 기본 브랜치에서 빌드와 계약 테스트가 통과한 직후를 첫 식별자 전환 후보로 잡는다. auth #11과 content는 아래 스냅샷에 따라 영향을 확인한다. 쌓이는 기능 PR 전체를 일괄 동결할 필요는 없으며, 이름을 바꾸는 표면과 겹치는 저장소에만 전환 창을 합의한다.
3. 사용자가 승인한 B 항목을 의존성이 낮은 표시명부터 처리한다. 외부 소비자가 있는 패키지와 운영 엔드포인트는 먼저 호환 경로를 구축한다. 기존 소비자, 오래된 배포와 재시도 작업을 확인 후 전환한다.
4. 호환 기간은 아래 최소 제안과 소비자 확인을 함께 적용한다. 배포·빌드·이벤트 소비 또는 로그인에 회귀가 발생하면 해당 항목의 구 경로를 복구하고, 의존 서비스 전체를 함께 검증한다. 구 경로 제거는 별도 승인 시점이다.

## 영향 목록

A는 산문 변경 묶음, B는 동일한 전환 절차를 공유하는 식별자 묶음, C는 일반 용도의 공통 요소다. 동일 문자열이 다른 역할로 쓰이면 역할별로 분리한다. 근거는 저장소 루트 상대 경로 기준이다.
확인된 목록은 A 9묶음, B 12개 근거 행, C 5묶음이다. B는 공통 경로 소비와 같은 중복을 합쳐 이전 조치 10개로 계획한다. A는 변경 목록의 저장소별 양성 행과 ai-team 양성 행을 합산했다.

### ai-team

| 분류 | 대상 | 대표 근거 |
| --- | --- | --- |
| A | 플랫폼·GDS 문서 및 Project-B 연동 설명, 에이전트 지침, 상태 문서 | `docs/common-platfom/README.md:1`, `docs/common-platfom/AGENTS.md:108`, `docs/project-b/REQUIREMENTS.md:88`, `docs/status/current.md:16` |
| B | 문서·계약 경로, 파일명, 카탈로그 및 상대 링크, 검증기와 GitHub Actions workflow/job 식별자·표시명 | `config/repositories.psd1:5`, `scripts/verify-common-platform-contracts.mjs:7`, `.github/workflows/common-platform-contracts.yml:1`, `.github/contract-ci/package.json:2` |
| B | 자동화 진행 상태의 program ID `common-platform`과 그에 따른 상태 파일명, Node·PowerShell 기본 인자 | `scripts/lib/progress.mjs:3`, `scripts/lib/progress.mjs:5`, `scripts/TeamJegl.Progress.psm1:28` |
| C | JVM Class Data Sharing 약어 CDS | `docs/common-platfom/INFRASTRUCTURE.md:83`, `docs/common-platfom/ARCHITECTURE_GAP_ANALYSIS.md:319` |

### 백엔드·계약

대표 줄은 로컬 `origin/main` 기준이다. 조사 범위는 서비스 11개와 `platform-common`의 로컬 HEAD 및 `origin/main`이다. `backend`는 빈 디렉터리였고, activity·ai-agent·asset·community의 로컬 소스는 초기 체크아웃이었다. 열린 PR과 실제 배포 환경은 이 결과와 별개다.

| 분류 | 대상 | 대표 근거 |
| --- | --- | --- |
| B | `Team-JEGL/platform-common`, 인접 checkout 경로, Gradle 루트 프로젝트, GitHub Packages URL 문서, social 및 Activity PR의 CI checkout·경로·SHA | `platform-common/settings.gradle.kts:8`, `platform-common/README.md:25`, `social-service/.github/workflows/ci.yml:30–40`, Activity PR #1 `.github/workflows/ci.yml:21–41` |
| B | Maven/Gradle `com.github.teamjegl:common-{bom,core,kafka,test,web,contracts}` 및 모듈·JAR 이름, `common-contracts/v*` 태그 | `platform-common/settings.gradle.kts:9–10`, `platform-common/build.gradle.kts:10`, `platform-common/common-contracts/build.gradle.kts:6`, `social-service/build.gradle.kts:33–34`, Activity PR #1 `build.gradle.kts:29`. 로컬 태그 `v1.4.0`, `v1.5.0` 확인 |
| B | `com.github.teamjegl.common.{core,kafka,web,contracts,testing}` 및 Spring 등록, 요청 속성 `com.github.teamjegl.common.web.traceId` | `platform-common/common-core/src/main/kotlin/com/github/teamjegl/common/core/UuidV7Generator.kt:1`, `social-service/src/main/kotlin/com/github/teamjegl/social/event/RelationshipOutbox.kt:3`, `platform-common/common-web/src/main/kotlin/com/github/teamjegl/common/web/ProblemTraceFilter.kt:13` |
| B | Kafka 재시도 설정 `platform.common.kafka.retry.{enabled,max-retries,interval-ms,dlt-suffix}` 및 환경변수 바인딩(예: `PLATFORM_COMMON_KAFKA_RETRY_ENABLED`) | `platform-common/common-kafka/src/main/kotlin/com/github/teamjegl/common/kafka/KafkaRetryProperties.kt:5`; 서비스 직접 소비는 확인되지 않음 |
| B | 스키마 namespace `urn:team-jegl:contracts:platform-common:schema:`, CloudEvent envelope 1.0–1.5와 `:1` 별칭, PrincipalRef·ResourceRef·ResourcePublication·ParticipationScope·Problem Details 및 복제 스키마 경로 | `platform-common/common-contracts/src/main/resources/schemas/cloudevent-envelope-1.5.0.schema.json:3`, `auth-service/src/test/resources/contracts/README.md:13`, `social-service/contracts/openapi/social-service.openapi.yaml:1274`. 기본 브랜치의 직접 URN 참조는 auth, challenge, content, reward, social이며 Activity PR #1 `src/test/kotlin/com/github/teamjegl/activity/ContractTest.kt:72`에서도 확인 |
| C | Kafka SDK의 `org.apache.kafka.common` 및 Spring의 `CommonErrorHandler` | `auth-service/src/main/resources/application.yml:11`, `platform-common/common-kafka/src/main/kotlin/com/github/teamjegl/common/kafka/CommonKafkaAutoConfiguration.kt:13` |
| C | 공통 스키마·계약을 뜻하는 설명 및 공유 OpenAPI 컴포넌트 `common-components.yaml` | `platform-common/README.md:8`, `social-service/contracts/openapi/social-service.openapi.yaml:2` |

이 서비스 스냅샷에서는 Common 브랜드가 들어간 Kafka 토픽, CloudEvents type/source, DB 이름, Docker 이미지·Compose 서비스명, Keycloak realm·OAuth client/scope를 발견하지 않았다. 운영 설정과 외부 소비는 검증 범위 밖이다.

### 프론트엔드·Figma

| 분류 | 대상 | 대표 근거 |
| --- | --- | --- |
| B | web-bff cockpit 설치 설정의 로드맵 경로. ai-team 경로 전환과 같은 묶음으로 관리 | `web-bff/.ai/cezar/config.json:3` |
| B | Figma 팀 라이브러리 `Common Design System`의 게시 이름, 클라이언트 구독 및 자산 검색 경로 | `docs/common-platfom/AGENTS.md:114–115`; 두 파일의 `get_libraries`에서 동일 키의 팀 라이브러리 구독 확인. 클라이언트의 라이브러리 제한 검색에서 `ContentCard`와 `design_systems/Common Design System/components/ContentCard` 반환 |
| C | cockpit의 `common instructions`는 공통 지침을 뜻함 | `workflows/team-jegl-quick-task.yaml:102`, web-bff 설치 사본 같은 줄 |

로컬 `frontend` 디렉터리는 비어 있고 `web-bff` HEAD `f8670c5`의 추적 파일 28개에서는 Common/CDS/Figma 연결을 발견하지 않았다. Figma 확인 범위는 문서에 연결된 [클라이언트 파일](https://www.figma.com/design/xZMKb0yBz5NefJ8ZK9DTeg), [라이브러리 파일](https://www.figma.com/design/jZtrjRWTaVPMJJLrWI72qL), 팀 라이브러리 구독과 `ContentCard` 검색이다. 팀 전체 구독 목록과 개명 후 키 보존 여부는 이전 승인 후 확인한다. `Common Platform Client`는 문서상 기존 표기이며, 현재 Figma 파일 제목으로 확인된 값은 아니다.

### 인프라·운영

| 분류 | 대상 | 대표 근거 |
| --- | --- | --- |
| B | MN56 캐시·작업 상태 경로 `common-platform-mn56` | `infrastructure/docs/mn56-stack.md:12–15` |
| B | 인프라 문서의 ai-team 계약·문서 경로 참조. ai-team 경로 전환과 같은 묶음 | `infrastructure/docs/topic-contracts.md:3,15`, `infrastructure/docs/phase01-report.md:22` |
| B | Cezar 프로젝트 ID `platform-common`과 Discord 봇의 동적 ID 소비. 전환은 같은 묶음으로 관리 | Cezar `GET /api/v1/projects`의 id/name. `ai-team-discord-bot/src/features/monitoring/projects.ts:17`, `src/features/communication/format.ts:15–17`, `src/db.ts:58`, `src/approvals/service.ts:390`, `src/cezar/client.ts:168–169` |
| C | Discord의 일반적인 `common keys` | `ai-team-discord-bot/src/features/communication/contract.ts:24` |

인프라 `e0ae828`과 Discord 봇 `a1ed115`는 GitHub 기본 브랜치와 일치하는 스냅샷을 확인했다. 인프라의 Common 계열 Docker 이미지·Compose 서비스명, 환경변수, DB, Kafka 토픽·URN, CI 이름 및 Keycloak/OAuth 식별자는 발견되지 않았다. 현재 서비스 식별자는 `infrastructure/compose.mn56.yaml:3`, DB는 `infrastructure/config/postgres/provision-databases.txt:1,2,4`, 토픽은 `infrastructure/config/kafka/topic-contracts.json:165,179,218`에 있다. 운영 호스트·레지스트리·DNS·실제 DB와 브로커는 조사하지 않았다.

42jeelee 계정으로 `gh repo list Team-JEGL`을 실행해 볼 수 있는 저장소 16개를 확인했다(2026-12-15 07:37 KST). Common 계열 slug는 `platform-common` 하나였다. 확인 목록은 activity-service, ai-agent-service, ai-team, ai-team-discord-bot, asset-service, auth-service, challenge-service, community-service, content-service, infrastructure, notification-service, platform-common, reward-service, social-service, user-service, web-bff다.

| 기능 작업 | 전환 시점에 미치는 영향 |
| --- | --- |
| [social #5](https://github.com/Team-JEGL/social-service/pull/5), Draft | 내부 관계 조회 계약·권한·인덱스 경로와 겹친다. 통합 후 CI의 checkout과 고정 SHA를 다시 검증한다. |
| [activity #1](https://github.com/Team-JEGL/activity-service/pull/1), Draft | `common-contracts:1.4.0`과 `common-contracts/v1.4.0` 고정 체크아웃을 새로 소비한다. 통합 후 OpenAPI·Kafka 검증과 실제 배포 진입점까지 다시 확인한다. 현재 MN56 기본 실행 목록에는 Activity가 없다(`infrastructure/scripts/mn56-revisions.tsv:1–6`). |
| [auth #11](https://github.com/Team-JEGL/auth-service/pull/11), Ready | Gradle wrapper 업데이트다. 적용 시 최신 wrapper로 검증하며 독립 문서 작업은 병행 가능하다. |
| content, 열린 PR 0건 | 조사 시점에 대상 PR이 없다. social·activity와 공유하는 계약의 기준 HEAD를 전환 직전에 다시 확인한다. |

### 다른 저장소의 산문 변경 목록 (A)

| 저장소 | 승인 후 변경과 근거 |
| --- | --- |
| auth-service | 제품 표시명 적용. `README.md:3` |
| reward-service | `themeKey.description`의 CDS 표기를 GDS로 갱신하고 계약 원본과 동기화. `contracts/openapi/reward-service.openapi.yaml:311` (`ec76615`) |
| platform-common | README 제목에 제품 표시명 적용. `README.md:1`. 패키지·경로 등은 실제 명령을 쓰는 곳에 병기 |
| challenge-service | 의존성 유무 설명에 제품 표시명 보강 가능. `README.md:3` |
| content-service | 제품 표시명 보강 가능. `README.md:3`. 복제 이벤트의 `x-envelope-note`를 편집한다면 원본과 동기화. `contracts/events/schemas/content.catalog.item-approved.v1.schema.json:18` |
| social-service | 빌드 전제·단계 표시 설명에 제품 표시명 보강 가능. `README.md:16`, `.github/workflows/ci.yml:30–40`. 실제 checkout·작업 경로·고정 SHA 유지 |
| web-bff | 추적 README·문서 변경 대상 없음. cockpit 설치 사본의 `Common-platform paths` 표현은 ai-team 원본을 바꿀 때 재배포 범위를 검토. `workflows/team-jegl-quick-task.yaml:54`와 같은 문구 5개 사본 |
| infrastructure | 통합 API 페이지 제목 및 Bruno MN56 표시명 변경. 스모크 결과의 라이브러리 표기는 기술 ID·SHA를 보존하며 안내 문구만 보강. `docs/integration/api/index.html:6,14`, `docs/integration/bruno/bruno.json:3`, `docs/backend-smoke-e2e.md:170,180` |
| ai-team-discord-bot | 추적 파일에 변경할 브랜드 산문 없음. Cezar ID 호환만 B에서 추적 |
| frontend | 로컬 디렉터리가 비어 있어 README·문서 변경 목록 없음 |
| activity-service, ai-agent-service, asset-service, community-service, notification-service, user-service | 조사한 로컬 스냅샷에서 변경할 브랜드 산문을 발견하지 않음 |

## 식별자 이전안 (B)

작업량은 구현·검증 기준 엔지니어 일수의 초기 추정치다. 운영 승인 대기, 호환 유지 기간, 외부 소비자 일정은 별도다.

| 대상과 후보 | 영향·작업 순서 | 호환과 롤백 | 작업량 및 승인 |
| --- | --- | --- | --- |
| 문서·계약 경로와 CI: `docs/ggyaal-platform/`, `contracts/ggyaal-platform/`, `ggyaal-platform-contracts.yml`. **유지 권장**, 기존 상대 경로와 외부 링크 및 필수 체크를 유지하면 표시명 변경과 독립적으로 검증 가능 | ai-team, 계약 사용하는 서비스, 카탈로그, GitHub Actions와 설치된 cockpit의 로드맵 참조를 목록화. 이전 시 새 위치를 준비하고 구 링크 연결 후 검증기·카탈로그 갱신, 마지막에 필수 체크 전환 | 계약 경로 복제 대신 같은 원본으로 해석되는 호환 경로를 선행 검증. 2개 릴리스 이상 구 링크 보존. 체크 이름 변경 실패 시 기존 workflow/job과 필수 체크 조합으로 복원 | 2–4일. 경로 이전과 필수 체크 전환 승인 |
| 진행 상태 program ID: `ggyaal-platform`. **유지 권장**, 현재 기본값으로 작성한 상태의 리비전·진행 이력을 보존 | ai-team Node·PowerShell 도구와 실행자. 승인 시 기존 상태 스냅샷을 확보하고 작업자 쓰기를 잠시 멈춘 뒤 ID 별칭과 같은 원본 상태를 검증하고 읽기·쓰기 한 곳으로 전환 | 2개 릴리스에서 구·신 CLI ID를 단일 저장 경로에 매핑. 오류 시 별칭과 기본값 원복, 전환 중 쓰기 내역을 복구 후 재개 | 2–3일. 상태 백업·쓰기 중지·별칭 종료 승인 |
| 저장소 slug: `Team-JEGL/ggyaal-platform` 후보 | platform-common, social·activity CI, ai-team 검증·카탈로그, 계약 출처를 쓰는 auth·challenge·content·reward. 새 checkout과 메타데이터 소비를 준비하고 SHA 및 릴리스 refs로 수동·CI 검증 후 링크 갱신 | 최소 2개 배포 주기 동안 구 주소의 리다이렉트와 실제 패키지 URL 검증. 패키지 endpoint의 자동 이동을 전제로 삼지 않는다. 실패 시 소비 checkout을 구 경로·고정 SHA 또는 검증된 미러로 복귀 | 2–4일. GitHub slug·레지스트리 전환과 외부 소비자 통지 승인 |
| Maven/Gradle 및 릴리스 태그: `ggyaal-{bom,core,kafka,test,web,contracts}`, `ggyaal-contracts/v*`. **유지 권장**, 식별자가 공용 모듈 역할을 설명하고 기존 빌드와 릴리스 해석을 보존 | platform-common, social·activity, 미확인 외부 소비. 구·신 좌표를 동일 소스에서 병행 빌드하고 social·activity의 Maven Local 및 실제 레지스트리 검증 후 소비 대상을 갱신. 기존 태그 SHA를 유지 | 최소 2회 릴리스 및 소비 확인까지 병행. 같은 클래스가 중복 로드되지 않도록 한 서비스는 한 좌표 세트 사용. 실패 시 구 BOM과 기존 태그로 복귀 | 4–7일. 이중 게시, 레지스트리 및 기존 좌표 종료 승인 |
| JVM 패키지·등록·요청 속성: `com.github.teamjegl.ggyaal.*`. **유지 권장**, import와 Spring 등록 호환 | platform-common과 social. 위임 API를 마련하고 한 프로세스에 구·신 auto-configuration이 중복 등록되지 않는지 검증한 뒤 import 및 속성 소비를 전환 | 2회 릴리스와 하위 서비스 전환 완료까지 구 진입점 사용 가능. 문제 시 기존 클래스와 등록으로 복귀 | 4–7일. API 호환 범위와 구 패키지 종료 승인 |
| Kafka 재시도 설정: `ggyaal.platform.kafka.retry.*` 및 `GGYAAL_PLATFORM_KAFKA_RETRY_*`. **유지 권장**, 운영 설정 해석의 연속성 | platform-common, 미확인 배포. 신규 키 적용 전에 실제 환경 사용자를 확인하고 별칭과 우선순위를 명시. 기존 retry/DLT 동작을 비교 | 최소 2회 배포 동안 구 키 허용. 우선순위·DLT 회귀 시 구 키와 기존 설정으로 복귀 | 2–3일. 설정 이중 지원·우선순위 전환 승인 |
| 스키마 URN: `urn:team-jegl:contracts:ggyaal-platform:schema:`. **유지 권장**, 저장된 이벤트와 다운스트림의 기존 참조 해석 보존 | platform-common 및 ai-team resolver, auth·challenge·content·reward·social 및 Activity PR의 스키마 검사. 변경 승인 시 새 버전과 새 ID를 먼저 배포하고 내부 참조 그래프 검증 후 소비자를 전환 | 보존 이벤트를 다시 읽을 수 있는 동안 구 ID와 resolver 유지. URN만 이전할 경우 토픽 이중 발행 없이 양쪽 스키마로 검증. 실패 시 구 ID로 발행·검증하고 기존 사본 복구 | 5–10일. ID 버전·보존 기간·구 resolver 종료 승인 |
| Figma 게시 라이브러리: `Ggyaal Design System` | Figma 팀 라이브러리와 구독 클라이언트. 구독 파일 목록과 파일·라이브러리·컴포넌트 키 확보 → 동일 라이브러리의 표시명 변경·게시 → 검색과 인스턴스 연결 비교 | 최소 다음 게시 주기까지 구독·키·검색 검증. 연결 손상 시 이전 표시명과 인계 문서를 복원하고 이전 게시 상태에서 연결 재확인 | 1–3일. Figma 개명·게시 및 관련 파일 제목 변경 범위 승인 |
| MN56 캐시·상태 경로: `ggyaal-platform-mn56`. **유지 권장**, 작업 중인 실행·정리 작업의 경로 일치 유지 | infrastructure, 로컬 스모크 운영자. 기존 경로 사용자를 확인한 뒤 새 실행부터 새 경로를 사용하고 두 경로의 정리 작업을 구분 | 이전 실행·정리 종료 및 새 스모크 1회 검증까지 구 경로 유지. 실패 시 구 경로 인수로 복귀 | 0.5–1일. 운영 경로 전환과 구 경로 정리 승인 |
| Cezar 프로젝트 ID: `ggyaal-platform`. **유지 권장**, 기존 작업 링크·Discord 카드·전송 내역·SQLite 키 보존 | Cezar와 Discord 봇. 표시명만 분리 가능 여부를 먼저 확인. ID 이전 시 지원되는 별칭과 스냅샷 복구를 검증하고 기존 질문·카드·링크에서 양쪽 ID 유효성 확인 | 기존 카드 수명과 진행 작업 종료까지 별칭 유지. 호환 이전이 지원되지 않으면 기존 ID 지속 사용. 실패 시 이전 매핑과 스냅샷 복구 후 전환 중 쓰기 내역 대조 | 3–6일. ID 이전 여부, 이력 데이터 전환·기존 별칭 종료 승인 |

공식 도메인 `ggyaal.com`의 실제 적용은 브랜드 결정과 별도의 운영 작업이다. 공개 ingress·issuer 전환을 요청하면 DNS/TLS, OIDC discovery/JWKS, 허용 issuer·audience·콜백 및 세션 호환을 조사한 후 전환·복귀 절차를 승인받는다. 현재 근거는 `infrastructure/scripts/mn56-stack.sh:223,268`, `infrastructure/docs/mn56-stack.md:34,45`다. 이 단계에서 현재 DB·토픽·Compose·인증 이름의 전환을 제안하지 않는다.

## 후속 승인 목록

- 다른 저장소 README·문서의 산문 변경 범위와 착수 순서.
- 저장소 slug, 문서·계약 경로와 GitHub 필수 체크 및 MN56 경로의 이전 여부.
- Maven 좌표·태그·JVM 패키지·Kafka 설정·스키마 URN의 유지 여부. 바꿀 경우 병행 기간, 검증 기준 및 구 경로의 종료.
- 자동화 진행 상태와 Cezar ID 유지 여부. 바꿀 경우 이력·카드 호환, 백업·복구 및 쓰기 전환 창.
- Figma 동일 라이브러리 내 개명 범위와 게시 시점.
- 공식 도메인 운영 전환의 별도 범위와 일정.
