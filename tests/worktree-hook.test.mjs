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

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEGACY = "pwsh.exe -NoProfile -NonInteractive -File 'C:/AI/ai-team/scripts/Configure-Worktree.ps1' -ProjectRoot {{ root_path }}";
const EXPECTED = 'node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}';

function sh(cmd, args, opts = {}) {
    const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
    return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}
function ok(cmd, args, opts) {
    const r = sh(cmd, args, opts);
    assert.equal(r.code, 0, `${cmd} ${args.join(' ')}\n${r.out}`);
    return r.out;
}

function fixture() {
    const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'team-jegl-hook-')));
    const ai = path.join(tmp, 'AI'), team = path.join(ai, 'ai-team'), home = path.join(tmp, 'home');
    for (const dir of ['scripts', 'config']) fs.cpSync(path.join(repo, dir), path.join(team, dir), { recursive: true });
    fs.mkdirSync(path.join(home, '.ssh'), { recursive: true });
    fs.writeFileSync(path.join(home, '.ssh/id_ed25519_jeelee'), '');
    const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig-global'), GIT_CONFIG_NOSYSTEM: '1' };
    for (const name of ['AI_TEAM_ROOT', 'TEAMJEGL_HOME', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) delete env[name];
    ok('git', ['config', '--file', path.join(home, '.gitconfig-jeelee'), 'user.name', '42jeelee'], { env });
    ok('git', ['config', '--file', path.join(home, '.gitconfig-jeelee'), 'user.email', 'fixture@example.test'], { env });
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
    return { tmp, team, home, project, worktree, configFile, env };
}

async function render(command, root) {
    if (!process.env.CEZ_BIN) return command.replaceAll('{{ root_path }}', `'${root.replaceAll("'", `'\\''`)}'`);
    const dist = path.dirname(fs.realpathSync(process.env.CEZ_BIN));
    const { renderLifecycleCommand } = await import(pathToFileURL(path.join(dist, 'worktree-lifecycle/templates.js')).href);
    return renderLifecycleCommand(command, { root_path: root, worktree_path: root, worktree_id: 'x', task_id: 'x' });
}

test('catalog: psd1 parses on macOS/Linux and Windows roots fall back to the checkout layout', async () => {
    const { loadCatalog } = await import(pathToFileURL(path.join(repo, 'scripts/lib/worktree-identity.mjs')).href);
    const catalog = loadCatalog(repo);
    assert.equal(catalog.Accounts['42jeelee'], 'jeelee');
    assert.equal(catalog.Repositories['web-bff'].Login, '42jeelee');
    assert.equal(catalog.Repositories['platform-web'].Login, 'ggyaal');
    assert.ok(path.isAbsolute(catalog.TeamRoot) && path.isAbsolute(catalog.ProjectsRoot));
    if (process.platform !== 'win32') assert.ok(!catalog.TeamRoot.includes('C:'));
});

test('update dry-run, apply, idempotency, then the hook runs through bash in a new worktree', async t => {
    const f = fixture();
    t.after(() => fs.rmSync(f.tmp, { recursive: true, force: true }));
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
    const get = (...args) => ok('git', ['-C', f.worktree, 'config', ...args], { env: f.env });
    assert.equal(get('--worktree', '--get', 'user.name'), '42jeelee');
    assert.equal(get('--worktree', '--get', 'user.email'), 'fixture@example.test');
    assert.equal(get('--worktree', '--get', 'core.sshCommand'),
        `${process.platform === 'win32' ? 'C:/Windows/System32/OpenSSH/ssh.exe' : 'ssh'} -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "${path.join(f.home, '.ssh/id_ed25519_jeelee').replaceAll('\\', '/')}"`);
    assert.match(ok('git', ['-C', f.worktree, 'var', 'GIT_AUTHOR_IDENT'], { env: f.env }), /^42jeelee <fixture@example\.test> /);
    assert.equal(sh('git', ['-C', f.project, 'config', '--worktree', '--get', 'user.name'], { env: f.env }).code, 1, 'main checkout untouched');
    assert.equal(sh('bash', ['-c', command], { cwd: f.worktree, env: f.env }).code, 0, 'hook is idempotent');
});

test('hook refuses a worktree of another project and an uncatalogued path', async t => {
    const f = fixture();
    t.after(() => fs.rmSync(f.tmp, { recursive: true, force: true }));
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

test('ai-team itself gets a hook without ../', async () => {
    const { hookCommand, loadCatalog } = await import(pathToFileURL(path.join(repo, 'scripts/lib/worktree-identity.mjs')).href);
    const catalog = loadCatalog(repo);
    assert.equal(hookCommand(catalog.TeamRoot, catalog), 'node {{ root_path }}/scripts/configure-worktree.mjs --project-root {{ root_path }}');
    assert.equal(hookCommand(path.join(catalog.ProjectsRoot, 'web-bff'), catalog), EXPECTED);
});
