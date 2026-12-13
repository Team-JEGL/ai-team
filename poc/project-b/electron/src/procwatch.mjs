// G-4 외부 프로세스: 런처가 직접 실행한 프로세스의 종료 감지 + 런처 밖에서 실행된 프로세스 감지(주기적 목록 조회).
import { spawn, execFile } from 'node:child_process';

/** 직접 실행. onExit(code, signal)는 종료 시 1회 호출된다. */
export function launch(command, args, { onExit, onOutput = () => {}, env } = {}) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], env: env ?? process.env, windowsHide: true });
  child.stdout.on('data', (d) => onOutput(String(d)));
  child.stderr.on('data', (d) => onOutput(String(d)));
  const exited = new Promise((resolve) => {
    child.on('exit', (code, signal) => {
      onExit?.(code, signal);
      resolve({ code, signal });
    });
    child.on('error', (err) => {
      onExit?.(null, `spawn error: ${err.message}`);
      resolve({ code: null, signal: err.message });
    });
  });
  return { pid: child.pid, child, exited };
}

/** 명령줄에 marker가 들어 있는 프로세스 pid 목록. 운영체제 도구만 쓴다.
 *  Windows: 조회용 powershell.exe 자신의 명령줄에도 marker가 들어가므로 $PID로 제외한다. */
/** Windows 조회 스크립트. 조회하는 powershell.exe 자신($PID)은 결과에서 뺀다. */
export function windowsMarkerQuery(marker) {
  return `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${marker.replace(/'/g, "''")}*' } | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }`;
}

/** onQueryPid(pid): 목록 조회에 쓴 OS 도구 프로세스(powershell.exe / ps)의 pid를 알린다(테스트용). */
export function listByMarker(marker, platform = process.platform, { onQueryPid } = {}) {
  return new Promise((resolve) => {
    const done = (err, stdout) => {
      if (err) return resolve([]);
      const pids = [];
      for (const line of String(stdout).split(/\r?\n/)) {
        const m = line.trim().match(/^(\d+)\s+(.*)$/);
        if (m && m[2].includes(marker) && Number(m[1]) !== process.pid) pids.push(Number(m[1]));
      }
      resolve(pids);
    };
    if (platform === 'win32') {
      const child = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', windowsMarkerQuery(marker)], { windowsHide: true, timeout: 10_000 }, done);
      onQueryPid?.(child.pid);
    } else {
      const child = execFile('ps', ['-axo', 'pid=,command='], { timeout: 10_000 }, done);
      onQueryPid?.(child.pid);
    }
  });
}

/** 주기 감시: 새로 보인 pid와 사라진 pid를 알린다. ownPids()에 든 pid는 런처 실행분으로 표시한다. */
export function watchExternal(marker, { intervalMs = 3000, onSeen, onGone, ownPids = () => new Set() } = {}) {
  let known = new Set();
  let stopped = false;
  let timer;
  const tick = async () => {
    const now = new Set(await listByMarker(marker));
    if (stopped) return;
    for (const pid of now) if (!known.has(pid)) onSeen?.(pid, ownPids().has(pid));
    for (const pid of known) if (!now.has(pid)) onGone?.(pid);
    known = now;
    timer = setTimeout(tick, intervalMs);
  };
  tick();
  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
