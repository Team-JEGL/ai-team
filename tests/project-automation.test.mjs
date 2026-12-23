import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {catalog,sourceRoot,specification,resolveAccount,configureWorktree,git,readJson} from '../scripts/lib/project.mjs';import {syncWorkflows} from '../scripts/lib/sync.mjs';import {migrateText,migrateConfig} from '../scripts/lib/migration.mjs';import {loadCatalog,parsePsd1} from '../scripts/lib/worktree-identity.mjs';import * as p from '../scripts/lib/progress.mjs';
import {clearRepositoryGitEnv} from './git-fixture-env.mjs';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'team-jegl-test-'));const old={...process.env};
clearRepositoryGitEnv(process.env);
process.env.AI_TEAM_ROOT=path.join(tmp,'AI');process.env.TEAMJEGL_STATE_DIR=path.join(tmp,'progress');process.env.GIT_CONFIG_GLOBAL=path.join(tmp,'git-global');process.env.GIT_CONFIG_NOSYSTEM='1';delete process.env.GIT_AUTHOR_NAME;delete process.env.GIT_AUTHOR_EMAIL;delete process.env.GIT_COMMITTER_NAME;delete process.env.GIT_COMMITTER_EMAIL;process.env.GIT_CONFIG_COUNT='0';process.env.HOME=path.join(tmp,'home');if(process.platform==='win32')process.env.USERPROFILE=process.env.HOME;
const c=catalog(), repo=path.join(c.ProjectsRoot,'infrastructure'), road=path.join(tmp,'ROADMAP.md');fs.writeFileSync(road,'| Phase | 작업 | 완료 기준 |\n|---|---|---|\n| 01 Kafka | compose | 시작, 테스트 |\n| 02 Data | DB | 검증 |\n');const args=(...v)=>spawnSync(process.execPath,v,{encoding:'utf8',env:process.env});
test.after(()=>{for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old);fs.rmSync(tmp,{recursive:true,force:true});});
test('catalog matches architecture table; identity mapping and fail closed',()=>{const t=fs.readFileSync(specification('ARCHITECTURE.md'),'utf8').match(/^\|\s*Team-JEGL 저장소\s*\|[^\r\n]*\r?\n(?:^\|[^\r\n]*\r?\n?)+/m)[0];const names=t.split(/\r?\n/).map(x=>x.split('|')[1]?.trim()).filter(x=>typeof x==='string'&&/^[a-z][a-z-]+$/.test(x));assert.deepEqual(names.sort(),Object.keys(c.Repositories).sort());assert.equal(resolveAccount(path.join(c.ProjectsRoot,'platform-web')),'ggyaal');assert.equal(resolveAccount(path.join(c.ProjectsRoot,'frontend/legacy')),'ggyaal');assert.equal(resolveAccount(repo),'42jeelee');assert.throws(()=>resolveAccount(path.join(c.ProjectsRoot,'unknown')));});
test('worktree identity, wrong project rejection, workflow preview and backup',()=>{fs.mkdirSync(repo,{recursive:true});git(repo,'init','--quiet','--initial-branch=main');git(repo,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','--allow-empty','-qm','fixture');const h=process.env.HOME;fs.mkdirSync(path.join(h,'.ssh'),{recursive:true});fs.writeFileSync(path.join(h,'.ssh/id_ed25519_jeelee'),'');fs.writeFileSync(path.join(h,'.ssh/jeelee_github'),'');fs.writeFileSync(path.join(h,'.ssh/github_backend'),'');fs.writeFileSync(path.join(h,'.gitconfig-jeelee'),'[user]\n name = 42jeelee\n email = fixture@example.test\n');configureWorktree(repo,repo);assert.equal(git(repo,'config','--worktree','user.name'),'42jeelee');const w=path.join(repo,'.ai/cezar/worktrees/fixture');git(repo,'worktree','add','-b','fixture',w);configureWorktree(repo,w);assert.equal(git(w,'config','--worktree','user.name'),'42jeelee');assert.throws(()=>configureWorktree(path.join(c.ProjectsRoot,'auth-service'),w));assert.equal(syncWorkflows(repo,true).length,7);assert.equal(fs.existsSync(path.join(repo,'.ai/cezar/workflows')),false);syncWorkflows(repo);const f=path.join(repo,'.ai/cezar/workflows/team-jegl-quick-task.yaml');fs.appendFileSync(f,'\n# edit\n');const edited=fs.readFileSync(f);assert.equal(syncWorkflows(repo,true).filter(x=>x.status==='DIFF').length,1);assert.equal(fs.existsSync(path.join(repo,'.ai/cezar/backups')),false);syncWorkflows(repo);const b=path.join(repo,'.ai/cezar/backups');assert.deepEqual(fs.readFileSync(path.join(b,fs.readdirSync(b)[0],path.basename(f))),edited);assert.deepEqual(fs.readFileSync(f),fs.readFileSync(path.join(sourceRoot,'workflows',path.basename(f))));assert.ok(syncWorkflows(repo,true).every(x=>x.status==='SAME'));});
test('progress: revisions, reservations, dependencies, blocker, completion, roadmap reconciliation',()=>{let s=p.initialize('test',road);assert.deepEqual(s.phases.map(x=>x.id),['01','02']);const task={title:'task',repository:'infrastructure',workflow:'team-jegl-devops'};for(const id of ['a','b','c','d','e'])s=p.setTask('test',s.revision,id==='e'?'02':'01',id,task);assert.equal(p.nextActions('test').dispatch.length,3);const rev=s.revision;s=p.setTask('test',rev,'01','a',{status:'dispatching'});assert.equal(s.phases[0].tasks[0].assignments,1);assert.equal(s.budget.dailyDispatch.count,1);assert.throws(()=>p.setTask('test',rev,'01','b',{status:'dispatching'}),/revision/);assert.equal(JSON.parse(args(path.join(sourceRoot,'scripts/progress.mjs'),'get','--program','test').stdout).phases[0].tasks[0].status,'dispatching');assert.throws(()=>p.setTask('test',s.revision,'02','e',{status:'dispatching'}));const blocker={reason:'fixture',needsUser:true,triage:Object.fromEntries(['permission','cli-api','script','reassign','independent-work'].map(k=>[k,'checked']))};s=p.addBlocker('test',s.revision,'01','a',blocker);assert.equal(p.addBlocker('test',s.revision,'01','a',blocker).revision,s.revision);assert.equal(p.nextActions('test').needsUser.length,1);assert.throws(()=>p.setPhase('test',s.revision,'01',{status:'done'}));s=p.tick('test',s.revision,'same',true);s=p.tick('test',s.revision,'same',true);assert.equal(s.lastTick.idle,2);for(const id of ['a','b','c','d']){if(id!=='a')s=p.setTask('test',s.revision,'01',id,{status:'dispatching'});s=p.setTask('test',s.revision,'01',id,{status:'merged',pr:10,blocker:null});}assert.equal(p.nextActions('test').verify[0].id,'01');s=p.setPhase('test',s.revision,'01',{status:'done',acceptance:s.phases[0].acceptance.map(a=>({...a,status:'pass',evidence:'fixture'}))});assert.equal(p.nextActions('test').dispatch[0].task.id,'e');fs.appendFileSync(road,'\n# change\n');assert.equal(p.nextActions('test').dispatch.length,0);s=p.updateRoadmap('test',s.revision,road);assert.equal(p.nextActions('test').dispatch[0].task.id,'e');fs.appendFileSync(road,'\n| E0 Assessment | 검토 |\n| E1 Community | 검증 |\n');assert.throws(()=>p.updateRoadmap('test',s.revision,road));const prior=structuredClone(s.phases);s=p.updateRoadmap('test',s.revision,road,true);assert.deepEqual(s.phases.slice(0,2),prior);assert.deepEqual(s.phases.map(x=>x.id),['01','02','E0','E1']);});
test('real roadmap parser: legacy 14 and expansion 10',()=>{const s=p.readRoadmap();assert.deepEqual(s.phases.map(x=>x.id),[...Array.from({length:14},(_,i)=>String(i+1).padStart(2,'0')),...Array.from({length:10},(_,i)=>'E'+i)]);assert.deepEqual(s.phases[14].dependsOn,[]);assert.deepEqual(s.phases[15].dependsOn,['E0']);});
test('migration replaces hook and prompt, preserves custom data and is idempotent',()=>{const old={defaultRunner:'codex',systemPrompt:'pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 api user --jq .login\nC:\\AI\\projects\\<repository>',custom:{keep:1},worktreeLifecycle:{afterCreate:[{id:'id',command:"pwsh.exe -NoProfile -NonInteractive -File 'C:/AI/ai-team/scripts/Configure-Worktree.ps1' -ProjectRoot {{ root_path }}"},{id:'custom',command:'echo keep'}],beforeRemove:[]}};const next=migrateConfig(old,repo);assert.equal(next.defaultRunner,old.defaultRunner);assert.deepEqual(next.custom,old.custom);assert.equal(next.worktreeLifecycle.afterCreate[0].id,'id');assert.equal(next.worktreeLifecycle.afterCreate[0].command,'node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}');assert.equal(next.worktreeLifecycle.afterCreate[1].command,'echo keep');assert.match(next.systemPrompt,/invoke-github\.mjs/);assert.ok(!next.systemPrompt.includes('pwsh'));assert.deepEqual(migrateConfig(next,repo),next);const compound={worktreeLifecycle:{afterCreate:[{id:'c',command:"pwsh -NoProfile -File C:/AI/ai-team/scripts/Configure-Worktree.ps1 -ProjectRoot {{ root_path }} && npm ci"}]}},warnings=[];assert.deepEqual(migrateConfig(compound,repo,warnings).worktreeLifecycle.afterCreate,compound.worktreeLifecycle.afterCreate);assert.equal(warnings.length,1);});
test('initializer rejects unknown and unapproved catalog entry without tools/network',()=>{const r=args(path.join(sourceRoot,'scripts/initialize-project.mjs'),'--repository','not-in-catalog','--pass-thru');assert.equal(r.status,2);assert.equal(JSON.parse(r.stdout).at(-1).Status,'decision');});
test('environment scan required missing exit 3 and valid JSON',()=>{const r=args(path.join(sourceRoot,'scripts/test-dev-environment.mjs'),'--require','team-jegl-nonexistent','--json');assert.equal(r.status,3);assert.equal(JSON.parse(r.stdout).find(x=>x.Name==='team-jegl-nonexistent').Found,false);});
test('milestone 2 service bootstrap entries explicitly authorize public creation', () => {
    for (const name of ['social-service', 'content-service', 'community-service', 'asset-service']) {
        assert.equal(c.Repositories[name].Visibility, 'Public', name);
        assert.equal(c.Repositories[name].Create, true, name);
        assert.equal(c.Repositories[name].Login, '42jeelee', name);
    }
});

for (const { scenario, name, visibility, expected } of [
    { scenario: 'default', name: 'infrastructure', expected: 'private' },
    { scenario: 'public', name: 'community-service', expected: 'public' },
    { scenario: 'private', name: 'community-service', visibility: "'Private'", expected: 'private' },
    { scenario: 'invalid', name: 'community-service', visibility: "'Internal'" },
    { scenario: 'null', name: 'community-service', visibility: '$null' },
]) {
    test(`initializer visibility: ${scenario}`, { skip: process.platform === 'win32' }, () => {
        const fixture = path.join(tmp, `init-${scenario}`);
        fs.mkdirSync(fixture);
        const aiRoot = path.join(fixture, 'AI');
        const project = path.join(aiRoot, 'projects', name);
        const remote = path.join(fixture, 'remote');
        const bin = path.join(fixture, 'bin');
        const github = path.join(fixture, 'mock-github.mjs');
        const cezar = path.join(fixture, 'mock-cezar.mjs');
        const created = path.join(fixture, 'created');
        const registry = path.join(fixture, 'registry');
        const requests = path.join(fixture, 'requests');
        const slug = `Team-JEGL/${name}`;

        let checkout = sourceRoot;
        if (visibility !== undefined) {
            checkout = path.join(fixture, 'checkout');
            for (const dir of ['scripts', 'config', 'workflows', 'policies', 'skills']) {
                fs.cpSync(path.join(sourceRoot, dir), path.join(checkout, dir), { recursive: true });
            }
            const docs = path.join(checkout, c.SpecificationDirectory);
            fs.mkdirSync(docs, { recursive: true });
            for (const file of ['ARCHITECTURE.md', 'ROADMAP.md']) {
                fs.copyFileSync(specification(file), path.join(docs, file));
            }
            const catalogPath = path.join(checkout, 'config/repositories.psd1');
            const catalogText = fs.readFileSync(catalogPath, 'utf8');
            fs.writeFileSync(catalogPath, catalogText.replace(
                /('community-service'.*Visibility = )'Public'/,
                (_, key) => key + visibility,
            ));
        }

        fs.mkdirSync(bin);
        for (const tool of ['ssh', 'gh']) {
            fs.writeFileSync(path.join(bin, tool), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
        }
        fs.mkdirSync(remote);
        git(remote, 'init', '--quiet', '--initial-branch=main');
        git(remote, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.test', 'commit', '--allow-empty', '-qm', 'fixture');
        fs.writeFileSync(github, `
            import fs from 'node:fs';
            const args = process.argv.slice(2);
            const fixture = process.env.FIXTURE;
            fs.appendFileSync(fixture + '/requests', JSON.stringify(args) + '\\n');
            if (process.env.TEAMJEGL_GITHUB_ACCOUNT !== '42jeelee') process.exit(1);
            if (args[0] === 'api') {
                console.log('42jeelee');
            } else if (args[1] === 'view') {
                if (fs.existsSync(fixture + '/error')) {
                    console.error('auth failed');
                    process.exit(1);
                }
                if (!fs.existsSync(fixture + '/created')) {
                    console.error("Could not resolve to a Repository with the name '${slug}'");
                    process.exit(1);
                }
                console.log(JSON.stringify({ name: '${name}', visibility: fs.readFileSync(fixture + '/created', 'utf8') }));
            } else if (args[1] === 'create') {
                fs.writeFileSync(fixture + '/created', args[3].slice(2).toUpperCase());
            } else {
                process.exit(1);
            }
        `);
        fs.writeFileSync(cezar, `
            import fs from 'node:fs';
            const [, action, project] = process.argv.slice(2);
            const registry = process.env.FIXTURE + '/registry';
            if (action === 'list') {
                if (fs.existsSync(registry)) console.log('  ✓ ${name}  ' + fs.readFileSync(registry, 'utf8'));
            } else if (action === 'add') {
                fs.writeFileSync(registry, project);
            } else {
                process.exit(1);
            }
        `);
        const env = {
            ...process.env,
            AI_TEAM_ROOT: aiRoot,
            CEZ_SINGLE_PROJECT: '0',
            FIXTURE: fixture,
            PATH: bin + path.delimiter + process.env.PATH,
            GIT_CONFIG_COUNT: '1',
            GIT_CONFIG_KEY_0: 'url.' + remote + '.insteadOf',
            GIT_CONFIG_VALUE_0: `git@github.com:${slug}.git`,
        };
        const runInitializer = (...options) => {
            const result = spawnSync(process.execPath, [
                path.join(checkout, 'scripts/initialize-project.mjs'),
                '--repository', name, '--github-command', github, '--cezar-command', cezar,
                '--pass-thru', ...options,
            ], { encoding: 'utf8', env, timeout: 15000 });
            assert.ifError(result.error);
            const rows = JSON.parse(result.stdout);
            return { code: result.status, rows, remote: rows.find(row => row.Step === 'remote') };
        };

        const preview = runInitializer();
        if (!expected) {
            for (const result of [preview, runInitializer('--apply')]) {
                assert.equal(result.code, 2);
                assert.equal(result.rows.at(-1).Step, 'catalog');
                assert.match(result.rows.at(-1).Detail, /Visibility/);
            }
            assert.equal(fs.existsSync(requests), false);
            assert.equal(fs.existsSync(path.dirname(project)), false);
            return;
        }

        const createArgs = ['repo', 'create', slug, `--${expected}`, '--add-readme'];
        assert.equal(preview.code, 0, JSON.stringify(preview.rows));
        assert.equal(preview.remote.Status, 'planned');
        assert.equal(preview.remote.Command, createArgs.join(' '));
        for (const target of [created, project, registry]) assert.equal(fs.existsSync(target), false);

        if (scenario === 'default') {
            const error = path.join(fixture, 'error');
            fs.writeFileSync(error, '');
            assert.equal(runInitializer('--apply').code, 4);
            assert.equal(fs.existsSync(created), false);
            fs.unlinkSync(error);
        }

        const applied = runInitializer('--apply');
        assert.equal(applied.code, 0, JSON.stringify(applied.rows));
        assert.equal(applied.remote.Status, 'changed');
        assert.equal(applied.remote.Command, preview.remote.Command);
        assert.equal(fs.readFileSync(created, 'utf8'), expected.toUpperCase());
        const conf = readJson(path.join(project, '.ai/cezar/config.json'));
        assert.equal(conf.defaultRunner, 'codex');
        assert.deepEqual(conf.worktreeLifecycle.beforeRemove, []);
        assert.match(conf.worktreeLifecycle.afterCreate[0].command, /configure-worktree\.mjs/);
        assert.equal(fs.readdirSync(path.join(project, '.ai/cezar/workflows')).length, 7);

        const again = runInitializer('--apply');
        assert.equal(again.code, 0, JSON.stringify(again.rows));
        assert.equal(again.remote.Status, 'ok');
        assert.ok(!again.rows.some(row => row.Status === 'changed'), JSON.stringify(again.rows));

        const actual = expected === 'public' ? 'PRIVATE' : 'PUBLIC';
        fs.writeFileSync(created, actual);
        const mismatch = runInitializer('--apply');
        assert.equal(mismatch.code, 0, JSON.stringify(mismatch.rows));
        assert.equal(mismatch.remote.Status, 'warning');
        assert.match(mismatch.remote.Detail, new RegExp(`현재 ${actual}`));
        assert.equal(fs.readFileSync(created, 'utf8'), actual);
        assert.deepEqual(fs.readFileSync(requests, 'utf8').trim().split('\n')
            .map(line => JSON.parse(line)).filter(([command, action]) => command === 'repo' && action !== 'view'),
        [createArgs]);
    });
}
test('GitHub wrapper rejects wrong identity and checks selected account without printing token', {skip:process.platform==='win32'},()=>{const f=path.join(tmp,'gh-fixture');fs.mkdirSync(f);const exe=path.join(f,'gh');fs.writeFileSync(exe,`#!/usr/bin/env node\nconst a=process.argv.slice(2);if(a[0]==='auth'&&a[1]==='token'){if(process.env.GH_TOKEN||process.env.GITHUB_TOKEN)process.exit(8);console.log('mock-secret');process.exit(0)}if(a[0]==='api'&&process.env.GH_TOKEN==='mock-secret'){if(a.includes('user'))console.log('42jeelee');else console.log('ok');process.exit(0)}process.exit(9);`,{mode:0o755});const script=path.join(sourceRoot,'scripts/invoke-github.mjs'),env={...process.env,PATH:f+path.delimiter+process.env.PATH,GH_TOKEN:'old-token',GITHUB_TOKEN:'other-token',TEAMJEGL_GITHUB_ACCOUNT:'42jeelee'};let q=spawnSync(process.execPath,[script,'api','repos/Team-JEGL/ai-team'],{encoding:'utf8',env,cwd:repo});assert.equal(q.status,0,q.stderr);assert.equal(q.stdout.trim(),'ok');assert.ok(!q.stdout.includes('mock-secret'));q=spawnSync(process.execPath,[script,'api','user'],{encoding:'utf8',env:{...env,TEAMJEGL_GITHUB_ACCOUNT:'ggyaal'},cwd:repo});assert.notEqual(q.status,0);});

// Catalog single source (re-review B4): config/repositories.psd1 is the only tracked catalog. A local
// config/repositories.json is accepted only when it holds exactly the psd1 values (Identities included).
test('catalog single source: psd1 only, json must equal psd1 or loading fails',()=>{
 const tracked=spawnSync('git',['-C',sourceRoot,'ls-files','config'],{encoding:'utf8'}).stdout.split(/\r?\n/).filter(Boolean).sort();
 assert.deepEqual(tracked,['config/repositories.psd1']);
 const psd1=parsePsd1(fs.readFileSync(path.join(sourceRoot,'config/repositories.psd1'),'utf8'));
 assert.ok(psd1.Identities?.jeelee?.Email?.endsWith('@users.noreply.github.com'));
 assert.ok(psd1.Identities?.ggyaal?.Email?.endsWith('@users.noreply.github.com'));
 assert.deepEqual(catalog().Identities,psd1.Identities);assert.deepEqual(catalog().Repositories,psd1.Repositories);
 const d=path.join(tmp,'catalog-source');fs.mkdirSync(path.join(d,'config'),{recursive:true});fs.copyFileSync(path.join(sourceRoot,'config/repositories.psd1'),path.join(d,'config/repositories.psd1'));
 assert.deepEqual(loadCatalog(d).Identities,psd1.Identities);
 fs.writeFileSync(path.join(d,'config/repositories.json'),JSON.stringify(psd1,null,2));assert.deepEqual(loadCatalog(d).Repositories,psd1.Repositories);
 const {Identities,...withoutIdentities}=psd1;fs.writeFileSync(path.join(d,'config/repositories.json'),JSON.stringify(withoutIdentities));assert.throws(()=>loadCatalog(d),/카탈로그 원본 불일치/);
 fs.writeFileSync(path.join(d,'config/repositories.json'),JSON.stringify({...psd1,Repositories:{...psd1.Repositories,'web-bff':{...psd1.Repositories['web-bff'],Login:'ggyaal'}}}));assert.throws(()=>loadCatalog(d),/카탈로그 원본 불일치/);
});

test('catalog: json without psd1 or an unequal json (also null) is rejected',()=>{
 const d=path.join(tmp,'catalog-strict');fs.mkdirSync(path.join(d,'config'),{recursive:true});const psd1=fs.readFileSync(path.join(sourceRoot,'config/repositories.psd1'),'utf8');
 fs.writeFileSync(path.join(d,'config/repositories.json'),JSON.stringify(parsePsd1(psd1)));assert.throws(()=>loadCatalog(d),/카탈로그 원본이 없습니다/);
 fs.writeFileSync(path.join(d,'config/repositories.psd1'),psd1);
 for(const bad of ['null','false','0','""','{'])  {fs.writeFileSync(path.join(d,'config/repositories.json'),bad);assert.throws(()=>loadCatalog(d),/카탈로그 원본 불일치/,bad);}
});

test('migrateText converts whole pwsh script calls with their parameters',()=>{const b=process.env.AI_TEAM_ROOT.replaceAll('\\','/');
 assert.equal(migrateText('pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot "C:/AI/projects/x" -DryRun'),`node "${b}/ai-team/scripts/sync-workflows.mjs" --project-root "${b}/projects/x" --dry-run`);
 assert.equal(migrateText("pwsh.exe -NoProfile -NonInteractive -File 'C:\\AI\\ai-team\\scripts\\Sync-Skills.ps1'"),`node "${b}/ai-team/scripts/sync-skills.mjs"`);
 assert.equal(migrateText('pwsh -NoProfile -File scripts/Initialize-Project.ps1 -Repository infrastructure -Apply'),`node "${b}/ai-team/scripts/initialize-project.mjs" --repository infrastructure --apply`);
 for(const t of ['a `pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot C:/AI/projects/web-bff -DryRun` b'])assert.ok(!/pwsh|-ProjectRoot|\.ps1/.test(migrateText(t)),migrateText(t));
});

test('migrate-local --git-identity: a linked worktree with another author stops before any write',{skip:process.platform==='win32'},()=>{
 const ar=path.join(tmp,'migrate-AI'),r=path.join(ar,'projects/infrastructure'),h=process.env.HOME;fs.mkdirSync(path.join(h,'.ssh'),{recursive:true});for(const k of ['jeelee_github','id_ed25519_jeelee','github_backend'])fs.writeFileSync(path.join(h,'.ssh',k),'');
 fs.mkdirSync(r,{recursive:true});git(r,'init','--quiet','--initial-branch=main');git(r,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','--allow-empty','-qm','fixture');
 const w=path.join(r,'.ai/cezar/worktrees/task');git(r,'worktree','add','-q','-b','task',w);git(r,'config','extensions.worktreeConfig','true');git(w,'config','--worktree','user.name','ggyaal');
 const cfg=path.join(r,'.ai/cezar/config.json'),before=JSON.stringify({systemPrompt:'pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 api user',worktreeLifecycle:{afterCreate:[{id:'i',command:"pwsh.exe -NoProfile -NonInteractive -File 'C:/AI/ai-team/scripts/Configure-Worktree.ps1' -ProjectRoot {{ root_path }}"}]}});fs.writeFileSync(cfg,before);
 const q=spawnSync(process.execPath,[path.join(sourceRoot,'scripts/migrate-local.mjs'),'--apply','--git-identity'],{encoding:'utf8',env:{...process.env,AI_TEAM_ROOT:ar}});
 assert.equal(q.status,1,q.stdout+q.stderr);assert.match(q.stderr,/작성자 불일치/);assert.equal(fs.readFileSync(cfg,'utf8'),before);assert.equal(spawnSync('git',['-C',r,'config','--worktree','--get','user.name'],{encoding:'utf8'}).stdout.trim(),'');assert.ok(!fs.existsSync(path.join(ar,'backups')));
 fs.writeFileSync(cfg,JSON.stringify({worktreeLifecycle:{afterCreate:[{id:'x',command:'echo keep'}]}}));const n=spawnSync(process.execPath,[path.join(sourceRoot,'scripts/migrate-local.mjs')],{encoding:'utf8',env:{...process.env,AI_TEAM_ROOT:ar}});assert.equal(n.status,0,n.stderr);assert.match(n.stdout,/\[NO-HOOK\]/);
});

test('migrate-local --git-identity: a dormant config.worktree author via include.path (extension off) also stops before any write',{skip:process.platform==='win32'},()=>{
 const ar=path.join(tmp,'migrate-dormant-AI'),r=path.join(ar,'projects/infrastructure'),h=process.env.HOME;fs.mkdirSync(path.join(h,'.ssh'),{recursive:true});for(const k of ['jeelee_github','id_ed25519_jeelee','github_backend'])fs.writeFileSync(path.join(h,'.ssh',k),'');
 fs.mkdirSync(r,{recursive:true});git(r,'init','--quiet','--initial-branch=main');git(r,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','--allow-empty','-qm','fixture');
 const w=path.join(r,'.ai/cezar/worktrees/task');git(r,'worktree','add','-q','-b','task',w);git(r,'config','extensions.worktreeConfig','false');git(r,'config','user.name','42jeelee');
 const wd=git(w,'rev-parse','--absolute-git-dir');fs.writeFileSync(path.join(wd,'author.inc'),'[user]\n name = ggyaal\n');git(w,'config','--file',path.join(wd,'config.worktree'),'include.path','author.inc');assert.equal(git(w,'config','--get','user.name'),'42jeelee');
 const cfg=path.join(r,'.ai/cezar/config.json'),before=JSON.stringify({systemPrompt:'pwsh -File C:/AI/ai-team/scripts/Sync-Skills.ps1',worktreeLifecycle:{afterCreate:[]}});fs.writeFileSync(cfg,before);
 const q=spawnSync(process.execPath,[path.join(sourceRoot,'scripts/migrate-local.mjs'),'--apply','--git-identity'],{encoding:'utf8',env:{...process.env,AI_TEAM_ROOT:ar}});
 assert.equal(q.status,1,q.stdout+q.stderr);assert.match(q.stderr,/작성자 불일치/);assert.ok(!q.stdout.includes('[IDENTITY]'));assert.equal(fs.readFileSync(cfg,'utf8'),before);assert.equal(git(r,'config','--get','extensions.worktreeConfig'),'false');assert.ok(!fs.existsSync(path.join(ar,'backups')));
});

test('migrateText converts only the exact pwsh call shape, keeps prose and gh arguments, warns otherwise, stays linear',()=>{const b0=process.env.AI_TEAM_ROOT.replaceAll('\\','/');let w=[];
 assert.equal(migrateText('pwsh -NoProfile -File "C:/AI/My Dir/scripts/Sync-Skills.ps1"'),`node "${b0}/ai-team/scripts/sync-skills.mjs"`);
 assert.equal(migrateText('pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot "some -Flag path"'),`node "${b0}/ai-team/scripts/sync-workflows.mjs" --project-root "some -Flag path"`);
 assert.equal(migrateText('pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 pr create --body "run Sync-Skills.ps1 -DryRun" --title x'),`node "${b0}/ai-team/scripts/invoke-github.mjs" pr create --body "run Sync-Skills.ps1 -DryRun" --title x`);
 assert.equal(migrateText('See the -Legacy flag and Sync-Skills.ps1 -DryRun in prose.'),'See the -Legacy flag and Sync-Skills.ps1 -DryRun in prose.');
 const unknown='pwsh -NoProfile -File C:/x/scripts/Sync-Workflows.ps1 -Unknown x';assert.equal(migrateText(unknown,undefined,w),unknown.replace('C:/x','C:/x'));assert.equal(w.length,1);
 w=[];assert.equal(migrateText('pwsh -Command Sync-Skills.ps1',undefined,w),'pwsh -Command Sync-Skills.ps1');assert.equal(w.length,1);
 const big='pwsh'+' -x pwsh'.repeat(20000)+' !',t0=performance.now();w=[];migrateText(big,undefined,w);assert.ok(performance.now()-t0<2000);assert.equal(w.length,1);
});
test('migrateText: pwsh calls without -NoProfile, extra pwsh options and other script parameters',()=>{const b=process.env.AI_TEAM_ROOT.replaceAll('\\','/');
 assert.equal(migrateText('pwsh -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot C:/AI/projects/x -DryRun'),`node "${b}/ai-team/scripts/sync-workflows.mjs" --project-root ${b}/projects/x --dry-run`);
 assert.equal(migrateText('pwsh -NoProfile -ExecutionPolicy Bypass -File "C:\\AI\\ai-team\\scripts\\Test-DevEnvironment.ps1" -SearchPath /bin -Json -Require git,gh'),`node "${b}/ai-team/scripts/test-dev-environment.mjs" --search-path /bin --json --require git,gh`);
 assert.equal(migrateText('pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 pr view 1 -R Team-JEGL/x --json number'),`node "${b}/ai-team/scripts/invoke-github.mjs" pr view 1 -R Team-JEGL/x --json number`);
 assert.equal(migrateText('pwsh.exe -NoProfile -NonInteractive -File scripts/Initialize-Project.ps1 -Repository infrastructure -NormalizeRemote -Apply'),`node "${b}/ai-team/scripts/initialize-project.mjs" --repository infrastructure --normalize-remote --apply`);
});
test('migrateText: -ExecutionPolicy accepts only policy names, so repeated pwsh values stay fast',()=>{const b=process.env.AI_TEAM_ROOT.replaceAll('\\','/');let w=[];
 assert.equal(migrateText('pwsh -ExecutionPolicy remotesigned -File C:/AI/ai-team/scripts/Sync-Skills.ps1'),`node "${b}/ai-team/scripts/sync-skills.mjs"`);
 const odd='pwsh -ExecutionPolicy Whatever -File C:/AI/ai-team/scripts/Sync-Skills.ps1';assert.equal(migrateText(odd,'/r',w),odd.replace('C:/AI','/r'));assert.equal(w.length,1);
 for(const n of [16000]){const big='pwsh'+' -ExecutionPolicy pwsh'.repeat(n)+' !',t0=performance.now();w=[];assert.equal(migrateText(big,'/r',w),big);const ms=performance.now()-t0;assert.ok(ms<1000,`n=${n}: ${ms}ms`);assert.equal(w.length,1);}
});
test('migrateText: a line-end backtick continuation is not converted and is reported',()=>{const b=process.env.AI_TEAM_ROOT.replaceAll('\\','/');let w=[];
 for(const t of ['pwsh -NoProfile -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot C:/AI/projects/x `\n    -DryRun','pwsh -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 pr create `  \r\n  --title x','pwsh -File C:/AI/ai-team/scripts/Sync-Skills.ps1 `\n']){w=[];const out=migrateText(t,'/r',w);assert.match(out,/^pwsh /,out);assert.ok(!out.includes('.mjs'),out);assert.equal(w.length,1,t);}
 // A backtick closing a Markdown inline code span at the line end is not a continuation.
 assert.equal(migrateText('Run `pwsh -File C:/AI/ai-team/scripts/Sync-Skills.ps1`\nnext'),`Run \`node "${b}/ai-team/scripts/sync-skills.mjs"\`\nnext`);
 assert.equal(migrateText('Run `pwsh -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 pr list`\n'),`Run \`node "${b}/ai-team/scripts/invoke-github.mjs" pr list\`\n`);
});
test('migrateText: a call with an unclosed quote is not converted and is reported',()=>{const b=process.env.AI_TEAM_ROOT.replaceAll('\\','/');let w=[];
 for(const t of ['pwsh -File "C:/AI/ai-team/scripts/Sync-Skills.ps1','pwsh -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot "C:/AI/projects/x -DryRun','pwsh -File C:/AI/ai-team/scripts/Sync-Skills.ps1 "dangling','pwsh -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 pr create --title "x\nnext "line"','pwsh -ExecutionPolicy "Bypass -File C:/AI/ai-team/scripts/Sync-Skills.ps1']){w=[];const out=migrateText(t,'/r',w);assert.ok(out.startsWith('pwsh '),out);assert.ok(!out.includes('.mjs'),out);assert.equal(w.length,1,t);}
 // Closed quotes keep `|` and `;` inside gh arguments.
 assert.equal(migrateText('pwsh -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1 api x -f q="a|b;c" | jq .'),`node "${b}/ai-team/scripts/invoke-github.mjs" api x -f q="a|b;c" | jq .`);
});
test('migrateText: rejected Invoke-GitHub calls and unclosed quotes do not rescan the line for each later pwsh',()=>{let w;
 const g='pwsh -File a/Invoke-GitHub.ps1 ',n=16000;
 for(const [name,big] of [['backtick',`${g}x `.repeat(n)+'`\n'],['unclosed "',`${g}x `.repeat(n)+'"'],['quoted args + unclosed "',`${g}"a" `.repeat(n)+'"'],["quoted pwsh + unclosed '",g+`"${g}" `.repeat(n)+"'"],['unclosed path quote','pwsh -File "a '.repeat(n)]]){w=[];const t0=performance.now(),out=migrateText(big,'/r',w),ms=performance.now()-t0;assert.equal(out,big,name);assert.equal(w.length,1,name);assert.ok(ms<1000,`${name} n=${n}: ${ms}ms`);}
 // A later valid call on another line is still converted.
 assert.equal(migrateText(`${g}"x\npwsh -File a/Sync-Skills.ps1`,'/r',[]),`${g}"x\nnode "/r/ai-team/scripts/sync-skills.mjs"`);
});
test('migrateText: PowerShell escapes inside double quotes do not hide a line-end continuation',()=>{const w=[];
 const t='Write-Host "a`n"; pwsh -File C:/AI/ai-team/scripts/Sync-Workflows.ps1 -ProjectRoot C:/AI/projects/x `\n  -DryRun';
 const out=migrateText(t,'/r',w);assert.ok(out.includes('pwsh -File'),out);assert.ok(!out.includes('.mjs'),out);assert.equal(w.length,1);
 assert.equal(migrateText('Say "hi" and run `pwsh -File a/Sync-Skills.ps1`\n','/r',[]),'Say "hi" and run `node "/r/ai-team/scripts/sync-skills.mjs"`\n');
});

test('fixture Git init stays isolated from an inherited repository', () => {
    const parent = path.join(tmp, 'parent-repo');
    const target = path.join(tmp, 'target-repo');
    fs.mkdirSync(parent);
    fs.mkdirSync(target);
    git(parent, 'init', '--quiet', '--initial-branch=main');
    const parentGitDir = path.join(parent, '.git');
    const parentConfig = path.join(parentGitDir, 'config');
    const before = fs.readFileSync(parentConfig);
    const env = {
        ...process.env,
        GIT_DIR: parentGitDir,
        GIT_WORK_TREE: target,
        GIT_COMMON_DIR: parentGitDir,
        GIT_INDEX_FILE: path.join(parentGitDir, 'index'),
    };
    clearRepositoryGitEnv(env);
    const result = spawnSync('git', ['-C', target, 'init', '--quiet', '--initial-branch=main'], {
        encoding: 'utf8', env,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(fs.readFileSync(parentConfig), before);
    assert.ok(fs.existsSync(path.join(target, '.git', 'config')));
});
