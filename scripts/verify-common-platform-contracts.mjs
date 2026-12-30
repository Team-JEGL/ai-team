import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const contractRoot = fileURLToPath(new URL('../contracts/common-platform/', import.meta.url));
const draft = 'v0.1.0-draft';
const e1 = 'e1-v0.1.0';
const community = 'community-v0.1.0';
const community2 = 'community-v0.2.0';
const community3 = 'community-v0.3.0';
const asset = 'asset-opening-v0.1.0';
const assetCore = 'asset-core-v0.1.0';
const assetCore2 = 'asset-core-v0.2.0';
const activity = 'activity-v0.1.0-draft';
const audit = 'admin-audit-v0.1.0';
const pins = {
  [e1]: 'd59dc3452fad529c2739974792672ba3f9cb6f4b',
  [community]: 'a90da950a1ac7048fe0bc532a5cb6ef4711a0c49',
  [community2]: 'c51cb9c7b9bd37e046975cb049c665ed2a9455bb',
  [asset]: '00acb0329a3ebe0de375d39c2b87ab29e7a492d2',
};
const schemaTree = 'common-contracts/src/main/resources/schemas';
const t0 = join(contractRoot, draft, 'tools/validate-contracts.mjs');
// community-v0.1.0 is frozen (D-V41-97), and its checker compares e1 clients including descriptions.
// It is checked against this fixed copy of the e1 catalog it was approved with, not the live e1 file.
const e1ScopesFixture = fileURLToPath(new URL('../.github/contract-ci/fixtures/community-v0.1.0/e1-auth-scopes.yaml', import.meta.url));
const e1ScopesPath = join('auth-service', 'scopes.yaml');
const timeout = 60_000;

function input(name, type) {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`${name}에 경로를 지정하세요.`);
  const path = resolve(value);
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!(type === 'directory' ? stat?.isDirectory() : stat?.isFile())) {
    throw new Error(`${name} 경로를 확인하세요 (${path}).`);
  }
  return path;
}

function readGit(repo, args) {
  const result = spawnSync('git', ['--no-replace-objects', '-C', repo, ...args], { timeout });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')}: ${result.error?.message || result.stderr?.toString().trim() || result.signal}`);
  }
  return result.stdout;
}

function exportSchemas(repo, temp, pkg) {
  const tree = `${pins[pkg]}:${schemaTree}`;
  const dir = join(temp, pkg);
  const files = readGit(repo, ['ls-tree', '-z', '--name-only', tree])
    .toString().split('\0').filter((name) => name.endsWith('.schema.json'));
  if (!files.length) throw new Error(`${tree}에 스키마가 없습니다.`);
  mkdirSync(dir);
  for (const file of files) writeFileSync(join(dir, file), readGit(repo, ['show', `${tree}/${file}`]));
  return dir;
}

// e1 as community-v0.1.0 was approved: the live e1 package with only the fixed scope catalog swapped in.
function frozenE1(temp) {
  const dir = join(temp, `${e1}-for-${community}`);
  cpSync(join(contractRoot, e1), dir, { recursive: true });
  copyFileSync(e1ScopesFixture, join(dir, e1ScopesPath));
  return dir;
}

// Entries added to the live e1 catalog after community-v0.1.0 was approved. Each needs a decision ID.
// The live entry must equal the expected value exactly (client descriptions aside, as for every client).
const e1AddedAfterFixture = {
  clients: [
    { clientId: 'svc-challenge', grantTypes: ['client_credentials'] }, // D-V41-105
  ],
  scopes: [
    { name: 'reward.badge:verify', kind: 'service', audience: 'reward-service', clients: ['svc-challenge'] }, // D-V41-105
    { name: 'ai.info-desk:read', kind: 'user', audience: 'ai-agent-service', clients: ['web-bff'] }, // Duet-D75, D-V41-115, DL-A01
    { name: 'ai.info-desk.handoff:write', kind: 'user', audience: 'ai-agent-service', clients: ['web-bff'] }, // Duet-D75, D-V41-115, DL-A01
  ],
};

// The fixed copy may differ from the live e1 catalog only in clients[].description
// and in the entries listed above, which must be absent from the fixed copy and match their expected values.
function checkE1ScopesFixture(yaml) {
  const YAML = createRequire(import.meta.url)(yaml);
  const read = (file) => {
    const doc = YAML.parse(readFileSync(file, 'utf8'), { uniqueKeys: true });
    if (!Array.isArray(doc?.clients) || !Array.isArray(doc?.scopes)) throw new Error(`${file}에 clients·scopes 목록이 없습니다.`);
    return doc;
  };
  const withoutDescription = ({ description, ...entry }) => entry;
  const normalize = (doc) => ({ ...doc, clients: doc.clients.map(withoutDescription) });
  const fixture = read(e1ScopesFixture);
  const live = read(join(contractRoot, e1, e1ScopesPath));
  const problems = [];
  const added = (list, key) => {
    for (const expected of e1AddedAfterFixture[list]) {
      const name = expected[key];
      const matches = live[list].filter((entry) => entry[key] === name);
      if (fixture[list].some((entry) => entry[key] === name)) problems.push(`${name}: 고정 사본에 이미 있음`);
      if (matches.length !== 1) {
        problems.push(`${name}: 현재 e1에 ${matches.length}개`);
        continue;
      }
      const { description, ...rest } = matches[0];
      if (list === 'scopes' && !(typeof description === 'string' && description.length > 0)) problems.push(`${name}: description 없음`);
      if (!isDeepStrictEqual(rest, expected)) problems.push(`${name}: 기대값과 다름 ${JSON.stringify(rest)}`);
    }
  };
  added('clients', 'clientId');
  added('scopes', 'name');
  for (const problem of problems) console.error(`추가 허용 항목 오류 — ${problem}`);
  const addedClients = e1AddedAfterFixture.clients.map((c) => c.clientId);
  const addedScopes = e1AddedAfterFixture.scopes.map((s) => s.name);
  const trimmed = {
    ...live,
    clients: live.clients.filter((c) => !addedClients.includes(c.clientId)),
    scopes: live.scopes.filter((s) => !addedScopes.includes(s.name)),
  };
  const same = isDeepStrictEqual(normalize(fixture), normalize(trimmed));
  if (!same) console.error(`e1 ${e1ScopesPath}가 고정 사본과 clients[].description·추가 허용 항목 외에도 다릅니다.`);
  return same && problems.length === 0;
}

