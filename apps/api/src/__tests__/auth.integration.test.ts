import {
  AuditLogModel,
  connectDatabase,
  disconnectDatabase,
  initializeDatabase,
  SessionModel,
  UserModel,
  UserRoleModel,
} from '@bzybees/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadApiConfig } from '../common/env.js';

const mongoUri = process.env['MONGODB_URI'];
const describeIfMongo = mongoUri ? describe : describe.skip;

const TEST_EMAILS = [
  'mongo-auth@example.com',
  'mongo-second@example.com',
  'mongo-race@example.com',
];
const TEST_PHONE = '+919876500001';

async function cleanupTestRecords(): Promise<void> {
  const users = await UserModel.find({
    $or: [{ email: { $in: TEST_EMAILS } }, { phoneE164: TEST_PHONE }],
  }).lean();
  const userIds = users.map((u) => u._id);
  if (userIds.length === 0) {
    return;
  }
  await SessionModel.deleteMany({ userId: { $in: userIds } });
  await UserRoleModel.deleteMany({ userId: { $in: userIds } });
  await AuditLogModel.deleteMany({ actorId: { $in: userIds } });
  await UserModel.deleteMany({ _id: { $in: userIds } });
}

describeIfMongo('MongoDB-backed auth & session integration', () => {
  beforeAll(async () => {
    if (!mongoUri) return;
    await connectDatabase(mongoUri);
    await initializeDatabase();
    await cleanupTestRecords();
  });

  afterAll(async () => {
    if (mongoUri) {
      await cleanupTestRecords();
    }
    await disconnectDatabase();
  });

  it('persists user, role, hashed session, and audit log in MongoDB and enforces revocation', async () => {
    const config = loadApiConfig({
      NODE_ENV: 'test',
      MONGODB_URI: mongoUri,
      CORS_ORIGIN: 'http://localhost:5173',
    });
    const app = createApp({ config, enableHttpLogging: false });
    const agent = request.agent(app);

    const csrfRes = await agent.get('/api/v1/auth/csrf');
    const csrf1 = (csrfRes.body as { data: { csrfToken: string } }).data.csrfToken;

    const regRes = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({
        email: 'mongo-auth@example.com',
        password: 'MongoPassword#123',
        displayName: 'Mongo Auth User',
      });

    expect(regRes.status).toBe(201);

    const userDoc = await UserModel.findOne({ email: 'mongo-auth@example.com' })
      .select('+passwordHash')
      .lean();
    expect(userDoc).not.toBeNull();
    expect(userDoc?.passwordHash?.startsWith('$argon2id$')).toBe(true);

    const sessionDoc = await SessionModel.findOne({ userId: userDoc?._id }).lean();
    expect(sessionDoc).not.toBeNull();
    expect(sessionDoc?.revokedAt).toBeNull();

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);

    const csrf2 = ((await agent.get('/api/v1/auth/csrf')).body as { data: { csrfToken: string } })
      .data.csrfToken;
    const logoutRes = await agent.post('/api/v1/auth/logout').set('X-CSRF-Token', csrf2);
    expect(logoutRes.status).toBe(200);

    const revokedSession = await SessionModel.findById(sessionDoc?._id).lean();
    expect(revokedSession?.revokedAt).not.toBeNull();

    const meAfterLogout = await agent.get('/api/v1/auth/me');
    expect(meAfterLogout.status).toBe(401);

    // Concurrent duplicate registration against MongoDB replica set
    const csrf3 = ((await request(app).get('/api/v1/auth/csrf')).body as {
      data: { csrfToken: string };
    }).data.csrfToken;
    const [race1, race2] = await Promise.all([
      request(app)
        .post('/api/v1/auth/register')
        .set('Cookie', `bzybees_csrf=${csrf3}`)
        .set('X-CSRF-Token', csrf3)
        .send({
          email: 'mongo-race@example.com',
          password: 'MongoPassword#123',
          displayName: 'Race One',
        }),
      request(app)
        .post('/api/v1/auth/register')
        .set('Cookie', `bzybees_csrf=${csrf3}`)
        .set('X-CSRF-Token', csrf3)
        .send({
          email: 'mongo-race@example.com',
          password: 'MongoPassword#123',
          displayName: 'Race Two',
        }),
    ]);

    expect([race1.status, race2.status].sort()).toEqual([201, 409]);

    // Second distinct email-only registration succeeds (no phoneE164: null collision)
    const csrf4 = ((await request(app).get('/api/v1/auth/csrf')).body as {
      data: { csrfToken: string };
    }).data.csrfToken;
    const secondEmailRes = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', `bzybees_csrf=${csrf4}`)
      .set('X-CSRF-Token', csrf4)
      .send({
        email: 'mongo-second@example.com',
        password: 'MongoPassword#123',
        displayName: 'Second Email User',
      });
    expect(secondEmailRes.status).toBe(201);

    // Duplicate email registration is rejected with 409
    const dupEmailRes = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', `bzybees_csrf=${csrf4}`)
      .set('X-CSRF-Token', csrf4)
      .send({
        email: 'mongo-second@example.com',
        password: 'MongoPassword#123',
        displayName: 'Duplicate Email User',
      });
    expect(dupEmailRes.status).toBe(409);

    // Duplicate non-null phoneE164 remains rejected by the partial unique index
    await UserModel.create({
      displayName: 'Phone Owner',
      phoneE164: TEST_PHONE,
    });
    await expect(
      UserModel.create({
        displayName: 'Duplicate Phone Owner',
        phoneE164: TEST_PHONE,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
