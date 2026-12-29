# 결정 목록 (초안 v0.1.0-draft)

이 계약 초안은 아래 항목을 **정하지 않았다**. 계약 안에서는 구조만 예약하거나 `x-pending-decision`으로 표시했다.
- **D-B**: 비즈니스 정책. DECISIONS "미확정 비즈니스 정책" 원문 항목과, 계약 작성 중 추가로 드러난 정책(†). 추천안을 적지 않는다.
- **D-C**: 계약·기술 선택. 확정 스택·서비스 경계 안의 선택이며 이 초안의 **제안(기본값)**을 함께 적는다. 리뷰에서 승인/변경한다.
- **P**: 스택·서비스 경계·저장소 구조에 닿는 **제안**(DECISIONS 변경 관리 양식 대상). 이 초안은 아무것도 변경하지 않았다.

## D-B 비즈니스 정책 (미확정 — 사용자 결정)

| ID | 항목 | 출처 | 계약에서의 처리 | 막히는 작업 |
|---|---|---|---|---|
| D-B01 | 플랫폼 명칭 | DECISIONS | 식별자에 `team-jegl`·`platform` 사용, 표시명 없음 | WU-06b 표시 |
| D-B02 | 재화 정식 명칭. **확정: 기본 재화 정식 표시 이름 `G`(내부 `POINT` 유지), MN56 임시 `tmp-` 재화 데이터는 이관 없이 `DL-AS01a` 진행 시 별도 확인 후 폐기(Q-26, D-V41-116, 2026-12-25)** | DECISIONS | 계약 식별자는 `point`. 표시명은 i18n 리소스 | WU-06b 표시 |
| D-B03 | 활동별 XP/재화 지급량 | DECISIONS | 챌린지 `rewards[].amount`는 관리자 데이터(최소 1만 강제). 예시 수치 10은 픽스처 | WU-07/08 운영 값 |
| D-B04 † | 레벨업 보상의 내용·종류 및 순환 보상 차단 규칙 | PLATFORM_REQUIREMENTS "선택적 레벨업 보상", "순환 보상 방지" | 레벨업·배지 → XP 지급 경로를 **계약에 두지 않음**. `causationid` 체인만 준비 | WU-07 레벨업 보상 |
| D-B05 | 레벨별 필요 XP, 시작 레벨(0/1), 초기 최대 레벨 | DECISIONS | `LevelPolicy` 구조와 `levelPolicyVersion`만 정의, 값 없음 | WU-07 운영 값 |
| D-B06 | 재화 소비처 | DECISIONS | `POST /point-debits` 예약, 허용 클라이언트 없음 | 차감 기능 |
| D-B07 | 배지 등급 명칭·단계. **해소: 출시부터 배지 희귀도 표시 확정(D-V41-76, 2026-12-16), 희귀도 5단계 명칭(일반·고급·희귀·영웅·전설)과 배지·칭호 적용 확정(D-V41-76 보완·Duet-D06, 2026-12-24), 공개 항목 희귀도는 미획득자 포함 모두에게 표시(D-V41-113, 2026-12-24)** | DECISIONS | `tier`는 kebab-case 키 또는 null | WU-09 표시 |
| D-B08 | 도메인 | DECISIONS | `*.invalid` 자리표시자, URN 식별자 | WU-12 HTTPS, D-C05 |
| D-B09 | 반복 챌린지 초기화 시각/시간대 | DECISIONS | `recurrence` 구조 예약(`type: object|null`), RECURRING 생성 거부 허용 | WU-08 반복형 |
| D-B10 | 보상 회수 정책(배지 회수 포함). **배지·칭호 회수 확정(D-V41-59, 2026-12-15), XP·포인트 회수는 미결** | DECISIONS "보상 회수·정정" | `badge.award.revoked.v1` 예약만 | WU-09 회수, WU-11 |
| D-B11 | XP·재화 정정 및 레벨 재산정(하락 허용 여부) | DECISIONS "보상 회수·정정", PLATFORM_REQUIREMENTS | 원장 `amount ≥ 1`만, `reward.experience.corrected.v1` 예약 | WU-07 관리자 조정, WU-11 |
| D-B12 | 프로필 공개 범위(비로그인 노출, 타인 배지/완료 이력 공개). **타인 배지·칭호 컬렉션은 사용자 선택, 기본 본인만으로 확정(D-V41-64, 2026-12-15). 완료 이력은 미결** | DECISIONS | 공개 프로필 최소 필드, 타인 배지 이력 403(제안) | WU-05 공개 프로필, WU-09 |
| D-B13 | 개인정보 보존 기간·탈퇴 후 처리. **계정·본인 글·접속 기록의 기간만 확정(D-V41-124, 2026-12-29). D-B13과의 충돌은 미해결. 나머지는 보류 유지(D-V41-66, 2026-12-15 · D-V41-119, 2026-12-25: `DL-AI02`는 기능 flag OFF 완료, Wave 3 `DL-D01b`·`DL-D01c` 전 재결정)** | DECISIONS | `auth.account.withdrawn.v1`만, 서비스별 처리 미정 | WU-05/탈퇴 연동 |
| D-B14 † | 비밀번호 정책(최소 길이·구성·유출 비밀번호 차단) | SECURITY에 값 없음 | `password` 1~256자 기술 상한만 | WU-04a |
| D-B15 † | 닉네임 규칙(길이·허용 문자·중복 허용·변경 빈도) | PLATFORM_REQUIREMENTS에 값 없음 | 1~64자 기술 상한만 | WU-05 |
| D-B16 | 관리자 권한 매트릭스(역할 × 작업) | DECISIONS, SECURITY | AUTH_INTERFACE §6 표 **빈칸**, admin scope 존재만 예약 | WU-11 전체, 관리자 API |
| D-B17 † | 가입·재동의의 성인 기준과 문구. **확정(사용자 결정 2026-12-29): 성인은 만 19세 이상, 정식 전환 때 기존 사람 계정 전원 재동의.** 미결: 정식 문구(Duet 초안 검토 후 확정), 정식 버전 이후 문구가 바뀔 때의 재동의 | R-16 | 두 동의를 각각 필수로 받고 버전·서버 시각을 기록(AUTH_INTERFACE §11), 재동의는 Auth 화면과 토큰 발급 지점에서 강제(§12). 문구는 `tmp-` 버전 자리표시자 | 정식 문구: 정식 가입 개방과 재동의 강제. 거부자 탈퇴 경로와 탈퇴 즉시 차단 검증(R-17): 재동의 강제 |

