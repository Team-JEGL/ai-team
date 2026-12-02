// Cross-platform (macOS, Linux, Windows) worktree identity setup for Cezar afterCreate hooks.
// Cezar runs lifecycle commands through `bash -c` on every OS and shell-quotes {{ root_path }},
// so the hook only needs `node` on PATH and a path relative to the project root.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SCRIPTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE_ROOT = path.resolve(SCRIPTS_DIR, '..');
export const HOOK_SCRIPT = 'scripts/configure-worktree.mjs';
// Commands this repository has ever written into afterCreate for identity setup.
export const LEGACY_HOOK_PATTERN = /Configure-Worktree\.ps1|configure-worktree\.mjs/i;
const SAFE_RELATIVE = /^[A-Za-z0-9._/-]*$/;

const isWindows = () => process.platform === 'win32';
const comparable = p => (isWindows() ? path.resolve(p).toLowerCase() : path.resolve(p));
const real = p => comparable(fs.realpathSync.native(p));

function parsePsd1(text) {
    const string = key => text.match(new RegExp(`^\\s*${key}\\s*=\\s*'([^']*)'`, 'm'))?.[1];
    const block = key => {
        const start = text.search(new RegExp(`^\\s*${key}\\s*=\\s*@\\{`, 'm'));
        if (start < 0) return '';
        let depth = 0;
        for (let i = text.indexOf('@{', start); i < text.length; i++) {
            if (text[i] === '{') depth++;
            else if (text[i] === '}' && --depth === 0) return text.slice(text.indexOf('@{', start) + 2, i);
        }
        throw Error(`카탈로그 블록이 닫히지 않았습니다: ${key}`);
    };
    const pairs = body => Object.fromEntries([...body.matchAll(/'?([\w.-]+)'?\s*=\s*'([^']*)'/g)].map(m => [m[1], m[2]]));
    const Repositories = {};
    for (const m of block('Repositories').matchAll(/'?([\w.-]+)'?\s*=\s*@\{([^}]*)\}/g)) Repositories[m[1]] = pairs(m[2]);
    return { Organization: string('Organization'), TeamRoot: string('TeamRoot'), ProjectsRoot: string('ProjectsRoot'), Accounts: pairs(block('Accounts')), Repositories };
}

/** A linked worktree (e.g. a Cezar task) resolves to the main checkout it belongs to. */
function mainCheckout(sourceRoot) {
    const r = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], sourceRoot);
    return r.code === 0 && path.basename(r.out) === '.git' ? path.dirname(path.resolve(r.out)) : sourceRoot;
}

/** Reads config/repositories.json when present (Node migration), otherwise repositories.psd1. */
export function loadCatalog(sourceRoot = SOURCE_ROOT) {
    const json = path.join(sourceRoot, 'config/repositories.json');
    const raw = fs.existsSync(json)
        ? JSON.parse(fs.readFileSync(json, 'utf8').replace(/^\uFEFF/, ''))
        : parsePsd1(fs.readFileSync(path.join(sourceRoot, 'config/repositories.psd1'), 'utf8'));
    if (!raw.Accounts || !raw.Repositories) throw Error('카탈로그에 Accounts 또는 Repositories가 없습니다.');
    // Roots: AI_TEAM_ROOT (the AI folder) > catalog value if absolute on this OS > this checkout's location.
    // A Windows path such as C:\AI\ai-team is not absolute on macOS, so the derived layout is used there.
    const aiRoot = process.env.AI_TEAM_ROOT ? path.resolve(process.env.AI_TEAM_ROOT) : null;
    const pick = (value, name, derived) => aiRoot ? path.join(aiRoot, name)
        : value && path.isAbsolute(value) ? path.resolve(value) : derived;
    const TeamRoot = pick(raw.TeamRoot, 'ai-team', mainCheckout(sourceRoot));
    const ProjectsRoot = pick(raw.ProjectsRoot, 'projects', path.join(path.dirname(TeamRoot), 'projects'));
    return { ...raw, TeamRoot, ProjectsRoot };
}

export function resolveAccount(projectRoot, catalog = loadCatalog()) {
    const root = comparable(projectRoot);
    if (root === comparable(catalog.TeamRoot)) return '42jeelee';
    const rel = path.relative(comparable(catalog.ProjectsRoot), root);
    const parts = rel.split(path.sep);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
        if (parts[0] === 'frontend') return 'ggyaal';
        if (['backend', 'infrastructure'].includes(parts[0])) return '42jeelee';
        const project = parts.length === 1 && Object.hasOwn(catalog.Repositories, parts[0]) ? catalog.Repositories[parts[0]] : null;
        if (project?.Login && Object.hasOwn(catalog.Accounts, project.Login)) return project.Login;
    }
    throw Error(`결정 필요: Git 계정이 정해지지 않은 경로 ${projectRoot}`);
}

export function run(cmd, args, cwd) {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', windowsHide: true });
    return { code: r.status ?? 1, out: (r.stdout ?? '').trim(), err: (r.stderr || r.error?.message || '').trim() };
}
function git(cwd, ...args) {
    const r = run('git', args, cwd);
    if (r.code !== 0) throw Error(`git ${args.join(' ')} 실패: ${r.err || r.out}`);
    return r.out;
}

