// Cross-platform (macOS, Linux, Windows) worktree identity setup for Cezar afterCreate hooks.
// Cezar runs lifecycle commands through `bash -c` on every OS and shell-quotes {{ root_path }},
// so the hook only needs `node` on PATH and a path relative to the project root.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

export const SCRIPTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE_ROOT = path.resolve(SCRIPTS_DIR, '..');
export const HOOK_SCRIPT = 'scripts/configure-worktree.mjs';
// Any afterCreate command that mentions the identity script.
export const LEGACY_HOOK_PATTERN = /Configure-Worktree\.ps1|configure-worktree\.mjs/i;
// Only these exact single commands (whitespace-normalized) are rewritten. Anything else that
// mentions the script, e.g. '... Configure-Worktree.ps1 ... && npm ci', is left alone with a warning.
// Kept identical to $legacyExact in Initialize-Project.ps1.
export const LEGACY_EXACT_HOOK = /^(?:pwsh(?:\.exe)? -NoProfile (?:-NonInteractive )?-File ['"]?[^\s'"]*Configure-Worktree\.ps1['"]? -ProjectRoot \{\{ root_path \}\}|node "?[^\s"]*configure-worktree\.mjs"? --project-root "?\{\{ root_path \}\}"?)$/i;
const normalizeCommand = command => command.replace(/\s+/g, ' ').trim();
const SAFE_RELATIVE = /^[A-Za-z0-9._/-]*$/;

const isWindows = () => process.platform === 'win32';
const comparable = p => (isWindows() ? path.resolve(p).toLowerCase() : path.resolve(p));
const real = p => comparable(fs.realpathSync.native(p));

