# Platform Requirements — v3.0

이 문서는 기능 범위를 정한다. v3 원문 §2(프로젝트 구분), §6(서비스별 상세 요구사항), §12(제외 기능)을 1장에 그대로 옮겼다. 2장은 v1.0.0 요구사항이며 v3와 충돌하지 않는 세부 요구로 계속 유효하다.

## 0. v1.0과 v3.0의 충돌 정리

v3가 우선한다. 아래 v1.0 문장은 v3에 의해 바뀌었다.

| v1.0 문장 | v3.0 기준 | 근거 |
|---|---|---|
| 제외: 아이템·인벤토리·상점 | 포함 (asset-service, commerce-service) | v3 §5, §6.11, §6.12 |
| 제외: 사용자 간 재화 거래 | 포인트 이전·선물·교환은 포함. 현금 결제와 포인트 환전만 제외 | v3 §6.11 Wallet, §6.12, §12 |
| 제외: 친구·팔로우 | 팔로우·그룹은 포함. 실시간 채팅과 일반 DM은 제외 | v3 §6.3, §12 |
| 제외: 게시글·댓글 | 일반 게시판은 계속 범위 밖이다. 숙의 의견, 문서, 질문·반론(deliberation)과 활동 피드(social)는 포함 | v3 §6.3, §6.9 (범위 경계 확인 Q-15) |
| 배지 = 독립 Badge Service | Reward Service 소유 | v3 §8 |
| 포인트 = Reward Service 원장 | Asset Service 소유 (Reward는 지급 조건·지급량 결정) | v3 §6.11, §6.13, §8 |
| 알림: 사용자 Discord 제외 | Discord·카카오톡 연동 포함 (공식 API, 승인된 권한 범위) | v3 §6.14 |
| 프로필: 대표 배지, 획득 배지, 챌린지 완료 기록, 레벨 및 누적 경험치 | 원본은 각 도메인 소유. user-service는 조회 모델로만 제공 | v3 §6.2, §8 |

## 1. v3.0 요구사항 (원문)

### 2. 프로젝트 구분

다음 프로젝트의 책임을 명확하게 분리한다.

- **AI Team:** AI 개발팀 구성 및 개발 자동화
- **Common Platform:** 여러 프로젝트에서 사용하는 공통 플랫폼
- **Project-C:** 크리처 및 가상 세계 콘텐츠 프로젝트

Project-C의 전용 비즈니스 로직을 Common Platform에 포함하지 않는다.

Project-C 및 향후 신규 프로젝트는 Common Platform의 API와 이벤트 계약을 통해 공통 기능을 사용한다.

### 6. 서비스별 상세 요구사항

#### 6.1 Auth Service

사용자 인증 및 계정 관리를 담당한다.

- OAuth 2.0
- OIDC
- JWT
- 소셜 로그인
- 계정 관리
- 인증 및 인가
- 외부 계정 연결
- 계정 이용 제한 및 정지 연동

기존 구현과 인증 계약을 우선 유지한다.

#### 6.2 User Service

사용자 자체의 정보 및 설정을 관리한다.

- 사용자 프로필
- 닉네임 및 자기소개
- 프로필 이미지
- 다른 사용자 프로필 조회
- 사용자 검색
- 언어 및 시간대
- 개인정보 및 공개 범위 설정

레벨, 경험치, 포인트, 아이템의 원본 데이터는 해당 도메인에서 소유한다.

#### 6.3 Social Service

사용자 관계 및 그룹을 관리한다.

Modules:

- Relationship
- Group
- Invitation
- Recommendation Letter
- Social Feed
- Privacy

Features:

- 팔로우 및 언팔로우
- 팔로워 및 팔로잉 목록
- 맞팔로우
- 팔로우 요청
- 차단 및 뮤트
- 그룹 생성 및 관리
- 그룹 구성원 및 역할
- 그룹 가입 및 초대
- 활동 피드
- 범용 추천서 발송 및 수신

추천서는 콘텐츠에 한정하지 않는다.

추천 대상:

- Content
- User
- Group
- Challenge
- Competition
- Schedule
- Collection
- Deliberation
- Service
- External Project Resources

개인과 그룹 사이의 모든 발송 조합을 지원하도록 설계한다.

하나의 추천서에 여러 종류의 리소스를 포함할 수 있다.

추천 사유, 보낸 추천서, 받은 추천서, 읽음, 반응, 수신 정책을 지원한다.

그룹 명의로 발송할 경우 실제 실행 사용자와 그룹 권한을 기록한다.

추천과 초대를 구분한다. 추천서 수신만으로 그룹 가입이나 일정 참석이 자동 확정되지 않는다.

실시간 채팅 및 일반 DM은 현재 개발 범위에서 제외한다.

#### 6.4 Content Service

다양한 콘텐츠 및 사용자 취향 정보를 관리한다.

콘텐츠 범위:

- Movie
- Animation
- Series
- Music
- Game
- Book
- Sport
- Exercise
- Education
- Travel
- Experience
- Custom

콘텐츠 카테고리는 확장 가능한 구조로 설계한다.

Features:

- 콘텐츠 카탈로그
- 카테고리 및 태그
- 콘텐츠 검색
- 외부 API 및 식별자 연동
- 콘텐츠 상하위 관계
- 콘텐츠 등록 및 검수
- 좋아요 및 평점
- 개인별 콘텐츠 순위
- 카테고리별 순위
- 사용자 정의 순위
- 컬렉션
- 관심 콘텐츠
- 공개 및 비공개 설정

콘텐츠와 실제 활동을 구분한다.

콘텐츠는 활동의 대상이며, Activity Service는 사용자가 수행한 활동을 기록한다.

#### 6.5 Recommendation Service

시스템 기반 추천을 담당한다.

- 콘텐츠 추천
- 사용자 추천
- 그룹 추천
- 챌린지 추천
- 토론 및 숙의 추천
- 취향 기반 추천
- 활동 기반 추천
- 팔로잉 기반 추천
- 인기 및 트렌드 추천
- 유사 사용자 분석
- 취향 일치율
- 추천 피드

