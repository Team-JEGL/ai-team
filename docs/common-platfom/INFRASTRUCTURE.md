# Infrastructure
## 환경
Local 및 Development는 Windows 11 (i9-14900K, DDR5 64GB, RTX 5080, 990 PRO 2TB), Production은 기존 OCI Linux ARM64 서버. 자원 및 이미지 호환성 검증 필요. Docker Compose, GHCR, 서비스별 Dockerfile/개발 Compose 및 infrastructure 중앙 통합 Compose(local/development/production). Kubernetes 제외.

## 인프라
Kafka KRaft 단일 브로커, Kafka UI, 영속 볼륨, Health Check, 내부/로컬 호스트 연결, 환경별 설정. ZooKeeper, Connect, Schema Registry, 다중 브로커 초기 제외. 단일 브로커는 HA가 아니다. PostgreSQL 및 Redis 영속 데이터 관리. Object Storage: Local/Development MinIO, Production OCI S3 호환 API; 라이선스·비용·호환성 검증 필요.

## CI/CD
PR → Build/Test/Quality/Security → 독립 리뷰 → main → 이미지 빌드/GHCR → Development 자동 배포 → 통합 검증 → 사용자 Production 승인 → OCI 배포 → Health Check. SemVer + SHA 태그, latest 금지. Development에서 검증한 동일 이미지 Digest를 운영에 배포한다(아키텍처 차이 검증 필요). Recreate 방식, 실패 시 이전 정상 이미지 복구. DB 마이그레이션은 별도 복구 계획 및 이전 버전 호환성 고려.

## 네트워크 및 Secret
Nginx 외부 진입점, HTTPS, 내부 서비스 및 Kafka/PostgreSQL/Redis 포트 인터넷 공개 금지, SSH 관리 접근 제한. Let's Encrypt + Certbot 자동 갱신, 만료 모니터링. 도메인/DNS 미결정. Local .env, CI GitHub Secrets, Dev/Prod 접근 제한 Secret 파일, .env.example만 Git에 포함. 이미지·로그·테스트 결과에 비밀 정보 금지.

## 운영
Actuator, Micrometer, Prometheus, Grafana, Alertmanager, Discord 장애 알림, Structured JSON Logging(timestamp, level, service, traceId, message). Loki, Alloy, OpenTelemetry, Tempo는 추후. 서비스 상태, HTTP 오류/지연, JVM, CPU/디스크, DB/Redis, Kafka Lag, 인증서, 보상 실패 관측.

PostgreSQL 자동 정기 백업 및 실제 복구 검증, 접근 제한, 보존 정책. 필요 시 WAL/PITR. 주기·보존·RPO/RTO 미확정. Dependabot, Trivy, Gitleaks; 차단 기준 및 예외 승인 절차 정의. Shell Script + Docker Compose 자동화, Terraform/Ansible 추후 검토.
