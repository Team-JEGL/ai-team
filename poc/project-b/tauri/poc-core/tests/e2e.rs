//! Tauri 셸이 쓰는 poc-core를 실제 모의 서버(mock-server/server.mjs, node 필요)에 붙여 검증한다.
use poc_core::{oidc, procs, sse};
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::time::Duration;

const CLIENT_ID: &str = "project-b-poc-desktop";

struct Mock {
    child: Child,
    base: String,
}
impl Drop for Mock {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn root() -> std::path::PathBuf {
    std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn start_mock() -> Mock {
    let mut child = Command::new("node")
        .arg(root().join("mock-server/server.mjs"))
        .env("POC_MOCK_PORT", "0")
        .stdout(Stdio::piped())
        .spawn()
        .expect("node 필요");
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let base = line.trim().rsplit(' ').next().unwrap().to_string();
    assert!(base.starts_with("http://127.0.0.1:"), "unexpected: {line}");
    Mock { child, base }
}

/// 시스템 브라우저 대역: 인가 페이지에서 '승인'을 제출하고 루프백 리디렉트를 따라간다.
fn fake_browser(base: String, decision: &'static str) -> impl FnOnce(&str) -> Result<(), String> {
    move |url: &str| {
        let url = url.to_string();
        std::thread::spawn(move || {
            let c = reqwest::blocking::Client::builder().redirect(reqwest::redirect::Policy::none()).build().unwrap();
            let page = c.get(&url).send().unwrap().text().unwrap();
            let req = page.split("name=\"req\" value=\"").nth(1).unwrap().split('"').next().unwrap().to_string();
            let res = c.post(format!("{base}/authorize/decision")).form(&[("req", req.as_str()), ("sub", "tester"), ("decision", decision)]).send().unwrap();
            assert_eq!(res.status().as_u16(), 302);
            let loc = res.headers()["location"].to_str().unwrap().to_string();
            c.get(loc).send().unwrap();
        });
        Ok(())
    }
}

#[test]
fn g3_login_pkce_loopback_and_refresh_rotation() {
    let m = start_mock();
    let r = oidc::login_with_pkce(&m.base, CLIENT_ID, fake_browser(m.base.clone(), "approve"), Duration::from_secs(10)).unwrap();
    assert!(r.redirect_uri.starts_with("http://127.0.0.1:"));
    let rt = r.tokens.refresh_token.clone().unwrap();
    assert!(r.tokens.id_token.is_some());
    let t2 = oidc::refresh(&m.base, CLIENT_ID, &rt).unwrap();
    assert_ne!(t2.refresh_token.unwrap(), rt);
    let reuse = oidc::refresh(&m.base, CLIENT_ID, &rt).unwrap_err();
    assert!(reuse.contains("invalid_grant"), "{reuse}");
}

#[test]
fn g3_login_denied() {
    let m = start_mock();
    let e = oidc::login_with_pkce(&m.base, CLIENT_ID, fake_browser(m.base.clone(), "deny"), Duration::from_secs(10)).err().unwrap();
    assert!(e.contains("access_denied"), "{e}");
}

#[test]
fn g1_sse_background_thread_receives_notification() {
    let m = start_mock();
    let (tx, rx) = mpsc::channel();
    let (stx, srx) = mpsc::channel();
    let h = sse::spawn(format!("{}/events", m.base), move |ev| tx.send(ev).unwrap(), move |s| {
        let _ = stx.send(s);
    });
    loop {
        if srx.recv_timeout(Duration::from_secs(5)).unwrap() == "open" {
            break;
        }
    }
    reqwest::blocking::get(format!("{}/notify?title=hello&id=n1", m.base)).unwrap();
    let ev = rx.recv_timeout(Duration::from_secs(5)).unwrap();
    assert_eq!(ev.event, "notification");
    assert!(ev.data.contains("\"title\":\"hello\""));
    h.stop();
}

#[test]
fn g4_launch_exit_code_and_marker_detection() {
    let (tx, rx) = mpsc::channel();
    let script = root().join("dummy/poc-dummy-app.mjs").to_string_lossy().into_owned();
    let pid = procs::launch("node", &[script, "1".into(), "3".into()], move |pid, code| tx.send((pid, code)).unwrap()).unwrap();
    let mut sys = sysinfo::System::new();
    assert!(procs::list_by_marker(&mut sys, "poc-dummy-app").contains(&pid));
    let (p, code) = rx.recv_timeout(Duration::from_secs(10)).unwrap();
    assert_eq!((p, code), (pid, Some(3)));
    let mut sys = sysinfo::System::new();
    assert!(!procs::list_by_marker(&mut sys, "poc-dummy-app").contains(&pid));
}
