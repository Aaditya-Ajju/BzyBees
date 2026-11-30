# BzyBees — Delivery Roadmap & Milestone 1 Proposal

**Date:** 2026-11-30  
**Purpose:** Reconcile `docs/PRD.md` scope (§5) and delivery phases (§19) into one execution roadmap reflecting the confirmed **Parcel Delivery + Food Delivery** MVP, the **Development MVP → Controlled Pilot → Public Launch** progression, ops-controlled Food fulfilment with a gated restaurant portal, and deferral of Grocery, Civil/Construction Supplies, and Room Shifting to post-MVP phases.

---

## 1. MVP vs. Later Roadmap Feature Matrix

| Capability | Development MVP *(Staging / Seeded)* | Controlled Pilot & Public Launch *(MVP Live)* | Post-MVP Roadmap *(Phase 6+)* |
|---|---|---|---|
| **Public Site & Trust** | Responsive home, **Parcel** and **Food** service pages, service-area checker shell, verified policy templates only. Future services (**Grocery**, **Civil/Construction Supplies**, **Room Shifting**) clearly marked post-MVP / non-bookable. | Real Coimbatore/Tiruppur service zones, legally approved `/terms`, `/privacy`, `/cancellation-refund`, zero unverified metrics/testimonials. | Full service pages & booking flows for Grocery, Civil/Construction Supplies, and Room Shifting; localized Tamil support (if deferred). |
| **Service Booking Flows** | **Parcel** booking + **Food** self-service (restaurant listing, menu, **single-restaurant cart**, checkout, order tracking) backed by **seeded test restaurants & test orders** (`is_test_seed = true`). | **Parcel + Food** active with real FSSAI-verified onboarded restaurants (`is_test_seed = false` enforced strictly on public queries). **Excluded:** Grocery, Civil Supplies, Room Shifting. | **Grocery delivery**, **Civil/Construction Supplies** (quote/spec flow), and **Room Shifting** (survey/quote flow). |
| **Restaurant Portal & Ops Fulfilment** | Restaurant portal (`/vendor/*`: orders, accept/reject, `preparing`/`ready_for_pickup`, menu stock/hours) built & tested behind onboarding/feature flags; BzyBees ops controls confirmation, prep coordination, delivery, and audited manual exception handling. | Pilot activates restaurant portal for curated onboarded restaurants; ops retains manual exception overrides (`vendor_timeout`, `vendor_rejected`, technical issues) and dispatch control. | Self-serve public restaurant onboarding (`/vendor/apply`), multi-branch hierarchies, restaurant analytics & self-managed promos. |
| **Serviceability** | Configurable pincode/zone allowlists for test Coimbatore/Tiruppur data; normalized address + landmark storage. | Owner-confirmed Coimbatore/Tiruppur pincodes, Food delivery radius limits, and operating hours. | PostGIS polygon boundaries, dynamic zone surge/peak rules. |
| **Pricing & Payments** | Server-authoritative integer `paise` pricing engine with seeded test rate cards; sandbox or explicit offline/manual payment mode; immutable order price snapshots. | Finance-approved Parcel & Food rate cards, GST rules, cancellation/refund rules, and confirmed payment mode (COD/manual or Razorpay with KYC). | Automated partner/restaurant `settlements`, promo coupons/referrals, dynamic surge rules. |
| **Partner & Dispatch** | Partner application/KYC upload pipeline (MinIO/S3 private), `application_status` gating, ops manual assignment (`partner_assignments` separated from Food kitchen state), OTP POD. *(Partner accept/reject excluded until `BQ-07` is decided.)* | Verified delivery partners onboarded for pilot zones; ops manual dispatch & reassignment. | Partner job offer/acceptance (`BQ-07`), distance/reliability candidate ranking, live GPS map (if justified), partner earnings dashboard. |
| **Comms, Support & AI** | In-app & email notifications (Outbox + BullMQ + Mailpit), support tickets + scoped internal notes, `order_events` & `audit_logs`. | Real transactional email alerts, staffed support escalation, monitoring/alerting & runbooks. | SMS/WhatsApp (post-TRAI DLT), customer ratings/reviews (Phase 6), read-only AI copilot & guarded `ai_tool_runs` (Phase 7). |

---

## 2. Reconciled Delivery Phases & Readiness Gates

