// G-5 발신자 검증 정책, M-2 업데이트 메타데이터 점검, 모의 서버의 측정 보고·정적 피드·로컬 HTTPS를 GUI 없이 검증한다.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createMockServer } from '../../mock-server/server.mjs';
import { authorize, isTrustedOrigin, isPermissionError, POPUP_ALLOWED, G5_PROBE_COMMANDS, PERMISSION_CODE } from '../src/ipc-policy.mjs';
import { validateMacFeed, compareVersions, runUpdate, feedUrl, handleSquirrelEvent } from '../src/updater.mjs';

const UI = path.resolve('/opt/app/resources/app.asar/renderer/index.html');
const uiUrl = pathToFileURL(UI).href + '#/';
const sender = (kind, frameUrl = uiUrl, isMainFrame = true) => ({ kind, frameUrl, uiIndex: UI, isMainFrame });

test('G-5 ①: 메인 창은 민감 명령(토큰 조회·게임 실행·창 생성)이 허용된다', () => {
  for (const { cmd } of G5_PROBE_COMMANDS) assert.deepEqual(authorize(cmd, sender('main')), { ok: true }, cmd);
});

test('G-5 ②: 팝업 창에서 같은 명령은 권한 오류로 거부된다(빈 값이 아니라 오류)', () => {
  for (const { cmd } of G5_PROBE_COMMANDS) {
    const r = authorize(cmd, sender('popup'));
    assert.equal(r.ok, false, cmd);
    assert.equal(r.error.code, PERMISSION_CODE);
    assert.ok(isPermissionError(r.error.message));
  }
  for (const cmd of ['login', 'refresh_token', 'logout', 'set_watch', 'get_state', 'check_update', 'install_update', 'unknown_cmd']) {
    assert.equal(authorize(cmd, sender('popup')).ok, false, cmd);
  }
});

test('G-5 ③: 팝업의 정상 동작(클릭 → 메인 창 열기·이동, 닫기, 보고)은 허용된다', () => {
  for (const cmd of POPUP_ALLOWED) assert.equal(authorize(cmd, sender('popup')).ok, true, cmd);
  assert.deepEqual([...POPUP_ALLOWED].sort(), ['g5_report', 'log_ui', 'popup_click', 'popup_close', 'ui_ready']);
});

test('G-5: 알 수 없는 창, 외부 출처, 하위 프레임은 메인 창이라도 거부된다', () => {
  assert.equal(authorize('token_read', sender('unknown')).ok, false);
  assert.equal(authorize('token_read', sender('main', 'https://evil.example/')).ok, false);
  assert.equal(authorize('token_read', sender('main', pathToFileURL('/tmp/other.html').href)).ok, false);
  assert.equal(authorize('token_read', sender('main', uiUrl, false)).ok, false);
  assert.equal(isTrustedOrigin('not a url', UI), false);
});

test('G-5 판정 문자열: Electron 거부와 Tauri ACL 거부를 모두 권한 오류로 본다', () => {
  assert.ok(isPermissionError('Command token_read not allowed on window "popup-3", webview "popup-3"'));
  assert.ok(isPermissionError(`Error invoking remote method 'poc': Error: ${PERMISSION_CODE}: 'token_read' is not allowed from popup window`));
  assert.ok(!isPermissionError('저장된 refresh token 없음'));
  assert.ok(!isPermissionError(''));
});

test('M-2: 버전 비교와 피드 경로', () => {
  assert.equal(compareVersions('0.1.1', '0.1.0'), 1);
  assert.equal(compareVersions('0.1.0', '0.1.0'), 0);
  assert.equal(compareVersions('0.9.0', '0.10.0'), -1);
  assert.equal(feedUrl('https://127.0.0.1:8443/updates/', 'win32', 'x64'), 'https://127.0.0.1:8443/updates/electron/win32-x64');
});

const macFeed = (over = {}) => ({
  currentRelease: '0.1.1',
  releases: [{ version: '0.1.1', updateTo: { version: '0.1.1', pub_date: '2026-12-09T00:00:00Z', name: '0.1.1', notes: '', url: 'https://127.0.0.1:8443/updates/electron/darwin-arm64/poc-electron-0.1.1.zip' } }],
  ...over,
});

test('M-2 macOS: 정적 피드 메타데이터 점검(서명 없는 범위)', () => {
  assert.equal(validateMacFeed(macFeed(), '0.1.0', 'https://127.0.0.1:8443/updates').ok, true);
  const old = validateMacFeed(macFeed(), '0.1.1', 'https://127.0.0.1:8443/updates');
  assert.equal(old.ok, false);
  const http = macFeed();
  http.releases[0].updateTo.url = 'http://127.0.0.1:8787/updates/x.zip';
  assert.match(validateMacFeed(http, '0.1.0', 'http://127.0.0.1:8787/updates').problems.join(), /https가 아님/);
  assert.equal(validateMacFeed({}, '0.1.0').ok, false);
});

test('M-2 Linux: Electron 내장 업데이트 없음을 기록한다', async () => {
  const reports = [];
  const r = await runUpdate({ platform: 'linux', arch: 'x64', currentVersion: '0.1.0', feedBase: 'https://127.0.0.1:8443/updates', install: false, report: (p, d) => reports.push([p, d]) });
  assert.equal(r.supported, false);
  assert.equal(reports[0][0], 'unsupported');
  assert.equal(r.transport, 'https');
});

