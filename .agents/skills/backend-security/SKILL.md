---
name: backend-security
description: Use when building or reviewing BzyBees APIs, authorization, data validation, payments, webhooks, file uploads, or security-sensitive backend logic.
---
# Backend Security
1. Read PRD API, database and security sections.
2. Validate every request and enforce authentication, role and resource-level authorization server-side.
3. Use server-authoritative pricing and explicit order-state transitions.
4. Add idempotency for duplicate-sensitive mutations and verify webhook signatures/replay protection.
5. Use transactions for concurrent assignment, quote acceptance, payment/refund transitions.
6. Keep secrets and sensitive PII out of logs and prompts.
7. Rate-limit auth, OTP, uploads and AI endpoints; set size and timeout limits.
8. Add tests for 401/403/404/409, ownership violations, replay and concurrency.
9. Never claim security is complete based only on lint or dependency scanning.
