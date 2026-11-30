# BzyBees — System Architecture & Technical Blueprint

**Date:** 2026-11-30  
**Phase:** Phase 0 — Architecture & Foundation Blueprint  
**Status:** Core Foundation Decisions (`ADR-01`, `ADR-03`, `ADR-04`, MongoDB + Mongoose, Parcel + Food ops-led MVP) `[APPROVED]`; remaining ADRs `[RECOMMENDATION]` (no code written yet)

> **Stack change (2026-11-30):** Technology stack updated from Next.js + NestJS + PostgreSQL/Prisma to **React + Vite + Express + MongoDB/Mongoose** (MERN) to align with the development team's existing familiarity. All confirmed business requirements, security decisions (ADR-04), validation approach (ADR-03 — Zod), and product scope (Parcel + Food MVP) remain unchanged.

---

## 1. Architectural Philosophy & Key ADRs

Following [`architecture-review`](file:///home/aaditya/BzyBees/.agents/skills/architecture-review/SKILL.md) and [`docs/PRD.md`](file:///home/aaditya/BzyBees/docs/PRD.md) §9–10, BzyBees will be built as a **TypeScript monorepo containing a React + Vite frontend application and an Express modular REST API** backed by **MongoDB** (via Mongoose).

### Consequential Architecture Decisions (ADRs)

| ADR | Decision | Rationale | Trade-Off / Reversibility | Status |
|---|---|---|---|---|
| **ADR-01: Modular Monolith Backend (Express)** | Single deployable Express + Node.js backend organized into strict domain router modules instead of microservices. | Eliminates distributed transactions, network hops, and multi-service DevOps overhead for a small founding team; team is already fluent in Express and Node.js. Keeps order/session/assignment logic co-located. | Modules communicate via typed internal service interfaces and an outbox, allowing later extraction of high-load modules (e.g., dispatch or notifications) if scale warrants. | **`[APPROVED]`** |
| **ADR-02: Single Web App (`apps/web`) vs. Separate Ops App** | Use one React + Vite application (`apps/web`) with separate route groups `public`, `customer`, `vendor`, `partner`, and `ops` (enforced by React Router + server-side RBAC), rather than maintaining separate frontend deployments. | Shares design system, auth utilities, Zod schemas, and CI build pipeline; fastest path for MVP. Strict API-level RBAC prevents privilege escalation across portals. | Ops/Admin routes add minor route definitions; can be split into `apps/ops` later if internal admin needs VPN/IP allowlisting or independent release cadence. | `[RECOMMENDATION]` |
| **ADR-07: Single-Restaurant Cart & Gated Restaurant Portal** | Restrict Food MVP orders to a **single-restaurant cart**, separate `vendors.isTestSeed` / `onboardingStatus` flags, and gate partner-dependent restaurant portal actions behind onboarding/feature flags. | Avoids multi-restaurant split prep/dispatch complexity in MVP, supports ops-controlled confirmation/prep/delivery with seeded test data in Development MVP, and guarantees test restaurants/orders never leak into public listings. | Multi-restaurant carts and self-serve restaurant sign-up/payouts remain cleanly extensible in Phase 6+. | `[RECOMMENDATION]` |
| **ADR-03: Unified Validation with Zod** | Use **Zod** across both `apps/web` (React Hook Form) and `apps/api` (Express middleware using `zod-middleware` or custom `validateBody`/`validateQuery` helpers from `packages/contracts`). | Eliminates schema drift between frontend forms, backend request validation, and `packages/contracts`; enables discriminated unions for service-specific `serviceDetails` payloads. Single source of truth without framework lock-in. | No framework-generated OpenAPI (unlike `nestjs-zod`); OpenAPI spec must be maintained separately or generated via `zod-to-json-schema`. | **`[APPROVED]`** |
| **ADR-04: Auth Strategy (HTTP-Only Server Sessions + CSRF + CORS + RBAC)** | Use **HTTP-only, Secure, SameSite=Lax cookies** backed by server-managed revocable session records in MongoDB (`sessions` collection), paired with double-submit/`Origin` CSRF protection, explicit CORS origin allowlist, and server-side RBAC. | Prevents XSS token theft from `localStorage` across customer, vendor, partner, and ops portals; supports immediate session revocation on logout, role change, or suspension without requiring Redis in Milestone 1. | Requires explicit CORS origin allowlist and CSRF protection; mobile native clients in future phases can add Bearer token issuance against the same Auth service. | **`[APPROVED]`** |
| **ADR-05: MVP Serviceability via Zone/Pincode Rules** | Start MVP serviceability with validated **city + pincode/zone allowlists** in MongoDB rather than GeoJSON polygon geometry. | Avoids complex geospatial query overhead and polygon authoring while Coimbatore/Tiruppur service areas are still being defined. Schema reserves a `boundaryGeoJSON` field and MongoDB geospatial index migration path for Phase 6. | Less granular than street polygons; acceptable for MVP controlled-pilot scale. | `[RECOMMENDATION]` |
| **ADR-06: UI Component Strategy** | Base accessible primitives on **Radix UI / shadcn/ui** + **Tailwind CSS v4**; defer **Watermelon UI** blocks, **Motion Primitives**, **Haikei SVGs**, and **React Three Fiber** until Phase 1/Milestone 2+ compatibility & bundle-size checks justify them. | Guarantees WCAG 2.2 AA compliance (focus traps, ARIA, keyboard nav) while keeping Milestone 1 free of unvetted registry dependencies or heavy 3D bundles. | Visual polish expands incrementally after Milestone 1 foundation passes. | `[RECOMMENDATION]` |

---

## 2. Recommended Technology Stack

| Layer | Technology | Why It Is Appropriate for BzyBees |
|---|---|---|
| **Monorepo Tooling** | `pnpm` workspaces + `Turborepo` | Fast deterministic installs, strict dependency hoisting boundaries, and cached lint/typecheck/test/build pipelines. |
| **Frontend Web** | React + Vite + TypeScript (strict) | Team is already fluent in React; Vite provides fast HMR and optimized production builds; CSR is sufficient for authenticated booking/ops portals. Public pages use meta tags + a minimal server-rendered shell for SEO (can add SSR/Vite SSR or a small prerender pass later if needed). |
| **Styling & Motion** | Tailwind CSS v4 + Radix/shadcn + Motion Primitives + Haikei SVGs | Rapid token-driven UI; Radix provides accessible primitives; Motion Primitives respects `prefers-reduced-motion`; Haikei delivers lightweight decorative SVGs. |
| **3D (Restrained)** | React Three Fiber / Three.js (lazy-loaded) | Restricted to 1–2 hero/concept visuals only, dynamically imported, paused offscreen, with static image fallback on reduced-motion / low-power devices. |
| **Forms & Client State** | React Hook Form + Zod + TanStack Query | Shared Zod validation with API; TanStack Query manages order timelines, ops queues, polling/refetching, and optimistic/error states cleanly. |
| **Backend API** | Node.js + Express + TypeScript (strict) | Team is already fluent in Express; lightweight and flexible; structured with domain-scoped router modules, middleware chains for validation/auth/RBAC, and consistent `/api/v1` envelope helpers. |
| **Database & ODM** | MongoDB + Mongoose + TypeScript | Document model suits variable `serviceDetails` payloads per service type; Mongoose provides schema-level validation, middleware hooks, and typed queries; transactions supported via MongoDB multi-document transactions (requires replica set). |
| **Queues & Caching** | Redis + BullMQ + Transactional Outbox *(Milestone 2+)* | Introduced when notifications, quote expiry timers, and webhook queues require background workers; Milestone 1 uses MongoDB directly. |
| **Object Storage** | S3-compatible private storage (AWS S3 / Cloudflare R2) *(Milestone 3+)* | Secure private storage for partner KYC docs and delivery proof photos accessed via short-lived signed URLs; deferred until partner document uploads are built. |
| **Testing & QA** | Vitest (unit/integration), Supertest (API contract/authz), Playwright (E2E + a11y) | Covers price/state logic, real DB concurrency, 401/403/404/409 authz matrices, and real mobile (`320px`) + desktop browser journeys. |
| **Observability** | Pino structured JSON logs + OpenTelemetry SDK + Sentry | Request/trace correlation across web → API → DB/queue, PII redaction, and real-time error alerting. |

---

## 3. Proposed Monorepo Structure

```text
bzybees/
├── AGENTS.md                        # Binding engineering & AI agent rules (kept intact)
├── README.md
├── package.json                     # pnpm workspace scripts (lint, typecheck, test, build)
├── pnpm-workspace.yaml
├── turbo.json
├── docs/
│   ├── PRD.md
│   ├── CURRENT_STATE_AUDIT.md
│   ├── REQUIREMENTS_GAP_MATRIX.md
│   ├── OPEN_BUSINESS_QUESTIONS.md
│   ├── TECHNICAL_RISK_REGISTER.md
│   ├── ARCHITECTURE.md
│   ├── ROADMAP.md
│   ├── DESIGN_SYSTEM.md             # Phase 1 deliverable
│   ├── RUNBOOK.md                   # Phase 2/5 deliverable
│   └── decisions/                   # Individual ADRs as decisions lock
├── apps/
│   ├── web/                         # React + Vite (Public, Customer, Vendor, Partner, Ops UI)
│   │   └── src/
│   │       ├── pages/
│   │       │   ├── public/          # /, /services/*, /how-it-works, /service-areas, /partner, legal pages
│   │       │   ├── auth/            # /auth/sign-in, /auth/sign-up, /auth/forgot-password
│   │       │   ├── app/             # /app/* (dashboard, book/:service, food browse/cart/checkout, orders, addresses, support)
│   │       │   ├── vendor/          # /vendor/* (gated restaurant portal: orders, menu availability, hours)
│   │       │   ├── partner/         # /partner/onboarding, dashboard, jobs, documents, profile
│   │       │   └── ops/             # /ops/* (orders, dispatch, vendors, partners, service-areas, pricing, refunds, audit)
│   │       ├── components/          # Shared UI primitives (Radix/shadcn-based)
│   │       ├── hooks/               # TanStack Query hooks, auth session hook
│   │       ├── lib/                 # API client, envelope helpers, route guards
│   │       └── router.tsx           # React Router v6+ route definitions with RBAC guards
│   └── api/                         # Node.js + Express Modular REST API (/api/v1)
│       └── src/
│           ├── server.ts            # Express app factory (middleware chain, router mounts)
│           ├── common/              # Envelope helpers, error handler, requestId middleware, logger, CSRF/CORS
│           └── modules/
│               ├── identity/        # AuthN, sessions, RBAC roles, user profiles
│               ├── addresses/       # Customer address book & normalized coordinates
│               ├── catalogue/       # Service types, Coimbatore/Tiruppur serviceability
│               ├── vendors/         # Restaurant profiles, menus/inventory, store-scoped portal actions (gated)
│               ├── pricing/         # Quote calculation, pricing rules, server-authoritative snapshots
│               ├── orders/          # Order creation, single-restaurant cart checks, per-service state machines, orderEvents
│               ├── partners/        # Onboarding applications, private S3 doc review, availability
│               ├── dispatch/        # Manual assignment (MVP; partner accept/reject deferred pending BQ-07)
│               ├── payments/        # Payment intents, signed webhooks, refunds, ledgerEntries
│               ├── notifications/   # Outbox consumer, BullMQ workers, email/SMS/in-app adapters
│               ├── support/         # Tickets, internal vs customer messages
│               ├── audit/           # Append-only auditLogs & reporting exports
│               └── ai/              # Phase 7 only: policy gateway, read-only tools, approval queue
├── packages/
│   ├── contracts/                   # Shared Zod schemas, state-transition maps, error codes, API types
│   ├── db/                          # Mongoose models, seed fixtures, DB test helpers, connection factory
│   ├── ui/                          # Design tokens, Tailwind preset, accessible Radix-based components
│   └── config/                      # Shared ESLint, TypeScript (tsconfig.base.json), Vitest configs
├── infra/
│   ├── docker/                      # Local Docker Compose (MongoDB in Milestone 1; Redis/MinIO/Mailpit added when needed)
│   └── github/                      # CI workflows (lint, typecheck, test, contract diff, secret/dep scan)
├── tests/
│   ├── e2e/                         # Playwright desktop + mobile (320px) + reduced-motion + a11y tests
│   ├── contract/                    # API envelope & schema boundary tests
│   └── security/                    # AuthZ matrix, webhook replay, concurrency race tests
└── .agents/skills/                  # Antigravity project skills
```

---

## 4. Core Domain & Cross-Cutting Technical Reviews

### 4.1 Authentication & Session Security (`ADR-04` Approved)
- **Identity Model:** Milestone 1 implements basic Email + Password (`Argon2id` hashing) authentication. Phone (`phoneE164`) + OTP is added later once provider/DLT rules are confirmed. Enforce at the application layer that at least one of `email` or `phoneE164` is non-null on the `users` document (Mongoose custom validator).
- **Sessions:** Issue **HTTP-only, `Secure` (in HTTPS environments), `SameSite=Lax` cookies** backed by server-managed revocable session records in MongoDB (`sessions` collection storing hashed tokens, expiry, and `revokedAt`).
- **CSRF & CORS:** Enforce an explicit CORS origin allowlist (`credentials: true`, never wildcard) and verify both `Origin`/`Referer` and double-submit `X-CSRF-Token` headers on all state-changing routes.
- **Brute-Force & Abuse Controls:** Rate-limit login/register/CSRF endpoints (using an in-process/Postgres limiter in Milestone 1, upgraded to Redis sliding-window when Redis is added in later milestones).

### 4.2 Authorization (RBAC & Resource-Level Ownership)
- **Dual-Layer Enforcement:**
  1. **Route/Role Guard:** Express middleware declares required roles (`customer`, `vendor`, `partner`, `dispatcher`, `support`, `finance`, `admin`). Default deny if no policy is declared.
  2. **Resource Ownership / Scope Guard (IDOR prevention):** Inside the domain service, queries filter by `customerId = currentUser.id` (for customers), `vendorId IN currentVendorUser.vendorIds` via `vendorUsers` (for restaurants), `partnerId = currentPartner.id` (for partners), or explicit internal role scope (for ops/support/admin).
- **Strict Portal Separation & Gating:**
  - **Customer:** Reads only `status = 'active'` and (outside dev) `is_test_seed = false` restaurants; can mutate only own orders/addresses/tickets; cannot modify prices, vendor states, or assignments.
  - **Restaurant (`vendor`):** Gated by onboarding/feature flags; accesses only orders matching their `vendor_id` and permitted kitchen/menu actions; cannot see unrelated customer history, other restaurants' orders, or delivery-partner assignment/payout controls.
  - **Delivery Partner (`partner`):** Accesses only assigned jobs for approved, non-expired `partner_profiles`; cannot alter order items, pricing, or restaurant state.
  - **Admin / Operations (`dispatcher`, `support`, `finance`, `admin`):** Controls restaurant confirmation coordination, partner dispatch, and audited manual exception overrides (`vendor_timeout`, `vendor_rejected`, technical failures).
- **Internal Notes Isolation:** `support_messages.visibility = 'internal'` must be filtered at the SQL/repository layer for customer and restaurant API responses—never merely hidden in the UI.
- **Public Tracking Token (if enabled):** `GET /public/orders/track/:trackingToken` must use ≥128-bit cryptographic tokens and return only sanitized milestone status + city/locality (no full addresses, phone numbers, or invoices).

### 4.3 Order Lifecycle, State Machine & Concurrency Controls
- **Decoupled Food Order States vs. Partner Assignment States (`[RECOMMENDATION]`):**
  - **Parcel (MVP):** `draft → awaiting_payment (if online) → confirmed → assigned → partner_accepted → picked_up → delivered` (+ `cancelled`, `assignment_failed`, `delivery_failed`, `disputed`, `refund_pending`, `refunded`).
  - **Food (MVP):** `draft → awaiting_payment (if online) → placed → vendor_accepted → preparing → ready_for_pickup → picked_up → delivered` (+ `vendor_rejected`, `vendor_timeout`, `cancelled`, `delivery_failed`, `disputed`, `refund_pending`, `refunded`).
  - **Delivery-Partner Assignment (`partner_assignments.status`):** Tracked separately (`assigned → partner_accepted → arrived_at_pickup → picked_up → delivered`, plus `reassigned` / `failed`) so operations can coordinate partner dispatch concurrently with kitchen preparation. **Partner job accept/reject endpoints remain out of the implemented MVP until `BQ-07` is decided.**
  - **Admin / Ops Manual Exception Handling:** Authorized ops/admin endpoints allow explicit recovery transitions for `vendor_timeout`, `vendor_rejected`, and technical issues; every intervention requires a reason code and atomically writes to both `order_events` and `audit_logs`.
  - **Single-Restaurant Cart Rule:** Food order creation validates that all `order_items` belong to a single `vendor_id`, rejecting cross-restaurant carts with `422`.
  - **Quote-based (`civil_materials`, `room_shifting` — Future Roadmap Phase 6+):** `draft → quote_requested → quoted → (accepted → awaiting_payment/confirmed ...)` or `expired` / `rejected`.
- **Schema Integrity Fixes Required Over PRD §11:**
  - Add `serviceAreaId`, `vendorId` (for Food), and direct monetary snapshot fields (`subtotalMinor`, `feesMinor`, `taxMinor`, `discountMinor`, `totalMinor`, `priceBreakdownSnapshot` as embedded object) on `orders` so instant orders do not rely on a nullable `quoteId` for financial truth.
  - Add `vendorUsers` join collection plus `vendors.onboardingStatus`, `vendors.isTestSeed`, and `vendors.acceptingOrders` so seeded test restaurants are strictly excluded from public pilot/production queries and restaurant portal access is gated until onboarding.
  - Add `pricingRules` and `cancellationPolicies` collections to back `/ops/pricing-rules` and server-side cancellation fee math.
  - Add `partnerServiceAreas` and `partnerServiceCapabilities` embedded arrays for deterministic FR-07 candidate filtering.
- **Race Protection:**
  - **Assignment:** `partnerAssignments` uses a unique sparse index ensuring only one active (`offered`, `accepted`, `in_progress`) assignment per `orderId`, inside a MongoDB multi-document transaction locking the `orders` document via `findOneAndUpdate` with `{$set: { status: 'assigned' }}` guarded by a status precondition.
  - **Idempotency:** All retryable mutations (`POST /orders`, `POST /quotes/:id/accept`, `POST /payments/intent`, `POST /payments/:id/refund-request`) require an `Idempotency-Key` header verified against `idempotencyRecords(scope, idempotencyKey)` with `requestHash` conflict detection (`409` if key reused with different payload).
  - **Auditability:** Every status change atomically writes an append-only document to `orderEvents` and an event to `outboxEvents` in the same multi-document transaction (requires MongoDB replica set for transaction support).

### 4.4 Delivery-Partner Workflows & Private Document Security
- **Status Separation:** `application_status` (`not_submitted`, `pending_review`, `approved`, `rejected`, `suspended`) is strictly decoupled from `availability_status` (`offline`, `online`, `busy`). Dispatch candidate queries require `application_status = 'approved'` **and** zero expired mandatory documents.
- **Document Upload Pipeline:**
  1. Partner requests upload slot (`POST /partner/documents/upload-url`) with declared MIME type (`image/jpeg`, `image/png`, `application/pdf`) and size limit (e.g., ≤5 MB).
  2. API returns a short-lived pre-signed S3 `PUT` URL scoped to a server-generated `object_key` (`partners/{partnerId}/docs/{uuid}`).
  3. Partner commits metadata (`POST /partner/documents`); backend verifies object existence/size/magic-bytes (and malware scan hook before production) and sets status `pending_review`.
  4. Ops reviewer views document via a short-lived signed `GET` URL (`60–120s`), and every view/approval/rejection writes to `audit_logs`.
- **Proof of Delivery (POD):** Default to hashed recipient OTP (`recipient_otp_hash`) verified server-side on `delivered` transition; optional photo POD uses the same private S3 pipeline with explicit retention policy.

### 4.5 Payment Security, Refunds & Financial Integrity
- **Integer Minor Units Only:** Store all monetary amounts as **integer** fields in **paise** (`INR`, e.g., ₹100.00 = `10000`), never `float`/`Number` with decimals. Mongoose schema type `Number` with `validate: Number.isInteger`; check constraints enforced at application layer.
- **Server-Authoritative Pricing:** Client sends only service inputs, addresses, and coupon/quote IDs; API calculates totals from `pricing_rules` or accepted `quotes`.
- **Webhook Pipeline:**
  1. `POST /webhooks/payments/:provider` reads raw body, verifies provider HMAC signature (`X-Razorpay-Signature` or equivalent) using constant-time comparison, and rejects invalid signatures (`401`).
  2. Extracts `provider_event_id` and inserts into `payment_events` (`ON CONFLICT DO NOTHING` on unique `provider_event_id`).
  3. Enqueues BullMQ job (or processes idempotently inside transaction) updating `payments`, `orders.payment_status`, and append-only `ledger_entries`.
- **Refund Controls:** Refunds follow `requested → approved → processing → succeeded | failed | rejected`. Only `finance`/`admin` roles can approve refunds; AI or support agents can only create `requested` drafts.

### 4.6 Privacy, Data Protection & Observability
- **PII Redaction:** Structured Pino logger strips `password`, `otp`, `authorization`, `cookie`, raw `phone_e164` / `email` where unnecessary, and full addresses from application logs. Every request receives a correlation `requestId` and `traceId`.
- **Append-Only Trails:** `order_events`, `ledger_entries`, and `audit_logs` have no update/delete APIs and restrict DB role permissions where supported.
- **DPDP Act Readiness (India):** Separate marketing consent (`marketing_consent_at`) from service fulfilment; define retention schedules for KYC docs, POD photos, and AI chat logs (`ai_sessions.expires_at`); support account deactivation/anonymization workflows without corrupting statutory financial ledgers.

### 4.7 AI Safeguards (Deferred to Phase 7)
Per [`ai-guardrails`](file:///home/aaditya/BzyBees/.agents/skills/ai-guardrails/SKILL.md) and `docs/PRD.md` §13:
- **Zero Autonomous Writes:** MVP ships **without** AI endpoints active. When enabled later, AI starts read-only (FAQ/service-discovery helper, support reply draft, ops order summary).
- **Policy Enforcement Outside the Model:** User identity, RBAC role, and `customerId` / `orderId` ownership are resolved by Express auth middleware *before* invoking any tool. The LLM never receives raw DB queries, shell, filesystem, or cross-customer search access.
- **Prompt Injection Defense:** User inputs, order `special_instructions`, support bodies, and retrieved documents are wrapped as untrusted data blocks separate from system instructions. Tool outputs and arguments are strictly Zod-validated.
- **Human Approval Gate:** Sensitive operations (refunds, pricing overrides, partner approvals, order cancellations, dispatch assignments, external messages) produce a `pending_approval` record in `ai_tool_runs` requiring explicit authorized human click/approval (`POST /ai/tool-runs/:id/approve`).
- **Budget & Eval Gate:** Per-user token/rate limits, request timeouts, redacted `ai_messages`, and a mandatory red-team evaluation suite (injection, exfiltration, privilege escalation) before enabling in production.

### 4.8 Testing Strategy & Deployment Pipeline
- **Test Pyramid:**
  - **Unit (Vitest):** Pricing engine, GST/fee math, state-machine guards, Zod schemas, quote expiry.
  - **Integration (Vitest + Testcontainers / Docker MongoDB):** Mongoose transactions, concurrency, webhook deduplication, transactional outbox, S3 mock (MinIO).
  - **API Contract & Security (Supertest):** OpenAPI schema alignment, 401/403/404/409 authz matrix across all roles, rate-limit behavior, idempotency replay.
  - **E2E & Accessibility (Playwright):** Desktop (`1440px`) + mobile (`320px`, `375px`), keyboard-only booking, `prefers-reduced-motion`, axe-core WCAG 2.2 AA scans, error/retry states.
- **Environments & CI/CD:**
  - `Local` (Docker Compose: MongoDB, Redis, MinIO, Mailpit) → `CI` (GitHub Actions: lint, typecheck, unit/integration/contract tests, Vite/Express build, `pnpm audit`, secret scan) → `Staging` (auto-deploy on `main` + Playwright smoke suite) → `Production` (manual human approval gate, backward-compatible schema migrations via migration scripts, pre-migration verified backup, post-deploy health/canary check).

---

## 5. External Services & Accounts Inventory

`[VERIFIED FACT]` None of these accounts or credentials exist in the workspace yet. **Milestone 1 (Platform Foundation) requires zero paid external services, real credentials, or public deployments** (running locally with Docker MongoDB and GitHub Actions CI only). External services are introduced only in later milestones/phases as indicated below:

| Category | Candidate Providers | Account / Credential / Regulatory Prerequisites | Paid Plan / Billing Trigger | Phase Needed |
|---|---|---|---|---|
| **Web Hosting / CDN** | Vercel / Render / Railway (static React build + Express API) | Organization account, custom domain DNS, environment secrets | Free/Hobby for staging preview; Pro/Team for commercial launch | **Phase 2+ / Staging** *(not Milestone 1)* |
| **API & MongoDB Hosting** | MongoDB Atlas / Render / Railway / Fly.io / AWS | Cloud account, VPC/private networking, automated daily backups | Paid managed DB tiers for Staging/Production | **Phase 2+ / Pilot (Phase 5)** *(local Docker MongoDB in Milestone 1)* |
| **Private Object Storage** | Cloudflare R2 or AWS S3 | Bucket with public access blocked, IAM least-privilege keys, CORS policy | Pay-as-you-go | **Phase 4 / Pilot (Phase 5)** *(MinIO added only when KYC upload is built)* |
| **Maps, Geocoding & Distance** | Google Maps Platform or Mapbox | Billing account, API keys split by HTTP referrer (client) & IP/server-only (backend), quota alerts | Billing card required; per-request cost at scale | **Phase 3 (Parcel) / Pilot (Phase 5)** |
| **Payments (India)** | Razorpay (or Cashfree / PayU) | Indian business entity, PAN, GSTIN, current bank account, RBI Payment Aggregator KYC, webhook secret | Per-transaction MDR fee | **Phase 4 / Pilot (Phase 5)** *(only if online pay confirmed in `BQ-12`)* |
| **Transactional Email** | Resend / Postmark / AWS SES | Domain DNS verification (SPF, DKIM, DMARC) | Free tier for low volume; paid at scale | **Phase 4 / Pilot (Phase 5)** *(Mailpit added only when notifications are built)* |
| **SMS & WhatsApp (India)** | MSG91 / Gupshup / Twilio + **TRAI DLT** | **Mandatory TRAI DLT Entity + Header + Template registration** for India SMS; Meta WhatsApp Business verification | Paid per-SMS / per-conversation credits + DLT fee | **Phase 6 (Post-MVP)** *(or Pilot only if Phone OTP required)* |
| **Error Monitoring & Telemetry** | Sentry + OpenTelemetry collector (Grafana Cloud / Axiom) | Org account, DSN keys (server & client), PII scrubbing rules | Free/Developer tier initially; paid at volume | **Staging / Pilot (Phase 5)** *(structured Pino logs in Milestone 1)* |
| **Product Analytics** | PostHog (self-hosted or cloud) or Plausible | Privacy/cookie consent alignment, PII-free event schema | Free tier initially; paid at volume | **Phase 3–5** |
| **AI Model Provider** | Google Gemini API / OpenAI / Anthropic | API key, data-retention / zero-training enterprise terms review, monthly spend cap | Pay-per-token (strict rate/budget limits required) | **Phase 7 (AI Rollout)** |
