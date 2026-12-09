# (3) notification-service 데스크톱 대응 — 계약 초안

- 상태: B2 초안(2026-12-09). **설계 문서만 작성했다. 서비스 코드는 바꾸지 않았다.**
- 근거: PR #45 `ARCHITECTURE_IMPACT.md` A-3·A-4, `ROADMAP.md` RB-2·PB-D-08. 사용자 결정(2026-12-09): 알림 수신 범위는 **앱이 트레이에 상주(실행 중)할 때까지**다. 앱 종료 상태 수신(OS 푸시)은 범위 밖이다.
- 기준 커밋: notification-service origin/main `afab561`. 경로의 `adapter/`는 `src/main/kotlin/com/teamjegl/notification/adapter/`의 줄임이다.

## 1. 수신 범위 결정의 의미

| 상황 | 수신 방법 | 서버 변경 |
|---|---|---|
| 메인 창 열림 | 네이티브 계층의 SSE 1개 → IPC로 창에 전달 | 없음(§3 상한 제외) |
| 메인 창 닫힘, 트레이 상주 | 같은 SSE를 계속 유지한다. 알림 팝업 창이나 OS 알림으로 표시한다 | 없음 |
| 앱 종료·OS 재시작 직후 | 수신하지 않는다. 다음 실행 때 목록 조회와 `Last-Event-ID` 재연결로 놓친 알림을 복구한다 | 없음 — 재전송 규칙이 이미 있다(README.md:54-60) |
| 앱 종료 상태 실시간 수신 | **범위 밖**(OS 푸시 채널 필요) | — |

따라서 이번 초안의 서버 변경은 두 가지다. (a) 알림 대상 리소스 필드, (b) SSE 연결 상한 기준과 기기별 구분. 새 전달 채널은 만들지 않는다. 저장 테이블 이름 `web_notification`(`V4__create_web_notification.sql:1`)도 바꾸지 않는다. 데스크톱도 같은 "앱 내 알림"을 소비한다.

## 2. 알림 대상 리소스(딥링크) 필드 `target`

### 2.1 현재

| 사실 | 근거 |
|---|---|
| 알림 응답은 `notificationId`, `category`, `params`, `read`, `createdAt`, `readAt` | `adapter/WebNotificationStore.kt:14-21` |
| `params`는 category별 식별자·숫자: 챌린지 완료 `challengeId`, 배지 지급 `badgeId`, 레벨 상승 `newLevel` | `adapter/WebNotificationEvents.kt:41-47` |
| category는 DB 제약으로 3종 | `V4__create_web_notification.sql:6` |
| 계약 초안 `Notification`은 `additionalProperties: false` | `contracts/common-platform/v0.1.0-draft/notification-service/openapi/notification-service.openapi.yaml`의 `components.schemas.Notification` |
| 공통 참조 모델 `ResourceRef` = `{namespace, type, id}` 1.0.0 | `contracts/common-platform/e1-v0.1.0/platform-common/schemas/resource-ref.schema.json`, `docs/common-platfom/EVENT_CONTRACT_PLAN.md:89-97` |

### 2.2 계약 (제안)

`Notification`에 **선택 필드 `target`**(ResourceRef 1.0.0)을 추가한다. 알림이 가리키는 리소스가 없으면 **필드를 생략한다**.

| category | `target` | 비고 |
|---|---|---|
| `CHALLENGE_COMPLETED` | `{namespace: "platform", type: "challenge", id: <challengeId>}` | |
| `BADGE_AWARDED` | `{namespace: "platform", type: "badge", id: <badgeId>}` | 배지 정의 ID다. 지급 건(`awardId`)이 아니다 |
| `LEVEL_INCREASED` | 생략 | 가리킬 리소스가 없다. 클라이언트는 category로 "내 성장" 화면에 보낸다 |

```json
{
  "notificationId": "01937f4a-6b1e-7c3d-9a2b-3c4d5e6f7a8b",
  "category": "BADGE_AWARDED",
  "params": { "badgeId": "01937f4a-0000-7000-8000-000000000001" },
  "target": { "namespace": "platform", "type": "badge", "id": "01937f4a-0000-7000-8000-000000000001" },
  "read": false,
  "createdAt": "2026-12-09T03:00:00Z",
  "readAt": null
}
```

