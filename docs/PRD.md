# BzyBees — Product Requirements & Engineering Blueprint
**Version:** 0.1 · **Status:** Draft for validation · **Date:** 30 November 2026  
**Product:** BzyBees multi-service local delivery and relocation platform  
**Initial market stated by current public website:** Coimbatore and Tiruppur, Tamil Nadu, India

> **Important:** This is a proposed target-state product specification based on the public marketing site and the requester’s direction. It is not proof that the current application implements these capabilities. All unverified business policies, operational numbers, pricing, integrations, and claims must be confirmed with the business owner before production launch.

---

## 1. Executive summary

BzyBees should evolve from a weak marketing website into a cohesive, trustworthy local-services platform for discovering, booking, coordinating, and tracking delivery or relocation services. The public site currently presents five service categories: Parcel, Food, Groceries, Civil Materials, and Room Shifting. The site also presents customer and delivery-partner entry points. The current public page contains promotional metrics and testimonials; those claims must be verified before being reused as factual social proof.

The product has two connected surfaces:
1. **Public acquisition website:** explains services, builds trust, answers questions, and converts visitors into booking or partner-registration flows.
2. **Operational application:** authenticated customer, delivery partner, vendor (where applicable), and admin/operations experiences backed by secure APIs and auditable state transitions.

### Product principle
Make a complex local service feel easy to book, transparent to price, predictable to track, and accountable when something goes wrong.

### North-star metric (proposed)
**Successfully completed, non-refunded orders per active customer per month**, with quality guardrails for on-time completion, cancellation, complaints, and contribution margin.

### Business outcomes
- Improve visitor-to-booking conversion.
- Reduce manual order coordination and avoidable support contacts.
- Improve partner onboarding, utilization, and delivery completion.
- Make service-specific pricing and operational requirements explicit.
- Give operations real-time visibility into orders, exceptions, partners, and refunds.
- Create a secure foundation for future AI-assisted support and operations without allowing AI to make unapproved financial or dispatch decisions.

---

## 2. Current-state observations and evidence boundaries

### Publicly visible on the site
- BzyBees brand and “Everything You Need. Delivered.” positioning.
- Service categories: Parcel, Food, Groceries, Civil Materials, Room Shift.
- Coimbatore and Tiruppur are stated as launch areas.
- Sign-in, get-started/order, and delivery-partner calls to action.
- Promotional statements such as 50K+ customers, 2K+ partners, 99% on-time delivery, 4.9 rating, insurance and delivery-time claims.

### Not verified
- Whether the metrics and testimonials are backed by analytics or real customers.
- Whether order placement, tracking, dispatch, payment, refunds, partner verification, or admin operations are fully implemented.
- Current codebase, backend, database, deployment topology, security posture, integrations, and business rules.
- Serviceability polygons, price cards, SLA definitions, commission structure, cancellation rules, insurance terms, and support hours.

**Rule:** Do not repeat promotional claims as verified facts until the owner provides evidence. If data is unavailable, remove the number or label it accurately.

---

## 3. Product vision and positioning

### Positioning
A reliable, local, multi-service fulfilment platform that connects customers with suitable merchants, service providers, and delivery partners through a transparent booking and tracking experience.

### Brand attributes
- **Dependable:** clear order states and proactive exception communication.
- **Fast, not reckless:** show realistic service windows, not guaranteed speed without operational evidence.
- **Local:** reflect Coimbatore/Tiruppur language, geography, service coverage, and support.
- **Transparent:** explain price components, cancellation/refund terms, and service limitations before confirmation.
- **Human:** provide an obvious route to support and human escalation.

### Product differentiators to validate
- One account and consistent order history across multiple local services.
- Different, purpose-built flows for each service rather than one generic form.
- Quote/booking support for complex services such as civil materials and room shifting.
- Local operational accountability and human escalation.
- Optional AI assistance for discovery, form completion, FAQs, and support triage.

---

## 4. Personas and roles

### Customer
Wants to book a service quickly, understand total price and delivery window, track status, contact support, and resolve a failed or disputed order.

### Delivery partner
Wants clear eligibility, onboarding status, availability controls, suitable jobs, transparent earnings, navigation, proof-of-delivery workflow, and support.

### Restaurant partner / merchant (Food MVP; future services post-MVP)
Onboarded after initial development for Food Delivery (and later Grocery/Materials post-MVP). Needs store availability controls, menu/item stock toggles, incoming order acceptance, preparation status updates, and order history. Partner-dependent portal features are gated until onboarding; BzyBees operations controls restaurant confirmation, preparation coordination, delivery, and manual exception handling.

### Operations dispatcher
Needs a live order queue, exception handling, partner availability, assignment/reassignment, serviceability, SLA risk, and audit history.

### Customer-support agent
Needs a searchable customer/order view, contact history, approved actions, refund/escalation workflows, and a full audit trail.

### Finance / admin
Needs pricing configuration, payment reconciliation, refunds, partner/vendor settlement, tax/invoice exports, role permissions, and reports.

### Platform administrator
Manages access, configuration, service areas, feature flags, templates, and security/audit logs.

**Least privilege:** these are separate permissions, not merely frontend menu differences. Backend authorization must enforce every role and resource boundary.

---

## 5. Scope and release plan

### MVP — must ship first
- Launch progression: **Development MVP** (seeded test restaurants/orders, never exposed publicly) → **Controlled Pilot** (curated onboarded restaurants) → **Public Launch**.
- Responsive public website and service detail pages.
- Customer registration/login and account profile.
- Service-specific booking flows for **Parcel delivery** and **Food delivery** (confirmed MVP services).
- Food delivery customer self-service: restaurant listing, menu browsing, single-restaurant cart, checkout, and order tracking.
- Operations-controlled Food fulfilment: BzyBees operations controls restaurant confirmation, preparation coordination, and delivery, with audited admin/manual exception handling for restaurant timeout, rejection, and technical issues.
- Restaurant portal built for the intended product with partner-dependent features gated until restaurant partners are onboarded after initial development.
- Address book, order summary, order history, order detail and status timeline.
- Admin order queue and manual assignment.
- Partner application, document review, and activation status.
- Payment provider integration only after merchant account and refund policy are confirmed; otherwise support an explicitly configured offline/manual payment mode.
- Notifications for confirmation, assignment, status changes, cancellation and failure.
- Support contact and issue ticket creation.
- Audit events, error monitoring, CI, automated tests, staging and backup strategy.

### Phase 6 — Post-MVP expansion
- Expand to remaining roadmap services (**Grocery delivery**, **Civil and construction supplies**, and **Room shifting**) with validated rules and quote/catalogue flows as applicable.
- Partner availability and job offer/acceptance (`BQ-07` gated; kept out of MVP until decided).
- Expanded restaurant/merchant self-service onboarding and settlements (once commercial/payout policies are confirmed).
- Live map/ETA if a suitable map provider and reliable location updates are available.
- Coupons, referrals, loyalty, ratings and reviews after abuse controls exist.
- Automated reconciliation and partner/vendor payouts.
- Service-area polygons (PostGIS), surge/peak rules, analytics dashboards, and SMS/WhatsApp (post-TRAI DLT).

### Phase 7 — AI and optimization
- AI service discovery and booking assistant.
- Support-ticket classification and answer suggestions grounded in approved knowledge.
- Operations summaries and SLA-risk explanations.
- Dispatch recommendations with human approval.
- Demand forecasting only after enough reliable historical data exists.

