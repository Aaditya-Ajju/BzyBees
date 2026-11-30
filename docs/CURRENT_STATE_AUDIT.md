# BzyBees — Current State Audit

**Date:** 2026-11-30  
**Phase:** Phase 0 — Product Discovery & Architecture  
**Status:** Draft for owner review and approval  

---

## 1. Evidence Legend

Throughout this document and the accompanying Phase 0 deliverables, statements are explicitly tagged so verified facts are never confused with projections or unapproved business policies:

- **`[VERIFIED FACT]`** — Directly observed in the repository files (`AGENTS.md`, `README.md`, `docs/PRD.md`, `.agents/skills/*/SKILL.md`) or git/filesystem state during this audit.
- **`[ASSUMPTION]`** — Working inference required for planning where business policy or external evidence is currently absent; must be validated before implementation.
- **`[RECOMMENDATION]`** — Engineering or product proposal from the founding team for owner consideration.
- **`[DECISION AWAITING APPROVAL]`** — Policy, scope, vendor, or architectural choice that requires explicit business owner sign-off before execution.

---

## 2. Repository & Workspace Baseline

`[VERIFIED FACT]` Inspection of `/home/aaditya/BzyBees` confirms this is a **greenfield workspace** with no application source code, package manifests, database migrations, infrastructure configuration, or automated tests.

