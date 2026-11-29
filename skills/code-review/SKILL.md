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

Do not approve a change solely because its author
reported successful implementation.
Record the full HEAD SHA you reviewed. An approve verdict counts toward
the team auto-merge policy only for that HEAD and only when the reviewing
runner differs from the implementing runner. Report unresolved security
findings at every severity and all other unresolved Critical or High
findings as merge blockers. Reviewers do not merge pull requests.