export function identity(login, catalog = loadCatalog(), home = process.env.TEAMJEGL_HOME || os.homedir()) {
    if (!Object.hasOwn(catalog.Accounts, login)) throw Error(`결정 필요: Git 계정 ${login}`);
    const profile = catalog.Accounts[login];
    const config = path.join(home, `.gitconfig-${profile}`);
    const key = path.join(home, '.ssh', `id_ed25519_${profile}`);
    if (!fs.existsSync(config) || !fs.existsSync(key)) throw Error(`기존 Git 프로필 또는 SSH 키를 찾을 수 없습니다: ${profile}`);
    const name = run('git', ['config', '--file', config, 'user.name']).out;
    if (name !== login) throw Error(`Git 프로필 작성자가 배정 계정과 다릅니다: ${login}`);
    const email = run('git', ['config', '--file', config, 'user.email']).out;
    if (!email) throw Error(`Git 프로필 이메일이 없습니다: ${login}`);
    const keyPath = key.replaceAll('\\', '/');
    if (/["`$\r\n]/.test(keyPath)) throw Error('지원되지 않는 SSH 키 경로입니다.');
    // Same value as TeamJegl.Project.psm1 on Windows so Initialize-Project.ps1 verification still matches.
    const ssh = isWindows() ? 'C:/Windows/System32/OpenSSH/ssh.exe' : 'ssh';
    return { Name: name, Email: email, SshCommand: `${ssh} -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "${keyPath}"` };
}

/** Applies the assigned identity to the worktree at `cwd`, which must belong to `projectRoot`. */
export function configureWorktree(projectRoot, cwd = process.cwd(), catalog = loadCatalog()) {
    const top = git(cwd, 'rev-parse', '--show-toplevel');
    if (real(top) !== real(cwd)) throw Error(`작업 디렉터리가 Git worktree 루트가 아닙니다: ${cwd}`);
    const common = path.resolve(cwd, git(cwd, 'rev-parse', '--git-common-dir'));
    if (real(common) !== real(path.join(projectRoot, '.git'))) throw Error(`worktree가 지정한 프로젝트에 속하지 않습니다: ${projectRoot}`);
    const id = identity(resolveAccount(projectRoot, catalog), catalog);
    for (const [scope, key, value] of [
        ['--local', 'extensions.worktreeConfig', 'true'],
        ['--worktree', 'user.name', id.Name],
        ['--worktree', 'user.email', id.Email],
        ['--worktree', 'core.sshCommand', id.SshCommand],
    ]) {
        const current = run('git', ['config', scope, '--get', key], cwd);
        if (current.code > 1) throw Error(`Git 설정 조회 실패: ${key}`);
        if (current.out !== value) git(cwd, 'config', scope, key, value);
    }
    return id;
}

/** The afterCreate command for a project: no OS-specific absolute path, no PowerShell. */
export function hookCommand(projectRoot, catalog = loadCatalog()) {
    const rel = path.relative(path.resolve(projectRoot), path.resolve(catalog.TeamRoot)).replaceAll('\\', '/');
    if (path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel) || !SAFE_RELATIVE.test(rel)) {
        throw Error(`ai-team 상대 경로를 안전하게 표현할 수 없습니다: ${rel}`);
    }
    const script = rel ? `${rel}/${HOOK_SCRIPT}` : HOOK_SCRIPT;
    return `node {{ root_path }}/${script} --project-root {{ root_path }}`;
}

/**
 * Returns the migrated config (or null when nothing changes) and a list of change notes.
 * The first identity hook keeps its id and gets the new command; later duplicates are dropped.
 */
export function migrateConfig(config, desired) {
    const hooks = config?.worktreeLifecycle?.afterCreate;
    if (!Array.isArray(hooks)) return { next: null, notes: ['afterCreate 없음'], found: false };
    const notes = [];
    let kept = false;
    const nextHooks = [];
    for (const hook of hooks) {
        if (!hook || typeof hook.command !== 'string' || !LEGACY_HOOK_PATTERN.test(hook.command)) { nextHooks.push(hook); continue; }
        if (kept) { notes.push(`중복 훅 제거 ${hook.id}: ${hook.command}`); continue; }
        kept = true;
        if (hook.command === desired) { nextHooks.push(hook); continue; }
        notes.push(`${hook.id}: ${hook.command}\n    -> ${desired}`);
        nextHooks.push({ ...hook, command: desired });
    }
    if (!kept) return { next: null, notes: ['identity 훅 없음'], found: false };
    if (!notes.length) return { next: null, notes, found: true };
    const next = structuredClone(config);
    next.worktreeLifecycle.afterCreate = nextHooks;
    next.worktreeLifecycle.beforeRemove ??= [];
    return { next, notes, found: true };
}

export function parseArgs(argv, spec) {
    const result = {};
    for (let i = 0; i < argv.length; i++) {
        const [key, ...inline] = argv[i].startsWith('--') ? argv[i].slice(2).split('=') : [];
        if (!key || !Object.hasOwn(spec, key)) throw Error(`알 수 없는 인자: ${argv[i]}`);
        if (spec[key] === 'bool') { result[key] = true; continue; }
        const value = inline.length ? inline.join('=') : argv[++i];
        if (value === undefined || value.startsWith('--')) throw Error(`값이 필요합니다: --${key}`);
        if (spec[key] === 'list') (result[key] ??= []).push(value); else result[key] = value;
    }
    return result;
}

export function main(fn) {
    try { fn(); } catch (error) { console.error(`[FAIL] ${error.message}`); process.exitCode = 1; }
}
