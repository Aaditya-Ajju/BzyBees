import crypto from 'node:crypto';
import path from 'node:path';

export const DEFAULT_E2E_MONGO_URI = 'mongodb://localhost:27017/bzybees_e2e?replicaSet=rs0';

const RUN_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

export function getSafeE2eMongoUri(rawUri = process.env['MONGODB_URI'] ?? DEFAULT_E2E_MONGO_URI) {
  const parsed = new URL(rawUri);
  const host = parsed.hostname;
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!['localhost', '127.0.0.1'].includes(host)) {
    throw new Error(`Refusing to run E2E setup against non-local host: ${host}`);
  }
  if (!dbName.endsWith('_e2e')) {
    throw new Error(`Refusing to run E2E setup against non-E2E database: ${dbName}`);
  }
  return rawUri;
}

export function generateRunId() {
  return crypto.randomBytes(6).toString('hex');
}

export function getSeedMetadataPath(runId, baseDir = process.cwd()) {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error(`Invalid E2E runId: ${String(runId)}`);
  }
  return path.resolve(baseDir, 'e2e', `.seed-ids-${runId}.json`);
}

export function buildSeedIdentities(runId) {
  return {
    runId,
    emails: {
      customer: `e2e-${runId}-customer@example.com`,
      vendor: `e2e-${runId}-vendor@example.com`,
      partner: `e2e-${runId}-partner@example.com`,
      ops: `e2e-${runId}-ops@example.com`,
    },
    vendorName: `E2E-${runId}-Kovai Kitchen`,
    itemName: `E2E-${runId}-Masala Dosa`,
  };
}

export async function cleanupRunRecords(models, scope) {
  const emailList = Object.values(scope.emails ?? {});
  const users =
    emailList.length > 0 ? await models.UserModel.find({ email: { $in: emailList } }).lean() : [];
  const userIds = users.map((u) => u._id);

  const vendorFilter = scope.vendorId
    ? { _id: scope.vendorId, isTestSeed: true }
    : scope.vendorName
      ? { name: scope.vendorName, isTestSeed: true }
      : null;
  const vendors = vendorFilter ? await models.VendorModel.find(vendorFilter).lean() : [];
  const vendorIds = vendors.map((v) => v._id);

  const orderOr = [];
  if (userIds.length > 0) {
    orderOr.push({ customerId: { $in: userIds } });
  }
  if (vendorIds.length > 0) {
    orderOr.push({ vendorId: { $in: vendorIds } });
  }
  const orders = orderOr.length > 0 ? await models.OrderModel.find({ $or: orderOr }).lean() : [];
  const orderIds = orders.map((o) => o._id);

  if (orderIds.length > 0) {
    await models.PartnerAssignmentModel.deleteMany({ orderId: { $in: orderIds } });
    await models.OrderEventModel.deleteMany({ orderId: { $in: orderIds } });
    await models.OrderModel.deleteMany({ _id: { $in: orderIds } });
  }
  if (vendorIds.length > 0) {
    await models.MenuItemModel.deleteMany({ vendorId: { $in: vendorIds } });
  }
  const vendorUserOr = [];
  if (vendorIds.length > 0) {
    vendorUserOr.push({ vendorId: { $in: vendorIds } });
  }
  if (userIds.length > 0) {
    vendorUserOr.push({ userId: { $in: userIds } });
  }
  if (vendorUserOr.length > 0) {
    await models.VendorUserModel.deleteMany({ $or: vendorUserOr });
  }
  if (vendorIds.length > 0) {
    await models.VendorModel.deleteMany({ _id: { $in: vendorIds } });
  }
  if (userIds.length > 0) {
    await models.SessionModel.deleteMany({ userId: { $in: userIds } });
    await models.UserRoleModel.deleteMany({ userId: { $in: userIds } });
    await models.AuditLogModel.deleteMany({ actorId: { $in: userIds } });
    await models.UserModel.deleteMany({ _id: { $in: userIds } });
  }
}
