// Cezar worktreeLifecycle.afterCreate hook. Cezar runs it with the new worktree as cwd:
//   node {{ root_path }}/../../ai-team/scripts/configure-worktree.mjs --project-root {{ root_path }}
import path from 'node:path';
import { configureWorktree, main, parseArgs } from './lib/worktree-identity.mjs';

main(() => {
    const args = parseArgs(process.argv.slice(2), { 'project-root': 'str' });
    if (!args['project-root']) throw Error('--project-root <프로젝트 루트>가 필요합니다.');
    const id = configureWorktree(path.resolve(args['project-root']));
    console.log(`[OK] Git and SSH identity: ${id.Name}`);
});
