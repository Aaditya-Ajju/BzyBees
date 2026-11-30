import { describe, expect, it } from 'vitest';
import {
  checkDatabaseReadiness,
  OutboxEventModel,
  UserModel,
} from '../index.js';

describe('db schemas and readiness', () => {
  it('validates that UserModel requires email or phoneE164', async () => {
    const invalidUser = new UserModel({ displayName: 'Test User' });
    await expect(invalidUser.validate()).rejects.toThrow();

    const emailUser = new UserModel({
      displayName: 'Email User',
      email: 'test@example.com',
    });
    await expect(emailUser.validate()).resolves.toBeUndefined();
    expect(emailUser.toObject().phoneE164).toBeUndefined();

    const phoneUser = new UserModel({
      displayName: 'Phone User',
      phoneE164: '+919876543210',
    });
    await expect(phoneUser.validate()).resolves.toBeUndefined();
    expect(phoneUser.toObject().email).toBeUndefined();

    const indexes = UserModel.schema.indexes();
    const emailIndex = indexes.find(([fields]) => 'email' in fields);
    const phoneIndex = indexes.find(([fields]) => 'phoneE164' in fields);
    expect(emailIndex?.[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { email: { $type: 'string' } },
    });
    expect(phoneIndex?.[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { phoneE164: { $type: 'string' } },
    });
  });

  it('validates that OutboxEventModel requires non-negative integer attempts', async () => {
    const invalidOutbox = new OutboxEventModel({
      eventType: 'order.created',
      payload: {},
      attempts: -1,
    });
    await expect(invalidOutbox.validate()).rejects.toThrow();

    const fractionalOutbox = new OutboxEventModel({
      eventType: 'order.created',
      payload: {},
      attempts: 1.5,
    });
    await expect(fractionalOutbox.validate()).rejects.toThrow();

    const validOutbox = new OutboxEventModel({
      eventType: 'order.created',
      payload: {},
      attempts: 0,
    });
    await expect(validOutbox.validate()).resolves.toBeUndefined();
  });

  it('reports down/unavailable when mongoose is not connected', async () => {
    const readiness = await checkDatabaseReadiness();
    expect(readiness).toEqual({
      mongodb: 'down',
      replicaSet: 'unavailable',
    });
  });
});
