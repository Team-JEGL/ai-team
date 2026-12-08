// Project-B Electron PoC 메인 프로세스.
// G-1 트레이 상주 + 창 닫힘 상태 SSE 수신, G-2 자체 알림 팝업, G-3 시스템 브라우저 로그인, G-4 외부 프로세스.
import { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, safeStorage, nativeImage } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectSse } from './sse.mjs';
import { loginWithPkce, refresh } from './oidc.mjs';
import { launch, watchExternal } from './procwatch.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOCK_URL = process.env.POC_MOCK_URL || 'http://127.0.0.1:8787';
const CLIENT_ID = 'project-b-poc-desktop';
const POC_ROOT = process.env.POC_ROOT || path.resolve(__dirname, '../..');
const DUMMY_SCRIPT = path.join(POC_ROOT, 'dummy', 'poc-dummy-app.mjs');
const NODE_BIN = process.env.POC_NODE || 'node';
const MARKER = 'poc-dummy-app';
const UI_INDEX = path.join(__dirname, '..', 'renderer', 'index.html');

// 팝업이 사용자 제스처 없이 소리를 낼 수 있게 한다(G-2 소리).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) app.quit();

let tray = null;
let mainWin = null;
let popupWin = null;
let popupTimer = null;
let sse = null;
let watcher = null;
let readyReported = false;
const state = { sse: 'idle', logs: [], notifications: [], processes: [], watch: false };
const ownPids = new Set();

function emit(payload) {
  for (const w of [mainWin, popupWin]) if (w && !w.isDestroyed()) w.webContents.send('poc:event', payload);
}
function log(message, level = 'info') {
  const entry = { at: new Date().toISOString(), level, message };
  state.logs.push(entry);
  if (state.logs.length > 200) state.logs.shift();
  console.log(`[${level}] ${message}`);
  emit({ type: 'log', ...entry });
}

const tokenFile = () => path.join(app.getPath('userData'), 'refresh-token.bin');
function saveRefreshToken(token) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('safeStorage 사용 불가(OS 보안 저장소 없음)');
  fs.writeFileSync(tokenFile(), safeStorage.encryptString(token));
}
function loadRefreshToken() {
  try {
    return safeStorage.decryptString(fs.readFileSync(tokenFile()));
  } catch {
    return null;
  }
}
function storageBackend() {
  // Linux에서만 의미가 있다(gnome_libsecret, kwallet*, basic_text 등).
  try {
    return process.platform === 'linux' ? safeStorage.getSelectedStorageBackend() : process.platform === 'darwin' ? 'keychain' : 'dpapi';
  } catch {
    return 'unknown';
  }
}