## D-C 계약·기술 선택 (이 초안의 제안 — 리뷰 승인 필요)

| ID | 항목 | 제안 | 대안 |
|---|---|---|---|
| D-C01 | 다중 서비스용 사용자 토큰 `aud` 전략 | web-bff 사용자 토큰 `aud` = BFF가 호출하는 서비스 audience 배열, 각 서비스는 자기 값 포함 여부 + scope로 제한 | RFC 8707 resource 지시자로 서비스별 토큰 / RFC 8693 Token Exchange |
| D-C02 | 토큰 엔드포인트 클라이언트 인증 | `private_key_jwt`(RFC 7523) | `client_secret_basic`(단순, 비밀 회전 부담) |
| D-C03 | 프로필 생성 트리거 | `auth.account.activated.v1`(인증 완료 후) | `registered.v1`(미인증 계정도 프로필 생성) |
| D-C04 | 초기 닉네임 생성 규칙 | 서버 생성 임시 닉네임 + 첫 로그인 시 변경 유도 (형식은 D-B15 따름) | 가입 시 닉네임 입력 필수(auth→user로 전달할 경로 필요) |
| D-C05 | Problem `type`·`dataschema` 식별자 | `urn:team-jegl:…` URN | 도메인 확정 후 문서 URL(`https://…/problems/…`) |
| D-C06 | Access Token `typ: at+jwt` 검증 강제 | 발급 SHOULD, 검증 미강제(v1) | 강제(혼동 공격 방지 강화, 발급자 설정 검증 필요) |
| D-C07 | 서비스 전용 API 경로 | `/api/v1/…` + service scope로 구분, 외부 Nginx 라우팅에서 제외 | `/internal/v1/…` 별도 접두어 |
| D-C08 | 역할을 토큰 `roles` claim에 넣기 | 넣음(역할 변경은 최대 15분 지연 반영) | 서비스가 auth에 조회(지연 없음, 결합·부하 증가) |
| D-C09 | Idempotency-Key 보존 기간 | 24시간 | 서비스별 |
| D-C10 | 페이지 크기 기본/최대 | 20 / 100 | — |
| D-C11 | 공통 계약 파일 배포 | platform-common이 봉투·Problem 스키마·common-components를 버전 산출물로 배포 (→ P1) | 각 서비스 저장소에 복사본 유지 + CI 드리프트 검사만 |
| D-C12 | 가입 API의 계정 열거 방지 | 이미 가입된 이메일도 같은 202 응답, 기존 사용자에게는 안내 메일 | 409 반환(UX 단순, 열거 노출) |
| D-C13 | SSE 경로 | 브라우저 → web-bff(세션 쿠키) → notification-service 중계 | Nginx가 notification-service로 직접 라우팅(토큰을 브라우저에 줄 수 없으므로 별도 인증 필요) |
| D-C14 | 챌린지 보상 전달 | 완료 이벤트에 보상 스냅샷(`rewards`, `challengeVersion`) 포함 | reward/badge가 challenge API를 동기 조회(결합·장애 전파) |
| D-C15 | Phase 04 이전 최소 이메일 위치 | notification-service 골격에 `POST /api/v1/emails`만 먼저 구현(Phase 10에서 확장) (→ P2) | auth-service 내부 발송 후 Phase 10에서 이관 |
| D-C16 | DLT 명명 | `<topic>.dlt` | `<consumer-group>.<topic>.dlt` |
| D-C17 | 알림 표시 문구 | `category` + `params`를 클라이언트가 i18n 렌더링 | 서버가 `Accept-Language`로 렌더링한 `message` 포함 |
| D-C18 | SSE 재전송(`Last-Event-ID`) 범위 | 미읽음 + 최근 N건(N은 운영 측정 후) | 재전송 없음(목록 API로 보충) |
| D-C19 | 세션 폐기 전파 | OIDC Back-Channel Logout(`sid`) | BFF가 Refresh 실패로 감지(지연) |
| D-C20 | 내부망 JWKS 조회 | 내부 주소로 조회하되 `iss` 비교는 공개 issuer 문자열 | 내부·외부 동일 주소 |
| D-C21 | JWKS 캐시 TTL | 5분 + unknown kid 시 재조회(최소 간격 30초) | — |
| D-C22 | `acr` 사용 | 사용 안 함(MFA는 `amr`) | 단계별 `acr` 값 정의 |
| D-C23 | BFF 세션 쿠키 SameSite | `Lax` + CSRF 토큰 | `Strict`(외부 링크 진입 UX 저하) |
| D-C24 | 프로필 조회 모델 범위 | user-service는 레벨·누적 XP·배지 수·완료 수 요약만, 목록은 소유 서비스 API를 BFF가 조합 | user-service가 목록까지 복제 |
| D-C25 | 시스템 이벤트 기반 챌린지 진행 입력 | [Activity 계약 제안의 SYSTEM_EVENT 입력 목록](../activity-v0.1.0-draft/README.md#challenge-system_event-입력) (E3-02) | — |
| D-C26 | UUID 대문자 입력 | 거부(400) | 정규화 후 수용 |
| D-C27 | BFF CSRF 방식 | 세션에 묶인 동기화 토큰(`GET /session` 본문 → `X-CSRF-Token`) + Origin/Sec-Fetch-Site 확인 | Double-submit 쿠키 / SameSite=Strict 단독 |
| D-C28 | 조합 응답(`GET /me`) 부분 실패 | 필드 null + `degraded[]`, 계정 실패만 503 | 하나라도 실패하면 전체 503 |
| D-C29 | BFF 응답 스키마 | v1은 하위 서비스 스키마를 그대로 전달(`x-copied-from`, 드리프트 검사) | BFF 전용 뷰 모델(매핑 비용, 하위 변경 격리) |
| D-C30 | BFF 세션 쿠키 이름·유휴/절대 만료 | 이름 `__Host-session`(자리표시자). **만료 시간은 보안 정책이므로 제안 없음 — 사용자 결정** | — |
| D-C31 | 로그인 `returnTo` | 같은 출처 상대 경로만 | 허용 목록 URL |
| D-C32 | RP-Initiated Logout | `id_token_hint` 없이 `client_id`+`post_logout_redirect_uri`(OP 확인 화면 가능) | BFF가 서버 측에서 end_session 호출(OP 지원 여부 검증 필요) |
| D-C33 | 외부 경로 분리 | Nginx: `/api/` → web-bff, OP 경로 → auth-service, 내부 서비스·`/api/v1/auth/backchannel-logout` 외부 차단, 같은 출처라 CORS 없음 | BFF를 별도 서브도메인(CORS·쿠키 설계 변경) |
| D-C34 | 브라우저 요청 Idempotency-Key | 브라우저 생성 → BFF 그대로 전달 | BFF가 생성(브라우저 재시도 시 중복 위험) |
| D-C35 | 가입 동의 문구·버전 전달 | auth-service가 현재 문구·버전을 조회 API로 제공, 가입 요청은 본 버전을 회신, 불일치는 409 | 화면에 문구를 내장하고 auth 설정과 버전을 맞춤(문구 교체마다 동시 배포 필요) |
| D-C36 | 기존 계정 재동의 위치 | 인증·MFA 뒤 auth-service 화면에서 받고 인가·코드 교환·갱신에서 확인 | BFF API로 받기(동의 전 토큰 발급이 필요해 우회 위험) |
| D-C37 | 가입 요건 조회의 한도·시간 제한 | web-bff 출처별 60회/분·전체 600회/분·동시 8건·2초, auth-service 1200회/분·동시 16건·1초. 설정으로 변경(AUTH_INTERFACE §11.2) | 짧은 서버 캐시로 부하를 줄임(전환 직후 이전 문구 노출) |

## P 경계·구조 제안 (변경 아님 — 승인 시 DECISIONS 변경 관리 양식으로 처리)

| ID | 제안 | 이유 | 영향 |
|---|---|---|---|
| P1 | platform-common에 계약 산출물 모듈(예: `common-contracts`: 봉투·Problem JSON Schema, OpenAPI 공통 컴포넌트, 계약 테스트 헬퍼) 추가 | polyrepo에서 공통 스키마 단일 원본 유지 | ARCHITECTURE 공통 모듈 후보 목록에 1개 추가. 도메인 모델은 여전히 공유 안 함 |
| P2 | Phase 04 이전 "최소 이메일 전달"을 notification-service가 담당 | ROADMAP의 "Phase 10에서 통합"을 같은 계약으로 이어 이관 비용 제거 | notification-service 착수 시점이 Phase 04 이전으로 당겨짐(서비스 경계 변경 없음) |
| P3 | ~~web-bff API 계약을 다음 선행 산출물로 작성~~ → **초안 작성됨**(`web-bff/`, 2026-11-28) | platform-web·BFF 병렬 개발 | 리뷰·승인 후 WU-06a/b 착수 조건 충족 |

이 초안은 스택·서비스 경계·데이터 소유권을 변경하지 않았다. 발급자(ADR 009) 교체도 전제하지 않는다.

## 기술 검증 의존 (DECISIONS "기술 검증 필요" 중 계약에 영향 있는 것)

| 항목 | 계약 영향 |
|---|---|
| JWT 즉시 폐기 | AUTH_INTERFACE §4.2-8. 전체 로그아웃·비활성은 잔여 토큰 15분 위험. **탈퇴는 즉시 거절이 필수(§13)이며, 방식을 정하고 검증하기 전에는 탈퇴 기능과 재동의 강제를 켜지 않는다(R-17)** |
| Refresh Token 재사용 감지 | §4.3 |
| 발급자가 RFC 9068 claim(`roles`, `amr`, `sid`, `client_id`, `jti`)과 다중 `aud`를 발급할 수 있는지 | §4.1 — 불가하면 D-C01/D-C08 재검토 |
| Timeout/Retry/Circuit Breaker 수치 | §7, CONVENTIONS 멱등성 |
| 이메일 제공자 및 비용 | notification `/emails` 구현체 |
| Kafka 운영 보안(SASL_SSL+ACL) | 생산자 인증(§7) |
