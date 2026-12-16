//! Project-B Tauri 2 PoC 셸.
//! G-1 트레이 상주 + 창 닫힘 상태 SSE 수신, G-2 자체 알림 팝업, G-3 시스템 브라우저 로그인, G-4 외부 프로세스,
//! G-5 창별 권한(capabilities/*.json + build.rs AppManifest::commands), M-2 업데이트(update 빌드 오버레이에서만 활성).
//! 명령 이름·이벤트 모양은 Electron 셸(electron/src/main.mjs)과 같다. UI는 ui/ 공유.
use poc_core::{oidc, procs, sse};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

const CLIENT_ID: &str = "project-b-poc-desktop";
const MARKER: &str = "poc-dummy-app";
const KEYRING_SERVICE: &str = "dev.teamjegl.projectb.poc";
const KEYRING_USER: &str = "refresh-token";

fn mock_url() -> String {
    std::env::var("POC_MOCK_URL").unwrap_or_else(|_| "http://127.0.0.1:8787".into())
}
fn poc_root() -> PathBuf {
    std::env::var("POC_ROOT").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/../..")))
}

#[derive(Default)]
struct Inner {
    sse: String,
    logs: Vec<Value>,
    notifications: Vec<Value>,
    processes: Vec<Value>,
    watch: bool,
    ready_reported: bool,
    popup_seq: u64,
    popup_label: Option<String>,
}

#[derive(Default)]
struct Shared {
    inner: Mutex<Inner>,
    watcher: Mutex<Option<procs::Watcher>>,
    own_pids: Mutex<HashSet<u32>>,
    sse: Mutex<Option<sse::SseHandle>>,
}

/// UTC ISO-8601 (chrono 없이). UI는 문자열 11..19를 시각으로 쓴다.
fn now_iso() -> String {
    let ms = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as i64;
    let (secs, millis) = (ms.div_euclid(1000), ms.rem_euclid(1000));
    let (days, sod) = (secs.div_euclid(86_400), secs.rem_euclid(86_400));
    // Howard Hinnant civil_from_days
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    format!("{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}.{millis:03}Z", sod / 3600, sod % 3600 / 60, sod % 60)
}

/// 이벤트는 메인 창에만 보낸다(팝업 창에는 로그·상태를 흘리지 않는다, G-5).
fn emit(app: &AppHandle, payload: Value) {
    let _ = app.emit_to("main", "poc-event", payload);
}

/// 모의 서버로 측정용 보고를 보낸다. reqwest::blocking은 async 런타임 안에서 쓸 수 없으므로 별도 스레드에서 보낸다.
fn mock_send(path: String, body: Option<Value>) {
    let url = format!("{}{path}", mock_url());
    let _ = std::thread::spawn(move || {
        let c = reqwest::blocking::Client::new();
        let r = match body {
            Some(b) => c.post(url).header("content-type", "application/json").body(b.to_string()).send(),
            None => c.get(url).send(),
        };
        if let Err(e) = r {
            eprintln!("[warn] mock report failed: {e}");
        }
    })
    .join();
}
fn enc(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect()
}
fn app_version(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}
/// 메인 창 닫기 버튼 동작: hide(기본, 렌더러·웹뷰 유지) 또는 destroy(창 파괴). M-1·G-1에서 두 상태를 나눠 잰다.
fn close_mode() -> String {
    std::env::var("POC_CLOSE_MODE").unwrap_or_else(|_| "hide".into())
}

fn log(app: &AppHandle, message: impl Into<String>) {
    let message = message.into();
    let entry = json!({ "at": now_iso(), "level": "info", "message": message });
    {
        let s = app.state::<Shared>();
        let mut i = s.inner.lock().unwrap();
        i.logs.push(entry.clone());
        if i.logs.len() > 200 {
            i.logs.remove(0);
        }
    }
    println!("[info] {message}");
    let mut ev = entry;
    ev["type"] = json!("log");
    emit(app, ev);
}

/// Windows WebView2는 같은 환경을 쓰는 웹뷰끼리 브라우저 인자가 같아야 한다. 모든 창에 같은 값을 준다.
fn with_common_args<'a, R: tauri::Runtime, M: Manager<R>>(b: WebviewWindowBuilder<'a, R, M>) -> WebviewWindowBuilder<'a, R, M> {
    #[cfg(windows)]
    {
        b.additional_browser_args(
            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required",
        )
    }
    #[cfg(not(windows))]
    {
        b
    }
}

