---
name: security-review
description: Review authentication, authorization, secrets, dependencies, input validation, and security risks.
---

# Security Review

## Procedure
1. Identify trust boundaries and sensitive assets.
2. Review authentication and authorization.
3. Check input validation and injection risks.
4. Check credential and secret handling.
5. Review dependencies and exposed interfaces.
6. Identify unsafe permissions and configurations.
7. Recommend mitigations by severity.

## Deliverables
- Security findings
- Severity and impact
- Affected components
- Recommended mitigations
- Remaining risks

Do not expose secrets.
Do not perform destructive security testing.
Report every unresolved security finding relevant to the PR as a merge
blocker, regardless of severity. Follow the user-approval list in
`policies/global-instructions.md` even when a PR meets the auto-merge
conditions. Explicit approval covers all destructive or irreversible
operations, security policy or access control changes, repository or
organization permission changes (including repository settings that affect
permissions, access control, or security), expansion of the team's delegated
authority, and major changes to approved project requirements or architecture.
Apply the stricter rule when the user's instructions and the
Cezar global prompt differ.
