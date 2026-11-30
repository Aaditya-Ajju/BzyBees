# BzyBees — Open Business Questions & Decision Log

**Date:** 2026-11-30  
**Purpose:** Capture confirmed scope/product decisions alongside all remaining unresolved business, operational, financial, and legal decisions required before Pilot and Public Launch in Coimbatore and Tiruppur.  
**Rule (`product-discovery` skill):** Do not invent answers or mark unresolved questions as resolved without explicit owner confirmation.

---

## 1. Service Scope & Fulfilment Model

| ID | Status | Question / Decision | Why It Matters | Current Decision or Safe Default | Owner | Required Before |
|---|---|---|---|---|---|---|
| **BQ-01** | **CONFIRMED** | Which services are included in the initial MVP? | Defines MVP UI, schemas, dispatch rules, and public promises. | **Parcel Delivery + Food Delivery** only. **Grocery, Civil/Construction Supplies, and Room Shifting** remain post-MVP. | Business Owner | Confirmed |
| **BQ-02** | **CONFIRMED** | Which launch progression applies? | Separates engineering build from real restaurant onboarding & public release. | **Development MVP** (seeded test restaurants/orders; never exposed publicly) → **Controlled Pilot** → **Public Launch**. | Business Owner | Confirmed |
| **BQ-03** | **CONFIRMED (Product/Ops Model); COMMERCIALS UNRESOLVED** | What is the Food Delivery product and fulfilment model? | Determines portal architecture, order states, and ops intervention controls. | **Confirmed:** Customer self-service (restaurant listing, menu, single-restaurant cart, checkout, tracking) + gated Restaurant portal (partners onboarded post-dev) + Admin/Ops portal where BzyBees operations controls restaurant confirmation, prep coordination, delivery, and manual exception handling (timeout, rejection, tech issues) with audit logs. **Unresolved:** commercial terms, commissions, and payouts (`BQ-10`, `BQ-14`, `BQ-15`). | Business Owner | Product confirmed; Commercials before Pilot/Public Launch |
| **BQ-04** | **UNRESOLVED** | What happened to the existing website (`https://bzybees-app.vercel.app/`)? Is there a separate source repo, and are there any live domains, users, or bookings to migrate? | Determines whether any DNS cutover, URL redirects, or user/order data migration is needed. | Treat this workspace as a clean-slate build with zero data migration until proven otherwise. | Business Owner | Milestone 1 |
| **BQ-04b** | **DEFERRED (Post-MVP)** | For future roadmap services (Grocery, Civil/Construction Supplies, Room Shifting), what operating and pricing models apply? | Needed only when post-MVP expansion begins. | Out of MVP scope; resolve prior to Phase 6+. | Business Owner | Post-MVP |

---

## 2. Geography, Serviceability & Operations

| ID | Status | Question | Why It Matters | Default Safe Assumption | Owner | Required Before |
|---|---|---|---|---|---|---|
| **BQ-05** | **UNRESOLVED** | What are the exact launch zones/pincodes in **Coimbatore and Tiruppur**, maximum Food delivery radius, and whether inter-city Parcel trips (Coimbatore ↔ Tiruppur) are allowed? | Drives FR-02 serviceability validation and prevents unfulfillable Food orders over long distances. | Do not invent coverage; use configurable `service_areas` allowlists populated only with owner-confirmed pincodes/zones before Pilot Launch. | Operations | Parcel/Food Zone Setup (Pilot Gate) |
| **BQ-06** | **UNRESOLVED** | What are the operating hours and booking cut-offs for Parcel and Food (and per-restaurant cut-offs)? | Prevents bookings when no dispatchers, partners, or kitchens are active. | Configurable operating hours; restrict live bookings to confirmed windows prior to Pilot Launch. | Operations | Pilot Launch |
| **BQ-07** | **UNRESOLVED** | For MVP manual dispatch, can an assigned delivery partner **reject** an assignment, or does ops confirm availability before assigning? | Determines whether `partner/jobs/:id/reject` and automated fallback queues are needed in MVP. | Ops controls assignment/reassignment via `/ops/dispatch`; clarify partner reject rules before Milestone 2/3. | Operations | Milestone 2 |
| **BQ-08** | **UNRESOLVED** | What Proof of Delivery (POD) is required for Parcel vs. Food (recipient OTP, photo, signature), and what consent/retention rules apply to photos? | Affects partner mobile web UX, privacy, and dispute resolution. | Configurable POD per service (OTP low-PII baseline for development); confirm final POD & photo retention rules before Pilot Launch. | Operations / Legal | Milestone 2 / Pilot Gate |
| **BQ-09** | **UNRESOLVED** | Is live GPS tracking required in MVP or deferred to Phase 2? | Live GPS requires background location permissions, battery handling, privacy disclosures, and mobile-web limitations. | Defer live GPS map to Phase 2; MVP uses milestone status timeline (`order_events`). | Operations | Milestone 2 |

---

## 3. Pricing, Payments, Cancellations & Settlements