fn app_url(fragment: &str) -> WebviewUrl {
    // WebviewUrl::App은 앱 기준 URL에 문자열을 join하므로 '#...' 조각이 보존된다.
    WebviewUrl::App(PathBuf::from(format!("index.html#{fragment}")))
}

fn open_main(app: &AppHandle, route: &str) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        let _ = app.emit_to("main", "poc-event", json!({ "type": "navigate", "route": route }));
        return;
    }
    let b = WebviewWindowBuilder::new(app, "main", app_url(route)).title("Project-B PoC (Tauri)").inner_size(960.0, 640.0);
    if let Err(e) = with_common_args(b).build() {
        log(app, format!("메인 창 생성 실패: {e}"));
        return;
    }
    if let Some(w) = app.get_webview_window("main") {
        let app2 = app.clone();
        let w2 = w.clone();
        w.on_window_event(move |e| match e {
            tauri::WindowEvent::CloseRequested { api, .. } if close_mode() == "hide" => {
                api.prevent_close();
                let _ = w2.hide();
                log(&app2, "메인 창 숨김(닫기 버튼, 렌더러·웹뷰 유지)");
            }
            tauri::WindowEvent::Destroyed => log(&app2, "메인 창 파괴(앱은 트레이에 상주)"),
            _ => {}
        });
    }
}

/// 숨김 상태: 창과 웹뷰를 그대로 두고 보이지 않게만 한다.
fn hide_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.hide();
        log(app, "메인 창 숨김(렌더러·웹뷰 유지)");
    }
}

/// 파괴 상태: 메인 창과 팝업을 모두 파괴해 웹뷰 프로세스가 남지 않게 한다.
fn destroy_all_windows(app: &AppHandle) {
    close_popup(app);
    for (_, w) in app.webview_windows() {
        let _ = w.destroy();
    }
}

fn close_popup(app: &AppHandle) {
    let label = app.state::<Shared>().inner.lock().unwrap().popup_label.take();
    if let Some(w) = label.and_then(|l| app.get_webview_window(&l)) {
        let _ = w.destroy();
    }
}

fn show_popup(app: &AppHandle, n: Value) {
    let (label, ttl) = {
        let s = app.state::<Shared>();
        let mut i = s.inner.lock().unwrap();
        let mut rec = n.clone();
        rec["receivedAt"] = json!(now_iso());
        i.notifications.insert(0, rec);
        i.notifications.truncate(50);
        i.popup_seq += 1;
        (format!("popup-{}", i.popup_seq), n["ttlMs"].as_u64().unwrap_or(8000))
    };
    close_popup(app);
    let (w, h, margin) = (360.0, 120.0, 16.0);
    let data = json!({ "id": n["id"], "title": n["title"], "body": n["body"], "route": n["route"] }).to_string();
    let g5 = if n["g5"].as_bool() == Some(true) { "&g5=1" } else { "" };
    let mut b = WebviewWindowBuilder::new(app, &label, app_url(&format!("/popup?d={}{g5}", enc(&data))))
        .title("Project-B 알림")
        .inner_size(w, h)
        .decorations(false)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false) // 포커스를 뺏지 않는다
        .shadow(true)
        .visible(true);
    let mut requested = String::from("(모니터 정보 없음)");
    if let Ok(Some(m)) = app.primary_monitor() {
        let sf = m.scale_factor();
        let wa = m.work_area();
        let x = (wa.position.x as f64 + wa.size.width as f64) / sf - w - margin;
        let y = (wa.position.y as f64 + wa.size.height as f64) / sf - h - margin;
        b = b.position(x, y);
        requested = format!("{x:.0},{y:.0} (scale {sf})");
    }
    match with_common_args(b).build() {
        Ok(win) => {
            let actual = win.outer_position().map(|p| format!("{},{}", p.x, p.y)).unwrap_or_else(|e| format!("알 수 없음({e})"));
            app.state::<Shared>().inner.lock().unwrap().popup_label = Some(label.clone());
            log(app, format!("팝업 표시: {} (요청 위치 {requested} / 실제 {actual})", n["title"].as_str().unwrap_or("")));
        }
        Err(e) => log(app, format!("팝업 생성 실패: {e}")),
    }
    let app2 = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(ttl));
        let current = app2.state::<Shared>().inner.lock().unwrap().popup_label.clone();
        if current.as_deref() == Some(label.as_str()) {
            close_popup(&app2);
        }
    });
}

