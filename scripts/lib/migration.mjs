import path from 'node:path';import {aiRoot,hookCommand} from './project.mjs';import {migrateConfig as sharedMigrateConfig} from './worktree-identity.mjs';
// Only convert known operational references, not old task records or arbitrary commands.
//
// PowerShell calls are converted only in one exact shape:
//   pwsh[.exe] [-NoProfile] [-NonInteractive] [-ExecutionPolicy <word>] -File <path>/<Script>.ps1 <known params>
// The script path may be quoted (spaces allowed inside the quotes). Parameters are read token by token
// (quoted values stay one token) and only the script's own known parameters are accepted. A call with
// any other pwsh option, an unknown script parameter or a missing value is left exactly as it is and
// reported in `warnings` for manual review. Invoke-GitHub arguments are gh arguments and are kept as
// they are, up to the end of the command (line end, `, |, ;, &). Plain text outside such a call is not
// touched, apart from the C:/AI path notation and the two environment lines below.
// Each pwsh occurrence is parsed forward at most to its line end, so the cost is linear in the text.
const SCRIPTS = {
    'invoke-github': { file: 'invoke-github.mjs', params: null },
    'sync-workflows': { file: 'sync-workflows.mjs', params: { projectroot: ['--project-root', true], dryrun: ['--dry-run', false] } },
    'sync-skills': { file: 'sync-skills.mjs', params: {} },
    'initialize-project': { file: 'initialize-project.mjs', params: { repository: ['--repository', true], apply: ['--apply', false], normalizeremote: ['--normalize-remote', false], passthru: ['--pass-thru', false], githubcommand: ['--github-command', true], cezarcommand: ['--cezar-command', true] } },
    'test-devenvironment': { file: 'test-dev-environment.mjs', params: { require: ['--require', true], json: ['--json', false], searchpath: ['--search-path', true] } },
};
const PWSH_OPTIONS = { '-noprofile': false, '-noninteractive': false, '-executionpolicy': true };
const END = /[\r\n`|;&]/;

/** Next token from `i` on one line: a quoted string (kept with its quotes) or a run of non-space characters. */
function token(text, i) {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++;
    if (i >= text.length || END.test(text[i])) return null;
    const q = text[i];
    if (q === '"' || q === "'") {
        const close = text.indexOf(q, i + 1);
        if (close < 0 || /[\r\n]/.test(text.slice(i + 1, close))) return null;
        return { value: text.slice(i, close + 1), unquoted: text.slice(i + 1, close), start: i, end: close + 1 };
    }
    let j = i;
    while (j < text.length && !/[\s`|;&]/.test(text[j])) j++;
    return { value: text.slice(i, j), unquoted: text.slice(i, j), start: i, end: j };
}

/** Parses a pwsh call starting at `start`; returns { end, node } or null when it is not exactly the supported shape. */
function convertCall(text, start, base) {
    let i = start + /^pwsh(?:\.exe)?/i.exec(text.slice(start, start + 8))[0].length;
    for (;;) {
        const t = token(text, i);
        if (!t) return null;
        const name = t.value.toLowerCase();
        if (name === '-file') { i = t.end; break; }
        if (!Object.hasOwn(PWSH_OPTIONS, name)) return null;
        i = t.end;
        if (PWSH_OPTIONS[name]) { const v = token(text, i); if (!v || !/^\w+$/.test(v.value)) return null; i = v.end; }
    }
    const pathToken = token(text, i);
    const m = pathToken && /(?:^|[/\\])(Invoke-GitHub|Sync-Workflows|Sync-Skills|Initialize-Project|Test-DevEnvironment)\.ps1$/i.exec(pathToken.unquoted);
    if (!m) return null;
    const script = SCRIPTS[m[1].toLowerCase()];
    const node = `node "${base}/ai-team/scripts/${script.file}"`;
    i = pathToken.end;
    if (!script.params) {
        let end = i;
        while (end < text.length && !END.test(text[end])) end++;
        return { end, node: node + text.slice(i, end) };
    }
    const out = [];
    for (;;) {
        const t = token(text, i);
        if (!t) break;
        const p = /^-([A-Za-z]+)$/.exec(t.value);
        if (!p || !Object.hasOwn(script.params, p[1].toLowerCase())) return null;
        const [flag, takesValue] = script.params[p[1].toLowerCase()];
        out.push(flag);
        i = t.end;
        if (takesValue) {
            const v = token(text, i);
            if (!v || /^-[A-Za-z]/.test(v.value)) return null;
            out.push(v.value);
            i = v.end;
        }
    }
    return { end: i, node: [node, ...out].join(' ') };
}

export function migrateText(text, root = aiRoot().replaceAll('\\', '/'), warnings = []) {
    const base = root.replaceAll('\\', '/');
    let result = '', last = 0, warnedLine = -1, line = 0, nextNewline = text.indexOf('\n');
    if (nextNewline < 0) nextNewline = Infinity;
    for (const m of text.matchAll(/\bpwsh(?:\.exe)?(?=[ \t])/gi)) {
        if (m.index < last) continue;
        const call = convertCall(text, m.index, base);
        if (!call) {
            // At most one warning per line, quoting at most 200 characters, so repeated pwsh words stay linear.
            while (nextNewline !== Infinity && nextNewline < m.index) {
                line++;
                const n = text.indexOf('\n', nextNewline + 1);
                nextNewline = n < 0 ? Infinity : n;
            }
            if (line !== warnedLine) {
                warnedLine = line;
                const snippet = text.slice(m.index, m.index + 200).split(/[\r\n]/)[0].trim();
                warnings.push(`변환하지 않은 PowerShell 호출(수동 확인 필요): ${snippet}`);
            }
            continue;
        }
        result += text.slice(last, m.index) + call.node;
        last = call.end;
    }
    result += text.slice(last);
    return result
        .replace(/`Initialize-Project\.ps1 -Apply`/g, '`node scripts/initialize-project.mjs --apply`')
        .replace(/C:[/\\]AI(?:[/\\][\w.-]+)*(?:[/\\](?=<))?/gi, m => base + m.slice(5).replaceAll('\\', '/'))
        .replace(/^([ \t-]*)Operating System: Windows[ \t]*$/gm, '$1Operating System: Windows / macOS / Linux')
        .replace(/Primary Shell: PowerShell 7\b/g, 'Primary Shell: Bash/Zsh (automation: Node.js)');
}
// Hook rewriting is delegated to worktree-identity.mjs (PR #17): only exact legacy single commands become the relative
// node hook, compound commands are left alone and returned as warnings. config/repositories.psd1 stays the catalog source.
export function migrateConfig(config,projectRoot,warnings=[]){let next=structuredClone(config);if(typeof next.systemPrompt==='string')next.systemPrompt=migrateText(next.systemPrompt,undefined,warnings);if(Array.isArray(next.worktreeLifecycle?.afterCreate)){const m=sharedMigrateConfig(next,hookCommand(projectRoot));warnings.push(...m.warnings);if(m.next)next=m.next;next.worktreeLifecycle.beforeRemove??=[];}return next;}