test('Squirrel.Windows 설치 이벤트는 바로가기 처리 후 종료, firstrun은 정상 실행', () => {
  const calls = [];
  assert.equal(handleSquirrelEvent(['app.exe', '--squirrel-install', '0.1.0'], { spawnUpdate: (a) => calls.push(a), quit: () => {} }), true);
  assert.deepEqual(calls[0], ['--createShortcut', 'poc-electron.exe']);
  assert.equal(handleSquirrelEvent(['app.exe', '--squirrel-firstrun'], { spawnUpdate: () => {}, quit: () => {} }), false);
  assert.equal(handleSquirrelEvent(['app.exe'], { spawnUpdate: () => {}, quit: () => {} }), false);
});

// ---- 모의 서버: 측정 보고, 정적 피드, 로컬 HTTPS ----
let mock;
let base;
let feedDir;
before(async () => {
  feedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'poc-feed-'));
  fs.mkdirSync(path.join(feedDir, 'electron', 'darwin-arm64'), { recursive: true });
  fs.writeFileSync(path.join(feedDir, 'electron', 'darwin-arm64', 'releases.json'), JSON.stringify(macFeed()));
  fs.writeFileSync(path.join(feedDir, 'electron', 'darwin-arm64', 'poc-electron-0.1.1.zip'), Buffer.alloc(1234, 1));
  fs.writeFileSync(path.join(path.dirname(feedDir), 'poc-secret.txt'), 'secret');
  mock = createMockServer({ feedDir });
  base = await mock.listen(0);
});
after(() => {
  mock.close();
  fs.rmSync(feedDir, { recursive: true, force: true });
  fs.rmSync(path.join(path.dirname(feedDir), 'poc-secret.txt'), { force: true });
});

test('모의 서버: 팝업 표시·화면 이동·G-5·업데이트 보고를 모아 준다', async () => {
  await fetch(`${base}/poc/reset`);
  await fetch(`${base}/poc/ready?stack=tauri&window=popup&id=m-1`);
  await fetch(`${base}/poc/ready?stack=tauri&window=main&version=0.1.0`);
  await fetch(`${base}/poc/route?stack=tauri&route=${encodeURIComponent('/notifications/g5-popup')}`);
  await fetch(`${base}/poc/g5`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stack: 'tauri', window: 'popup', results: [] }) });
  await fetch(`${base}/poc/update`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stack: 'tauri', phase: 'checked' }) });
  const s = await (await fetch(`${base}/poc/status`)).json();
  assert.equal(s.popups[0].id, 'm-1');
  assert.equal(s.versions[0].version, '0.1.0');
  assert.equal(s.routes[0].route, '/notifications/g5-popup');
  assert.equal(s.g5[0].window, 'popup');
  assert.equal(s.updates[0].phase, 'checked');
});

test('모의 서버: 정적 피드 제공, 경로 이탈 차단', async () => {
  const r = await fetch(`${base}/updates/electron/darwin-arm64/releases.json`);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).currentRelease, '0.1.1');
  const h = await fetch(`${base}/updates/electron/darwin-arm64/poc-electron-0.1.1.zip`, { method: 'HEAD' });
  assert.equal(h.headers.get('content-length'), '1234');
  assert.equal((await fetch(`${base}/updates/..%2Fpoc-secret.txt`)).status, 404);
  assert.equal((await fetch(`${base}/updates/nope.json`)).status, 404);
});

test('M-2 macOS 메타데이터 점검을 실제 피드(HTTP 루프백, 실험 경로)로 수행하면 https 아님을 지적한다', async () => {
  const reports = [];
  const r = await runUpdate({ platform: 'darwin', arch: 'arm64', currentVersion: '0.1.0', feedBase: `${base}/updates`, install: false, report: (p) => reports.push(p) });
  // 피드 안의 zip URL은 https://127.0.0.1:8443(다른 호스트)이라 HEAD가 실패하거나 호스트 불일치로 기록된다.
  assert.equal(r.mode, 'metadata-only');
  assert.equal(r.transport, 'http');
  assert.ok(reports.length === 1);
});

const opensslOk = (() => {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

test('로컬 HTTPS 피드: make-cert.mjs가 만든 인증서로 TLS 리스너가 뜨고, 로컬 CA를 신뢰하면 검증을 통과한다', { skip: !opensslOk && 'openssl 없음' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'poc-tls-'));
  execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../../measure/make-cert.mjs'), dir], { stdio: 'pipe' });
  const ca = fs.readFileSync(path.join(dir, 'poc-local-ca.crt'));
  const url = await mock.listenTls({ cert: fs.readFileSync(path.join(dir, 'server.crt')), key: fs.readFileSync(path.join(dir, 'server.key')), port: 0 });
  const https = await import('node:https');
  const get = (opts) =>
    new Promise((resolve, reject) => {
      https.get(`${url}/updates/electron/darwin-arm64/releases.json`, opts, (res) => {
        let d = '';
        res.on('data', (c) => (d += c)).on('end', () => resolve({ status: res.statusCode, body: d }));
      }).on('error', reject);
    });
  const ok = await get({ ca });
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(ok.body).currentRelease, '0.1.1');
  // 로컬 CA를 신뢰하지 않으면 실패해야 한다(검증을 끄지 않았음을 확인).
  await assert.rejects(get({}), /self-signed|unable to verify|certificate/i);
  assert.equal(fs.existsSync(path.join(dir, 'poc-local-ca.key')), false, 'CA 개인 키는 발급 후 지운다');
  fs.rmSync(dir, { recursive: true, force: true });
});
