---
name: release-devops
description: Use when configuring BzyBees CI/CD, environments, Docker, deployment, monitoring, rollback, secrets, backups, or release verification.
---
# Release and DevOps
1. Read PRD deployment and observability sections.
2. Use separate local, CI, staging and production environments.
3. Never commit secrets; use managed secrets and least privilege.
4. Require lint, typecheck, tests, build, dependency/secret checks and staging smoke tests.
5. Confirm migration compatibility and backup/rollback plan before release.
6. Human approval is required for production deploy, destructive migrations and financial operations.
7. After deploy, verify health, critical customer journey, logs, error rates and external integrations.
8. Document release, rollback and unresolved risk.
