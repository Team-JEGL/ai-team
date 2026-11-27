---
name: git-collaboration
description: Manage Git worktrees, branches, commits, GitHub identities, issues, and pull requests safely.
---

# Git Collaboration

## Procedure
1. Verify the current repository and worktree.
2. Verify the assigned Git author and SSH configuration.
3. Inspect the current branch and working tree.
4. Keep changes within the assigned task scope.
5. Create clear and focused commits.
6. Use the approved GitHub CLI wrapper.
7. Report the resulting branch and pull request.

## Team Identity
- Backend: 42jeelee
- Infrastructure: 42jeelee
- ai-team: 42jeelee
- Frontend (platform-web): ggyaal
- Common-platform repositories use C:/AI/projects/<repository>. The old role folders are supported for existing checkouts.
- AI agent selection does not change developer identity.

## GitHub Commands

Use the approved wrapper:

pwsh -NoProfile -File C:/AI/ai-team/scripts/Invoke-GitHub.ps1

## Restrictions
- Never use gh auth switch.
- Never expose credentials.
- Never modify global Git configuration.
- Never force push.
- Never push directly to main without approval.
- Never merge pull requests without approval.
- Stop and report identity mismatches.

## Deliverables
- Git author
- Branch name
- Commit summary
- Pull request reference
- Uncommitted changes, if any
