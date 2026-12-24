# 꺌 연구·콘텐츠 랩(P1~P10) D-V41 대조 및 구현 계획

작성 2026-12-24 · 상태 **사용자 확인 대기(미착수)** · 기준 결정 기록: [DECISIONS — Duet P1~P10](DECISIONS.md#꺌-연구콘텐츠-랩-결정-2026-12-24-duet-p1p10)

Duet에서 완료된 꺌 연구·콘텐츠 랩(P1~P10) 사용자 결정을 기존 D-V41 확정 결정·계약·서비스 코드와 대조하고, 서비스별 구현 순서·계약 변경 범위·진행 중 작업과의 관계·필요한 운영 데이터 파일 목록을 정리한다.

## 1. 전제와 공개 저장소 원칙

- **D-V41 우선:** 기존 D-V41 확정 결정과 충돌하는 랩 항목은 D-V41을 그대로 유지하고 `보류(충돌)`로 관리한다.
- **수치 성격:** 본 문서와 `DECISIONS.md`의 모든 랩 수치는 **가설 시뮬레이션 값이며 출시 뒤 실데이터로 조정**한다. 하드코딩하지 않고 설정/정책 데이터로 외부화한다.
- **프론트엔드 게이트 유지:** `D-V41-04`(`FRONTEND_IMPLEMENTATION_APPROVED = false`, `BLOCKED: WAITING_FOR_USER_FIGMA_APPROVAL`)를 유지하며 이 계획은 백엔드 계약·서비스·BFF API 범위에 한정한다.
- **공개 저장소 비노출(D-V41-108):** 배지·칭호 식별 코드, 숨은 배지·칭호 조건, 숨은 퀘스트, 첫 이야기의 봉인 결말, 랩 원문·시드 데이터 파일과 비밀값은 공개 저장소에 포함하지 않는다.
- **미착수:** 이 PR은 결정 기록과 계획 문서만 다루며, 사용자 확인과 충돌 해소 전까지 구현에 착수하지 않는다.

## 2. D-V41 대조 및 '확인 필요' 1~5 분석

전체 47건(번호 부여 `Duet-DNN` 44행 + 번호 미부여 원문 항목 3건) 대조 결과는 **같음 3건 / 보완 40건 / 충돌 4건**이다. 전체 항목별 표는 [DECISIONS.md](DECISIONS.md#duet-dnn-결정-기록-및-d-v41-대조)에 있다.

### 2.1 확인 필요 #1: AI 고용·보수 vs D-V41-75 (`DC-01`)

- **랩 설계:** 기관 AI가 의뢰 보상(`Duet-D30`)과 직업 계약 보수(`Duet-D11`, `Duet-D20`)를 기관 예산에서 지급하고, 예산 부족 시 직업별 정원 재계산(4주 주기) 및 최대 1.5배 증액.
- **문서·코드 근거:**
  - [DECISIONS D-V41-75](DECISIONS.md): 검수 대상 스카우트 제안만 추가하며 **고용 실행과 재화 이동은 계속 차단**한다.
  - [DECISIONS D-V41-78](DECISIONS.md): 자격증은 **서버가 판정·발급하고 기관 AI는 발급자 명의로만 표시**하며 발급 권한은 없다.
  - [GGYAAL_EXPANSION.md](GGYAAL_EXPANSION.md): "AI 개인 재산과 운영 예산을 분리", "AI의 고용 실행은 차단", "정산·위반·보상은 서버 규칙으로 처리".
  - [asset-core-v0.1.0](../../contracts/common-platform/asset-core-v0.1.0/README.md)(`D-V41-98`): 지갑 내부 API(`asset.wallet:issue`·`debit`·`read`)는 `client_credentials` 서비스 전용이며 허용 클라이언트 목록이 비어 있고 `svc-ai-agent`에는 권한이 없다.
  - `ai-agent-service` `main`(`Agent.kt`, `TaskService.kt`, `V1__agent.sql`): 현재 AI 에이전트는 실행 허가·생명주기·Kill Switch·Mock 추론 및 테스트 가상 원장만 소유하며 실제 Reward·Asset 원장을 변경하는 경로나 토큰 scope가 없다.
- **판정:** **랩 원안(기관 AI 직접 고용·지급)은 `D-V41-75`와 충돌 → 보류(`DC-01`).** 다만 **D-V41-78 패턴을 확장하면 기존 결정 안에서 가능**하다.
- **가능하게 하는 방식 제안:**
  1. **서버 실행 + AI 명의 분리:** 계약 체결·이행 검수·보수/의뢰 보상 지급·위약금 정산·4주 정원 재계산은 모두 `commerce-service`와 `asset-service`의 결정적 서버 규칙으로 실행한다. 기관 AI는 계약/의뢰 레코드의 **발주자·고용주 명의(표시 메타데이터)**로만 참조한다. `svc-ai-agent`에는 고용 실행 API와 `asset.wallet:*` scope를 부여하지 않는다.
  2. **예산 계정 분리:** 기관 운영 예산은 AI 개인 지갑(`ownerRef: USER`)과 분리된 시스템/기관 예산 풀로 관리하며, 계약 활성화 시 서버가 보수 전액 선예치(`D-V41-74`)를 수행한다.
  3. **단계적 활성화:** 1차(P1~P2)는 `D-V41-29`대로 0원 가상 원장 검증을 유지하고, 실제 `asset.wallet:*` 허용 클라이언트(`svc-commerce` 등)와 1.5배 예산 증액 상한·발행 쿼터는 `Q-36` 별도 승인을 거쳐 연다.

### 2.2 확인 필요 #2: AI 허용 행동 vs D-V41-28 (`DC-02`)

- **랩 설계:** AI가 ① 공식 모임 공지(`Duet-D23`), ② 의뢰 게시(`Duet-D30`), ③ 인상 보고(`Duet-D05`)를 수행. *(참고: ④ 웹툰·웹소설 AI 1차 확인 `Duet-D17`)*
- **문서·코드 근거:**
  - [DECISIONS D-V41-28·75](DECISIONS.md): AI 허용 행동은 **읽기·게시·댓글·팔로우 + 검수 대상 스카우트 제안**으로 제한한다.
  - [DECISIONS D-V41-67](DECISIONS.md): 공급처에 없는 콘텐츠 요청만 AI 또는 관리자가 검증한다.
  - [AI_MANAGEMENT_CENTER.md §2](AI_MANAGEMENT_CENTER.md#ai-입력기억출력의-신뢰-경계): "기억 쓰기는 서버가 허용한 유형·출처·대상·동의·유효기간을 검증하는 전용 경로에서만 처리한다."
  - `ai-agent-service` `main`(`TaskService.kt`, `AgentService.kt`) 및 `auth-service` `main`: AI 서비스 토큰 scope는 프로비저닝(`auth.ai-account:provision`, `user.ai-profile:write`)만 등록돼 있으며 도구 실행기(AMC-U2)와 도메인 쓰기 scope는 미구현이다.
- **행동별 판정 및 가능하게 하는 방식 제안:**

| 행동 | 관련 결정 | 기존 결정 내 가능 여부 | 가능하게 하는 방식 |
|---|---|---|---|
| 공식 모임 공지 | `Duet-D23` | **가능 (`게시` 범위 내)** | 공식 모임 3종(신규 환영, 도서관 낭독회, 운영자 학교)은 **운영자/서버가 개설·관리**하고, AI는 관리 권한(승인·추방·역할 변경) 없이 서버 모더레이션과 공간 권한을 통과한 **공지·안내 게시글 작성(`게시`)**만 수행한다. |
| 인상 보고 | `Duet-D05` | **가능 (서버 내부 파이프라인)** | AI가 외부 API로 인상을 직접 쓰지 않는다. 원문 그대로 **서버 배치(1일 1회)**가 `ai-agent-service` 내부 검증 경로(AMC 신뢰 경계 준수)에서 AI·유저 쌍 인상(-10~+10)을 산출·저장하고 말투·잡담 프롬프트 문맥에만 주입한다. 도움·규칙·보상·판정 경로에는 인상을 전달하지 않는다. |
| 의뢰 게시 | `Duet-D30` | **충돌 → 보류(`DC-02`)** | 의뢰 게시는 보상(G)·예산·계약 조건이 걸린 `commerce` 도메인 쓰기이므로 일반 `게시` 밖이며 `D-V41-75` 재화·고용 차단과 맞물린다. **방식 A(권장, D-V41-28 유지):** 운영자가 사전 승인한 기관 의뢰 카탈로그를 **서버가 스케줄·규칙으로 게시**하고, AI는 발주자 명의 표시와 안내 게시글(`게시`)만 담당한다. **방식 B(허용 목록 확장 승인 필요):** `D-V41-75` 스카우트 제안과 동일하게 검수 대기(`PENDING_REVIEW`) 초안 제출만 허용하고 사람 승인 후 서버가 게시한다. |
| *(참고)* 웹툰·웹소설 1차 확인 | `Duet-D17` | **가능 (`D-V41-67` 정합)** | `D-V41-67`의 미등재 요청 AI/관리자 검증과 일치하며 최종 검증은 운영자가 수행한다. 단, AI 검증 실행 권한이 열리기 전까지는 관리자 단독 검증으로 시작한다([GGYAAL_EXPANSION.md](GGYAAL_EXPANSION.md)). |

### 2.3 확인 필요 #3: 재화 G vs reward 원장 POINT 및 D-V41-98 다중 재화 지갑

- **랩 설계:** `Duet-D01` 재화 단위 `G`(기존 `p` 표기 교체), 랩 경제 설계는 단일 재화 `G` 기준.
- **문서·코드 근거:**
  - [DECISIONS ADR 030·042·D-V41-98](DECISIONS.md): XP는 `reward`, 재화는 `asset` 소유이며 `asset-core-v0.1.0`은 다중 재화 지갑(`CurrencyDefinition`, `WalletBalance`, `tmp-` 임시 ID, `asset.wallet.internal-api` 기본 OFF)을 계약에 포함했다. 정식 재화 명칭은 `Q-26` 미결이다.
  - [E6-01_ASSET_DESIGN.md](E6-01_ASSET_DESIGN.md)·[MIGRATION_PLAN.md §3·§6](MIGRATION_PLAN.md#3-포인트-원장-reward--asset-이관): C0에서 Asset에 공통 재화의 `CurrencyDefinition`과 안정적인 `currencyId`를 준비하고, C1~C6 쓰기 중지 전환(`D-V3-12`)으로 reward의 `asset = 'POINT'` 원장을 이관한다.
  - `reward-service` `main`(`Reward.kt`, `V1__reward_ledger.sql`, `RewardController.kt`): DB CHECK 제약(`asset IN ('EXPERIENCE', 'POINT')`), Kotlin `enum class Asset { EXPERIENCE, POINT }`, API 필드(`pointBalance`)·경로(`/api/v1/point-ledger-entries`, `/api/v1/point-debits`)가 이미 `POINT`로 고정돼 있다.
- **판정:** **충돌 없음 — 기존 `D-V41-98` 다중 재화 지갑 및 이관 계획 안에서 완전 수용 가능(`보완`).**
- **가능하게 하는 방식 제안:**
  1. **다중 재화 스키마 유지 + 출시 1종(G) 운영:** `asset-service`의 다중 재화 모델(`currencyId` 분리)을 단일 재화로 축소하지 않고 유지하되, 출시 시점에는 기본 공통 재화 1종만 활성 등록하고 표시 단위를 `G`로 사용한다.
  2. **Q-26 확정 및 `tmp-` → 정식 ID 계약 전환:** `Duet-D01`로 `Q-26`의 표시 명칭을 `G`로 확정하되, `asset-core-v0.1.0`의 `^tmp-...` 패턴 변경은 breaking 변경(`D-V41-98`)이므로 `asset-core-v0.2.0` 계약에서 정식 `currencyId`(예: `ggyaal-g`)와 `tmp-` 대응표·MN56 데이터 이관/폐기 방침을 확정한다.
  3. **reward-service `POINT` 식별자 보존:** 하위 호환성과 [BRAND.md](BRAND.md) 원칙에 따라 `reward-service` 내부 DB enum(`POINT`), API 필드(`pointBalance`), 경로(`/api/v1/point-*`)는 개명하지 않는다. UI 표시 단위만 `G`로 교체하고, E6-02 이관 시 레거시 `POINT` 원장을 `asset`의 기본 공통 재화 `G`의 `currencyId`로 1:1 매핑해 백필한다.

### 2.4 확인 필요 #4: 배지 회수 vs D-V41-59

- **랩 설계:** '검토 후 회수' (사용자 확인: `D-V41-59`를 따름).
- **문서·코드 근거:**
  - [DECISIONS D-V41-59·36](DECISIONS.md): 배지·칭호 회수는 **근거 ID를 필수로 하는 관리자 회수**로 하며 이력을 보존하고 본인 컬렉션에 "회수됨"을 표시한다. 회수 시 자동 장착 해제·Default 테마 전환을 적용한다.
  - `reward-service` `main` 코드 실태:
    - **칭호(`title_award`):** PR #13(`V9__title_award_revocation.sql`, `RevokeTitle.kt`)에서 `revocation_id`, `reason_code`(`OPERATOR_REVOKED`, `POLICY_VIOLATION`, `DEFINITION_DEACTIVATED`), `revoked_at`, `revocation_event_id`, `causation_id`와 `title.award.revoked.v1` 발행(`common-contracts` 1.6.0)이 이미 구현돼 있고, `user-service` PR #25에서 소비(기본 flag OFF)까지 완료됐다. 운영자 회수 HTTP API만 후속이다.
    - **배지(`badge_award`):** `V5__badge_award.sql`·`BadgeAward.kt`·`GrantBadge.kt`에는 아직 회수 컬럼, `RevokeBadge` 유스케이스, `badge.award.revoked.v1` 이벤트 승격, 운영자 회수 HTTP API가 모두 미구현이다.
- **판정:** **충돌 없음 — `D-V41-59`와 같음.**
- **가능하게 하는 방식 제안:**
  1. 랩의 '검토 후 회수'를 `D-V41-59` 절차(운영자/심의 검토 근거 ID=`causation_id` + `reason_code` + `revocation_id` 필수)로 구현한다.
  2. 칭호 회수 선례(`reward-service` #13, `user-service` #25)를 `badge_award`에 대칭 확장한다: `badge.award.revoked.v1`을 `platform-common`에 승격하고, `reward-service` 회수 컬럼·`RevokeBadge`·관리자 회수 HTTP API(`badge:manage`, D-B16/MFA, V41-C2 감사) 및 `user-service` 소비(자동 장착 해제·Default 테마 전환·tombstone)를 추가한다.

### 2.5 확인 필요 #5: 그림 공개 vs D-V41-83 (`DC-04`)

- **랩 설계:** 세계관 쪽 작은 삽화를 자동 검사 뒤 공개하는 안.
- **기존 D-V41:** [D-V41-83](DECISIONS.md)은 금지 요청 검사 등 자동 검사를 통과한 그림만 **관리자 승인을 받아 공개**하도록 확정했고, **자동 공개를 금지**한다(`media-service`, `D-V41-82·89`).
- **판정:** **충돌 → 보류(`DC-04`) · 사용자 결정 대기.**
- **처리:** 사용자가 아래 중 하나를 결정할 때까지 `D-V41-83`(관리자 승인 필수)을 유지하며 `media-service` 자동 공개 경로는 설계·구현하지 않는다.
  - 선택지 A: `D-V41-83` 유지(세계관 작은 삽화도 관리자 승인 후 공개)
  - 선택지 B: `D-V41-83` 예외 추가(세계관 작은 삽화에 한해 자동 검사 통과 시 자동 공개 허용, 사후 회수·감사 조건 병행)

### 2.6 추가 식별 충돌: 리뷰어 계약 위약금 상한 vs D-V41-74 (`DC-03`)

- **랩 설계(`Duet-D11`):** 리뷰어 위약금 상한은 "보증금 200G + 주 보수 1주분", 잔액 음수 금지.
- **기존 D-V41:** [D-V41-74](DECISIONS.md)는 "계약 미납을 방지하기 위해 보수 전액을 선예치하고 **위약금은 예치분까지만 차감**한다. **예치분을 넘어 잔액에서 추가 차감하지 않는다.**"
- **판정:** **충돌 → 보류(`DC-03`).** '주 보수 1주분'을 리뷰어 지갑 잔액에서 추가 차감하면 `D-V41-74` 위반이다.
- **가능하게 하는 방식 제안:** 리뷰어 지갑에서의 실제 차감은 선예치된 **보증금(200G) 이내로만 한정**하고, '주 보수 1주분'은 미이행 주차 보수의 **미지급(고용주 선예치분 환수)**으로 처리하면 `D-V41-74`를 위반하지 않고 동일한 경제 효과를 낼 수 있다.

## 3. 진행 중인 배지 확인 API(reward) 및 공개 보상 검증(challenge)과의 관계

2026-12-24 현재 `D-V41-105~110` 기준선 상태:
- **완료:** `ai-team` PR #94(계약 확정: `BADGE_DEFINITION_EXPOSURE.md`, `reward.badge:verify`, `svc-challenge`, `GET /api/v1/internal/badge-reward-eligibility/{badgeId}`, `code` 열, `launch_flag` 미출시 지급 차단), `reward-service` PR #15(`V10` `condition_visibility`·`launch_flag` 및 공개 카탈로그 노출 기준 구현).
- **진행 중/예정 선행 작업:**
  1. `auth-service` PR #32(open): `svc-challenge` 클라이언트와 `reward.badge:verify` scope 등록.
  2. `reward-service` 후속 구현(미착수/예정): 내부 배지 확인 API(`D-V41-106`), `badge_definition`/`title_definition` `code` 열(`D-V41-108`), `GrantBadge`의 `launch_flag = false` 일반 자동 지급 차단(`D-V41-110`).
  3. `challenge-service` 후속 구현(미착수/예정): 공개 챌린지 생성·게시 시 `svc-challenge`로 reward 확인 API 호출 및 fail-closed 거부(`D-V41-107`).

**Duet 랩 작업과의 의존·연계 관계:**

| 진행 중/예정 선행 작업 | 관련 Duet 결정 | 관계 및 주의사항 |
|---|---|---|
| `reward` 배지 확인 API(`D-V41-106`) + 미출시 지급 차단(`D-V41-110`) | `Duet-D09`(게임 연동 배지 `launch_flag` OFF) | **필수 선행.** `D-V41-110` 미출시 자동 지급 차단과 `D-V41-106` 확인 API가 먼저 병합돼야 게임 연동 배지를 `launch_flag = false`로 안전하게 운영 등록할 수 있다. |
| `reward` 정의 `code` 열(`D-V41-108`) 마이그레이션 | `Duet-D06`(희귀도 5단계), 배지·칭호 57종 시드 | **Flyway 순차 적용 필요.** `code` 열 마이그레이션(`V11` 예정) 뒤에 희귀도 5단계 마이그레이션(`V12` 예정)을 순서대로 쌓아 스키마 충돌을 막고, `D-V41-76`에 따라 희귀도·희귀도별 개수로 미획득 히든 항목이 노출되지 않게 기존 `ListedDefinitions` 필터를 그대로 유지한다. 57종 운영 시드 등록은 `code`·희귀도·`launch_flag` 차단 완료 뒤 비공개 운영 경로로 수행한다. |
| `reward` 배지 회수 확장(확인 필요 #4, `D-V41-59`) | `Duet-D10`·확인 필요 #4 | 배지 확인 API 작업과 테이블(`badge_award` vs `badge_definition`)이 분리돼 있어 설계·계약 병행은 가능하나, Flyway 마이그레이션 번호는 `code`·희귀도 작업과 조율해 순차 병합한다. |
| `challenge` 공개 보상 검증(`D-V41-107`) + `auth` PR #32 | `Duet-D09`, `Duet-D36~D40`(대회·모집) | **필수 선행.** `challenge-service`에 `D-V41-107` 공개 보상 검증을 먼저 완료해 숨김·미출시 배지가 공개 챌린지 보상으로 유입되는 경로를 닫은 뒤 대회/모집(`Duet-D36~D40`) 확장을 올린다. |

## 4. 서비스별 구현 작업 목록

변경 구분:
- **계약+코드:** OpenAPI, 이벤트 스키마(`platform-common` 포함), `scopes.yaml` 또는 서비스 간 내부 HTTP 계약 변경 후 서비스 코드 구현 필요.
- **코드 전용:** 기존 계약·API·이벤트 구조를 유지하며 서비스 내부 규칙·설정·DB 컬럼(비공개/내부)·배치·프롬프트 가드만 변경.
- **계약 선행:** 신규 서비스 또는 미확정 충돌 해소·계약 리뷰가 먼저 필요한 작업.

크기 기준: **S**(단일 PR, 1~2일), **M**(2~3 PR 또는 스키마+연동, 3~5일), **L**(신규 서비스/다중 연동·정산·시뮬레이션 검증, 1~2주).

| 작업 ID | 서비스 | 관련 Duet 결정 | 작업 내용 | 변경 구분 | 선행 의존성 | 크기 | 차단·승인 조건 |
|---|---|---|---|---|---|---|---|
| DL-P01 | `platform-common` · `infrastructure` | 전반(신규 도메인 이벤트) | `schedule`·`deliberation`·`moderation`·`commerce`·`adventure`·`ai-agent` 이벤트 봉투 허용 목록 확장, `badge.award.revoked.v1` 승격, 토픽·DLT·ACL 선언 | 계약 선행 | 기존 `common-contracts` 1.6.0 | M | Kafka ACL 운영/MN56 적용은 별도 승인 |
| DL-A01 | `auth-service` | `Duet-D05`, `Duet-D23`, `Duet-D36~39`, `Duet-D25~27` | 신규 서비스 클라이언트·최소 권한 scope 등록(평판 조회, AI 공지 게시, 지갑 내부 호출 등) | 계약+코드 | `auth` PR #32, 각 서비스 계약 확정 | M | `D-V41-27`·`D-B16`·`Q-36` 승인 |
| DL-R01 | `reward-service` | `Duet-D06` | `badge_definition`·`title_definition` 희귀도 5단계(일반·고급·희귀·영웅·전설) 추가, 공개 응답 노출(미획득 히든 비노출 유지) | 계약+코드 | `reward` `D-V41-106·108·110` 구현 | S | — |
| DL-R02 | `reward-service` | 확인 필요 #4 (`D-V41-59`) | `badge_award` 회수 컬럼·`RevokeBadge`·`badge.award.revoked.v1` 발행·관리자 배지/칭호 회수 HTTP API(`badge:manage`, MFA, V41-C2 감사) | 계약+코드 | `DL-P01`, `DL-R01` | M | `D-B16` 관리자 역할 매핑 |
| DL-R03 | `reward-service` | `Duet-D07`, `Duet-D09`, `Duet-D10` | 런칭 기념 배지(출시 14일 가입+첫 기록) 평가 조건, 배심 배지·칭호 무작위 배정 필터, 게임 연동 배지 `launch_flag=false` 운영 검증 | 코드 전용 | `reward` `D-V41-110`, `activity` 첫 기록 이벤트, `DL-D01`(배심 배정 이벤트) | M | 57종 시드는 비공개 운영 경로 등록 |
| DL-U01 | `user-service` | `Duet-D03` | AI 프로필 `GOD` 보조 태그 필드 추가(기존 `actor_kind=AI` 유지, 공개 프로필·내부 AI 프로필 API 반영) | 계약+코드 | 기존 `user` PR #18·#29 | S | — |
| DL-U02 | `user-service` | `Duet-D43~D48` | 평판 모델(신뢰도·인기도 공개 축, 기여도·전문성 기록 전용 flag OFF), 내부 점수 비공개·평판 단어 매핑(부정 단어 금지), 신뢰도 40 미만 제한 3종 상태 판정·자동 해제, 불참·재판 제재 차감 및 재심 복구 소비자 | 계약+코드 | `DL-P01`, `DL-S01`(불참 이벤트), `DL-D01`(재판 확정·재심 이벤트) | L | — |
| DL-U03 | `user-service` | 확인 필요 #4 (`D-V41-59`) | `badge.award.revoked.v1` 소비(자동 장착 해제·Default 테마 전환·tombstone, 기존 `title.award.revoked.v1` 소비자 패턴 확장) | 코드 전용 | `DL-R02` | S | — |
| DL-CH01 | `challenge-service` | `Duet-D36~D40`, `Duet-D42` | 대회 참가비(내기 금지, 주최자 몫 0, 총액 ≤ 상품), 수수료 5% 정산 연동, 무승자 반환/이월, 신규 주최자 상한(첫 3회 1,000G/회·주 2,000G, 신뢰도 75 해제), 결성 판정('웬만하면 참여' 이상), L4·L3 불참 이벤트 발행 | 계약+코드 | `challenge` `D-V41-107` 구현, `DL-AS01`(지갑/에스크로), `DL-U02`(신뢰도 조회) | L | `Q-23`·`Q-36` 실재화 이동 승인 |
| DL-SO01 | `social-service` | `Duet-D23`, `Duet-D35` | AI 공식 모임 3종 공지·안내 게시글 작성 경로의 `D-V41-28` 권한·모더레이션 검증, 모집 가능 시간 공개 시 `Q-07` 차단 관계 일관성 확인 | 계약+코드 | `DL-CM01`, `DL-AI03` | S | `D-V41-28` 게시 범위 한정 |
| DL-CT01 | `content-service` | `Duet-D16`, `Duet-D18` | 외부 공급처 정책 반영: Spotify 제외, TMDB 기본 목록·저장 어댑터(공급처 확인 자동 승인 `D-V41-67`), AniList 상세 조회 전용(비저장, `flag OFF` 기본), MusicBrainz 음악 취향 후보 어댑터 | 계약+코드 | 기존 `content` `V7` 외부 ID | M | `D-V41-68` 공급처 약관·비용 별도 승인, AniList 문의 회신 |
| DL-CT02 | `content-service` | `Duet-D17` | 웹툰·웹소설 유저 요청 → AI 1차 확인(초기엔 관리자 단독) → 운영자 검증 워크플로(스크래핑 금지 가드) | 코드 전용 | 기존 `content` 검수 대기열 | S | AI 1차 확인 자동화는 AI 검증 권한 승인 후 ON |
| DL-AI01 | `ai-agent-service` | `Duet-D04`, `Duet-D75` | 대화 속 흠 허용/금지 연출 정책 가드(숫자·날짜·규칙·보상·판결·가격 실수 연출 및 답 미루기·약속 깜빡하기 금지), 안내소 낮 해나·밤 루미 KST 4구간 교대 스케줄, 유저 동의 항목 한정 인수인계 메모 저장·전달 | 계약+코드 | 기존 `ai-agent` PR #1~#4 | M | — |
| DL-AI02 | `ai-agent-service` | `Duet-D05` | AI·유저 쌍 인상(-10~+10) 1일 1회 서버 배치 산출·저장, AI 성격별 친밀도 문턱, 본인 한정 단계 단어('거리 둠'까지, 숫자 비공개) 조회 API, 말투·잡담 프롬프트 문맥 주입(도움·규칙·보상·판정 격리) | 계약+코드 | `DL-AI01` | M | 서버 내부 파이프라인 한정(`D-V41-28` 준수) |
| DL-AI03 | `ai-agent-service` | `Duet-D23`, AI 유저 13명 | 공식 모임 3종 공지·안내 실행기(AMC-U2), 13명 설정 버전 관리·프로비저닝(`auth`/`user` 연계, `Duet-D03` GOD 태그 포함) | 계약+코드 | `DL-U01`, `DL-CM01`, `DL-SO01` | M | `D-V41-21` 유료 모델 별도 승인, 13명 설정 파일 수령 |
| DL-CM01 | `community-service` | `Duet-D22`, `Duet-D23`, `Duet-D24`, `Duet-D26` | Community 1차(`community-v0.2.0`) 기반 위 2차 확장: 14일 미접속 부운영자 자동 승계·선출(7+3+3), 운영자/서버 개설 AI 공식 모임 3종 정책, 모임 투표 정족수 30%(활동 구성원 정의 포함), 추방 후 90일 재가입 제한 | 계약+코드 | Community 1차(C1) 구현 | L | — |
| DL-AS01 | `asset-service` | `Duet-D01`, `Duet-D21`, `Duet-D37`, `Duet-D38`, `Duet-D26` | Asset 1차(`asset-core-v0.1.0`) 구현 후 `v0.2.0` 전환: 다중 재화 스키마 유지 + 기본 공통 재화 `G` 정식 `currencyId` 확정(`Q-26`), 에스크로 예약/정산/반환·5% 수수료 소각, 발행·회수 주간 지표 집계, reward `POINT`→`G` 이관(E6-02) | 계약+코드 | Asset 1차(A1·A2), `Q-26`·`Q-36` 확정 | L | `D-V41-98` 운영 flag ON 전 `Q-26`·`Q-36` 승인 필수 |
| DL-CO01 | `commerce-service` | `Duet-D11`, `Duet-D13`, `Duet-D20`, `Duet-D30` | 직업 10종 계약(동시 상한 2개), 리뷰어 단계 제재(1주 경고·2주 정지+보증금 50%·4주 해지)·위약금 정산, 기관 정원 4주 재계산·예산 상한, 의뢰 게시판(주간 300G 상한, 봄 시즌 후 유저 간 의뢰 수수료 5%) | 계약 선행 | `DL-AS01`, `DL-AC01`(자격증), **`DC-01`·`DC-02`·`DC-03` 해소** | L | **`DC-01`·`DC-02`·`DC-03` 해소 및 `Q-36` 승인 필수** |
| DL-S01 | `schedule-service` | `Duet-D32`, `Duet-D33·D34`, `Duet-D35`, `Duet-D40`, `Duet-D41`, `Duet-D42` | 정원 개최자 포함, 과거 참석률 본인 전용 조회, 시작 1시간 전 무제한 일정 변경·재확인('일정 조율 확인중')·무응답 무불이익 자동 이탈 및 참가비 반환 연동, 가능 시간 참가자 공개, 번개/모집 결성 판정 및 L4·L3 불참 이벤트 발행 | 계약 선행 | `DL-CM01`, `DL-AS01`(참가비 환불) | L | 신규 `schedule-service` 저장소 생성(`Q-02`) |
| DL-D01 | `deliberation-service` · `moderation-service` | `Duet-D25`, `Duet-D26`, `Duet-D27`, `Duet-D31`, `Duet-D47` | 단두대 추방 5/7·낮은 제재 4/7, 접수료 20G 연동, 활동 15명 미만 모임 상위 채널 배심 풀(공간 미연결 예외 포함), 무작위 배정 배심 기록 이벤트(`Duet-D10` 연계), SL2 이상 항소 종료 후 평판 차감·재심 취소 복구 이벤트, 꺌 신문 익명 확정 요약(15명 미만 제외) 발행 | 계약 선행 | `DL-CM01`, `DL-AS01`(접수료), `DL-U02`(평판) | L | 신규 저장소 생성(`Q-02`), `Q-14` 보존 기준 정합 |
| DL-AC01 | `activity-service` | `Duet-D12`, `Duet-D14`, `Duet-D07` | 감상 첫 기록 이벤트 안정화(E2-01 PR #1 후속), 자격증 시험 통과 자동 발급(연령 제한 없음, 기관 AI 명의 표시)·심의 기반 정지/박탈 반영 | 계약+코드 | `activity` PR #1 병합 | M | — |
| DL-AD01 | `adventure-service` | 세계관 기본, `Duet-D29` | 마을 '아르노벨 이스타 미레안데(아르노벨)' 및 기관 10곳 ID 정적/운영 설정, 첫 해 이야기 '사라진 첫 장' 4장 시작 시 1회 결말 판정(참여 비율+마을 투표, 재계산 금지) 엔진 | 계약 선행 | `DL-P01`, `Q-32`(adventure 저장소 결정) | L | 봉인 결말 3종·숨은 퀘스트 비공개 운영 데이터 분리 |
| DL-M01 | `media-service` | 확인 필요 #5 (`DC-04`) | 세계관 작은 삽화 검수·공개 파이프라인 | 계약 선행 | **`DC-04` 사용자 결정** | M | **`D-V41-83` 충돌 — 사용자 결정 대기** |
| DL-BF01 | `web-bff` | 전반(표시 단위 G, 평판·인상·모집·대회·신문 조회) | 신규 백엔드 API 중계 및 표시 단위 `G` 매핑, 평판 단어·본인 인상 단계·본인 참석률·익명 법정 요약 중계 | 계약+코드 | 각 하위 서비스 API 확정 | M | 프론트 UI 구현은 `D-V41-04` 게이트 유지 |

### 4.1 계약 변경 필요 vs 코드 전용 구분 요약

- **계약 변경 필요 (OpenAPI / 이벤트 스키마 / `scopes.yaml`):**
  - `platform-common`·`infrastructure`(`DL-P01`), `auth-service`(`DL-A01`)
  - `reward-service`: 희귀도 5단계 노출(`DL-R01`), 배지 회수 이벤트 승격·관리자 회수 API(`DL-R02`)
  - `user-service`: `GOD` 태그(`DL-U01`), 평판 축·단어·제한 API 및 이벤트(`DL-U02`)
  - `challenge-service`: 대회 참가비·수수료·상한·결성·불참 계약(`DL-CH01`)
  - `social-service`: AI 공지 권한 검증(`DL-SO01`)
  - `content-service`: 외부 공급처 어댑터·AniList 상세 조회 계약(`DL-CT01`)
  - `ai-agent-service`: 안내소 교대·인수인계 동의·인상 본인 조회·공지 실행 계약(`DL-AI01~03`)
  - `community-service`: 승계·투표 정족수·90일 재가입 제한(`DL-CM01`)
  - `asset-service`: `asset-core-v0.2.0` 정식 `currencyId(G)`·에스크로·수수료(`DL-AS01`)
  - 신규 서비스 계약: `commerce-service`(`DL-CO01`), `schedule-service`(`DL-S01`), `deliberation`/`moderation`(`DL-D01`), `activity` 자격증(`DL-AC01`), `adventure`(`DL-AD01`), `media`(`DL-M01`, 결정 대기), `web-bff`(`DL-BF01`)
- **코드 전용 (기존 계약 유지, 내부 규칙·소비자·워크플로만 구현):**
  - `reward-service`: 런칭 기념 배지 조건·배심 배지·칭호 집계·게임 연동 배지 `launch_flag=false` 운영 검증(`DL-R03`)
  - `user-service`: `badge.award.revoked.v1` 소비자(`DL-U03`)
  - `content-service`: 웹툰·웹소설 유저 요청→AI 1차 확인→운영자 검증 워크플로 및 스크래핑 금지(`DL-CT02`)
  - `ai-agent-service`: 대화 흠 허용/금지 프롬프트·출력 정책 가드(`DL-AI01` 내부 정책 부분)

## 5. 단계별 실행 순서 (Wave)

사용자 확인 및 충돌(`DC-01`~`DC-04`) 결정 이후 아래 순서로 착수한다.

| 단계 | 병렬 가능 작업 | 선행 조건 | 종료 게이트 |
|---|---|---|---|
| **Wave 0 (선행 마감)** | `auth` PR #32, `reward` `D-V41-106·108·110`, `challenge` `D-V41-107`, `activity` PR #1, Community 1차(C1), Asset 1차(A1·A2) | 현재 진행 중 작업 마감 + 사용자 결정 확인(`DC-01`~`DC-04`, `Q-26`, `Q-36`) | 미출시 배지 차단 및 공개 보상 검증 CI 통과 |
| **Wave 1 (기반 확장)** | `DL-P01`(봉투·토픽·배지 회수 이벤트), `DL-R01`(희귀도 5단계), `DL-U01`(GOD 태그), `DL-CT02`(웹툰·웹소설 검증), `DL-AI01`(대화 흠 가드·안내소 KST 교대) | Wave 0 중 해당 서비스 완료 | 각 서비스 계약·회귀 테스트 통과 |
| **Wave 2 (핵심 도메인)** | `DL-R02`→`DL-U03`(배지 회수), `DL-A01`(scope), `DL-AS01`(Asset `G` 정식 ID·에스크로·이관), `DL-CM01`(승계·공식 모임·정족수 30%), `DL-AI02`(인상 1일 1회), `DL-AC01`(자격증 자동 발급), `DL-CT01`(TMDB·MusicBrainz, `D-V41-68` 승인 시) | Wave 1 + `Q-26`·`Q-36`·`D-V41-68` 승인 | 지갑 대사 0건·배지 회수 E2E·Community 승계 검증 |
| **Wave 3 (모집·평판·재판·직업)** | `DL-U02`(평판 2축·제한·차감), `DL-S01`(일정·재확인·불참), `DL-CH01`(대회 참가비·수수료·상한), `DL-D01`(재판 5/7·4/7·상위 배심·신문 요약), `DL-CO01`(직업 10종·계약·의뢰 게시판, `DC-01~03` 해소 후), `DL-SO01`·`DL-AI03`(AI 공지·13명 설정), `DL-R03`(런칭·배심 배지 집계) | Wave 2 + `DC-01~03` 해소 | 불참→평판 차감, 재판→추방/평판/신문, 계약→예치/정산 통합 검증 |
| **Wave 4 (세계관·미디어·BFF)** | `DL-AD01`(아르노벨·첫 해 이야기 4장 결말 판정), `DL-M01`(삽화 검수/공개, `DC-04` 결정 후), `DL-BF01`(BFF 중계), 비공개 운영 시드 적재 | Wave 3 + `Q-32`(adventure)·`DC-04` 결정 | 전체 E2E 및 주간 발행/회수 지표 점검 |

## 6. 필요한 랩 데이터 파일 목록 (운영·비공개 전달용)

**모든 파일은 공개 저장소(`ai-team` 및 각 서비스 공개 저장소)에 넣지 않는다.** 운영 등록·비공개 설정 저장소 또는 별도 전달 경로로 수령한다.

| 데이터 묶음 | 예상 파일 형태 | 필요한 작업·서비스 | 전달 시점 | 공개 저장소 반입 금지 및 보안 원칙 |
|---|---|---|---|---|
| **배지·칭호 57종** | JSON/CSV (정의 메타, 희귀도 5단계, `condition_visibility`, `launch_flag`, 획득 조건, 숨은 항목 분리본) | `DL-R01`·`DL-R03`(`reward-service`), 비공개 빌드 검증(`D-V41-108`) | Wave 1~2 완료 후 운영 등록 직전 | 식별 코드, 숨은 배지·칭호 조건과 존재 여부가 공개 저장소에 노출되면 안 됨(`D-V41-108`). 공개/숨김 시드를 파일 단위로 분리 수령 |
| **AI 유저 13명 설정** | JSON/YAML (프로필·AI/GOD 태그·성격·친밀도 문턱·말버릇·안내소 교대 역할·공식 모임 담당) | `DL-U01`(`user-service`), `DL-AI01~03`(`ai-agent-service`), `DL-CM01` | Wave 1~3 착수 전 | 시스템 프롬프트 원문·내부 튜닝 파라미터·숨은 상호작용 조건은 비공개 운영 설정으로 관리 |
| **직업 10종 정의** | JSON/CSV (직업 ID·명칭·자격증 시험 기준·겸업 규칙·계약 조건·정원 산식 파라미터) | `DL-AC01`(`activity-service`), `DL-CO01`(`commerce-service`) | Wave 2~3(`DC-01`·`DC-03` 해소 후) | 가설 시뮬레이션 수치이므로 코드 하드코딩 금지, 운영 설정 적재 |
| **기관 10곳·의뢰 초안** | JSON/CSV (기관 10곳 고정 ID·예산 풀 기준·의뢰 템플릿·주간 300G 상한 정책) | `DL-CO01`(`commerce-service`), `DL-AD01`(`adventure-service`), `DL-AS01` | Wave 3(`DC-01`·`DC-02` 해소 후) | 기관 ID 체계 유지, 예산·보상 파라미터는 `Q-36` 승인 후 운영 설정 적재 |
| **시즌·첫 해 이야기 초안** | JSON/CSV (시즌 일정·봄 시즌 종료 기준·'사라진 첫 장' 1~4장 조건·봉인 결말 3종·숨은 퀘스트) | `DL-AD01`(`adventure-service`), `DL-CO01`(봄 시즌 후 유저 간 의뢰 개방) | Wave 4 착수 전 | **봉인 결말 3종과 숨은 퀘스트 조건은 공개 저장소 절대 반입 금지**, 운영 전용 비공개 시드로 별도 분리 수령 |