### Readiness Distinction
- **Development Readiness (Dev MVP):** Code, schemas, RBAC boundaries, decoupled Food/dispatch states, manual ops overrides, and E2E Playwright journeys pass using **seeded test restaurants and test orders** (`is_test_seed = true`). Zero dependency on live restaurant onboarding, payment gateway KYC, or final rate cards.
- **Pilot Launch Readiness:** Curated real restaurants onboarded (`is_test_seed = false`), FSSAI/DPDP baseline and pilot payment/cancellation SOPs signed off, confirmed pilot Coimbatore/Tiruppur pincodes/hours configured, and real ops staff monitoring live orders.
- **Public Launch Readiness:** Full Launch Acceptance Checklist (`docs/PRD.md` §22) passed—production payment/GST/refund policies live, security & WCAG 2.2 AA audits complete, backup/restore drill verified, and all unverified claims excluded.

### Phased Timeline

#### Phase 0 — Product Discovery & Architecture *(Completed / Under Review)*
- Audited greenfield repo, confirmed **Parcel + Food** MVP, locked **Development MVP → Controlled Pilot → Public Launch** strategy and ops-controlled Food fulfilment model, and recorded unresolved commercial/legal/operational questions (`BQ-04`–`BQ-21`).

#### Phase 1 — Design Foundation
- Follow binding project rules in [`AGENTS.md`](file:///home/aaditya/BzyBees/AGENTS.md) (preserved byte-for-byte).
- Produce `docs/DESIGN_SYSTEM.md` and wireframes/page specs for Public home, Parcel booking, Food restaurant listing/menu/single-restaurant cart/checkout, Order tracking, Gated Restaurant portal, Partner jobs, and Ops queue. *(Extra UI/3D libraries—`Watermelon UI`, `Motion Primitives`, `React Three Fiber`—are evaluated/added in Phase 3+ only when their immediate use is justified.)*

#### Phase 2 — Platform Foundation *(Milestone 1A + 1B — Proposed Next Step)*
- **Milestone 1A (Foundation):** Scaffold `pnpm` + `Turborepo` monorepo (`apps/web`, `apps/api`, `packages/contracts`, `packages/db`, `packages/ui`, `packages/config`, `infra/docker`), Docker Compose **MongoDB replica set only** (required for multi-document transactions), Mongoose collections (`users`, `sessions`, `roles`, `userRoles`, `auditLogs`, `idempotencyRecords`, `outboxEvents`), Express `/api/v1` modular REST API with Zod validation middleware (`ADR-03`), standard `{ data, meta }` / `{ error, meta }` envelopes, redacted Pino logging, `/health/live` + `/health/ready`, and minimal React + Vite shell (`/`, `/health`).
- **Milestone 1B (Auth, Sessions, RBAC & CI Hardening):** Basic email/password auth (`Argon2id`), HTTP-only server-managed revocable `sessions` stored in MongoDB, CSRF protection, explicit CORS allowlist (`ADR-04`), server-side RBAC middleware (`customer`, `vendor`, `partner`, `dispatcher`, `support`, `finance`, `admin`), minimal role-gated React + Vite web shells (`/auth/sign-in`, `/app`, `/vendor`, `/partner`, `/ops`), essential unit/integration/security tests, and GitHub Actions CI.
- *Explicitly deferred from Milestone 1:* Redis, MinIO, Mailpit, extensive Playwright/axe E2E suites, `Watermelon UI`/`Motion Primitives`/R3F, checkout, pricing, dispatch, partner accept/reject, payments, and Parcel/Food order workflows.

#### Phase 3 — Thin Vertical Slice: Parcel Delivery *(Development MVP Part 1)*
- Introduce Redis + BullMQ / Maps adapter as needed; implement Parcel end-to-end: Serviceability → Booking & server price snapshot → Test/offline payment mode → Ops manual dispatch → Partner status & OTP POD → Customer timeline → Support ticket → Audit log + E2E/concurrency/authz tests. *(Partner accept/reject excluded until `BQ-07` is decided.)*

#### Phase 4 — Food Delivery Vertical & Gated Restaurant Portal *(Development MVP Part 2)*
- Implement `vendors` (`isTestSeed`, `onboardingStatus`, `acceptingOrders`), `vendorUsers`, `catalogueItems`, `inventory`, `/ops/vendors`, customer Food browsing/single-restaurant cart/checkout, `/vendor/*` portal (gated behind onboarding/feature flags), decoupled kitchen & partner-assignment states, and audited `/ops/orders/:id/override-status` exception handling—validated with **seeded test restaurants/orders**.
- Introduce MinIO/S3 + Mailpit when building private partner KYC workflow and transactional Outbox + BullMQ email/in-app notifications.

#### Phase 5 — Controlled Pilot → Public Launch Hardening
- **Pilot Gate:** Resolve `BQ-05`–`BQ-21` for pilot scope; onboard curated pilot restaurants after initial development; disable test seeds on public endpoints; run live pilot in restricted zones with ops oversight.
- **Public Launch Gate:** Finalize online payments/Razorpay + signed webhooks (if selected), GST/FSSAI/DPDP compliance, security & WCAG 2.2 AA audits, backup/restore drill, runbooks (`docs/RUNBOOK.md`), and Launch Acceptance Checklist (`docs/PRD.md` §22).

#### Phase 6 — Post-MVP Roadmap Expansion
- Introduce **Grocery delivery**, **Civil and construction supplies**, and **Room shifting**; add PostGIS polygons, self-serve restaurant onboarding, automated settlements, partner job offer/acceptance (`BQ-07`), SMS/WhatsApp (post-TRAI DLT), and ratings/reviews.

#### Phase 7 — AI Copilot Rollout (Guarded & Human-Approved)
- Read-only service/FAQ assistant and support/ops summarizers with external RBAC/scope enforcement, `ai_tool_runs` approval gates, PII redaction, and prompt-injection/exfiltration evals.

---

## 3. Proposed First Implementation Milestone (Milestone 1A & 1B: Platform Foundation)

`[APPROVED DIRECTION — AWAITING FINAL REVIEW]` Milestone 1 builds only the smallest testable platform foundation:

### Milestone 1A — Workspace, Core DB, API & Web Shells
1. **Monorepo Setup:** Initialize `pnpm` + `Turborepo` (`apps/web`, `apps/api`, `packages/contracts`, `packages/db`, `packages/ui`, `packages/config`, `infra/docker`), preserving [`AGENTS.md`](file:///home/aaditya/BzyBees/AGENTS.md) byte-for-byte.
2. **MongoDB + Mongoose Core:** Docker Compose running MongoDB as a single-node replica set (required for multi-document transactions); Mongoose models for `users` (at least one of `email`/`phoneE164` required, enforced by Mongoose validator), `sessions`, `roles`, `userRoles`, `auditLogs`, `idempotencyRecords`, and `outboxEvents`.
3. **API Shell (`apps/api`):** Express `/api/v1` modular REST API with Zod validation middleware (`ADR-03`), standard `{ data, meta }` / `{ error, meta }` envelopes, redacted Pino logs (`requestId`), and `/api/v1/health/live` + `/api/v1/health/ready`.
4. **Web Shell (`apps/web`):** Minimal React + Vite + TypeScript + Tailwind v4 shell with `/` (zero unverified claims) and API health/connectivity verification.

### Milestone 1B — Authentication, Sessions, CSRF/CORS, RBAC & CI
1. **AuthN & Revocable Sessions (`ADR-04`):** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/csrf`, `GET /me` using `Argon2id` password hashing and HTTP-only cookie server-managed `sessions` (`revoked_at` on logout).
3. **CSRF, CORS & RBAC:** Explicit CORS allowlist (`credentials: true`), `Origin` + `X-CSRF-Token` validation on state-changing routes, login rate limiting, and server-side RBAC middleware across `customer`, `vendor`, `partner`, `dispatcher`, `support`, `finance`, and `admin`, plus minimal `/auth/sign-in` and role-gated placeholder routes (`/app`, `/vendor`, `/partner`, `/ops`).
3. **Essential Security Tests & GitHub Actions CI:** Unit tests (Zod schemas, envelopes, Argon2id, CSRF/RBAC middleware), Supertest integration tests against real MongoDB replica set (`/health/ready`, register/login/logout revocation, `400/422` validation, `401/403` RBAC, CSRF failure, rate limit), plus GitHub Actions CI running `lint`, `typecheck`, `test`, and `build`.

**Explicitly Out of Scope for Milestone 1:** Checkout, pricing, delivery dispatch, partner accept/reject, payment processing, Parcel/Food order workflows, Redis, MinIO, Mailpit, extensive E2E/a11y suites, and `Watermelon UI` / `Motion Primitives` / `React Three Fiber`.
*Stop after Milestone 1 review; do not implement until approved.*