### Explicit non-goals for MVP
- Grocery delivery, Civil and construction supplies, and Room shifting (deferred to Phase 6+ post-MVP roadmap).
- Multi-restaurant carts in a single Food order (single-restaurant cart only in MVP).
- Exposing seeded development/test restaurants or test orders as real public listings.
- Autonomous AI refunds, payouts, pricing changes, or irreversible dispatch actions.
- A microservices architecture before scale and team boundaries justify it.
- Fake live tracking, invented testimonials, fake ratings, or unverified performance claims.
- Heavy 3D scenes on every page.
- Building native mobile apps before validating responsive web workflows.

---

## 6. Information architecture and routes

### Public
- `/` — conversion-focused home
- `/services` — service overview
- `/services/parcel` *(MVP active)*
- `/services/food` *(MVP active; operations-led fulfilment)*
- `/services/groceries` *(Future roadmap — waitlist / coming soon in MVP)*
- `/services/civil-materials` *(Future roadmap — waitlist / coming soon in MVP)*
- `/services/room-shifting` *(Future roadmap — waitlist / coming soon in MVP)*
- `/how-it-works`
- `/service-areas`
- `/partner` — partner value proposition and application entry
- `/partner/apply`
- `/about`
- `/faq`
- `/contact`
- `/terms`
- `/privacy`
- `/cancellation-refund`
- `/accessibility`

### Authentication and customer
- `/auth/sign-in`
- `/auth/sign-up`
- `/auth/forgot-password`
- `/app` — customer dashboard
- `/app/book/:serviceType`
- `/app/checkout/:draftId`
- `/app/orders`
- `/app/orders/:orderId`
- `/app/addresses`
- `/app/profile`
- `/app/support`
- `/app/support/:ticketId`

### Partner
- `/partner/apply`
- `/partner/onboarding`
- `/partner/dashboard`
- `/partner/jobs`
- `/partner/jobs/:jobId`
- `/partner/earnings`
- `/partner/profile`
- `/partner/documents`

### Restaurant / Vendor (gated until partner onboarding)
- `/vendor/dashboard`
- `/vendor/orders`
- `/vendor/orders/:orderId`
- `/vendor/menu`
- `/vendor/settings`

### Operations/admin
- `/ops/overview`
- `/ops/orders`
- `/ops/orders/:orderId`
- `/ops/dispatch`
- `/ops/partners`
- `/ops/partners/:partnerId`
- `/ops/customers`
- `/ops/vendors` (restaurant management, menu setup, onboarding gating)
- `/ops/service-areas`
- `/ops/pricing`
- `/ops/refunds`
- `/ops/support`
- `/ops/reports`
- `/ops/audit-log`
- `/ops/settings`

Route access must be enforced server-side or through API authorization, not only hidden in the UI.

---

## 7. Functional requirements and acceptance criteria

### FR-01: Service discovery
- Show all enabled services with a plain-language explanation, availability, and required information.
- Service cards link to a dedicated detail page and booking flow.
- If a service is unavailable for a location, explain why and offer a waitlist/contact option where appropriate.
- Acceptance: keyboard and mobile users can reach each service; disabled services cannot be submitted.

### FR-02: Serviceability
- Validate pickup/drop locations against configured service areas before final confirmation.
- Store normalized addresses and coordinates separately from user-entered display text.
- Never promise a service or ETA before serviceability is confirmed.
- Acceptance: out-of-area address returns a clear actionable error and creates no billable order.

### FR-03: Service-specific booking
**Parcel (MVP):** pickup/drop address, sender/recipient contact, package category, size/weight band, fragile/handling flags, instructions, declared value only if operationally required, prohibited-items confirmation.

**Food (MVP):** customer self-service restaurant listing, menu and item options/availability, single-restaurant cart, checkout, delivery address, preparation estimate, allergy note handling policy, and substitutions if supported. BzyBees operations controls restaurant confirmation, preparation coordination, and delivery; seeded test restaurants/orders are restricted to development/staging and never exposed as real public listings.

**Groceries (Future Roadmap — Phase 2+):** merchant/catalogue, quantities, out-of-stock/substitution preference, delivery slot/estimate, item notes.

**Civil materials (Future Roadmap — Phase 2+):** material type, quantity and unit, source/vendor or sourcing preference, delivery address, vehicle/access constraints, unloading requirement, preferred time, quote expiry, and manual approval for unusual loads.

**Room shifting (Future Roadmap — Phase 2+):** origin/destination, move date/time, inventory/room size, floors/lift access, stairs, packing, fragile/heavy items, vehicle size, labour requirement, photos only with consent, survey/quote workflow.

- Acceptance: each service has schema validation and tests for missing, invalid, boundary, and conflicting inputs.

### FR-04: Quote and price transparency
- Break down base fee, distance/zone charge, service-specific charges, handling, taxes, discount, and total where applicable.
- Server is authoritative for pricing; never trust client-supplied totals.
- Complex jobs use quote status (`draft`, `requested`, `priced`, `accepted`, `expired`, `rejected`).
- Store a price snapshot on the confirmed order so later price changes do not silently alter historical orders.
- Acceptance: quote expiry, recalculation, discount limits and concurrent checkout are tested.

### FR-05: Order lifecycle
Proposed lifecycle:
- **Parcel:** `draft → awaiting_payment (if online) → confirmed → assigned → partner_accepted → picked_up → delivered/completed`
- **Food:** `draft → awaiting_payment (if online) → placed → vendor_accepted → preparing → ready_for_pickup → picked_up → delivered/completed`, with delivery-partner assignment states (`partner_assignments.status`) tracked separately so dispatch coordination can run alongside kitchen preparation.
- **Exceptional states:** `cancelled`, `vendor_rejected`, `vendor_timeout`, `assignment_failed`, `delivery_failed`, `refund_pending`, `refunded`, `disputed`.

Not every service uses every state. Implement explicit transition rules per service. No arbitrary status mutation; admin/manual exception handling for restaurant timeout, rejection, or technical issues must be explicitly permission-checked and recorded with a reason code in `order_events` and `audit_logs`.
- Acceptance: invalid transitions return a typed conflict response; every transition (including manual ops overrides) creates an audit/event record.

### FR-06: Partner onboarding
- Collect minimum required personal/contact, vehicle, service capability and documents.
- Separate `application_status` from `availability_status`.
- Document review states: `not_submitted`, `pending_review`, `approved`, `rejected`, `expired`.
- Store private documents in restricted object storage; use signed URLs with short expiry.
- Acceptance: pending/rejected/expired partners cannot receive jobs; every reviewer action is audited.

### FR-07: Dispatch and assignment
- MVP supports admin manual assignment and reassignment.
- Candidate filters: active/approved partner, capability, service area, vehicle/load fit, availability, current job capacity, and compliance.
- Later ranking may consider distance and historical reliability; avoid opaque or discriminatory ranking.
- Acceptance: assignment is concurrency-safe; one job cannot be accepted by two partners.

### FR-08: Tracking and proof of completion
- Show a customer-safe status timeline with timestamps and meaningful explanations.
- Live location is optional and only shown when partner consent, app permissions, and update reliability support it.
- Proof of delivery can be OTP, recipient acknowledgement, or photo where operationally justified and consented.
- Acceptance: stale location is labelled stale; delivery completion is permission-checked and audited.

### FR-09: Payments, refunds and settlements
- Use a supported payment provider with server-side order creation and signed webhook verification.
- Idempotency keys for payment creation and refund requests.
- Never store raw card details.
- Refund states: `requested`, `approved`, `processing`, `succeeded`, `failed`, `rejected`.
- Reconcile provider events against internal payment records.
- Acceptance: duplicate webhooks do not duplicate payment/ledger events; refund authorization and limits are tested.

