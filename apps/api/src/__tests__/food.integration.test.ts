import { ROLES, type Role } from '@bzybees/contracts';
import {
  AuditLogModel,
  connectDatabase,
  disconnectDatabase,
  initializeDatabase,
  MenuItemModel,
  OrderEventModel,
  OrderModel,
  PartnerAssignmentModel,
  RoleModel,
  SessionModel,
  UserModel,
  UserRoleModel,
  VendorModel,
  VendorUserModel,
} from '@bzybees/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadApiConfig } from '../common/env.js';
import { hashPassword } from '../modules/identity/password.js';

const mongoUri = process.env['MONGODB_URI'];
const describeIfMongo = mongoUri ? describe : describe.skip;

const FOOD_TEST_EMAILS = [
  'food-cust-a@example.com',
  'food-cust-b@example.com',
  'food-vendor-1@example.com',
  'food-vendor-2@example.com',
  'food-partner-1@example.com',
  'food-partner-2@example.com',
  'food-ops@example.com',
];

async function createUser(email: string, displayName: string, roleName: Role): Promise<string> {
  const passwordHash = await hashPassword('FoodTest#123');
  const user = await UserModel.create({ email, displayName, passwordHash, isActive: true });
  const role = await RoleModel.findOne({ name: roleName }).lean();
  if (!role) throw new Error(`Missing role ${roleName}`);
  await UserRoleModel.create({ userId: user._id, roleId: role._id, grantedBy: null });
  return user._id.toString();
}

async function loginAs(app: ReturnType<typeof createApp>, email: string) {
  const agent = request.agent(app);
  const csrf = ((await agent.get('/api/v1/auth/csrf')).body as { data: { csrfToken: string } }).data
    .csrfToken;
  const res = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrf)
    .send({ email, password: 'FoodTest#123' });
  expect(res.status).toBe(200);
  return agent;
}

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const res = await agent.get('/api/v1/auth/csrf');
  return (res.body as { data: { csrfToken: string } }).data.csrfToken;
}

const DELIVERY_ADDR = {
  contactName: 'Food Customer',
  contactPhone: '+919876543210',
  line1: '50 Race Course Road',
  city: 'Coimbatore',
  pincode: '641018',
};

