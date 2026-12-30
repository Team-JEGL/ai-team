# 프로필 꾸미기·컬렉션 갭 분석과 설계 초안

> **대체 예정:** 광장 V3(데스크톱 우선, 장소 카드 홈, 전체 페이지 방식)로 바뀔 예정입니다. 확정 전까지 참고용입니다.

- 작성일: 2026-12-15 (KST)
- 상태: **정책 확정, 상세 설계 초안.** 정책 질문 15개는 2026-12-15 사용자가 확정했다([D-V41-52~66](DECISIONS.md#프로필-꾸미기컬렉션-정책-결정-2026-12-15)). 제품 코드, 마이그레이션 파일, 계약 스키마는 바꾸지 않았다. 아래의 테이블·API·이벤트 이름은 모두 제안이며 계약 PR을 거쳐 확정한다.
- 입력: 사용자 추가 요구사항 "프로필 꾸미기 및 컬렉션"(2026-12-15, 이하 "원문"). 절 번호는 `원문 §n`으로 적는다.
- 명칭: Common Platform, 꺌(ggyaal), GDS ([D-V41-51](DECISIONS.md#v41-결정-2026-12-01)). 원문 §1의 "Ggyaal Platform"은 쓰지 않는다.
- 관련 문서: [디자인 개편 갭 분석](DESIGN_HANDOFF_GAP_2026-12.md), [DECISIONS](DECISIONS.md), [SERVICE_OWNERSHIP](SERVICE_OWNERSHIP.md), [BRAND](BRAND.md)

> **프론트엔드 게이트.** 이 문서는 프론트엔드 착수 승인이 아니다(D-V41-04, D-V41-08). Web과 Project-B의 화면 구현, UI 컴포넌트 생성, 디자인 코드 변환은 사용자가 명시적으로 승인한 뒤 진행한다. Figma는 조회만 하며 파일·컴포넌트·Variables·라이브러리를 수정하지 않는다. 원문 §13에 따르면 이번 요구사항은 아직 Figma에 반영되지 않았다. 이 문서를 쓰면서 Figma를 새로 조회하지 않았다.

## 1. 요약

1. **장착의 뼈대는 이미 있다.** 배지·칭호 정의와 지급(reward-service), 소유권 조회 모델과 1슬롯 장착(user-service)이 동작한다. 효과별 선택, 3종 공개 범위, 획득 조건, 획득 목표, 컬렉션 조회는 새로 만들어야 한다.
2. **효과는 컬럼이 아니라 버전 있는 설정으로 저장한다.** `reward-service`가 Appearance Definition을 소유하고, 효과별 JSON Schema와 정적 GDS 매니페스트로 검증한다. DB에는 논리 키만 저장한다.
3. **기존 정책과 충돌하던 8건을 모두 정리했다**(3절). 슬롯 확장은 1슬롯을 유지하고 경제 정책과 함께 나중에 정한다.
4. **지금 코드에 히든 수집품이 드러날 수 있는 경로가 있다**(8.3절). 공개 목록에 존재 공개 여부 필터가 없고, 비로그인 챌린지 API가 보상 `badgeId`를 그대로 보여 준다. 정의를 만드는 관리자 API가 아직 없어 실제 노출 사례는 확인하지 못했다. 히든 수집품을 등록하기 전에 막아야 한다.
5. **선행 작업 없이 바로 시작할 수 있는 작업이 5개다**(11.2절). 나머지도 슬롯 확장과 프론트엔드를 빼면 정책이 아니라 작업 순서만 남았다.

## 2. 조사 기준과 열린 PR

2026-12-15에 원격 `main`을 새로 clone해 읽었다. 이 문서의 코드 근거는 아래 커밋을 가리킨다. 열린 PR은 같은 날 18:05 KST에 다시 확인했다.

| 저장소 | `main` | 저장소 | `main` |
| --- | --- | --- | --- |
| ai-team | `cbe64f7` | social-service | `2fc0ca4` |
| reward-service | `ec76615` | web-bff | `798a4bb` |
| user-service | `80340a1` | platform-common | `c51cb9c` |
| challenge-service | `4b76fab` | notification-service | `08239c7` |
| activity-service | `d8ad8a8` (README·CI만) | infrastructure | `ee21a4b` |
| content-service | `46241c1` | ai-agent-service | `fae8dbc` |
| asset-service | `1b37bcc` (README·CI만) | community-service | `2d42cd2` (README·CI만) |

| PR | 상태 (조회 시점) | 이 설계와의 관계 |
| --- | --- | --- |
| reward-service [#10](https://github.com/Team-JEGL/reward-service/pull/10) `860383e` | 열림, CI 성공, 리뷰 기록 없음 | 칭호 이벤트 릴레이를 켠다. 같은 파일: `GrantTitle.kt`, `RewardOutboxRelay.kt`, `TitleGrantTest.kt`, `build.gradle.kts`, 칭호 이벤트 스키마. Flyway 파일은 없으므로 V9와 겹치지 않는다. 칭호를 건드리는 reward 작업은 #10 병합 뒤에 시작한다 |
| activity-service [#1](https://github.com/Team-JEGL/activity-service/pull/1) `626ea94` | Draft | 감상 기록 원본과 `activity.record.created.v1`을 만든다. 이 설계는 activity 파일을 바꾸지 않는다. 활동 기반 획득 조건은 #1 병합 뒤에 붙인다 |
| content-service [#8](https://github.com/Team-JEGL/content-service/pull/8) | **이미 병합됨**(`46241c1`) | 충돌 없음. social 내부 관계 조회의 fail-closed 구현을 참고 사례로 쓴다 |
| content-service [#9](https://github.com/Team-JEGL/content-service/pull/9) `89e787a` | 열림 | 후기 관계 조회의 시간 상한과 설정 검증이다. `preference` 파일만 바꾸며 이 설계는 content 파일을 바꾸지 않는다 |
| infrastructure [#22](https://github.com/Team-JEGL/infrastructure/pull/22) `2463d36` | 열림 | **같은 파일**: `config/kafka/topic-contracts.json`. 11.2절 A2와 병합 순서를 맞춘다 |
| ai-agent-service [#1](https://github.com/Team-JEGL/ai-agent-service/pull/1) `0676d38` | 열림 | Mock Provider만 있고 보상 정의 생성 기능은 없다. 겹치는 파일 없음 |
| ai-team [#79](https://github.com/Team-JEGL/ai-team/pull/79) `42dee8e` | 열림 | 사용량 문서 하나만 추가한다. 겹치는 파일 없음 |
| ai-team [#48](https://github.com/Team-JEGL/ai-team/pull/48) `90a8136` | Draft | Home 활동 위젯 요구사항이다. "나의 수집 목표" 위젯과 화면 영역이 겹친다. `PLATFORM_REQUIREMENTS.md`와 `ROADMAP.md`를 수정하므로 이 PR에서는 두 파일을 건드리지 않는다 |

user-service, challenge-service, social-service, web-bff, platform-common에는 열린 PR이 없었다.

## 3. 기존 확정 정책과의 충돌과 해소

조사 때 찾은 충돌 8건과 2026-12-15 사용자 결정이다. 질문 번호는 12절을 가리킨다.

| ID | 원문 | 기존 확정 정책 | 충돌 내용 | 해소 | 질문 |
| --- | --- | --- | --- | --- | --- |
| CF-1 | §1 플랫폼 명칭 "Ggyaal Platform" | D-V41-51: Common Platform 유지 | 명칭이 다르다 | Common Platform 유지를 다시 확인했다 | 없음 |
| CF-2 | §3 역할을 코드에서 고정하지 않음 | D-V41-33: Hero·테마·장식·발광·일러스트는 대표 배지 단독, 칭호는 `text_style_key`만. DB도 칭호의 `theme_key`, `ornament_key`를 NULL로 제한한다 (reward `V8__title_catalog_and_awards.sql:12-13`) | 칭호가 텍스트 외 효과를, 배지가 텍스트 효과를 제공할 수 있는지가 다르다 | **D-V41-52.** 자산별로 효과를 선언하고 같은 효과의 제공자는 하나만 고른다. 기본값은 지금과 같다. 기존 컬럼의 NULL 제약은 그대로 두고 새 구조에서 지원한다 | Q1 |
| CF-3 | §4 효과별 ON/OFF와 제공 배지 선택 | D-V41-37: 수동 테마 override는 만들지 않음 | 장착한 자산 안에서 고르는 것이 금지된 override에 해당하는지 정해지지 않았다 | **D-V41-53.** 장착 자산 안의 선택과 끄기는 허용한다. 자유로운 색상·테마 지정은 계속 금지한다 | Q2 |
| CF-4 | §4 첫 번째 슬롯이 전체 디자인을 결정하지 않음 | D-V41-34: `primarySlotIndex=0`, D-V41-33: 대표 배지 단독. 코드도 0번 슬롯에서 테마를 얻는다 (user `ProfileEquipment.kt:94-104`) | 대표 배지의 지위가 다르다 | **D-V41-52·54.** 0번 슬롯은 기본 제공자일 뿐이며 사용자가 효과마다 바꿀 수 있다. 슬롯은 1개를 유지한다 | Q1, Q3 |
| CF-5 | §4 "기존에 확정한 복합 방식의 슬롯 확장 정책" | D-V41-34·45: 1슬롯 고정, 추가 슬롯 수·해금 조건·비용은 Q-26·Q-36 미결 | ai-team 문서와 계약에서 "복합 방식"의 확정 기록을 찾지 못했다 | **D-V41-54.** 1슬롯을 유지한다. 확장 조건은 경제 정책과 함께 나중에 정한다 | Q3 |
| CF-6 | §2·§10 버전이 관리되는 Appearance Definition | D-V41-39: `appearance_version`은 캐시 무효화 전용, 테마 카탈로그는 정적 매니페스트이며 DB 테이블을 만들지 않음 | 효과 설정을 DB에 저장하고 버전 이력을 두는 것이 이 결정과 어디까지 양립하는지 확인이 필요했다 | **D-V41-55.** 색상·에셋 카탈로그는 정적 매니페스트, 수집품별 조합과 게시 이력은 DB다. `appearance_version`의 의미는 바꾸지 않는다 | Q4 |
| CF-7 | §7 디자인 효과만 비공개 | D-V41-36: **비공개 배지**는 타인 카드에서 배지와 테마 모두 Default | "배지는 공개, 효과는 비공개"인 배지와 히든 칭호를 타인 카드에 표시하는 규칙이 없었다 | **D-V41-56.** 타인에게는 배지만 보이고 비공개 효과는 기본 스타일로 표시한다. 히든 칭호는 숨긴다 **[2026-12-30 대체: D-V41-132]** | Q5 |
| CF-8 | §11 AI가 배지·칭호 생성 | D-V41-28·75: AI 허용 행동은 읽기·게시·댓글·팔로우와 검수 대상 스카우트 제안. D-V41-42: `badge:manage`는 사람 관리자 전용 | 보상 정의 초안 작성은 허용 행동에 없다 | **D-V41-62.** 지금은 허용하지 않는다. AI 경로를 만들지 않고 검증기만 준비한다 | Q11 |

기존 미결 정책의 현재 상태는 12.2절에 정리했다.

## 4. 요구사항별 현황

판정: **있음**(재사용), **확장**(기존 구조에 추가), **신규**, **보류**(정책상 보류 또는 프론트 게이트).

| 원문 | 요구 | 판정 | 담당 | 현재 상태와 근거 |
| --- | --- | --- | --- | --- |
| §1 | CDS → GDS | 있음(문서) | ai-team | [BRAND_MIGRATION](BRAND_MIGRATION.md) 완료. `reward-service.openapi.yaml:311`의 "최신 CDS 토큰" 설명과 `JdbcBadgeCatalog.kt:90`의 `cdsThemes` 이름은 남아 있다. 동작과 무관하므로 해당 파일을 고치는 PR에서 함께 정리한다 |
| §2 | 색상 계열 24종 | 있음 | reward | `JdbcBadgeCatalog.kt:89-117`에 하드코딩. 매니페스트로 옮긴다 |
| §2 | 테두리·발광·장식·일러스트·글꼴 키 | 확장 | reward | `V7__badge_appearance.sql`에 효과별 컬럼이 있다. 효과마다 컬럼을 늘리는 구조라 원문 §10과 맞지 않는다. 설정 구조로 옮긴다 |
| §2 | 그라디언트, 재질·패턴, 입자, 애니메이션, 경험치 바, 위젯 스타일 | 신규 | platform-common, reward | 스키마와 키 모두 없음 |
| §3 | 개별 자산이 지원 효과를 선언 | 신규 | reward | 없음. CF-2 |
| §4 | 배지 1슬롯 전시 | 있음 | user | `V7__badge_equipment_and_profile_columns.sql`, `PATCH /api/v1/profiles/me/equipment`(`ProfileEquipment.kt:549-567`) |
| §4 | 칭호 장착·해제 | 있음(소비 경로 없음) | user | 장착 API와 소유권 테이블은 있다. 그러나 `TitleAwardEventHandler`가 Kafka에 연결되지 않아(`TitleOwnership.kt:47-52`) 실제 지급된 칭호가 user-service에 도착하지 않는다. infrastructure 토픽 등록의 소비자도 비어 있다 (`topic-contracts.json` `title.award.events`) |
| §4 | 전시와 효과 분리, 효과별 ON/OFF | 신규 | user | 장착하면 테마가 항상 적용된다 (`ProfileEquipment.kt:94-104`). CF-3 |
| §4 | 다중 슬롯 | 보류 | user, asset | `badge_slot_count = 1`, `slot_index = 0` CHECK 제약(user V7). 1슬롯 유지(D-V41-54) |
| §4 | 소유권·전시 여부 검증 | 있음 | user | `findActiveAward`, 409 `USER_REPRESENTATIVE_BADGE_NOT_OWNED`, `USER_BADGE_SLOT_LIMIT_EXCEEDED` |
| §4 | 유효기간·효과 지원 여부 검증 | 신규 | user, reward | 효과 지원 정보가 없다. 유효기간은 당분간 두지 않는다(D-V41-60) |
| §4 | 해제·만료·회수 때 기본 스타일 복구 | 확장 | user | `deactivateAward`가 배지와 칭호 모두에 있으나 호출하는 이벤트가 없다(`BadgeOwnership.kt:290-345`). 순서 역전 결함이 있다(7.2절) |
| §5 | 꾸미기 모달, 실시간 미리보기 | 보류 | 프론트 | 프론트 게이트. 백엔드는 한 번에 저장하는 API를 제공한다 |
| §5 | 채널별 프로필 연동 | 확장 | user | 채널 프로필 조회는 글로벌 장착을 그대로 쓴다(`ChannelProfileModels.kt:207`). 채널별 장착은 `scoped-equipment-enabled=false`(D-V41-35) |
| §6 | 컬렉션 목록(획득 + 공개 미획득) | 확장 | reward | 정의 목록과 보유 목록이 따로 있다(`BadgeController`, `TitleController`). 합친 조회와 상세 조회가 없다 |
| §6 | 이름·설명·등급 | 확장 | reward | 이름(`names`)만 있다. **설명 필드가 없고**, 등급은 정의가 아니라 지급 행에만 있다(`V5`). 출시부터 배지 희귀도를 표시한다(D-V41-76) |
| §6·§7 | 히든 미획득 비노출 | 확장 | reward, challenge | 계약은 HIDDEN 제외와 404를 이미 정했다(`badge-service.openapi.yaml:23,80`). **구현에는 정의 수준의 공개 여부가 없다**(8.3절) |
| §7 | 공개 범위 3종 분리 | 신규 | reward | 지급 행에 `visibility` 2값만 있다 |
| §8 | 획득 조건 | 신규 | reward, challenge | `acquisition_rule` 개념이 없다. 실제 조건은 챌린지 정의의 `rewards[].badgeId`에만 있다(`Challenge.kt:50-60`) |
| §8 | 획득 목표 | 신규 | reward | 없음 |
| §8 | 진행률 | 확장 | challenge, reward | 누적형 챌린지의 `progress_current/target`은 있다. 완료형은 진행률이 없으므로 달성 여부로 표시한다. 시스템 진행을 넣는 Kafka 소비자는 아직 없다(P2-02) |
| §8 | 칭호 획득 조건 | 신규 | reward, challenge | 챌린지 보상 종류는 `EXPERIENCE`, `POINT`, `BADGE`뿐이다(`Challenge.kt:18`). 챌린지로 칭호를 얻는 경로가 없다 |
| §9 | 홈 수집 목표 위젯 | 보류(화면), 신규(API) | web-bff | web-bff에는 reward·challenge 중계가 없다(`RelayRoutes.kt:11-16`: SOCIAL, CONTENT만). 프로필 중계도 `equipment`, `appearance`, `appearanceMode`를 제거한다(`ProfileDownstream.kt` `PROFILE_FIELDS`) |
| §11 | AI 생성 연동 | 보류 | reward, ai-agent | 허용하지 않음(D-V41-62). 검증기 재사용만 준비한다 |
| §12 | 공통 계약, 미지원 효과 기본값 | 신규 | platform-common | 5절 |
| §12 | 모션 감소·오프스크린 정지 등 | 보류 | 프론트 | 계약에 강도 상한과 대체 스타일을 넣고, 동작은 클라이언트가 구현한다 |

### 4.1 재사용과 신규 개발 범위

- **그대로 재사용:** 지급 멱등성과 상한, outbox 릴레이, `awardId` 장착, `ETag`/`If-Match`, 프로필 행 잠금 순서, 공개 설정(`representativeBadge`), Problem Details, 커서 페이지.
- **확장:** 배지·칭호 정의, 장착 API, 공개 카드의 `appearance`, 챌린지 참여 조회, BFF 중계.
- **신규:** 효과 스키마와 GDS 매니페스트, Appearance Definition, 효과 설정, 공개 범위 3종, 획득 조건 참조, 획득 목표, 컬렉션 조회, 정의 변경 이벤트.

## 5. Appearance Definition 설계

### 5.1 원칙

1. DB에는 **논리 키와 범위가 제한된 숫자**만 저장한다. HEX, CSS, HTML, JS, SVG 본문, URL, Figma node ID는 저장하지 않는다(D-V41-39·40, 원문 §11).
2. 실제 색과 에셋은 GDS **정적 매니페스트**가 푼다. 장착 시점의 토큰 값을 고정하지 않고 최신 GDS를 따른다(D-V41-39).
3. 새 효과를 추가할 때 DDL은 필요 없다. 스키마와 매니페스트에만 추가한다.
4. 모르는 효과, 모르는 스키마 버전, 폐기된 키는 오류가 아니라 **그 효과만** 기본값으로 처리한다.

### 5.2 구성 요소

| 구성 요소 | 위치(제안) | 내용 |
| --- | --- | --- |
| 효과별 JSON Schema | `platform-common/common-contracts` | `appearance-effect/<effect>/<schemaVersion>.schema.json`. 발행한 버전은 수정하지 않는다 |
| GDS 매니페스트 | 같은 패키지 | 사용할 수 있는 색상 계열·톤·재질·패턴·에셋·글꼴·모션 키, 폐기 키, 텍스트 대비 검사 결과. 값 원본은 GDS다 |
| Appearance Definition | `reward_db` | 수집품이 제공하는 효과 조합 |
| 효과 설정 | `user_db` | 사용자가 어떤 장착 자산의 효과를 쓸지 선택한 결과 |

이름이 비슷한 세 버전을 구분한다.

| 이름 | 뜻 | 바뀌는 때 |
| --- | --- | --- |
| `schemaVersion` | 효과 하나의 설정 형식 | 스키마에 호환되지 않는 변경을 할 때 |
| `revision` | Appearance Definition의 심사·감사용 이력 번호 | 관리자가 새 디자인을 게시할 때 |
| `appearanceVersion` | 기존 필드. **캐시 무효화 전용 의미를 유지**한다 | 게시 `revision`이나 공개 정책이 바뀔 때 증가 |

장착은 `revision`을 고정하지 않는다. 사용자는 항상 현재 게시본을 본다. 이것은 D-V41-39(최신 GDS 토큰 추적)에서 유도한 **설계 원칙**이며, D-V41-55로 사용자가 확정한 내용은 아니다. 장착 시점 버전을 고정하는 방식은 D-V41-39를 정할 때 선택하지 않은 안이다.

### 5.3 효과 유형 초안

`effectType`과 `targetType`은 문자열 키다. DB는 형식만 검사하고, 허용 값은 매니페스트가 정한다.

| `effectType` | 주요 `targetType` | `configuration` v1 | 기본값 (미지원·OFF·자격 상실) |
| --- | --- | --- | --- |
| `COLOR_FAMILY` | `PROFILE`, `WIDGET` | `family` | `default` 계열 |
| `BACKGROUND` | `HERO`, `CARD` | `paint`, `materialKey?`, `patternKey?` | 기본 표면색 |
| `BORDER` | `HERO`, `CARD`, `AVATAR` | `shapeKey`, `widthStep`(0~4), `paint` | GDS 기본 테두리 |
| `ILLUSTRATION` | `HERO` | `assetKey`, `layer`(`BACK`·`FRONT`), `anchor` | 없음 |
| `ORNAMENT` | `HERO`, `AVATAR` | `ornamentKey` | 없음 |
| `GLOW` | `HERO`, `AVATAR` | `styleKey`(발광·그림자·후광), `color`, `intensityStep`(0~3) | 없음 |
| `PARTICLE` | `HERO` | `presetKey`, `densityStep`(0~3), `fallback` | 없음 |
| `MOTION` | `HERO`, `CARD` | `presetKey`, `fallback` | 정지 상태 |
| `TEXT_STYLE` | `NICKNAME`, `TITLE_TEXT` | `fontKey?`, `color?`, `textEffectKey?` | 기본 글꼴과 본문색 |
| `XP_BAR` | `PROFILE` | `styleKey`, `paint` | 기본 경험치 바 |
| `WIDGET_STYLE` | `WIDGET` | `styleKey` | 기본 위젯 |

**그라디언트는 독립 효과가 아니라 `paint` 값**이다. 배경, 테두리, 경험치 바가 같은 정의를 공유하고, 정지점마다 다른 색상 계열을 쓸 수 있다.

```json
{
  "effectType": "BACKGROUND",
  "targetType": "HERO",
  "schemaVersion": 1,
  "configuration": {
    "paint": {
      "kind": "LINEAR_GRADIENT",
      "angleDeg": 135,
      "stops": [
        { "color": { "family": "emerald", "tone": "primary" }, "positionPct": 0, "opacityPct": 100 },
        { "color": { "family": "sky", "tone": "accent" }, "positionPct": 100, "opacityPct": 80 }
      ]
    },
    "patternKey": "cloud-soft"
  }
}
```

- `paint.kind`: `SOLID`, `LINEAR_GRADIENT`, `RADIAL_GRADIENT`. 정지점은 2~5개이고 `positionPct`는 오름차순이다.
- `angleDeg`는 0~359, `opacityPct`는 0~100의 정수다.
- `tone`은 `primary`, `secondary`, `accent`에서 시작한다. 예시의 `cloud-soft`는 형식을 보이기 위한 가상의 키다. 실제 패턴·에셋 키는 GDS에 등록된 뒤 매니페스트에 넣는다.
- 모든 객체는 `additionalProperties: false`다. 문자열은 enum이거나 `^[a-z][a-z0-9_-]{0,63}$`이며, 칭호의 `text_style_key`처럼 HEX로 읽히는 값은 거부한다(reward `V8:8-11`).
- `PARTICLE`과 `MOTION`은 `fallback`이 필수다. 모션 감소 설정이나 저사양 환경에서 대신 보여 줄 정지 스타일을 가리킨다.

기존 컬럼은 다음과 같이 대응한다: `theme_key` → `COLOR_FAMILY`, `glow_style_key` → `GLOW`, `ornament_key` → `ORNAMENT`, `hero_art_key` → `ILLUSTRATION`, `border_style_key` → `BORDER`, `typography_key` → `TEXT_STYLE`(Hero 글꼴), 칭호 `text_style_key` → `TEXT_STYLE`(`TITLE_TEXT`). `icon_asset_ref`는 배지 자체의 그림이므로 효과로 옮기지 않는다. 배지의 `typography_key`가 어느 텍스트에 적용되는지는 문서마다 명확하지 않아, 이관 때 대상을 확인한다.

에셋: asset-service는 빈 저장소라 관리자 에셋 등록소가 없다. 1차에는 **매니페스트에 등록된 정적 에셋 키만** 쓴다. 관리자 업로드는 D-V41-40의 파일 규칙(5MB, 형식 검사)을 따라 별도 작업으로 둔다.

### 5.4 검증 위치

| 단계 | 서비스 | 검증 | 실패 시 |
| --- | --- | --- | --- |
| 1. 계약 CI | platform-common | 스키마 유효성, 매니페스트 키 중복, 폐기 키의 대체값, Light·Dark 텍스트 대비 4.5:1 | 빌드 실패 |
| 2. 정의 저장 | reward | JSON Schema, 매니페스트 키 존재, 같은 효과·대상 중복. 배지와 칭호는 같은 효과 목록을 쓸 수 있다(D-V41-52) | 422 |
| 3. 정의 게시 | reward | 2번을 다시 검증하고 관리자 승인 상태와 효과 조합(`fallback` 포함)을 확인 | 409 또는 422 |
| 4. 사용자 저장 | user | 소유·전시·효과 지원·슬롯 번호(6.3절) | 409 |
| 5. 조회 | reward, user | 폐기·미지 키를 기본값으로 치환, 공개 범위 필터 | 해당 효과만 기본값 |
| 6. 렌더링 | Web, Project-B | 모르는 `effectType`·`schemaVersion` 무시, 모션 설정 적용, 최종 대비 확인 | 해당 효과만 기본값 |

여러 배지의 배경과 글자색을 섞으면 정의 하나만으로는 대비를 보장할 수 없다. 그래서 텍스트 색은 배경 위에서 안전한 기본 톤으로 되돌아갈 수 있어야 하며, 이 규칙을 공통 계약에 둔다.

## 6. 데이터 소유권과 이벤트

### 6.1 소유권

| 데이터 | 쓰기 원본 | 근거 |
| --- | --- | --- |
| 색상·효과·에셋 키, 효과 스키마 | GDS 매니페스트(platform-common 배포) | D-V41-39 |
| 배지·칭호 정의, Appearance Definition, 공개 범위 3종 | reward | ADR 041, Q-01 |
| 지급 이력과 소유권 원본(회수 상태 포함) | reward | 같음 |
| 장착, 효과 설정 | user | D-V41-34~36 |
| 소유권·효과 지원 조회 모델 | user(사본) | D-C24. 이름·조건·효과 설정값은 복사하지 않는다 |
| 슬롯 해금 권한 | asset(Entitlement) | D-V41-34·54. 미구현. 1슬롯에서는 쓰지 않는다 |
| 획득 조건의 설명과 참조 | reward | 정의에 속한다 |
| 챌린지 조건, 참여, 진행 | challenge | SERVICE_OWNERSHIP §1 |
| 활동 기록 | activity | D-V41-30 |
| 타인에 대한 컬렉션 공개 설정 | user (제안) | D-V41-64. 기존 프로필 공개 설정과 같은 곳 |
| 획득 목표 | **reward (제안)** | 아래 설명 |
| 화면 조합 | web-bff | 원본을 저장하지 않는다 |

**획득 목표를 reward에 두는 이유.** 등록 조건(존재·조건 공개, 미보유)과 완료 조건(지급)이 모두 reward 데이터다. 같은 DB 트랜잭션에서 검사하고 완료하면 이벤트 유실로 목표가 어긋날 일이 없다. user-service에 두면 공개 정책과 획득 조건까지 복사해야 한다.

### 6.2 이벤트

| 이벤트 | 상태 | 토픽·키 | 생산 → 소비 | 용도 |
| --- | --- | --- | --- | --- |
| `badge.award.granted.v1` | 있음, 변경 없음 | `badge.award.events`, `awardId` | reward → user, notification | 소유권. 봉투 `source=/badge-service` 유지(D-V3-10) |
| `title.award.granted.v1` | reward #10 대기 | `title.award.events`, `awardId` | reward → user | 소유권 |
| `badge.award.revoked.v1` | 예약됨. 정책 확정(D-V41-59), **계약 승격 필요** | `badge.award.events`, `awardId` | reward → user | 회수 |
| `title.award.revoked.v1` | 제안. 정책 확정(D-V41-59), **계약 필요** | `title.award.events`, `awardId` | reward → user | 회수 |
| `reward.collectible.definition-changed.v1` | 신규 제안 | `reward.collectible.events`, 수집품 ID | reward → user, challenge | 공개 범위, 상태, 지원 효과 변경 |

`reward.collectible.definition-changed.v1`의 `data` 초안:

| 필드 | 형식 |
| --- | --- |
| `collectibleKind` | `BADGE`, `TITLE` |
| `collectibleId` | UUIDv7. 레코드 키, `partitionkey`와 같다 |
| `version` | 수집품별로 1씩 증가. 낮거나 같은 버전은 버린다(E1-D09) |
| `status` | `ACTIVE`, `INACTIVE` |
| `existenceDisclosure`, `acquisitionDisclosure`, `effectDisclosure` | 8절 |
| `effects` | `[{effectType, targetType}]`. 설정값과 에셋 키는 넣지 않는다 |
| `changedAt` | UTC |

만료 이벤트는 만들지 않는다. 배지와 칭호는 당분간 모두 영구다(D-V41-60).

`version` 비교는 중복과 순서 역전만 막는다. 이벤트가 늦거나 사라진 것은 알 수 없으므로, 소비자는 이 이벤트만 믿고 타인에게 공개하지 않는다. 공개 제한의 적용 순서와 사본 검증은 8.4절을 따른다.

봉투 1.5.0은 `reward.*` 타입과 `/reward-service` 출처를 이미 허용하므로 platform-common 봉투를 바꿀 필요가 없다. 히든 수집품의 ID가 내부 토픽에 실리지만 이름과 조건은 싣지 않는다. 소비자는 이 내용을 외부 응답, 알림, 오류 메시지에 쓰지 않는다.

같은 토픽에 새 타입을 추가해도 기존 소비자는 안전하다. user-service(`BadgeOwnership.kt:76`)와 notification-service(`WebNotificationEvents.kt` `consume`)는 모르는 타입을 무시한다.

### 6.3 효과 설정 저장

원문 §10의 `Profile Appearance Setting` 후보를 다음과 같이 조정한다.

| 원문 후보 | 제안 | 이유 |
| --- | --- | --- |
| `profile_id` | `equipment_id` | 장착은 이미 `(user_id, scope_kind)` 단위다. 채널별 확장(D-V41-35)도 같은 키로 처리한다 |
| `source_type`, `source_id` | `source_kind`(`BADGE`·`TITLE`), `source_award_id` | D-V41-36: 정의 ID가 아니라 `awardId`를 참조한다 |
| `enabled` | `mode`(`AUTO`·`SOURCE`·`OFF`) | "기본 동작"과 "명시적 선택"을 구분해야 기존 사용자의 화면이 유지된다 |
| `priority` | 두지 않음 | 효과마다 제공자는 하나다. 프리셋은 나중에 별도 테이블로 추가한다 |

- 행이 없으면 `AUTO`다. 현행처럼 글자 스타일은 장착 칭호, 나머지는 0번 슬롯 배지가 제공한다. 효과 설정을 배포해도 기존 사용자의 화면은 바뀌지 않는다.
- `AUTO`는 빈 효과를 다른 자산으로 채우지 않는다. 배지에 테두리가 없다고 칭호의 테두리를 자동으로 쓰지 않는다. 쓰려면 사용자가 고른다.
- 기본 제공자가 아닌 장착 자산을 고르면 `SOURCE`로 저장한다. 1슬롯에서도 배지와 칭호 사이에서 고를 수 있다.
- 끄면 `OFF`로 저장한다. 다른 배지로 바꿔도 끈 효과는 꺼진 채로 남는다.
- 기본 키가 `(equipment_id, effect_type, target_type)`이므로 효과와 적용 대상마다 제공자는 하나다(D-V41-52).
- 요청은 장착 자산과 `mode`만 받는다. 색상·테마·에셋 키를 직접 지정하는 필드는 두지 않는다(D-V41-53).

저장할 때의 검사 순서는 다음과 같다. 프로필 행을 먼저 잠그는 기존 순서를 지킨다.

1. `If-Match`가 있으면 확인한다(412).
2. 장착 변경을 먼저 적용한다. 같은 요청에서 새로 장착한 배지도 효과 제공자로 고를 수 있다.
3. `source_award_id`가 본인 소유이고 `ACTIVE`인지 확인한다.
4. 그 지급이 **같은 장착 범위에 전시** 중인지 확인한다. 배지는 현재 0번 슬롯만 허용한다.
5. 정의가 해당 `effectType`과 `targetType`을 지원하는지 확인한다. 배지인지 칭호인지로 제한하지 않는다.

3번에서 없는 지급, 남의 지급, 회수된 지급은 모두 같은 409(`USER_APPEARANCE_SOURCE_NOT_ELIGIBLE`)를 반환한다.

- **본인이 보유한 `ACTIVE` 지급이면 수집품이 히든이거나 효과가 비공개여도 선택할 수 있다.** 공개 범위는 저장을 거부하는 이유가 아니다. 4번과 5번은 다른 자산과 똑같이 적용한다. 타인에게 보일 때만 8절에 따라 숨기거나 기본 스타일로 바꾼다.
- **미보유자에게는 존재를 드러내지 않는다.** 소유 검사가 4번과 5번보다 먼저이므로, 남의 히든 지급을 보내도 없는 `awardId`와 상태 코드, `code`, 본문이 같다. 전시 여부나 효과 지원 여부에 따른 오류는 본인이 보유한 지급에만 나온다.

정의 조회 모델이 아직 도착하지 않았으면 5번은 거부하고, 조회 화면은 기본 스타일을 쓴다.

## 7. 자격 상실과 기본 스타일 복구

### 7.1 정상 흐름

| 원인 | 처리 |
| --- | --- |
| 사용자가 장착 해제 | 배지와 칭호 모두 같은 트랜잭션에서 그 `awardId`를 참조하는 `SOURCE` 설정을 `OFF`로 바꾼다. `AUTO`는 제공자가 없어져 기본값이 된다 |
| 다른 배지나 칭호로 교체 | 같은 트랜잭션에서 이전 배지·칭호의 `awardId`를 참조하는 `SOURCE` 설정만 `OFF`로 바꾼다. 새 자산으로 자동 이전하지 않는다. 교체하지 않은 자산의 설정은 그대로 둔다 |
| 회수·비활성 | 소유권 상태 변경, 슬롯 비우기, 설정 정리, `version`·`revision` 증가, `user.profile.updated.v1` outbox 기록을 한 트랜잭션으로 처리한다. `deactivateAward`를 확장한다. 회수는 7.3절을 따른다 |
| 만료 | 당분간 발생하지 않는다(D-V41-60). 컬럼과 이벤트를 만들지 않는다. 나중에 도입하면 D-V41-36의 자동 해제 규칙을 적용한다 |
| 정의에서 효과 제거·폐기 | 설정은 남기고 조회 때 기본값으로 처리한다. 저장할 때는 거부한다 |
| 슬롯 권한 상실 | 1슬롯에서는 발생하지 않는다(D-V41-54). 어떤 배지를 남길지 정하기 전에는 다중 슬롯을 열지 않는다 |

복구 결과는 항상 **그 효과의 기본 스타일**이다. 다른 배지의 효과로 조용히 바꾸지 않는다.

### 7.2 이벤트 유실, 중복, 순서 역전

| 상황 | 현재 | 설계 |
| --- | --- | --- |
| 중복 수신 | `profile_badge_inbox`, `profile_title_inbox`로 제거 | 유지 |
| **회수가 지급보다 먼저 처리됨** | `deactivateAward`는 모르는 `awardId`면 `false`만 반환한다(`BadgeOwnership.kt:308`). 뒤늦은 지급이 `ACTIVE`로 저장되어 **회수된 배지가 되살아난다** | 지급이 없을 때 tombstone을 남긴다. 지급 처리 때 tombstone을 확인해 종료 상태로 저장한다 |
| 종료 상태 뒤 지급 재수신 | `on conflict do nothing`이라 안전 | 유지하고 회귀 테스트를 추가한다 |
| 지급 이벤트가 DLT로 이동 | 배지는 전용 DLT가 있다. 칭호 DLT는 없다(`ProfileKafka.kt:27-30`) | 칭호 DLT를 추가한다. 재처리해도 tombstone 때문에 안전하다 |
| 지급·회수 이벤트 유실 | 감지 수단 없음 | 장착 중인 `awardId`를 주기적으로 reward 내부 API와 대조한다 |
| 지급 대조 API 장애 | — | 마지막 **소유·장착 상태**를 유지하고 경보를 낸다. 일시 장애로 모든 프로필을 초기화하지 않는다. 공개 여부에는 이 규칙을 쓰지 않고 8.4절을 적용한다 |
| 정의 변경 이벤트 역전 | — | `version`이 더 클 때만 적용한다 |
| 정의 변경 이벤트 지연·유실 | — | `version`으로는 알 수 없다. 공개 사본에 유효 시간을 두고 reward에서 계속 확인한다. 확인하지 못하면 타인에게 숨긴다(8.4절) |
| 사용자 저장과 회수 동시 발생 | 프로필 행 잠금으로 직렬화 | 같은 잠금 순서를 유지한다. 저장이 먼저면 회수가 정리하고, 회수가 먼저면 저장이 409로 끝난다 |

같은 `awardId`의 지급과 회수는 같은 토픽·파티션 키를 쓰므로 보통은 순서가 유지된다. 위 역전은 주로 DLT 이동 뒤에 생긴다.

### 7.3 회수

D-V41-59에 따른다. 회수는 배지·칭호 지급에만 적용하며 XP·포인트 원장은 건드리지 않는다.

- 사람 관리자가 근거 ID(제재·판결 등)를 반드시 넣어 실행한다. 근거가 없으면 거부하고, 실행 내용을 감사 기록에 남긴다.
- 지급 행은 지우지 않는다. 상태, 회수 시각, 근거 ID를 추가한다.
- 본인 컬렉션에는 "회수됨"으로 남는다. 근거 ID는 응답에 넣지 않는다. 타인에게는 보유로 표시하지 않는다.
- 회수된 지급은 장착하거나 효과 제공자로 고를 수 없다. 장착 중이면 7.1절에 따라 해제된다.
- 이미 완료된 획득 목표는 `COMPLETED`로 유지한다.
- **정하지 않은 것:** 회수된 수집품을 다시 얻을 수 있는지, 다시 목표로 등록할 수 있는지, 기존 지급 횟수 상한에 어떻게 셈할지. R1 계약에서 사용자에게 확인한다. 그 전에는 재지급과 재등록을 허용하지 않는다.

## 8. 공개 범위

### 8.1 세 축과 불변식

| 축 | 값 | 뜻 |
| --- | --- | --- |
| `existenceDisclosure` | `PUBLIC`, `HIDDEN` | 획득 전 존재를 알리는지. 기존 계약의 배지 `visibility` 값과 같다 |
| `acquisitionDisclosure` | `PUBLIC`, `PRIVATE` | 획득 조건을 알리는지 |
| `effectDisclosure` | `PUBLIC`, `PRIVATE` | 획득 전 디자인 효과를 알리는지 |

이 값은 관리자가 정하는 수집품 정책이다. 사용자가 정하는 프로필 공개 설정(`PUBLIC`·`FOLLOWERS`·`PRIVATE`, Q-04)과 다르며, 타인 카드에는 **둘 다 허용해야** 표시한다.

1. 존재가 `HIDDEN`이고 열람자가 보유하지 않았으면 나머지 두 축의 값과 관계없이 아무것도 노출하지 않는다.
2. 값을 확인할 수 없으면 비공개로 처리한다. 다른 서비스가 가진 `PUBLIC` 사본도 유효 시간 안에 확인하지 못했으면 여기에 해당한다(8.4절).
3. 검사는 데이터를 소유한 서비스가 한다. BFF나 화면에서 숨기는 것으로 대신하지 않는다(V4.1 §5).
4. 정의의 현재 값과 지급 당시 값(`badge_award.visibility`)이 다르면 타인에게는 더 제한적인 쪽을 적용한다.

### 8.2 응답 규칙

| 열람자와 상태 | 목록·집계 | 상세 | 조건 | 효과·미리보기 | 목표 등록 |
| --- | --- | --- | --- | --- | --- |
| 미보유, 존재 `HIDDEN` | 제외 | 404 | 없음 | 없음 | 404 |
| 미보유, 존재 `PUBLIC` | 포함(`owned: false`) | 200 | 조건 `PUBLIC`일 때만 | 효과 `PUBLIC`일 때만 | 조건 `PUBLIC`이면 가능, 아니면 409 |
| 본인 보유(히든 포함) | 포함 | 200 | 조건 `PUBLIC`일 때만 | 전체. 장착하면 효과도 선택할 수 있다(6.3절) | 409(이미 보유) |
| 타인이 보유한 카드, 존재 `HIDDEN` | — | 404 | 없음 | 배지·테마 모두 기본값(D-V41-36) | 404 |
| 본인, 회수됨 | 포함(`회수됨` 표시) | 200 | 조건 `PUBLIC`일 때만 | 효과 `PUBLIC`일 때만(제안) | 7.3절 |
| 타인이 장착한 칭호, 존재 `HIDDEN` | — | 404 | 없음 | 칭호와 글자 스타일 모두 숨김(D-V41-56) | 404 |
| 타인이 보유한 카드, 효과 `PRIVATE` | — | 위 "미보유" 행 적용 | 같음 | 배지·칭호 이름은 보이고 비공개 효과만 기본 스타일(D-V41-56) | 같음 |
| 타인의 컬렉션 | 소유자가 공개를 허용했을 때만. 기본은 본인만(D-V41-64). `HIDDEN`은 항상 제외 | 위 "미보유" 행 적용 | 같음 | 같음 | 같음 |
| 관리자(`badge:manage`) | 관리자 전용 API에서만 전체 조회 | 같음 | 같음 | 같음 | — |

- 404는 존재하지 않는 ID와 상태 코드, `code`, 본문 구조가 모두 같아야 한다.
- 비공개 축은 `acquisition: { "disclosure": "PRIVATE" }`처럼 상태만 알린다. 조건 종류, 개수, 관련 챌린지, 효과 유형 목록은 보내지 않는다. 효과가 없는 수집품도 `PRIVATE`이면 같은 응답이다.
- 총개수는 **열람자가 볼 수 있는 것만** 센다. "숨겨진 배지 3개"처럼 차이를 보여 주는 값을 만들지 않는다.
- 타인의 컬렉션이 비공개이면 개수도 알리지 않는다. 히든 수집품이 빠졌다는 사실도 드러내지 않는다. 공개 설정이나 관계를 확인할 수 없으면 숨긴다.
- 비로그인 정의 목록은 기존 결정대로 유지하고 공개 수집품만 담는다.

### 8.3 경로별 누출 점검

| 경로 | 현재 위험 | 조치 |
| --- | --- | --- |
| `GET /api/v1/badges`, `/titles` | **있음.** 조건이 `status = 'ACTIVE'`뿐이다(`JdbcBadgeCatalog.kt:20-24`, `JdbcTitleCatalog.kt:20-24`). 정의에 공개 여부가 없어 히든 배지도 활성화하면 비로그인에게 보인다 | 존재 공개 조건 추가 |
| 목록 커서 | **있음(칭호).** `titleId`가 정의에 있기만 하면 INACTIVE여도 커서로 인정한다(`JdbcTitleCatalog.kt:28`). 없는 ID는 400이므로 응답 차이로 존재를 확인할 수 있다 | 커서의 존재 여부를 검사하지 않고 형식만 검사한 뒤 그 값 이후를 조회한다 |
| `GET /api/v1/challenges`, `/challenges/{id}` | **있음.** 비로그인 API가 `rewards[].badgeId`를 그대로 반환한다(`ChallengeHttp.kt` `challengeJson`, `Security.kt:81-82`). 히든 배지의 존재는 물론, **존재는 공개지만 조건이 비공개인 배지의 조건**까지 드러난다 | 존재가 `HIDDEN`이거나 조건이 `PRIVATE`이면 해당 보상을 응답에서 뺀다. 정책을 모르거나 사본의 유효 시간이 지났으면 뺀다(8.4절) |
| 챌린지 완료 배지 지급 | **있음.** 지급의 공개 여부를 항상 `PUBLIC`으로 저장한다(`GrantBadge.kt:61`). 히든 배지를 챌린지로 얻으면 타인 카드에 보인다 | 정의의 `existenceDisclosure`를 복사한다 |
| 타인 카드의 칭호 | **있음.** 칭호에는 공개 여부가 없고 장착 칭호를 항상 반환한다(`ProfileEquipment.kt:81-83`은 배지만 거른다) | 칭호도 정의의 공개 여부로 거른다. 배지도 지급 당시 값뿐 아니라 정의의 현재 값으로 거른다(8.1절 4번, 8.4절) |
| 타인 카드의 슬롯 번호 | 1슬롯은 안전. 다중 슬롯에서는 빠진 번호로 숨긴 배지를 추측할 수 있다 | 타인 응답에서는 보이는 배지만 순서대로 다시 번호를 매기고 슬롯 수를 빼거나 보이는 개수로 맞춘다 |
| 상세 404 | 구현 없음 | 조회 조건에 공개 여부를 넣어 "없음"과 같은 코드 경로를 쓴다 |
| 컬렉션 집계 | 구현 없음. `badgeCount`는 본인 응답에만 있다 | 8.2절의 총개수 규칙 |
| 검색 | 수집품 검색 없음. content 검색 대상도 아님 | 추가할 때 reward의 같은 조건을 재사용한다. 검색어 자동완성도 같다 |
| 목표 등록 | 구현 없음 | 존재 검사를 가장 먼저 한다. 히든은 409가 아니라 404 |
| 장착 API | 안전. 미보유와 없는 ID가 같은 409 | 효과 설정도 소유 검사를 먼저 해 같은 409를 쓴다. 본인이 보유한 히든 자산은 허용한다(6.3절) |
| 미리보기 | 구현 없음 | 별도 저장 없이 상세 응답의 공개 효과로 클라이언트가 그린다. 비공개 효과는 응답에 없다. 여러 ID를 한 번에 조회할 때 볼 수 없는 ID는 이유 없이 뺀다 |
| 알림 | 안전. 수신자가 획득한 본인이고 `badgeId`만 담는다 | 타인 대상 피드·공유를 만들 때는 공개 여부를 다시 확인한다 |
| Kafka·DLT·로그 | 내부 전용. 히든 ID는 포함될 수 있다 | 이름과 조건은 싣지 않는다. 외부 연동, AI 컨텍스트, 통계로 내보내지 않는다 |
| 캐시 | 프로필 응답은 `no-store` | 컬렉션은 열람자별 응답이므로 `private, no-store`. 공개 목록을 캐시하면 공개 범위 변경 때 무효화한다. user와 challenge의 응답을 캐시하면 사본의 남은 유효 시간을 넘기지 않는다 |

### 8.4 공개 제한 전환과 사본 검증

user와 challenge는 reward의 공개 범위를 사본으로 가진다. `PUBLIC` → `HIDDEN`·`PRIVATE` 전환이나 비활성화 이벤트가 늦거나 사라져도 이전 `PUBLIC` 값을 계속 쓰지 않도록, **공개는 최근에 확인한 동안만 허용**한다. 아래 시간은 설계 제안값이며 설정으로 관리한다.

**사본 검증**

1. reward는 개별 정의의 `version`과 별도로 공개 목록 전체의 변경 버전을 관리한다. **공개 목록 응답 내용이 달라질 때만** 정의 변경과 같은 트랜잭션에서 버전 단일 행을 잠그고 값을 1 올린다. 공개에서 히든으로 바뀌면 목록에서 빠지므로 올리지만, 히든 상태로만 생성·수정·삭제하면 올리지 않는다. 커밋 순서와 발급 순서가 다를 수 있는 DB 시퀀스는 쓰지 않는다. 버전과 목록은 캐시·지연 복제본을 거치지 않고 원본 DB의 커밋된 값으로 응답한다.
2. user와 challenge는 각각 20초마다 먼저 `GET /api/v1/collectibles/public-version`으로 변경 버전을 확인한다. 서비스별로 모든 인스턴스를 통틀어 한 작업만 실행한다. 첫 요청 직전의 소비자 DB 시각을 `verified_at` 후보로 잡는다. 마지막으로 완전히 검증한 목록과 버전이 같으면 전체를 읽지 않고 해당 결과의 유효 시간만 갱신한다.
3. 초기화 때나 버전이 달라졌을 때만 공개 목록(`GET /api/v1/badges`, `/titles`)을 끝까지 읽는다. `ACTIVE`이고 존재가 `PUBLIC`인 항목의 조건·효과 공개 상태(`disclosure`)를 확인한다. 순회 전후 버전이 같을 때만 목록에서 빠진 항목을 숨기고 축별 결과·변경 버전·`verified_at`을 원자적으로 교체한다.
4. 첫 요청부터 최종 확인까지 순회 상한은 한 주기(제안 20초)다. 버전 불일치·조회 실패·시간 초과 시 부분 결과와 뒤늦은 응답을 버린다. 이전 확인 시각은 갱신하지 않으며 60초가 되면 숨긴다.
5. 응답을 내보내기 직전에 **이벤트 사본과 확인 결과가 모두 해당 축에서 `PUBLIC`이고 확인 후 60초 미만**인지 검사한다. 존재가 비공개이면 전체를 숨긴다. 이벤트만으로 확인 시각을 연장하지 않는다. 응답 캐시도 이 검사를 우회하지 않는다.
6. 확인과 만료 판정에는 같은 서비스의 동기화된 DB 시계를 사용하고 작업 제한 시간은 단조 시계로 잰다. 시계 역행이나 동기화 이상으로 경과 시간을 신뢰할 수 없으면 기존 확인을 무효화하고 정상 시계에서 재검증할 때까지 숨긴다.

본인 화면과 본인의 장착·효과 선택에는 이 유효 시간을 적용하지 않는다. reward 장애가 60초를 넘으면 타인 카드의 배지·칭호와 챌린지의 배지 보상 표시가 일시적으로 사라진다. 소유와 장착은 바뀌지 않으며, 확인이 다시 성공하면 자동으로 돌아온다.

**공개 제한의 적용 순서**

1. reward가 한 트랜잭션에서 정의를 제한 상태로 바꾸고, `version`을 올리고, 이벤트를 outbox에 기록한다. 커밋 직후부터 reward의 모든 응답에 적용한다.
2. user와 challenge는 이벤트를 받으면 바로 숨긴다.
3. 이벤트가 오지 않아도 다음 확인에서 숨긴다. 확인까지 실패하면 유효 시간이 끝날 때 숨긴다. 커밋 전에 시작한 확인만 `PUBLIC`을 받을 수 있으므로 **커밋 후 60초가 서버 응답 시점 기준 노출의 상한**이다.
4. 관리자 화면에는 커밋부터 60초와 여유 시간이 지날 때까지 "전파 중"으로 표시하고, 그 뒤에 "적용 완료"로 바꾼다. 완료 전에는 모든 서비스에서 숨겨졌다고 안내하지 않는다.

공개 범위를 넓힐 때는 이벤트와 확인이 모두 도착한 뒤에 보인다. 늦어도 숨겨질 뿐이므로 별도 대기 절차는 두지 않는다.

**유실 복구**

- 사본과 확인 결과가 60초 넘게 다르거나 확인이 계속 실패하면 경보를 낸다. 사본이 없는 공개 수집품도 포함한다.
- 이벤트가 DLT에 있으면 재처리한다. 없으면 reward가 **현재 정의를 현재 `version` 그대로, 새 이벤트 ID로** 다시 발행한다. 유실한 소비자의 `version`은 더 낮으므로 적용되고, 정상 소비자는 무시한다.
- 경보가 없어도 하루에 한 번 전체 정의를 다시 발행한다. 목록 확인만으로는 공개 사본을 새로 만들거나 공개로 바꾸지 않는다.

확인에 쓰는 API는 비로그인 공개 API이므로 새 scope가 필요 없다. 전용 내부 API로 바꾸려면 새 scope 승인을 따로 받는다. D-V41-63의 `reward.award.internal:read`는 이 용도로 쓰지 않는다.

## 9. 획득 조건과 목표

### 9.1 획득 조건

reward의 `acquisition_rule`은 지급을 실행하지 않는다. 화면 설명과 진행률 계산이 참조할 **연결 정보**다. 실제 조건은 계속 해당 서비스가 소유한다.

| `kind` | 참조 | 진행률 원본 | 표현 | 현재 가능 여부 |
| --- | --- | --- | --- | --- |
| `CHALLENGE_COMPLETION` | `challengeId` | challenge 참여 | 누적형은 `NUMERIC`, 완료형은 `BINARY` | 배지만 가능. 칭호는 보상 종류 추가와 완료 이벤트 새 버전이 필요 |
| `LEVEL_REACHED` | 레벨 | reward | `NUMERIC` | `LEVEL_INCREASE` 출처는 예약돼 있으나 레벨 보상 지급 코드는 없다 |
| `ACTIVITY_COUNT` | 활동 조건 | activity | `NUMERIC` | activity #1 이후. 별도 계약 필요 |
| `MANUAL` | 없음 | 없음 | `NOT_TRACKABLE` | 관리자 지급. 조건 설명만 표시 |

배지 하나를 여러 챌린지에서 줄 수 있으므로 한 수집품에 조건을 여러 개 둘 수 있고, 하나만 충족해도 된다. 챌린지를 게시할 때 보상 배지와 조건 연결이 맞는지 관리 화면에서 경고할 수 있도록 대조 조회를 둔다.

### 9.2 목표 상태

`ACTIVE` → `COMPLETED` 또는 `CANCELLED`. 공개 정책이 바뀌어도 저장 상태는 유지하고, **조회할 때마다** 노출 여부를 다시 계산한다(D-V41-57).

| 바뀐 공개 범위 | 목표 목록·개수 | 조건·진행률 | 다시 공개되면 |
| --- | --- | --- | --- |
| 조건 비공개 | 유지 | 숨김 | 다시 표시 |
| 존재 히든 | 제외 | 숨김 | 목록과 개수에 복구 |

복구 때문에 5개를 넘으면 기존 목표는 모두 유지하고 새 등록만 막는다(제안). 전환을 알리는 알림은 보내지 않는다.

- **등록 잠금:** 먼저 **사용자 단위** advisory lock(`collection-goal:{userId}`)을 잡고, 이어서 지급과 같은 사용자·수집품 lock을 잡는다. 앞의 것은 서로 다른 수집품을 동시에 등록할 때 5개 상한을 지키고, 뒤의 것은 등록과 지급을 직렬화한다. 개수는 잠금을 얻은 뒤 별도 쿼리로 세고, 잠금은 커밋까지 유지한다. 지급 트랜잭션은 `ACTIVE` 목표를 늘리지 않으므로 사용자 단위 lock을 잡지 않는다. 등록이 이 순서를 지키면 지급과 교착하지 않는다.
- **등록 검사:** 존재 공개 → 미보유 → 조건 공개 → 개수 제한(5개, 설정값, D-V41-58) 순서로 검사한다. 히든으로 바뀌어 보이지 않는 목표는 개수에 넣지 않는다. 칭호 지급에는 사용자·수집품 lock이 없으므로(`JdbcTitleAwardStore.kt:17-35`) 추가한다.
- **완료:** `GrantBadge`와 `GrantTitle`의 지급 트랜잭션에서 해당 목표를 `COMPLETED`로 바꾼다. 나중에 회수되어도 되돌리지 않는다(D-V41-59).
- **챌린지 참여:** 목표 등록은 challenge를 호출하지 않는다. 자동 참여가 일어나지 않는다.
- **공개 범위:** 본인만 본다. V4.1 §5에서 퀘스트와 보유 칭호의 기본값이 `SELF`인 것과 같다.

### 9.3 진행률 계산

진행률은 저장하지 않고 조회할 때 조합한다. BFF가 reward에서 목표와 조건 참조를 받고, 본인 토큰으로 challenge에서 참여 상태를 조회한다. 한 서비스가 실패해도 목표 목록은 보여 주고 해당 진행률만 `UNAVAILABLE`로 표시한다.

| `progress.kind` | 예 |
| --- | --- |
| `NUMERIC` | `current: 3, target: 10`. 미참여면 `current: 0`과 `participation: NOT_JOINED` |
| `BINARY` | `achieved: false` |
| `NOT_TRACKABLE` | 관리자 지급 조건 |
| `UNAVAILABLE` | 하위 서비스 장애. 0으로 바꿔 표시하지 않는다 |

challenge에는 특정 챌린지들의 내 참여만 조회하는 방법이 없다. `GET /api/v1/participations`에 `challengeId` 필터를 추가한다.

D-V41-38의 Home "목표 달성률"은 챌린지 통계다. 수집 목표와 분모를 섞지 않고, 화면에서도 "수집 목표"로 구분한다.

## 10. 마이그레이션과 계약 초안

### 10.1 Flyway (실제 파일은 구현 PR에서 작성)

**reward-service** (현재 V8, 다음 번호 V9)

| 순서 | 내용 |
| --- | --- |
| V9 | `badge_definition`, `title_definition`에 `existence_disclosure`, `acquisition_disclosure`, `effect_disclosure`, `descriptions`(JSONB), `definition_version` 추가. 공개 목록 공통 버전은 단일 행 테이블 `public_catalog_version(id, version)`에 저장한다(8.4절) |
| V10 | `appearance_definition(id, revision, status, created_by_kind, created_at, PK(id, revision))`, `appearance_effect(appearance_id, revision, effect_type, target_type, schema_version, configuration JSONB)`, 배지·칭호 정의에 `appearance_id`와 게시 `appearance_revision` 추가 |
| V11 | `acquisition_rule(id, collectible_kind, collectible_id, kind, reference JSONB, version, status)` |
| V12 | `collection_goal(id, user_id, collectible_kind, collectible_id, status, created_at, completed_at, cancelled_at)`. 같은 사용자·수집품의 `ACTIVE`는 하나만 허용하는 부분 유니크 인덱스 |
| V13 (R1) | 배지·칭호 지급 행에 `status`, `revoked_at`, `revocation_reference_id` 추가. 만료 컬럼은 만들지 않는다 |

- **기존 행의 초깃값:** 존재 공개 여부는 지급 행에 `HIDDEN`이 하나라도 있으면 `HIDDEN`, 없으면 `PUBLIC`으로 채운다. 조건은 등록된 적이 없으므로 `PRIVATE`이다. 효과는 이미 공개 목록에 나가고 있으므로 `ACTIVE`이면서 존재 `PUBLIC`인 행만 `PUBLIC`, 나머지는 `PRIVATE`이다.
- **새 행의 기본값:** 세 축 모두 비공개다. 지급할 때 정의가 자동으로 만들어지는 경로(`JdbcBadgeAwardStore.kt:27-30`)에서도 안전하다.
- **컬럼 이름 주의:** `badge_definition`에 `visibility`, `tier`, `granted_at`을 추가하면 안 된다. 보유 목록 쿼리가 `SELECT d.*, a.visibility, a.tier, ...`를 이름으로 읽으므로(`JdbcBadgeCatalog.kt:37,83-85`) 지급 값 대신 정의 값을 읽을 수 있다.
- **효과 이관:** 테이블 추가 → 기존 컬럼에서 채우기 → 새 구조 우선 읽기 → 쓰기 전환 순서로 진행한다. 기존 컬럼 삭제는 모든 소비자가 전환한 뒤 별도 PR에서 한다.

**user-service** (현재 V10, 다음 번호 V11)

| 순서 | 내용 |
| --- | --- |
| V11 | `profile_award_tombstone(award_kind, award_id, status, event_version, occurred_at, PK(award_kind, award_id))` |
| V12 | `collectible_reference(kind, collectible_id, version, status, 공개 범위 3종, effects JSONB, 축별 확인 결과, updated_at)`. 축별 확인 결과가 없으면 타인에게 숨긴다(8.4절) |
| V13 | `profile_appearance_setting(equipment_id, effect_type, target_type, mode, source_kind, source_award_id, updated_at, PK(equipment_id, effect_type, target_type))`. `SOURCE`일 때만 제공자 필수 |
| V14 (A6) | 타인에 대한 컬렉션 공개 설정. 기본 `PRIVATE` |
| 슬롯 정책 확정 뒤 | 슬롯 CHECK 제약 완화 |

**challenge-service** (현재 V1, 다음 번호 V2): `collectible_disclosure(kind, collectible_id, version, status, existence, acquisition, 축별 확인 결과)` 조회 모델(8.4절)과 이벤트 inbox. P2-02도 같은 저장소의 다음 번호를 쓰려 하므로 순서를 맞춘다.

user(V12)와 challenge(V2)는 각 서비스 DB의 단일 행 `catalog_verification(id, last_verified_version, verified_at)`에 마지막으로 검증한 공개 목록 버전과 확인 시각을 저장한다. 버전이 같으면 이 행의 시각만 갱신한다. 만료 판정은 이 공통 시각을 기준으로 한다.

### 10.2 API 초안

| 서비스 | API | 인증 | 비고 |
| --- | --- | --- | --- |
| reward | `GET /api/v1/collectibles/public-version` | 비로그인 | 배지·칭호 공개 목록의 공통 변경 버전만 반환한다. 새 scope는 없다(8.4절) |
| reward | `GET /api/v1/badges`, `/titles` | 비로그인 | 기존. 공개 수집품만 반환, `descriptions`와 조건·효과의 공개 상태 추가. user와 challenge의 사본 검증에도 쓴다(8.4절) |
| reward | `GET /api/v1/badges/{id}`, `/titles/{id}` | 비로그인·사용자 | 배지는 계약에 있고 구현이 없다. 공개된 조건과 효과 포함 |
| reward | `GET /api/v1/collection/me?kind=&owned=&cursor=` | `reward:read` | 보유 + 공개 미보유 |
| reward | `GET /api/v1/collectible-appearances?ids=` | 사용자 | 카드 렌더링용. 최대 50개, 볼 수 없는 ID는 제외 |
| reward | `GET`·`POST /api/v1/collection-goals`, `GET`·`DELETE /api/v1/collection-goals/{goalId}` | 조회 `reward:read`, 쓰기 `reward.collection-goal:write`(승인됨, D-V41-63) | 등록은 멱등. 같은 수집품을 다시 등록하면 기존 목표를 200으로 반환 |
| reward | 관리자 정의·디자인·조건 저장과 게시 | `badge:manage` | 현재 관리자 API가 없다. 변경마다 감사 기록(V41-C2) |
| reward | `POST /api/v1/internal/award-states:lookup` | `reward.award.internal:read`(승인됨, D-V41-63) | user-service 전용 클라이언트만 호출. 장착 중인 지급 대조용, 최대 100건 |
| reward | 관리자 지급 회수 | `badge:manage` | 근거 ID 필수, 감사 기록(7.3절) |
| reward | 타인 컬렉션 조회 | 사용자 | 소유자의 공개 설정 확인 필요(D-V41-64). 1차 범위 밖 |
| user | `PATCH /api/v1/profiles/me/equipment` | 기존과 같음 | 본문에 `effects` 추가. 장착과 효과를 한 번에 저장. `effects: null`은 기본값 복원 |
| user | `GET /api/v1/profiles/me/equipment`, 공개 카드, 채널 카드 | 기존과 같음 | 적용 결과 `appearance.effects[]` 추가 |
| challenge | `GET /api/v1/participations?challengeId=` | 기존과 같음 | 필터 추가 |
| web-bff | 컬렉션·목표·장착 중계, Home 수집 목표 조합 | 세션 | `RelayService`에 reward·challenge·user 추가. `degraded[]`로 부분 실패 표시 |

`PATCH` 본문 초안:

```json
{
  "badgeSlots": [{ "slotIndex": 0, "awardId": "01a22161-fe80-7000-8000-00000000c001" }],
  "effects": [
    { "effectType": "PARTICLE", "targetType": "HERO", "mode": "OFF" },
    { "effectType": "TEXT_STYLE", "targetType": "TITLE_TEXT", "mode": "OFF" }
  ]
}
```

`effects`를 보내면 명시적 설정 전체를 교체하고, 목록에 없는 효과는 `AUTO`가 된다. 생략하면 기존 설정을 유지한다.

새 오류 코드 제안: `USER_APPEARANCE_SOURCE_NOT_ELIGIBLE`(409), `USER_APPEARANCE_EFFECT_UNSUPPORTED`(409), `TITLE_NOT_FOUND`(404), `COLLECTION_GOAL_NOT_ALLOWED`(409), `COLLECTION_GOAL_ALREADY_OWNED`(409), `COLLECTION_GOAL_LIMIT_EXCEEDED`(409), `COLLECTION_GOAL_NOT_FOUND`(404).

등록한 목표의 공개 범위가 바뀐 뒤 기존 `goalId`의 응답(제안):

| 상태 | `GET /collection-goals/{goalId}` | `DELETE /collection-goals/{goalId}` |
| --- | --- | --- |
| 존재 `HIDDEN`, 본인 미보유 | 404 `COLLECTION_GOAL_NOT_FOUND` | 같은 404. 목표는 바꾸지 않고 `ACTIVE`로 유지한다 |
| 조건 `PRIVATE`, 존재 `PUBLIC` | 200. 조건과 진행률은 숨긴다 | 정상 해제 |
| 다시 공개됨 | 200으로 복구 | 정상 해제 |

히든일 때의 404는 없는 `goalId`, 남의 `goalId`와 상태 코드, `code`, 본문이 같다. 목표가 남아 있다는 사실도 알리지 않는다. 다시 공개되면 목록에 복구되므로(D-V41-57) 그때 해제할 수 있다. 히든 수집품을 획득해 완료된 목표는 본인 보유에 해당하므로 계속 조회할 수 있다. 이후 지급이 회수돼도 목표 상태는 `COMPLETED`로 유지한다(D-V41-59).

### 10.3 하위 호환성

- 기존 응답 필드(`themeKey`, `glowStyleKey`, `representativeBadgeId`, `appearance.themeSource` 등)는 유지하고 새 구조에서 값을 만든다.
- `badge.award.granted.v1`과 `title.award.granted.v1`은 `additionalProperties: false`이므로 필드를 추가하지 않는다. 회수는 별도 이벤트로 낸다.
- user-service의 장착 `PATCH`는 모르는 필드를 400으로 거부한다(`ProfileEquipment.kt:139-140`). 서버를 먼저 배포하고 클라이언트를 바꾼다.
- 챌린지 응답에서 배지 보상이 빠질 수 있다. 정책 사본을 채우기 전에 필터를 켜면 공개 배지도 사라지므로 **이벤트 초기 발행 → 사본 검증(8.4절) → flag ON** 순서로 배포한다. user의 타인 카드 필터(A3)도 같은 순서를 따른다.
- reward가 `badges/me`에 요구하는 scope는 `reward:read`(`RewardSecurity.kt:74-81`)인데 계약에는 `badge.award:read`도 등록돼 있다(D-V41-44). 이 설계에서는 바꾸지 않으며 컬렉션 API 계약 PR에서 하나로 맞춘다.

### 10.4 AI 연동 준비

AI가 만든 초안도 사람이 만든 정의와 같은 검증기(5.4절 2·3번)를 통과해야 한다. AI는 `DRAFT`까지만 만들 수 있고, 게시는 AMC-R5의 심사 절차와 사람 관리자 권한을 거친다. 공개 범위를 지정하지 않으면 세 축 모두 비공개다. `created_by_kind`로 출처를 남긴다. **지금은 AI의 초안 생성을 허용하지 않으므로(D-V41-62) AI 경로를 만들지 않는다.** 위 내용은 나중에 허용할 때의 조건이다.

## 11. 테스트 계획과 작업 분해

### 11.1 테스트 계획

실제 PostgreSQL·Kafka를 쓰는 Testcontainers 통합 테스트를 기본으로 한다. 저장소의 기존 테스트 방식과 같다.

| 영역 | 필수 시나리오 |
| --- | --- |
| 장착 | 소유·미소유·회수 지급 장착, 같은 배지 중복, 슬롯 초과, `If-Match` 불일치, 동시 저장, 칭호와 배지를 함께 저장할 때 원자성, 실제 Kafka로 받은 칭호 장착 |
| 효과 설정 | 설정이 없을 때 현행 화면과 같은 결과, 모든 효과 OFF에서 배지 전시 유지, 칭호 이름 유지 + 효과 OFF, 전시하지 않은 배지 선택 거부, 미지원 효과 거부, 본인이 보유한 히든 배지·칭호의 효과 선택 성공, 남의 히든 지급과 없는 지급의 409 응답 전체 비교, 배지와 칭호가 같은 효과를 지원할 때 하나만 적용, 빈 효과를 다른 자산으로 채우지 않음, 색상·테마 직접 지정 거부, 같은 요청에서 장착 후 선택, 배지와 칭호 각각의 교체·해제 뒤 `SOURCE` 정리와 기본값, 기본값 복원, 채널 카드 상속 |
| 자격 상실 | 회수 → 지급 순서, 중복 회수, 종료 뒤 지급 재수신, DLT 재처리, 저장과 회수 동시 실행, 대조 API 장애 때 상태 유지, 근거 ID 없는 회수 거부, 회수 뒤 이력과 "회수됨" 표시, 완료된 목표 유지 |
| 스키마 | 효과별 정상·경계·추가 필드 예제, HEX·URL·`url(`·HTML·스크립트 문자열 거부, 폐기 키 기본값, 모르는 `schemaVersion` 무시, 24개 계열 × Light·Dark 대비 |
| 공개 범위 | 세 축 8개 조합 × 열람자(비로그인, 미보유, 보유, 타인 카드, 관리자). 히든 404와 없는 ID 404의 **응답 전체 비교**, 총개수·페이지 경계·커서 비교, 챌린지 응답, 묶음 조회, 정책이 없을 때 숨김, 비공개 효과·히든 칭호의 타인 카드(**[2026-12-30 대체: D-V41-132]**), 타인 컬렉션 기본 비공개와 히든 제외 |
| 사본 검증 | 히든 전용 생성·수정·삭제 시 버전 불변, 공개→히든 전환 시 버전 증가, 동시 갱신 시 커밋 순서대로 증가, 버전 불변 시 목록 호출 없음, 변경 시에만 전체 순회, 다중 인스턴스 단일 실행, 순회 중 버전 변경·상한 초과 시 갱신 거부, 시계 역행 시 즉시 숨김, 버전 응답 지연 시 만료 연장 금지, 응답 생성 중 60초 경과 시 캐시에서도 비공개 |
| 공개 제한 전파 | 제한 이벤트 지연·유실·DLT 이동 때 60초 안에 타인 카드와 챌린지 응답에서 숨김, 유실 뒤 늦게 온 옛 `PUBLIC` 이벤트 무시, 커밋 전에 시작한 확인이 늦게 끝나는 경우, 목록 일부 페이지 실패, reward 장애 때 숨김과 복구, 본인 화면 유지, 같은 `version` 재발행으로 복구, 처음 도착한 사본은 확인 전까지 숨김 |
| 획득 목표 | 원문 §8의 4가지 등록 규칙, 등록과 지급 동시 실행, **목표가 4개일 때 서로 다른 수집품 2개(배지 2개, 배지와 칭호)를 동시에 등록하면 하나만 성공하고 나머지는 409 `COLLECTION_GOAL_LIMIT_EXCEEDED`**, 히든 전환 뒤 기존 `goalId`의 조회·삭제 404와 재공개 뒤 복구, 지급 시 완료, 중복 등록, 챌린지 참여가 생기지 않음, 6번째 등록 거부와 설정값 변경, 조건 비공개·히든 전환과 재공개 뒤 조회, 하위 서비스 장애 때 `UNAVAILABLE` |
| 마이그레이션 | 데이터가 있는 현재 버전에서 업그레이드, 초깃값 규칙, 이관 전후 기존 API 응답 비교 |
| 계약 | OpenAPI와 이벤트 스키마 예제, 봉투 1.5.0, 이전 소비자가 새 타입을 무시하는지 |
| E2E(MN56) | 챌린지 완료 → 지급 → 목표 완료 → 장착 → 효과 OFF → 타인 카드 조회 |

화면 테스트(모션 감소, 오프스크린 정지, 키보드 조작)는 프론트 승인 뒤 별도로 계획한다.

### 11.2 작업 분해

구현과 독립 리뷰는 서로 다른 runner가 맡는다. runner는 권장안이며 매니저가 사용량에 따라 조정한다. 백엔드 저장소 작업은 42jeelee 계정으로 한다.

| ID | PR 단위 작업 | 저장소 | 선행 | 병렬 | 겹치는 파일·작업 | 구현 / 리뷰 |
| --- | --- | --- | --- | --- | --- | --- |
| **A1** ★ | 칭호 이벤트 소비자와 DLT, 지급 tombstone(V11) | user | 병합은 바로 가능. 실제 수신은 reward #10 | B1, C1 | `TitleOwnership.kt`, `BadgeOwnership.kt`, `ProfileKafka.kt`. 열린 PR 없음 | Claude / Codex |
| **A2** ★ | `title.award.events`의 user 소비자 그룹과 DLT 등록 | infrastructure | 없음. A1과 이름을 맞춘다 | 전부 | `topic-contracts.json`. **infrastructure #22도 이 파일을 수정한다.** 먼저 병합된 쪽에 맞춰 나머지를 갱신한다 | Codex / Claude |
| **B1** ★ | 배지 공개 정책(V9), 공개 목록 필터와 조건·효과 공개 상태, 배지 상세 404, 챌린지 지급의 공개 여부 복사 | reward | 없음 | A1, C1 | 배지 파일과 `reward-service.openapi.yaml`. #10과 겹치지 않는다 | Codex / Claude |
| **C1** ★ | `GET /participations?challengeId=` 필터 | challenge | 없음 | A1, B1 | P2-02와 같은 파일(`ChallengeHttp.kt`). 작은 PR로 먼저 처리 | Codex / Claude |
| **D1** ★ | 공개 범위·정의 변경 이벤트·컬렉션·효과 스키마 v1 계약 초안, scope 2개 등록 | ai-team | 없음. 승인된 scope 2개(D-V41-63)의 등록을 포함한다. 남은 미결 값만 `x-pending-decision` | 전부 | `contracts/common-platform/`의 새 디렉터리와 auth 계약(`scopes.yaml`, `AUTH_INTERFACE.md`) | Claude / Codex |
| B2 | 칭호 공개 정책과 목록의 공개 상태, 칭호 상세, 칭호 커서 수정 | reward | B1, reward #10 | C2 | `JdbcTitleCatalog.kt`, `GrantTitle.kt` | Codex / Claude |
| K1 | 신규 토픽 `reward.collectible.events` 등록. user·challenge 소비자 그룹과 DLT 포함, 배포 환경에 토픽 생성 | infrastructure | D1, A2 | B2 | `topic-contracts.json`. A2, infrastructure #22와 순서대로 병합 | Codex / Claude |
| H1 | 사용자 scope `reward.collection-goal:write`의 audience 등록과 발급, `reward.award.internal:read`와 user-service 전용 클라이언트 반영 | auth | D1 | B6 | `OAuthConfiguration.kt`의 `userAudiences`, `serviceScopes`. 클라이언트별 허용 scope 설정 포함 | Claude / Codex |
| B3 | `reward.collectible.events` 발행, 초기 발행, 재발행(8.4절) | reward | B1, B2, D1, **K1** | — | `RewardOutboxRelay.kt` | Codex / Claude |
| C2 | 공개 범위 사본과 검증(8.4절), 챌린지 보상 노출 필터. flag OFF로 배포하고 G1에서 켠다 | challenge | B3 | A3 | P2-02와 Flyway 번호 조정 | Claude / Codex |
| A3 | 수집품 조회 모델과 검증(8.4절), 타인 카드·채널 카드의 히든 배지·칭호 숨김. flag OFF로 배포하고 G1에서 켠다 | user | B3 | C2 | `ProfileEquipment.kt`, `ChannelProfileModels.kt` | Claude / Codex |
| **G1** | A3·C2 필터 활성화와 검증. 아래 히든 활성화 조건을 확인한다 | user, challenge, infrastructure(설정) | A3, C2 | P1, B4 | 운영 배포는 별도 사용자 승인 | Claude / Codex |
| P1 | 효과 스키마와 GDS 매니페스트(24개 계열부터) | platform-common | D1 | B4 이전 | 열린 PR 없음 | Claude / Codex |
| B4 | Appearance Definition(V10), 기존 컬럼 이관, 검증기 | reward | P1, B2 | A3 | 배지·칭호 카탈로그 | Codex / Claude |
| B5 | 관리자 정의·디자인·조건 API와 감사 | reward | B4, B6 일부 | — | `RewardSecurity.kt` | Codex / Claude |
| A4 | 효과 설정 저장·해석·복구(V13) | user | A3, B4 | B6 | `ProfileEquipment.kt` | Claude / Codex |
| B6 | 획득 조건(V11), 컬렉션 조회 | reward | B2, D1 | A4 | `reward-service.openapi.yaml` | Codex / Claude |
| B7 | 획득 목표(V12), 사용자 단위 등록 잠금, 지급 시 완료 | reward | B6, D1(scope 계약), **H1(사용자 scope 발급)** | A4 | `GrantBadge.kt`, `GrantTitle.kt` | Codex / Claude |
| A5 | 장착 지급 대조 작업 | user + reward | A1, D1(scope 계약), H1 | — | 서비스 토큰 설정 | Claude / Codex |
| W1 | BFF 장착·컬렉션·목표 중계와 Home 조합 | web-bff | A4, B6, B7, C1 | — | P2-08과 같은 파일(`RelayRoutes.kt`). 세션 scope(`BFF_SCOPES`)에 `reward.collection-goal:write` 추가 | Claude / Codex |
| E1 | 통합 E2E | infrastructure | W1 | — | MN56 가드 준수 | Codex / Claude |
| R1 | 배지·칭호 회수: 이벤트 계약, 관리자 API, 자동 해제, "회수됨" 표시 | ai-team + reward + user (저장소별 PR) | A1, B5, B6, A4, 7.3절의 재획득 규칙 확인 | A6 | 지급 저장소, `BadgeOwnership.kt`, `TitleOwnership.kt` | Claude / Codex |
| A6 | 타인 컬렉션 공개 설정(기본 본인만) | user | A3, 별도 계약 | R1 | `ProfileFieldVisibility` | Claude / Codex |
| B8 | 타인 컬렉션 조회 | reward | A6, B6. **서비스 간 조회에 새 scope가 필요하면 따로 승인받는다** | — | 컬렉션 조회 | Codex / Claude |
| S1 | 다중 슬롯 | user, asset | **경제 정책(Q-26·Q-36)**, asset 구현 | — | user V7 제약 | 보류(D-V41-54) |
| F1~F4 | 꾸미기 모달, 컬렉션·상세 모달, 목표 관리 모달·홈 위젯, Project-B 대응 | platform-web(미생성), Project-B | **프론트엔드 착수 승인**, Figma 반영, W1 | — | D-V41-04·08 | ggyaal 계정, 승인 뒤 배정 |

★ = 선행 작업과 추가 결정 없이 바로 시작할 수 있다. 만료(D-V41-60)와 AI 초안 생성(D-V41-62)은 작업을 만들지 않는다.

- **같은 저장소의 작업은 순서대로 병합한다.** Flyway 번호 충돌을 막기 위해서다. 번호는 병합 직전에 다시 확인한다.
- reward #10은 배포 순서를 지켜야 한다. 릴레이는 가장 오래된 미발행 행 하나를 먼저 보낸다(`RewardOutboxRelay.kt` `publish`). `title.award.events` 토픽이 없는 환경에 배포하면 칭호 행에서 실패를 반복해 뒤따르는 배지·경험치 이벤트도 막힌다.
- 관리자 API(B5)가 없으므로 현재는 DB로만 정의를 넣을 수 있다. 히든 정의는 아래 조건을 모두 마치기 전에는 DB로도 넣지 않는다.

**히든 활성화 조건(G1).** 아래를 순서대로 모두 마치기 전에는 히든 수집품을 `ACTIVE`로 등록하거나, 챌린지 보상에 연결하거나, 공개 수집품을 히든으로 바꾸지 않는다. C2를 flag OFF로 배포한 것만으로는 충족하지 않는다.

1. reward에 B1·B2를 적용한다.
2. K1 뒤에 B3의 초기 발행을 마치고, user와 challenge의 사본이 reward 목록과 일치하는지 확인한다. 지급 때 자동으로 만들어진 정의는 기본값이 `INACTIVE`(reward `V7`)라 공개 목록에 없고 타인 카드에서도 숨겨진다. 장착 중인 배지에 이런 정의가 있는지 미리 확인한다.
3. user의 A3 필터를 켠다. 타인 카드와 채널 카드에서 히든 배지·칭호가 숨겨지고 공개 자산은 그대로 보이는지 검증한다.
4. challenge의 C2 필터를 켠다. 목록과 상세에서 히든이거나 조건이 비공개인 보상이 빠지고 공개 보상은 그대로 보이는지 검증한다.
5. 이벤트를 막은 상태에서도 60초 안에 숨겨지는지 검증한다(8.4절). 3~5번의 히든 예제는 격리된 테스트 환경에서만 쓴다.

활성화 뒤에는 A3·C2 필터를 끄지 않는다. 끄는 순간 이미 장착된 히든 칭호나 연결된 보상이 드러날 수 있다. 문제가 생기면 숨기는 상태로 둔 채 고친다.

## 12. 정책 질문과 확정 결과

2026-12-15 사용자가 15개를 모두 확정했다. 원본 기록은 [DECISIONS](DECISIONS.md#프로필-꾸미기컬렉션-정책-결정-2026-12-15)에 있다. 여기의 Q1~Q15는 이 문서의 번호이며 DECISIONS의 Q-01~Q-37과 다르다.

### 12.1 이번 설계를 위한 질문

| # | 질문 | 선택 | 확정 내용 | 결정 ID |
| --- | --- | --- | --- | --- |
| Q1 | 칭호와 배지의 역할 고정을 바꿀지 | A | 자산별로 지원 효과를 선언하고, 같은 효과의 제공자는 사용자가 하나만 선택한다. 기본값은 지금과 같다 | D-V41-52 |
| Q2 | 장착한 자산의 효과를 끄거나 고르게 할지 | A | 장착 자산 안의 선택과 끄기를 허용한다. 자유로운 색상·테마 지정은 계속 금지한다 | D-V41-53 |
| Q3 | 슬롯 확장의 내용 | C | 일단 1슬롯을 유지한다. 확장 조건은 경제 정책과 함께 나중에 정한다 | D-V41-54 |
| Q4 | 효과 조합과 이력을 DB에 저장할지 | A | 색상·에셋 카탈로그는 정적 매니페스트, 수집품별 조합과 게시 이력은 DB에 둔다 | D-V41-55 |
| Q5 | 비공개 효과와 히든 칭호를 타인에게 어떻게 보일지 | A | 배지만 보이고 비공개 효과는 기본 스타일로 표시한다. 히든 칭호는 숨긴다 **[2026-12-30 대체: D-V41-132]** | D-V41-56 |
| Q6 | 목표로 등록한 수집품의 공개 범위가 바뀔 때 | A | 목표는 유지하고 조건·진행률만 숨긴다. 히든은 목록과 개수에서 제외하고 다시 공개되면 복구한다 | D-V41-57 |
| Q7 | 동시에 등록할 수 있는 목표 수 | A | 5개. 설정값으로 관리한다 | D-V41-58 |
| Q10 | 모션 끄기 설정의 저장 위치 | A | 기기별로 저장하고 OS의 움직임 감소 설정을 우선한다 | D-V41-61 |
| Q11 | AI의 배지·칭호 초안 생성 | A | 지금은 허용하지 않는다 | D-V41-62 |
| Q12 | 새 scope 2개 등록 | A | `reward.collection-goal:write`와 `reward.award.internal:read`를 모두 승인한다. 용도와 호출 주체는 10.2절의 범위로 제한한다. 계약 등록은 D1에서 한다 | D-V41-63 |

Q3은 초안의 1순위 권장안이 A(기존 확정 내용을 받아 기록)였고 세부가 없으면 C였다. 사용자는 C로 확정했다.

### 12.2 기존 미결 정책

| # | 기존 ID | 선택 | 확정 내용 | 결정 ID | 기존 ID의 상태 |
| --- | --- | --- | --- | --- | --- |
| Q8 | Q-12, D-B10 | A | 근거 ID를 필수로 하는 관리자 회수. 이력을 보존하고 본인 컬렉션에 "회수됨"을 표시한다. 완료된 목표는 유지한다 | D-V41-59 | 배지·칭호 회수 확정. XP·포인트 회수는 미결 |
| Q9 | D-V41-45의 만료 | A | 당분간 모두 영구다 | D-V41-60 | 확정 |
| Q13 | D-B12 잔여 | B | 타인 컬렉션 공개는 사용자가 선택하고 기본은 본인만이다. 히든은 항상 제외한다 | D-V41-64 | 배지·칭호 컬렉션 확정. 챌린지 완료 이력은 미결 |
| Q14 | D-B07 | 변경 | 출시부터 배지 희귀도를 표시한다 | D-V41-76 | D-V41-65의 출시 방침 대체 |
| Q15 | Q-14, D-B13 | A | 기존 보류를 유지한다 | D-V41-66 | 계속 보류 |

### 12.3 남은 결정

지금 시작할 작업을 막지 않는다.

- 슬롯 확장의 최대 개수, 해금 조건, 비용, 슬롯이 줄 때의 처리 (Q-26·Q-36과 함께)
- 회수된 수집품의 재획득·재등록 규칙 (7.3절, R1 착수 전)
- 개인정보 보존 기간과 탈퇴 처리 (Q-14·D-B13)

## 13. Notion 기록용 초안

이번 세션에서는 Notion 도구 호출 권한이 거부되어 기록하지 못했다. 권한이 있는 세션에서 기존 기획·개발 현황 페이지에 아래 내용을 추가한다. 새 페이지는 만들지 않는다.

> **프로필 꾸미기·컬렉션 (2026-12-15)**
> - 상태: 정책 15건 확정(D-V41-52~66). 독립 리뷰 대기. 구현 전이다.
> - 문서: ai-team `docs/common-platfom/PROFILE_APPEARANCE_COLLECTION_DESIGN.md` ([PR #80](https://github.com/Team-JEGL/ai-team/pull/80))
> - 방향: 효과는 버전 있는 설정으로 관리(reward), 장착과 효과 선택은 분리(user), 획득 목표는 reward 소유 제안
> - 정책 충돌: 8건 모두 정리. 자산별 효과 선언과 선택 허용, 효과 조합은 DB 저장, 슬롯은 1개 유지(확장은 경제 정책과 함께), 당분간 만료 없음
> - 바로 시작 가능: 칭호 이벤트 소비(user), 소비자 등록(infrastructure), 히든 배지 노출 차단(reward), 참여 조회 필터(challenge), 계약 초안(ai-team)
> - 프론트엔드: 승인 대기. Figma 미반영
