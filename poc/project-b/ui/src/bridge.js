// 스택별 네이티브 기능을 같은 모양으로 감싼다. UI 코드는 이 파일만 본다.
//  - Electron: preload.cjs가 노출한 window.pocElectron
//  - Tauri: app.withGlobalTauri=true로 노출된 window.__TAURI__ (npm 의존성 없음)
//  - 브라우저(vite dev): 동작 확인용 가짜 구현

function tauriBridge(t) {
  return {
    stack: 'tauri',
    invoke: (cmd, args = {}) => t.core.invoke(cmd, { args }),
    // G-5: Tauri는 JS에서 부르는 경로가 하나뿐이다. 권한 판정은 Rust 쪽 capability가 한다.
    rawInvoke: (cmd, args = {}) => t.core.invoke(cmd, { args }),
    on: (cb) => {
      let unlisten = null;
      let cancelled = false;
      t.event.listen('poc-event', (e) => cb(e.payload)).then((u) => (cancelled ? u() : (unlisten = u)));
      return () => {
        cancelled = true;
        unlisten?.();
      };
    },
  };
}

function electronBridge(e) {
  return {
    stack: 'electron',
    invoke: (cmd, args = {}) => e.invoke(cmd, args),
    // G-5: 팝업 preload는 g5 대조 팝업에서만 원시 IPC(rawInvoke)를 노출한다. 판정은 메인 프로세스 발신자 검증.
    rawInvoke: (cmd, args = {}) => (e.rawInvoke ? e.rawInvoke(cmd, args) : e.invoke(cmd, args)),
    on: (cb) => e.on(cb),
  };
}

function browserBridge() {
  const listeners = new Set();
  const state = { sse: 'n/a (browser)', logs: [], notifications: [], processes: [], watch: false, hasRefreshToken: false };
  return {
    stack: 'browser',
    rawInvoke: async () => null,
    invoke: async (cmd) => {
      if (cmd === 'get_info') return { stack: 'browser', version: navigator.userAgent, platform: navigator.platform, session: '-', mockUrl: '-', storage: '-' };
      if (cmd === 'get_state') return state;
      if (cmd === 'popup_click') return true;
      return null;
    },
    on: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

export const bridge = window.__TAURI__ ? tauriBridge(window.__TAURI__) : window.pocElectron ? electronBridge(window.pocElectron) : browserBridge();
