// Project-B PoC 모의 서버 (외부 의존성 없음, Node 20+).
// - 모의 OIDC 인가 서버: Authorization Code + PKCE(S256), 공개 클라이언트, 루프백 리디렉트(RFC 8252)
// - SSE 이벤트 서버: 알림(notification)과 측정 자동화용 제어(control) 이벤트
// - 측정 보조 엔드포인트: 기동 시간(/poc/mark, /poc/ready), 팝업 표시(G-1), 화면 이동(/poc/route),
//   G-5 대조 결과(/poc/g5), 업데이트 결과(/poc/update), 모아 보기(/poc/status), 초기화(/poc/reset)
// - M-2 정적 업데이트 피드: /updates/* → POC_FEED_DIR(기본 ../results/feed)
//   POC_TLS_CERT·POC_TLS_KEY가 있으면 같은 처리기를 HTTPS(POC_TLS_PORT, 기본 8443)로도 연다(로컬 HTTPS 피드).
// 운영 서비스·계정·비밀값을 쓰지 않는다. 모든 토큰은 메모리에만 있는 무작위 값이다.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DEFAULT_FEED_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'results', 'feed');
const MIME = { '.json': 'application/json', '.zip': 'application/zip', '.gz': 'application/gzip', '.sig': 'text/plain', '.nupkg': 'application/octet-stream' };

export const CLIENT_ID = 'project-b-poc-desktop';

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const sha256b64url = (s) => b64url(crypto.createHash('sha256').update(s).digest());
const rand = (n = 32) => b64url(crypto.randomBytes(n));

function isLoopbackRedirect(uri) {
  try {
    const u = new URL(uri);
    // RFC 8252 7.3: 루프백 IP 리터럴 + 임의 포트. localhost 이름은 허용하지 않는다.
    return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === '[::1]');
  } catch {
    return false;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  const type = req.headers['content-type'] || '';
  if (type.includes('application/json')) return raw ? JSON.parse(raw) : {};
  return Object.fromEntries(new URLSearchParams(raw));
}

