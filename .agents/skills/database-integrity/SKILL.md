---
name: database-integrity
description: Use when creating or changing BzyBees PostgreSQL schemas, Prisma models, migrations, relations, indexes, data retention, or financial records.
---
# Database Integrity
1. Read the database model in `docs/PRD.md` and inspect existing migrations.
2. Use explicit foreign keys, constraints, appropriate indexes and UTC timestamps.
3. Store money in integer minor units plus currency; never use floating-point money.
4. Preserve order price/address snapshots where historical accuracy matters.
5. Keep order events and financial/audit events append-only where specified.
6. Design migrations to be reversible or document why they are not; use expand/migrate/contract for breaking changes.
7. Never run destructive migrations against production without explicit human approval and a verified backup.
8. Test uniqueness, concurrent updates, deletion behavior and migration paths.
