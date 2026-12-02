// Rewrites the identity afterCreate hook in existing .ai/cezar/config.json files to the
// cross-platform Node command. Only exact legacy single commands are changed; compound commands
// get a [WARN] and stay as they are. Other keys are kept. No locking: run while no Cezar task is
// starting in these projects, or a concurrent Cezar write to config.json can be lost.
//   node scripts/update-worktree-hooks.mjs --all --dry-run
//   node scripts/update-worktree-hooks.mjs --project-root <path> [--project-root <path>...]
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { hookCommand, loadCatalog, main, migrateConfig, parseArgs } from './lib/worktree-identity.mjs';

function writeAtomic(file, data) {
    const temporary = path.join(path.dirname(file), `.${randomUUID()}.tmp`);
    try {
        fs.writeFileSync(temporary, data, { flag: 'wx' });
        fs.renameSync(temporary, file);
    } finally {
        fs.rmSync(temporary, { force: true });
    }
}

main(() => {
    const args = parseArgs(process.argv.slice(2), { 'project-root': 'list', all: 'bool', 'dry-run': 'bool' });
    const catalog = loadCatalog();
    const roots = [...(args['project-root'] ?? []).map(p => path.resolve(p))];
    if (args.all) {
        roots.push(catalog.TeamRoot, ...Object.keys(catalog.Repositories).filter(n => n !== 'ai-team').map(n => path.join(catalog.ProjectsRoot, n)));
    }
    if (!roots.length) throw Error('--project-root <경로> 또는 --all을 지정하세요.');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '');
    let failed = 0, planned = 0, warned = 0;
    for (const root of [...new Set(roots)]) {
        const file = path.join(root, '.ai/cezar/config.json');
        try {
            if (!fs.existsSync(file)) { console.log(`[MISSING] ${file}`); continue; }
            const text = fs.readFileSync(file, 'utf8');
            const config = JSON.parse(text.replace(/^﻿/, ''));
            const desired = hookCommand(root, catalog);
            const { next, notes, warnings, found } = migrateConfig(config, desired);
            for (const warning of warnings) { warned++; console.log(`[WARN] ${file}\n  ${warning}`); }
            if (!found) { console.log(`[NO-HOOK] ${file} (${notes[0]}; Initialize-Project 또는 docs/setup.md 절차로 추가)`); continue; }
            if (!next) { console.log(`[SAME] ${file}`); continue; }
            planned++;
            console.log(`[${args['dry-run'] ? 'PLAN' : 'UPDATE'}] ${file}`);
            for (const note of notes) console.log(`  ${note}`);
            if (args['dry-run']) continue;
            const backup = path.join(root, '.ai/cezar/backups', `worktree-hooks-${stamp}`, 'config.json');
            fs.mkdirSync(path.dirname(backup), { recursive: true });
            fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
            writeAtomic(file, JSON.stringify(next, null, 2) + '\n');
            console.log(`  백업: ${backup}`);
        } catch (error) {
            failed++;
            console.error(`[FAIL] ${file}: ${error.message}`);
        }
    }
    console.log(`${args['dry-run'] ? 'DRY RUN' : '완료'}: ${planned}개 변경${args['dry-run'] ? ' 예정, 파일 무변경' : ''}, 경고 ${warned}개, 실패 ${failed}개`);
    if (failed) process.exitCode = 1;
});
