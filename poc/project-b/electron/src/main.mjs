// Project-B Electron PoC 메인 프로세스.
// G-1 트레이 상주 + 창 닫힘 상태 SSE 수신, G-2 자체 알림 팝업, G-3 시스템 브라우저 로그인, G-4 외부 프로세스,
// G-5 창별 IPC 권한(발신자 검증, src/ipc-policy.mjs), M-2 업데이트(src/updater.mjs).
import { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, safeStorage, nativeImage, autoUpdater } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connectSse } from './sse.mjs';
import { loginWithPkce, refresh } from './oidc.mjs';
import { launch, watchExternal } from './procwatch.mjs';
import { authorize } from './ipc-policy.mjs';
import { DEFAULT_FEED, runUpdate, handleSquirrelEvent } from './updater.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOCK_URL = process.env.POC_MOCK_URL || 'http://127.0.0.1:8787';
const CLIENT_ID = 'project-b-poc-desktop';
const POC_ROOT = process.env.POC_ROOT || path.resolve(__dirname, '../..');
const DUMMY_SCRIPT = path.join(POC_ROOT, 'dummy', 'poc-dummy-app.mjs');
const NODE_BIN = process.env.POC_NODE || 'node';
const MARKER = 'poc-dummy-app';
const UI_INDEX = path.join(__dirname, '..', 'renderer', 'index.html');
const UPDATE_FEED = process.env.POC_UPDATE_FEED || DEFAULT_FEED;
// 메인 창 닫기 버튼 동작: hide(기본, 렌더러 유지) 또는 destroy(창 파괴). M-1·G-1에서 두 상태를 나눠 잰다.
const CLOSE_MODE = process.env.POC_CLOSE_MODE || 'hide';

// Squirrel.Windows 설치·갱신 이벤트(바로가기 생성 등)면 처리 후 종료한다.
const SQUIRREL_EXIT =
  process.platform === 'win32' &&
  handleSquirrelEvent(process.argv, {
    spawnUpdate: (args) => spawn(path.resolve(path.dirname(process.execPath), '..', 'Update.exe'), args, { detached: true }),
    quit: () => app.quit(),
  });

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

// 이벤트는 메인 창에만 보낸다(팝업 창에는 로그·상태를 흘리지 않는다, G-5).
function emit(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('poc:event', payload);
}
function mockSend(p, body) {
  const opt = body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {};
  return fetch(`${MOCK_URL}${p}`, opt).catch((e) => console.warn(`[warn] mock report failed: ${e.message}`));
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
  mainWin.on('close', (e) => {
    if (CLOSE_MODE === 'hide' && !quitting) {
      e.preventDefault();
      mainWin.hide();
      log('메인 창 숨김(닫기 버튼, 렌더러 유지)');
    }
  });
  mainWin.on('closed', () => {
    mainWin = null;
    log('메인 창 파괴(앱은 트레이에 상주)');
  });
  return mainWin;
}

// 숨김 상태: 창과 렌더러를 그대로 두고 보이지 않게만 한다.
function hideMainWindow() {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.hide();
    log('메인 창 숨김(렌더러 유지)');
  }
}
// 파괴 상태: 메인 창과 팝업을 모두 파괴해 렌더러 프로세스가 남지 않게 한다.
function destroyAllWindows() {
  closePopup();
  for (const w of BrowserWindow.getAllWindows()) w.destroy();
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
    // 팝업 전용 preload(최소 API). G-5 대조 팝업에만 --poc-g5-probe를 준다.
    webPreferences: {
      preload: path.join(__dirname, 'preload-popup.cjs'),
      contextIsolation: true,
      sandbox: true,
      additionalArguments: n.g5 ? ['--poc-g5-probe'] : [],
    },
  });
  popupWin.setAlwaysOnTop(true, 'pop-up-menu');
  const data = encodeURIComponent(JSON.stringify({ id: n.id, title: n.title, body: n.body, route: n.route }));
  popupWin.loadFile(UI_INDEX, { hash: `/popup?d=${data}${n.g5 ? '&g5=1' : ''}` });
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
  if (action === 'hide-main') hideMainWindow();
  else if (action === 'destroy-main') destroyAllWindows();
  else if (action === 'show-main') createMainWindow('/');
  else if (action === 'close-popup') closePopup();
  else if (action === 'g5-selftest') createMainWindow('/g5');
  else if (action === 'check-update') doUpdate(false).catch(() => {});
  else if (action === 'install-update') doUpdate(true).catch(() => {});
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