fn handle_control(app: &AppHandle, action: &str) {
    log(app, format!("제어 이벤트: {action}"));
    match action {
        "hide-main" => hide_main(app),
        "destroy-main" => destroy_all_windows(app),
        "show-main" => open_main(app, "/"),
        "close-popup" => close_popup(app),
        // G-5 대조 실험: 메인 창의 /g5 화면이 민감 명령을 부르고, 결과 보고 뒤 셸이 g5 팝업을 띄운다.
        "g5-selftest" => open_main(app, "/g5"),
        "check-update" | "install-update" => {
            let a = app.clone();
            let install = action == "install-update";
            tauri::async_runtime::spawn(async move {
                let _ = do_update(a, install).await;
            });
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

fn start_sse(app: &AppHandle) {
    let (a1, a2) = (app.clone(), app.clone());
    let h = sse::spawn(
        format!("{}/events", mock_url()),
        move |ev| {
            let Ok(data) = serde_json::from_str::<Value>(&ev.data) else { return };
            // 창 생성은 이벤트 루프 스레드에서 한다.
            let app = a1.clone();
            let _ = a1.run_on_main_thread(move || match ev.event.as_str() {
                "notification" => show_popup(&app, data),
                "control" => handle_control(&app, data["action"].as_str().unwrap_or("")),
                _ => {}
            });
        },
        move |status| {
            a2.state::<Shared>().inner.lock().unwrap().sse = status.clone();
            emit(&a2, json!({ "type": "sse", "status": status }));
        },
    );
    *app.state::<Shared>().sse.lock().unwrap() = Some(h);
}

fn keyring_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER).map_err(|e| format!("keyring: {e}"))
}
fn load_refresh_token() -> Option<String> {
    keyring_entry().ok()?.get_password().ok()
}
fn storage_name() -> &'static str {
    if cfg!(target_os = "macos") {
        "keychain"
    } else if cfg!(windows) {
        "windows-credential-manager"
    } else {
        "secret-service"
    }
}

type CmdResult = Result<Value, String>;
fn arg<'a>(args: &'a Option<Value>, key: &str) -> Option<&'a Value> {
    args.as_ref().and_then(|a| a.get(key))
}

#[tauri::command]
fn get_info(app: AppHandle) -> Value {
    let session = std::env::var("XDG_SESSION_TYPE").unwrap_or_else(|_| {
        if std::env::var("WAYLAND_DISPLAY").is_ok() {
            "wayland".into()
        } else if std::env::var("DISPLAY").is_ok() {
            "x11".into()
        } else {
            "-".into()
        }
    });
    json!({
        "stack": "tauri",
        "appVersion": app.package_info().version.to_string(),
        "closeMode": close_mode(),
        "updater": updater_desc(&app),
        "version": format!("Tauri {} / WebView {}", tauri::VERSION, tauri::webview_version().unwrap_or_else(|e| format!("? ({e})"))),
        "platform": format!("{} {}", std::env::consts::OS, std::env::consts::ARCH),
        "session": session,
        "mockUrl": mock_url(),
        "storage": storage_name(),
    })
}

#[tauri::command]
fn get_state(app: AppHandle) -> Value {
    let s = app.state::<Shared>();
    let i = s.inner.lock().unwrap();
    json!({
        "sse": i.sse, "logs": i.logs, "notifications": i.notifications, "processes": i.processes,
        "watch": i.watch, "hasRefreshToken": load_refresh_token().is_some(),
    })
}

#[tauri::command]
async fn ui_ready(app: AppHandle, args: Option<Value>) -> CmdResult {
    match arg(&args, "window").and_then(Value::as_str) {
        Some("main") => {
            let first = {
                let s = app.state::<Shared>();
                let mut i = s.inner.lock().unwrap();
                !std::mem::replace(&mut i.ready_reported, true)
            };
            if first {
                mock_send(format!("/poc/ready?stack=tauri&window=main&version={}", enc(&app_version(&app))), None);
            }
        }
        Some("popup") => {
            // G-1 자동 확인: 팝업이 실제로 그려졌음을 모의 서버에 알린다.
            let id = arg(&args, "id").and_then(Value::as_str).unwrap_or("").to_string();
            mock_send(format!("/poc/ready?stack=tauri&window=popup&id={}", enc(&id)), None);
        }
        _ => {}
    }
    Ok(json!(true))
}