- **URL을 넣지 않는다.** 서버가 화면 경로나 URL을 주면 웹·데스크톱 라우팅이 서버에 묶인다. 또 열린 리다이렉트·임의 URL 실행 위험이 생긴다. 클라이언트는 공유 패키지의 `ResourceRef → 라우트` 표 하나로 이동한다(A-8). 표에 없는 `namespace`·`type`이면 이동하지 않고 목록만 연다(Tolerant Reader).
- **저장하지 않고 계산한다.** `target`은 `category`와 `params`에서 결정적으로 만든다. 목록·단건·SSE 직렬화 때 계산한다. DB 마이그레이션이 없고 과거 알림에도 바로 적용된다.
- SSE `notification.created`의 `data`도 같은 JSON이라 `target`이 같이 실린다(`adapter/WebNotificationStream.kt:135-140`).
- 접근 검증: `target`은 이동 힌트일 뿐 권한이 아니다. 클라이언트가 이동한 화면의 조회 권한은 데이터 소유 서비스가 판단한다(PLATFORM_REQUIREMENTS.md:842).
- 향후 category를 추가할 때는 `target` 규칙을 같은 표에 함께 정의하는 것을 계약 리뷰 조건으로 둔다.

## 3. SSE 사용자당 연결 상한 조정안

### 3.1 현재

| 사실 | 근거 |
|---|---|
| 사용자별 동시 연결 상한 기본 2, 인스턴스 전체 기본 32. 메모리 안 카운터라 **인스턴스별**이다 | `adapter/WebNotificationStream.kt:20-23`, `:29-30`, `:65-71`, README.md:27-28 |
| 카운터 키는 사용자 UUID 하나다 | `adapter/WebNotificationStream.kt:29`, `:66-70` |
| 초과 시 429 `NOTIFICATION_STREAM_LIMIT_EXCEEDED` | `:68`, README.md:57 |
| 스트림은 토큰 `exp`에 끝난다 | `adapter/WebNotificationStream.kt:85`, `adapter/WebNotificationApi.kt:77`, README.md:56 |
| 연결마다 가상 스레드 1개를 쓰고, 공정 락 아래에서 DB를 최대 초당 1회 조회한다 | `adapter/WebNotificationStream.kt:28`, `:94`, `:131`, `:150` |
| 문서의 인스턴스 상한은 100, 코드 기본값은 32. 운영 설정값은 **미확인** | `docs/common-platfom/INFRASTRUCTURE.md:55` |

**문제.** 웹 탭 2개만 열어도 상한에 닿는다. 그 상태에서 상시 연결인 데스크톱 1개가 붙으면 429가 난다(RB-2). 또 토큰을 갱신하며 다시 연결하는 순간에는 옛 연결이 닫히기 전에 새 연결이 열릴 수 있다. 그래서 같은 기기에서도 잠깐 2개가 겹친다.

### 3.2 조정안 (제안)

상한을 **사용자 + 세션(`sid`) 두 단계**로 둔다.

| 설정 | 키 | 기본값(제안) | 현재 | 이유 |
|---|---|---|---|---|
| `notification.sse.max-per-session` (신규) | `(sub, sid)` | **3** | 없음 | 데스크톱은 프로세스당 1개 + 재연결 겹침 1개. 웹은 한 BFF 세션을 여러 탭이 같은 `sid`로 공유한다 |
| `notification.sse.max-per-user` | `sub` | **6** (2→6) | 2 | 웹 세션 1 + 데스크톱 1~2대가 동시에 붙어도 여유가 있다 |
| `notification.sse.max-per-instance` | 전체 | 32 유지 | 32 | 자원 상한은 그대로 둔다. 운영값(문서 100)과의 차이는 별도 확인 |

