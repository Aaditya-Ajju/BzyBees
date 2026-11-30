---
name: architecture-review
description: Use before significant BzyBees architecture, database, API, integration, deployment, or domain-model decisions.
---
# Architecture Review
1. Read PRD and inspect the actual repository before recommending changes.
2. Prefer a modular monolith unless evidence supports distributed services.
3. Document ADRs for consequential decisions and list trade-offs.
4. Define domain boundaries, state machines, failure modes, authorization and data ownership.
5. Keep OpenAPI contracts, migrations, validation schemas and tests aligned.
6. Use transactions/idempotency for payment, quote acceptance and assignment races.
7. Never expose secrets, private data, internal stack traces or unfiltered provider payloads.
8. Flag assumptions and request owner decisions where business policy is unknown.
