// node --test tests/worktree-hook.test.mjs
// Builds an AI/{ai-team,projects/<repo>} layout in a temp directory and runs the real hook
// through bash, as Cezar does. Set CEZ_BIN to also render the command with Cezar's template code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { clearRepositoryGitEnv } from './git-fixture-env.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = await import(pathToFileURL(path.join(repo, 'scripts/lib/worktree-identity.mjs')).href);
const LEGACY = "pwsh.exe -NoProfile -NonInteractive -File 'C:/AI/ai-team/scripts/Configure-Worktree.ps1' -ProjectRoot {{ root_path }}";
const EXPECTED = 'node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}';
const NOREPLY = '108860070+42jeelee@users.noreply.github.com';
const SSH = process.platform === 'win32' ? 'C:/Windows/System32/OpenSSH/ssh.exe' : 'ssh';
const sshCommand = key => `${SSH} -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "${key.replaceAll('\\', '/')}"`;
// The key the shipped catalog selects on this OS (darwin: ~/.ssh/jeelee_github, otherwise legacy name).
const catalogKey = home => (process.platform === 'darwin' ? path.join(home, '.ssh/jeelee_github') : path.join(home, '.ssh/id_ed25519_jeelee'));

function sh(cmd, args, opts = {}) {
    const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
    return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}
function ok(cmd, args, opts) {
    const r = sh(cmd, args, opts);
    assert.equal(r.code, 0, `${cmd} ${args.join(' ')}\n${r.out}`);
    return r.out;
}

/** Serializes a catalog object to the psd1 subset parsePsd1 reads (the psd1 is the only catalog source). */
function toPsd1(value) {
    if (typeof value === 'string') return `'${value.replaceAll("'", "''")}'`;
    if (typeof value === 'boolean') return value ? '$true' : '$false';
    if (value === null) return '$null';
    if (typeof value === 'number') return String(value);
    return `@{ ${Object.entries(value).map(([k, v]) => `'${k.replaceAll("'", "''")}' = ${toPsd1(v)}`).join('; ')} }`;
}