개인 순위, 평점, 활동 기록 및 허용된 소셜 관계를 활용한다.

초기에는 규칙 기반 추천을 구현한다. 충분한 데이터가 확보된 후 고급 추천 알고리즘을 도입한다.

사용자 간 추천서의 원본 데이터는 Social Service가 관리한다.

#### 6.6 Activity Service

사용자가 실제로 수행한 활동과 인증 기록을 관리한다.

2026-12-10 사용자 요청 추가: 웹·Project-B 공통 홈 활동 위젯과 접속·활동 통계를 단계적으로 제공한다(D-V41-38). 1차는 E2-01 활동 기록 건수를 홈에 제공한다. 접속/추정 활동 시간, 마지막 접속 날짜, 연속 이용, 플랫폼별 일별 합계 그래프는 이후 Presence 통합 단계에서 PB-D-05/06·보존 기간 결정 후 제공한다. 서버 저장은 실시간 상태와 동의한 일별 합계로 한정한다(D-V41-70). 검증된 활동 기록과 접속 통계는 분리한다. 상세 요구사항 및 미결 정책은 [사용자 접속·활동 통계](USER_PRESENCE_AND_HOME_ACTIVITY.md)를 참조한다.

- 활동 정의 및 측정 단위
- 활동 기록
- 수동 활동 인증
- 외부 API 인증
- 인증 수준 및 출처
- 활동 통계
- 활동 기록 정정
- 활동 이력
- 중복 활동 방지
- 활동 이벤트 발행

예시:

- 영화 감상 완료
- 음악 청취
- 게임 플레이 및 승리
- 독서
- 운동
- 특정 장소 방문
- 토론 참여

Activity 이벤트는 Challenge, Recommendation, Schedule 등에서 활용할 수 있다.

각 도메인은 활동의 유효성과 자신의 정책을 검증한 후 반영한다.

#### 6.7 Challenge Service

목표 달성과 경쟁 활동을 관리한다.

Modules:

- Challenge
- Competition
- Participation
- Progress
- Contribution
- Result
- Governance Integration

챌린지 참여 범위:

- Individual
- Group
- Global

챌린지 유형:

- Completion
- Cumulative
- Recurring

공동 목표 달성 정책:

- 합계 달성
- 전원 달성
- 일정 비율 이상 달성
- 개인별 기여도

대결 유형:

- User vs User
- User vs Group
- Group vs User
- Group vs Group
- Multi-participant Competition

대결 측정 방식:

- 누적 점수
- 선착순
- 목표 달성률
- 평균 점수
- 순위
- 승리, 패배, 무승부

토너먼트와 리그는 후속 개발 대상으로 관리한다.

공동 챌린지는 Deliberation Service와 연동한다.

- 챌린지 제안
- 참여자 모집
- 운영 규칙 협의
- 기간 및 목표 변경 안건
- 활동 인증 이의 신청
- 부정 참여 심리
- 분쟁 조정
- 보상 분배 검토
- 최종 평가 및 회고

챌린지와 대결은 동일 서비스에 배치하되 각각의 비즈니스 모델과 판정 로직은 독립적으로 유지한다.

#### 6.8 Schedule Service

플랫폼 전체의 통합 일정 서비스를 담당한다.

- 개인 일정
- 그룹 일정
- 공식 일정
- 서비스 연동 일정
- 반복 일정
- 종일 일정
- 참석 및 불참
- 인원 제한 및 참석자 관리
- 타임존
- 일정 공개 범위
- 일간, 주간, 월간 캘린더
- 다가오는 일정
- 예약 알림

다음 도메인과 연동한다.

- Challenge
- Competition
- Content
- Social
- Deliberation
- Notification

일정 제안과 의견 수렴은 Deliberation Service를 이용한다.

챌린지와 숙의 절차의 실제 상태 및 마감 조건은 원본 도메인이 판단한다. Schedule Service는 해당 일정을 캘린더에 제공한다.

#### 6.9 Deliberation Service

범용 절차, 공동 의사결정 및 거버넌스 시스템을 담당한다.

토론과 재판을 별도 서비스로 분리하지 않는다.

**Procedure Engine + Template + Policy + Execution Integration** 구조로 설계한다.

지원 유형:

- Discussion
- Debate
- Decision
- Proposal
- Poll
- Recruitment
- Review
- Mediation
- Trial
- Governance

Core Modules:

- Procedure
- Stage
- Transition
- Participant
- Role
- Document
- Submission
- Argument
- Evidence
- Discussion
- Voting
- Evaluation
- AI Agent
- Resolution
- Execution
- Audit
- Archive

##### Procedure Engine

- 즉시 진행
- 예약 진행
- 개설일과 실제 진행일 분리
- 사전 준비 기간
- 단계별 시작일 및 종료일
- 단계별 허용 행동
- 조건에 따른 상태 전이
- 진행 중단 및 재개
- 기간 연장
- 단계별 참여 권한
- 결과 확정
- 후속 절차

초기에는 사전 정의된 템플릿과 제한된 상태 전이를 구현한다.

복잡한 병렬 단계, 조건부 분기, 커스텀 절차 편집기는 점진적으로 확장한다.

##### Participant & Role

- 개인 및 그룹
- 자유 참여
- 초대 참여
- 참여 신청
- 승인 참여
- 지정 참여자
- 무작위 선정
- 참여자 모집
- 참여 인원 제한
- 역할별 권한
- AI 참여자

역할 예시:

- Organizer
- Moderator
- Participant
- Applicant
- Claimant
- Respondent
- Witness
- Reviewer
- Juror
- Judge
- Observer
- AI Agent

##### Document & Submission

본 진행 이전에도 문서를 제출할 수 있어야 한다.

