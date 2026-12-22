# Infrastructure

v3.0 갱신(2026-11-30): 로컬 Object Storage 표기를 실제 구현(SeaweedFS)으로 고쳤다. 15개 서비스 기준의 자원 예산을 맨 아래에 추가했다.
## 환경
Local 및 Development는 Windows 11 (i9-14900K, DDR5 64GB, RTX 5080, 990 PRO 2TB), Production은 기존 OCI Linux ARM64 서버. 자원 및 이미지 호환성 검증 필요. Docker Compose, GHCR, 서비스별 Dockerfile/개발 Compose 및 infrastructure 중앙 통합 Compose(local/development/production). Kubernetes 제외.

## 인프라
Kafka KRaft 단일 브로커, Kafka UI, 영속 볼륨, Health Check, 내부/로컬 호스트 연결, 환경별 설정. ZooKeeper, Connect, Schema Registry, 다중 브로커 초기 제외. 단일 브로커는 HA가 아니다. PostgreSQL 및 Redis 영속 데이터 관리. Object Storage: Local/CI는 SeaweedFS 4.55(infrastructure PR #5로 구현, v1.0의 MinIO 계획 대체), Production은 OCI S3 호환 API; 비용·호환성 검증 필요. **단, AI 생성 이미지의 운영 저장은 Cloudflare R2를 쓴다(D-V41-80, 2026-12-22).** 그 밖의 운영 객체 저장은 OCI 계획을 유지한다. 아래 "생성 이미지 저장·전달" 절을 본다. 메일: Local/CI Mailpit, 운영 Resend.

## CI/CD
PR → Build/Test/Quality/Security → 독립 리뷰 → main → 이미지 빌드/GHCR → Development 자동 배포 → 통합 검증 → 사용자 Production 승인 → OCI 배포 → Health Check. SemVer + SHA 태그, latest 금지. Development에서 검증한 동일 이미지 Digest를 운영에 배포한다(아키텍처 차이 검증 필요). Recreate 방식, 실패 시 이전 정상 이미지 복구. DB 마이그레이션은 별도 복구 계획 및 이전 버전 호환성 고려.

## 네트워크 및 Secret
Nginx 외부 진입점, HTTPS, 내부 서비스 및 Kafka/PostgreSQL/Redis 포트 인터넷 공개 금지, SSH 관리 접근 제한. Let's Encrypt + Certbot 자동 갱신, 만료 모니터링. 도메인/DNS 미결정(공개 이미지 도메인 `img.ggyaal.com`만 확정, D-V41-81). Local .env, CI GitHub Secrets, Dev/Prod 접근 제한 Secret 파일, .env.example만 Git에 포함. 이미지·로그·테스트 결과에 비밀 정보 금지.

## 생성 이미지 저장·전달 (2026-12-22)

[DECISIONS D-V41-79~90](DECISIONS.md#생성-이미지-전달-방식-2026-12-22)의 인프라 원칙이다. 실제 리소스(버킷, 토큰, DNS, 수명 주기 규칙)는 단계마다 사용자 승인을 받고 만든다. 이 문서에는 버킷 이름, 계정 식별자, 토큰, 내부 호스트와 경로를 적지 않는다.

- 저장소: Cloudflare R2. 공개 사본 버킷과 비공개 버킷을 나눈다. LoRA, 학습 데이터, 원본 그림은 비공개 버킷에만 둔다.
- 공개 제공: `img.ggyaal.com` R2 커스텀 도메인 + Cloudflare 캐시. `r2.dev` 공개 주소는 쓰지 않는다. Nginx 외부 진입점을 거치지 않는다. 핫링크 방지는 `Cross-Origin-Resource-Policy: same-site`만 쓰고 Referer 차단은 하지 않는다.
- 공개 사본: WebP 1024·512·256. 메타데이터 제거 후 재인코딩하고 AI 생성 표시 XMP를 넣는다. 원본 PNG는 공개하지 않는다. 객체 키는 추측할 수 없는 무작위 토큰이다.
- 비공개 사본: 생성 원본의 caBX(C2PA로 보이는) 청크를 보존한다. 메타데이터 제거와 XMP 재삽입은 공개 사본에만 적용한다(D-V41-88).
- 비공개·승인 대기 그림: 브라우저 → web-bff → media-service. media-service가 권한을 확인한 뒤 비공개 버킷에서 읽어 `no-store`로 응답한다.
- 내부 경로: 생성 측 이미지 API의 서명 URL은 300초이며 media-service의 수집에만 쓴다. media-service → MN56 연결은 Cloudflare Tunnel과 Access로 보호한다. 내부 포트는 인터넷에 열지 않는다.
- 추론: 생성은 외부 생성 서비스에서만 하고 MN56에서는 추론하지 않는다.
- 보관: 반려 그림은 30일 뒤 삭제한다. 생성 원본은 자동 삭제하지 않는다. 삭제 규칙은 적용 직전에 다시 승인받는다.

## 운영
Actuator, Micrometer, Prometheus, Grafana, Alertmanager, Discord 장애 알림, Structured JSON Logging(timestamp, level, service, traceId, message). Loki, Alloy, OpenTelemetry, Tempo는 추후. 서비스 상태, HTTP 오류/지연, JVM, CPU/디스크, DB/Redis, Kafka Lag, 인증서, 보상 실패 관측.

PostgreSQL 자동 정기 백업 및 실제 복구 검증, 접근 제한, 보존 정책. 필요 시 WAL/PITR. 주기·보존·RPO/RTO 미확정. Dependabot, Trivy, Gitleaks; 차단 기준 및 예외 승인 절차 정의. Shell Script + Docker Compose 자동화, Terraform/Ansible 추후 검토.

## 자원 예산 (v3.0)

v3 §13의 규칙 17·18에 따른 추정이다. **아래 서비스 수치는 실측이 아니다.** Spring Boot 4 MVC + JDBC + Kafka 클라이언트 JVM의 일반적인 상주 메모리(300~450 MiB)를 근거로 잡았다. 각 서비스의 개발 환경 배포 후 Actuator·컨테이너 지표로 실측해 이 표를 고친다(OPS-01).

### 개발 환경 (Local·Development)

| 항목 | 값 | 확인 |
|---|---|---|
| CPU | Intel Core i9-14900K, 논리 프로세서 32개 | 확인(`/proc/cpuinfo`, `nproc`, 2026-11-30) |
| 메모리 | 약 63.8 GiB(MemTotal 66,866,412 kB) | 확인(`/proc/meminfo`) |
| GPU·디스크 | RTX 5080, 990 PRO 2TB | 문서 기재만 있음, 미확인 |
| Docker Engine | 이번 셸의 PATH에 `docker` 없음. user-service PR #4 본문에도 "로컬 Docker 미설치"라고 적혀 있음 | **미확인**. Testcontainers 통합 검증은 현재 GitHub Actions에서만 실행된다 |

개발 환경은 전체 스택(서비스 상한 합계 약 8.6 GiB + 인프라 약 6 GiB)을 IDE·Testcontainers와 함께 돌려도 여유가 있다. 개발 환경의 제약은 메모리보다 Docker 설치 여부다.

### 서비스별 추정 (컨테이너 상한)

이 표와 아래 인프라 표는 **모두 추정**이다. 실측한 값은 바로 위 개발 환경 표의 CPU 수와 메모리뿐이다. OCI shape, 디스크, 실부하는 측정하지 않았다.

| 서비스 | 메모리 상한 | JVM 최대 힙 | CPU 상한 | DB 연결 풀 | 근거 |
|---|---|---|---|---|---|
| auth-service | 768 MiB | 384 MiB | 1.0 | 5 | Authorization Server, Argon2id(해시당 19 MiB × 동시 로그인) |
| user-service | 512 MiB | 256 MiB | 0.5 | 5 | 이미지 업로드 5 MiB 버퍼 |
| social-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| content-service | 640 MiB | 320 MiB | 0.5 | 5 | 검색·외부 API |
| recommendation-service | 768 MiB | 448 MiB | 1.0 | 5 | 일괄 계산·조회 모델 |
| activity-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| challenge-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| schedule-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| deliberation-service | 768 MiB | 448 MiB | 0.75 | 5 | 문서·버전·AI 요약 |
| moderation-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| asset-service | 512 MiB | 256 MiB | 0.75 | 5 | 짧은 트랜잭션, 잠금 경합 |
| commerce-service | 640 MiB | 320 MiB | 0.75 | 5 | 경매 마감 처리 |
| reward-service | 512 MiB | 256 MiB | 0.5 | 5 | |
| notification-service | 640 MiB | 320 MiB | 0.5 | 5 | SSE 연결(인스턴스당 상한 100, PR #4) |
| web-bff | 512 MiB | 256 MiB | 0.75 | — (Redis) | 모든 요청 경유 |
| **합계** | **약 8.6 GiB** | | 상한 합 9.5 (평시 합계 약 0.3~0.8) | **70** | |

| 인프라 | 메모리 상한 | 비고 |
|---|---|---|
| Kafka (KRaft 단일) | 1.5 GiB | 힙 1 GiB |
| PostgreSQL (DB 15개) | 2 GiB | `max_connections` 100 기준 서비스 풀 70 + 관리·백업 여유. 실제 설정값은 미확인 |
| Redis | 256 MiB | BFF 세션 |
| SeaweedFS | 512 MiB | 운영은 OCI Object Storage 사용 시 불필요 |
| Nginx | 64 MiB | Phase 12 |
| Prometheus·Grafana·Alertmanager | 약 1.25 GiB | Phase 12 |
| Kafka UI, Mailpit | 512 MiB, 64 MiB | 개발 전용 |
| **운영 합계** | **약 5.5 GiB** | |

전체 운영 상한은 약 14 GiB이고, 평시 상주 예상치는 10~11 GiB다. JVM 15개가 동시에 기동하면 CPU를 많이 쓴다. 코어 수가 적은 서버에서는 순차 기동과 Health Check 대기를 쓴다.

### OCI 운영 환경

| 항목 | 상태 |
|---|---|
| 서버 shape, OCPU, 메모리, 디스크 | **미확인**. 문서에는 "기존 OCI Linux ARM64 서버"라고만 적혀 있고 이번 조사에서 접근하지 않았다 |
| ARM64 이미지 | Kafka·Kafka UI 이미지 인덱스에 ARM64가 있음(infrastructure README). 서비스 이미지 빌드는 아직 없음 |
| 판단 | Always Free Ampere A1 한도(일반적으로 4 OCPU·24 GB로 알려짐, **가정이며 공식 확인 필요**) 서버라면 메모리 상한 14 GiB는 들어가지만 CPU 여유가 적다. 실제 shape를 확인하기 전에는 15개 서비스 동시 운영 가능 여부를 판정하지 않는다(Q-25) |

### 자원 절감 수단 (스택 변경 없음)

- 개발 환경에서는 해당 Expansion Phase의 서비스만 띄운다. 아직 만들지 않은 서비스는 배포 대상이 아니다.
- JVM 옵션: `-XX:MaxRAMPercentage`로 힙을 상한에 맞추고, 작은 서비스는 SerialGC, 기동 시간은 CDS·Spring AOT 캐시로 줄인다(서비스별 검증 후 적용).
- DB 연결 풀 상한 5(D-V3-09). 서비스가 더 늘면 PgBouncer를 검토한다.

### 비용이 생기는 선택 (별도 승인 필요)

| 선택 | 관련 결정 |
|---|---|
| OCI shape 증설·추가 서버, 무료 한도를 넘는 블록 볼륨·Object Storage·전송량 | Q-25 |
| Resend 유료 요금제(발송량 증가 시) | 기존 이메일 제공자 결정 |
| 숙의 AI 외부 모델 API | Q-20 |
| 카카오 알림톡·비즈메시지 | Q-22 |
| 콘텐츠 외부 API 유료 요금제 | Q-09 |
| GitHub Team(보호 규칙·필수 리뷰) | Q-24 |
| Cloudflare R2 무료 한도를 넘는 저장·요청 | D-V41-79·80(리소스 생성 단계별 승인) |
| 관리형 Kafka·DB 등 매니지드 서비스 | 현재 계획 없음 |

### V4.1 자원 기준 (2026-12-01)

V4.1 §4는 운영 기준을 OCI ARM 2 vCPU / 12GB(십진 `12 GB ≈ 11.18 GiB`, 이진 `12 GiB = 12,288 MiB`, 지침상 단위 미명시)로 제시했다. 이 값은 지침에 적힌 사용자 제공값이다. 서버에 접근해 확인하지는 않았다. 위 추정에 V4.1 신규 논리 서비스 3개(community, adventure, ai-agent)를 더하면 운영 상한은 약 15.9 GiB로 12GB를 넘는다. 그래서 전체 동시 구동을 가정하지 않고 단계별로 배포한다(D1 서비스·인프라 약 7.7~8.2 GiB / OS 포함 약 8.7~9.2 GiB, D2 서비스 `6.0 GiB`·실측 전 초과 가능 — SeaweedFS·OS 포함 약 11.8 GiB, D3 초과). 단계표(SeaweedFS 0.5 GiB 포함/제외 구분), 선택지, 비용 표시는 [ARCHITECTURE_GAP_ANALYSIS C-03](ARCHITECTURE_GAP_ANALYSIS.md)에 있다. 실측 작업은 OPS-01a(ROADMAP 7.3 B-2)이고, 결정은 Q-28이다.
