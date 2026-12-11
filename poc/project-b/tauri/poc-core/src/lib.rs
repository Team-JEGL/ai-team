//! Project-B PoC 공통 로직(Tauri 셸에서 사용). GUI 크레이트에 의존하지 않는다.
//! - [`oidc`]: Authorization Code + PKCE(S256), 공개 클라이언트, 루프백 리디렉트(RFC 8252)
//! - [`sse`]: 창과 무관한 백그라운드 스레드 SSE 구독(재연결 포함)
//! - [`procs`]: 더미 프로세스 실행·종료 감지, 명령줄 표식으로 런처 밖 프로세스 감지

pub mod oidc;
pub mod procs;
pub mod sse;
