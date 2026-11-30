# BzyBees — MongoDB Data Model

**Date:** 2026-11-30
**Status:** Proposed — awaiting implementation approval
**Stack:** MongoDB + Mongoose + TypeScript (MERN)

> **Important:** This document describes proposed collections and schemas only.
> No code, migrations, or database connections have been created yet.
> Do not invent pricing, delivery zones, cancellation rules, commission rates,
> or any other unresolved business policies. Those remain open (`BQ-05`–`BQ-21`).

---

## 1. Design Principles

### 1.1 Money — Integer Minor Units Only
All monetary amounts are stored as **integer fields in paise** (smallest INR unit).
- ₹100.00 = `10000`
- Field type: `Number` with Mongoose custom validator `Number.isInteger(v) && v >= 0`
- Currency stored explicitly alongside every monetary field: `currency: 'INR'`
- **Never** use `Float`, `Double`, or JavaScript `number` arithmetic on monetary totals without integer-safe rounding.

### 1.2 Timestamps
All documents include `createdAt` and `updatedAt` (Mongoose `timestamps: true`), stored and queried in **UTC**.

### 1.3 Soft Deletion
No hard `delete` on business records. Use `deletedAt?: Date` or `status` state machine transitions. `auditLogs` and `orderEvents` are **append-only** — no update or delete paths in application code.

### 1.4 References vs. Embedding

