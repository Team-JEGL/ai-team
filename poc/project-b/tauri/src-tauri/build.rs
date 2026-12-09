// G-5: 앱 명령을 AppManifest::commands로 권한 체계에 넣는다. 그러면 capability에서 허용한 창에서만 호출된다.
// 이 목록에 없는 명령은 기본적으로 모든 창에서 호출 가능하므로, invoke_handler의 모든 명령을 여기에 적는다.
const COMMANDS: &[&str] = &[
    "get_info", "get_state", "ui_ready", "login", "refresh_token", "logout", "token_read", "launch_dummy", "set_watch",
    "popup_click", "popup_close", "notify_local", "log_ui", "g5_report", "report_route", "check_update", "install_update",
];

fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)))
        .expect("tauri build script failed");
}