export function createMockServer({ log = () => {}, feedDir = process.env.POC_FEED_DIR || DEFAULT_FEED_DIR } = {}) {
  const pendingAuth = new Map(); // request id -> authorize params
  const codes = new Map(); // code -> { challenge, redirectUri, clientId, sub, exp }
  const refreshTokens = new Map(); // refresh token -> { sub, clientId }
  const sseClients = new Set();
  const marks = {}; // name -> epoch ms (server clock)
  const ready = {}; // stack -> epoch ms
  // 측정 보고(스택별). 실행마다 /poc/reset 또는 /poc/mark?name=launch로 비운다.
  const reports = { popups: [], routes: [], g5: [], updates: [], versions: [] };
  const signingKey = crypto.randomBytes(32); // 프로세스 수명 동안만 존재하는 임시 키
  let eventSeq = 0;

  function issueTokens(sub, clientId, nonce) {
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64url(JSON.stringify({ iss: issuer(), sub, aud: clientId, iat: now, exp: now + 300, ...(nonce ? { nonce } : {}) }));
    const sig = b64url(crypto.createHmac('sha256', signingKey).update(`${header}.${payload}`).digest());
    const refresh = rand();
    refreshTokens.set(refresh, { sub, clientId });
    return { access_token: rand(), token_type: 'Bearer', expires_in: 300, refresh_token: refresh, id_token: `${header}.${payload}.${sig}`, scope: 'openid' };
  }

  let baseUrl = '';
  const issuer = () => baseUrl;

  function broadcast(event, data) {
    const id = ++eventSeq;
    const frame = `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) res.write(frame);
    log(`[sse] ${event} -> ${sseClients.size} client(s) ${JSON.stringify(data)}`);
    return { id, delivered: sseClients.size };
  }

  const json = (res, status, obj) => {
    res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify(obj));
  };
  const oauthError = (res, status, error, desc) => json(res, status, { error, error_description: desc });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, baseUrl || 'http://127.0.0.1');
    const p = url.pathname;
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' });
        return res.end();
      }
      if (p === '/.well-known/openid-configuration') {
        return json(res, 200, {
          issuer: issuer(),
          authorization_endpoint: `${issuer()}/authorize`,
          token_endpoint: `${issuer()}/token`,
          response_types_supported: ['code'],
          grant_types_supported: ['authorization_code', 'refresh_token'],
          code_challenge_methods_supported: ['S256'],
          token_endpoint_auth_methods_supported: ['none'],
          scopes_supported: ['openid'],
        });
      }
      if (p === '/authorize' && req.method === 'GET') {
        const q = Object.fromEntries(url.searchParams);
        if (q.client_id !== CLIENT_ID) return oauthError(res, 400, 'unauthorized_client', 'unknown client_id');
        if (!isLoopbackRedirect(q.redirect_uri)) return oauthError(res, 400, 'invalid_request', 'redirect_uri must be http://127.0.0.1:<port>/...');
        if (q.response_type !== 'code') return oauthError(res, 400, 'unsupported_response_type', 'code only');
        if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge || '')) return oauthError(res, 400, 'invalid_request', 'PKCE S256 required');
        if (!q.state) return oauthError(res, 400, 'invalid_request', 'state required');
        const reqId = rand(16);
        pendingAuth.set(reqId, q);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(`<!doctype html><meta charset="utf-8"><title>Project-B 모의 로그인</title>
<body style="font-family:sans-serif;max-width:420px;margin:60px auto">
<h2>Project-B 모의 로그인 (PoC)</h2>
<p>실제 계정이 아닌 모의 인가 서버입니다.</p>
<p>client_id: <code>${escapeHtml(q.client_id)}</code><br>redirect_uri: <code>${escapeHtml(q.redirect_uri)}</code></p>
<form method="post" action="/authorize/decision">
<input type="hidden" name="req" value="${reqId}">
<label>사용자 <input name="sub" value="poc-user-1"></label><br><br>
<button name="decision" value="approve" id="approve">승인</button>
<button name="decision" value="deny">거부</button>
</form></body>`);
      }
      if (p === '/authorize/decision' && req.method === 'POST') {
        const body = await readBody(req);
        const q = pendingAuth.get(body.req);
        if (!q) return oauthError(res, 400, 'invalid_request', 'unknown or used authorization request');
        pendingAuth.delete(body.req);
        const target = new URL(q.redirect_uri);
        if (body.decision !== 'approve') {
          target.searchParams.set('error', 'access_denied');
        } else {
          const code = rand();
          codes.set(code, { challenge: q.code_challenge, redirectUri: q.redirect_uri, clientId: q.client_id, sub: body.sub || 'poc-user-1', nonce: q.nonce, exp: Date.now() + 60_000 });
          target.searchParams.set('code', code);
        }
        target.searchParams.set('state', q.state);
        target.searchParams.set('iss', issuer());
        res.writeHead(302, { location: target.toString() });
        return res.end();
      }
      if (p === '/token' && req.method === 'POST') {
        const body = await readBody(req);
        if (body.client_id !== CLIENT_ID) return oauthError(res, 401, 'invalid_client', 'unknown client_id');
        if (body.grant_type === 'authorization_code') {
          const c = codes.get(body.code);
          codes.delete(body.code); // 1회용
          if (!c || c.exp < Date.now()) return oauthError(res, 400, 'invalid_grant', 'code invalid or expired');
          if (c.redirectUri !== body.redirect_uri) return oauthError(res, 400, 'invalid_grant', 'redirect_uri mismatch');
          if (!body.code_verifier || sha256b64url(body.code_verifier) !== c.challenge) return oauthError(res, 400, 'invalid_grant', 'PKCE verification failed');
          return json(res, 200, issueTokens(c.sub, c.clientId, c.nonce));
        }
        if (body.grant_type === 'refresh_token') {
          const r = refreshTokens.get(body.refresh_token);
          if (!r || r.clientId !== body.client_id) return oauthError(res, 400, 'invalid_grant', 'refresh token invalid');
          refreshTokens.delete(body.refresh_token); // 회전
          return json(res, 200, issueTokens(r.sub, r.clientId));
        }
        return oauthError(res, 400, 'unsupported_grant_type', body.grant_type || 'missing');
      }
      if (p === '/events' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'access-control-allow-origin': '*' });
        res.write(`retry: 2000\n: connected\n\n`);
        sseClients.add(res);
        const hb = setInterval(() => res.write(`: hb ${Date.now()}\n\n`), 15_000);
        req.on('close', () => {
          clearInterval(hb);
          sseClients.delete(res);
        });
        return;
      }
      if (p === '/notify') {
        const body = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
        const n = {
          id: body.id || `n-${Date.now()}`,
          title: body.title || '새 알림',
          body: body.body || 'PoC 테스트 알림입니다.',
          route: body.route || '/notifications',
          ttlMs: Number(body.ttlMs || 8000),
        };
        return json(res, 200, broadcast('notification', n));
      }
      if (p === '/control') {
        const body = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
        return json(res, 200, broadcast('control', { action: body.action }));
      }
      if (p === '/poc/mark') {
        const name = url.searchParams.get('name') || 'launch';
        marks[name] = Date.now();
        if (name === 'launch') for (const k of Object.keys(ready)) delete ready[k];
        return json(res, 200, { name, at: marks[name] });
      }
      if (p === '/poc/ready') {
        const stack = url.searchParams.get('stack') || 'unknown';
        const win = url.searchParams.get('window') || 'main';
        if (win === 'popup') {
          reports.popups.push({ stack, id: url.searchParams.get('id') || '', at: Date.now() });
          return json(res, 200, { stack, window: win });
        }
        if (!ready[stack]) ready[stack] = Date.now();
        const version = url.searchParams.get('version');
        if (version) reports.versions.push({ stack, version, at: Date.now() });
        return json(res, 200, { stack, at: ready[stack] });
      }
      if (p === '/poc/route') {
        reports.routes.push({ stack: url.searchParams.get('stack') || 'unknown', route: url.searchParams.get('route') || '', at: Date.now() });
        return json(res, 200, { ok: true });
      }
      if ((p === '/poc/g5' || p === '/poc/update') && req.method === 'POST') {
        const body = await readBody(req);
        (p === '/poc/g5' ? reports.g5 : reports.updates).push({ ...body, at: Date.now() });
        return json(res, 200, { ok: true });
      }
      if (p === '/poc/reset') {
        for (const k of Object.keys(reports)) reports[k].length = 0;
        return json(res, 200, { ok: true });
      }
      if (p === '/poc/status') {
        const startup = {};
        for (const [k, v] of Object.entries(ready)) if (marks.launch) startup[k] = v - marks.launch;
        return json(res, 200, { marks, ready, startupMs: startup, sseClients: sseClients.size, ...reports });
      }
      if (p.startsWith('/updates/') && (req.method === 'GET' || req.method === 'HEAD')) {
        // 정적 피드. 경로 이탈을 막는다.
        const rel = decodeURIComponent(p.slice('/updates/'.length));
        const file = path.resolve(feedDir, rel);
        if (!file.startsWith(path.resolve(feedDir) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, { error: 'not_found' });
        const st = fs.statSync(file);
        log(`[feed] ${req.method} ${rel} (${req.socket.encrypted ? 'https' : 'http'})`);
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-store' });
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(file).pipe(res);
      }
      if (p === '/healthz') return json(res, 200, { ok: true });
      json(res, 404, { error: 'not_found' });
    } catch (e) {
      log(`[error] ${e.stack || e}`);
      if (!res.headersSent) json(res, 500, { error: 'server_error' });
    }
  });

  let tlsServer = null;
  return {
    server,
    broadcast,
    /** 같은 처리기를 HTTPS로도 연다(로컬 HTTPS 업데이트 피드). */
    listenTls({ cert, key, port = 8443, host = '127.0.0.1' }) {
      tlsServer = https.createServer({ cert, key }, (req, res) => server.emit('request', req, res));
      return new Promise((resolve) => tlsServer.listen(port, host, () => resolve(`https://${host}:${tlsServer.address().port}`)));
    },
    listen(port = 8787, host = '127.0.0.1') {
      return new Promise((resolve) => {
        server.listen(port, host, () => {
          baseUrl = `http://${host}:${server.address().port}`;
          resolve(baseUrl);
        });
      });
    },
    close() {
      for (const res of sseClients) res.end();
      tlsServer?.close();
      return new Promise((r) => server.close(r));
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('server.mjs')) {
  const port = Number(process.env.POC_MOCK_PORT || 8787);
  const s = createMockServer({ log: (m) => console.log(new Date().toISOString(), m) });
  s.listen(port).then((u) => console.log(`mock server listening on ${u}`));
  const { POC_TLS_CERT: certFile, POC_TLS_KEY: keyFile } = process.env;
  if (certFile && keyFile) {
    s.listenTls({ cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile), port: Number(process.env.POC_TLS_PORT || 8443) }).then((u) =>
      console.log(`mock server (update feed) listening on ${u}`),
    );
  }
}
