import { ROLES, type Role } from '@bzybees/contracts';
import {
  AuditLogModel,
  connectDatabase,
  disconnectDatabase,
  initializeDatabase,
  OrderEventModel,
  OrderModel,
  PartnerAssignmentModel,
  RoleModel,
  SessionModel,
  UserModel,
  UserRoleModel,
} from '@bzybees/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadApiConfig } from '../common/env.js';
import { hashPassword } from '../modules/identity/password.js';

const mongoUri = process.env['MONGODB_URI'];
const describeIfMongo = mongoUri ? describe : describe.skip;

const PARCEL_TEST_EMAILS = [
  'parcel-cust-a@example.com',
  'parcel-cust-b@example.com',
  'parcel-partner-1@example.com',
  'parcel-partner-2@example.com',
  'parcel-ops@example.com',
];

async function createTestUserWithRole(
  email: string,
  displayName: string,
  roleName: Role,
): Promise<string> {
  const passwordHash = await hashPassword('ParcelTest#123');
  const user = await UserModel.create({
    email,
    displayName,
    passwordHash,
    isActive: true,
  });
  const role = await RoleModel.findOne({ name: roleName }).lean();
  if (!role) {
    throw new Error(`Role ${roleName} not found`);
  }
  await UserRoleModel.create({
    userId: user._id,
    roleId: role._id,
    grantedBy: null,
  });
  return user._id.toString();
}

async function loginAs(
  app: ReturnType<typeof createApp>,
  email: string,
): Promise<ReturnType<typeof request.agent>> {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/v1/auth/csrf');
  const csrfToken = (csrfRes.body as { data: { csrfToken: string } }).data.csrfToken;
  const loginRes = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrfToken)
    .send({ email, password: 'ParcelTest#123' });
  expect(loginRes.status).toBe(200);
  return agent;
}

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const res = await agent.get('/api/v1/auth/csrf');
  return (res.body as { data: { csrfToken: string } }).data.csrfToken;
}

const VALID_PARCEL_PAYLOAD = {
  pickupAddress: {
    contactName: 'Sender One',
    contactPhone: '+919876543210',
    line1: '100 Cross Cut Road',
    city: 'Coimbatore',
    pincode: '641012',
  },
  deliveryAddress: {
    contactName: 'Receiver One',
    contactPhone: '+919876543211',
    line1: '200 Avinashi Road',
    city: 'Coimbatore',
    pincode: '641004',
  },
  serviceDetails: {
    packageDescription: 'Signed legal documents',
    estimatedWeightKg: 0.5,
    isFragile: false,
  },
};

