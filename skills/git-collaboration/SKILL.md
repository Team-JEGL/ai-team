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
- Never merge pull requests from a workflow node, script, or GitHub Action.
- Pull requests are merged only by the Manager under the auto-merge policy in
  policies/global-instructions.md (all seven conditions verified on the current
  PR HEAD, Squash and Merge), or by the user. Cezar 0.20.0 gives managers and
  tasks no merge capability, so until an approved means exists the user merges.
- Follow the user-approval list in `policies/global-instructions.md` even
  when the merge conditions are met. Obtain explicit approval for production
  deployment, additional costs, all destructive or irreversible operations,
  security policy or access control changes, repository or organization
  permission changes (including repository settings that affect permissions,
  access control, or security), expansion of the team's delegated authority,
  and major changes to approved project requirements or architecture. Apply the stricter rule
  when the user's instructions and the Cezar global prompt differ.
- Never bypass branch protection, force a merge, or approve with the author's
  own account or another team account.
- Stop and report identity mismatches.

## Deliverables
- Git author
- Branch name
- Commit summary
- Pull request reference
- Uncommitted changes, if any
