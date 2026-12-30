# 결정 반영·미결 목록 (Activity 계약 초안 activity-v0.1.0-draft)

기준: [DECISIONS.md](../../../docs/common-platfom/DECISIONS.md), [DUET_LAB_IMPLEMENTATION_PLAN.md](../../../docs/common-platfom/DUET_LAB_IMPLEMENTATION_PLAN.md), `activity-service` `main`(`a93e5b8`).
`tools/check-activity-envelope.py`는 이벤트 스키마의 `x-decision`·`x-pending-decision` 값이 모두 아래 표의 첫 열에 정의돼 있는지, 그리고 §1의 결정 ID가 모두 `docs/common-platfom/DECISIONS.md`에 존재하는지 검사한다.

## 1. 확정 결정 — 계약에 반영함 (`x-decision`)

| ID | 확정 내용 (DECISIONS) | 계약 반영 위치 |
| --- | --- | --- |
| D-V41-25 | Outbox at-least-once 전달, 동일 파티션 키 내 최초 발행 순서 보장, CloudEvent `id` 중복 제거 및 버전 비교 | [README — 소비자 공통 규칙](README.md#소비자-공통-규칙-중복역순호환), `activity.record.created.v1`·`corrected.v1` 스키마 |
| D-V41-30 | 감상 기록과 인증은 `activity-service` 소유(`activity_db`, 토픽 `activity.record.events`). `challenge-service`가 자동 진행에 소비 | [README](README.md), 이벤트 스키마 `x-topic`·`x-producer`·`x-consumers` |
| D-V41-31 | 활동 인증 상태 6종과 수준 4단계 분리, 1차 `SELF_REPORTED`만 생성, 최소 수준은 소비 도메인 결정 | `activity.record.created.v1` `data.verification`, [README — Challenge SYSTEM_EVENT 입력](README.md#challenge-system_event-입력) |
| D-V41-32 | `(userId, contentId, viewedOn)` 일별 멱등키, 날짜 다르면 새 회차, 기본 공개 범위 `PRIVATE`(`FOLLOWERS`·`PUBLIC` 선택), `content_reference` 로컬 조회 모델 `APPROVED` 요건 | [README — 감상 첫 기록 이벤트 안정화 공통 계약](README.md#감상-첫-기록-이벤트-안정화-공통-계약-dl-ac01-1단계), `activity.record.created.v1`·`corrected.v1` 스키마 |
| D-V41-49 | `activity-service` audience 및 `web-bff` 사용자 scope `activity.record:read`·`write` | [README — E2-01 감상 기록 API 인증](README.md#e2-01-감상-기록-api-인증) |
| D-V41-50 | Q-07 양방향 차단 숨김 및 fail-closed 조회(`svc-activity`, `social.relationship.internal:read`) | [README — E2-01 감상 기록 조회 가시성](README.md#e2-01-감상-기록-조회-가시성) |
| D-V41-67 | 공급처 확인 자동 등록·승인 포함 `APPROVED` 요건 유지(로컬 조회 모델 `content.catalog.item-registered.v2`·`item-approved.v2` 반영) | [README — 감상 첫 기록 이벤트 안정화 공통 계약](README.md#감상-첫-기록-이벤트-안정화-공통-계약-dl-ac01-1단계), `activity.record.created.v1` 스키마 |
| D-V41-69 | 중요 보상 인증은 검증된 퀴즈 또는 공식 기록 인정, 최소 수준은 소비 도메인 결정 | [README — Reward 소비 입력](README.md#reward-소비-입력-dl-r03--duet-d07) |
| D-V41-112 | TMDB·MusicBrainz·AniList 동시 개방, AniList는 문의 회신 전 flag OFF 및 상세 조회 전용(비저장) | [README — 감상 첫 기록 이벤트 안정화 공통 계약](README.md#감상-첫-기록-이벤트-안정화-공통-계약-dl-ac01-1단계) |
| D-V41-125 | 런칭 기념 배지(`Duet-D07`)는 가입과 첫 감상 기록 모두 정식 출시일부터 14일 안이어야 하며, 기록 기한은 `viewedOn`이 아니라 서버 `recordedAt`으로 판정(설계 판단: 기한 내 유효 기록 1건으로 충족되므로 첫 기록 필드·새 이벤트·유일 제약 테이블은 지금 만들지 않음) | [README — 감상 첫 기록 이벤트 안정화 공통 계약](README.md#감상-첫-기록-이벤트-안정화-공통-계약-dl-ac01-1단계), [README — Reward 소비 입력](README.md#reward-소비-입력-dl-r03--duet-d07), `activity.record.created.v1` `data.recordedAt` |
| D-V41-126 | 런칭 기념 배지(`Duet-D07`)의 감상 기록으로 `SELF_REPORTED`를 인정하고, `PRIVATE`를 포함한 모든 공개 범위(`PRIVATE`·`FOLLOWERS`·`PUBLIC`)를 인정 | [README — Reward 소비 입력](README.md#reward-소비-입력-dl-r03--duet-d07), `activity.record.created.v1` `data.visibility`·`data.verification` |
| Duet-D07 | 런칭 기념 배지(런칭의 밤, 공개 조건): 정식 출시일부터 14일 안에 가입하고 첫 기록(`D-V41-125`·`D-V41-126`으로 세부 조건 확정) | [README — Reward 소비 입력](README.md#reward-소비-입력-dl-r03--duet-d07) |

## 2. 미결 결정 — `x-pending-decision` 격리

확정 전에는 새 정책 값이나 새 필수/선택 필드·새 이벤트·새 테이블을 임의로 추가하지 않고, 아래 항목으로 격리한다.

| ID | 항목 | 정할 시점 | 왜 결정이 필요한가 | 확정 전 기본 동작 |
| --- | --- | --- | --- | --- |
| AC-D01 | 같은 `(userId, contentId)`의 첫 기록 판정 기준축과 `viewedOn` 날짜 경계·시간대 | `E3-02` 또는 콘텐츠별 첫 기록 소비 기능 착수 전 | `D-V41-32`는 일별 멱등키만 정했다. 현행 API의 `round`는 조회 시 `(viewed_on, id)` 순으로 동적 계산돼 과거 날짜를 나중에 기록하면 1회차가 이동한다. `viewedOn` 날짜 경계·시간대·미래 날짜 허용 여부도 미결(`activity-service/contracts/openapi.yaml:105`). | 이벤트에 첫 기록 판정 필드를 두지 않으며, `viewedOn`은 ISO 날짜 형식(`YYYY-MM-DD`)만 검증한다(`Duet-D07`은 `D-V41-125`에 따라 `recordedAt`으로 판정). |
| AC-D02 | 첫 기록 사실의 이벤트 표현 및 기존 `activity.record.created.v1` 호환 방식 | `E3-02` 또는 콘텐츠별 첫 기록 이벤트 소비 기능 착수 전 | `D-V41-125`에 따라 `Duet-D07`은 기한 내 유효 기록 1건으로 충족되므로 지금 첫 기록 필드·새 이벤트를 만들지 않는다. 향후 콘텐츠별 첫 기록 소비 요구가 확정될 때 스키마 무변경(소비자 멱등) / 선택 필드 확장 / 별도 이벤트 또는 v2 중 선택이 필요하다. | 현행 `activity-service` `main`(`a93e5b8`)의 `activity.record.created.v1` 페이로드를 그대로 유지하고 첫 기록 필드·새 이벤트를 추가하지 않는다. |
| AC-D03 | 삭제 후 재기록 시 첫 기록 자격 처리 | 감상 기록 삭제 기능 또는 탈퇴 처리(`Q-14`) 설계 착수 전 | 현행 계약·구현에는 감상 기록 삭제 기능이 없다. 추후 삭제 기능을 도입할 때 삭제 후 재기록을 첫 기록으로 볼지 여부가 미정이다. `D-V41-124`에서 계정·본인 글(30일 내 삭제)·접속 기록(90일 뒤 삭제) 기간은 부분 확정됐으나, 감상 기록 보관 기간과 `D-B13` 충돌은 계속 `Q-14` 보류다. | 삭제 API·삭제 이벤트를 두지 않는다. |
| AC-D04 | 날짜 정정(`activity.record.corrected.v1`) 시 첫 기록 귀속 및 소비자 재계산·취소 정책 | `activity.record.corrected.v1` 소비자 구현 또는 정정 필드 확장 착수 전 | 날짜 정정으로 `round=1` 순서나 기간 경계가 바뀔 때 첫 기록 귀속 변경 여부와 소비자 재계산·취소 규칙이 미정이다. 날짜 외 필드 정정 허용 여부도 미정(`activity.record.corrected.v1.schema.json:5`). | 정정은 `viewedOn`만 허용하고 `activity.record.corrected.v1`을 발행하되, 소비자는 1차에서 `corrected.v1`을 소비하지 않고 무시·커밋한다. |
| AC-D05 | `Duet-D07` 외 도메인의 공개 범위 적격 및 추후 공개 범위 변경 처리 | `E3-02` 착수 전(적격 기준) / 공개 범위 변경 API 설계 착수 전(변경 처리) | `Duet-D07`은 `D-V41-126`으로 `PRIVATE` 포함 모든 공개 범위 인정이 확정됐다. 그 외 챌린지·집계에서의 공개 범위 적격 기준과 추후 공개 범위 변경 API 도입 시 전환 이벤트·소비자 처리가 미정이다. | 생성 시점 `visibility`를 이벤트에 그대로 싣고, 공개 범위 변경 API·이벤트는 두지 않는다(`Duet-D07`은 `D-V41-126` 적용). |
| AC-D06 | 승인 취소된 콘텐츠의 기존 기록 처리 및 미승인 대기 기록 재개 여부 | 콘텐츠 승인 취소 후속 처리 또는 대기 기록 재개 기능 설계 착수 전 | 현행은 생성 시점에 `content_reference.review_status = 'APPROVED'`만 확인해 미승인·반려 콘텐츠의 신규 기록을 `422 CONTENT_NOT_APPROVED`로 거부한다(`D-V41-32`·`D-V41-67`, `JdbcActivityStore.kt:67-72`). 승인 취소(반려·비공개 전환 등)된 콘텐츠에 이미 생성된 기존 기록 처리와 미승인 대기 기록 자동 재개(`GGYAAL_EXPANSION.md:59` 구상) 도입 여부가 미정이다. | 생성 시점 `review_status = 'APPROVED'`만 허용하고 미승인·반려 콘텐츠의 신규 기록은 즉시 `422 CONTENT_NOT_APPROVED`로 거부한다(대기열 없음). |
| AC-D07 | 서로 다른 날짜 동시 요청에서 `(userId, contentId)` 첫 기록 1회 확정 주체 및 유일 제약 도입 여부 | `E3-02` 또는 콘텐츠별 첫 기록 1회 확정이 필요한 기능 착수 전 | `D-V41-125`에 따라 `Duet-D07`은 기한 내 유효 기록 1건으로 충족되므로 지금 `activity-service`에 별도 유일 제약 테이블을 만들지 않는다. 향후 `(userId, contentId)` 첫 기록 1회 확정이 필요할 때 생산자 유일 제약 테이블을 둘지 소비자 멱등으로 처리할지 정해야 한다. | 같은 날 동시 요청만 기존 `viewing_record_daily`로 1회 생성·발행을 보장하며, 별도의 첫 기록 유일 제약 테이블은 만들지 않는다. |
| AC-D08 | 챌린지에서 같은 작품을 다시 기록하면 또 셀지 여부 | `E3-02` 착수 전 | `D-V41-32`에 따라 날짜가 다르면 같은 작품의 새 회차 기록이 생성돼 각각 `activity.record.created.v1`이 발행된다. `challenge-service` 자동 진행에서 같은 작품의 재감상 기록을 추가로 집계할지, 작품당 1회만 인정할지 미정이다. | `E3-02` 착수 전까지 `challenge-service`의 `activity.record.events` 소비를 구현하지 않으며, 이벤트 스키마는 현행 `created.v1`을 유지한다. |
| AC-D09 | 정식 출시일, 14일 경계 시간대 및 '가입' 시각 기준 | `DL-R03` 착수 전 | `D-V41-125`로 가입과 첫 감상 기록(`recordedAt`) 모두 정식 출시일부터 14일 안이라는 규칙은 확정됐다. 실제 정식 출시일 시각, 14일 종료 경계 시간대, 그리고 '가입' 시각을 가입 신청 시점으로 볼지 계정 활성화 시점으로 볼지가 미정이다. | `DL-R03` 착수 전까지 런칭 기념 배지 자동 판정을 활성화하지 않으며, 이벤트 `recordedAt`은 UTC(`Z`) 형식을 유지한다. |

## 3. 범위 외 (다음 단계: DL-AC01 자격증)

자격증 시험·발급·정지·박탈(`D-V41-78`, `Duet-D12`, `Duet-D14`)은 이번 공통 계약 범위에 포함하지 않는다. 다음 단계 착수 전 필요한 결정(시험 문항/합격 기준 외부 설정 구조 `직업 10종 정의`, `Q-36` 능력·퀴즈 평가 기준 및 feature flag 여부, 자격증 전용 scope 신설 여부 `D-V41-27`, 심의·제재 이벤트 연동 경계와 토픽 분리 여부)은 별도 계약 단계에서 다룬다.
