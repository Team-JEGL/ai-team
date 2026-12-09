// M-2 로컬 HTTPS 피드용 인증서를 만든다(무료, 이 기기 전용). 코드 서명 인증서가 아니다.
//   node measure/make-cert.mjs [출력 디렉터리=results/tls]
// 만드는 것:
//   poc-local-ca.crt  로컬 CA. nameConstraints로 127.0.0.1·::1·localhost에만 쓸 수 있게 제한한다.
//   server.crt/.key   모의 서버 HTTPS(127.0.0.1:8443)용
// CA 개인 키는 서버 인증서 발급 직후 지운다(이 CA로 다른 인증서를 더 만들 수 없게).
// 신뢰 등록·해제 방법은 README "M-2 로컬 HTTPS 피드"와 출력 메시지를 따른다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || path.join(root, 'results', 'tls'));
fs.mkdirSync(out, { recursive: true });

function findOpenssl() {
  const candidates = ['openssl'];
  if (process.platform === 'win32') candidates.push('C:\\Program Files\\Git\\usr\\bin\\openssl.exe', 'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe');
  for (const c of candidates) {
    try {
      execFileSync(c, ['version'], { stdio: 'ignore' });
      return c;
    } catch {
      /* 다음 후보 */
    }
  }
  throw new Error('openssl을 찾지 못했다. Windows는 Git for Windows에 포함된 openssl을 쓴다(README 1장).');
}
const openssl = findOpenssl();
const run = (...args) => execFileSync(openssl, args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: out });
const f = (n) => path.join(out, n);

fs.writeFileSync(
  f('ca.cnf'),
  `[req]
distinguished_name = dn
prompt = no
[dn]
CN = Project-B PoC Local CA (127.0.0.1 only)
[v3_ca]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
nameConstraints = critical, permitted;IP:127.0.0.1/255.255.255.255, permitted;IP:0:0:0:0:0:0:0:1/FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF, permitted;DNS:localhost
`,
);
fs.writeFileSync(
  f('server.cnf'),
  `[req]
distinguished_name = dn
prompt = no
[dn]
CN = 127.0.0.1
[v3_srv]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = IP:127.0.0.1, IP:::1, DNS:localhost
authorityKeyIdentifier = keyid
`,
);

run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '30', '-keyout', 'poc-local-ca.key', '-out', 'poc-local-ca.crt', '-config', 'ca.cnf', '-extensions', 'v3_ca');
run('req', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-keyout', 'server.key', '-out', 'server.csr', '-config', 'server.cnf');
run('x509', '-req', '-in', 'server.csr', '-CA', 'poc-local-ca.crt', '-CAkey', 'poc-local-ca.key', '-CAcreateserial', '-days', '30', '-sha256', '-out', 'server.crt', '-extfile', 'server.cnf', '-extensions', 'v3_srv');
for (const n of ['poc-local-ca.key', 'server.csr', 'poc-local-ca.srl', 'ca.cnf', 'server.cnf']) fs.rmSync(f(n), { force: true });
// Linux용: 시스템 CA 묶음 + 로컬 CA (SSL_CERT_FILE로 지정, 시스템 저장소를 바꾸지 않음)
const sysBundle = ['/etc/ssl/certs/ca-certificates.crt', '/etc/pki/tls/certs/ca-bundle.crt'].find((p) => fs.existsSync(p));
if (sysBundle) fs.writeFileSync(f('ca-bundle-with-poc.crt'), fs.readFileSync(sysBundle, 'utf8') + '\n' + fs.readFileSync(f('poc-local-ca.crt'), 'utf8'));
const fp = run('x509', '-in', 'poc-local-ca.crt', '-noout', '-fingerprint', '-sha1').toString().trim();

console.log(`인증서를 만들었다: ${out}
  CA: poc-local-ca.crt (${fp}, 30일, 127.0.0.1·::1·localhost 전용)
  서버: server.crt / server.key

신뢰 등록(현재 사용자만, 관리자 권한 불필요) — README의 M-2 절 참고:
  Windows : certutil -user -addstore Root "${f('poc-local-ca.crt')}"
  macOS   : security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db "${f('poc-local-ca.crt')}"
  Linux   : 시스템 저장소는 건드리지 않는다. 앱 실행 시 SSL_CERT_FILE="${f('ca-bundle-with-poc.crt')}" (측정 스크립트가 자동 지정)
측정 뒤 해제:
  Windows : certutil -user -delstore Root "Project-B PoC Local CA (127.0.0.1 only)"
  macOS   : security delete-certificate -c "Project-B PoC Local CA (127.0.0.1 only)" ~/Library/Keychains/login.keychain-db`);