- 상한 판정은 세션 → 사용자 → 인스턴스 순서다. 초과 시 응답 코드는 기존 `NOTIFICATION_STREAM_LIMIT_EXCEEDED`를 유지한다. Problem 본문에 **선택 확장 필드 `limit`**(`SESSION` \| `USER` \| `INSTANCE`)을 추가한다. 클라이언트는 `SESSION`이면 자기 중복 연결을 정리하고, `USER`·`INSTANCE`이면 백오프한다.
- 자원 영향: 인스턴스 상한이 그대로여서 인스턴스당 최대 연결 수·DB 조회량(연결당 최대 1회/초)은 늘지 않는다. 사용자 상한을 올리면 한 사용자가 인스턴스 용량을 더 많이 차지할 수는 있다. 6/32 비율이 적정한지는 운영 지표로 다시 본다.
- 다중 인스턴스: 카운터가 인스턴스별이라 여러 인스턴스에서는 실제 사용자별 합계가 상한보다 클 수 있다. 현행과 같은 성질이다. 전역 상한(Redis 등)은 이번 범위 밖이다.
- 클라이언트 지침(계약 문서에 기록):
  - 데스크톱은 창 개수와 관계없이 프로세스당 SSE 1개를 쓴다(FR-DESK-07). 갱신 재연결 때는 새 연결이 성공하면 옛 연결을 바로 닫는다.
  - 웹은 탭이 여러 개여도 연결을 하나로 모으는 것을 권장한다(BroadcastChannel·SharedWorker 등). platform-web이 아직 없으므로 B4 이후 프론트 계약에서 정한다.

## 4. 기기별 연결 구분

