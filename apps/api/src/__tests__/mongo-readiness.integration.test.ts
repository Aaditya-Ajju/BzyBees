import {
  checkDatabaseReadiness,
  connectDatabase,
  disconnectDatabase,
  initializeDatabase,
  RoleModel,
  verifyReplicaSetTransaction,
} from '@bzybees/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

const mongoUri = process.env['MONGODB_URI'];
const describeIfMongo = mongoUri ? describe : describe.skip;

describeIfMongo('MongoDB replica-set readiness integration', () => {
  beforeAll(async () => {
    if (!mongoUri) return;
    await connectDatabase(mongoUri);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('initializes indexes and roles idempotently', async () => {
    const first = await initializeDatabase();
    const second = await initializeDatabase();

    expect(first.rolesEnsured).toBe(7);
    expect(second.rolesEnsured).toBe(7);

    const roleCount = await RoleModel.countDocuments();
    expect(roleCount).toBe(7);
  });

  it('reports 200 ready from /api/v1/health/ready against real MongoDB replica set', async () => {
    const readiness = await checkDatabaseReadiness();
    expect(readiness).toEqual({
      mongodb: 'up',
      replicaSet: 'ready',
    });

    const app = createApp({ enableHttpLogging: false });
    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(200);
    expect((res.body as { data: unknown }).data).toEqual({
      status: 'ready',
      checks: { mongodb: 'up', replicaSet: 'ready' },
    });
  });

  it('supports multi-document transactions on the replica set', async () => {
    const count = await verifyReplicaSetTransaction();
    expect(count).toBe(1);
  });
});
