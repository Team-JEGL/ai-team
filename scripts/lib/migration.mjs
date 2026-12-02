import path from 'node:path';import {aiRoot,hookCommand} from './project.mjs';import {migrateConfig as sharedMigrateConfig} from './worktree-identity.mjs';
// Only convert known operational references, not old task records or arbitrary commands.
// A full `pwsh -File <...>/<Script>.ps1 <params>` call becomes `node "<AI>/ai-team/scripts/<script>.mjs" <--params>`, so no
// `pwsh -File x.mjs` or mixed -ProjectRoot/--dry-run flags remain. Unknown parameters are left as they are.
const SCRIPTS={'sync-workflows':'sync-workflows.mjs','sync-skills':'sync-skills.mjs','initialize-project':'initialize-project.mjs','test-devenvironment':'test-dev-environment.mjs'};
const PARAMS={projectroot:'--project-root',dryrun:'--dry-run',repository:'--repository',apply:'--apply',normalizeremote:'--normalize-remote',passthru:'--pass-thru',require:'--require',json:'--json'};
const PWSH_SCRIPT=/pwsh(?:\.exe)?\s+-NoProfile\s+(?:-NonInteractive\s+)?-File\s+['"]?(?:C:[/\\]AI[/\\]ai-team[/\\])?scripts[/\\](Sync-Workflows|Sync-Skills|Initialize-Project|Test-DevEnvironment)\.ps1['"]?([^\r\n`|;&]*)/gi;
const PS_PARAM=/(^|\s)-(ProjectRoot|DryRun|Repository|Apply|NormalizeRemote|PassThru|Require|Json)\b/gi;
export function migrateText(text,root=aiRoot().replaceAll('\\','/')){const base=root.replaceAll('\\','/'),wrapper=`node "${base}/ai-team/scripts/invoke-github.mjs"`;return text
.replace(/pwsh(?:\.exe)?\s+-NoProfile\s+(?:-NonInteractive\s+)?-File\s+['"]?C:[/\\]AI[/\\]ai-team[/\\]scripts[/\\]Invoke-GitHub\.ps1['"]?/gi,wrapper)
.replace(PWSH_SCRIPT,(m,script,rest)=>`node "${base}/ai-team/scripts/${SCRIPTS[script.toLowerCase()]}"`+rest.replace(PS_PARAM,(p,sp,name)=>sp+PARAMS[name.toLowerCase()]))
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