#[tauri::command]
async fn login(app: AppHandle) -> CmdResult {
    log(&app, "시스템 브라우저 로그인 시작");
    let a = app.clone();
    let r = tauri::async_runtime::spawn_blocking(move || {
        oidc::login_with_pkce(&mock_url(), CLIENT_ID, |u| a.opener().open_url(u, None::<&str>).map_err(|e| e.to_string()), Duration::from_secs(180))
    })
    .await
    .map_err(|e| e.to_string())??;
    let rt = r.tokens.refresh_token.clone().ok_or("refresh_token 없음")?;
    keyring_entry()?.set_password(&rt).map_err(|e| format!("보안 저장소 저장 실패: {e}"))?;
    let a = app.clone();
    let _ = app.run_on_main_thread(move || open_main(&a, "/login")); // 브라우저에서 앱으로 복귀
    log(&app, format!("로그인 성공(redirect {}), refresh token을 OS 보안 저장소({})에 저장", r.redirect_uri, storage_name()));
    let at = r.tokens.access_token.chars().take(6).collect::<String>();
    Ok(json!({ "ok": true, "accessTokenPreview": format!("{at}…"), "expiresIn": r.tokens.expires_in }))
}

#[tauri::command]
async fn refresh_token(app: AppHandle) -> CmdResult {
    let rt = load_refresh_token().ok_or("저장된 refresh token 없음")?;
    let t = tauri::async_runtime::spawn_blocking(move || oidc::refresh(&mock_url(), CLIENT_ID, &rt)).await.map_err(|e| e.to_string())??;
    if let Some(new_rt) = &t.refresh_token {
        keyring_entry()?.set_password(new_rt).map_err(|e| e.to_string())?;
    }
    log(&app, "refresh token 회전 완료");
    Ok(json!({ "ok": true, "accessTokenPreview": format!("{}…", t.access_token.chars().take(6).collect::<String>()) }))
}

#[tauri::command]
fn logout(app: AppHandle) -> CmdResult {
    let _ = keyring_entry()?.delete_credential();
    log(&app, "저장된 refresh token 삭제");
    Ok(json!(true))
}

/// 토큰 조회(G-5 민감 명령). 토큰 값은 돌려주지 않고 존재 여부와 저장소 이름만 준다.
#[tauri::command]
fn token_read() -> CmdResult {
    Ok(json!({ "present": load_refresh_token().is_some(), "storage": storage_name() }))
}

/// G-5 결과 보고. 메인 창 결과를 받으면 g5 팝업을 띄워 같은 명령을 팝업에서 부르게 한다.
#[tauri::command]
async fn g5_report(app: AppHandle, webview: tauri::WebviewWindow, args: Option<Value>) -> CmdResult {
    let results = arg(&args, "results").cloned().unwrap_or(Value::Null);
    let label = webview.label().to_string();
    // 보고한 창은 인자가 아니라 실제 발신 창 label로 정한다.
    let window = if label == "main" { "main" } else if label.starts_with("popup-") { "popup" } else { "unknown" };
    log(&app, format!("G-5 결과({window}): {results}"));
    mock_send("/poc/g5".into(), Some(json!({ "stack": "tauri", "window": window, "label": label, "results": results })));
    if window == "main" {
        let a = app.clone();
        app.run_on_main_thread(move || {
            show_popup(&a, json!({ "id": "g5-popup", "title": "G-5 권한 대조", "body": "팝업에서 민감 명령 호출 시험", "route": "/notifications/g5-popup", "ttlMs": 30000, "g5": true }))
        })
        .map_err(|e| e.to_string())?;
    }
    Ok(json!(true))
}

/// 메인 창 경로 보고(알림 클릭 → 해당 화면 이동 확인용).
#[tauri::command]
fn report_route(args: Option<Value>) -> CmdResult {
    let route = arg(&args, "route").and_then(Value::as_str).unwrap_or("").to_string();
    mock_send(format!("/poc/route?stack=tauri&route={}", enc(&route)), None);
    Ok(json!(true))
}

fn updater_desc(app: &AppHandle) -> Value {
    match app.config().plugins.0.get("updater") {
        None => json!({ "configured": false }),
        Some(c) => json!({
            "configured": true,
            "endpoints": c.get("endpoints"),
            "dangerousInsecureTransportProtocol": c.get("dangerousInsecureTransportProtocol").and_then(Value::as_bool).unwrap_or(false),
        }),
    }
}

