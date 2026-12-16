use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::sync::mpsc;
use std::time::Duration;
use url::Url;

#[derive(Debug, Clone)]
pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
}

fn random_b64(n: usize) -> String {
    let mut buf = vec![0u8; n];
    getrandom::fill(&mut buf).expect("OS RNG");
    URL_SAFE_NO_PAD.encode(buf)
}

pub fn pkce_pair() -> Pkce {
    let verifier = random_b64(32); // 43자
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    Pkce { verifier, challenge }
}

#[derive(Debug, Deserialize)]
pub struct Discovery {
    pub issuer: String,
    pub authorization_endpoint: String,
    pub token_endpoint: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct Tokens {
    pub access_token: String,
    pub refresh_token: Option<String>,
    pub id_token: Option<String>,
    pub expires_in: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct OAuthError {
    error: String,
    error_description: Option<String>,
}

fn http() -> reqwest::blocking::Client {
    reqwest::blocking::Client::builder().timeout(Duration::from_secs(15)).build().expect("http client")
}

pub fn discover(issuer: &str) -> Result<Discovery, String> {
    http()
        .get(format!("{issuer}/.well-known/openid-configuration"))
        .send()
        .and_then(|r| r.error_for_status())
        .map_err(|e| format!("discovery: {e}"))?
        .json()
        .map_err(|e| format!("discovery json: {e}"))
}

fn post_token(endpoint: &str, form: &[(&str, &str)]) -> Result<Tokens, String> {
    let res = http().post(endpoint).form(form).send().map_err(|e| format!("token: {e}"))?;
    let status = res.status();
    let text = res.text().map_err(|e| e.to_string())?;
    if !status.is_success() {
        let e: Option<OAuthError> = serde_json::from_str(&text).ok();
        return Err(match e {
            Some(e) => format!("token endpoint {status}: {} {}", e.error, e.error_description.unwrap_or_default()),
            None => format!("token endpoint {status}"),
        });
    }
    serde_json::from_str(&text).map_err(|e| format!("token json: {e}"))
}

/// 루프백 리스너. 127.0.0.1 임의 포트에서 /callback 요청 하나를 받는다.
pub struct Loopback {
    pub redirect_uri: String,
    rx: mpsc::Receiver<HashMap<String, String>>,
}

impl Loopback {
    pub fn start() -> Result<Self, String> {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("loopback bind: {e}"))?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let (tx, rx) = mpsc::channel();
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { continue };
                let mut line = String::new();
                if BufReader::new(&stream).read_line(&mut line).is_err() {
                    continue;
                }
                // "GET /callback?code=..&state=.. HTTP/1.1"
                let target = line.split_whitespace().nth(1).unwrap_or("/");
                let Ok(u) = Url::parse(&format!("http://127.0.0.1{target}")) else { continue };
                if u.path() != "/callback" {
                    let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    continue;
                }
                let params: HashMap<String, String> = u.query_pairs().into_owned().collect();
                let ok = params.contains_key("code") && !params.contains_key("error");
                let body = format!(
                    "<!doctype html><meta charset=\"utf-8\"><title>Project-B</title><body style=\"font-family:sans-serif;max-width:420px;margin:60px auto\"><h2>{}</h2><p>이 탭은 닫아도 됩니다.</p></body>",
                    if ok { "로그인 완료" } else { "로그인 실패" }
                );
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = tx.send(params);
                break; // 첫 콜백 하나만 받고 리스너를 닫는다
            }
        });
        Ok(Self { redirect_uri: format!("http://127.0.0.1:{port}/callback"), rx })
    }

    pub fn wait(&self, timeout: Duration) -> Result<HashMap<String, String>, String> {
        self.rx.recv_timeout(timeout).map_err(|_| "login timeout".to_string())
    }
}

pub struct LoginResult {
    pub tokens: Tokens,
    pub redirect_uri: String,
}

/// `open_browser`에 인가 URL을 넘겨 시스템 브라우저를 연다(테스트에서는 대역 주입).
pub fn login_with_pkce(
    issuer: &str,
    client_id: &str,
    open_browser: impl FnOnce(&str) -> Result<(), String>,
    timeout: Duration,
) -> Result<LoginResult, String> {
    let meta = discover(issuer)?;
    let pkce = pkce_pair();
    let state = random_b64(16);
    let nonce = random_b64(16);
    let lb = Loopback::start()?;
    let mut auth = Url::parse(&meta.authorization_endpoint).map_err(|e| e.to_string())?;
    auth.query_pairs_mut()
        .append_pair("response_type", "code")
        .append_pair("client_id", client_id)
        .append_pair("redirect_uri", &lb.redirect_uri)
        .append_pair("scope", "openid offline_access")
        .append_pair("state", &state)
        .append_pair("nonce", &nonce)
        .append_pair("code_challenge", &pkce.challenge)
        .append_pair("code_challenge_method", "S256");
    open_browser(auth.as_str())?;
    let cb = lb.wait(timeout)?;
    if cb.get("state") != Some(&state) {
        return Err("state mismatch".into());
    }
    if let Some(err) = cb.get("error") {
        return Err(format!("authorization error: {err}"));
    }
    if let Some(iss) = cb.get("iss") {
        if iss != &meta.issuer {
            return Err("issuer mismatch (RFC 9207)".into());
        }
    }
    let code = cb.get("code").ok_or("no code")?;
    let tokens = post_token(
        &meta.token_endpoint,
        &[
            ("grant_type", "authorization_code"),
            ("code", code),
            ("redirect_uri", &lb.redirect_uri),
            ("client_id", client_id),
            ("code_verifier", &pkce.verifier),
        ],
    )?;
    Ok(LoginResult { tokens, redirect_uri: lb.redirect_uri })
}

pub fn refresh(issuer: &str, client_id: &str, refresh_token: &str) -> Result<Tokens, String> {
    let meta = discover(issuer)?;
    post_token(&meta.token_endpoint, &[("grant_type", "refresh_token"), ("refresh_token", refresh_token), ("client_id", client_id)])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pkce_shape() {
        let p = pkce_pair();
        assert_eq!(p.verifier.len(), 43);
        assert_eq!(p.challenge.len(), 43);
        // RFC 7636 부록 B 예시 벡터
        let c = URL_SAFE_NO_PAD.encode(Sha256::digest(b"dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"));
        assert_eq!(c, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    }
}
