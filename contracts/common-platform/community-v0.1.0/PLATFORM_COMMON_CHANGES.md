# platform-common 변경 요청 — 공통 공개 계약·Q-04 매핑, CloudEvent 봉투 1.2.0 (community 생산자)

상태: **요청(이 PR은 platform-common을 수정하지 않는다).** 대상: Team-JEGL/platform-common `common-contracts`.
기준: platform-common main `a90da95`(PR #5 병합, `common-contracts` 1.0.0 스키마 5종 + 봉투 1.1.0). 이 폴더의 `platform-common/schemas/`에 있는 1.0.0 사본 5종과 1.1.0 사본은 그 원본과 같다(`tools/check-community.mjs` A).
요구: ROADMAP 7.3 B-3 AC 4, V4.1 §5 "공개 가능한 리소스 공통 계약", DECISIONS D-V41-09(Q-30), C-06a, Q-29(D-V41-10).

## 1. 공통 공개 계약 `resource-publication` 1.0.0 (신규 스키마)

### 1.1 문제

V4.1 §5는 공개 가능한 리소스의 공통 계약으로 `ownerRef`, `homeSpaceRef`, `visibility`(PUBLIC/PRIVATE/RESTRICTED), `audienceScopeRef`, `policyVersion`을 요구한다.
platform-common에는 이 구조가 없다. 지금은 서비스마다 공개 값을 따로 정한다(user는 Q-04의 PUBLIC·FOLLOWERS·PRIVATE, content는 자체 `visibility`).
community·content·schedule·activity가 같은 공개 판정을 쓰려면 공통 스키마가 필요하다(ARCHITECTURE_GAP_ANALYSIS G41-04·G41-17).

### 1.2 요청하는 변경

새 스키마 `resource-publication` **1.0.0**을 추가한다. 기존 스키마 5종과 그 `$id`는 바꾸지 않는다(PrincipalRef·ResourceRef·ParticipationScope 1.0.0 유지, V4.1 §11).

제안 사본: [`platform-common/schemas/resource-publication-1.0.0-proposed.schema.json`](platform-common/schemas/resource-publication-1.0.0-proposed.schema.json)
(`$id` = `urn:team-jegl:contracts:platform-common:schema:resource-publication:1.0.0`. `x-status`·`x-decision`·`x-pending-decision` 주석 키는 배포본에서 빼도 된다.)

| 필드 | 형식 | 규칙 |
|---|---|---|
| `ownerRef` | PrincipalRef 1.0.0 | 필수. GROUP이면 id는 CREW/TEAM 공간 ID(D-V41-07) |
| `homeSpaceRef` | ResourceRef 1.0.0 부분집합(`spaceRef`) 또는 null | 원본 공간 = 공개 상한. `namespace=community`, `type=space`(모든 공간) 또는 `type=group`(CREW/TEAM 별칭). group 별칭은 `namespace=social`도 받는다. id는 UUID v7. null·생략 = 공간 없는 개인·전역 데이터 |
| `visibility` | `PUBLIC` · `PRIVATE` · `RESTRICTED` | 필수. PUBLIC은 지정 범위 내 공개(전역 공개 아님), PRIVATE = SELF |
| `audienceScopeRef` | `{kind, spaceRef?, customAudienceId?}` | 필수. kind: GLOBAL·CHANNEL·CREW·TEAM·SELF·FOLLOWERS·CUSTOM. CHANNEL·CREW·TEAM은 `spaceRef` 필수, CUSTOM은 `customAudienceId` 필수, 그 밖에는 둘 다 금지 |
| `policyVersion` | 정수 ≥ 1 | 필수. 판정에 쓴 공개 정책 버전(재판정 대상 찾기) |

스키마가 강제하는 조합(V4.1 §5 원문과 D-V41-09 매핑에서 나온 것):
- `PRIVATE` ⇔ `SELF`.
- `PUBLIC` → audience는 공간 축(GLOBAL·CHANNEL·CREW·TEAM).
- `RESTRICTED` → audience는 추가 대상 제한(FOLLOWERS·CUSTOM). homeSpace 상한과 교집합으로 적용한다.

스키마로 표현할 수 없어 **데이터 소유 서비스의 계약 테스트**로 검증하는 규칙(CONTRACT_TESTS.md):
- audience의 공간은 homeSpace 자신이거나 그 하위여야 한다(공개 상한 임의 확대 금지).
- 정책 변경이 기존 리소스의 audience를 자동으로 넓히지 않는다.
- 실제 노출 = homeSpace 상한 ∩ audience ∩ 접근 검증(인증·차단·현재 멤버십·행동별 권한). 판정이 불확실하면 거부.

**값을 정하지 않은 것(C1-P04).** 리소스 종류별 기본 visibility·audience, CUSTOM 대상 목록의 소유·구성, 외부 공유. 이 스키마는 기본값(`default`)을 두지 않는다.

### 1.3 Q-04 값과의 매핑 (C-06a, D-V41-09 확정)

기존 user 계약(e1 user 0.2.0-draft)의 `Visibility` enum(PUBLIC·FOLLOWERS·PRIVATE)은 **바꾸지 않는다.** user는 공통 공개 계약을 필드로 삼지 않고, 아래 매핑으로 같은 구조를 만든다.
`homeSpaceRef`·`audienceScopeRef`·`policyVersion`은 다음 user 계약 버전에서 선택 필드로 추가한다(ROADMAP 7.3 B-1 AC 6, Q-30).

| Q-04 값 (user `Visibility`) | visibility | audienceScopeRef.kind | homeSpaceRef | 예시 |
|---|---|---|---|---|
| `PUBLIC` | PUBLIC | GLOBAL | null(공간 없는 개인 데이터) | `valid-q04-public-maps-to-public-global.json` |
| `FOLLOWERS` | RESTRICTED | FOLLOWERS | null | `valid-q04-followers-maps-to-restricted-followers.json` |
| `PRIVATE` | PRIVATE | SELF | 생략 | `valid-q04-private-maps-to-private-self.json` |

Q-04에만 있는 추가 제한(비로그인 비노출, 검색 노출 끄기)은 매핑 뒤에도 그대로 적용한다. V4.1의 "공개 상한을 임의 확대하지 않음"과 맞다.
Q-04 값을 `visibility`에 그대로 넣으면 거부된다(`invalid-q04-value-used-as-visibility.json`).

### 1.4 예시 (`platform-common/examples/resource-publication-1.0.0-proposed/`)

| 예시 | 결과 |
|---|---|
| `valid-q04-*` 3건 | 위 매핑표 |
| `valid-channel-data-public-in-channel` | 채널 생성 데이터 = 기본 그 채널(PUBLIC+CHANNEL) |
| `valid-crew-via-group-alias`, `valid-legacy-social-group-ref` | ResourceRef `type=group`(community·social) 수용 |
| `valid-restricted-custom-in-channel` | RESTRICTED+CUSTOM |
| `invalid-private-with-global-audience`, `invalid-self-audience-but-public` | PRIVATE ⇔ SELF 위반 |
| `invalid-public-with-followers` | PUBLIC은 공간 범위만 |
| `invalid-channel-audience-without-spaceref`, `invalid-global-audience-with-spaceref` | spaceRef 필수·금지 규칙 |
| `invalid-social-namespace-space-type`, `invalid-space-ref-non-uuid7` | spaceRef 형식 |
| `invalid-missing-policy-version` | policyVersion 필수 |

## 2. CloudEvent 봉투 1.2.0 (community 생산자 추가)

### 2.1 문제

봉투 1.1.0(`a90da95`)의 `source`·`type` 허용 목록에 community가 없다. community 이벤트 8종은 1.1.0으로 생산자 계약 테스트를 통과할 수 없다.

| 예시 (`platform-common/examples/cloudevent-envelope-1.1.0/`) | 1.1.0 결과 |
|---|---|
| `invalid-community-source-under-1.1.0.json` | 거부: `/source` 패턴 위반 `/community-service` |
| `invalid-community-type-under-1.1.0.json` (source는 허용값, type만 community) | 거부: `/type` 패턴 위반 |
| `valid-existing-social-follow-created.json` | 통과(기존 생산자 회귀 확인) |

### 2.2 요청하는 변경 (정확한 차이)

새 스키마 `cloudevent-envelope` **1.2.0**을 추가한다. 1.0.0·1.1.0 파일과 `$id`는 그대로 둔다.

| 위치 | 1.1.0 | 1.2.0 |
|---|---|---|
| `$id` | `…:cloudevent-envelope:1.1.0` | `…:cloudevent-envelope:1.2.0` |
| `properties.source.pattern` | `^/(auth\|user\|social\|content\|challenge\|reward\|badge\|notification)-service$` | `^/(auth\|user\|social\|content\|community\|challenge\|reward\|badge\|notification)-service$` |
| `properties.type.pattern` | `^(auth\|user\|social\|content\|challenge\|reward\|badge\|notification)\.…` | `^(auth\|user\|social\|content\|community\|challenge\|reward\|badge\|notification)\.…` (뒤는 동일) |
| 그 밖의 키워드 | — | 변경 없음(`tools/check-community.mjs` A가 기계적으로 확인) |

제안 사본: [`platform-common/schemas/cloudevent-envelope-1.2.0-proposed.schema.json`](platform-common/schemas/cloudevent-envelope-1.2.0-proposed.schema.json).
허용 범위만 넓히므로 1.1.0을 통과하던 이벤트는 1.2.0도 통과한다(`cloudevent-envelope-1.2.0-proposed/valid-existing-*`). 목록에 없는 서비스와 접미사 없는 source는 계속 거부한다. SemVer minor다.

### 2.3 함께 결정할 것 (Q-29 세부, 봉투 1.2.0 계약 리뷰)

| 항목 | 안 | 이 계약의 전제 |
|---|---|---|
| 생산자 허용 방식 | A(요청안) 목록에 community만 추가 / B 패턴 `^/[a-z]+(-[a-z]+)*-service$` + 서비스 목록 대조 테스트(EVENT_CONTRACT_PLAN 8.2 권장) / C V4.1 신규 생산자 전부 추가 | A. B·C로 정해도 이벤트 스키마의 `allOf[0].$ref`만 바꾸면 된다(데이터 스키마 변경 없음) |
| actorRef | 봉투 확장 속성 `actorref` / `data.actor`(PrincipalRef + actorKind) 권장 | community 이벤트는 `data` 안의 ActorContext(`principal`·`executedBy`·`authority`)로 기록한다. actorKind는 결정 후 선택 필드로 추가 |

## 3. platform-common에서 할 일 (이 PR 승인 후, 별도 PR)

1. `common-contracts/src/main/resources/schemas/`에 `resource-publication-1.0.0`과 `cloudevent-envelope-1.2.0` 스키마 추가(파일 이름은 platform-common 규칙. 1.1.0은 `cloudevent-envelope-1.1.0.schema.json`), 모듈 버전 갱신.
2. 이 폴더의 예시를 platform-common 테스트로 옮긴다(통과·거부 모두). 1.0.0·1.1.0 예시가 1.2.0에서도 통과하는 회귀 테스트.
3. README에 "user 등 기존 공개 enum을 가진 계약은 매핑으로 공통 공개 계약을 만든다(D-V41-09)"를 적는다.
4. GitHub Packages 배포는 T-A와 같은 조건(권한·자격 증명 확인 시)으로 한다. **비용이 생기는 작업은 하지 않는다.**

## 4. 이 요청이 하지 않는 것

- PrincipalRef·ResourceRef·ParticipationScope 1.0.0 변경(GROUP·group 유지, D-V41-07).
- 공개 기본값·외부 공유 정책(C1-P04), 차단 효과(Q-07 잔여).
- user·content 계약 본문 변경(각 서비스의 다음 계약 버전에서 선택 필드로 추가).