- 문서 직접 작성
- 파일 첨부
- 외부 링크
- 서비스 데이터 참조
- 문서 양식
- 제출 기한
- 문서 검토 및 보완 요청
- 문서 버전 관리
- 원본 보존
- 문서별 접근 권한
- 자료 공개 예약
- 문단 및 문장 인용
- 문서에 대한 질문과 반론

문서 유형 예시:

- 최초 주장서
- 반론서
- 추가 의견서
- 근거 자료
- 증거 자료
- 참고 자료
- 소명서
- 진술서
- 배상 신청서
- 엄벌 탄원서
- 선처 탄원서
- 합의 제안서
- 최종 의견서
- 이의 신청서

배상명령서, 판결문 등 공식 결과 문서는 승인된 권한자가 발행한다.

##### Discussion & Voting

- 자유 토론
- 찬반 토론
- 의견 작성
- 질문 및 답변
- 반론
- 주장 및 근거 연결
- 선택지 제안
- 다수결
- 특별 다수결
- 정족수
- 합의
- 심사위원 평가
- 배심원 평결
- 관리자 승인

결과에는 다수 의견뿐만 아니라 소수 의견, 합의점, 미합의점도 포함할 수 있어야 한다.

##### AI Participation

AI는 선택적으로 다음 역할을 수행한다.

- Moderator
- Participant
- Challenger
- Researcher
- Fact Checker
- Mediator
- Analyst
- Summarizer

AI 실행 조건:

- 특정 시점
- 특정 단계 시작 또는 종료
- 일정 수 이상의 의견 등록
- 사용자의 질문
- 자료 제출 마감
- 중간 분석
- 최종 보고서 생성

AI 의견과 사용자 의견을 명확하게 구분한다.

AI는 사실과 의견을 구분하고, 가능한 경우 근거와 출처를 제시한다.

AI가 단독으로 판결, 계정 제재, 자산 몰수, 보상 삭감을 결정하지 않는다.

AI의 문서 접근은 절차별 권한 범위로 제한한다. 비공개 증거와 개인정보를 외부 모델에 전달할 경우 별도의 보호 정책을 적용한다.

##### Resolution & Execution

결론과 실제 실행을 구분한다.

Resolution:

- Adopted
- Rejected
- Conditional
- Deferred
- Withdrawn
- No Consensus

Execution:

- Pending
- Approval Required
- Scheduled
- Executing
- Partially Completed
- Completed
- Failed

확정된 결과를 관련 서비스에 실행 요청으로 전달한다.

예시:

- 일정 제안 채택 → Schedule 일정 생성
- 챌린지 제안 채택 → Challenge 생성
- 기간 연장 의결 → Challenge 변경 요청
- 그룹 운영 규칙 의결 → Social 변경 요청 (v3 원문 보존. V4.1 D-V41-07에 따라 현재는 Community로 처리)
- 아이템 제안 채택 → Asset 등록 검토 요청
- 재판 결과 확정 → Moderation 제재 검토
- 거래 분쟁 해결 → Commerce 복구 요청

대상 서비스가 최종 권한과 유효성을 검증한다.

임의의 API 주소나 실행 코드를 사용자 정의 템플릿에서 직접 호출할 수 없도록 한다. 승인된 명령 및 실행 핸들러만 사용할 수 있어야 한다.

##### Governance

그룹, 챌린지, 대결 등 공동체의 운영에 공통적으로 활용한다.

- 안건 제안
- 참여자 모집
- 운영 규칙 협의
- 역할 변경
- 기간 및 목표 변경
- 공동체 투표
- 갈등 조정
- 부정행위 심리
- 보상 분배 검토
- 결과 이의 신청

일반 의사결정 권한으로 플랫폼 전체의 제재나 강제 자산 이전을 실행할 수 없어야 한다.

##### Template & Policy

절차 템플릿은 버전을 관리한다.

진행 중인 절차에는 생성 당시의 템플릿 버전을 적용한다.

재판은 일반 토론과 동일한 엔진을 사용하되 별도의 필수 정책을 적용한다.

- 적격 심사자 선정
- 이해관계 검증
- 증거 접근 제한
- 당사자 통지
- 소명 기회
- 최소 소명 기간
- 평결 및 결과 승인
- 항소 및 재심
- 감사 기록

일반 사용자가 재판 필수 절차나 권한 제약을 임의로 제거할 수 없어야 한다.

#### 6.10 Moderation Service

플랫폼 신고, 규정 위반 및 제재 정책을 담당한다.

- 사용자 및 리소스 신고
- 신고 접수
- 중복 및 악성 신고 검토
- 사전 조사
- 사건 관리
- 증거 보존
- Deliberation 재판 요청
- 판결 검토
- 제재 승인 및 요청
- 항소 접수
- 내부 신뢰도 정책
- 감사 기록

신고 대상:

- User
- Group
- Content
- Challenge
- Competition
- Recommendation Letter
- Schedule
- Deliberation
- Item
- Trade
- Auction

제재 종류:

- 경고
- 특정 서비스 이용 제한
- 거래 제한
- 자산 임시 동결
- 부정 활동 및 보상 검토
- 거래 복구 요청
- 계정 일시 정지
- 계정 영구 정지

신고 횟수만으로 사용자를 제재하지 않는다.

중대한 제재는 권한 있는 운영자의 승인을 요구한다.

재판 진행 및 평결은 Deliberation Service가 관리한다.

실제 제재 집행은 데이터의 소유 서비스에서 수행한다.

#### 6.11 Asset Service

아이템, 인벤토리 및 포인트를 통합 관리한다.

Modules:

- Item Catalog
- Inventory
- Wallet
- Asset Transaction
- Reservation
- Ledger

Item:

- 아이템 정의
- 아이템 유형 및 속성
- 희귀도
- 중첩 가능 여부
- 최대 수량
- 유효기간
- 사용 가능 여부
- 거래 가능 여부
- 판매 가능 여부
- 고유 아이템 식별자

Inventory:

- 사용자 인벤토리
- 아이템 보유 수량
- 아이템 지급
- 아이템 사용 및 소모
- 소유권 이전
- 아이템 잠금
- 획득 및 이동 이력

