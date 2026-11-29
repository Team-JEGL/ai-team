---
name: devops
description: Configure reproducible development environments, CI/CD pipelines, infrastructure, and deployment plans.
---

# DevOps

## Procedure
1. Inspect infrastructure and deployment requirements.
2. Define reproducible build and runtime environments.
3. Configure automated build and test pipelines.
4. Review configuration and secret management.
5. Define deployment and rollback procedures.
6. Check operational monitoring and recovery requirements.
7. Document operational dependencies.

## Deliverables
- Infrastructure changes
- Build and deployment plan
- CI/CD configuration
- Rollback procedure
- Operational risks

Follow the user-approval list in `policies/global-instructions.md`. Obtain
explicit approval for production deployment, additional costs, all destructive
or irreversible operations, security policy or access control changes,
repository or organization permission changes (including repository settings
that affect permissions, access control, or security), expansion of the team's
delegated authority, and major changes to approved project requirements or architecture.
Apply the stricter rule when the user's instructions and the Cezar global
prompt differ. Do not create workflows, scripts, or GitHub Actions that merge
pull requests.