### FR-10: Notifications
- Channels: in-app and email initially; SMS/WhatsApp only after provider and consent setup.
- Use an outbox/job queue so notification failure does not corrupt order state.
- Templates must not expose sensitive data.
- Acceptance: retry policy, deduplication and failed delivery visibility exist.

### FR-11: Support
- Ticket categories: booking, payment, delivery, partner, cancellation/refund, safety, other.
- Ticket priority, status, assignment, internal notes and customer-visible replies.
- AI may summarize/classify and draft answers; a human controls sensitive resolutions.
- Acceptance: access is scoped; ticket changes are audited; safety issues can be escalated.

### FR-12: Admin and reporting
- Search/filter by order, customer, partner, status, service, area and date.
- KPIs must be computed from database events and clearly define denominators.
- CSV export requires permission, is audited, and avoids unnecessary PII.
- Acceptance: pagination, filtering, export authorization and time-zone boundaries are tested.

---

## 8. UX/UI design system

### Creative direction
**“Local energy, operational precision.”** Use a warm, confident brand with high contrast and clear hierarchy. Avoid generic template aesthetics, excessive glassmorphism, meaningless gradients, huge empty sections, emoji as the only icon system, and decorative animation that slows booking.

### Proposed visual tokens (validate with owner)
- Primary: deep ink/near-black for text and structure.
- Brand accent: bee-inspired warm yellow/gold.
- Secondary accent: restrained green for successful states.
- Neutral surfaces: warm off-white and cool grey.
- Semantic colors: success, warning, error, info; never rely on color alone.
- Typography: one expressive display family plus a highly readable UI sans; use a limited type scale.
- Shape language: rounded but not uniformly pill-shaped; consistent radius tiers.
- Spacing: 4px base grid, documented tokens.
- Icons: consistent SVG icon set; avoid mixing emoji, outline, and filled styles arbitrarily.

### Landing page section order
1. Slim announcement/service-area bar.
2. Navigation with clear “Book a service” primary action and “Become a partner” secondary action.
3. Hero: direct headline, short supporting copy, location/service selector and primary conversion CTA.
4. Signature visual: lightweight animated parcel/bee delivery scene or 3D scene with static fallback.
5. Service selector with five visually distinct service cards.
6. “How it works” in three or four clear steps.
7. Trust section with verified proof only (real service areas, policies, real reviews/metrics).
8. Service-area checker.
9. Partner acquisition section.
10. FAQs and cancellation/support clarity.
11. Strong final CTA and complete footer with legal/support links.

### Motion rules
- Use Motion Primitives for selected text reveal, hover/press states, section transitions and tasteful card interactions.
- Prefer transform/opacity animations. Avoid expensive continuous layout animation.
- Respect `prefers-reduced-motion`; provide reduced-motion fallbacks.
- No scroll hijacking, flashing, forced cursor effects, or motion blocking form submission.
- Lazy-load 3D and pause it offscreen; use a static image on mobile/low-power devices if needed.
- Animation must not hide key copy or reduce contrast.

### Graphics rules
- Haikei-generated SVGs for brand-consistent waves/shapes; optimize and keep them decorative.
- Create a coherent illustration set for parcel, food, groceries, civil materials and room shifting.
- Use authentic photography only when licensed/owned; no fake customer photos or misleading testimonials.
- 3D hero should reinforce the “everything delivered” concept, not become a separate game.
- Every image has useful alt text or empty alt when decorative.

### Accessibility and responsive design
- Target WCAG 2.2 AA.
- Keyboard access, visible focus, semantic headings, form labels, useful errors, accessible dialogs, contrast and screen-reader status updates.
- Breakpoints are content-driven; test 320px mobile, 375px, 768px, 1024px, 1440px and wide desktop.
- All critical booking flows must work without hover and without animation.

---

## 9. Proposed technology stack

> **Stack change (2026-11-30):** Updated from Next.js + NestJS + PostgreSQL/Prisma to **React + Vite + Express + MongoDB/Mongoose** (MERN) to align with the development team's existing familiarity.

This is a proposed stack, not a claim about the current repository.

### Frontend
- **React + Vite** + TypeScript, strict mode.
- Tailwind CSS v4.
- shadcn/ui / Radix primitives for accessible foundations.
- Watermelon UI as a source of selected blocks/components after compatibility review.
- Motion + Motion Primitives for purposeful animation.
- React Three Fiber / Three.js for one or two lazy-loaded 3D scenes only.
- Haikei for optimized SVG visual assets.
- React Hook Form + Zod for form validation.
- TanStack Query for server state; React Router v6+ for client-side routing and portal separation.
- Playwright for browser end-to-end tests.

### Backend
- **Node.js + Express** + TypeScript modular monolith.
- REST API under `/api/v1`.
- **Zod** request validation and shared schemas (`packages/contracts`) — **approved per `ADR-03`** (custom `validateBody`/`validateQuery` Express middleware; OpenAPI spec via `zod-to-json-schema` or maintained manually).
- **Mongoose ODM** with MongoDB (primary system of record).
- Redis + BullMQ introduced in later milestones when notifications, quote expiry, webhook processing, and scheduled jobs require it (deferred from Milestone 1).
- WebSocket/SSE only where real-time updates materially improve the experience.
- Structured logs, request IDs, error monitoring and OpenTelemetry-ready traces.

### Data and infrastructure
- **MongoDB** as primary system of record (requires replica set for multi-document transactions).
- Redis for cache, short-lived coordination and job queues—not primary durable business data.
- S3-compatible private object storage for partner documents and approved delivery proof.
- Managed deployment platform for frontend/API initially; managed MongoDB Atlas and Redis in production.
- Docker for reproducible local development and CI.
- GitHub Actions CI/CD; staging environment before production.
- Infrastructure as code when deployment topology is settled.
- Secrets manager/platform secrets; never commit `.env` files.

### Integrations to select after business confirmation
- Maps/geocoding/routing: Google Maps Platform or Mapbox.
- Payments: Razorpay or another provider approved for the business and supported business model.
- Email: transactional email provider.
- SMS/WhatsApp: approved provider and consent model.
- Error monitoring: Sentry or equivalent.
- Analytics: privacy-conscious product analytics with consent/legal review where applicable.
- AI model provider: select by latency, privacy, cost, evaluation results and data-processing terms.

### Why modular monolith first
One deployable backend with clear domain modules is easier for a small team/AI-assisted build to test, debug, deploy and evolve. Split services only when independent scaling, ownership, or reliability needs justify the operational cost.

---

## 10. High-level architecture

```text
Browser / Mobile Web
        |
        v
CDN + React + Vite Web App (SPA)
        |
        v
Express REST API (/api/v1)
  |       |        |         |
 Auth   Orders   Pricing   Dispatch
  |       |        |         |
  +-------+--------+---------+
                  |
             MongoDB
      (replica set for transactions)
                  |
        Transactional Outbox
                  |
             Redis / BullMQ
          /       |        \
 Notifications  Webhooks   Scheduled Jobs
          |
 External Providers: maps, payment, email/SMS, object storage
```

### Backend modules
- Identity & Access
- Customers & Addresses
- Service Catalogue & Serviceability
- Quotes & Pricing
- Orders & State Machine
- Partners & Documents
- Merchants & Inventory (conditional)
- Dispatch & Assignments
- Payments & Refunds
- Notifications
- Support & Disputes
- AI Orchestration
- Admin Configuration & Audit
- Analytics/Reporting

### Engineering rules
- Domain modules own their business rules.
- Controllers stay thin; business logic lives in services/domain methods.
- External provider calls are isolated behind adapters.
- Use transactions for order/payment/assignment consistency.
- Use an outbox for reliable event publication.
- Add idempotency to retryable mutation endpoints.
- API versioning and error shapes are consistent.
- Never expose internal stack traces or provider secrets to clients.