Wallet:

- 포인트 잔액
- 포인트 지급 및 차감
- 포인트 예약
- 예약 해제
- 포인트 이전
- 거래 원장

Item, Inventory, Wallet을 별도 배포 서비스로 분리하지 않는다.

동일 Asset Service 및 DB 트랜잭션 경계에서 관리한다.

포인트와 아이템 교환을 하나의 ACID 트랜잭션으로 처리한다.

중복 지급, 중복 결제, 중복 판매, 아이템 복제, 음수 잔액을 방지한다.

기존 Reward Service가 포인트 데이터를 소유하는 경우 마이그레이션 계획을 먼저 수립한다.

그룹 인벤토리 및 그룹 지갑은 후속 확장을 고려한다.

#### 6.12 Commerce Service

아이템이 유통되는 모든 상거래 기능을 담당한다.

Modules:

- Shop
- Marketplace
- Exchange
- Auction
- Gift
- Transfer
- Order
- Settlement
- Price History
- Transaction History

Features:

- 운영 상점 구매 및 판매
- 운영 상점에 아이템 판매
- 사용자 거래 시장
- 아이템 간 교환
- 아이템과 포인트 교환
- 선물
- 개인 및 그룹 간 이전
- 경매 등록
- 입찰
- 즉시 구매
- 낙찰 및 유찰
- 거래 정산
- 수수료
- 거래 이력
- 아이템 시세

경매 및 거래 진행 중 필요한 아이템과 포인트는 Asset Service에 예약한다.

최종 자산 이동은 Asset Service의 원자적 트랜잭션으로 처리한다.

Commerce는 거래 조건, 상태, 주문, 입찰, 낙찰 및 정산 요청을 관리한다.

수수료, 경매 기간, 입찰 단위, 종료 연장 정책은 설정 가능하도록 설계한다.

실제 수수료율 등의 운영 정책은 별도로 확정한다.

현금 결제 및 환전은 현재 범위에서 제외한다.

#### 6.13 Reward Service

보상 정책과 사용자 성장을 관리한다.

- Badge
- Achievement
- Experience
- Level
- Point Reward
- Item Reward
- Reward Grant
- Reward History

개인 및 그룹 챌린지와 대결 결과를 활용할 수 있어야 한다.

보상 종류:

- EXPERIENCE
- POINT
- BADGE
- ITEM

Reward Service는 지급 조건과 지급량을 결정한다.

포인트 및 아이템의 실제 지급은 Asset Service가 수행한다.

배지는 업적 증명으로 관리하며 일반 거래 아이템과 구분한다.

중복 지급 및 부정 보상 회수 정책을 설계한다.

#### 6.14 Notification Service

플랫폼의 통합 알림을 관리한다.

- 내부 알림
- 읽음 및 읽지 않음
- 예약 알림
- 알림 수신 정책
- 이메일 연동
- Discord 연동
- 카카오톡 연동

외부 메신저는 각 플랫폼의 공식 API와 승인된 권한 범위 내에서 연동한다.

추천서, 일정, 챌린지, 대결, 토론, 재판, 거래 및 경매 관련 알림을 지원한다.

실시간 채팅은 개발하지 않는다.

#### 6.15 Web BFF

프론트엔드에 필요한 통합 API를 제공한다.

- 통합 대시보드
- 통합 캘린더
- 다가오는 일정
- 사용자 프로필
- 콘텐츠 및 추천 피드
- 챌린지 및 대결
- 그룹 및 커뮤니티
- 숙의 및 재판
- 인벤토리 및 지갑
- 상점 및 경매장
- 알림

Web BFF에 핵심 도메인의 비즈니스 로직을 중복 구현하지 않는다.

### 12. 현재 개발 범위에서 제외하는 기능

- 실시간 채팅
- 일반 DM
- 음성 통화
- 영상 통화
- 현금 기반 아이템 거래
- 포인트 환전

후속 검토:

- 그룹 공동 인벤토리 및 지갑
- 토너먼트 및 리그
- 고급 추천 알고리즘
- 커스텀 절차 편집기
- 복잡한 병렬 워크플로우
- 독립 AI Gateway

초기 AI 연동은 공통 인터페이스 또는 모듈로 구현하고 사용량, 비용, 운영 필요성에 따라 독립 서비스로 분리한다.

## 2. v1.0.0 요구사항 (v3와 충돌하지 않는 범위에서 유효)
### 목적 및 범위
하나의 계정으로 여러 서비스와 콘텐츠를 이용하는 확장 가능한 공통 플랫폼을 구축한다. 웹 우선이며 Project-C 크리처 콘텐츠와 AI 개발팀 구축은 별개다.

포함: 인증, 프로필, 챌린지, 배지, 경험치, 레벨, 게임 재화, 알림, 관리자, 웹, 공통 라이브러리, 인프라 및 운영.
제외: 게임 클라이언트, Project-C, 아이템·인벤토리·상점, 현금 결제·환전·사용자 간 재화 거래, 친구·팔로우, 게시글·댓글, 모바일 앱, Kubernetes.

### 인증 및 계정
이메일/비밀번호 가입, 이메일 인증, Google/Kakao/Discord 로그인, 직접 계정 연동, 비밀번호 재설정, 다중 기기 및 세션별/전체 로그아웃, SSO, 일반 사용자 선택 MFA 및 관리자 필수 MFA, 탈퇴 및 비활성화. 공개 콘텐츠는 비로그인 조회 가능. 이메일만으로 자동 계정 통합 금지.

### 사용자 프로필
공통 사용자 ID, 닉네임, 이미지, 자기소개, 환경설정, 대표 배지, 획득 배지, 챌린지 완료 기록, 레벨 및 누적 경험치. 다른 서비스의 원본 데이터는 소유하지 않고 API 또는 이벤트 기반 조회 모델로 제공한다.

