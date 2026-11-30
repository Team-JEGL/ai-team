# Security
Spring Security 7 Authorization Server, OAuth 2.0/OIDC, Authorization Code + PKCE, Client Credentials, JWT, Resource Server, SSO. 프로토콜 자체 구현 금지.

불변 플랫폼 UUID v7을 사용자 ID 및 사용자 JWT sub로 사용한다. 이메일/닉네임은 식별자가 아니다. Access Token 15분, Refresh Token 30일, RS256, JWKS, Key Rotation, Refresh Token Rotation 및 재사용 감지·관련 세션 폐기. 서명, issuer, audience, 만료, 권한 검증. 이미 발급된 JWT 즉시 폐기 방식은 별도 검증한다.

BFF 서버 측 토큰 관리, 브라우저 토큰 직접 저장 금지, HttpOnly/Secure Session Cookie, 적절한 SameSite, CSRF 및 세션 고정 방어, 세션별/전체 로그아웃.

Argon2id 단방향 해시, 평문/복호화 가능 비밀번호 금지, 비용 파라미터 운영 환경 측정, 일회성 만료 재설정 토큰, 로그인 시도 제한. 이메일 가입 인증 필수. Google/Kakao/Discord 계정은 제공자 고유 ID 사용, 양쪽 소유권 인증 후 직접 연동, 이메일만으로 자동 병합 금지.

RBAC + 리소스 권한 검증. 초기 역할 USER, MODERATOR, ADMIN, SUPER_ADMIN; 세부 권한 매트릭스 미확정. UI 숨김만으로 권한 제어 금지. 일반 사용자 선택 MFA, 관리자 필수, 초기 TOTP, Passkey 추후 검토.

서비스별 Client ID/최소 Scope 및 자격 증명 분리, 사용자 권한 전달과 서비스 자체 인증 구분. 탈퇴 즉시 비활성화 및 이용 차단, 데이터별 삭제/익명화, 법적 보존 의무 검토, 개인정보 최소 수집, 민감정보 로그 금지.

개발·운영 권한 분리. AI 에이전트에 운영 서버 전체 관리자 권한을 부여하지 않는다. 운영 배포는 사용자 승인 후 지정 계정으로 실행한다.
