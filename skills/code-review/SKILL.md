---
name: code-review
description: Review code changes for correctness, regressions, maintainability, security, and test coverage.
---

# Code Review

## Procedure
1. Inspect the requirements and acceptance criteria.
2. Review the actual Git diff.
3. Check correctness and architectural consistency.
4. Identify regressions and edge cases.
5. Review security and performance implications.
6. Evaluate relevant test coverage.
7. Classify findings by severity.

## Severity
- Critical
- High
- Medium
- Low

## Deliverables
- Findings with file references
- Explanation and suggested corrections
- Test gaps
- Review recommendation
- Merge-judgment evidence (see below)

Do not approve a change solely because its author
reported successful implementation.
Record the full HEAD SHA you reviewed. An approve verdict counts toward
the team auto-merge policy only for that HEAD and only when the reviewing
runner differs from the implementing runner. Report unresolved security
findings at every severity and all other unresolved Critical or High
findings as merge blockers. Reviewers do not merge pull requests.

## Merge-Judgment Evidence
Report these lines so the Manager can judge auto-merge condition 1 and 6
without re-reading the review:

- Reviewed HEAD: full SHA (and PR number when one exists)
- Reviewer runner / implementer runner (must differ for condition 1)
- Verdict: `approve` or `changes`
- Unresolved blocking findings: none, or a list with severity and file
- Unresolved security findings (any severity): none, or a list
- Security-sensitive change: yes/no; if yes, state that a security-review
  approve on the same HEAD is required
- Manual-approval items touched (production, auth/secret/security relaxation,
  destructive work or irreversible migration, permissions/visibility/protection,
  cost, architecture or contract major, policies/common instructions/workflows
  or the approval boundaries and merge rules in skills): none, or a list

A review verdict is evidence only. Do not run `gh pr merge` (including
`--auto`), submit a GitHub approval, or call any merge or approval API.
