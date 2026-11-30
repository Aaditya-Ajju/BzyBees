# BzyBees — Requirements Gap Matrix

**Date:** 2026-11-30  
**Source Baseline:** [`docs/PRD.md`](file:///home/aaditya/BzyBees/docs/PRD.md) vs. Observed Repository State (`greenfield`)  
**Status:** Updated for Confirmed MVP Product/Fulfilment Decisions (No Code Written)

---

## 1. Functional Requirements Gap Matrix (`FR-01` – `FR-12`)

Because this repository is greenfield (`[VERIFIED FACT]`), **Current Implementation = None** for all rows. This matrix distinguishes **Development MVP readiness** from **Pilot / Public Launch blockers**.

| ID & Requirement | PRD Reference | Current State | Confirmed Scope & Remaining Unresolved Gaps | Target Phase | Acceptance Criteria Summary |
|---|---|---|---|---|---|
| **FR-01:** Service Discovery | PRD §7, §8 | Not built | **Confirmed:** MVP = **Parcel + Food**; Grocery, Civil Supplies, Room Shifting are post-MVP (marked non-bookable/future if shown). Seeded test restaurants (`is_test_seed = true`) must never appear in public pilot/prod listings. | **MVP** (Parcel & Food active; post-MVP services disabled) | Mobile & keyboard navigable; deferred services cannot submit bookings; test restaurants excluded from public endpoints. |
| **FR-02:** Serviceability | PRD §7, §11 | Not built | **Unresolved (`BQ-05`):** Exact Coimbatore & Tiruppur pincodes/zones, Food delivery radius limits, and inter-city Parcel rules not yet provided. Map provider unselected. | **Dev MVP** (configurable rules + test zones); **Pilot/Public** (real zones) | Out-of-area address returns actionable error and creates no order; normalized coords stored separately from display text. |
| **FR-03:** Service-Specific Booking | PRD §7 | Not built | **Confirmed:** Parcel + Food (restaurant listing, menu, **single-restaurant cart**, checkout, tracking) with ops-controlled fulfilment and gated restaurant portal. **Unresolved:** Food allergy/FSSAI disclaimers, Parcel prohibited-items list, and exact operating hours (`BQ-06`, `BQ-17`, `BQ-21`). | **MVP** (Parcel + Food); **Phase 6+** (Grocery, Civil Supplies, Room Shifting) | Discriminated Zod schemas per service; single-restaurant cart enforced (`422` on cross-vendor items); invalid/boundary tests pass. |
| **FR-04:** Quote & Price Transparency | PRD §7, §11 | Not built | **Unresolved (`BQ-10`):** Parcel & Food rate cards, restaurant menu pricing/markup, platform commissions, packaging/delivery fees, and Indian **GST** rules are undefined. Schema needs order-level price snapshot columns. | **Dev MVP** (configurable engine + test rates); **Pilot/Public** (finance-approved rates) | Server calculates authoritative totals in integer `paise`; immutable price & item snapshots stored on order. |
| **FR-05:** Order Lifecycle | PRD §7, §11 | Not built | **Confirmed:** Food order/kitchen states (`placed → vendor_accepted → preparing → ready_for_pickup → picked_up → delivered`) separated from delivery-partner assignment states (`partner_assignments`), plus audited admin/manual exception handling (`vendor_timeout`, `vendor_rejected`, technical issues). **Unresolved (`BQ-11`):** Exact `vendor_timeout` SLA threshold. | **MVP** | Explicit per-service transitions; invalid transitions return `409 Conflict`; manual ops overrides require reason code & write `order_events` + `audit_logs`. |
| **FR-06:** Partner Onboarding | PRD §7, §11 | Not built | **Confirmed:** Restaurant partners onboarded *after* initial development; partner-dependent restaurant portal features gated until onboarding. **Unresolved (`BQ-16`):** Exact mandatory KYC docs for delivery partners & FSSAI/GST/bank docs for restaurants. | **Dev MVP** (gated portals + private S3 doc pipeline); **Pilot** (real onboarding) | Unapproved/expired delivery partners & un-onboarded restaurants blocked from live fulfilment; every review/override audited. |
| **FR-07:** Dispatch & Assignment | PRD §7, §11 | Not built | **Confirmed:** BzyBees ops controls Food confirmation coordination and manual partner dispatch/reassignment. **Unresolved (`BQ-07`):** Whether MVP delivery partners can reject assigned jobs; **partner accept/reject is kept out of the implemented MVP until `BQ-07` is decided**. | **MVP** (ops manual assign); **Phase 6+** (offer/accept + ranking) | Partial unique index + `SELECT ... FOR UPDATE` prevents concurrent double assignment; candidate eligibility enforced server-side. |
| **FR-08:** Tracking & Proof of Completion | PRD §7, §11 | Not built | **Unresolved (`BQ-08`, `BQ-09`):** Final POD method per service (OTP vs. photo) and photo retention/consent rules undefined; live GPS deferred to Phase 2/6+. | **MVP** (timeline + OTP POD); **Phase 6+** (live GPS if justified) | Customer-safe status timeline; completion permission-checked & audited. |
| **FR-09:** Payments, Refunds & Settlements | PRD §7, §11 | Not built | **Unresolved (`BQ-12`–`BQ-15`):** Payment mode (COD/offline vs. Razorpay online), PA KYC, cancellation fees, food-wastage liability, refund rules, and restaurant/partner settlement terms are all undefined. | **Dev MVP** (sandbox/offline mode); **Pilot/Public** (confirmed mode + rules) | Server-authoritative payment intent; HMAC webhook verification; idempotent deduplication; human-approved refunds & immutable `ledger_entries`. |
| **FR-10:** Notifications | PRD §7, §11 | Not built | **Unresolved (`BQ-20`):** Email/SMS/WhatsApp providers unselected; Indian **TRAI DLT** registration not initiated. | **Dev MVP** (in-app + email via Outbox/BullMQ); **Post-DLT** (SMS/WhatsApp) | Transactional outbox + dedupe key; no PII/secrets in templates or logs. |
| **FR-11:** Support & Disputes | PRD §7, §11 | Not built | Support hours, SLA targets, and refund escalation limits undefined. | **MVP** (tickets + internal notes); **Phase 7** (AI triage) | Role-scoped visibility (`internal` notes hidden from customers and restaurants); all actions audited. |
| **FR-12:** Admin & Reporting | PRD §7, §12 | Not built | **Confirmed:** `/ops/vendors` & manual order override actions needed in MVP for Food coordination & exceptions. **Unresolved:** Exact KPI denominators and GST/accounting export formats. | **MVP** (ops queues, `/ops/vendors`, manual overrides, basic CSV) | Server-side RBAC; allowlisted filters/sorts; audited CSV exports minimizing PII; UTC storage / IST (`Asia/Kolkata`) display tested. |

---

## 2. Cross-Cutting Non-Functional & Platform Gap Matrix

| Area | PRD Reference | Current State | Missing Decisions / Technical Gaps | Target Phase |
|---|---|---|---|---|
| **Authentication & Identity** | PRD §11, §12, §14 | Not built | **`ADR-04` Approved:** Basic email/password (`Argon2id`) + HTTP-only server-managed `sessions` + CSRF + explicit CORS allowlist in Milestone 1B. Phone+OTP deferred until provider/DLT setup. `users` enforces `email IS NOT NULL OR phone_e164 IS NOT NULL`. | **MVP (Milestone 1B)** |
| **Authorization (RBAC & Ownership)** | PRD §4, §6, §14 | Not built | **`ADR-04` Approved:** Server-side RBAC in Milestone 1B; resource ownership across `customer`, `vendor` (`vendor_users` + gating), `partner`, and `ops/admin` (with audited manual overrides) enforced as domain modules land in Phases 3–4. | **MVP (Milestone 1B–Phase 4)** |
| **Test Data Isolation** | Confirmed Decisions | Not built | Enforce `vendors.is_test_seed` + environment gating so seeded test restaurants/orders in Development MVP never appear in Pilot/Public customer listings. | **MVP (Phase 4)** |
| **UX / Visual Design System** | PRD §8 | Not built | Minimal accessible Tailwind v4 web shell in Milestone 1; extra UI/3D libs (`Watermelon UI`, `Motion Primitives`, R3F) deferred until justified in later milestones. | **Phase 1 / Phase 3+** |
| **Accessibility (WCAG 2.2 AA)** | PRD §8, §15 | Not built | Minimal keyboard/semantic baseline in Milestone 1; full Playwright + axe-core E2E suite added when critical booking/portal journeys land. | **MVP (Milestone 1 → Phase 5)** |
| **AI Agents & Guardrails** | PRD §13 | Not built | AI provider, corpus, and eval suite deferred to Phase 7; endpoints remain inactive in MVP. | **Phase 7 (AI Rollout)** |
| **Legal, FSSAI & DPDP Compliance** | PRD §14 | Not built | **Unresolved (`BQ-17`, `BQ-18`, `BQ-21`):** FSSAI food compliance, GST Sec. 9(5), DPDP Act 2023 retention/consent, legal pages, and removal of unverified marketing numbers require owner/legal review. | **Required before Pilot / Public Launch** |
| **Testing, Observability & DevOps** | PRD §15–17 | 0 tests / Not built | Essential unit/integration/security tests, redacted Pino logging, `/health` checks, and GitHub Actions CI land in **Milestone 1A/1B**; Redis/MinIO/Mailpit/Sentry added in later phases when justified. | **MVP (Milestone 1A/1B)** |

---

## 3. Summary of Open Blockers by Gate

- **Cleared for Milestone 1A & 1B (Platform Foundation):** `ADR-01` (modular monolith), `ADR-03` (Zod validation — Express middleware), `ADR-04` (HTTP-only server-managed sessions in MongoDB, CSRF, explicit CORS, server-side RBAC), MongoDB + Mongoose primary DB, and Parcel + Food ops-led MVP are approved. `BQ-04` (Vercel site provenance) and `BQ-19` (English vs. Tamil UI) do **not** block Milestone 1A/1B.
- **Before Service Modules (Phases 3–4):** Decide partner reject behavior (`BQ-07`) before implementing any partner accept/reject route; confirm `BQ-19` before Phase 1/3 customer UI copy lock.
- **Before Controlled Pilot & Public Launch (Phase 5):** Resolve Coimbatore/Tiruppur zones & Food radius (`BQ-05`), operating hours & `vendor_timeout` (`BQ-06`, `BQ-11`), pricing/commissions/GST (`BQ-10`), payment mode & PA KYC (`BQ-12`, `BQ-13`), cancellation/wastage/refund rules (`BQ-14`), partner/restaurant settlements & KYC (`BQ-15`, `BQ-16`), and FSSAI/DPDP legal sign-off (`BQ-21`).