/// M-2: 업데이트 확인(install=false) 또는 다운로드·적용·재시작(install=true). 결과는 모의 서버에 보고한다.
async fn do_update(app: AppHandle, install: bool) -> CmdResult {
    use tauri_plugin_updater::UpdaterExt;
    let desc = updater_desc(&app);
    let current = app_version(&app);
    let report = |phase: &str, detail: Value| {
        mock_send("/poc/update".into(), Some(json!({ "stack": "tauri", "phase": phase, "currentVersion": current, "updater": desc, "detail": detail, "os": std::env::consts::OS })));
    };
    if desc["configured"] != json!(true) {
        let e = "updater 미구성: update-build 오버레이 없이 빌드된 실행 파일".to_string();
        report("error", json!({ "error": e }));
        return Err(e);
    }
    let r: Result<Option<tauri_plugin_updater::Update>, String> = async { app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string()) }.await;
    let update = match r {
        Err(e) => {
            log(&app, format!("업데이트 확인 실패: {e}"));
            report("error", json!({ "step": "check", "error": e }));
            return Err(e);
        }
        Ok(None) => {
            log(&app, "업데이트 없음");
            report("checked", json!({ "available": false }));
            return Ok(json!({ "available": false, "currentVersion": current }));
        }
        Ok(Some(u)) => u,
    };
    let version = update.version.clone();
    log(&app, format!("업데이트 있음: {current} → {version}"));
    report("checked", json!({ "available": true, "version": version }));
    if !install {
        return Ok(json!({ "available": true, "version": version, "currentVersion": current }));
    }
    let mut total = 0usize;
    let r = update
        .download_and_install(|n, _| total += n, || report("downloaded", json!({ "version": version })))
        .await;
    match r {
        Err(e) => {
            let e = e.to_string();
            log(&app, format!("업데이트 적용 실패: {e}"));
            report("error", json!({ "step": "install", "error": e, "bytes": total }));
            Err(e)
        }
        Ok(()) => {
            log(&app, format!("업데이트 적용 완료({total} B), 재시작"));
            report("installed", json!({ "version": version, "bytes": total }));
            app.restart();
        }
    }
}

#[tauri::command]
async fn check_update(app: AppHandle) -> CmdResult {
    do_update(app, false).await
}

#[tauri::command]
async fn install_update(app: AppHandle) -> CmdResult {
    do_update(app, true).await
}

#[tauri::command]
fn launch_dummy(app: AppHandle, args: Option<Value>) -> CmdResult {
    let secs = arg(&args, "seconds").and_then(Value::as_u64).unwrap_or(10);
    let code = arg(&args, "exitCode").and_then(Value::as_i64).unwrap_or(0);
    let script = poc_root().join("dummy").join("poc-dummy-app.mjs");
    let node = std::env::var("POC_NODE").unwrap_or_else(|_| "node".into());
    let a = app.clone();
    let pid = procs::launch(&node, &[script.to_string_lossy().into_owned(), secs.to_string(), code.to_string()], move |pid, code| {
        a.state::<Shared>().own_pids.lock().unwrap().remove(&pid);
        {
            let s = a.state::<Shared>();
            let mut i = s.inner.lock().unwrap();
            for p in i.processes.iter_mut().filter(|p| p["pid"] == json!(pid)) {
                p["exitCode"] = json!(code);
                p["endedAt"] = json!(now_iso());
            }
        }
        log(&a, format!("더미 종료 감지: pid {pid}, code {code:?}"));
        emit(&a, json!({ "type": "process", "kind": "exited", "pid": pid, "code": code }));
    })?;
    {
        let s = app.state::<Shared>();
        s.own_pids.lock().unwrap().insert(pid);
        s.inner.lock().unwrap().processes.insert(0, json!({ "pid": pid, "startedAt": now_iso() }));
    }
    log(&app, format!("더미 실행: pid {pid}"));
    emit(&app, json!({ "type": "process", "kind": "started", "pid": pid }));
    Ok(json!({ "pid": pid }))
}

#[tauri::command]
fn set_watch(app: AppHandle, args: Option<Value>) -> CmdResult {
    let on = arg(&args, "on").and_then(Value::as_bool).unwrap_or(false);
    let s = app.state::<Shared>();
    if let Some(w) = s.watcher.lock().unwrap().take() {
        w.stop();
    }
    if on {
        let (a1, a2) = (app.clone(), app.clone());
        let w = procs::watch(
            MARKER.into(),
            Duration::from_secs(3),
            move |pid| {
                let own = a1.state::<Shared>().own_pids.lock().unwrap().contains(&pid);
                log(&a1, format!("프로세스 감지: pid {pid}{}", if own { " (런처 실행)" } else { " (런처 밖에서 실행)" }));
                emit(&a1, json!({ "type": "process", "kind": "external-seen", "pid": pid, "own": own }));
            },
            move |pid| {
                log(&a2, format!("프로세스 사라짐: pid {pid}"));
                emit(&a2, json!({ "type": "process", "kind": "external-gone", "pid": pid }));
            },
        );
        *s.watcher.lock().unwrap() = Some(w);
    }
    s.inner.lock().unwrap().watch = on;
    log(&app, format!("외부 프로세스 감시 {}", if on { "켜짐" } else { "꺼짐" }));
    Ok(json!(on))
}