/** Parses the data subset repositories.psd1 uses: nested @{ }, 'strings', bare keys, $true/$false, # comments. */
export function parsePsd1(text) {
    const tokens = [...text.replace(/^﻿/, '').matchAll(/#[^\r\n]*|'((?:[^']|'')*)'|(@\{|\}|=|;)|(\$(?:true|false|null))|([\w.-]+)|(\S)/gi)]
        .filter(m => !m[0].startsWith('#'))
        .map(m => m[5] !== undefined ? (() => { throw Error(`카탈로그 구문 오류: ${m[0]}`); })()
            : m[1] !== undefined ? { str: m[1].replaceAll("''", "'") } : m[2] ? { op: m[2] } : m[3] ? { lit: m[3].toLowerCase() } : { word: m[4] });
    let i = 0;
    const value = () => {
        const t = tokens[i++];
        if (t?.op === '@{') return table();
        if (t?.str !== undefined) return t.str;
        if (t?.lit) return { $true: true, $false: false, $null: null }[t.lit];
        if (t?.word !== undefined && /^-?\d+$/.test(t.word)) return Number(t.word);
        throw Error('카탈로그 값 구문 오류');
    };
    const table = () => {
        const result = {};
        for (;;) {
            while (tokens[i]?.op === ';') i++;
            const t = tokens[i++];
            if (t?.op === '}') return result;
            const key = t?.str ?? t?.word;
            if (key === undefined || tokens[i++]?.op !== '=') throw Error('카탈로그 키 구문 오류');
            result[key] = value();
        }
    };
    if (tokens[i++]?.op !== '@{') throw Error('카탈로그는 @{ }여야 합니다.');
    const root = table();
    if (i !== tokens.length) throw Error('카탈로그 끝에 불필요한 내용이 있습니다.');
    return root;
}

/** A linked worktree (e.g. a Cezar task) resolves to the main checkout it belongs to. */
function mainCheckout(sourceRoot) {
    // Plain --git-common-dir (no --path-format, which needs git 2.31+); it may be relative to cwd.
    const r = run('git', ['rev-parse', '--git-common-dir'], sourceRoot);
    const common = r.code === 0 && r.out ? path.resolve(sourceRoot, r.out) : '';
    return path.basename(common) === '.git' ? path.dirname(common) : sourceRoot;
}

/**
 * config/repositories.psd1 is the single catalog source (PowerShell and Node read the same file).
 * config/repositories.json is not tracked. If one exists locally (e.g. a leftover from the Node
 * migration patch) it must hold exactly the same values as the psd1, otherwise loading fails closed
 * instead of silently using a catalog without Identities. A json without the psd1 is never used.
 */
export function loadCatalog(sourceRoot = SOURCE_ROOT) {
    const json = path.join(sourceRoot, 'config/repositories.json');
    const psd1 = path.join(sourceRoot, 'config/repositories.psd1');
    if (!fs.existsSync(psd1)) throw Error(`카탈로그 원본이 없습니다: ${psd1}${fs.existsSync(json) ? ' (repositories.json만으로는 읽지 않습니다)' : ''}`);
    const raw = parsePsd1(fs.readFileSync(psd1, 'utf8'));
    if (fs.existsSync(json)) {
        let fromJson;
        try { fromJson = JSON.parse(fs.readFileSync(json, 'utf8').replace(/^\uFEFF/, '')); } catch (error) { throw Error(`카탈로그 원본 불일치: ${json}를 읽을 수 없습니다(${error.message}).`); }
        if (!isDeepStrictEqual(raw, fromJson)) {
            throw Error(`카탈로그 원본 불일치: ${json}의 값이 config/repositories.psd1과 다릅니다. 원본은 psd1이므로 json을 지우거나 같은 값으로 맞추세요.`);
        }
    }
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

/** Expands '~', '~/x' and '~\x'; the result must be absolute on `platform` (C:\... only on win32). */
export function expandKeyPath(value, home, platform = process.platform) {
    const p = platform === 'win32' ? path.win32 : path.posix;
    if (typeof value !== 'string' || !value.trim()) throw Error('SSH 키 경로가 비어 있습니다.');
    const expanded = /^~(?:[\\/]|$)/.test(value) ? p.join(home, value.slice(1)) : value;
    if (!p.isAbsolute(expanded) || (platform === 'win32' && !/^[A-Za-z]:[\\/]|^\\\\/.test(expanded))) {
        throw Error(`SSH 키 경로는 이 OS의 절대 경로 또는 ~ 경로여야 합니다: ${value}`);
    }
    return p.normalize(expanded);
}

/** Catalog Identities.<profile> first; each missing value falls back to the legacy file convention. */
export function identity(login, catalog = loadCatalog(), home = process.env.TEAMJEGL_HOME || os.homedir(), platform = process.platform) {
    if (!Object.hasOwn(catalog.Accounts, login)) throw Error(`결정 필요: Git 계정 ${login}`);
    const profile = catalog.Accounts[login];
    const entry = catalog.Identities?.[profile] ?? {};
    const keySetting = typeof entry.SshKey === 'string' ? entry.SshKey : entry.SshKey?.[platform];
    const key = keySetting ? expandKeyPath(keySetting, home, platform) : path.join(home, '.ssh', `id_ed25519_${profile}`);
    let name = entry.Name, email = entry.Email;
    if (!name || !email) {
        const config = path.join(home, `.gitconfig-${profile}`);
        if (!fs.existsSync(config)) throw Error(`카탈로그 Identities.${profile}에 Name/Email이 없고 ${config}도 없습니다.`);
        name ||= run('git', ['config', '--file', config, 'user.name']).out;
        email ||= run('git', ['config', '--file', config, 'user.email']).out;
    }
    if (!fs.existsSync(key) || !fs.statSync(key).isFile()) throw Error(`SSH 키 파일을 찾을 수 없습니다: ${key}`);
    if (name !== login) throw Error(`Git 프로필 작성자가 배정 계정과 다릅니다: ${login}`);
    if (!email) throw Error(`Git 프로필 이메일이 없습니다: ${login}`);
    const keyPath = key.replaceAll('\\', '/');
    if (/["`$\r\n]/.test(keyPath)) throw Error('지원되지 않는 SSH 키 경로입니다.');
    // Same value as TeamJegl.Project.psm1 on Windows so Initialize-Project.ps1 verification still matches.
    const ssh = platform === 'win32' ? 'C:/Windows/System32/OpenSSH/ssh.exe' : 'ssh';
    return { Name: name, Email: email, SshCommand: `${ssh} -F none -o HostName=github.com -o User=git -o IdentitiesOnly=yes -o BatchMode=yes -i "${keyPath}"` };
}

/** Applies the assigned identity to the worktree at `cwd`, which must belong to `projectRoot`. */
export function configureWorktree(projectRoot, cwd = process.cwd(), catalog = loadCatalog()) {
    const top = git(cwd, 'rev-parse', '--show-toplevel');
    if (real(top) !== real(cwd)) throw Error(`작업 디렉터리가 Git worktree 루트가 아닙니다: ${cwd}`);
    const dotGit = path.join(projectRoot, '.git');
    const dotGitStat = fs.statSync(dotGit, { throwIfNoEntry: false });
    if (!dotGitStat) throw Error(`프로젝트 루트에 .git이 없습니다: ${projectRoot}`);
    if (!dotGitStat.isDirectory()) throw Error(`프로젝트의 .git이 디렉터리가 아닙니다(서브모듈·linked worktree는 기본 체크아웃을 지정): ${dotGit}`);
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

/** 'replaceable': the desired command or an exact legacy single command; 'compound': mentions the script otherwise. */
export function classifyHook(command, desired) {
    if (typeof command !== 'string' || !LEGACY_HOOK_PATTERN.test(command)) return 'other';
    const normalized = normalizeCommand(command);
    return normalized === desired || LEGACY_EXACT_HOOK.test(normalized) ? 'replaceable' : 'compound';
}

/**
 * Returns the migrated config (or null when nothing changes), change notes and warnings.
 * The first replaceable identity hook keeps its id and gets the new command; later replaceable
 * duplicates are dropped. Compound commands are never modified, only reported in `warnings`.
 */
export function migrateConfig(config, desired) {
    const hooks = config?.worktreeLifecycle?.afterCreate;
    if (!Array.isArray(hooks)) return { next: null, notes: ['afterCreate 없음'], warnings: [], found: false };
    const notes = [], warnings = [];
    let kept = false;
    const nextHooks = [];
    for (const hook of hooks) {
        const kind = classifyHook(hook?.command, desired);
        if (kind === 'compound') warnings.push(`복합 명령이라 바꾸지 않음(수동 확인 필요) ${hook.id}: ${hook.command}`);
        if (kind !== 'replaceable') { nextHooks.push(hook); continue; }
        if (kept) { notes.push(`중복 훅 제거 ${hook.id}: ${hook.command}`); continue; }
        kept = true;
        if (hook.command === desired) { nextHooks.push(hook); continue; }
        notes.push(`${hook.id}: ${hook.command}\n    -> ${desired}`);
        nextHooks.push({ ...hook, command: desired });
    }
    if (!kept) return { next: null, notes: ['identity 훅 없음'], warnings, found: false };
    if (!notes.length) return { next: null, notes, warnings, found: true };
    const next = structuredClone(config);
    next.worktreeLifecycle.afterCreate = nextHooks;
    next.worktreeLifecycle.beforeRemove ??= [];
    return { next, notes, warnings, found: true };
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
