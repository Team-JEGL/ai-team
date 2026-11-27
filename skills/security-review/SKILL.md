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
Do not modify production permissions without approval.