| Embed when… | Reference when… |
|---|---|
| Data is always read with the parent (e.g., price snapshot on an order) | Data is queried independently (e.g., a customer's full address book) |
| The subdocument set is bounded and small (e.g., order items ≤ ~20) | The subdocument set grows unboundedly (e.g., order events log) |
| The embedded data must be immutable after write (snapshot) | The referenced document is updated independently after the relationship is formed |

### 1.5 Transactions
MongoDB **multi-document transactions** require a **replica set** (or sharded cluster). A single-node replica set (`--replSet rs0`) is sufficient for local development and CI.

> **Local dev requirement:** `infra/docker/docker-compose.yml` must start MongoDB as a replica set, not a standalone instance. See §8 for the proposed Docker configuration notes.

**Not every operation needs a transaction.** Atomic single-document operations (`findOneAndUpdate` with preconditions) are sufficient and preferable for many writes:

| Use single-document atomic update | Use multi-document transaction |
|---|---|
| Toggle `vendor.acceptingOrders` | Transition `order.status` AND append to `orderEvents` AND insert `auditLog` |
| Revoke a session (`revokedAt`) | Accept a quote AND decrement inventory AND create ledger entry |
| Update a user profile field | Assign a partner AND update `order.assignedPartnerId` AND write `partnerAssignment` |
| Mark idempotency record `completed` | Confirm order AND write payment intent AND append outbox event |

### 1.6 Idempotency & Duplicate-Request Protection
Retryable state-changing endpoints (`POST /orders`, quote accept, payment intent) require an `Idempotency-Key` header. The API stores a document in `idempotencyRecords` with a unique compound index on `{ scope, idempotencyKey }`. On replay, it returns the cached response without re-executing the operation. If the same key is used with a different request hash, return `409 Conflict`.

---

## 2. Collections

### 2.1 `users`

**Purpose:** Platform identity — customers, partners, vendors, ops staff.

```
{
  _id:           ObjectId,            // platform user ID
  email:         String (unique, sparse, lowercase),
  phoneE164:     String (unique, sparse),  // E.164 format e.g. +919876543210
  passwordHash:  String,             // Argon2id hash — never log or expose
  displayName:   String,
  isActive:      Boolean,            // false = suspended/deactivated
  marketingConsentAt: Date | null,   // explicit opt-in; null = not consented
  createdAt:     Date,
  updatedAt:     Date,
}
```

**Constraints & indexes:**
- `{ email: 1 }` unique sparse — allows null (phone-only accounts)
- `{ phoneE164: 1 }` unique sparse — allows null (email-only accounts)
- Application-layer validator: at least one of `email` or `phoneE164` must be present
- `passwordHash` is **never** returned in API responses; Mongoose `select: false` on the field
- `isActive: false` → all sessions for this user are treated as revoked

---

### 2.2 `roles` & `userRoles`

**`roles`** — master list of platform roles (seeded at startup, not modified by application code):

```
{
  _id:   ObjectId,
  name:  String (unique),   // 'customer' | 'partner' | 'vendor' | 'ops' | 'support' | 'finance' | 'admin'
}
```

**`userRoles`** — assignment of roles to users (a user may hold multiple roles):

```
{
  _id:       ObjectId,
  userId:    ObjectId → users._id,
  roleId:    ObjectId → roles._id,
  grantedBy: ObjectId → users._id | null,  // null for self-registered customers
  grantedAt: Date,
}
```

**Constraints & indexes:**
- `{ userId: 1, roleId: 1 }` unique compound index — prevents duplicate assignment
- `{ userId: 1 }` index — fast role lookup per user on every authenticated request
- Roles are **never** supplied or trusted from the client. The session token resolves `userId`; roles are loaded from `userRoles` server-side.

---

### 2.3 `sessions`

**Purpose:** Server-managed revocable sessions (ADR-04).

```
{
  _id:         ObjectId,
  userId:      ObjectId → users._id,
  tokenHash:   String (unique),   // SHA-256 of the opaque random token in the cookie
  userAgent:   String,
  ipAddress:   String,            // stored for audit; PII — apply retention policy
  expiresAt:   Date,
  revokedAt:   Date | null,       // set on logout, password change, role change, or account suspension
  createdAt:   Date,
}
```

**Constraints & indexes:**
- `{ tokenHash: 1 }` unique index — O(1) token lookup on every authenticated request
- `{ userId: 1 }` index — efficient "revoke all sessions for user" on account suspension
- `{ expiresAt: 1 }` TTL index — MongoDB automatically deletes expired session documents
- A session is valid only if `revokedAt == null` AND `expiresAt > now`
- The raw token is sent to the client as an HTTP-only `Secure SameSite=Lax` cookie; only its hash is stored

---

### 2.4 `auditLogs`

**Purpose:** Append-only record of security-relevant and business-critical events.

```
{
  _id:        ObjectId,
  actorId:    ObjectId → users._id | null,   // null for system/unauthenticated events
  actorRole:  String,
  action:     String,    // e.g. 'user.login', 'order.status_override', 'partner.doc.viewed'
  resourceType: String,  // e.g. 'order', 'user', 'vendor', 'partnerDocument'
  resourceId: String,    // stringified ObjectId of the affected resource
  metadata:   Object,    // structured context — no PII, no secrets
  ipAddress:  String,
  requestId:  String,    // correlation ID from the request
  createdAt:  Date,
}
```

**Constraints & indexes:**
- `{ resourceType: 1, resourceId: 1, createdAt: -1 }` — audit trail per resource
- `{ actorId: 1, createdAt: -1 }` — audit trail per actor
- **No update or delete routes** exist for this collection in application code
- Database role for the application user should not have `delete` privilege on this collection in production

---

### 2.5 `idempotencyRecords`

**Purpose:** Prevent duplicate execution of retryable state-changing operations.

```
{
  _id:          ObjectId,
  scope:        String,    // e.g. 'order.create', 'quote.accept', 'payment.intent'
  idempotencyKey: String,  // client-supplied header value (UUID recommended)
  requestHash:  String,    // SHA-256 of canonical request body — detects payload mismatch
  status:       String,    // 'processing' | 'completed' | 'failed'
  responseBody: Object,    // cached response returned on replay
  createdAt:    Date,
  expiresAt:    Date,      // TTL — typically 24 hours
}
```

**Constraints & indexes:**
- `{ scope: 1, idempotencyKey: 1 }` unique compound index
- `{ expiresAt: 1 }` TTL index — automatic cleanup
- On conflict with same key but different `requestHash`: return `409`
- On conflict with same key and same `requestHash` while `status = 'processing'`: return `409` (retry too fast)
- On conflict with same key and same `requestHash` while `status = 'completed'`: return cached `responseBody`

---

### 2.6 `vendors` (Restaurants — Food MVP)

**Purpose:** Restaurant profile, menu metadata, and onboarding/test-data flags.

```
{
  _id:               ObjectId,
  name:              String,
  description:       String,
  logoUrl:           String | null,
  address: {
    line1:           String,
    landmark:        String | null,
    city:            String,
    pincode:         String,
    state:           String,
    coordinates: {
      latitude:      Number,
      longitude:     Number,
    } | null,
  },
  phoneNumber:       String,
  email:             String,
  onboardingStatus:  String,  // 'pending' | 'active' | 'suspended' | 'rejected'
  acceptingOrders:   Boolean,
  isTestSeed:        Boolean,  // true = development-only; NEVER shown in public/pilot listings
  cuisineTypes:      String[],
  serviceAreaPincodes: String[],  // pincodes this vendor can serve (MVP: pincode allowlist)
  operatingHours:    Object | null,  // structure TBD pending BQ-11
  createdAt:         Date,
  updatedAt:         Date,
}
```

**Constraints & indexes:**
- `{ isTestSeed: 1, onboardingStatus: 1 }` — compound index used by customer listing queries
- **Customer-facing queries MUST always include `isTestSeed: false`** outside the development environment
- `acceptingOrders` is managed by ops (not restaurant portal) until BQ-07/partner onboarding is resolved
- `operatingHours` structure left as `Object` pending BQ-11 resolution

**`catalogueItems`** (sub-collection or embedded array — TBD based on menu size):

> `[ASSUMPTION]` Menu items are embedded in the `vendors` document if menus are small and always read with the vendor. If menus grow large (>50 items) or need independent querying, extract to a separate `catalogueItems` collection. This decision is deferred to Phase 4 implementation.

---

### 2.7 `vendorUsers`

**Purpose:** Links platform `users` to `vendors` they can administer (gated portal access).

```
{
  _id:       ObjectId,
  vendorId:  ObjectId → vendors._id,
  userId:    ObjectId → users._id,
  role:      String,  // 'owner' | 'manager' | 'staff' — vendor-scoped role
  isActive:  Boolean,
  createdAt: Date,
  updatedAt: Date,
}
```

**Constraints & indexes:**
- `{ vendorId: 1, userId: 1 }` unique compound index
- `{ userId: 1 }` index — resolve which vendors a user can access on login

---

### 2.8 `orders`

**Purpose:** Single source of truth for each customer order. Covers both Parcel and Food MVPs.

```
{
  _id:            ObjectId,
  orderNumber:    String (unique),   // human-readable, e.g. 'BBP-20261130-00042'
  serviceType:    String,            // 'parcel' | 'food'
  customerId:     ObjectId → users._id,
  vendorId:       ObjectId | null,   // set for Food orders; null for Parcel
  serviceAreaId:  ObjectId → serviceAreas._id | null,

  // Status — per-service state machine (see §3)
  status:         String,

  // Immutable price snapshot — written at order confirmation, never updated
  // Values are UNRESOLVED pending BQ-10 (pricing/commissions/GST)
  priceSnapshot: {
    subtotalMinor:  Number,   // integer paise
    feesMinor:      Number,   // integer paise (delivery fee etc.)
    taxMinor:       Number,   // integer paise (GST — amount TBD per BQ-10)
    discountMinor:  Number,   // integer paise
    totalMinor:     Number,   // integer paise — server-authoritative, never client-supplied
    currency:       String,   // 'INR'
    breakdown:      Object,   // structured fee breakdown at time of confirmation
  } | null,                   // null until order is confirmed (draft stage)

  // Service-specific details — discriminated by serviceType
  serviceDetails: Object,     // Zod-validated discriminated union per serviceType (see §4)

  // Addresses — snapshot at order time (immutable after confirmation)
  pickupAddress:    Object | null,
  deliveryAddress:  Object,

  // Order items (Food only)
  items: [{
    catalogueItemId:  ObjectId,
    name:             String,   // snapshot — name at time of order
    quantity:         Number,   // positive integer
    unitPriceMinor:   Number,   // integer paise snapshot
    totalMinor:       Number,   // integer paise snapshot
  }],

  paymentStatus:    String,   // 'pending' | 'paid' | 'refund_pending' | 'refunded' | 'failed'
  paymentMode:      String | null,   // TBD pending BQ-12 (online/offline/COD)

  assignedPartnerId: ObjectId → users._id | null,
  specialInstructions: String | null,   // treated as untrusted user input in AI contexts

  createdAt:  Date,
  updatedAt:  Date,
}
```

**Constraints & indexes:**
- `{ orderNumber: 1 }` unique index
- `{ customerId: 1, createdAt: -1 }` — customer order history
- `{ vendorId: 1, status: 1 }` — vendor order queue (Food)
- `{ assignedPartnerId: 1, status: 1 }` — partner job list
- `{ status: 1, createdAt: -1 }` — ops order queue
- `priceSnapshot` is written once at confirmation and **never updated**. If a correction is needed, ops creates a new `ledgerEntries` adjustment record with an audit log entry.
- `totalMinor` is **always computed server-side** from `pricing_rules`; the client never supplies price values

---

### 2.9 `orderEvents`

**Purpose:** Append-only log of every order status transition and significant action.

```
{
  _id:        ObjectId,
  orderId:    ObjectId → orders._id,
  fromStatus: String | null,   // null for initial creation event
  toStatus:   String,
  actorId:    ObjectId → users._id | null,
  actorRole:  String,
  reasonCode: String | null,   // required for ops override transitions
  note:       String | null,   // internal ops note — never exposed to customer
  requestId:  String,
  createdAt:  Date,            // immutable — no updatedAt
}
```

**Constraints & indexes:**
- `{ orderId: 1, createdAt: 1 }` — ordered event timeline per order
- **No update or delete routes** in application code
- Written in the **same transaction** as the `orders.status` update that triggered it

---

### 2.10 `partnerAssignments`

**Purpose:** Tracks which delivery partner is assigned to an order and their progress states.

```
{
  _id:        ObjectId,
  orderId:    ObjectId → orders._id,
  partnerId:  ObjectId → users._id,
  status:     String,   // 'assigned' | 'arrived_at_pickup' | 'picked_up' | 'delivered' | 'reassigned' | 'failed'
  assignedAt: Date,
  updatedAt:  Date,
}
```

**Constraints & indexes:**
- `{ orderId: 1, status: 1 }` sparse unique index on active statuses (`assigned`, `arrived_at_pickup`, `picked_up`) — prevents double assignment
- `{ partnerId: 1, status: 1 }` — partner's active jobs
- Partner `accept`/`reject` endpoints are **excluded from the MVP** pending BQ-07 resolution

---

### 2.11 `partnerProfiles`

**Purpose:** Delivery-partner application, KYC status, and availability.

```
{
  _id:                ObjectId,
  userId:             ObjectId → users._id (unique),
  applicationStatus:  String,   // 'not_submitted' | 'pending_review' | 'approved' | 'rejected' | 'suspended'
  availabilityStatus: String,   // 'offline' | 'online' | 'busy'
  vehicleType:        String | null,   // TBD — no specific types invented
  serviceAreaPincodes: String[],
  documents: [{
    documentType:  String,   // 'driving_licence' | 'aadhaar' | 'rc_book' | 'photo'
    objectKey:     String,   // private S3 key — never a public URL
    status:        String,   // 'pending_review' | 'approved' | 'rejected' | 'expired'
    expiresAt:     Date | null,
    reviewedBy:    ObjectId | null,
    reviewedAt:    Date | null,
  }],
  createdAt:  Date,
  updatedAt:  Date,
}
```

**Constraints & indexes:**
- `{ userId: 1 }` unique index
- `{ applicationStatus: 1, availabilityStatus: 1 }` — dispatch candidate queries
- Document `objectKey` values are **never** returned as plain URLs; always generate short-lived signed S3 URLs server-side with an audit log entry

---

### 2.12 `serviceAreas`

**Purpose:** Coimbatore/Tiruppur pincode allowlists for MVP serviceability (ADR-05).

```
{
  _id:            ObjectId,
  name:           String,   // e.g. 'Coimbatore Central', 'Tiruppur'
  city:           String,
  allowedPincodes: String[],
  serviceTypes:   String[],  // which services are active in this area: ['parcel', 'food']
  isActive:       Boolean,
  boundaryGeoJSON: Object | null,  // reserved for Phase 6 geospatial polygon; null in MVP
  createdAt:      Date,
  updatedAt:      Date,
}
```

**Constraints & indexes:**
- `{ allowedPincodes: 1 }` multikey index — fast pincode lookup
- `{ isActive: 1, serviceTypes: 1 }` — active area queries

---

### 2.13 `outboxEvents`

**Purpose:** Transactional outbox for reliable async notifications (email/in-app/SMS — Phase 4+).

```
{
  _id:        ObjectId,
  eventType:  String,   // e.g. 'order.confirmed', 'order.assigned', 'partner.approved'
  payload:    Object,
  status:     String,   // 'pending' | 'processing' | 'delivered' | 'failed'
  attempts:   Number,
  lastError:  String | null,
  createdAt:  Date,
  processedAt: Date | null,
}
```

**Constraints & indexes:**
- `{ status: 1, createdAt: 1 }` — pending event polling / BullMQ pickup
- Written in the **same transaction** as the triggering business event (order status change, etc.)

---

### 2.14 `paymentEvents` & `ledgerEntries`

**`paymentEvents`** — raw idempotent log of payment provider webhooks:

```
{
  _id:               ObjectId,
  providerEventId:   String (unique),   // from provider — deduplication key
  provider:          String,            // e.g. 'razorpay'
  eventType:         String,
  rawPayload:        Object,
  processedAt:       Date | null,
  createdAt:         Date,
}
```

**`ledgerEntries`** — append-only financial ledger:

```
{
  _id:          ObjectId,
  orderId:      ObjectId → orders._id,
  entryType:    String,   // 'charge' | 'refund' | 'adjustment'
  amountMinor:  Number,   // integer paise; negative for refunds/credits
  currency:     String,   // 'INR'
  description:  String,
  actorId:      ObjectId | null,
  createdAt:    Date,     // immutable
}
```

**Constraints & indexes:**
- `paymentEvents`: `{ providerEventId: 1 }` unique index — webhook deduplication
- `ledgerEntries`: `{ orderId: 1, createdAt: 1 }` — per-order financial history
- Both collections are **append-only** — no update or delete routes in application code

---

## 3. Order State Machines

### 3.1 Parcel Order States

```
draft
  → awaiting_payment   (if online payment mode — pending BQ-12)
  → confirmed
  → assigned
  → picked_up
  → delivered          ✓ terminal success
  → cancelled          ✓ terminal
  → assignment_failed  ✓ terminal (ops retry path)
  → delivery_failed    ✓ terminal
  → disputed
  → refund_pending
  → refunded           ✓ terminal
```

### 3.2 Food Order States

```
draft
  → awaiting_payment   (if online payment mode — pending BQ-12)
  → placed             (ops confirms with restaurant)
  → vendor_accepted    (ops records restaurant has accepted)
  → preparing
  → ready_for_pickup
  → picked_up
  → delivered          ✓ terminal success
  → vendor_rejected    (ops exception — recorded with reason code)
  → vendor_timeout     (ops exception — recorded with reason code)
  → cancelled          ✓ terminal
  → delivery_failed    ✓ terminal
  → disputed
  → refund_pending
  → refunded           ✓ terminal
```

> **Note:** `vendor_rejected` and `vendor_timeout` are ops-initiated recovery states, not automated. BzyBees operations controls restaurant confirmation and coordinates manually in MVP. Partner accept/reject (`partner_accepted` state) is excluded from MVP pending BQ-07.

### 3.3 Partner Assignment States (tracked in `partnerAssignments`, not `orders.status`)

```
assigned → arrived_at_pickup → picked_up → delivered
         → reassigned (ops override)
         → failed
```

---

## 4. Zod-Validated `serviceDetails` Payloads

Stored as an embedded object in `orders.serviceDetails`. The backend validates the discriminated union via `packages/contracts` before writing.

```typescript
// packages/contracts/src/orders.ts (proposed — not yet created)

const ParcelServiceDetails = z.object({
  serviceType: z.literal('parcel'),
  packageDescription: z.string().max(500),
  estimatedWeightKg: z.number().positive().optional(),
  isFragile: z.boolean(),
});

const FoodServiceDetails = z.object({
  serviceType: z.literal('food'),
  vendorId: z.string(),   // validated ObjectId string
  deliveryInstructions: z.string().max(300).optional(),
});

export const ServiceDetailsSchema = z.discriminatedUnion('serviceType', [
  ParcelServiceDetails,
  FoodServiceDetails,
]);
```

---

## 5. Development-Only Seeded Data

Seeded test restaurants and orders exist **only** for the Development MVP phase.

### Safeguards
1. All seeded vendors have `isTestSeed: true`.
2. The customer-facing `/api/v1/vendors` route **always** appends `{ isTestSeed: false }` to its query unless `NODE_ENV === 'development'` **and** an explicit `X-Allow-Test-Seeds: 1` header is present (ops/admin tool only).
3. Seeded orders have `orderNumber` prefixed with `TEST-` to make accidental leakage detectable.
4. The seed script (`packages/db/src/seed.ts`) is callable only in `development` or `test` environments — it checks `NODE_ENV` and throws if called in `production` or `staging`.
5. AuthZ integration tests explicitly assert that `GET /api/v1/vendors` in a production-like configuration returns `0` test-seed documents.

---

## 6. Transaction Boundaries

| Operation | Atomic strategy |
|---|---|
| User registration | Single-document insert (`users`) + separate `userRoles` insert (two operations; acceptable — partial failure leaves orphaned role, cleaned by background job or retry) |
| Login / session creation | Single-document insert (`sessions`) — no transaction needed |
| Logout / session revocation | Single-document `findOneAndUpdate` on `sessions` — no transaction needed |
| Order creation (`draft`) | Single-document insert (`orders`) — no transaction needed |
| Order confirmation (status transition) | **Multi-document transaction:** update `orders.status`, append `orderEvents`, append `outboxEvents` |
| Partner assignment | **Multi-document transaction:** update `orders.assignedPartnerId` + `orders.status`, insert `partnerAssignments`, append `orderEvents`, append `auditLogs` |
| Ops status override | **Multi-document transaction:** update `orders.status`, append `orderEvents` with `reasonCode`, append `auditLogs` |
| Payment webhook processing | **Multi-document transaction:** insert `paymentEvents` (deduplicated), update `orders.paymentStatus`, append `ledgerEntries`, append `outboxEvents` |
| Idempotency record creation | Single-document insert with unique index — MongoDB upsert behavior handles concurrency |

### Retry Behavior
- Transient `WriteConflict` errors from optimistic concurrency (Mongoose transactions under contention) are retried up to 3 times with exponential backoff.
- If all retries are exhausted, return `409 Conflict` with a structured error envelope.
- Operations that require `Idempotency-Key` will safely replay if the key is present and the request hash matches.

---

## 7. Required Indexes Summary

| Collection | Index | Type | Purpose |
|---|---|---|---|
| `users` | `{ email: 1 }` | Unique sparse | Login by email |
| `users` | `{ phoneE164: 1 }` | Unique sparse | Login by phone |
| `sessions` | `{ tokenHash: 1 }` | Unique | Auth lookup |
| `sessions` | `{ userId: 1 }` | — | Revoke all user sessions |
| `sessions` | `{ expiresAt: 1 }` | TTL | Auto-expiry |
| `userRoles` | `{ userId: 1, roleId: 1 }` | Unique | Prevent duplicate assignment |
| `userRoles` | `{ userId: 1 }` | — | Role resolution |
| `idempotencyRecords` | `{ scope: 1, idempotencyKey: 1 }` | Unique | Deduplication |
| `idempotencyRecords` | `{ expiresAt: 1 }` | TTL | Auto-expiry |
| `auditLogs` | `{ resourceType: 1, resourceId: 1, createdAt: -1 }` | — | Audit trail |
| `vendors` | `{ isTestSeed: 1, onboardingStatus: 1 }` | — | Customer listing |
| `vendorUsers` | `{ vendorId: 1, userId: 1 }` | Unique | Portal access |
| `vendorUsers` | `{ userId: 1 }` | — | User → vendor resolution |
| `orders` | `{ orderNumber: 1 }` | Unique | Lookup by number |
| `orders` | `{ customerId: 1, createdAt: -1 }` | — | Customer history |
| `orders` | `{ vendorId: 1, status: 1 }` | — | Vendor order queue |
| `orders` | `{ assignedPartnerId: 1, status: 1 }` | — | Partner jobs |
| `orders` | `{ status: 1, createdAt: -1 }` | — | Ops queue |
| `orderEvents` | `{ orderId: 1, createdAt: 1 }` | — | Order timeline |
| `partnerAssignments` | `{ orderId: 1, status: 1 }` | Unique sparse (active) | Prevent double assign |
| `partnerProfiles` | `{ userId: 1 }` | Unique | Partner profile lookup |
| `serviceAreas` | `{ allowedPincodes: 1 }` | Multikey | Serviceability check |
| `paymentEvents` | `{ providerEventId: 1 }` | Unique | Webhook deduplication |
| `ledgerEntries` | `{ orderId: 1, createdAt: 1 }` | — | Financial history |
| `outboxEvents` | `{ status: 1, createdAt: 1 }` | — | Queue processing |

---

## 8. Docker Development Setup Notes (Proposed — Not Yet Created)

> No Docker files have been created yet. This section describes what `infra/docker/docker-compose.yml` should contain when it is built.

MongoDB **must** run as a replica set for multi-document transaction support:

```yaml
# infra/docker/docker-compose.yml (proposed)
services:
  mongo:
    image: mongo:7
    command: ["--replSet", "rs0", "--bind_ip_all"]
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "rs.status().ok"]
      interval: 5s
      retries: 10

  mongo-init:
    image: mongo:7
    depends_on:
      mongo:
        condition: service_healthy
    command: >
      mongosh --host mongo --eval
      "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] })"
    restart: "no"

volumes:
  mongo_data:
```

**Connection string for local dev (`.env.example`):**
```
MONGODB_URI=mongodb://localhost:27017/bzybees?replicaSet=rs0
```

**CI (GitHub Actions):** Use the `mongo` service with `--replSet rs0` and an `rs.initiate()` step, or use the `mongodb/mongodb-github-action` with `replica-set: rs0`.

> **Never start a standalone MongoDB (without `--replSet`) for integration tests that require transactions.** The CI job should assert replica set membership before running the test suite.

---

## 9. Unresolved Business Decisions Affecting the Data Model

| Field / Collection | Blocked by | Impact |
|---|---|---|
| `priceSnapshot.taxMinor` structure | BQ-10 (GST/commissions) | Cannot finalize GST line-item breakdown |
| `orders.paymentMode` allowed values | BQ-12 (payment mode — online/COD/offline) | Cannot define enum |
| `orders.paymentStatus` for COD flow | BQ-12 | COD flow differs from prepaid |
| `vendors.operatingHours` structure | BQ-11 (operating hours / vendor timeout) | Schema left as `Object` |
| `serviceAreas` pincode lists | BQ-05 (Coimbatore/Tiruppur zones) | Cannot define real values; seeded with placeholder zones only |
| `partnerProfiles.vehicleType` enum | No BQ — not yet defined | Left as `String` |
| `partnerAssignments` accept/reject states | BQ-07 (partner accept/reject in MVP) | States excluded from MVP; schema reserved |
| `ledgerEntries` commission/settlement fields | BQ-15, BQ-16 (settlements) | Deferred to Phase 6 |
| Cancellation policy enforcement | BQ-14 (cancellation/refund rules) | No `cancellationFeeMinor` field until policy confirmed |

---

*This document describes proposed collections and indexes only. No code, database connections, containers, or external accounts have been created.*
