import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  buildSeedIdentities,
  cleanupRunRecords,
  generateRunId,
  getSafeE2eMongoUri,
  getSeedMetadataPath,
} from '../../../../e2e/seed-helpers.mjs';

function createMockModels() {
  const deleteCalls: Record<string, unknown[]> = {};
  const makeDelete = (name: string) =>
    vi.fn().mockImplementation((filter: unknown) => {
      deleteCalls[name] = [...(deleteCalls[name] ?? []), filter];
      return Promise.resolve({ deletedCount: 1 });
    });

  const models = {
    UserModel: {
      find: vi.fn().mockReturnValue({ lean: () => Promise.resolve([{ _id: 'user-1' }]) }),
      deleteMany: makeDelete('UserModel'),
    },
    VendorModel: {
      find: vi.fn().mockReturnValue({ lean: () => Promise.resolve([{ _id: 'vendor-1' }]) }),
      deleteMany: makeDelete('VendorModel'),
    },
    OrderModel: {
      find: vi.fn().mockReturnValue({ lean: () => Promise.resolve([{ _id: 'order-1' }]) }),
      deleteMany: makeDelete('OrderModel'),
    },
    PartnerAssignmentModel: { deleteMany: makeDelete('PartnerAssignmentModel') },
    OrderEventModel: { deleteMany: makeDelete('OrderEventModel') },
    MenuItemModel: { deleteMany: makeDelete('MenuItemModel') },
    VendorUserModel: { deleteMany: makeDelete('VendorUserModel') },
    SessionModel: { deleteMany: makeDelete('SessionModel') },
    UserRoleModel: { deleteMany: makeDelete('UserRoleModel') },
    AuditLogModel: { deleteMany: makeDelete('AuditLogModel') },
  };

  return { models, deleteCalls };
}

describe('E2E seed safety guards', () => {
  it('allows only local _e2e databases and rejects _test or remote databases', () => {
    expect(getSafeE2eMongoUri('mongodb://localhost:27017/bzybees_e2e?replicaSet=rs0')).toBe(
      'mongodb://localhost:27017/bzybees_e2e?replicaSet=rs0',
    );
    expect(getSafeE2eMongoUri('mongodb://127.0.0.1:27017/ci_e2e')).toBe(
      'mongodb://127.0.0.1:27017/ci_e2e',
    );

    expect(() =>
      getSafeE2eMongoUri('mongodb://localhost:27017/bzybees_test?replicaSet=rs0'),
    ).toThrow(/non-E2E database/);
    expect(() => getSafeE2eMongoUri('mongodb://localhost:27017/bzybees')).toThrow(
      /non-E2E database/,
    );
    expect(() => getSafeE2eMongoUri('mongodb://prod-mongo.example.com:27017/bzybees_e2e')).toThrow(
      /non-local host/,
    );
  });

  it('generates distinct identities and run-specific metadata paths per run', () => {
    const idA = generateRunId();
    const idB = generateRunId();
    expect(idA).not.toBe(idB);

    const seedA = buildSeedIdentities(idA);
    const seedB = buildSeedIdentities(idB);
    expect(seedA.emails.customer).not.toBe(seedB.emails.customer);
    expect(seedA.vendorName).not.toBe(seedB.vendorName);
    expect(seedA.itemName).not.toBe(seedB.itemName);

    expect(getSeedMetadataPath(idA, '/repo')).toBe(
      path.resolve('/repo', 'e2e', `.seed-ids-${idA}.json`),
    );
    expect(() => getSeedMetadataPath('../escape', '/repo')).toThrow(/Invalid E2E runId/);
  });

  it('scopes cleanupRunRecords strictly to the target run emails and isTestSeed vendor', async () => {
    const seedA = buildSeedIdentities('runA');
    const { models, deleteCalls } = createMockModels();

    await cleanupRunRecords(models, { emails: seedA.emails, vendorId: 'vendor-a1' });

    expect(models.UserModel.find).toHaveBeenCalledWith({
      email: { $in: Object.values(seedA.emails) },
    });
    expect(models.VendorModel.find).toHaveBeenCalledWith({
      _id: 'vendor-a1',
      isTestSeed: true,
    });
    expect(deleteCalls['OrderModel']).toEqual([{ _id: { $in: ['order-1'] } }]);
    expect(deleteCalls['UserModel']).toEqual([{ _id: { $in: ['user-1'] } }]);
    expect(deleteCalls['VendorModel']).toEqual([{ _id: { $in: ['vendor-1'] } }]);
  });

  it('executes zero deletions when cleanupRunRecords is given an empty scope', async () => {
    const { models, deleteCalls } = createMockModels();

    await cleanupRunRecords(models, {});

    expect(models.UserModel.find).not.toHaveBeenCalled();
    expect(models.VendorModel.find).not.toHaveBeenCalled();
    expect(models.OrderModel.find).not.toHaveBeenCalled();
    expect(Object.keys(deleteCalls)).toHaveLength(0);
  });
});