function doUpdate(install) {
  return runUpdate({
    platform: process.platform,
    arch: process.arch,
    currentVersion: app.getVersion(),
    feedBase: UPDATE_FEED,
    install,
    autoUpdater,
    report: (phase, detail) => {
      log(`업데이트 ${phase}: ${JSON.stringify(detail)}`);
      mockSend('/poc/update', { stack: 'electron', phase, currentVersion: app.getVersion(), os: process.platform, detail });
    },
  });
}

const handlers = {
  get_info: () => ({
    stack: 'electron',
    appVersion: app.getVersion(),
    closeMode: CLOSE_MODE,
    updater: { feed: UPDATE_FEED },
    version: `Electron ${process.versions.electron} / Chromium ${process.versions.chrome} / Node ${process.versions.node}`,
    platform: `${process.platform} ${process.arch}`,
    session: process.env.XDG_SESSION_TYPE || (process.env.WAYLAND_DISPLAY ? 'wayland' : process.env.DISPLAY ? 'x11' : '-'),
    ozone: app.commandLine.getSwitchValue('ozone-platform') || '(auto)',
    mockUrl: MOCK_URL,
    storage: storageBackend(),
  }),
  get_state: () => ({ ...state, hasRefreshToken: !!loadRefreshToken() }),
  ui_ready: async ({ window: w, id } = {}) => {
    if (w === 'main' && !readyReported) {
      readyReported = true;
      await mockSend(`/poc/ready?stack=electron&window=main&version=${encodeURIComponent(app.getVersion())}`);
    } else if (w === 'popup') {
      // G-1 자동 확인: 팝업이 실제로 그려졌음을 모의 서버에 알린다.
      await mockSend(`/poc/ready?stack=electron&window=popup&id=${encodeURIComponent(id || '')}`);
    }
    return true;
  },
  // 토큰 조회(G-5 민감 명령). 토큰 값은 돌려주지 않는다.
  token_read: () => ({ present: !!loadRefreshToken(), storage: storageBackend() }),
  report_route: ({ route } = {}) => mockSend(`/poc/route?stack=electron&route=${encodeURIComponent(route || '')}`).then(() => true),
  check_update: () => doUpdate(false),
  install_update: () => doUpdate(true),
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
  notify_local: ({ title } = {}) => {
    showPopup({ id: `local-${Date.now()}`, title: title || '로컬 테스트 알림', body: '서버 없이 만든 알림', route: '/notifications', ttlMs: 8000 });
    return true;
  },
};

// G-5 결과 보고. 보고 창은 인자가 아니라 실제 발신 창으로 정한다. 메인 결과를 받으면 g5 팝업을 띄운다.
function g5Report(kind, { results } = {}) {
  log(`G-5 결과(${kind}): ${JSON.stringify(results)}`);
  mockSend('/poc/g5', { stack: 'electron', window: kind, results });
  if (kind === 'main') {
    showPopup({ id: 'g5-popup', title: 'G-5 권한 대조', body: '팝업에서 민감 명령 호출 시험', route: '/notifications/g5-popup', ttlMs: 30000, g5: true });
  }
  return true;
}

function senderKind(e) {
  const id = e.sender.id;
  if (mainWin && !mainWin.isDestroyed() && mainWin.webContents.id === id) return 'main';
  if (popupWin && !popupWin.isDestroyed() && popupWin.webContents.id === id) return 'popup';
  return 'unknown';
}

ipcMain.handle('poc', async (e, cmd, args) => {
  const kind = senderKind(e);
  // G-5: 모든 명령은 발신자(창 종류 + 프레임 출처) 검증을 먼저 통과해야 한다.
  const verdict = authorize(cmd, { kind, frameUrl: e.senderFrame?.url || '', uiIndex: UI_INDEX, isMainFrame: e.senderFrame === e.sender.mainFrame });
  if (!verdict.ok) {
    log(`IPC 거부: ${cmd} (발신 ${kind})`, 'warn');
    throw verdict.error;
  }
  if (cmd === 'g5_report') return g5Report(kind, args);
  const h = handlers[cmd];
  if (!h) throw new Error(`unknown command ${cmd}`);
  return h(args);
});

app.on('second-instance', () => createMainWindow('/'));
// 모든 창이 닫혀도 종료하지 않는다(트레이 상주). 종료는 트레이 메뉴 또는 control quit.
app.on('window-all-closed', () => {});
let quitting = false;
app.on('before-quit', () => {
  quitting = true;
  sse?.close();
  watcher?.stop();
});

app.whenReady().then(() => {
  if (SQUIRREL_EXIT) return;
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