### 챌린지
관리자 생성 우선, 사용자 생성은 추후. 완료형·누적형·반복형, 직접/자동 참여, 직접 완료/시스템 이벤트 기반 진행, 상시/기간 한정형을 챌린지별 설정으로 지원한다. 허용된 진행 방식만 사용한다. 배지·XP·포인트를 선택적 보상으로 설정하고 동일 완료의 중복 지급을 방지한다.

### 배지
생성·수정·이미지 관리, 자동 지급 및 관리자 지급·회수, 배지별 중복 획득 정책, 선택적 등급, 공개/숨김, 획득 이력 및 대표 배지 연동. 챌린지에 종속되지 않고 다른 활동으로도 획득 가능하다.

### 경험치 및 레벨
활동별 XP 지급, 관리자 지급·정정, 변경 원장, 누적 XP 기반 레벨, 레벨별 필요 XP 테이블, 설정 가능한 최대 레벨, 선택적 레벨업 보상. XP는 소비하지 않으며 오류 정정 및 레벨 재산정 정책은 별도 결정한다. 순환 보상을 방지한다.

### 포인트
포인트는 플랫폼 공통 게임 재화이며 XP와 독립적이다. 자동 지급, 관리자 조정, 잔액 조회, 적립·차감 API, 지급·소비 원장, 중복 지급 및 동시 소비 방지, 유효기간 없음. 무료 획득 및 내부 사용 전용이며 소비가 XP나 레벨에 영향을 주지 않는다. 상점 등 실제 사용처와 정식 명칭은 추후 결정한다. 프로젝트별 독립 성장 및 재화 시스템도 허용한다.

### 알림
웹 내부 알림, 이메일, SSE, 읽음 상태 및 목록, 이메일 인증·비밀번호 재설정, 챌린지 완료·배지 획득·레벨업 알림. 사용자 Discord 및 모바일 Push는 제외하며 운영 장애 Discord 알림과 구분한다.

### 관리자 및 언어
platform-web 내부 관리자 페이지에서 계정 상태, 챌린지, 배지, XP·재화, 레벨 정책, 권한을 관리하고 감사 기록을 남긴다. 한국어 우선, i18n 확장 구조, 오류 코드와 표시 메시지 분리.

## V4.1 기능 요구 (원문, 2026-12-01)

V4.1 지침 5~10절 원문이다. 제목 수준만 낮췄다. v3 요구(1장)와 겹치는 영역은 V4.1이 최신 지시다. 기존 사용자 결정과 부딪히는 지점은 [DECISIONS](DECISIONS.md)의 "V4.1 충돌 목록"에 있고, 그 항목은 결정 전까지 기존 결정을 유지한다.

### 5. Community / Privacy

- 공통 CommunitySpace(type GLOBAL/CHANNEL/CREW/TEAM, parentId, rootChannelId, ownerRef, status, policyVersion), Membership, SpaceRole, Permission, SpacePolicy, ExternalBinding. ALL은 공용 활동 공간이며 전체 비공개 데이터 접근 권한이 아니다. 다중 가입 허용 방향. 채널 직속 팀 및 상위 가입 규칙은 상세 정책 후보.
- 채널 개설: 권한 유저, 권한 아이템 보유 유저, 승인된 AI 이벤트. 임시/숨김/초대형 채널 지원. 유형·발견·가입 정책 분리. DRAFT/SCHEDULED/ACTIVE/CLOSED/ARCHIVED 상태. 종료 시 진행 거래/퀘스트/일정을 정리하고 획득 보상은 유지, 기록은 접근/보존 정책 준수.
- 개설권 아이템은 Asset 예약→Community 생성 대기→Asset 확정→활성화; 실패 시 예약 해제 또는 보상 처리. 동일 요청 재처리 안전. 개설 완료 후 소유권은 Community 관리.
- 기존 Group 데이터/ID 계약을 보존하며 Social에서 Community로 점진 이전. 기존 데이터를 임의 GLOBAL로 공개하지 않는다. (V4.1 원문 보존. D-V41-07에 따라 social에는 Group을 구현하지 않고 처음부터 Community로 시작한다)
- 공개 가능한 리소스 공통 계약: ownerRef, homeSpaceRef, visibility(PUBLIC/PRIVATE/RESTRICTED), audienceScopeRef, policyVersion. PUBLIC은 지정 범위 내 공개이며 전역 공개와 다르다. PRIVATE=SELF. GLOBAL/CHANNEL/CREW/TEAM/SELF, FOLLOWERS/CUSTOM은 추가 대상 제한(교집합). 채널 생성 데이터는 기본 해당 채널, 하위 공간 생성 데이터는 해당 공간으로 좁힘. 공개 상한을 임의 확대하지 않으며 별도 명시적 공유 정책 적용.
- 접근 검증: 인증, 차단/제한, 현재 멤버십, 원본 공간 상한, 공개 상태/대상, 행동별 권한. 데이터 소유 서비스에서 검사. BFF/UI의 숨김만으로 대체 금지. 검색, 추천, 피드, 첨부, 캐시, 알림, AI 컨텍스트, 통계 및 외부 연동에도 동일 정책. 탈퇴/차단/권한 변경 즉시 또는 안전한 무효화 적용. 불확실하면 거부.
- 기본값 제안: 닉네임/프로필 이미지/대표 칭호/레벨은 GLOBAL(정책 내 사용자 변경 가능); 포인트/인벤토리/보유 칭호/능력/취향/개인 일정/퀘스트는 SELF; 후기/공동 활동은 생성/참여 공간; 증거는 사건 권한자. 공개 설정과 AI 개인화 동의는 별개. 정답, 숨은 아이템 속성, 내부 보안 정보는 공개 설정 대상 아님.
- Discord Guild 연동은 후속. 내부 Channel↔Guild, Crew/Team↔Role/Category/Channel 매핑을 별도로 관리. 계정 연결/역할 동기화/오류 및 철회 처리, 비공개 정보 자동 전송 금지. 실제 API 및 권한 계약 검토 필요.

### 6. Schedule / Notification