| Artifact / Path | Observed State | Notes |
|---|---|---|
| Git repository (`.git`) | Initialized on branch `main`, **0 commits** | All existing files are untracked. |
| [`AGENTS.md`](file:///home/aaditya/BzyBees/AGENTS.md) | Populated (60 lines) | Contains BzyBees project rules (Parcel + Food MVP scope, security, workflow, quality gates); currently wrapped in a `cat > AGENTS.md <<'EOF'` shell snippet. Kept intact. |
| [`README.md`](file:///home/aaditya/BzyBees/README.md) | 16 lines | Describes the starter pack and Phase 0 discovery instructions. |
| [`docs/PRD.md`](file:///home/aaditya/BzyBees/docs/PRD.md) | 1,180 lines (Version 0.1, Updated Draft) | Target-state blueprint updated for Parcel + Food MVP, ops-led Food fulfilment, and gated restaurant portal; explicitly states it is not proof of current implementation. |
| `.agents/skills/*/SKILL.md` | **9 skill files** present | `product-discovery`, `architecture-review`, `backend-security`, `database-integrity`, `ai-guardrails`, `design-director`, `frontend-quality`, `e2e-qa-debugging`, `release-devops`. |
| Application code (`apps/`, `packages/`, `src/`) | **Absent** | No frontend, backend, shared contracts, or UI package exists. |
| Package & build config (`package.json`, `tsconfig.json`, lockfiles) | **Absent** | No dependencies installed; no build or lint tooling configured. |
| Database / infra (`prisma/`, `migrations/`, `Dockerfile`, `.github/`) | **Absent** | No database schema, migrations, containers, or CI workflows exist. |
| Test suites (`tests/`, Playwright, unit/integration) | **Absent** | Zero tests exist or have been run. |

`[VERIFIED FACT]` `docs/PRD.md` (§24, line 1130) references an external public website at `https://bzybees-app.vercel.app/`, and `docs/PRD.md` §2 records observations attributed to that public site. Because no source code for that site exists in this workspace, its implementation details, hosting ownership, and analytics/backend backing are **unverified** from this repository.

---

## 3. Summary of Product Vision, Personas, Services, and Proposed MVP

The following summary reflects what is proposed in [`docs/PRD.md`](file:///home/aaditya/BzyBees/docs/PRD.md); operational details remain subject to owner validation.

### 3.1 Product Vision & Market
- `[VERIFIED FACT]` **Target launch market:** Coimbatore and Tiruppur, Tamil Nadu, India (`docs/PRD.md` header, §2, §3).
- `[VERIFIED FACT]` **Vision & Positioning:** Evolve BzyBees from a marketing presence into a dependable, transparent local multi-service fulfilment platform connecting customers with merchants, service providers, and delivery partners across two connected surfaces:
  1. **Public acquisition website:** service explanation, service-area checker, trust proof (verified only), and conversion into booking or partner onboarding.
  2. **Operational application:** authenticated customer, delivery partner, gated restaurant partner (onboarded after initial development), and internal operations/admin workflows backed by auditable APIs.
- `[VERIFIED FACT]` **Proposed North-Star Metric:** Successfully completed, non-refunded orders per active customer per month, guarded by on-time completion, cancellation rate, complaints, and contribution margin (`docs/PRD.md` §1).

### 3.2 User Personas & Roles (`docs/PRD.md` §4)
1. **Customer:** Discovers services, checks serviceability, browses restaurants/menus (single-restaurant cart for Food), views transparent pricing, books services, tracks order status, and raises support issues.
2. **Delivery Partner:** Applies and submits verification documents, manages availability, receives/executes jobs, captures proof of delivery (POD), and views earnings.
3. **Restaurant Partner / Merchant (Food MVP; Grocery/Materials Post-MVP):** Onboarded after initial development; manages store availability, menu/item stock toggles, incoming order acceptance, and preparation statuses (`vendor_users` scoped). Partner-dependent portal features remain gated until onboarding, while BzyBees operations controls confirmation, prep coordination, delivery, and manual exception handling.
4. **Operations Dispatcher:** Monitors live order queue and SLA risks, coordinates restaurant confirmation/prep, handles exceptions (timeout, rejection, technical issues) with audit logs, and assigns/reassigns qualified partners.
5. **Customer-Support Agent:** Views scoped customer/order details, handles tickets, communicates with customers, and triggers approved escalations/refund requests.
6. **Finance / Admin:** Configures pricing rules, reconciles payments, approves refunds, manages settlements/invoices, and exports reports.
7. **Platform Administrator:** Manages RBAC permissions, service configurations, service areas, feature flags, vendor onboarding gating, and security/audit logs.

### 3.3 Service Categories (`docs/PRD.md` §1, §7 FR-03)
1. **Parcel (MVP):** Point-to-point package delivery (sender/recipient contacts, size/weight band, fragile flags, prohibited-items confirmation).
2. **Food (MVP):** Customer self-service restaurant listing, menu browsing, single-restaurant cart, checkout, and order tracking, fulfilled via operations-controlled confirmation, prep coordination, and delivery.
3. **Groceries (Post-MVP):** Deferred to future roadmap (Phase 6+).
4. **Civil Materials (Post-MVP):** Deferred to future roadmap (Phase 6+).
5. **Room Shifting (Post-MVP):** Deferred to future roadmap (Phase 6+).

### 3.4 Confirmed MVP Scope (`docs/PRD.md` §5 & Owner Decisions)
`[VERIFIED FACT]` Following confirmed product decisions, the MVP scope and rollout model are:
- **Launch Progression:** **Development MVP** (using seeded test restaurants and test orders, never exposed as real public listings) → **Controlled Pilot** (curated restaurants onboarded after initial development) → **Public Launch**.
- Responsive public website and service pages (Parcel & Food active; Grocery, Civil/Construction Supplies, and Room Shifting deferred post-MVP).
- Customer registration/login, profile, and address book.
- Service-specific flows for **Parcel Delivery** and **Food Delivery** (customer self-service restaurant listing, menu, single-restaurant cart, checkout, and order tracking).
- **Operations-led Food fulfilment:** BzyBees operations controls restaurant confirmation, preparation coordination, and delivery, with audited admin/manual exception handling for restaurant timeout, rejection, and technical issues.
- **Gated Restaurant Portal:** Built as part of the intended product (`vendor` role / `/vendor/*`), with partner-dependent features gated until restaurant partners are onboarded after initial development.
- Operations admin order queue, `/ops/vendors` management, and **manual partner assignment** (with Food kitchen/order states decoupled from `partner_assignments`).
- Partner application, private document review, and activation gating.
- Online payment integration **only after** merchant account and refund policies are confirmed; otherwise an explicitly configured offline/manual payment mode.
- Outbox-backed notifications (in-app and email initially), support ticket creation, audit logs, CI, automated tests, staging, and backups.
- **Explicit MVP Non-Goals:** Grocery/Civil/Room Shifting workflows, multi-restaurant carts in a single Food order, exposing seeded test data publicly, autonomous AI actions, microservices, native mobile apps, fake live GPS tracking, unverified claims/testimonials, and pervasive 3D scenes.

---

## 4. Internal Contradictions & Documentation Gaps Found

During the audit of [`AGENTS.md`](file:///home/aaditya/BzyBees/AGENTS.md), [`README.md`](file:///home/aaditya/BzyBees/README.md), and [`docs/PRD.md`](file:///home/aaditya/BzyBees/docs/PRD.md), the following concrete gaps and contradictions were identified:

1. **`AGENTS.md` formatting note (`[VERIFIED FACT]`):** [`AGENTS.md`](file:///home/aaditya/BzyBees/AGENTS.md) contains the project-wide engineering, security, and MVP rules (`Parcel + Food`), wrapped inside a `cat > AGENTS.md <<'EOF'` shell command block (and refers to MVP as "provisional"). Preserved byte-for-byte unless owner asks to clean up the wrapper.
2. **Greenfield workspace vs. existing-repo assumptions (`[VERIFIED FACT]`):** `docs/PRD.md` §19, §20 ("Existing source code quality"), and §23 assume an existing codebase is being audited and migrated, whereas the workspace contains zero source code and `bzybees-app.vercel.app` source is not present here (`BQ-04`).
3. **All 5 services in public navigation vs. confirmed Parcel + Food MVP (`[VERIFIED FACT]`):** `docs/PRD.md` §6 lists routes for all 5 services and §8 specifies a 5-card service selector on the homepage, whereas the confirmed MVP includes **Parcel Delivery + Food Delivery** only (with Grocery, Civil Materials, and Room Shifting deferred post-MVP). *Action:* Keep post-MVP services non-bookable (coming-soon/waitlist only) in MVP to satisfy FR-01 without misleading users.
4. **Resolved contradictions from Phase 0 reconciliation (`[VERIFIED FACT]`):** Stale `/services/food` route notes, phase numbering across PRD/Architecture/Risk Register/Roadmap (`Phase 0–7`), conceptual `orders` schema omissions, and `ADR-03`/`ADR-04` approvals have been aligned across the planning documents.
5. **Commercial, operational & legal policies remain unresolved (`[VERIFIED FACT]`):** Although the Food product and ops-led fulfilment model is confirmed, pricing, GST (including Sec. 9(5)), commissions, payment method, settlements, Coimbatore/Tiruppur delivery zones/radius, `vendor_timeout` SLA, cancellation/refund/food-wastage policies, partner/restaurant KYC lists, and FSSAI/DPDP compliance remain **unresolved** (`BQ-05`–`BQ-21`).
6. **AI API routes vs. deferred AI rollout (`[VERIFIED FACT]`):** `docs/PRD.md` §12 defines 6 `/api/v1/ai/*` endpoints, while §5 and §19 defer AI assistants to `Phase 7`. *Action:* Keep AI endpoints out of MVP implementation while reserving module boundaries and guardrail schemas.
7. **Manual assignment vs. partner job acceptance (`[VERIFIED FACT]`):** `docs/PRD.md` §5 puts "Partner availability and job offer/acceptance" in `Phase 6` and specifies manual admin assignment for MVP; `POST /partner/jobs/:jobId/accept` and `reject` in §12 remain deferred out of the implemented MVP until `BQ-07` is decided.
8. **Missing blueprint docs listed in PRD §21 (`[VERIFIED FACT]`):** `docs/PRD.md` §21 lists `DATABASE.md`, `API.md`, `DESIGN_SYSTEM.md`, `TEST_PLAN.md`, `SECURITY.md`, `AI_GUARDRAILS.md`, `RUNBOOK.md`, and `docs/decisions/`. None exist yet; Phase 0 establishes the foundational docs, and subsequent Phase 1–2 docs will be created before implementation.

---

## 5. Unverified Marketing Claims & Evidence Boundaries

`[VERIFIED FACT]` `docs/PRD.md` §2 (lines 41–49) notes the following promotional claims visible on the public site (`https://bzybees-app.vercel.app/`), all of which are **UNVERIFIED**:

| Claim Noted in PRD §2 | Verification Status | Operational / Compliance Risk |
|---|---|---|
| `50K+ customers` | Unverified (no analytics/DB evidence) | Misleading commercial claim; violates PRD §2/§18 trust rules. |
| `2K+ partners` | Unverified | Misleading supply claim; creates false SLA expectations. |
| `99% on-time delivery` | Unverified (no SLA definition or measurement) | Regulatory/consumer-protection risk if unsubstantiated. |
| `4.9 rating` & testimonials | Unverified | Prohibited to fabricate or copy into new UI (`design-director` rule 8). |
| Insurance & delivery-time claims | Unverified (no policy terms, insurer, or coverage limits documented) | Legal liability if customers rely on implied transit insurance. |

**Audit Rule (`[VERIFIED FACT]` from `docs/PRD.md` §2 & `product-discovery` skill):** Do not carry any of these numbers, testimonials, or guarantees into the new application or marketing copy unless the business owner supplies verifiable evidence and approved policy text.

---

## 6. Readiness Assessment by Domain

| Domain | Current State | Readiness for Code Implementation |
|---|---|---|
| Product Scope & Policies | Draft PRD exists; key business decisions open | **Blocked on Phase 0 owner sign-off** |
| UX / Design System | Direction & tokens sketched in PRD §8; no Figma/wireframes/assets | **Not Started (Phase 1)** |
| Frontend Application | Not implemented | **Greenfield** |
| Backend API & Modules | Not implemented | **Greenfield** |
| Database & Migrations | Conceptual ER/tables in PRD §11 with identified gaps | **Not Started (needs ADR & gap fixes)** |
| Payments & Financial Ledger | Provider, payment modes, and refund/GST policies unconfirmed | **Blocked on Finance/Owner decisions** |
| Observability, CI/CD, Hosting | No pipelines, environments, or secrets provisioned | **Not Started (Phase 2)** |
| Automated Testing | 0 tests; no test runner configured | **Not Started (0% coverage)** |
