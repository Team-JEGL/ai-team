# content 후기 조회 규칙: FOLLOWERS·양방향 차단 (D-V41-46~48)

기준: 사용자 결정 2026-12-15, Q-07(D-V41-16), Q-04. 적용 operation: `listContentUserReviews`, `getContentUserReview`와 후기 집계.
관계 확인은 social 내부 API([INTERNAL_RELATIONSHIP_LOOKUP](../social-service/INTERNAL_RELATIONSHIP_LOOKUP.md))로 한다. content에는 복사본 테이블을 두지 않는다.

## 1. 판정 (열람자 V, 후기 작성자 A, 후기 공개 범위)

앞 행부터 적용한다.

| 순서 | 조건 | 결과 |
|---|---|---|
| 1 | V == A | 보임(공개 범위 무관). social 호출 없음 |
| 2 | 공개 범위 `PRIVATE` | 숨김 |
| 3 | 관계 확인 실패 | 숨김(fail-closed) |
| 4 | `blocked == true` | 숨김 |
| 5 | 공개 범위 `FOLLOWERS`이고 `following == false` | 숨김 |
| 6 | 그 외(`PUBLIC`이거나 `FOLLOWERS`이고 `following`) | 보임 |

콘텐츠 자체의 가시성(`APPROVED`, 비공개 콘텐츠에서는 자기 후기만)은 기존 규칙이 먼저다. 이 표는 그 위에 더하는 필터다.

## 2. 차단 비노출

- 숨긴 후기는 **없는 후기와 같게** 처리한다: 상세는 404 `CONTENT_REVIEW_NOT_FOUND`, 목록·집계는 제외한다. 숨김 사유(차단·FOLLOWERS 불일치·PRIVATE·확인 실패)에 따라 응답 코드·필드·헤더를 달리하지 않는다.
- 목록의 `page.totalElements`·`totalPages`와 집계는 **보이는 후기만** 센다. 페이지는 필터를 적용한 결과 위에서 만든다. 필터 전 개수를 어디에도 싣지 않는다.
- 차단 여부를 알려 주는 별도 필드·오류·로그 응답은 없다. 차단 때문에 숨겼다는 사실은 응답에 나타나지 않는다.
- 후기를 쓴 사용자와 열람자 사이의 차단이 어느 쪽에서 생겼는지는 content도 모른다(social이 방향을 주지 않는다).

## 3. fail-closed (확인 실패)

social 호출이 실패하면(4xx·5xx, 연결·타임아웃, 토큰 발급 실패, 서킷 열림, 파싱 실패, 요청과 다른 항목 집합) 해당 호출로 확인하려던 작성자들의 후기는 **FOLLOWERS뿐 아니라 PUBLIC도** 차단 여부가 불확실하므로 숨긴다. 열람자 본인 후기는 보인다.

- 이 경우에도 응답은 정상 200(필터 적용 결과)이다. 오류 코드를 따로 만들면 장애와 차단을 구분하는 신호가 될 수 있으므로 만들지 않는다. 장애는 내부 로그·메트릭으로만 남긴다.
- 확인 결과를 요청 사이에 캐시하지 않는다(차단 직후 노출 방지). 요청 안에서의 재사용은 허용한다. 캐시가 필요하면 별도 결정이다.
- 타임아웃·재시도는 상한이 있는 서비스 설정값이며 계약은 값을 고정하지 않는다. 판정은 포트 하나로 감싼다(user-service `SpaceAccessPort` 선례).

## 4. 호출 방식

- 한 요청에서 보이는 후보 후기의 작성자 ID(열람자 제외, 중복 제거)를 최대 100개씩 묶어 호출한다. 후보가 100명을 넘으면 나눠 호출하며 하나라도 실패하면 그 묶음은 확인 실패다.
- 보이는 후기만으로 페이지를 채우기 위해 후보를 더 읽는 방식은 구현이 정한다. 결과 의미(§2)만 지킨다.
- 이 규칙은 후기에만 적용한다. 좋아요 집계와 다른 content 리소스에는 새 정책을 정하지 않았다.

## 5. 충돌 정리

| 기존 문구 | 처리 |
|---|---|
| content 저장소 README의 "Social 연동은 `social.relationship.events`… 조회 모델을 제안합니다" (83–84행 부근) | **이번 결정(D-V41-46)으로 대체됨.** 이벤트 기반 조회 모델을 만들지 않는다. content 저장소 README는 이 계약에 맞게 따로 고친다(ai-team 범위 밖) |
| OpenAPI `UserReviewVisibility`·`events/README.md`의 "임시 제한… Social v2 관계 조회 모델 후속 PR에서 연동" | 이번 PR에서 이 문서 참조로 교체 |
| social `events/README.md` 소비자 설명 | content는 relationship 이벤트 소비자가 아니다. user-service 소비는 유지 |