function runPackage(pkg, checks) {
  let passed = 0;
  for (const [name, command, args] of checks) {
    console.log(`\n[${pkg}] ${name}`);
    if (typeof command === 'function') {
      let ok = false;
      try {
        ok = command();
      } catch (error) {
        console.error(error.message);
      }
      if (ok) passed++;
      else console.error(`[${pkg}] ${name} 실패`);
      continue;
    }
    const result = spawnSync(command, args, { cwd: join(contractRoot, pkg), stdio: 'inherit', timeout });
    if (result.status === 0) {
      passed++;
    } else {
      console.error(`[${pkg}] ${name} 실패 (${result.error?.message ?? result.signal ?? `exit ${result.status}`})`);
    }
  }
  return { pkg, passed, total: checks.length };
}

function main() {
  const yaml = input('YAML_DIST', 'file');
  const repo = input('PLATFORM_COMMON_REPO', 'directory');
  const communityPython = input('COMMUNITY_PYTHON', 'file');
  const assetPython = input('ASSET_PYTHON', 'file');
  const auditPython = input('AUDIT_PYTHON', 'file');
  const temp = mkdtempSync(join(tmpdir(), 'common-platform-contracts-'));
  try {
    for (const [pkg, pin] of Object.entries(pins)) {
      console.log(`[${pkg}] platform-common ${readGit(repo, ['rev-parse', '--verify', `${pin}^{commit}`]).toString().trim()}`);
    }
    const e1Schemas = exportSchemas(repo, temp, e1);
    const communitySchemas = exportSchemas(repo, temp, community);
    const community2Schemas = exportSchemas(repo, temp, community2);
    const communityE1 = frozenE1(temp);
    const node = (name, ...args) => [name, process.execPath, [...args, '--yaml', yaml]];
    const generic = (...args) => node('T-0', t0, '.', ...args);
    const results = [
      runPackage(draft, [generic()]),
      runPackage(e1, [
        generic(),
        node('check-e1', 'tools/check-e1.mjs', '.', '--draft', `../${draft}`, '--platform-common', e1Schemas),
      ]),
      runPackage(community, [
        generic(),
        ['e1-scopes-fixture', () => checkE1ScopesFixture(yaml)],
        node('check-community', 'tools/check-community.mjs', '.', '--e1', communityE1, '--platform-common', communitySchemas),
        ['check-opening-matrix', communityPython, ['-I', 'tools/check-opening-matrix.py', '.']],
      ]),
      runPackage(community2, [
        generic(),
        node('check-community', 'tools/check-community.mjs', '.', '--e1', `../${e1}`, '--platform-common', community2Schemas),
        ['check-opening-matrix', communityPython, ['-I', 'tools/check-opening-matrix.py', '.']],
      ]),
      runPackage(community3, [
        generic(),
        node('check-community-v030', 'tools/check-community-v030.mjs', '.', '--v020', `../${community2}`, '--platform-common', community2Schemas),
      ]),
      runPackage(asset, [
        generic('--platform-common', repo),
        ['check-reservation-event', assetPython, ['-I', 'tools/check-reservation-event.py', repo]],
        ['check-compensation', assetPython, ['-I', 'tools/check-compensation.py']],
      ]),
      runPackage(assetCore, [
        generic(),
        node('check-asset-core', 'tools/check-asset-core.mjs', '.', '--opening', `../${asset}`),
      ]),
      runPackage(assetCore2, [
        generic(),
        node('check-asset-core', 'tools/check-asset-core.mjs', '.', '--opening', `../${asset}`, '--v1', `../${assetCore}`),
      ]),
      runPackage(activity, [
        ['check-activity-envelope', assetPython, ['-I', 'tools/check-activity-envelope.py', repo]],
      ]),
      runPackage(audit, [['verify.py', auditPython, ['-I', 'verify.py']]]),
    ];

    console.log('\n패키지별 결과 (통과한 공식 진입점 수)');
    for (const { pkg, passed, total } of results) {
      console.log(`[${pkg}] ${passed === total ? 'PASS' : 'FAIL'} ${passed}/${total}`);
    }
    console.log('[asset-opening-draft] 문서 전용. 실행 가능한 계약과 검사 진입점이 없으며 개설 상태·응답 예시는 Community와 Asset 검사에서 검증합니다.');
    return results.every(({ passed, total }) => passed === total) ? 0 : 1;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`검증 준비 실패 (${error.message})`);
  process.exitCode = 2;
}
