# content-service 이벤트

Outbox 전달과 소비자 규칙은 [E1 이벤트 일반 규칙](../../README.md#이벤트-일반-규칙)을 따른다(D-V41-25). E1-D09는 2026-12-11 사용자 승인으로 확정됐다.

## E1-D09 분류 및 main 구현 상태

상태 변경 3종의 v2는 필수 `data.version`을 사용한다. 이 이벤트들은 같은 콘텐츠 상태를 바꾸므로 `item-updated.v1`의 기존 `version`과 비교 가능한 `contentId`별 버전을 공유한다. main의 등록 빌더가 검사하는 초기 버전은 1이며 현재 v1 payload에는 담기지 않는다. 승인·반려를 발행할 때에도 콘텐츠의 저장 버전을 같은 트랜잭션에서 늘린다. 승인·반려로 버전이 오르면 HTTP ETag도 바뀌므로 이전 ETag를 보낸 클라이언트의 `If-Match` 조건은 실패한다.

| 이벤트 (`content.catalog.*`) | 분류와 이유 | v2 버전 범위 | Inbox | DLT | 재처리 정책 |
|---|---|---|---|---|---|
| `item-registered` | 상태 변경. 등록 시점의 공개·검수 상태가 늦게 적용되면 이후 수정·검수 상태를 되돌린다 | `contentId`별 `version` | 미구현 | 미구현 | 미구현 |
| `item-approved` | 상태 변경. 늦은 승인이 최신 수정·검수 상태를 덮어 공개 판정을 바꿀 수 있다 | `contentId`별 `version` | 해당 없음 | 해당 없음 | 해당 없음 |
| `item-rejected` | 상태 변경. 늦은 반려가 이후 검수 결과를 덮어 공개 판정을 바꿀 수 있다 | `contentId`별 `version` | 해당 없음 | 해당 없음 | 해당 없음 |

Inbox·DLT·재처리는 대상 이벤트의 소비자 정책이다. main에서 발행하는 이벤트에 해당 소비자 경로가 없으면 미구현, 계약만 있고 생산 경로도 없으면 해당 없음으로 표시했다. 근거와 생산자 재시도 범위는 [공통 검증 기록](../../VERIFICATION.md#5-e1-d09-이벤트-분류와-main-대조)에 있다.

## 콘텐츠 선호 이벤트 (E4-01 초안)

토픽은 `content.preference.events`다. 각 상태 변경은 E1-D09 v2에 따라 같은 트랜잭션에서 기록한다.
새 선호 이벤트는 v1부터 `data.version`이 필수다.
좋아요는 취소 후 같은 `likeId`와 이전 버전을 유지한다. 삭제한 후기를 다시 쓰면 새 `reviewId`와 버전 1을 사용한다.

| 이벤트 | 파티션 키 | 발행 |
| --- | --- | --- |
| `content.preference.like-added.v1` | `likeId` | 좋아요 추가 |
| `content.preference.like-removed.v1` | `likeId` | 좋아요 취소 |
| `content.preference.review-created.v1` | `reviewId` | 후기 작성 |
| `content.preference.review-updated.v1` | `reviewId` | 후기 본문 또는 공개 범위 변경 |
| `content.preference.review-deleted.v1` | `reviewId` | 후기 삭제 |

모든 후기 이벤트에 변경 후 `data.visibility`를 넣는다. 삭제 이벤트에는 삭제 직전 값을 유지한다.
후기 작성 시 기본값은 `PUBLIC`이며 `FOLLOWERS`, `PRIVATE`도 허용한다.
`FOLLOWERS`는 작성자와 ACTIVE 팔로워에게, `PUBLIC`은 차단 관계가 없는 열람자에게 보인다. 어느 한쪽이라도 차단하면 서로의 후기를 숨기고 차단 사실은 드러내지 않는다. 관계는 social 내부 일괄 조회 API로 확인하며 확인하지 못하면 숨긴다(D-V41-46~48, [REVIEW_VISIBILITY](../REVIEW_VISIBILITY.md)). content는 relationship 이벤트로 복사본을 만들지 않는다.
본문을 읽는 소비자는 조회 권한을 적용하는 API를 사용한다. 이벤트 스키마는 본문 필드를 허용하지 않는다.
같은 CloudEvent ID의 중복을 거르고 엔티티별로 이미 적용한 버전보다 큰 버전만 적용한다.
