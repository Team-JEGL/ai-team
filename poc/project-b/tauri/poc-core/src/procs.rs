use std::collections::HashSet;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

/// 직접 실행하고 종료를 별도 스레드에서 기다린다. on_exit(pid, exit code).
pub fn launch(program: &str, args: &[String], on_exit: impl FnOnce(u32, Option<i32>) + Send + 'static) -> Result<u32, String> {
    let mut cmd = Command::new(program);
    cmd.args(args).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = cmd.spawn().map_err(|e| format!("spawn {program}: {e}"))?;
    let pid = child.id();
    std::thread::spawn(move || {
        let code = child.wait().ok().and_then(|s| s.code());
        on_exit(pid, code);
    });
    Ok(pid)
}

/// 명령줄에 marker가 들어 있는 프로세스 pid 목록(자기 자신 제외).
pub fn list_by_marker(sys: &mut System, marker: &str) -> HashSet<u32> {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cmd(UpdateKind::OnlyIfNotSet));
    let me = std::process::id();
    sys.processes()
        .iter()
        .filter(|(pid, p)| pid.as_u32() != me && p.cmd().iter().any(|a| a.to_string_lossy().contains(marker)))
        .map(|(pid, _)| pid.as_u32())
        .collect()
}

pub struct Watcher {
    stop: Arc<AtomicBool>,
}

impl Watcher {
    pub fn stop(&self) {
        self.stop.store(true, Ordering::SeqCst);
    }
}

/// 주기 감시. 새로 보인 pid는 on_seen, 사라진 pid는 on_gone.
pub fn watch(
    marker: String,
    interval: Duration,
    on_seen: impl Fn(u32) + Send + 'static,
    on_gone: impl Fn(u32) + Send + 'static,
) -> Watcher {
    let stop = Arc::new(AtomicBool::new(false));
    let stop2 = stop.clone();
    std::thread::Builder::new()
        .name("poc-procwatch".into())
        .spawn(move || {
            let mut sys = System::new();
            let mut known = HashSet::new();
            while !stop2.load(Ordering::SeqCst) {
                let now = list_by_marker(&mut sys, &marker);
                for pid in now.difference(&known) {
                    on_seen(*pid);
                }
                for pid in known.difference(&now) {
                    on_gone(*pid);
                }
                known = now;
                std::thread::sleep(interval);
            }
        })
        .expect("spawn watcher");
    Watcher { stop }
}