- 플랫폼/채널/크루/팀/개인/AI 일정 및 챌린지, 퀘스트, 경매, 재판의 시간 기반 마감·행사를 통합 캘린더에 제공한다. 즉시 조우는 알림 중심. ALL 공간과 통합 캘린더 조회 모드는 구분.
- Domain Event(Kafka), Adventure Event(이야기), Community Event(공간 행사), Calendar Event(시간 표현)를 혼동하지 않는다. 행사 원본 상태/기한은 해당 도메인 소유. Schedule은 sourceRef+occurrenceKey 고유키, 버전/취소/재처리 멱등 방식으로 투영. 개인 일정은 Schedule 원본.
- Schedule, ScheduleParticipant, ScheduleRecurrence, UserSchedulePreference, CalendarPreference, ReminderPolicy. 반복/종일/시간대/참석/인원 제한 및 공개 범위.
- 생성자/시스템 기본 중요도와 사용자별 override 분리. 사용자는 일정 단위 중요도를 수정/초기화할 수 있으며 타인의 일정에 영향 없음. 반복 회차/전체 설정 구분. 1~5단계 및 개별→팀→크루→채널→유형별 개인 설정→생성자→시스템 기본값(3)은 초기 추천 정책. 알림은 중요도와 별도 수정 가능, 필수 통지는 별도 정책. 발송 시 현재 접근 권한/일정 버전 재검증.
- 모두의 비서 AI: 일정 브리핑, 충돌 안내, 중요도/시간 제안, 모집, 마감 안내. 개인 설정 자동 변경은 사용자 승인 없이 수행하지 않는다.

### 7. Asset 확장 — 다중 재화, 권한 아이템, 귀속, 잠금 (최신 논의)

이 절은 Notion V4.1 저장 이후 추가 논의한 사항이다. 기능 방향은 구현 요구로 포함하고 세부 수치/거래/발행 정책은 미확정으로 관리한다.

#### 7.1 Wallet: 다중 재화

- 재화는 잔액과 원장, 아이템은 개체/수량과 소유 이력으로 관리하되 같은 Asset 트랜잭션 경계 유지.
- CurrencyDefinition(currencyId, code, issuerRef, scopeRef, precision, lifecycle, transfer/exchange/expiry policy, issuanceLimit), WalletBalance(ownerRef,currencyId), LedgerEntry, Reservation. 공통 P를 기본으로 채널/크루/팀/이벤트 전용 재화 확장 가능하게 설계. 발행/소각/잔액/거래 예약/환율 및 교환 정책 분리, 다른 재화 자동 환전 금지.
- 사용자/AI의 자의적 발행 및 환율 변경 금지. 공간별 발행 권한/쿼터, 만료 및 채널 종료 정산 정책. 현금 환전/실물 화폐 거래 제외. 고정 정밀도 정수 단위, 음수 잔액 및 이중 지급 방지. 재화별 원장 대사.
- 기존 Reward 포인트 원장 이전은 백필, 대사, cutover, 롤백 계획을 우선 작성. 활성 잔액 원본이 둘이 되지 않도록 한다.

#### 7.2 Item / Inventory

- ItemDefinition, ItemInstance, Stack, TransformationRule/History, Reservation, Ledger. 소모/기능/수집/재료/장식/퀘스트/미확인/기타/권한 부여형. 실제로 쓸모없는 아이템도 허용.
- 숨겨진 정체: 획득 시 결정, 이벤트 시 결정, 사용자 조건 기반 변환 지원. 감정/해독/복원/조합/성장/각성/시간 경과. 개체/계보/변화 이력 보존, 숨은 속성 비공개, 임의 AI 가격 결정 금지.
- 행위별 정책: tradable, exchangeable, giftable, sellable, auctionable, discardable, usable, transformable. 교환 불가 아이템 필수 지원. 기본값은 아이템 유형/정의에서 관리하고 개체 귀속·잠금으로 더 제한 가능. 거래/선물/경매 등 API 우회 방지.
- 귀속 모델 후보: 미귀속, 획득 시 개인 귀속, 사용 시 개인 귀속, 채널/크루/팀 귀속. 공간 귀속과 개인 귀속은 조합 가능하도록 검토. 거래 불가와 사용 불가를 혼동하지 않는다.

#### 7.3 Entitlement Module

- 채널 개설권은 재화가 아닌 인벤토리 아이템. 크루 개설권, 입장권, 상점 이용권, 경매 개최권 등 동일한 효과 모델 활용.
- 소모형/소유형/영구 해금형/기간형/횟수형/조건형 효과 지원 방향. EntitlementDefinition, ItemEffect, Redemption/UsageHistory. 실제 권한 부여와 기능 검증은 해당 도메인(Community/Commerce/Adventure 등) 소유. 아이템이 플랫폼 관리자 권한이나 타인 데이터 접근권을 부여하지 않음.
- 개설 성공 시 소모, 실패 시 보존. 소유형은 양도/만료 시 권한 재검증. 영구 권한과 아이템 소유권 분리. 사용자의 잠금과 거래 예약을 확인. 효과 사용은 서버에서 검증하고 idempotency key로 중복 방지.

#### 7.4 User Lock / System Lock

- 사용자가 인벤토리의 아이템을 직접 잠금/해제할 수 있어야 한다. 잠금은 아이템의 원래 거래 정책을 변경하지 않는다. 교환 불가 아이템을 잠금 해제해도 교환 불가.
- User Lock과 Trade/Auction/Quest/Admin 등 시스템 잠금·예약을 분리한다. 여러 잠금 동시 존재 가능. 사용자 잠금 해제는 자기 잠금만 제거; 거래/경매 등 시스템 예약은 해당 워크플로만 해제.
- 잠금 중 열람/허용된 전시/이벤트 조건 검사 가능. 기본 보호 정책 제안: 판매/선물/교환/경매/버리기/소모/조합/변환 금지, 변환 이벤트는 사용자 해제 및 확인 후 실제 변환. 강제 정책상 처리(만료/정정 등)는 별도 정책과 감사 필요.
- 일괄 판매/분해/선물은 잠긴/귀속된/행위 금지 아이템을 자동 제외하고 결과를 표시한다. Stack 일부 잠금은 잠긴 수량을 분리하거나 별도 수량 모델로 구현하여 우회 방지.
- 모든 자산 이동에서 소유권, 현재 버전, 행위 정책, 귀속, 잠금/예약, 공간 권한 검증과 변경을 동일한 DB 트랜잭션으로 실행한다. 낙관/비관 잠금과 재시도, 원장, 감사 이력. 동일 요청 중복/동시 판매 방지.

