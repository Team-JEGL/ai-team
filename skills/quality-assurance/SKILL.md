---
name: quality-assurance
description: Verify software functionality through acceptance, regression, integration, and edge-case testing.
---

# Quality Assurance

## Procedure
1. Inspect requirements and acceptance criteria.
2. Identify testable scenarios.
3. Test normal and abnormal behavior.
4. Test boundary conditions and error handling.
5. Run automated tests and integration checks.
6. Record actual results and reproduction steps.
7. Report unresolved failures.

## Deliverables
- Test scenarios
- Passed and failed tests
- Reproduction steps
- Regression risks
- Release readiness recommendation

Distinguish executed tests from proposed tests.
Never report an unexecuted test as passed.

Record git status before and after validation. Write temporary files to the task TMP or CEZ_ARTIFACTS_DIR outside the worktree. Verify that tests leave the recorded worktree status unchanged.
