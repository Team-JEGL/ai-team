import path from 'node:path';import {aiRoot,hookCommand} from './project.mjs';import {migrateConfig as sharedMigrateConfig} from './worktree-identity.mjs';
// Only convert known operational references, not old task records or arbitrary commands.
// A whole `pwsh [options] -File <path>/<Script>.ps1 <params>` call (any pwsh options, any script path, quoted or not)
// becomes `node "<AI>/ai-team/scripts/<script>.mjs" <--params>`, so no `pwsh -File x.mjs` or mixed -Param/--param flags remain.
// Script parameters map to the Node option names; unknown ones become kebab-case (-SearchPath -> --search-path).
// Invoke-GitHub arguments are gh arguments and are kept as they are.
const SCRIPTS={'invoke-github':'invoke-github.mjs','sync-workflows':'sync-workflows.mjs','sync-skills':'sync-skills.mjs','initialize-project':'initialize-project.mjs','test-devenvironment':'test-dev-environment.mjs'};
const PARAMS={githubcommand:'--github-command',cezarcommand:'--cezar-command'};
const PWSH_SCRIPT=/pwsh(?:\.exe)?(?:\s+-(?!File\b)[A-Za-z]+(?:\s+(?!-)[\w.]+)?)*\s+-File\s+(['"]?)(?:[^\s'"]*[/\\])?(Invoke-GitHub|Sync-Workflows|Sync-Skills|Initialize-Project|Test-DevEnvironment)\.ps1\1([^\r\n`|;&]*)/gi;
const PS_PARAM=/(^|\s)-([A-Za-z][A-Za-z0-9]*)\b/g;
const nodeParam=name=>PARAMS[name.toLowerCase()]??'--'+name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
export function migrateText(text,root=aiRoot().replaceAll('\\','/')){const base=root.replaceAll('\\','/'),wrapper=`node "${base}/ai-team/scripts/invoke-github.mjs"`;return text
.replace(PWSH_SCRIPT,(m,q,script,rest)=>{const key=script.toLowerCase();return key==='invoke-github'?wrapper+rest:`node "${base}/ai-team/scripts/${SCRIPTS[key]}"`+rest.replace(PS_PARAM,(p,sp,name)=>sp+nodeParam(name));})
.replace(/`?Initialize-Project\.ps1 -Apply`?/g,'`node scripts/initialize-project.mjs --apply`')
.replace(/(?:scripts\/)?Sync-Workflows\.ps1/g,'scripts/sync-workflows.mjs')
.replace(/(?:scripts\/)?Sync-Skills\.ps1/g,'scripts/sync-skills.mjs')
.replace(/-DryRun\b/g,'--dry-run')
.replace(/C:[/\\]AI(?:[/\\][\w.-]+)*(?:[/\\](?=<))?/gi,m=>base+m.slice(5).replaceAll('\\','/'))
.replace(/^([ \t-]*)Operating System: Windows[ \t]*$/gm,'$1Operating System: Windows / macOS / Linux')
.replace(/Primary Shell: PowerShell 7\b/g,'Primary Shell: Bash/Zsh (automation: Node.js)');}
// Hook rewriting is delegated to worktree-identity.mjs (PR #17): only exact legacy single commands become the relative
// node hook, compound commands are left alone and returned as warnings. config/repositories.psd1 stays the catalog source.
export function migrateConfig(config,projectRoot,warnings=[]){let next=structuredClone(config);if(typeof next.systemPrompt==='string')next.systemPrompt=migrateText(next.systemPrompt);if(Array.isArray(next.worktreeLifecycle?.afterCreate)){const m=sharedMigrateConfig(next,hookCommand(projectRoot));warnings.push(...m.warnings);if(m.next)next=m.next;next.worktreeLifecycle.beforeRemove??=[];}return next;}