function createMainWindow(route = '/') {
  if (mainWin && !mainWin.isDestroyed()) {
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
    emit({ type: 'navigate', route });
    return mainWin;
  }
  mainWin = new BrowserWindow({
    width: 960,
    height: 640,
    title: 'Project-B PoC (Electron)',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  mainWin.loadFile(UI_INDEX, { hash: route });
  // 닫으면 창을 파괴한다(트레이만 남음 → '창 없음' 상태 메모리 측정 대상).
  mainWin.on('closed', () => {
    mainWin = null;
    log('메인 창 닫힘(앱은 트레이에 상주)');
  });
  return mainWin;
}

function closeMainWindow() {
  if (mainWin && !mainWin.isDestroyed()) mainWin.close();
}

function showPopup(n) {
  state.notifications.unshift({ ...n, receivedAt: new Date().toISOString() });
  state.notifications.length = Math.min(state.notifications.length, 50);
  const { workArea } = screen.getPrimaryDisplay();
  const width = 360;
  const height = 120;
  const x = workArea.x + workArea.width - width - 16;
  const y = workArea.y + workArea.height - height - 16;
  if (popupWin && !popupWin.isDestroyed()) popupWin.destroy();
  clearTimeout(popupTimer);
  popupWin = new BrowserWindow({
    width,
    height,
    x,
    y,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false, // 포커스를 뺏지 않는다
    transparent: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  popupWin.setAlwaysOnTop(true, 'pop-up-menu');
  const data = encodeURIComponent(JSON.stringify({ id: n.id, title: n.title, body: n.body, route: n.route }));
  popupWin.loadFile(UI_INDEX, { hash: `/popup?d=${data}` });
  popupWin.once('ready-to-show', () => {
    popupWin?.showInactive();
    const b = popupWin?.getBounds();
    log(`팝업 표시: ${n.title} (요청 위치 ${x},${y} / 실제 ${b?.x},${b?.y})`);
  });
  popupWin.on('closed', () => (popupWin = null));
  popupTimer = setTimeout(closePopup, n.ttlMs || 8000);
}
function closePopup() {
  clearTimeout(popupTimer);
  if (popupWin && !popupWin.isDestroyed()) popupWin.destroy();
  popupWin = null;
}

function handleControl(action) {
  log(`제어 이벤트: ${action}`);
  if (action === 'hide-main') closeMainWindow();
  else if (action === 'show-main') createMainWindow('/');
  else if (action === 'close-popup') closePopup();
  else if (action === 'quit') app.quit();
}

function startSse() {
  sse = connectSse(`${MOCK_URL}/events`, {
    onStatus: (s) => {
      state.sse = s;
      emit({ type: 'sse', status: s });
    },
    onEvent: (e) => {
      let data = {};
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      if (e.event === 'notification') showPopup(data);
      else if (e.event === 'control') handleControl(data.action);
    },
  });
}

function setWatch(on) {
  watcher?.stop();
  watcher = null;
  state.watch = !!on;
  if (on) {
    watcher = watchExternal(MARKER, {
      ownPids: () => ownPids,
      onSeen: (pid, own) => {
        log(`프로세스 감지: pid ${pid}${own ? ' (런처 실행)' : ' (런처 밖에서 실행)'}`);
        emit({ type: 'process', kind: 'external-seen', pid, own });
      },
      onGone: (pid) => {
        log(`프로세스 사라짐: pid ${pid}`);
        emit({ type: 'process', kind: 'external-gone', pid });
      },
    });
  }
  log(`외부 프로세스 감시 ${on ? '켜짐' : '꺼짐'}`);
  return state.watch;
}

const handlers = {
  get_info: () => ({
    stack: 'electron',
    version: `Electron ${process.versions.electron} / Chromium ${process.versions.chrome} / Node ${process.versions.node}`,
    platform: `${process.platform} ${process.arch}`,
    session: process.env.XDG_SESSION_TYPE || (process.env.WAYLAND_DISPLAY ? 'wayland' : process.env.DISPLAY ? 'x11' : '-'),
    ozone: app.commandLine.getSwitchValue('ozone-platform') || '(auto)',
    mockUrl: MOCK_URL,
    storage: storageBackend(),
  }),
  get_state: () => ({ ...state, hasRefreshToken: !!loadRefreshToken() }),
  ui_ready: async ({ window: w } = {}) => {
    if (w === 'main' && !readyReported) {
      readyReported = true;
      await fetch(`${MOCK_URL}/poc/ready?stack=electron`).catch(() => {});
    }
    return true;
  },
  login: async () => {
    log('시스템 브라우저 로그인 시작');
    const { tokens, redirectUri } = await loginWithPkce({ issuer: MOCK_URL, clientId: CLIENT_ID, openExternal: (u) => shell.openExternal(u) });
    saveRefreshToken(tokens.refresh_token);
    createMainWindow('/login'); // 브라우저에서 앱으로 복귀
    log(`로그인 성공(redirect ${redirectUri}), refresh token을 OS 보안 저장소(${storageBackend()})에 저장`);
    return { ok: true, accessTokenPreview: `${tokens.access_token.slice(0, 6)}…`, expiresIn: tokens.expires_in };
  },
  refresh_token: async () => {
    const rt = loadRefreshToken();
    if (!rt) throw new Error('저장된 refresh token 없음');
    const tokens = await refresh({ issuer: MOCK_URL, clientId: CLIENT_ID, refreshToken: rt });
    saveRefreshToken(tokens.refresh_token);
    log('refresh token 회전 완료');
    return { ok: true, accessTokenPreview: `${tokens.access_token.slice(0, 6)}…` };
  },
  logout: () => {
    fs.rmSync(tokenFile(), { force: true });
    log('저장된 refresh token 삭제');
    return true;
  },
  launch_dummy: ({ seconds = 10, exitCode = 0 } = {}) => {
    const p = launch(NODE_BIN, [DUMMY_SCRIPT, String(seconds), String(exitCode)], {
      onOutput: (t) => log(`dummy: ${t.trim()}`),
      onExit: (code, signal) => {
        ownPids.delete(p.pid);
        state.processes = state.processes.map((x) => (x.pid === p.pid ? { ...x, exitCode: code, signal, endedAt: new Date().toISOString() } : x));
        log(`더미 종료 감지: pid ${p.pid}, code ${code}${signal ? `, ${signal}` : ''}`);
        emit({ type: 'process', kind: 'exited', pid: p.pid, code, signal });
      },
    });
    if (p.pid) ownPids.add(p.pid);
    state.processes.unshift({ pid: p.pid, startedAt: new Date().toISOString() });
    log(`더미 실행: pid ${p.pid}`);
    emit({ type: 'process', kind: 'started', pid: p.pid });
    return { pid: p.pid };
  },
  set_watch: ({ on } = {}) => setWatch(on),
  popup_click: ({ route } = {}) => {
    closePopup();
    createMainWindow(route || '/notifications');
    return true;
  },
  popup_close: () => closePopup(),
  log_ui: ({ message } = {}) => log(String(message)),
  notify_local: () => {
    showPopup({ id: `local-${Date.now()}`, title: '로컬 테스트 알림', body: '서버 없이 만든 알림', route: '/notifications', ttlMs: 8000 });
    return true;
  },
};

ipcMain.handle('poc', async (_e, cmd, args) => {
  const h = handlers[cmd];
  if (!h) throw new Error(`unknown command ${cmd}`);
  return h(args);
});

app.on('second-instance', () => createMainWindow('/'));
// 모든 창이 닫혀도 종료하지 않는다(트레이 상주). 종료는 트레이 메뉴 또는 control quit.
app.on('window-all-closed', () => {});
app.on('before-quit', () => {
  sse?.close();
  watcher?.stop();
});

app.whenReady().then(() => {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'));
  tray = new Tray(icon);
  tray.setToolTip('Project-B PoC (Electron)');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '메인 창 열기', click: () => createMainWindow('/') },
      { label: '테스트 알림', click: () => handlers.notify_local() },
      { type: 'separator' },
      { label: '종료', click: () => app.quit() },
    ]),
  );
  tray.on('click', () => createMainWindow('/'));
  startSse();
  if (!process.argv.includes('--background')) createMainWindow('/');
  else log('--background: 창 없이 트레이로 시작');
});