/** keys: key files to create under home/.ssh; gitconfig: write ~/.gitconfig-jeelee; catalog: catalog object written as the psd1. */
function fixture(t, { keys = [], gitconfig = false, catalog } = {}) {
    const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'team-jegl-hook-')));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const ai = path.join(tmp, 'AI'), team = path.join(ai, 'ai-team'), home = path.join(tmp, 'home');
    for (const dir of ['scripts', 'config']) fs.cpSync(path.join(repo, dir), path.join(team, dir), { recursive: true });
    if (catalog) fs.writeFileSync(path.join(team, 'config/repositories.psd1'), toPsd1(catalog));
    fs.mkdirSync(path.join(home, '.ssh'), { recursive: true });
    for (const key of keys) fs.writeFileSync(path.join(home, '.ssh', key), '');
    const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig-global'), GIT_CONFIG_NOSYSTEM: '1' };
    clearRepositoryGitEnv(env);
    for (const name of ['AI_TEAM_ROOT', 'TEAMJEGL_HOME', 'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) delete env[name];
    if (gitconfig) {
        ok('git', ['config', '--file', path.join(home, '.gitconfig-jeelee'), 'user.name', '42jeelee'], { env });
        ok('git', ['config', '--file', path.join(home, '.gitconfig-jeelee'), 'user.email', 'fixture@example.test'], { env });
    }
    const project = path.join(ai, 'projects', 'web-bff');
    fs.mkdirSync(project, { recursive: true });
    const g = (...args) => ok('git', ['-C', project, '-c', 'user.name=seed', '-c', 'user.email=seed@example.test', ...args], { env });
    g('init', '-q', '-b', 'main');
    g('commit', '-q', '--allow-empty', '-m', 'seed');
    const worktree = path.join(project, '.ai/cezar/worktrees/task-1');
    g('worktree', 'add', '-q', '-b', 'cez/task-1', worktree);
    const configFile = path.join(project, '.ai/cezar/config.json');
    fs.writeFileSync(configFile, JSON.stringify({
        defaultRunner: 'codex', systemPrompt: 'keep me',
        worktreeLifecycle: { beforeRemove: [], afterCreate: [
            { id: 'other', command: 'echo unrelated' },
            { id: 'identity', command: LEGACY },
            { id: 'dup', command: LEGACY.replaceAll("'", '') },
        ] },
    }, null, 2) + '\n');
    const hook = path.join(team, 'scripts/configure-worktree.mjs');
    const runHook = () => sh('node', [hook, '--project-root', project], { cwd: worktree, env });
    const worktreeConfig = key => sh('git', ['-C', worktree, 'config', '--worktree', '--get', key], { env });
    return { tmp, team, home, project, worktree, configFile, env, runHook, worktreeConfig };
}

async function render(command, root) {
    if (!process.env.CEZ_BIN) return command.replaceAll('{{ root_path }}', `'${root.replaceAll("'", `'\\''`)}'`);
    const dist = path.dirname(fs.realpathSync(process.env.CEZ_BIN));
    const { renderLifecycleCommand } = await import(pathToFileURL(path.join(dist, 'worktree-lifecycle/templates.js')).href);
    return renderLifecycleCommand(command, { root_path: root, worktree_path: root, worktree_id: 'x', task_id: 'x' });
}

test('catalog: psd1 parses nested Identities; Windows roots fall back to the checkout layout off Windows', () => {
    const catalog = lib.loadCatalog(repo);
    assert.equal(catalog.Accounts['42jeelee'], 'jeelee');
    assert.equal(catalog.Repositories['web-bff'].Login, '42jeelee');
    assert.equal(catalog.Repositories['web-bff'].Create, true);
    assert.equal(catalog.Repositories['platform-web'].Login, 'ggyaal');
    assert.deepEqual(catalog.Identities.jeelee, { Name: '42jeelee', Email: NOREPLY, SshKey: { darwin: '~/.ssh/jeelee_github' } });
    assert.deepEqual(catalog.Identities.ggyaal, { Name: 'ggyaal', Email: '72740806+ggyaal@users.noreply.github.com', SshKey: { darwin: '~/.ssh/ggyaal_github' } });
    assert.ok(path.isAbsolute(catalog.TeamRoot) && path.isAbsolute(catalog.ProjectsRoot));
    if (process.platform !== 'win32') assert.ok(!catalog.TeamRoot.includes('C:'));
    assert.deepEqual(lib.parsePsd1("@{ A = 'it''s'; B = @{ 'x-y' = $true; n = 3 } # c\n}"), { A: "it's", B: { 'x-y': true, n: 3 } });
    assert.throws(() => lib.parsePsd1("@{ A = 'x' "), /구문 오류|키/);
});

test('expandKeyPath: ~ expansion, Windows paths, relative and foreign paths rejected', () => {
    assert.equal(lib.expandKeyPath('~/.ssh/k', '/Users/h', 'darwin'), '/Users/h/.ssh/k');
    assert.equal(lib.expandKeyPath('~', '/Users/h', 'linux'), '/Users/h');
    assert.equal(lib.expandKeyPath('/opt/keys/k', '/Users/h', 'linux'), '/opt/keys/k');
    assert.equal(lib.expandKeyPath('~\\.ssh\\k', 'C:\\Users\\h', 'win32'), 'C:\\Users\\h\\.ssh\\k');
    assert.equal(lib.expandKeyPath('~/.ssh/k', 'C:\\Users\\h', 'win32'), 'C:\\Users\\h\\.ssh\\k');
    assert.equal(lib.expandKeyPath('C:/Users/h/.ssh/k', 'C:\\Users\\h', 'win32'), 'C:\\Users\\h\\.ssh\\k');
    assert.equal(lib.expandKeyPath('\\\\srv\\share\\k', 'C:\\Users\\h', 'win32'), '\\\\srv\\share\\k');
    assert.throws(() => lib.expandKeyPath('C:\\Users\\h\\k', '/Users/h', 'darwin'), /절대 경로/);
    assert.throws(() => lib.expandKeyPath('/Users/h/k', 'C:\\Users\\h', 'win32'), /절대 경로/);
    assert.throws(() => lib.expandKeyPath('.ssh/k', '/Users/h', 'darwin'), /절대 경로/);
    assert.throws(() => lib.expandKeyPath('~user/k', '/Users/h', 'darwin'), /절대 경로/);
    assert.throws(() => lib.expandKeyPath('', '/Users/h', 'darwin'), /비어/);
});

test('catalog identity without ~/.gitconfig-<profile>: update dry-run/apply, then the hook runs through bash', async t => {
    const f = fixture(t, { keys: ['jeelee_github', 'id_ed25519_jeelee'] });
    assert.ok(!fs.existsSync(path.join(f.home, '.gitconfig-jeelee')));
    const updater = path.join(f.team, 'scripts/update-worktree-hooks.mjs');
    const original = fs.readFileSync(f.configFile, 'utf8');

    const dry = ok('node', [updater, '--project-root', f.project, '--dry-run'], { env: f.env });
    assert.match(dry, /\[PLAN\]/);
    assert.ok(dry.includes(EXPECTED));
    assert.equal(fs.readFileSync(f.configFile, 'utf8'), original, 'dry-run must not write');
    assert.ok(!fs.existsSync(path.join(f.project, '.ai/cezar/backups')), 'dry-run must not back up');

    ok('node', [updater, '--project-root', f.project], { env: f.env });
    const updated = JSON.parse(fs.readFileSync(f.configFile, 'utf8'));
    assert.deepEqual(updated.worktreeLifecycle.afterCreate, [
        { id: 'other', command: 'echo unrelated' },
        { id: 'identity', command: EXPECTED },
    ]);
    assert.equal(updated.systemPrompt, 'keep me');
    const backups = fs.readdirSync(path.join(f.project, '.ai/cezar/backups'));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(f.project, '.ai/cezar/backups', backups[0], 'config.json'), 'utf8'), original);
    assert.match(ok('node', [updater, '--project-root', f.project], { env: f.env }), /\[SAME\]/);

    const command = await render(EXPECTED, f.project);
    const hook = sh('bash', ['-c', command], { cwd: f.worktree, env: f.env });
    assert.equal(hook.code, 0, hook.out);
    assert.match(hook.out, /\[OK\] Git and SSH identity: 42jeelee/);
    assert.equal(f.worktreeConfig('user.name').out, '42jeelee');
    assert.equal(f.worktreeConfig('user.email').out, NOREPLY);
    assert.equal(f.worktreeConfig('core.sshCommand').out, sshCommand(catalogKey(f.home)));
    assert.match(ok('git', ['-C', f.worktree, 'var', 'GIT_AUTHOR_IDENT'], { env: f.env }), new RegExp(`^42jeelee <${NOREPLY.replace(/[.+]/g, '\\$&')}> `));
    assert.equal(sh('git', ['-C', f.project, 'config', '--worktree', '--get', 'user.name'], { env: f.env }).code, 1, 'main checkout untouched');
    assert.equal(sh('bash', ['-c', command], { cwd: f.worktree, env: f.env }).code, 0, 'hook is idempotent');
});

test('legacy rule when the catalog has no Identities: ~/.gitconfig-<profile> and ~/.ssh/id_ed25519_<profile>', t => {
    const catalog = { ...lib.parsePsd1(fs.readFileSync(path.join(repo, 'config/repositories.psd1'), 'utf8')) };
    delete catalog.Identities;
    const f = fixture(t, { keys: ['id_ed25519_jeelee'], gitconfig: true, catalog });
    const r = f.runHook();
    assert.equal(r.code, 0, r.out);
    assert.equal(f.worktreeConfig('user.email').out, 'fixture@example.test');
    assert.equal(f.worktreeConfig('core.sshCommand').out, sshCommand(path.join(f.home, '.ssh/id_ed25519_jeelee')));
});

test('catalog SshKey as a plain string with ~ applies on every platform', t => {
    const catalog = lib.parsePsd1(fs.readFileSync(path.join(repo, 'config/repositories.psd1'), 'utf8'));
    catalog.Identities.jeelee.SshKey = '~/.ssh/custom_key';
    const f = fixture(t, { keys: ['custom_key'], catalog });
    const r = f.runHook();
    assert.equal(r.code, 0, r.out);
    assert.equal(f.worktreeConfig('core.sshCommand').out, sshCommand(path.join(f.home, '.ssh/custom_key')));
});

test('fails before writing anything when the key or identity values are missing', t => {
    const noWrites = f => {
        assert.equal(sh('git', ['-C', f.worktree, 'config', '--local', '--get', 'extensions.worktreeConfig'], { env: f.env }).code, 1, 'extensions untouched');
        const file = path.resolve(f.worktree, ok('git', ['rev-parse', '--git-path', 'config.worktree'], { cwd: f.worktree, env: f.env }));
        assert.ok(file.includes(`${path.sep}worktrees${path.sep}task-1`) && !fs.existsSync(file), `no config.worktree: ${file}`);
    };
    const missingKey = fixture(t, { gitconfig: true });
    let r = missingKey.runHook();
    assert.equal(r.code, 1);
    assert.match(r.out, /SSH 키 파일을 찾을 수 없습니다: .*(jeelee_github|id_ed25519_jeelee)/);
    noWrites(missingKey);

    const catalog = lib.parsePsd1(fs.readFileSync(path.join(repo, 'config/repositories.psd1'), 'utf8'));
    delete catalog.Identities.jeelee.Email;
    const noEmail = fixture(t, { keys: ['jeelee_github', 'id_ed25519_jeelee'], catalog });
    r = noEmail.runHook();
    assert.equal(r.code, 1);
    assert.match(r.out, /Name\/Email이 없고/);
    noWrites(noEmail);

    const wrongName = lib.parsePsd1(fs.readFileSync(path.join(repo, 'config/repositories.psd1'), 'utf8'));
    wrongName.Identities.jeelee.Name = 'someone-else';
    const mismatch = fixture(t, { keys: ['jeelee_github', 'id_ed25519_jeelee'], catalog: wrongName });
    r = mismatch.runHook();
    assert.equal(r.code, 1);
    assert.match(r.out, /배정 계정과 다릅니다/);
    noWrites(mismatch);
});

test('hook refuses a worktree of another project and an uncatalogued path', t => {
    const f = fixture(t, { keys: ['jeelee_github', 'id_ed25519_jeelee'] });
    const script = path.join(f.team, 'scripts/configure-worktree.mjs');
    const other = path.join(f.tmp, 'AI/projects/auth-service');
    fs.mkdirSync(other, { recursive: true });
    ok('git', ['init', '-q', other], { env: f.env });
    const wrong = sh('node', [script, '--project-root', other], { cwd: f.worktree, env: f.env });
    assert.notEqual(wrong.code, 0);
    assert.match(wrong.out, /속하지 않습니다/);
    const unknown = path.join(f.tmp, 'elsewhere');
    fs.mkdirSync(unknown);
    ok('git', ['init', '-q', unknown], { env: f.env });
    const decision = sh('node', [script, '--project-root', unknown], { cwd: unknown, env: f.env });
    assert.notEqual(decision.code, 0);
    assert.match(decision.out, /결정 필요/);
    assert.equal(sh('node', [script], { cwd: f.worktree, env: f.env }).code, 1);
});

test('hook paths do not depend on the checkout folder name (AI_TEAM_ROOT)', t => {
    const previous = process.env.AI_TEAM_ROOT;
    t.after(() => { if (previous === undefined) delete process.env.AI_TEAM_ROOT; else process.env.AI_TEAM_ROOT = previous; });
    process.env.AI_TEAM_ROOT = path.join(os.tmpdir(), 'any-ai-root');
    const catalog = lib.loadCatalog(repo); // this checkout may be named anything, e.g. a CI clone
    assert.equal(catalog.TeamRoot, path.join(os.tmpdir(), 'any-ai-root', 'ai-team'));
    assert.equal(lib.hookCommand(catalog.TeamRoot, catalog), 'node {{ root_path }}/scripts/configure-worktree.mjs --project-root {{ root_path }}');
    assert.equal(lib.hookCommand(path.join(catalog.ProjectsRoot, 'web-bff'), catalog), EXPECTED);
    assert.equal(lib.hookCommand('/srv/x/projects/web-bff', { TeamRoot: '/srv/x/team-config' }),
        'node {{ root_path }}/../../team-config/scripts/configure-worktree.mjs --project-root {{ root_path }}');
});

test('only exact legacy single commands are replaced; compound commands are kept with a warning', t => {
    for (const command of [
        LEGACY,
        LEGACY.replaceAll("'", ''),
        'pwsh -NoProfile -File C:/AI/ai-team/scripts/Configure-Worktree.ps1 -ProjectRoot {{ root_path }}',
        'pwsh.exe   -NoProfile -NonInteractive -File "C:\\AI\\ai-team\\scripts\\Configure-Worktree.ps1" -ProjectRoot {{ root_path }} ',
        'node "/Users/h/AI/ai-team/scripts/configure-worktree.mjs" --project-root "{{ root_path }}"',
        EXPECTED,
    ]) assert.equal(lib.classifyHook(command, EXPECTED), 'replaceable', command);
    const compound = `${LEGACY} && npm ci`;
    for (const command of [compound, `cd x; ${LEGACY}`, `${LEGACY} -Verbose`])
        assert.equal(lib.classifyHook(command, EXPECTED), 'compound', command);
    assert.equal(lib.classifyHook('echo hi', EXPECTED), 'other');

    const only = lib.migrateConfig({ worktreeLifecycle: { afterCreate: [{ id: 'c', command: compound }] } }, EXPECTED);
    assert.equal(only.next, null);
    assert.equal(only.found, false);
    assert.match(only.warnings[0], /복합 명령/);
    const mixed = lib.migrateConfig({ worktreeLifecycle: { afterCreate: [{ id: 'c', command: compound }, { id: 'l', command: LEGACY }] } }, EXPECTED);
    assert.deepEqual(mixed.next.worktreeLifecycle.afterCreate, [{ id: 'c', command: compound }, { id: 'l', command: EXPECTED }]);
    assert.equal(mixed.warnings.length, 1);

    const f = fixture(t, { keys: ['jeelee_github', 'id_ed25519_jeelee'] });
    const config = JSON.parse(fs.readFileSync(f.configFile, 'utf8'));
    config.worktreeLifecycle.afterCreate = [{ id: 'c', command: compound }];
    fs.writeFileSync(f.configFile, JSON.stringify(config, null, 2) + '\n');
    const before = fs.readFileSync(f.configFile, 'utf8');
    const out = ok('node', [path.join(f.team, 'scripts/update-worktree-hooks.mjs'), '--project-root', f.project], { env: f.env });
    assert.match(out, /\[WARN\][\s\S]*복합 명령[\s\S]*npm ci/);
    assert.match(out, /\[NO-HOOK\]/);
    assert.equal(fs.readFileSync(f.configFile, 'utf8'), before, 'compound command left as is');
    assert.ok(!fs.existsSync(path.join(f.project, '.ai/cezar/backups')));
});

test('clear errors for a missing or non-directory <project>/.git and a key path that is a directory', t => {
    const f = fixture(t, { keys: ['id_ed25519_jeelee'] });
    const script = path.join(f.team, 'scripts/configure-worktree.mjs');
    const noGit = path.join(f.tmp, 'AI/projects/user-service');
    fs.mkdirSync(noGit, { recursive: true });
    let r = sh('node', [script, '--project-root', noGit], { cwd: f.worktree, env: f.env });
    assert.equal(r.code, 1);
    assert.match(r.out, /\.git이 없습니다/);
    assert.doesNotMatch(r.out, /ENOENT/);

    const gitFile = path.join(f.tmp, 'AI/projects/reward-service');
    fs.mkdirSync(gitFile, { recursive: true });
    fs.writeFileSync(path.join(gitFile, '.git'), 'gitdir: ../elsewhere\n');
    r = sh('node', [script, '--project-root', gitFile], { cwd: f.worktree, env: f.env });
    assert.equal(r.code, 1);
    assert.match(r.out, /\.git이 디렉터리가 아닙니다/);

    // The catalog key exists only as a directory: must fail like PowerShell's -PathType Leaf, before writing.
    if (process.platform === 'darwin') fs.mkdirSync(path.join(f.home, '.ssh/jeelee_github'));
    else { fs.rmSync(path.join(f.home, '.ssh/id_ed25519_jeelee')); fs.mkdirSync(path.join(f.home, '.ssh/id_ed25519_jeelee')); }
    r = f.runHook();
    assert.equal(r.code, 1);
    assert.match(r.out, /SSH 키 파일을 찾을 수 없습니다/);
    assert.equal(sh('git', ['-C', f.worktree, 'config', '--local', '--get', 'extensions.worktreeConfig'], { env: f.env }).code, 1, 'nothing written');
});
