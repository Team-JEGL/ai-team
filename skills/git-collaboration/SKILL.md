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
- Never merge pull requests from a task, agent, workflow node, script,
  automation, or GitHub Action. Never run `gh pr merge` (with or without
  `--auto`), `gh pr review --approve`, or any merge or approval API, including
  Cezar merge-decision endpoints, and never ask another task to do so. A plain
  `gh pr merge --squash` succeeds on GitHub Free private repositories only
  because no protection exists; using it bypasses the Cezar merge restriction.
- Pull requests are merged only by the Manager under the auto-merge policy in
  policies/global-instructions.md (all seven conditions verified on the current
  PR HEAD, Squash and Merge), or by the user. Cezar 0.20.0 gives managers and
  tasks no merge capability, so until an approved means exists the Manager
  stops at the judgment and the user merges (cockpit PR view merge with rule
  override, or GitHub web Squash and Merge). Merge cards fail on GitHub Free
  private repositories (`rules-unknown`); do not propose them again.
- Follow the user-approval list and the auto-merge exclusion list in
  `policies/global-instructions.md` even when the merge conditions are met.
  Changes to the policy files, common instructions, workflows, or the approval
  boundaries and merge rules in skills always need explicit user approval
  before merging. Obtain explicit approval for production
  deployment, additional costs, all destructive or irreversible operations,
  security policy or access control changes, repository or organization
  permission changes (including repository settings that affect permissions,
  access control, or security), expansion of the team's delegated authority,
  and major changes to approved project requirements or architecture. Apply the stricter rule
  when the user's instructions and the Cezar global prompt differ.
- Never bypass branch protection, force a merge, or approve with the author's
  own account or another team account.
- Stop and report identity mismatches.

## Merge Readiness Report

After publishing, report the judgment read-only through the wrapper (no merge,
approval, or settings change). Record one row per condition against the full
current PR HEAD SHA; missing, failed, or uncertain evidence is unmet.

| # | Condition | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Independent review | met/unmet | reviewer runner ≠ implementer runner, verdict `approve`, reviewed HEAD SHA |
| 2 | Required CI | met/unmet | check names and conclusions on HEAD, or `CI 미구성` + QA commands and results on HEAD |
| 3 | Branch protection | met/unmet | required items satisfied, or `보호 규칙 미적용(플랜 제한)` with the HTTP 403 plan-limit response |
| 4 | Mergeable | met/unmet | `mergeable`, `mergeStateStatus`, `isDraft` |
| 5 | Prerequisites | met/unmet | prerequisite task IDs and merged PR numbers |
| 6 | Blocking findings | met/unmet | unresolved blocking or security findings; security-review verdict when relevant |
| 7 | Manual-approval list | met/unmet | matching exclusion item, or none |

Conclude with `awaiting_merge` (all seven met), `needs_user` (only condition 7
unmet; name the approval item), or `not_ready` (list unmet conditions).

## Deliverables
- Git author
- Branch name
- Commit summary
- Pull request reference
- Merge readiness report and conclusion
- Uncommitted changes, if any