// 창을 만드는 명령은 async로 둔다(Windows에서 동기 명령 안 창 생성은 교착 위험).
#[tauri::command]
async fn popup_click(app: AppHandle, args: Option<Value>) -> CmdResult {
    let route = arg(&args, "route").and_then(Value::as_str).unwrap_or("/notifications").to_string();
    let a = app.clone();
    app.run_on_main_thread(move || {
        close_popup(&a);
        open_main(&a, &route);
    })
    .map_err(|e| e.to_string())?;
    Ok(json!(true))
}

#[tauri::command]
async fn popup_close(app: AppHandle) -> CmdResult {
    let a = app.clone();
    app.run_on_main_thread(move || close_popup(&a)).map_err(|e| e.to_string())?;
    Ok(json!(true))
}

#[tauri::command]
async fn notify_local(app: AppHandle, args: Option<Value>) -> CmdResult {
    let a = app.clone();
    let id = format!("local-{}", SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis());
    let title = arg(&args, "title").and_then(Value::as_str).unwrap_or("로컬 테스트 알림").to_string();
    app.run_on_main_thread(move || show_popup(&a, json!({ "id": id, "title": title, "body": "서버 없이 만든 알림", "route": "/notifications", "ttlMs": 8000 })))
        .map_err(|e| e.to_string())?;
    Ok(json!(true))
}

#[tauri::command]
fn log_ui(app: AppHandle, args: Option<Value>) -> CmdResult {
    log(&app, arg(&args, "message").and_then(Value::as_str).unwrap_or("").to_string());
    Ok(json!(true))
}

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "메인 창 열기", true, None::<&str>)?;
    let notify = MenuItem::with_id(app, "notify", "테스트 알림", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &notify, &sep, &quit])?;
    let mut b = TrayIconBuilder::with_id("poc-tray")
        .tooltip("Project-B PoC (Tauri)")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "open" => open_main(app, "/"),
            "notify" => show_popup(app, json!({ "id": format!("tray-{}", now_iso()), "title": "로컬 테스트 알림", "body": "트레이 메뉴에서 만든 알림", "route": "/notifications", "ttlMs": 8000 })),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                open_main(tray.app_handle(), "/");
            }
        });
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    b.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(deprecated)] // updater 플러그인이 쓰는 ring 공급자와 맞춘다(PoC)
    let _ = rustls::crypto::ring::default_provider().install_default();
    let context = tauri::generate_context!();
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_opener::init());
    // updater는 update 빌드 오버레이(plugins.updater 설정)가 있을 때만 켠다. 기본 빌드에는 업데이트 설정이 없다.
    if context.config().plugins.0.contains_key("updater") {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }
    let app = builder
        .manage(Shared::default())
        // 진단용: 창마다 페이지 로드 완료를 로그로 남긴다(웹뷰가 UI를 못 그릴 때 원인 구분).
        .on_page_load(|webview, payload| {
            if let tauri::webview::PageLoadEvent::Finished = payload.event() {
                println!("[info] page loaded: {} {}", webview.label(), payload.url());
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_info, get_state, ui_ready, login, refresh_token, logout, token_read, launch_dummy, set_watch, popup_click, popup_close,
            notify_local, log_ui, g5_report, report_route, check_update, install_update
        ])
        .setup(|app| {
            build_tray(app)?;
            let handle = app.handle().clone();
            start_sse(&handle);
            if std::env::args().any(|a| a == "--background") {
                log(&handle, "--background: 창 없이 트레이로 시작");
            } else {
                open_main(&handle, "/");
            }
            Ok(())
        })
        .build(context)
        .expect("error while building tauri application");

    app.run(|app, event| {
        // 마지막 창이 닫혀도 종료하지 않는다(트레이 상주). app.exit(code)로만 종료.
        match event {
            RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
            RunEvent::Exit => {
                if let Some(h) = app.state::<Shared>().sse.lock().unwrap().take() {
                    h.stop();
                }
            }
            _ => {}
        }
    });
}
