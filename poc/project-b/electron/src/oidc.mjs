// 시스템 브라우저 로그인: OAuth 2.0 Authorization Code + PKCE(S256), 공개 클라이언트, 루프백 리디렉트(RFC 8252).
// electron 모듈에 의존하지 않으므로 node:test로 직접 검증한다(openExternal 주입).
import http from 'node:http';
import crypto from 'node:crypto';

const b64url = (buf) => Buffer.from(buf).toString('base64url');

export function createPkcePair() {
  const verifier = b64url(crypto.randomBytes(32)); // 43자, RFC 7636 4.1 범위(43~128)
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge, method: 'S256' };
}

const DONE_HTML = (ok, msg) => `<!doctype html><meta charset="utf-8"><title>Project-B</title>
<body style="font-family:sans-serif;max-width:420px;margin:60px auto"><h2>${ok ? '로그인 완료' : '로그인 실패'}</h2><p>${msg}</p><p>이 탭은 닫아도 됩니다.</p></body>`;

/** 루프백 리스너를 127.0.0.1의 임의 포트에 연다. 첫 /callback 요청 하나만 받는다. */
export function startLoopback({ timeoutMs = 180_000 } = {}) {
  return new Promise((resolveListen, rejectListen) => {
    let settle;
    const result = new Promise((resolve, reject) => (settle = { resolve, reject }));
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/callback') {
        res.writeHead(404).end();
        return;
      }
      const params = Object.fromEntries(url.searchParams);
      const ok = !!params.code && !params.error;
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close' });
      res.end(DONE_HTML(ok, ok ? '앱으로 돌아가세요.' : `오류: ${String(params.error || 'unknown').replace(/[<>&]/g, '')}`));
      cleanup();
      settle.resolve(params);
    });
    const timer = setTimeout(() => {
      cleanup();
      settle.reject(new Error('login timeout'));
    }, timeoutMs);
    function cleanup() {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections?.();
    }
    server.on('error', rejectListen);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveListen({ redirectUri: `http://127.0.0.1:${port}/callback`, result, cancel: cleanup });
    });
  });
}

async function postForm(url, form) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`token endpoint ${res.status}: ${body.error || ''} ${body.error_description || ''}`.trim());
  return body;
}

export async function discover(issuer) {
  const res = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error(`discovery failed: ${res.status}`);
  return res.json();
}

/**
 * @param {{issuer:string, clientId:string, openExternal:(url:string)=>Promise<void>|void, timeoutMs?:number, scope?:string}} o
 */
export async function loginWithPkce({ issuer, clientId, openExternal, timeoutMs, scope = 'openid offline_access' }) {
  const meta = await discover(issuer);
  const pkce = createPkcePair();
  const state = b64url(crypto.randomBytes(16));
  const nonce = b64url(crypto.randomBytes(16));
  const lb = await startLoopback({ timeoutMs });
  const auth = new URL(meta.authorization_endpoint);
  auth.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: lb.redirectUri,
    scope,
    state,
    nonce,
    code_challenge: pkce.challenge,
    code_challenge_method: pkce.method,
  }).toString();
  try {
    await openExternal(auth.toString());
  } catch (e) {
    lb.cancel();
    throw e;
  }
  const cb = await lb.result;
  if (cb.state !== state) throw new Error('state mismatch');
  if (cb.error) throw new Error(`authorization error: ${cb.error}`);
  if (cb.iss && cb.iss !== meta.issuer) throw new Error('issuer mismatch (RFC 9207)');
  const tokens = await postForm(meta.token_endpoint, {
    grant_type: 'authorization_code',
    code: cb.code,
    redirect_uri: lb.redirectUri,
    client_id: clientId,
    code_verifier: pkce.verifier,
  });
  return { tokens, redirectUri: lb.redirectUri };
}

export async function refresh({ issuer, clientId, refreshToken }) {
  const meta = await discover(issuer);
  return postForm(meta.token_endpoint, { grant_type: 'refresh_token', refresh_token: refreshToken, client_id: clientId });
}