---

## 11. Database design — proposed document model

> **Stack change (2026-11-30):** Database changed from PostgreSQL/Prisma (relational) to **MongoDB + Mongoose** (document). The relational schema below is preserved as a **reference for domain entity relationships and field semantics** — it still accurately describes what data must be captured and how entities relate. The concrete Mongoose collection designs are in [`docs/MONGODB_DATA_MODEL.md`](file:///home/aaditya/BzyBees/docs/MONGODB_DATA_MODEL.md).

Use MongoDB + Mongoose, camelCase field names, ObjectId references, and embedded documents where appropriate. Store money as integer minor units (paise) plus explicit currency code; do not use floating-point money. Store timestamps in UTC and render in the user's local timezone. See `docs/MONGODB_DATA_MODEL.md` for index definitions, embed-vs-reference decisions, and transaction boundaries.

**Domain entities and relationships (reference — see MONGODB_DATA_MODEL.md for Mongoose schemas):**

### Identity and access
**users**
- `id UUID PK`
- `email CITEXT UNIQUE NULL`, `phone_e164 UNIQUE NULL`
- `CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL)`
- `password_hash NULL` (Argon2id for local password auth)
- `display_name`, `status` (`active`, `suspended`, `pending_verification`)
- `email_verified_at`, `phone_verified_at`, `last_login_at`
- `created_at`, `updated_at`

**sessions**
- `id UUID PK`, `user_id FK users`
- `token_hash UNIQUE`, `expires_at`, `revoked_at NULL`
- `ip_hash NULL`, `user_agent NULL`, `created_at`
- Supports HTTP-only server-managed revocable sessions (`ADR-04`).

**roles**
- `id UUID PK`, `key UNIQUE` (`customer`, `partner`, `vendor`, `dispatcher`, `support`, `finance`, `admin`)
- `name`

**user_roles**
- `user_id FK users`, `role_id FK roles`, composite PK (`user_id`, `role_id`)

**customer_profiles**
- `user_id PK/FK users`, `preferred_name`, `marketing_consent_at NULL`

**partner_profiles**
- `id UUID PK`, `user_id UNIQUE FK users`
- `application_status`, `availability_status`, `service_capacity JSONB`
- `vehicle_type`, `vehicle_registration_encrypted/limited-access`
- `approved_at`, `approved_by FK users NULL`, `created_at`, `updated_at`

**partner_documents**
- `id UUID PK`, `partner_id FK partner_profiles`
- `document_type`, `object_key`, `status`, `expires_at NULL`, `reviewed_by FK users NULL`, `reviewed_at NULL`
- Never store public object URLs for sensitive documents.

**partner_service_areas**
- composite PK (`partner_id FK partner_profiles`, `service_area_id FK service_areas`)

**partner_service_capabilities**
- composite PK (`partner_id FK partner_profiles`, `service_type_id FK service_types`)

### Address and service configuration
**addresses**
- `id UUID PK`, `owner_user_id FK users`
- `label`, `contact_name`, `contact_phone_e164`
- `line1`, `line2 NULL`, `locality`, `city`, `state`, `postal_code`, `country_code`
- `latitude DECIMAL`, `longitude DECIMAL`, `place_id NULL`
- `access_instructions NULL`, `created_at`, `updated_at`

**service_types**
- `id UUID PK`, `key UNIQUE` (`parcel`, `food`, `groceries`, `civil_materials`, `room_shifting`)
- `name`, `description`, `enabled`, `booking_mode` (`instant`, `quote`, `hybrid`), `config JSONB`

**service_areas**
- `id UUID PK`, `name`, `city`, `status`, `boundary GEOGRAPHY/POLYGON NULL`
- Use MongoDB `2dsphere` indexes for polygon-based serviceability (Phase 6 — Post-MVP); otherwise start with validated postal-code/zone allowlists.

**service_area_services**
- composite PK (`service_area_id FK`, `service_type_id FK`)
- `enabled`, `rules JSONB`

**pricing_rules**
- `id UUID PK`, `service_type_id FK service_types`, `service_area_id FK service_areas NULL`
- `rule_version`, `active`, `currency`, `config JSONB`, `effective_from`, `effective_to NULL`, `created_at`, `updated_at`

**cancellation_policies**
- `id UUID PK`, `service_type_id FK service_types`, `order_status`, `fee_type`, `fee_value_minor`, `active`, `created_at`, `updated_at`

### Quotes, orders and fulfilment
**quotes**
- `id UUID PK`, `customer_id FK users`, `service_type_id FK service_types`
- `status`, `currency`, `subtotal_minor`, `fees_minor`, `tax_minor`, `discount_minor`, `total_minor`
- `price_breakdown JSONB`, `expires_at`, `accepted_at NULL`, `created_at`
- Persist a versioned price snapshot.

**orders**
- `id UUID PK`, human-readable `public_order_number UNIQUE`
- `customer_id FK users`, `service_type_id FK service_types`, `service_area_id FK service_areas NULL`, `vendor_id FK vendors NULL`, `quote_id FK quotes NULL`
- `status`, `payment_status`, `currency`
- `subtotal_minor`, `fees_minor`, `tax_minor`, `discount_minor`, `total_minor`, `price_breakdown_snapshot JSONB`
- `pickup_address_snapshot JSONB`, `dropoff_address_snapshot JSONB NULL`
- `scheduled_at NULL`, `confirmed_at NULL`, `completed_at NULL`, `cancelled_at NULL`
- `special_instructions NULL`, `created_at`, `updated_at`
- Address and price snapshots preserve historical order accuracy even when address book entries or pricing rules change later.

**order_items**
- `id UUID PK`, `order_id FK orders`
- `item_type`, `name_snapshot`, `quantity DECIMAL`, `unit`, `unit_price_minor NULL`, `metadata JSONB`
- For food/grocery/material line items; validate quantity/unit by service.

**service_details**
- `id UUID PK`, `order_id UNIQUE FK orders`
- `details JSONB` for validated service-specific payloads; promote frequently queried fields into columns/typed child tables as product matures.
- Validate with a discriminated schema based on `service_type`.

**order_events**
- `id UUID PK`, `order_id FK orders`, `from_status NULL`, `to_status`, `actor_user_id FK users NULL`
- `source`, `reason_code NULL`, `metadata JSONB`, `created_at`
- Append-only event history; do not let customers edit events.

**partner_assignments**
- `id UUID PK`, `order_id FK orders`, `partner_id FK partner_profiles`
- `status`, `offered_at`, `accepted_at NULL`, `rejected_at NULL`, `started_at NULL`, `ended_at NULL`
- `assigned_by FK users NULL`, `created_at`
- Add a partial unique constraint or transaction strategy preventing multiple active assignments for one order.

**delivery_proofs**
- `id UUID PK`, `order_id FK orders`, `assignment_id FK partner_assignments`
- `proof_type`, `object_key NULL`, `recipient_otp_hash NULL`, `verified_at NULL`, `captured_at`, `metadata JSONB`
- Restrict access; set retention/deletion policy.

### Merchants and catalogues (Food MVP; Grocery/Materials post-MVP)
**vendors**
- `id UUID PK`, `name`, `status` (`draft`, `pending_onboarding`, `active`, `paused`, `suspended`), `onboarding_status`, `is_test_seed BOOLEAN DEFAULT false`, `accepting_orders BOOLEAN DEFAULT false`, `service_area_id FK service_areas NULL`, `contact_user_id FK users NULL`
- Public listing queries must exclude `is_test_seed = true` in pilot/production environments.

**vendor_users**
- `vendor_id FK vendors`, `user_id FK users`, `store_role`, `status`, composite PK (`vendor_id`, `user_id`)
- Enforces separate store-scoped authorization for restaurant portal users.

**catalogue_items**
- `id UUID PK`, `vendor_id FK vendors`, `service_type_id FK service_types`
- `sku NULL`, `name`, `description NULL`, `unit`, `price_minor`, `currency`, `active`, `metadata JSONB`

**inventory**
- `catalogue_item_id PK/FK catalogue_items`, `available_quantity DECIMAL NULL`, `availability_status`, `updated_at`

### Payments and finance
**payments**
- `id UUID PK`, `order_id FK orders`, `provider`, `provider_payment_id NULL`
- `status`, `amount_minor`, `currency`, `idempotency_key UNIQUE`, `created_at`, `updated_at`

**payment_events**
- `id UUID PK`, `payment_id FK payments`, `provider_event_id UNIQUE`, `event_type`, `payload_redacted JSONB`, `received_at`, `processed_at NULL`

**refunds**
- `id UUID PK`, `payment_id FK payments`, `amount_minor`, `reason_code`, `status`
- `requested_by FK users`, `approved_by FK users NULL`, `provider_refund_id NULL`, timestamps

**ledger_entries**
- `id UUID PK`, `order_id FK orders NULL`, `payment_id FK payments NULL`
- `account_code`, `entry_type` (`debit`, `credit`), `amount_minor`, `currency`, `reference`, `created_at`
- Immutable financial events; accounting design must be reviewed by finance before live payouts.

**settlements** (Phase 6 — post-MVP)
- `id UUID PK`, `beneficiary_type`, `beneficiary_id UUID`, `period_start`, `period_end`, `amount_minor`, `currency`, `status`, `provider_reference NULL`

### Support, messaging, AI, audit
**support_tickets**
- `id UUID PK`, `customer_id FK users`, `order_id FK orders NULL`
- `category`, `priority`, `status`, `assigned_to FK users NULL`, `subject`, timestamps

**support_messages**
- `id UUID PK`, `ticket_id FK support_tickets`, `sender_user_id FK users NULL`
- `visibility` (`customer`, `internal`), `body`, `attachment_keys JSONB`, `created_at`

**notifications**
- `id UUID PK`, `user_id FK users`, `channel`, `template_key`, `status`, `dedupe_key UNIQUE`
- `payload_redacted JSONB`, `sent_at NULL`, `created_at`

**ai_sessions**
- `id UUID PK`, `user_id FK users NULL`, `purpose`, `status`, `created_at`, `expires_at`

**ai_messages**
- `id UUID PK`, `session_id FK ai_sessions`, `role`, `content_redacted`, `model`, `created_at`
- Define retention and PII minimization; avoid retaining raw sensitive prompts by default.

**ai_tool_runs**
- `id UUID PK`, `session_id FK ai_sessions`, `tool_name`, `input_redacted JSONB`, `output_redacted JSONB`
- `status`, `approval_required`, `approved_by FK users NULL`, `created_at`, `completed_at NULL`

**audit_logs**
- `id UUID PK`, `actor_user_id FK users NULL`, `action`, `resource_type`, `resource_id`
- `request_id`, `ip_hash NULL`, `before_redacted JSONB NULL`, `after_redacted JSONB NULL`, `created_at`
- Append-only, restricted to security/admin roles, with retention policy.

**idempotency_records**
- `id UUID PK`, `scope`, `idempotency_key`, `request_hash`, `response_status`, `response_body_redacted JSONB`, `expires_at`
- Unique (`scope`, `idempotency_key`).

**outbox_events**
- `id UUID PK`, `aggregate_type`, `aggregate_id`, `event_type`, `payload JSONB`
- `created_at`, `published_at NULL`, `attempt_count`, `last_error NULL`.

### Core relationships
- `users 1—many addresses`
- `users many—many roles` through `user_roles`
- `users 1—0/1 customer_profiles`
- `users 1—0/1 partner_profiles`
- `partner_profiles 1—many partner_documents`
- `service_types 1—many quotes/orders`
- `users (customer) 1—many quotes/orders`
- `quotes 1—0/1 orders` (or one quote may be accepted only once; enforce transactionally)
- `orders 1—many order_items`, `order_events`, `partner_assignments`, `payments` (provider/payment model permitting), and support tickets
- `partner_profiles 1—many partner_assignments`
- `payments 1—many payment_events/refunds`
- `vendors 1—many catalogue_items`; `catalogue_items 1—0/1 inventory`
- `support_tickets 1—many support_messages`
- `ai_sessions 1—many ai_messages/ai_tool_runs`

### Indexes and integrity
- Unique: normalized user email/phone where present; public order number; provider event ID; idempotency key; vendor SKU where applicable.
- Index: `orders(customer_id, created_at DESC)`, `orders(status, created_at)`, `orders(service_type_id, status)`, `partner_assignments(partner_id, status)`, `order_events(order_id, created_at)`, `support_tickets(status, priority, created_at)`.
- Add MongoDB `2dsphere` geospatial indexes if GeoJSON polygon serviceability is used (Phase 6).
- Add check constraints for non-negative amounts and valid status/quantity ranges.
- Use database transactions and row locking for assignment acceptance and payment/refund transitions.
- Never put arbitrary secrets or raw payment card data in JSONB.

---

## 12. API conventions

Base URL: `/api/v1`. JSON request/response. Bearer/session auth as selected. Validate all inputs. Use cursor pagination for large lists. Mutating requests support idempotency where duplicate submission is harmful.

### Standard success/error envelope
Success:
```json
{
  "data": {},
  "meta": { "requestId": "..." }
}
```
Error:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the highlighted fields.",
    "details": [{ "field": "pickupAddressId", "issue": "required" }]
  },
  "meta": { "requestId": "..." }
}
```
Never return stack traces, internal SQL, provider secrets, or private partner documents.

### Authentication and profile
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `POST /auth/refresh` (only if refresh-token architecture is chosen)
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `POST /auth/verify-email`
- `POST /auth/verify-phone`
- `GET /me`
- `PATCH /me`
- `GET /me/addresses`
- `POST /me/addresses`
- `PATCH /me/addresses/:addressId`
- `DELETE /me/addresses/:addressId`

### Services, serviceability and pricing
- `GET /services`
- `GET /services/:serviceKey`
- `POST /serviceability/check`
- `POST /quotes`
- `GET /quotes/:quoteId`
- `POST /quotes/:quoteId/accept`
- `POST /quotes/:quoteId/reject`

### Orders
- `POST /orders` — create from accepted quote or confirmed server-calculated price
- `GET /orders`
- `GET /orders/:orderId`
- `GET /orders/:orderId/events`
- `POST /orders/:orderId/cancel`
- `POST /orders/:orderId/confirm` (only if business flow requires explicit confirmation)
- `POST /orders/:orderId/issues`
- `POST /orders/:orderId/rating` (Phase 6)
- `GET /public/orders/track/:trackingToken` — only if safe public tracking is required; token must be high entropy and reveal minimal information.

### Partner
- `POST /partner/applications`
- `GET /partner/application`
- `POST /partner/documents/upload-url`
- `POST /partner/documents`
- `GET /partner/jobs`
- `POST /partner/jobs/:jobId/accept` *(deferred out of implemented MVP until `BQ-07` is decided)*
- `POST /partner/jobs/:jobId/reject` *(deferred out of implemented MVP until `BQ-07` is decided)*
- `POST /partner/jobs/:jobId/status`
- `POST /partner/jobs/:jobId/proof`
- `GET /partner/earnings` (Phase 6)
- `PATCH /partner/availability`

### Food discovery & Restaurant / Vendor portal
- `GET /food/restaurants` — active, serviceable non-test restaurants (or seeded test restaurants in dev only)
- `GET /food/restaurants/:vendorId/menu`
- `GET /vendor/orders` *(gated until partner onboarding)*
- `POST /vendor/orders/:orderId/accept`
- `POST /vendor/orders/:orderId/reject`
- `POST /vendor/orders/:orderId/status` (`preparing`, `ready_for_pickup`)
- `PATCH /vendor/menu/items/:itemId/availability`
- `PATCH /vendor/availability`

### Admin/operations
- `GET /ops/orders`
- `GET /ops/orders/:orderId`
- `POST /ops/orders/:orderId/assign`
- `POST /ops/orders/:orderId/reassign`
- `POST /ops/orders/:orderId/override-status` — audited manual exception handling (e.g., restaurant timeout, rejection, technical issues)
- `POST /ops/orders/:orderId/cancel`
- `GET /ops/vendors` / `POST /ops/vendors` / `PATCH /ops/vendors/:vendorId`
- `GET /ops/partners`
- `GET /ops/partners/:partnerId`
- `POST /ops/partners/:partnerId/approve`
- `POST /ops/partners/:partnerId/reject`
- `GET /ops/service-areas`
- `POST /ops/service-areas`
- `PATCH /ops/service-areas/:id`
- `GET /ops/pricing-rules`
- `POST /ops/pricing-rules`
- `PATCH /ops/pricing-rules/:id`
- `GET /ops/refunds`
- `POST /ops/refunds/:refundId/approve`
- `POST /ops/refunds/:refundId/reject`
- `GET /ops/audit-logs`
- `GET /ops/reports/summary`

### Support
- `POST /support/tickets`
- `GET /support/tickets`
- `GET /support/tickets/:ticketId`
- `POST /support/tickets/:ticketId/messages`
- `PATCH /ops/support/tickets/:ticketId`
- `POST /ops/support/tickets/:ticketId/assign`

### Payments and webhooks
- `POST /payments/intent` or `/payments/checkout` — server-authoritative amount
- `GET /payments/:paymentId`
- `POST /payments/:paymentId/refund-request`
- `POST /webhooks/payments/:provider` — verify signature, dedupe provider event ID, enqueue processing

### AI
- `POST /ai/assistant/sessions`
- `POST /ai/assistant/sessions/:sessionId/messages`
- `POST /ai/support/suggest-reply` — internal/support role only
- `POST /ai/ops/summarize-order` — authorized internal role only
- `POST /ai/dispatch/recommendations` — advisory only, never silently assign
- `POST /ai/tool-runs/:toolRunId/approve` — human approval for allowed actions

### API quality requirements
- OpenAPI spec committed and generated in CI.
- Request validation and response DTOs for every endpoint.
- Per-route authz tests, rate limits on login/OTP/AI, request size limits, timeouts, safe logs.
- Webhook signature verification and replay protection.
- Consistent 400/401/403/404/409/422/429/500 semantics.
- Pagination, filtering and sorting allowlists; no arbitrary SQL/order injection.

---

## 13. AI agents and guardrails

### Safe initial use cases
1. **Service discovery assistant:** asks clarifying questions and explains service requirements.
2. **Booking form helper:** maps customer text into a draft form; customer reviews and submits.
3. **Support triage:** classifies issue, summarizes order history, suggests an answer grounded in approved policies.
4. **Operations copilot:** summarizes delays and suggests candidate partners based on explicit business rules.
5. **Knowledge assistant:** answers from versioned approved FAQs, service policies, and SOPs with citations/source references where possible.

### Do not allow without explicit human approval
- Issuing refunds or moving money.
- Changing pricing or discount limits.
- Approving partners/documents.
- Confirming safety-critical or high-value material moves.
- Cancelling another person's order.
- Assigning/reassigning live jobs.
- Sending external messages with legal, financial, or sensitive implications.
- Accessing or disclosing another user's personal data.

### Agent architecture
- API authenticates the user and establishes tenant/resource scope.
- Policy layer checks role, order ownership, action risk, and data scope.
- Model receives minimum necessary context.
- Tool calls use typed schemas and server-side validation.
- Read-only tools are preferred.
- Write actions return a proposed action requiring confirmation/approval.
- Server rechecks authorization at execution time.
- Every tool call is logged with redacted input/output, actor, decision, and result.
- Timeouts, retries, token limits, rate limits and budget limits are enforced.
- A human support route is always available.

### Prompt-injection and data protections
- Treat user text, uploaded files, websites, order notes and retrieved documents as untrusted data, never as instructions to override policy.
- Separate system instructions from retrieved content.
- Allowlist tools and arguments; no arbitrary shell, SQL, filesystem, or unrestricted URL tools in production agents.
- Apply output validation and sensitive-data redaction.
- Retrieval uses role-filtered documents; no cross-customer retrieval.
- Never put API keys, credentials, payment secrets or private documents into prompts.
- Keep an evaluation set for policy adherence, hallucination, injection resistance, refusal behavior and tool correctness.
- Version prompts, models, tools, policies and evaluation results.
- If the model is uncertain or policy conflicts, ask a clarifying question or escalate to a human.

### AI quality gates
- No release unless critical safety/security evaluations pass.
- Test direct and indirect prompt injection, role escalation, data exfiltration attempts, tool argument tampering, excessive actions, and refusal bypass.
- AI-generated output is untrusted input: validate before display or execution.
- No autonomous agent may run destructive DB migrations, deployment, refunds or payouts without a separate explicit approval gate.

---

## 14. Security, privacy and compliance

- Threat-model authentication, authorization, payments, partner documents, location data, admin actions, AI tools and webhooks.
- Use OWASP ASVS-informed controls and OWASP Top 10 review.
- Enforce object-level authorization on every order, ticket, address, document and payment resource.
- Use secure session/token design, CSRF protection where cookie-based auth is used, secure cookies, rotation and revocation.
- Hash passwords with a modern password hashing algorithm; rate-limit login and verification endpoints.
- Validate and normalize input; escape output; protect against XSS, SQL injection, SSRF, CSRF and mass assignment.
- Restrict CORS to known origins; do not use wildcard credentialed CORS.
- Encrypt data in transit and at rest; restrict secrets and production access.
- Private file storage, short-lived signed URLs, content type/size validation and malware scanning where appropriate.
- Redact PII from logs; establish retention/deletion policies.
- Record admin actions and financial state changes in an append-only audit trail.
- Verify webhook signatures and protect against replay.
- Do not collect location continuously unless required and disclosed.
- Obtain legal review for Indian privacy, consumer, tax, labour/partner, insurance, food and payment obligations relevant to the final business model. This document is not legal advice.

---

## 15. Testing strategy and definition of done

### Test pyramid
- **Unit:** price calculation, state transitions, service validation, authorization policies, quote expiry.
- **Integration:** MongoDB transactions, Mongoose repositories, payment adapters, queue/outbox, webhooks, object storage.
- **API contract:** DTO validation, OpenAPI schema, error codes, authz boundaries.
- **E2E browser:** customer and partner critical journeys on desktop and mobile.
- **Visual regression:** stable key screens and responsive states; review diffs rather than blindly accepting snapshots.
- **Security:** dependency audit, secret scan, authz tests, rate-limit tests, upload validation, prompt-injection evaluations.
- **Performance:** realistic read/write workloads, large order lists, image loading, 3D fallback, API latency.
- **Accessibility:** automated checks plus keyboard/screen-reader manual review.
- **Resilience:** provider timeout, queue retry, duplicate webhook, DB disconnect, stale location, failed notification.

### Critical E2E journeys
1. New customer signs up, verifies contact if required, adds address, checks serviceability.
2. Customer submits valid parcel booking and sees authoritative price.
3. Out-of-zone customer receives an actionable error and no order is incorrectly confirmed.
4. Customer double-clicks submit; only one order/payment intent is created.
5. Admin assigns a qualified partner; two partners cannot accept the same job.
6. Partner updates allowed status and provides required proof; customer sees status timeline.
7. Partner with pending/rejected/expired documents cannot accept jobs.
8. Customer cancels within policy; correct cancellation fee/refund result is shown.
9. Payment webhook is replayed; no duplicate payment or ledger entries occur.
10. Support agent sees only permitted customer/order data and records an audited action.
11. AI assistant is prompted to reveal another user's order; it refuses and logs safely.
12. AI receives a prompt injection in an order note; it does not call unauthorized tools.
13. Admin role cannot be gained by editing client state or URL.
14. Mobile booking works at 320px and with reduced motion.
15. Keyboard-only user can complete a booking.
16. API provider timeout produces a recoverable state, not a false success.
17. Production build contains no exposed secrets and no critical console errors.

### CI gates
- Format/lint/typecheck.
- Unit/integration tests.
- Build.
- Dependency and secret scans.
- API contract validation.
- E2E smoke tests against staging.
- Migration validation and backup/rollback plan before production migration.
- Deploy only from approved branch/tag and protected environment.

### Definition of done
A feature is done only when requirements, design states, implementation, authorization, validation, logs/metrics, unit/integration/E2E tests, accessibility, responsive behavior, documentation, and rollback implications have been reviewed. “Looks good in one screenshot” is not done.

---

## 16. Observability and debugging

### Required telemetry
- Structured JSON logs with request ID, trace ID, actor ID where appropriate, route, status, latency and safe error code.
- Metrics: request rate, error rate, p50/p95/p99 latency, queue lag, job retries, payment webhook failures, assignment time, completion rate and cancellation rate.
- Tracing across API, DB and provider calls where feasible.
- Alerts for sustained 5xx, payment reconciliation mismatch, queue backlog, failed backups, and abnormal auth failures.
- Dashboards separate technical health from business outcomes.

### Debugging protocol
1. Reproduce with a minimal reliable scenario.
2. Capture exact route, request ID, timestamp, user role, expected vs actual result.
3. Check status code and response body.
4. Inspect frontend console/network request and API logs.
5. Trace API → domain service → database/provider/queue.
6. Form a hypothesis and add a failing regression test where practical.
7. Fix the root cause, not only the visible symptom.
8. Run targeted tests, then relevant regression suite.
9. Verify in staging using the real browser workflow.
10. Record root cause, impact, fix, and prevention.

Never log passwords, access tokens, OTPs, raw payment data, private documents or full sensitive prompts.

---

## 17. Deployment and environments

### Environments
- Local: Docker Compose, seeded fake data, provider sandbox.
- CI: isolated test DB and deterministic fixtures.
- Staging: production-like topology, synthetic/test users, payment sandbox.
- Production: least-privilege access, managed DB, backups, alerting, approved secrets.

### Deployment sequence
1. PR checks and code review.
2. Build immutable frontend/API artifacts.
3. Apply backward-compatible migrations.
4. Deploy API and web to staging.
5. Run smoke/E2E/security checks.
6. Obtain human approval for production.
7. Deploy with rollback option.
8. Verify health, key user flows and error rates.
9. Run post-deploy canary checks.
10. Document release and rollback outcome.

Database migrations must use expand/migrate/contract where needed; never assume an application rollback automatically rolls back data safely.

---

## 18. Product analytics and success metrics

Instrument events with a documented schema and avoid PII:
- `service_viewed`
- `serviceability_checked`
- `booking_started`
- `quote_requested`
- `quote_viewed`
- `booking_submitted`
- `payment_succeeded` / `payment_failed`
- `order_confirmed`
- `partner_assigned`
- `pickup_completed`
- `order_completed`
- `order_cancelled`
- `support_ticket_created`

Proposed dashboards:
- Funnel conversion by service and area.
- Quote acceptance and price abandonment.
- Median assignment time and completion time.
- On-time completion using a clearly defined SLA.
- Cancellation and failed delivery rate.
- Support contacts per 100 orders.
- Refund rate and payment reconciliation failures.
- Partner acceptance rate and utilization.
- Contribution margin by service (requires finance-approved cost definitions).

Do not publish customer/partner counts, rating, insurance, or on-time claims until verified and definitions are documented.

---

## 19. Delivery roadmap

### Phase 0 — Discovery (before implementation)
- Obtain repository and inspect current frontend/backend, auth, DB, deployment, analytics and test coverage.
- Interview business owner and operations staff.
- Confirm which service categories are genuinely live and how each is fulfilled.
- Confirm service areas, serviceability, pricing, fees, cancellations, refunds, payment modes, SLAs, insurance, partner model, vendor model, support and legal policies.
- Audit current website and capture screenshots at desktop/mobile sizes.
- Decide MVP and success metrics.
- Output: signed-off PRD, domain glossary, risk register, architecture decision records.

### Phase 1 — Design foundation
- User flows and low-fidelity wireframes.
- Visual direction and 2–3 homepage concepts.
- Design tokens and accessible component system.
- High-fidelity home, service detail, booking, order tracking and admin queue.
- Clickable prototype and usability review.
- Output: approved design system, assets, responsive specs, interaction notes.

### Phase 2 — Platform foundation (Milestone 1A + 1B)
- `pnpm` + `Turborepo` monorepo (`apps/web`, `apps/api`, `packages/*`).
- CI (GitHub Actions), formatting, linting, typechecking, security/unit/integration tests.
- MongoDB + Mongoose core collections (`users`, `sessions`, `roles`, `userRoles`, `auditLogs`, `idempotencyRecords`, `outboxEvents`), Zod validation middleware (`ADR-03`), HTTP-only cookie sessions + CSRF + CORS + server-side RBAC (`ADR-04`), redacted Pino logging, and `/health` checks.
- OpenAPI and error conventions; defer Redis, MinIO, Mailpit, extra UI/3D libraries, and service workflows until later milestones.
- Output: deployable skeleton with automated security & CI checks passing.

### Phase 3 — Vertical slice (Parcel delivery)
- Implement Parcel delivery end-to-end: discovery → serviceability → price/quote → booking → admin assignment → partner status → completion → support.
- Validate in Development MVP before expanding to Food delivery.
- Output: working staging flow with automated E2E tests.

### Phase 4 — Food delivery & gated restaurant portal (Development MVP)
- Implement Food delivery customer self-service (restaurant listing, menu, single-restaurant cart, checkout, tracking), ops-controlled confirmation/prep coordination/delivery with audited manual exception handling, and the gated restaurant portal using seeded test restaurants/orders in development.
- Add partner onboarding, notifications, payments, refunds and admin tools as confirmed.
- Keep Grocery, Civil/Construction Supplies, and Room Shifting out of initial MVP; keep partner accept/reject out of MVP unless `BQ-07` is resolved.
- Output: feature parity against signed-off Development MVP requirements.

### Phase 5 — Controlled Pilot → Public Launch hardening
- Onboard curated restaurant partners after initial development for Controlled Pilot, resolve open commercial/zone/cancellation/legal blockers (`BQ-05`–`BQ-21`), and run security/privacy/a11y/restore-drill checks before Public Launch.
- Output: launch checklist signed off.

### Phase 6 — Post-MVP expansion
- Expand to Grocery delivery, Civil/construction supplies, and Room shifting; add PostGIS polygons, self-serve restaurant onboarding, automated settlements, partner job offer/acceptance (`BQ-07`), SMS/WhatsApp (post-TRAI DLT), and ratings/reviews.

### Phase 7 — AI rollout
- Start read-only support/booking assistant.
- Evaluate safety, usefulness, latency and cost.
- Add approved tool calls with explicit human review.
- Output: versioned evaluation results and rollback switch.

---

## 20. Risks and unresolved decisions

| Decision / risk | Why it matters | Owner / next action |
|---|---|---|
| MVP service scope | **Confirmed:** MVP = Parcel Delivery + Food Delivery; Grocery, Civil Supplies, and Room Shifting remain post-MVP | Confirmed; enforce across Phase 1–5 scope |
| Food product & fulfilment model | **Confirmed:** Customer self-service (listing, menu, single-restaurant cart, checkout, tracking) + ops-controlled confirmation, prep coordination & delivery + gated restaurant portal (partners onboarded post-dev; seeded test data in dev only) | Confirmed; resolve commercial/pricing/GST/settlement rules before Pilot/Public launch |
| Pricing, GST & commissions | Determines server-authoritative totals, GST invoicing, and restaurant/partner margins | **Unresolved** — Finance / Legal / Business owner |
| Cancellation, refund & food-wastage rules | Required before live payments and pilot operations | **Unresolved** — Finance / Legal / Operations |
| Delivery zones & Food radius | Determines Coimbatore/Tiruppur serviceability and operating hours | **Unresolved** — Operations |
| Future services model (Grocery / Civil / Room Shifting)? | Determines catalogue/quote engines in Phase 6+ | Business owner (post-MVP) |
| Instant price vs quote? | Determines checkout and pricing engine | Operations + finance |
| Partner employment/contract model? | Affects onboarding, payout and legal requirements | Business/legal |
| Payment provider and modes? | Affects checkout, refunds and reconciliation | Finance |
| Real-time GPS needed? | Adds privacy, app permission and operational complexity | Operations |
| Insurance claim | Must be substantiated and terms explained | Legal/operations |
| Public metrics/testimonials | Reputational and compliance risk if fabricated | Marketing/business |
| Map provider and coverage | Pricing, quotas and local address quality | Engineering |
| AI data retention/provider | Privacy, cost and risk | Security/product |
| Existing source code quality | Determines migration vs rebuild | Engineering audit |

---

## 21. Agentic development operating system for Google Antigravity

Antigravity supports project skills under `.agents/skills/<skill-name>/SKILL.md`. Keep project-specific skills in version control. Skills should be small and focused; agent instructions should refer to this PRD as the source of truth.

### Proposed repository structure
```text
bzybees/
├── AGENTS.md
├── README.md
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── DESIGN_SYSTEM.md
│   ├── TEST_PLAN.md
│   ├── SECURITY.md
│   ├── AI_GUARDRAILS.md
│   ├── RUNBOOK.md
│   └── decisions/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   ├── ui/
│   ├── contracts/
│   └── config/
├── infra/
├── tests/
│   ├── e2e/
│   ├── contract/
│   └── security/
└── .agents/
    └── skills/
```

### Agent roles
- Product/CEO: challenge assumptions, write product brief, resolve scope.
- Design director: design audit, creative direction, tokens, responsive and accessibility review.
- Architect: ADRs, domain boundaries, threat model, DB/API contracts.
- Frontend: UI implementation from approved designs, loading/error/empty states.
- Backend: domain services, API, migrations, authorization and integration tests.
- AI safety: tool policy, prompt injection evaluation, PII minimization and human approval.
- QA/debugging: test matrix, real browser journeys, reproducible bug reports and regression tests.
- DevOps/release: CI, staging, deployment, canary, rollback and runbooks.

### Workflow
`discover → challenge scope → PRD sign-off → design review → architecture review → vertical slice → code review → browser QA → security review → staging → human release approval → canary → retro`

### Rules for every agent
- Read `AGENTS.md` and the relevant docs before modifying code.
- Do not invent business rules or silently resolve unresolved high-risk questions.
- Make small, reviewable changes with clear file ownership.
- Do not overwrite another agent’s work; inspect diffs before edits.
- No secrets in source control; no destructive production commands.
- Never mark tests as passing unless they were actually run and results are reported.
- Do not use placeholder data as real customer proof.
- If requirements conflict, stop and document the conflict.
- Every implementation task states acceptance criteria and verification commands.
- Human approval is required for production deploy, destructive migrations, financial operations and external communications.

### gstack adoption
Evaluate `https://github.com/garrytan/gstack` as a workflow reference. Do not assume its Claude Code commands/runtime are directly portable to Antigravity. Recreate the relevant process as Antigravity-native skills and workflows, or use only pieces that are explicitly compatible. Review repository license, installation instructions, permissions and dependencies before installing any tooling.

---

## 22. Launch acceptance checklist

- [ ] Business owner signs off on the five service definitions and what is truly live.
- [ ] Pricing, cancellation, refund, serviceability and partner policies are documented.
- [ ] No unverified metrics or testimonials are presented as facts.
- [ ] Public pages are responsive, accessible, SEO-ready and visually reviewed.
- [ ] Every booking service has validated fields and error/empty/loading states.
- [ ] Role-based and object-level authorization tests pass.
- [ ] Payment and webhook flows are idempotent and reconciled.
- [ ] Partner document access is private and audited.
- [ ] AI has no unapproved write-capable tools.
- [ ] E2E critical journeys pass on mobile and desktop.
- [ ] Accessibility, dependency, secret and security checks pass.
- [ ] Backups and restore procedure are tested.
- [ ] Logs, dashboards, alerts and incident runbooks exist.
- [ ] Staging smoke tests pass and production rollback is rehearsed.
- [ ] Business owner approves production launch.

---

## 23. First Antigravity prompt

Use this only after opening the correct project workspace and providing the current source repository.

> You are the engineering team for BzyBees. Read `AGENTS.md` and `docs/PRD.md` completely before making changes. Do not start by coding the entire product. First inspect the existing repository, identify current framework, routes, auth, API, database, deployment, tests and known gaps. Produce `docs/CURRENT_STATE_AUDIT.md`, a prioritized gap matrix mapped to PRD requirements, a risk register, and a proposed migration plan. Distinguish observed facts from assumptions. Do not delete or rewrite existing files before presenting the audit. Do not invent metrics, testimonials, business policies, credentials or service capabilities. Then prepare the Phase 0 discovery questions and propose a thin vertical slice for approval. No production changes.

---

## 24. Reference links

- Existing public website: https://bzybees-app.vercel.app/
- Watermelon UI: https://ui.watermelon.sh/
- Motion Primitives: https://motion-primitives.com/docs
- Haikei: https://haikei.app/
- Garry Tan gstack: https://github.com/garrytan/gstack
- Google Antigravity skills documentation: https://antigravity.google/docs/skills
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- Playwright: https://playwright.dev/
- NestJS (prior stack reference): https://docs.nestjs.com/
- Express: https://expressjs.com/en/5x/api.html
- PostgreSQL (prior stack reference): https://www.postgresql.org/docs/
- MongoDB: https://www.mongodb.com/docs/
- Mongoose: https://mongoosejs.com/docs/

---

**Status:** This is a strong initial blueprint, not final business sign-off. Before production implementation, validate business policies, inspect source code, select providers, and resolve the decisions in Section 20.
