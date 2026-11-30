# Architecture
## 원칙
MSA, Polyrepo, Hexagonal Architecture, 서비스별 데이터 소유권, REST 동기 통신, Kafka 비동기 통신, Eventual Consistency, 독립 빌드·테스트·배포, 점진적 확장. 서비스 간 DB 직접 접근 금지.

## 저장소 및 책임
| Team-JEGL 저장소 | 책임 |
|---|---|
| ai-team | AI 개발팀 관리 (별개 프로젝트) |
| infrastructure | 통합 인프라 및 운영 |
| platform-common | 공통 기술 라이브러리 |
| auth-service | 계정, 인증, 토큰, 권한 |
| user-service | 프로필, 환경설정 |
| reward-service | XP, 레벨, 게임 재화 및 원장 |
| challenge-service | 정의, 참여, 진행, 완료 |
| badge-service | 정의, 조건, 지급 이력 |
| notification-service | 웹 알림, 이메일, SSE |
| web-bff | 웹 세션, OAuth 클라이언트, API 조합 |
| platform-web | 사용자 및 관리자 UI |

로컬 경로: `C:\AI\ai-team` 및 `C:\AI\projects\<repository>`. 기존 backend/frontend 저장소를 확인 없이 삭제하지 않는다. 백엔드 GitHub 작업 계정 42jeelee, 프론트엔드 ggyaal; 에이전트와 GitHub 신원은 별개다.

## 연결 구조
Internet → Nginx → Platform Web / Web BFF / Auth Service. BFF는 내부 서비스 API를 호출한다. 내부 서비스는 Kafka 및 자신의 PostgreSQL DB, 필요한 Redis/Object Storage를 사용한다. 실제 호출 관계는 계약으로 정의한다.

PostgreSQL 단일 인스턴스에 auth_db, user_db, reward_db, challenge_db, badge_db, notification_db 및 서비스별 접근 계정을 분리한다. BFF 세션은 Redis 기반을 우선 검토한다.

## 기술 스택
백엔드: Kotlin, Java 25 LTS, Spring Boot 4, Spring Security 7 Authorization Server, Gradle Kotlin DSL, Spring Data JPA, PostgreSQL, Flyway, Redis, Kafka, OpenAPI, Spring HTTP Interface(RestClient 기본), Resilience4j, JUnit 6, AssertJ, MockK, Testcontainers, Kover, ktlint, detekt.

프론트엔드: TypeScript, React, Vite, TanStack Query, Zustand, Tailwind CSS, Vitest, Playwright, Nginx.

정확한 버전은 호환성 검증 후 고정한다.

## 공통 라이브러리
platform-common Gradle 멀티모듈. 초기 후보 common-core(UUID 등), common-web(오류), common-kafka, common-security, common-test, common-bom. common-persistence 및 common-observability는 필요 시 추가. 기술 코드만 공유하고 도메인 모델, 비즈니스 로직, JPA Entity, Repository, 서비스별 DTO 및 DB 구조는 공유하지 않는다.

GitHub Packages Maven Registry, SemVer, 모듈 버전 통일, BOM + Gradle Version Catalog, Custom Spring Boot Starter 및 Auto Configuration, 서비스별 재정의 지원. 서비스별 API/이벤트 계약 소유 및 버전별 배포. 프론트 공통 코드는 platform-web 내부 shared에서 관리한다.