### 8. Reward / Adventure

- 보상 종류 TITLE/BADGE/ITEM/POINT/EXPERIENCE. Reward는 지급 정책/이력, XP/레벨/칭호/배지 소유. Asset은 실제 포인트/아이템 지급. AI/시스템/운영자의 지급은 권한, 쿼터, 정책 버전, 사유, 멱등키 검증. 부분 실패 재개 및 보상 처리. 퀘스트 해금은 Adventure, 권한은 각 소유 도메인.
- 칭호는 부여받은 것만 사용, 대표 칭호 1개 추천. 사용자 간 칭호 부여 기능은 구조/테스트만 구현하고 UI 및 API feature flag 기본 OFF. AI는 허용 범위 내 칭호·배지·아이템 등 지급 요청 가능.
- Adventure: EventDefinition/Version, Trigger, ConditionGroup, Occurrence, Encounter, Choice, ActionPlan, QuestDefinition/Version, QuestNode/Edge, QuestInstance. 도메인 이벤트/스케줄/직접 행동 기반. AND/OR 조건, 제한 확률, 공간/아이템/학습 인증/능력/배지/칭호/선행 퀘스트 등. 관련 후보만 검사, 확률 재추첨 금지, 중복/쿨다운/연쇄 깊이/실행량 제한.
- Quest 상태 LOCKED/AVAILABLE/IN_PROGRESS/COMPLETED/FAILED/EXPIRED/ABANDONED. 선택지 분기와 동시성 검증, 버전 고정, 개인/그룹/전체 확장. Challenge는 현실 목표, Quest는 이야기, Deliberation은 공동체 절차.
- 필수 E2E: 평범한 돌멩이 보유→광부 AI 조우→잠금/소유권 검증→감정→희귀 원석 또는 일반 돌. 알 수 없는 그림 종이 + 아랍어 학습 인증 및 독해 평가→해독→첩자의 계획서→가상 이야기 분기→보상. 실제 위해/불법 행동은 요구하지 않는다. 임시 시장 채널 개설 및 기간 종료 포함.
- 초기 규칙/템플릿 기반; AI는 연출과 대사. 이후 운영 검수된 제한 DSL 및 AI 동적 이벤트 초안. AI가 경제/권한/데이터를 직접 수정하지 못하도록 한다.

### 9. Activity / Recommendation

- ActivityRecord, VerificationPolicy, Evidence, Attempt, AssessmentSession, QuestionBank/Version, Answer, DifficultyFeedback, SkillTaxonomy, SkillEstimate/History.
- 상태 SELF_REPORTED/PENDING/VERIFIED/NOT_VERIFIED/REVIEW_REQUIRED/INVALIDATED. 인증 실패는 활동 미수행/부정행위 확정이 아님. 퀴즈 통과도 실제 학습 시간·시청을 확정하지 않음. 일반 기록과 인증 기록 분리.
- 챌린지 생성 시 의미 태그/활동 범위/인증 방식 제안. 초기 진단→이전 영역별 결과 및 난이도→퀴즈→쉬움/적당/어려움 피드백→필요 시 중간 난이도 또는 동급 신규 문항 재평가. 취약 영역 기록, 재시도 제한 및 이의제기, 문항 오류 무효/재채점. 점수/시도 정책은 미확정.
- 콘텐츠별/회차별 근거 있는 문제은행, 검수된 문항 재사용, 객관식 서버 채점, 주관식 제한 AI 평가. 사진/영상/센서/API/상호/결과물/자율/복합 인증 확장. 문항 출처 및 라이선스 검토, 정답 노출 금지.
- 능력 프로필은 추정치와 불확실성을 표시하고 공인 자격처럼 표현하지 않는다. 개인 기록 및 민감 정보 보호. 검증된 활동만 요구 정책에 따른 보상/퀘스트 반영.
- Recommendation은 분야별 태그와 공통 취향 축, 통합 레이더 및 분야별 오버레이, 표본수/신뢰도, 교차 분야/그룹 추천. 6축 후보는 서사·감성, 판타지·탐험, 액션·긴장, 유머·힐링, 예술·창작, 전략·추리. 축 및 가중치 미확정. 취향/능력/성장 구분, 신고·재판 정보 제외, 공개와 개인화 동의 분리.

### 10. AI Agent / Admin Console

- 공식 AI(정보관, 심판, 모두의 비서, 판사/변호사, 사회자, 학자/평가관), 세계관 AI(광부/상인/고고학자/여행자 등). 공개 AI 표기, 프로필·성격·말투·도구·역할·공간·일정·기억·보상 권한. AI마다 상시 모델 구동하지 않고 단일 runtime과 작업 큐 활용.
- 정기 추천, 선택적 댓글, 멘션, 조우, 보상 요청, 일정 및 숙의 지원. 사용자별 기억 최소화/동의/삭제. 프롬프트 인젝션 및 권한 우회 방지. 중요 제재는 운영자 승인. AI 서비스와 개발 에이전트는 분리.
- AI Gateway: 모델 라우팅, 토큰(입력/출력/캐시/추론), 호출 수, 비용 추정·확정 대사, 단가 버전, 재시도/타임아웃, 캐싱, 큐, 예산 사전 예약 및 초과 차단, fallback/kill switch. 선택적 AI 기능이 중단되어도 핵심 서비스 정상 운영. 월 5만원 목표/10만원 상한은 예산 후보이며 실제 요금 및 부하 측정 후 운영자 확정. API 비용과 개발 구독료 별도.
- Admin backend 기능을 각 도메인 개발과 함께 구축. **Admin UI 역시 3절 승인 전 구현 금지.** 별도 Admin AppShell 및 최소 권한 RBAC, MFA 권장. 운영자/유저/콘텐츠/AI/이벤트/경제/신고/감사 역할 구분. 고위험 조치 승인·감사, DB 직접 수정 금지.