describeIfMongo('Parcel Delivery vertical slice integration', () => {
  let custAId = '';
  let partner1Id = '';
  let app: ReturnType<typeof createApp>;

  async function cleanup() {
    const users = await UserModel.find({ email: { $in: PARCEL_TEST_EMAILS } }).lean();
    const userIds = users.map((u) => u._id);
    const orders = await OrderModel.find({ customerId: { $in: userIds } }).lean();
    const orderIds = orders.map((o) => o._id);

    await PartnerAssignmentModel.deleteMany({ orderId: { $in: orderIds } });
    await OrderEventModel.deleteMany({ orderId: { $in: orderIds } });
    await OrderModel.deleteMany({ _id: { $in: orderIds } });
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

    custAId = await createTestUserWithRole(
      'parcel-cust-a@example.com',
      'Customer A',
      ROLES.CUSTOMER,
    );
    await createTestUserWithRole('parcel-cust-b@example.com', 'Customer B', ROLES.CUSTOMER);
    partner1Id = await createTestUserWithRole(
      'parcel-partner-1@example.com',
      'Partner 1',
      ROLES.PARTNER,
    );
    await createTestUserWithRole('parcel-partner-2@example.com', 'Partner 2', ROLES.PARTNER);
    await createTestUserWithRole('parcel-ops@example.com', 'Ops User', ROLES.OPS);

    const config = loadApiConfig({
      NODE_ENV: 'test',
      MONGODB_URI: mongoUri,
      CORS_ORIGIN: 'http://localhost:5173',
    });
    app = createApp({ config, enableHttpLogging: false });
  });

  afterAll(async () => {
    if (mongoUri) {
      await cleanup();
    }
    await disconnectDatabase();
  });

  it('enforces auth, RBAC, ownership, validation, and explicit status transitions end-to-end', async () => {
    // Unauthenticated request -> 401
    expect((await request(app).get('/api/v1/parcel/orders')).status).toBe(401);

    const custAAgent = await loginAs(app, 'parcel-cust-a@example.com');
    const custBAgent = await loginAs(app, 'parcel-cust-b@example.com');
    const partner1Agent = await loginAs(app, 'parcel-partner-1@example.com');
    const partner2Agent = await loginAs(app, 'parcel-partner-2@example.com');
    const opsAgent = await loginAs(app, 'parcel-ops@example.com');

    // CSRF required on POST /parcel/orders
    expect(
      (await custAAgent.post('/api/v1/parcel/orders').send(VALID_PARCEL_PAYLOAD)).status,
    ).toBe(403);

    // Invalid input -> 400 VALIDATION_ERROR
    const custACsrf = await getCsrf(custAAgent);
    const badInput = await custAAgent
      .post('/api/v1/parcel/orders')
      .set('X-CSRF-Token', custACsrf)
      .send({
        ...VALID_PARCEL_PAYLOAD,
        pickupAddress: { ...VALID_PARCEL_PAYLOAD.pickupAddress, pincode: 'invalid' },
      });
    expect(badInput.status).toBe(400);

    // Partner cannot create customer parcel order -> 403
    const p1Csrf = await getCsrf(partner1Agent);
    expect(
      (
        await partner1Agent
          .post('/api/v1/parcel/orders')
          .set('X-CSRF-Token', p1Csrf)
          .send(VALID_PARCEL_PAYLOAD)
      ).status,
    ).toBe(403);

    // Customer A creates parcel order -> 201
    const createRes = await custAAgent
      .post('/api/v1/parcel/orders')
      .set('X-CSRF-Token', custACsrf)
      .send(VALID_PARCEL_PAYLOAD);
    expect(createRes.status).toBe(201);
    const createdOrder = (
      createRes.body as { data: { order: { id: string; customerId: string; status: string } } }
    ).data.order;
    expect(createdOrder.customerId).toBe(custAId);
    expect(createdOrder.status).toBe('requested');

    // Customer B cannot list, view, or cancel Customer A's order
    const custBList = await custBAgent.get('/api/v1/parcel/orders');
    expect(custBList.status).toBe(200);
    expect((custBList.body as { data: { orders: unknown[] } }).data.orders).toHaveLength(0);

    expect((await custBAgent.get(`/api/v1/parcel/orders/${createdOrder.id}`)).status).toBe(403);
    const custBCsrf = await getCsrf(custBAgent);
    expect(
      (
        await custBAgent
          .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
          .set('X-CSRF-Token', custBCsrf)
          .send({ status: 'cancelled' })
      ).status,
    ).toBe(403);

    // Customer A cannot access ops endpoints -> 403
    expect((await custAAgent.get('/api/v1/parcel/ops/orders')).status).toBe(403);

    // Partner 1 cannot view unassigned order -> 403
    expect((await partner1Agent.get(`/api/v1/parcel/orders/${createdOrder.id}`)).status).toBe(403);

    // Ops cannot assign a customer account as partner -> 400
    const opsCsrf = await getCsrf(opsAgent);
    const badAssign = await opsAgent
      .post(`/api/v1/parcel/ops/orders/${createdOrder.id}/assign`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ partnerId: custAId });
    expect(badAssign.status).toBe(400);

    // Ops assigns Partner 1 -> 200
    const assignRes = await opsAgent
      .post(`/api/v1/parcel/ops/orders/${createdOrder.id}/assign`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ partnerId: partner1Id });
    expect(assignRes.status).toBe(200);
    expect(
      (assignRes.body as { data: { order: { status: string; assignedPartnerId: string } } }).data
        .order,
    ).toMatchObject({ status: 'assigned', assignedPartnerId: partner1Id });

    // Re-assigning already-assigned order -> 409
    const dupAssign = await opsAgent
      .post(`/api/v1/parcel/ops/orders/${createdOrder.id}/assign`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ partnerId: partner1Id });
    expect(dupAssign.status).toBe(409);

    // Partner 2 (unassigned) cannot view or update Partner 1's order -> 403
    expect((await partner2Agent.get(`/api/v1/parcel/orders/${createdOrder.id}`)).status).toBe(403);
    const p2Csrf = await getCsrf(partner2Agent);
    expect(
      (
        await partner2Agent
          .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
          .set('X-CSRF-Token', p2Csrf)
          .send({ status: 'picked_up' })
      ).status,
    ).toBe(403);

    // Customer A cannot cancel after assignment -> 403 (role not permitted once assigned)
    expect(
      (
        await custAAgent
          .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
          .set('X-CSRF-Token', custACsrf)
          .send({ status: 'cancelled' })
      ).status,
    ).toBe(403);

    // Partner 1 cannot skip picked_up -> delivered -> 409
    expect(
      (
        await partner1Agent
          .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
          .set('X-CSRF-Token', p1Csrf)
          .send({ status: 'delivered' })
      ).status,
    ).toBe(409);

    // Partner 1 transitions assigned -> picked_up -> delivered
    const pickedRes = await partner1Agent
      .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
      .set('X-CSRF-Token', p1Csrf)
      .send({ status: 'picked_up' });
    expect(pickedRes.status).toBe(200);

    const deliveredRes = await partner1Agent
      .patch(`/api/v1/parcel/orders/${createdOrder.id}/status`)
      .set('X-CSRF-Token', p1Csrf)
      .send({ status: 'delivered' });
    expect(deliveredRes.status).toBe(200);

    // Customer A views final order timeline
    const detailRes = await custAAgent.get(`/api/v1/parcel/orders/${createdOrder.id}`);
    expect(detailRes.status).toBe(200);
    const events = (
      detailRes.body as { data: { order: { events: { toStatus: string }[] } } }
    ).data.order.events;
    expect(events.map((e) => e.toStatus)).toEqual([
      'requested',
      'assigned',
      'picked_up',
      'delivered',
    ]);
  });

  it('supports customer cancellation while requested and ops cancellation with reasonCode', async () => {
    const custAAgent = await loginAs(app, 'parcel-cust-a@example.com');
    const opsAgent = await loginAs(app, 'parcel-ops@example.com');
    const custACsrf = await getCsrf(custAAgent);
    const opsCsrf = await getCsrf(opsAgent);

    // Order 1: customer cancels while requested
    const c1 = await custAAgent
      .post('/api/v1/parcel/orders')
      .set('X-CSRF-Token', custACsrf)
      .send(VALID_PARCEL_PAYLOAD);
    const o1Id = (c1.body as { data: { order: { id: string } } }).data.order.id;

    const custCancel = await custAAgent
      .patch(`/api/v1/parcel/orders/${o1Id}/status`)
      .set('X-CSRF-Token', custACsrf)
      .send({ status: 'cancelled' });
    expect(custCancel.status).toBe(200);

    // Order 2: ops cancels without reasonCode -> 400, with reasonCode -> 200
    const c2 = await custAAgent
      .post('/api/v1/parcel/orders')
      .set('X-CSRF-Token', custACsrf)
      .send(VALID_PARCEL_PAYLOAD);
    const o2Id = (c2.body as { data: { order: { id: string } } }).data.order.id;

    const badOpsCancel = await opsAgent
      .patch(`/api/v1/parcel/orders/${o2Id}/status`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ status: 'cancelled' });
    expect(badOpsCancel.status).toBe(400);

    const okOpsCancel = await opsAgent
      .patch(`/api/v1/parcel/orders/${o2Id}/status`)
      .set('X-CSRF-Token', opsCsrf)
      .send({ status: 'cancelled', reasonCode: 'ops_test_cancel' });
    expect(okOpsCancel.status).toBe(200);
  });
});