- **구분 키는 토큰 클레임만 쓴다.** `sid`(세션 = 로그인 기기)와 `client_id`(플랫폼)다. 둘 다 auth-service가 사용자 토큰에 넣는다(auth-service:`oauth/OAuthConfiguration.kt:264`, `:279`). 클라이언트가 보내는 기기 헤더(예: `X-Device-Id`)는 받지 않는다. 위조할 수 있고 새 개인정보가 되기 때문이다.
- BFF 중계 경로에서도 그대로 된다. web-bff는 웹 세션의 토큰을, 데스크톱 경로는 데스크톱 토큰을 하위로 전달한다. 그래서 notification-service는 연결마다 올바른 `sid`를 본다([WEB_BFF_BEARER_ENTRY §3](WEB_BFF_BEARER_ENTRY.md#3-토큰-검증)).
- 사용자 토큰 접근 규칙 변경: 지금은 `sub` UUID v7, `client_id`, scope만 본다(`adapter/EmailSecurity.kt:136-146`). 스트림 경로에서는 **`sid` 필수**를 추가한다. `sid`가 없으면 401이다. 사용자 토큰에는 항상 `sid`가 있으므로 정상 클라이언트 영향은 없다. 다만 **인증 규칙 변경**이므로 `policies/global-instructions.md:64-69`("인증·인가·…·보안 정책 변경")에 따라 이 변경을 담은 구현 PR은 자동 병합 대상에서 제외하고 **병합 전에 사용자 수동 승인**을 받는다. 서비스 토큰은 이미 `sid`를 가질 수 없고 사용자 경로에서 거부된다(`:144`, `:174`).
- 관측: 연결 수 지표에 `client_id` 라벨(플랫폼 단위)만 붙인다. `sid`·`sub`는 지표 라벨로 쓰지 않는다(카디널리티·개인정보).
- 노출 금지: "다른 기기가 지금 연결돼 있다" 같은 접속 상태를 API로 내보내지 않는다. 접속 상태는 A-5(PB-D-05) 결정 전까지 범위 밖이다.
- 후속(이번 범위 밖): `sid` 기반 세션 폐기 신호로 열린 스트림 닫기(Q-11 뒤), 읽음 변경 SSE 이벤트(`notification.read`, A-4 개선안 2).

## 5. 변경 범위 (B3 구현 대상)

| # | 대상 | 변경 | 근거 |
|---|---|---|---|
| N-1 | `WebNotification` 직렬화 | 선택 필드 `target` 계산·출력 | `adapter/WebNotificationStore.kt:14-21` |
| N-2 | `WebNotificationStream` | 카운터 키를 `(user, sid)`와 `user` 두 개로 바꾼다. `max-per-session` 설정 추가, `max-per-user` 기본값 6 | `adapter/WebNotificationStream.kt:20-30`, `:65-78` |
| N-3 | `WebNotificationApi.stream` | `sid` 클레임을 읽어 `open`에 전달한다. 없으면 401. **인증 규칙 변경 → 구현 PR 병합 전 사용자 수동 승인**(`policies/global-instructions.md:64-69`). N-1·N-2·N-4와 분리한 PR로 내는 것을 권장한다 | `adapter/WebNotificationApi.kt:70-83` |
| N-4 | 429 Problem | 선택 확장 `limit` | `adapter/WebNotificationStream.kt:68` |
| N-5 | README·계약 | 설정 표(README.md:27-28)와 OpenAPI `Notification`·스트림 설명 갱신 | — |

DB 마이그레이션은 없다.

## 6. 하위 호환성

| 변경 | 영향 | 판정 |
|---|---|---|
| `target` 선택 필드 추가 | CONVENTIONS §5 "필드 추가 = 같은 메이저, SemVer minor". 소비자는 Tolerant Reader다. 생산자 스키마(`additionalProperties: false`)와 계약 테스트 기대값은 함께 고친다. 응답을 엄격 검증하는 클라이언트가 있다면 깨지지만, 현재 소비자는 없다(platform-web 미생성, web-bff 알림 중계 미구현) | 호환 |
| SSE `data`에 `target` | 위와 같음 | 호환 |
| `max-per-user` 기본값 2→6 | 완화 방향이다. 운영에서 환경변수로 2를 지정했다면 그 값이 우선이다(운영값 **미확인**) | 호환 |
| `max-per-session` 신규 | 웹 한 세션에서 탭 4개 이상이 동시에 연결하면 새로 429가 난다. 지금은 사용자 상한 2라 더 엄격했다 | 호환(실질 완화) |
| 스트림 `sid` 필수 | 사용자 토큰은 항상 `sid`를 가진다 | 호환 |
| 429 `limit` 확장 필드 | Problem 확장 필드 추가 | 호환 |

## 7. 보안 영향

- `target`은 내부 식별자만 담는다. `params`에 이미 있는 값이라 새 노출이 없다. URL·표시 문구를 넣지 않아 클라이언트 측 열린 리다이렉트 위험이 없다.
- 상한 완화로 한 사용자가 쓸 수 있는 연결이 2→6으로 늘어난다(인스턴스 상한은 그대로). 토큰 하나로 연결을 많이 여는 남용은 세션 상한 3이 막는다.
- 기기 구분에 클라이언트 입력을 쓰지 않아 위조로 상한을 우회할 수 없다. 세션을 여러 개 만들려면 로그인을 여러 번 해야 하고, 그 수는 사용자 상한이 묶는다.
- 세션 폐기 뒤 열린 스트림이 토큰 만료(최대 15분)까지 남는 성질은 현행과 같다(README.md:56).

## 8. 수동 승인 필요 여부

| 항목 | 승인 | 이유 |
|---|---|---|
| `target` 필드 | 계약 리뷰(승인 불필요로 판단) | 하위 호환 계약 확장. 서비스 경계·보안 정책 변화 없음 |
| SSE 상한 기준·기본값 | 계약 리뷰. **운영 환경변수 변경은 운영 승인** | 설정·자원 |
| 스트림 `sid` 필수(N-3, 없으면 401) | **구현 PR 병합 전 사용자 수동 승인 필요** | 인증 규칙 변경. `policies/global-instructions.md:64-69` "자동 병합 제외(수동 승인 필수)"의 "인증·인가·…·보안 정책 변경"에 해당. 하위 호환이어도 예외가 아니다 |
| OS 푸시 등 앱 종료 상태 수신 | 해당 없음 | 2026-12-09 결정으로 범위 밖 |

## 9. 미확인

- 운영 notification-service의 `NOTIFICATION_SSE_MAXPERUSER`·`MAXPERINSTANCE` 실제 값(문서 100, 코드 32).
- 운영 인스턴스 수와 로드밸런서의 SSE 연결 고정 여부.
- 데스크톱 앱이 절전·네트워크 전환 뒤 SSE를 되살리는 동작(B1 PoC).
