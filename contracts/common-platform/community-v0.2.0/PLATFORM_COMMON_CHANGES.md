# platform-common 반영 상태 — 봉투 1.5.0·공통 공개 계약 배포본 기준 (community-v0.2.0)

상태: **변경 요청 없음.** v0.1.0이 낸 변경 요청(공통 공개 계약 `resource-publication` 1.0.0, CloudEvent 봉투 1.2.0)은 platform-common #6으로 배포됐다.
이 버전은 제안 사본을 지우고 배포본 사본으로 바꿨다. 이 PR은 platform-common을 고치지 않는다.
기준: Team-JEGL/platform-common main `c51cb9c`(#9, 봉투 1.5.0 추가). 이 폴더의 `platform-common/schemas/` 사본 7종은 그 커밋의 원본과 같다(`tools/check-community.mjs` A).
요구: ROADMAP 7.3 B-3 AC 4, V4.1 §5 "공개 가능한 리소스 공통 계약", DECISIONS D-V41-09(Q-30), Q-29(D-V41-10), D-V41-97(이벤트 스키마 승격은 2차).

## 1. 사본과 참조

| 사본 | 원본(`common-contracts/src/main/resources/schemas/`) | 쓰는 곳 |
|---|---|---|
| `principal-ref`·`resource-ref`·`problem-details`·`participation-scope`·`cloudevent-envelope`(1.0.0) | 1.0.0 5종(T-A) | OpenAPI `x-schema-id` 사본(PrincipalRef·ResourceRef), 이벤트 외부 `$ref`, Problem 대조 |
| `cloudevent-envelope-1.5.0` | `cloudevent-envelope-1.5.0.schema.json` | 이벤트 8종의 `allOf[0].$ref`(`…:cloudevent-envelope:1.5.0`) |
| `resource-publication-1.0.0` | `resource-publication-1.0.0.schema.json` | OpenAPI `x-published-schema-ref` 사본(SpaceRef·PublicationVisibility·AudienceKind), 2장 예시 |

**봉투 1.5.0 회귀.** 1.2.0이 처음 받은 source `/community-service`와 type `community.*`를 1.5.0도 그대로 받는다(1.3.0 asset, 1.4.0 activity, 1.5.0 title을 차례로 더했을 뿐이다).
community 이벤트 예시 전부가 1.5.0 봉투로 통과하고, 목록에 없는 서비스(`adventure-service`)와 접미사 없는 source는 계속 거부된다(`platform-common/examples/cloudevent-envelope-1.5.0/`).
community-service는 최신 1.5.0 봉투로 검증한다.

**이벤트 스키마 승격(2차, D-V41-97).** community 이벤트 스키마 8종을 칭호 이벤트처럼 `common-contracts`로 옮기는 일은 2차다. 1차는 이 폴더의 스키마를 community-service 저장소의 `contracts/`로 옮겨 쓴다(D-V3-11).

## 2. 공통 공개 계약과 Q-04 매핑

배포본 `resource-publication` 1.0.0의 구조와 규칙은 v0.1.0 PLATFORM_COMMON_CHANGES 1장과 같다(배포본은 주석 키 `x-status`·`x-decision`·`x-pending-decision`만 뺐다).
Q-04 값의 매핑은 그대로다.

### 2.1 Q-04 값과의 매핑 (C-06a, D-V41-09 확정)

기존 user 계약(e1 user 0.2.0-draft)의 `Visibility` enum(PUBLIC·FOLLOWERS·PRIVATE)은 **바꾸지 않는다.** user는 공통 공개 계약을 필드로 삼지 않고, 아래 매핑으로 같은 구조를 만든다.
`homeSpaceRef`·`audienceScopeRef`·`policyVersion`은 다음 user 계약 버전에서 선택 필드로 추가한다(ROADMAP 7.3 B-1 AC 6, Q-30).

| Q-04 값 (user `Visibility`) | visibility | audienceScopeRef.kind | homeSpaceRef | 예시 |
|---|---|---|---|---|
| `PUBLIC` | PUBLIC | GLOBAL | null(공간 없는 개인 데이터) | `valid-q04-public-maps-to-public-global.json` |
| `FOLLOWERS` | RESTRICTED | FOLLOWERS | null | `valid-q04-followers-maps-to-restricted-followers.json` |
| `PRIVATE` | PRIVATE | SELF | 생략 | `valid-q04-private-maps-to-private-self.json` |

Q-04에만 있는 추가 제한(비로그인 비노출, 검색 노출 끄기)은 매핑 뒤에도 그대로 적용한다. V4.1의 "공개 상한을 임의 확대하지 않음"과 맞다.
Q-04 값을 `visibility`에 그대로 넣으면 거부된다(`invalid-q04-value-used-as-visibility.json`).

### 2.2 예시 (`platform-common/examples/resource-publication-1.0.0/`)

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

## 3. 이 버전이 하지 않는 것

- PrincipalRef·ResourceRef·ParticipationScope 1.0.0 변경(GROUP·group 유지, D-V41-07).
- 공개 기본값·외부 공유 정책(C1-P04).
- community 이벤트 스키마의 `common-contracts` 승격(2차, D-V41-97).
- actorRef·actorKind 위치(Q-29 세부). community 이벤트는 `data` 안의 ActorContext로 기록하고, actorKind는 결정 뒤 선택 필드로 더한다.
