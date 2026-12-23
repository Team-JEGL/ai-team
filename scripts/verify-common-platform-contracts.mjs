import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const contractRoot = fileURLToPath(new URL('../contracts/common-platform/', import.meta.url));
const draft = 'v0.1.0-draft';
const e1 = 'e1-v0.1.0';
const community = 'community-v0.1.0';
const community2 = 'community-v0.2.0';
const asset = 'asset-opening-v0.1.0';
const assetCore = 'asset-core-v0.1.0';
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

function runPackage(pkg, checks) {
  let passed = 0;
  for (const [name, command, args] of checks) {
    console.log(`\n[${pkg}] ${name}`);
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
        node('check-community', 'tools/check-community.mjs', '.', '--e1', `../${e1}`, '--platform-common', communitySchemas),
        ['check-opening-matrix', communityPython, ['-I', 'tools/check-opening-matrix.py', '.']],
      ]),
      runPackage(community2, [
        generic(),
        node('check-community', 'tools/check-community.mjs', '.', '--e1', `../${e1}`, '--platform-common', community2Schemas),
        ['check-opening-matrix', communityPython, ['-I', 'tools/check-opening-matrix.py', '.']],
      ]),
      runPackage(asset, [
        generic('--platform-common', repo),
        ['check-reservation-event', assetPython, ['-I', 'tools/check-reservation-event.py', repo]],
      ]),
      runPackage(assetCore, [
        generic(),
        node('check-asset-core', 'tools/check-asset-core.mjs', '.', '--opening', `../${asset}`),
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