| Admin 메뉴 | 기능 |
| --- | --- |
| Dashboard | DAU/MAU, 가입, 인증률, 장애, 대기, 비용 |
| Users/Groups/Channels | 계정, 소속, 역할, 채널 생성/종료, 정지/복구 |
| Privacy/Permissions | 공개 정책, 권한 변경, 제한된 접근 감사 |
| AI Agents | 생성, 복제, 프롬프트/모델/권한/쿼터/일정, 테스트, 게시, 중지 |
| AI Usage | 토큰/호출/비용/오류/지연, 모델·서비스·AI·공간·기간별 집계, 예산 |
| Content/Activity/Assessment | 카탈로그, 인증 정책, 문제은행, 검수/무효/재채점/이의 |
| Challenges/Schedule | 챌린지, 대결, 일정, 기본 중요도, 동기화 오류 |
| Rewards | 칭호/배지/지급 정책/이력/회수 |
| Assets/Commerce | 재화 발행/원장/시세, 아이템 정의/귀속/잠금/개설권/변환, 거래·경매 |
| Adventures | 이벤트/퀘스트 편집, 조건/효과/분기, 시뮬레이션, 검수/게시 |
| Deliberation/Moderation | 절차, 신고, 재판, 항소, 제재 |
| Operations/Settings | Kafka lag/DLQ, 큐, 상태, feature flags, 감사, Discord 연동 |

AI 제작 DRAFT→샌드박스→검수→PUBLISHED→PAUSED/RETIRED. 샌드박스 실지급·게시 금지, 설정 버전 및 롤백. 이벤트 제작도 조건/효과/분기→시뮬레이션→공급량·보상 검증→승인→게시. 관리자 조치 actor/target/reason/time/before-after/requestId 기록, 민감 원문 로그 최소화. 채널 소유자 관리 화면은 플랫폼 관리자와 다른 권한 경계.

## AI Management Center 추가 요구사항

V4.1 §8·§10의 AI Agent, AI Gateway, 관리자 운영 기능을 [AI Management Center 설계 초안](AI_MANAGEMENT_CENTER.md)으로 통합한다. 기존 §10의 AI Agents와 AI Usage 메뉴는 각각 AI Users와 Usage & Billing으로 연결한다.

| ID | 요구사항 |
| --- | --- |
| AMC-R1 | 공통 Gateway에서 외부/로컬 연결과 키 등록·교체·폐기·테스트, 제공자/모델 활성화, 기본 및 AI 유저/기능별 모델·Fallback, 토큰·빈도·타임아웃, 장애/Rate Limit, 암호화·마스킹을 관리한다. Fallback은 승인 범위, 데이터 처리, 기능 호환과 비용 예약에 종속된다. |
| AMC-R2 | 전체/제공자/모델/AI 유저/기능/이벤트·트리거/작업 유형별 중단 및 재개와 전역 Kill Switch를 제공한다. 활동 기간 종료, 관리자 중단, 예산 초과, 제공자 장애를 구분한다. 재개는 대기 작업·보상 요청의 만료와 승인·권한을 다시 검증한다. AI 원천 요청에만 펜스와 판정 불가 시 차단을 적용한다. 일반 유저 경로는 AI 제어 저장소 장애 중에도 계속 처리한다. |
| AMC-R3 | 네 토큰 종류와 호출·성공/실패·이미지 비용, 제공자/모델/AI 유저/기능 및 일·주·월 통계와 이력을 제공한다. 목표·최대·개별 예산, 사전 경보, 동시 예약·신규 유료 호출 차단, 실제 청구 대사와 목표 초과 대응을 제공한다. |
| AMC-R4 | AI 유저는 공통 프로필과 공개 AI 표기, 버전별 모델·성격·프롬프트·기억·관심·권한·등장/활동 기간·한도·예산·트리거/보상 권한을 사용한다. 실행·지급 이력과 롤백을 제공하며 공통 Runtime과 큐에서 운영한다. AI 유저별 상시 모델 프로세스는 두지 않는다. |
| AMC-R5 | 신규 AI 유저/배지/칭호/아이템, 보상 정책, 고위험 권한 변경은 샌드박스·엄격한 사전 심사·최종 검수 후 적용한다. 비용과 경제적 영향, 승인·거절·수정 요청, 권한·설정·집행 감사를 지원한다. Reward/Asset의 기존 지급 권한과 멱등성을 적용한다. |
| AMC-R6 | 관리자 정보 구조는 설계 §3의 11개 메뉴를 사용한다. 현 작업은 화면 요구사항까지이며 구현은 V4.1 §3에 따른 사용자 Figma 승인 범위로 제한한다. 설계 §4의 세 항목은 사용자 승인 전 운영 설정에 적용하지 않는다. |
| AMC-R7 | 게시물·멘션·이벤트 등 비신뢰 데이터를 지시와 분리하고, 사용자 입력의 영속 기억·프롬프트 승격을 차단한다. 공개 전 출력 모더레이션을 적용하고 서버 측에서 도구·보상 권한을 집행한다. 직접·간접 인젝션, 기억 오염, 공개 검사 우회 및 무권한 도구·지급의 회귀를 검증한다. |
| AMC-R8 | 감사 DB에 append-only 권한과 해시 체인을 적용한다. 운영·조회 권한과 저장소 관리 권한을 분리하며 UPDATE·DELETE를 차단하고 감사 조회 자체를 감사한다. 권한 거부와 체인 무결성 위반 탐지를 검증한다. |