| ID | Status | Question | Why It Matters | Default Safe Assumption | Owner | Required Before |
|---|---|---|---|---|---|---|
| **BQ-10** | **UNRESOLVED** | What is the exact pricing, commission, and **GST** structure for **Parcel** (base fee, per-km, weight bands) and **Food** (restaurant menu markup vs. dine-in parity, platform commission %, delivery fee, packaging fee, small-order fee, GST Sec. 9(5) / e-commerce tax handling)? | Server-authoritative pricing (FR-04) and compliant Indian tax invoicing cannot go live without finance-approved formulas. | Use configurable `pricing_rules` with seeded test numbers in Development MVP only; block Pilot/Public checkout until Finance signs off. | Finance / Owner / CA | Pilot Launch |
| **BQ-11** | **UNRESOLVED** | What is the restaurant acceptance SLA (`vendor_timeout`) and how should ops coordinate non-responsive restaurants (phone call + manual ops confirmation vs. auto-cancel)? | BzyBees ops controls confirmation & prep coordination; exact timeout thresholds affect customer wait experience and exception queues. | Configurable timeout threshold in Development MVP; confirm operational SLA before Pilot Launch. | Operations | Milestone 3 / Pilot Gate |
| **BQ-12** | **UNRESOLVED** | Which payment methods are enabled for Pilot and Public Launch: **Online (UPI/Cards via Razorpay/Cashfree)**, **Cash on Delivery / Pay on Pickup**, or **Manual UPI/Invoice**? | PRD §5 prohibits enabling live payment gateway integration until merchant account and refund policy are confirmed. | Development MVP supports a sandbox/explicitly configured offline-manual test mode; live payment mode must be confirmed before Pilot Launch. | Finance / Owner | Pilot Launch |
| **BQ-13** | **UNRESOLVED** | Which Payment Aggregator account exists (e.g., Razorpay), and is the legal entity registered with GST/PAN/current bank account? | Payment gateway onboarding and RBI Payment Aggregator compliance (including marketplace settlement rules for Food) take days/weeks. | No gateway credentials exist yet. | Finance | Pilot Launch (if online pay) |
| **BQ-14** | **UNRESOLVED** | What are the **cancellation windows, cancellation fees, refund eligibility rules, and food-wastage liability rules** (e.g., customer cancel before vs. after `vendor_accepted`/`preparing`, or `vendor_rejected` / `delivery_failed`)? | Required before accepting online payments or publishing `/cancellation-refund`. | No automated refunds; human finance approval required for all refunds. | Finance / Legal | Pilot Launch |
| **BQ-15** | **UNRESOLVED** | How are **delivery partners** (employee vs. contractor, per-job payout, weekly settlement) and **restaurant partners** (commission deduction, `T+N` settlement cadence, tax deductions) settled? | Determines ledger accounting, TDS/TCS rules, and `settlements` execution. | Record immutable `ledger_entries` in Development MVP without automated payouts; manual settlements only after Finance defines terms. | Finance / Legal | Pilot / Public Launch |

---

## 4. Partner KYC, Trust, Legal & Marketing Claims

| ID | Status | Question | Why It Matters | Default Safe Assumption | Owner | Required Before |
|---|---|---|---|---|---|---|
| **BQ-16** | **UNRESOLVED** | Which exact **delivery-partner KYC** documents (Driving License, Vehicle RC, Insurance, PAN/Aadhaar) and **restaurant onboarding** documents (FSSAI, GST, bank cancelled cheque) are mandatory before activation? | Determines `partner_documents` / `vendors` verification checklists and expiry blocking. | Require document upload + review gating in code; do not onboard real partners until exact checklist is approved. | Operations / Legal | Pilot Launch |
| **BQ-17** | **UNRESOLVED** | What is the **prohibited items policy** for Parcel, what **allergy/food-safety disclaimer** applies to Food, and does any **insurance/liability cap** exist? | Current marketing site mentions insurance claims (PRD §2); unsubstantiated insurance promises create major legal exposure. | Do **not** advertise transit insurance unless an actual insurer policy & terms are provided. | Legal / Owner | Public copy / Pilot |
| **BQ-18** | **UNRESOLVED** | Can the business owner provide verifiable evidence for the existing site's claims (`50K+ customers`, `2K+ partners`, `99% on-time`, `4.9 rating`, testimonials), or should all of them be removed? | PRD §2 & §18 forbid publishing unverified metrics or fabricated testimonials. | **Exclude all unverified numbers and testimonials**; show only verifiable operational facts and policies. | Marketing / Owner | Phase 1 Design / Public Launch |
| **BQ-19** | **UNRESOLVED** | What languages are required for UI, notifications, and support in Coimbatore/Tiruppur (**English only** at launch, or **English + Tamil**)? | Affects i18n architecture (`next-intl`), font choices, and ops/support staffing. | Plan i18n-ready structure; confirm whether Tamil localization is MVP or post-MVP. | Product / Owner | Milestone 1 |
| **BQ-20** | **UNRESOLVED** | What is the **TRAI DLT** entity status for sending Indian transactional SMS (OTPs, order updates), and is a WhatsApp Business API account planned? | In India, commercial SMS OTPs/alerts are blocked by telecom operators without DLT Entity + Header + Template registration. | Use email + in-app notifications in Development MVP until DLT & SMS/WhatsApp accounts are verified. | Operations / Engineering | Pilot / Public Launch |
| **BQ-21** | **UNRESOLVED (LAUNCH BLOCKER)** | Has legal counsel reviewed **FSSAI** obligations for Food Delivery, **DPDP Act 2023** obligations (consent, retention/deletion for addresses, partner KYC, POD photos), and consumer/e-commerce/labour rules? | Required before processing real customer, restaurant, or partner data in Pilot or Public Launch. | Implement PII minimization, private storage, and retention hooks; block Pilot/Public launch until `/terms`, `/privacy`, `/cancellation-refund`, and FSSAI/DPDP posture are legally approved. | Legal / Owner | Pilot / Public Launch |