describeIfMongo('Food Delivery vertical slice integration', () => {
  let app: ReturnType<typeof createApp>;
  let custAId = '';
  let vendor1Id = '';
  let pendingVendorId = '';
  let pausedVendorId = '';
  let seedVendorId = '';
  let item1Id = '';
  let unavailItemId = '';
  let item2Id = '';
  let partner1Id = '';
  let custAAgent: ReturnType<typeof request.agent>;
  let custBAgent: ReturnType<typeof request.agent>;
  let v1Agent: ReturnType<typeof request.agent>;
  let v2Agent: ReturnType<typeof request.agent>;
  let p1Agent: ReturnType<typeof request.agent>;
  let p2Agent: ReturnType<typeof request.agent>;
  let opsAgent: ReturnType<typeof request.agent>;

  async function cleanup() {
    const users = await UserModel.find({ email: { $in: FOOD_TEST_EMAILS } }).lean();
    const userIds = users.map((u) => u._id);
    const vendors = await VendorModel.find({
      name: { $regex: /^TestFood-/ },
    }).lean();
    const vendorIds = vendors.map((v) => v._id);
    const orders = await OrderModel.find({
      $or: [{ customerId: { $in: userIds } }, { vendorId: { $in: vendorIds } }],
    }).lean();
    const orderIds = orders.map((o) => o._id);

    await PartnerAssignmentModel.deleteMany({ orderId: { $in: orderIds } });
    await OrderEventModel.deleteMany({ orderId: { $in: orderIds } });
    await OrderModel.deleteMany({ _id: { $in: orderIds } });
    await MenuItemModel.deleteMany({ vendorId: { $in: vendorIds } });
    await VendorUserModel.deleteMany({
      $or: [{ vendorId: { $in: vendorIds } }, { userId: { $in: userIds } }],
    });
    await VendorModel.deleteMany({ _id: { $in: vendorIds } });
    await SessionModel.deleteMany({ userId: { $in: userIds } });
    await UserRoleModel.deleteMany({ userId: { $in: userIds } });
    await AuditLogModel.deleteMany({ actorId: { $in: userIds } });
    await UserModel.deleteMany({ _id: { $in: userIds } });
  }

  beforeAll(async () => {
    if (!mongoUri) return;
    await connectDatabase(mongoUri);
    await initializeDatabase();
    await cleanup();

    custAId = await createUser('food-cust-a@example.com', 'Food Cust A', ROLES.CUSTOMER);
    await createUser('food-cust-b@example.com', 'Food Cust B', ROLES.CUSTOMER);
    const v1UserId = await createUser('food-vendor-1@example.com', 'Vendor 1', ROLES.VENDOR);
    const v2UserId = await createUser('food-vendor-2@example.com', 'Vendor 2', ROLES.VENDOR);
    partner1Id = await createUser('food-partner-1@example.com', 'Food Partner 1', ROLES.PARTNER);
    await createUser('food-partner-2@example.com', 'Food Partner 2', ROLES.PARTNER);
    await createUser('food-ops@example.com', 'Food Ops', ROLES.OPS);

    const v1 = await VendorModel.create({
      name: 'TestFood-Kovai Kitchen',
      description: 'South Indian meals',
      city: 'Coimbatore',
      pincode: '641018',
      cuisineTypes: ['South Indian'],
      onboardingStatus: 'active',
      acceptingOrders: true,
      isTestSeed: false,
    });
    vendor1Id = v1._id.toString();

    const v2 = await VendorModel.create({
      name: 'TestFood-Tiruppur Tiffins',
      city: 'Tiruppur',
      pincode: '641601',
      onboardingStatus: 'active',
      acceptingOrders: true,
      isTestSeed: false,
    });

    const vPending = await VendorModel.create({
      name: 'TestFood-Pending',
      city: 'Coimbatore',
      pincode: '641001',
      onboardingStatus: 'pending',
      acceptingOrders: true,
      isTestSeed: false,
    });
    pendingVendorId = vPending._id.toString();

    const vPaused = await VendorModel.create({
      name: 'TestFood-Paused',
      city: 'Coimbatore',
      pincode: '641001',
      onboardingStatus: 'active',
      acceptingOrders: false,
      isTestSeed: false,
    });
    pausedVendorId = vPaused._id.toString();

    const vSeed = await VendorModel.create({
      name: 'TestFood-SeededOnly',
      city: 'Coimbatore',
      pincode: '641001',
      onboardingStatus: 'active',
      acceptingOrders: true,
      isTestSeed: true,
    });
    seedVendorId = vSeed._id.toString();

    await VendorUserModel.create({ vendorId: v1._id, userId: v1UserId, storeRole: 'owner' });
    await VendorUserModel.create({ vendorId: v2._id, userId: v2UserId, storeRole: 'owner' });

    const m1 = await MenuItemModel.create({
      vendorId: v1._id,
      categoryName: 'Mains',
      name: 'Mini Tiffin',
      priceMinor: 12000,
      isAvailable: true,
    });
    item1Id = m1._id.toString();

    const mUnavail = await MenuItemModel.create({
      vendorId: v1._id,
      categoryName: 'Mains',
      name: 'Sold Out Item',
      priceMinor: 5000,
      isAvailable: false,
    });
    unavailItemId = mUnavail._id.toString();

    const m2 = await MenuItemModel.create({
      vendorId: v2._id,
      categoryName: 'Mains',
      name: 'Other Vendor Item',
      priceMinor: 9000,
      isAvailable: true,
    });
    item2Id = m2._id.toString();

    const config = loadApiConfig({
      NODE_ENV: 'test',
      MONGODB_URI: mongoUri,
      CORS_ORIGIN: 'http://localhost:5173',
    });
    app = createApp({ config, enableHttpLogging: false });

    custAAgent = await loginAs(app, 'food-cust-a@example.com');
    custBAgent = await loginAs(app, 'food-cust-b@example.com');
    v1Agent = await loginAs(app, 'food-vendor-1@example.com');
    v2Agent = await loginAs(app, 'food-vendor-2@example.com');
    p1Agent = await loginAs(app, 'food-partner-1@example.com');
    p2Agent = await loginAs(app, 'food-partner-2@example.com');
    opsAgent = await loginAs(app, 'food-ops@example.com');
  });

  afterAll(async () => {
    if (mongoUri) {
      await cleanup();
    }
    await disconnectDatabase();
  });

  it('enforces vendor gating, test-seed isolation, server pricing/snapshots, RBAC, and decoupled dispatch', async () => {
    // Unauthenticated POST /food/orders -> 401 (after CSRF or 403 without CSRF)
    expect((await request(app).get('/api/v1/food/orders')).status).toBe(401);

    // Default vendor listing excludes isTestSeed=true, pending, and returns active non-seed
    const publicVendors = await request(app).get('/api/v1/food/vendors');
    expect(publicVendors.status).toBe(200);
    const vendorIds = (publicVendors.body as { data: { vendors: { id: string }[] } }).data.vendors.map(
      (v) => v.id,
    );
    expect(vendorIds).toContain(vendor1Id);
    expect(vendorIds).not.toContain(seedVendorId);
    expect(vendorIds).not.toContain(pendingVendorId);

    // Test seed visible in non-prod only with explicit header
    const devSeedVendors = await request(app)
      .get('/api/v1/food/vendors')
      .set('X-Allow-Test-Seeds', '1');
    const devSeedIds = (
      devSeedVendors.body as { data: { vendors: { id: string }[] } }
    ).data.vendors.map((v) => v.id);
    expect(devSeedIds).toContain(seedVendorId);

    const custACsrf = await getCsrf(custAAgent);

    // CSRF required
    expect(
      (
        await custAAgent.post('/api/v1/food/orders').send({
          vendorId: vendor1Id,
          deliveryAddress: DELIVERY_ADDR,
          items: [{ menuItemId: item1Id, quantity: 1 }],
        })
      ).status,
    ).toBe(403);

    // Rejects unapproved/paused vendor, unavailable item, and cross-restaurant item
    expect(
      (
        await custAAgent
          .post('/api/v1/food/orders')
          .set('X-CSRF-Token', custACsrf)
          .send({
            vendorId: pendingVendorId,
            deliveryAddress: DELIVERY_ADDR,
            items: [{ menuItemId: item1Id, quantity: 1 }],
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await custAAgent
          .post('/api/v1/food/orders')
          .set('X-CSRF-Token', custACsrf)
          .send({
            vendorId: pausedVendorId,
            deliveryAddress: DELIVERY_ADDR,
            items: [{ menuItemId: item1Id, quantity: 1 }],
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await custAAgent
          .post('/api/v1/food/orders')
          .set('X-CSRF-Token', custACsrf)
          .send({
            vendorId: vendor1Id,
            deliveryAddress: DELIVERY_ADDR,
            items: [{ menuItemId: unavailItemId, quantity: 1 }],
          })
      ).status,
    ).toBe(400);

    expect(
      (
        await custAAgent
          .post('/api/v1/food/orders')
          .set('X-CSRF-Token', custACsrf)
          .send({
            vendorId: vendor1Id,
            deliveryAddress: DELIVERY_ADDR,
            items: [
              { menuItemId: item1Id, quantity: 1 },
              { menuItemId: item2Id, quantity: 1 },
            ],
          })
      ).status,
    ).toBe(400);

    // Mass-assignment attempt (forged priceSnapshot/customerId/status) is ignored; server computes 2 * 12000 = 24000
    const createRes = await custAAgent
      .post('/api/v1/food/orders')
      .set('X-CSRF-Token', custACsrf)
      .send({
        vendorId: vendor1Id,
        deliveryAddress: DELIVERY_ADDR,
        items: [{ menuItemId: item1Id, quantity: 2 }],
        customerId: '000000000000000000000000',
        status: 'delivered',
        priceSnapshot: { totalMinor: 1 },
      });
    expect(createRes.status).toBe(201);
    const created = (
      createRes.body as {
        data: {
          order: {
            id: string;
            customerId: string;
            status: string;
            priceSnapshot: { totalMinor: number };
            items: { name: string; unitPriceMinor: number }[];
          };
        };
      }
    ).data.order;
    expect(created.customerId).toBe(custAId);
    expect(created.status).toBe('placed');
    expect(created.priceSnapshot.totalMinor).toBe(24000);
    expect(created.items[0]).toMatchObject({ name: 'Mini Tiffin', unitPriceMinor: 12000 });

    // Editing menu item price later does NOT alter historical order snapshot
    await MenuItemModel.updateOne(
      { _id: item1Id },
      { $set: { priceMinor: 99900, name: 'Renamed' } },
    );
    const fetchedAfterMenuEdit = await custAAgent.get(`/api/v1/food/orders/${created.id}`);
    expect(
      (
        fetchedAfterMenuEdit.body as {
          data: { order: { priceSnapshot: { totalMinor: number }; items: { name: string }[] } };
        }
      ).data.order,
    ).toMatchObject({
      priceSnapshot: { totalMinor: 24000 },
      items: [{ name: 'Mini Tiffin' }],
    });

    // Cross-customer isolation
    expect((await custBAgent.get(`/api/v1/food/orders/${created.id}`)).status).toBe(403);
    expect(
      ((await custBAgent.get('/api/v1/food/orders')).body as { data: { orders: unknown[] } }).data
        .orders,
    ).toHaveLength(0);

    // Partner cannot access vendor or ops endpoints -> 403
    expect((await p1Agent.get('/api/v1/food/vendor/orders')).status).toBe(403);
    expect((await p1Agent.get('/api/v1/food/ops/orders')).status).toBe(403);

    // Cross-restaurant isolation: Vendor 2 cannot see or mutate Vendor 1's order
    expect(
      ((await v2Agent.get('/api/v1/food/vendor/orders')).body as { data: { orders: unknown[] } })
        .data.orders,
    ).toHaveLength(0);
    expect((await v2Agent.get(`/api/v1/food/orders/${created.id}`)).status).toBe(403);
    const v2Csrf = await getCsrf(v2Agent);
    expect(
      (
        await v2Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', v2Csrf)
          .send({ status: 'vendor_accepted' })
      ).status,
    ).toBe(403);

    // Ops concurrent partner assignment race -> [200, 409] without changing kitchen status ('placed')
    const opsCsrf = await getCsrf(opsAgent);
    const [a1, a2] = await Promise.all([
      opsAgent
        .post(`/api/v1/food/ops/orders/${created.id}/assign`)
        .set('X-CSRF-Token', opsCsrf)
        .send({ partnerId: partner1Id }),
      opsAgent
        .post(`/api/v1/food/ops/orders/${created.id}/assign`)
        .set('X-CSRF-Token', opsCsrf)
        .send({ partnerId: partner1Id }),
    ]);
    expect([a1.status, a2.status].sort()).toEqual([200, 409]);

    // Vendor 1 cannot skip vendor_accepted -> ready_for_pickup -> 409
    const v1Csrf = await getCsrf(v1Agent);
    expect(
      (
        await v1Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', v1Csrf)
          .send({ status: 'ready_for_pickup' })
      ).status,
    ).toBe(409);

    // Partner 1 cannot pick up before ready_for_pickup -> 409
    const p1Csrf = await getCsrf(p1Agent);
    expect(
      (
        await p1Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', p1Csrf)
          .send({ status: 'picked_up' })
      ).status,
    ).toBe(409);

    // Vendor 1 progresses placed -> vendor_accepted -> preparing -> ready_for_pickup
    for (const nextStatus of ['vendor_accepted', 'preparing', 'ready_for_pickup'] as const) {
      const r = await v1Agent
        .patch(`/api/v1/food/orders/${created.id}/status`)
        .set('X-CSRF-Token', v1Csrf)
        .send({ status: nextStatus });
      expect(r.status).toBe(200);
    }

    // Unassigned Partner 2 gets 403
    const p2Csrf = await getCsrf(p2Agent);
    expect(
      (
        await p2Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', p2Csrf)
          .send({ status: 'picked_up' })
      ).status,
    ).toBe(403);

    // Partner 1 completes delivery: ready_for_pickup -> picked_up -> delivered
    expect(
      (
        await p1Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', p1Csrf)
          .send({ status: 'picked_up' })
      ).status,
    ).toBe(200);
    expect(
      (
        await p1Agent
          .patch(`/api/v1/food/orders/${created.id}/status`)
          .set('X-CSRF-Token', p1Csrf)
          .send({ status: 'delivered' })
      ).status,
    ).toBe(200);

    // Verify full event timeline
    const finalRes = await opsAgent.get(`/api/v1/food/orders/${created.id}`);
    const events = (
      finalRes.body as { data: { order: { events: { toStatus: string }[] } } }
    ).data.order.events;
    expect(events.map((e) => e.toStatus)).toEqual([
      'placed',
      'vendor_accepted',
      'preparing',
      'ready_for_pickup',
      'picked_up',
      'delivered',
    ]);
  });

  it('supports ops manual exception override (vendor_timeout) with required reasonCode', async () => {
    await MenuItemModel.updateOne({ _id: item1Id }, { $set: { priceMinor: 12000, name: 'Mini Tiffin' } });
    const custACsrf = await getCsrf(custAAgent);
    const opsCsrf = await getCsrf(opsAgent);

    const createRes = await custAAgent
      .post('/api/v1/food/orders')
      .set('X-CSRF-Token', custACsrf)
      .send({
        vendorId: vendor1Id,
        deliveryAddress: DELIVERY_ADDR,
        items: [{ menuItemId: item1Id, quantity: 1 }],
      });
    const orderId = (createRes.body as { data: { order: { id: string } } }).data.order.id;

    // Without reasonCode -> 400
    expect(
      (
        await opsAgent
          .patch(`/api/v1/food/orders/${orderId}/status`)
          .set('X-CSRF-Token', opsCsrf)
          .send({ status: 'vendor_timeout' })
      ).status,
    ).toBe(400);

    // With reasonCode -> 200
    const timeoutRes = await opsAgent
      .patch(`/api/v1/food/orders/${orderId}/status`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ status: 'vendor_timeout', reasonCode: 'vendor_no_response' });
    expect(timeoutRes.status).toBe(200);
  });

  it('validates aggregate item quantities, inactive memberships, suspended vendors, timeout authorization, concurrent transitions, partner listing, and pagination', async () => {
    const custACsrf = await getCsrf(custAAgent);
    const v1Csrf = await getCsrf(v1Agent);
    const p1Csrf = await getCsrf(p1Agent);
    const opsCsrf = await getCsrf(opsAgent);

    // 1. Aggregate duplicate menuItemId quantities: 15 + 6 = 21 -> 400 and no DB write
    const countBefore = await OrderModel.countDocuments({
      serviceType: 'food',
      customerId: custAId,
    });
    const overMaxRes = await custAAgent
      .post('/api/v1/food/orders')
      .set('X-CSRF-Token', custACsrf)
      .send({
        vendorId: vendor1Id,
        deliveryAddress: DELIVERY_ADDR,
        items: [
          { menuItemId: item1Id, quantity: 15 },
          { menuItemId: item1Id, quantity: 6 },
        ],
      });
    expect(overMaxRes.status).toBe(400);
    expect(
      await OrderModel.countDocuments({ serviceType: 'food', customerId: custAId }),
    ).toBe(countBefore);

    // Valid duplicate menuItemId sum: 12 + 8 = 20 -> 201
    const exactMaxRes = await custAAgent
      .post('/api/v1/food/orders')
      .set('X-CSRF-Token', custACsrf)
      .send({
        vendorId: vendor1Id,
        deliveryAddress: DELIVERY_ADDR,
        items: [
          { menuItemId: item1Id, quantity: 12 },
          { menuItemId: item1Id, quantity: 8 },
        ],
      });
    expect(exactMaxRes.status).toBe(201);
    const orderId = (exactMaxRes.body as { data: { order: { id: string } } }).data.order.id;

    // 2. Non-ops roles cannot trigger vendor_timeout -> 403
    for (const [agent, csrf] of [
      [custAAgent, custACsrf],
      [v1Agent, v1Csrf],
      [p1Agent, p1Csrf],
    ] as const) {
      expect(
        (
          await agent
            .patch(`/api/v1/food/orders/${orderId}/status`)
            .set('X-CSRF-Token', csrf)
            .send({ status: 'vendor_timeout', reasonCode: 'unauthorized_attempt' })
        ).status,
      ).toBe(403);
    }

    // 3. Assign partner1 and verify /food/partner/orders isolation
    expect(
      (
        await opsAgent
          .post(`/api/v1/food/ops/orders/${orderId}/assign`)
          .set('X-CSRF-Token', opsCsrf)
          .send({ partnerId: partner1Id })
      ).status,
    ).toBe(200);
    const p1Orders = (
      (await p1Agent.get('/api/v1/food/partner/orders')).body as {
        data: { orders: { id: string }[] };
      }
    ).data.orders;
    expect(p1Orders.some((o) => o.id === orderId)).toBe(true);
    const p2Orders = (
      (await p2Agent.get('/api/v1/food/partner/orders')).body as {
        data: { orders: { id: string }[] };
      }
    ).data.orders;
    expect(p2Orders.some((o) => o.id === orderId)).toBe(false);
    expect((await custAAgent.get('/api/v1/food/partner/orders')).status).toBe(403);

    // 4. Concurrent conflicting status transitions: vendor accept vs customer cancel -> [200, 409]
    const [t1, t2] = await Promise.all([
      v1Agent
        .patch(`/api/v1/food/orders/${orderId}/status`)
        .set('X-CSRF-Token', v1Csrf)
        .send({ status: 'vendor_accepted' }),
      custAAgent
        .patch(`/api/v1/food/orders/${orderId}/status`)
        .set('X-CSRF-Token', custACsrf)
        .send({ status: 'cancelled' }),
    ]);
    expect([t1.status, t2.status].sort()).toEqual([200, 409]);

    // 5. Cursor pagination on /vendors and /orders, plus 400 on malformed cursor
    const page1 = await request(app).get('/api/v1/food/vendors?limit=1');
    expect(page1.status).toBe(200);
    const page1Body = page1.body as {
      data: { vendors: { id: string }[]; nextCursor: string | null };
    };
    expect(page1Body.data.vendors).toHaveLength(1);
    expect(page1Body.data.nextCursor).toBeTruthy();

    const page2 = await request(app).get(
      `/api/v1/food/vendors?limit=1&cursor=${encodeURIComponent(page1Body.data.nextCursor ?? '')}`,
    );
    expect(page2.status).toBe(200);
    const page2Body = page2.body as { data: { vendors: { id: string }[] } };
    expect(page2Body.data.vendors).toHaveLength(1);
    expect(page2Body.data.vendors[0]?.id).not.toBe(page1Body.data.vendors[0]?.id);

    expect((await request(app).get('/api/v1/food/vendors?cursor=not-valid-base64')).status).toBe(
      400,
    );

    // 6. Inactive vendor membership -> 403 on vendor routes and order mutation
    const v1User = await UserModel.findOne({ email: 'food-vendor-1@example.com' }).lean();
    if (!v1User) throw new Error('Missing food-vendor-1');
    await VendorUserModel.updateOne(
      { vendorId: vendor1Id, userId: v1User._id },
      { $set: { isActive: false } },
    );
    expect((await v1Agent.get('/api/v1/food/vendor/orders')).status).toBe(403);
    expect((await v1Agent.get(`/api/v1/food/orders/${orderId}`)).status).toBe(403);

    // Restore membership, then suspend vendor -> 404 menu, 400 order create, 403 vendor portal
    await VendorUserModel.updateOne(
      { vendorId: vendor1Id, userId: v1User._id },
      { $set: { isActive: true } },
    );
    await VendorModel.updateOne(
      { _id: vendor1Id },
      { $set: { onboardingStatus: 'suspended' } },
    );
    expect((await request(app).get(`/api/v1/food/vendors/${vendor1Id}/menu`)).status).toBe(404);
    expect(
      (
        await custAAgent
          .post('/api/v1/food/orders')
          .set('X-CSRF-Token', custACsrf)
          .send({
            vendorId: vendor1Id,
            deliveryAddress: DELIVERY_ADDR,
            items: [{ menuItemId: item1Id, quantity: 1 }],
          })
      ).status,
    ).toBe(400);
    expect((await v1Agent.get('/api/v1/food/vendor/orders')).status).toBe(403);
  });
});
