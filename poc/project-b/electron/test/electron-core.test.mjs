// Electron 메인 프로세스 중 electron 모듈과 무관한 부분(PKCE 로그인, SSE, 프로세스 감시)을 모의 서버로 검증한다.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockServer, CLIENT_ID } from '../../mock-server/server.mjs';
import { loginWithPkce, refresh, createPkcePair } from '../src/oidc.mjs';
import { connectSse, createSseParser } from '../src/sse.mjs';
import { launch, listByMarker, windowsMarkerQuery } from '../src/procwatch.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DUMMY = path.resolve(here, '../../dummy/poc-dummy-app.mjs');
let mock;
let base;
before(async () => {
  mock = createMockServer();
  base = await mock.listen(0);
});
after(() => mock.close());

/** 시스템 브라우저 대역: authorize 페이지를 받아 '승인'을 제출하고 루프백으로 리디렉트를 따라간다. */
async function fakeBrowser(url, decision = 'approve') {
  const page = await (await fetch(url)).text();
  const req = page.match(/name="req" value="([^"]+)"/)?.[1];
  assert.ok(req, `authorize page did not render: ${page.slice(0, 200)}`);
  const res = await fetch(`${base}/authorize/decision`, { method: 'POST', body: new URLSearchParams({ req, sub: 'tester', decision }), redirect: 'manual' });
  assert.equal(res.status, 302);
  const loc = res.headers.get('location');
  assert.match(loc, /^http:\/\/127\.0\.0\.1:\d+\/callback\?/);
  await fetch(loc);
}

test('PKCE pair is RFC 7636 shaped', () => {
  const p = createPkcePair();
  assert.match(p.verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.match(p.challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(p.verifier, p.challenge);
});

test('G-3 login: authorization code + PKCE + loopback, then refresh rotation', async () => {
  let opened;
  const { tokens, redirectUri } = await loginWithPkce({ issuer: base, clientId: CLIENT_ID, openExternal: (u) => ((opened = u), fakeBrowser(u)), timeoutMs: 5000 });
  const q = new URL(opened).searchParams;
  assert.equal(q.get('code_challenge_method'), 'S256');
  assert.equal(q.get('redirect_uri'), redirectUri);
  assert.ok(tokens.access_token && tokens.refresh_token && tokens.id_token);
  const r2 = await refresh({ issuer: base, clientId: CLIENT_ID, refreshToken: tokens.refresh_token });
  assert.notEqual(r2.refresh_token, tokens.refresh_token);
  await assert.rejects(refresh({ issuer: base, clientId: CLIENT_ID, refreshToken: tokens.refresh_token }), /invalid_grant/);
});

test('G-3 login: denied by user surfaces an error', async () => {
  await assert.rejects(loginWithPkce({ issuer: base, clientId: CLIENT_ID, openExternal: (u) => fakeBrowser(u, 'deny'), timeoutMs: 5000 }), /access_denied/);
});

test('mock server rejects wrong PKCE verifier and non-loopback redirect', async () => {
  const bad = await fetch(`${base}/authorize?client_id=${CLIENT_ID}&response_type=code&redirect_uri=${encodeURIComponent('https://evil.example/cb')}&state=s&code_challenge=${'a'.repeat(43)}&code_challenge_method=S256`);
  assert.equal(bad.status, 400);
  const tok = await fetch(`${base}/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: 'nope', client_id: CLIENT_ID, redirect_uri: 'http://127.0.0.1:1/callback', code_verifier: 'x' }) });
  assert.equal(tok.status, 400);
});

test('SSE parser handles multi-line data, comments, ids, CRLF', () => {
  const got = [];
  const p = createSseParser((e) => got.push(e));
  p.feed(': hi\r\nretry: 1500\r\nid: 7\r\nevent: notification\r\ndata: {"a":\r\ndata: 1}\r\n\r\n');
  p.feed('data: plain\n');
  p.feed('\n');
  assert.deepEqual(got, [
    { event: 'notification', data: '{"a":\n1}', id: '7' },
    { event: 'message', data: 'plain', id: '7' },
  ]);
  assert.equal(p.retry, 1500);
});

test('G-1 SSE: main-process subscriber receives notification', async () => {
  const events = [];
  const statuses = [];
  const c = connectSse(`${base}/events`, { onEvent: (e) => events.push(e), onStatus: (s) => statuses.push(s), defaultRetryMs: 100 });
  const waitFor = async (fn, ms = 3000) => {
    const t0 = Date.now();
    while (!fn()) {
      if (Date.now() - t0 > ms) throw new Error('timeout');
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  await waitFor(() => statuses.includes('open'));
  await fetch(`${base}/notify?title=hello&id=n1&route=/notifications`);
  await waitFor(() => events.length === 1);
  assert.equal(JSON.parse(events[0].data).title, 'hello');
  c.close();
});

test('G-4: launch dummy and detect its exit code', async () => {
  const p = launch(process.execPath, [DUMMY, '0', '3']);
  const r = await p.exited;
  assert.equal(r.code, 3);
});

test('G-4: detect by marker while running, excluding the query process', async () => {
  // Windows 러너에서는 PowerShell·CIM 조회가 4초를 넘기도 하므로, 조회가 끝날 때까지 살아 있도록
  // 더미를 길게(60초) 띄우고 확인 뒤 직접 끝낸다.
  const p = launch(process.execPath, [DUMMY, '60', '0']);
  try {
    let queryPid;
    const seen = await listByMarker('poc-dummy-app', process.platform, { onQueryPid: (pid) => { queryPid = pid; } });
    assert.ok(seen.includes(p.pid), `pid ${p.pid} not in ${seen}`);
    // 조회용 프로세스(Windows: powershell.exe — 명령줄에 marker가 들어 있다)가 결과에 섞이면 안 된다.
    assert.ok(Number.isInteger(queryPid), 'query process pid not reported');
    assert.ok(!seen.includes(queryPid), `query process pid ${queryPid} leaked into ${seen}`);
  } finally {
    p.child.kill();
  }
  await p.exited;
  const after = await listByMarker('poc-dummy-app');
  assert.ok(!after.includes(p.pid), `pid ${p.pid} still listed after exit`);
});

test('G-4: Windows 조회 스크립트는 자기 자신(powershell.exe, $PID)을 결과에서 뺀다', () => {
  const q = windowsMarkerQuery("poc-dummy-app");
  assert.match(q, /\$_\.ProcessId -ne \$PID -and /);
  assert.match(q, /-like '\*poc-dummy-app\*'/);
  assert.match(windowsMarkerQuery("it's"), /-like '\*it''s\*'/);
});
