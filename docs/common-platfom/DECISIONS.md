# Decisions
## 확정 ADR 색인
| ID | 결정 |
|---|---|
| 001 | AI 팀 / 공통 플랫폼 / Project-C 분리 |
| 002 | MSA |
| 003 | Polyrepo |
| 004 | Kotlin + Spring Boot + Java 25 |
| 005 | Hexagonal Architecture |
| 006 | React + TypeScript + Vite |
| 007 | TDD + JUnit 6 |
| 008 | GitHub Flow 및 PR 병합 |
| 009 | Spring Security Authorization Server |
| 010 | OAuth2/OIDC/JWT |
| 011 | 독립 Web BFF |
| 012 | PostgreSQL 서비스별 DB |
| 013 | Redis 선택 사용 |
| 014 | Kafka KRaft |
| 015 | 도메인별 Topic |
| 016 | JSON + CloudEvents |
| 017 | At-least-once + Outbox + Inbox |
| 018 | REST + OpenAPI 계약 우선 |
| 019 | RFC 9457 |
| 020 | UUID v7 |
| 021 | 공통 멀티모듈 |
| 022 | GitHub Packages |
| 023 | Docker Compose |
| 024 | Windows 개발 / OCI 운영 |
| 025 | Development 자동 배포 |
| 026 | Production 사용자 승인 |
| 027 | 독립 Challenge Service |
| 028 | 독립 Badge Service |
| 029 | 독립 Reward Service |
| 030 | XP와 게임 재화 독립 |
| 031 | XP 기반 레벨 |
| 032 | 현재 값 + 원장 |
| 033 | 웹/이메일 알림 |
| 034 | SSE |
| 035 | S3 호환 Object Storage |
| 036 | 한국어 우선 및 다국어 확장 |
| 037 | platform-web 내부 관리자 |

세부 확정 정책은 관련 문서를 참조한다. ADR 번호는 기존 통합 명세의 번호를 유지한다.

## 미확정 비즈니스 정책
플랫폼 명칭, 도메인, 재화 명칭, 활동별 XP/재화 지급량, 레벨별 필요 XP 및 초기 최대 레벨, 재화 소비처, 배지 등급 명칭, 반복 챌린지 초기화 시간/시간대, 보상 회수·정정, 프로필 공개 범위, 개인정보 보존 기간, 관리자 권한 매트릭스.

## 기술 검증 필요
Spring Boot 4/Security 7/Kotlin/Java 25 및 JUnit 6/MockK/Kover/ktlint/detekt 호환성, HTTP Interface/Resilience4j, GitHub 플랜/브랜치 보호/독립 리뷰/Packages/운영 승인, Windows Self-hosted Runner, OCI ARM64 이미지 및 CPU/메모리/디스크 수용량, Kafka 운영 보안, 소셜 제공자 요건, 이메일 제공자 및 비용, MinIO 라이선스/배포, OCI Object Storage 비용/API, JWT 즉시 폐기 및 Refresh Token 재사용 감지, 백업 주기/복구 목표, Timeout/Retry/Circuit Breaker 수치.

## 변경 관리
```
Decision ID:
Current Decision:
Proposed Change:
Reason:
Alternatives:
Impact:
Migration Plan:
Approval Status:
```
확정 결정은 사용자 승인 없이 변경하지 않는다. 실제 구현 상태와 설계 확정 상태는 별개다. 기존 저장소, GitHub 권한, Cezar 및 OCI 상태는 착수 전 검증한다.
