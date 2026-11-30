import fs from 'node:fs/promises';
import path from 'node:path';
import { hashPassword } from '../apps/api/dist/modules/identity/password.js';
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
} from '../packages/db/dist/index.js';

const DEFAULT_E2E_MONGO_URI = 'mongodb://localhost:27017/bzybees_e2e?replicaSet=rs0';
const E2E_TEST_PASS = 'E2eTestPass#123';
const E2E_EMAILS = [
  'e2e-customer@example.com',
  'e2e-vendor@example.com',
  'e2e-partner@example.com',
  'e2e-ops@example.com',
];

function getSafeE2eMongoUri() {
  const uri = process.env['MONGODB_URI'] ?? DEFAULT_E2E_MONGO_URI;
  const parsed = new URL(uri);
  const host = parsed.hostname;
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!['localhost', '127.0.0.1'].includes(host)) {
    throw new Error(`Refusing to run E2E setup against non-local host: ${host}`);
  }
  if (!dbName.endsWith('_e2e') && !dbName.endsWith('_test')) {
    throw new Error(`Refusing to run E2E setup against non-test database: ${dbName}`);
  }
  return uri;
}

async function cleanupE2eRecords() {
  const users = await UserModel.find({ email: { $in: E2E_EMAILS } }).lean();
  const userIds = users.map((u) => u._id);

  const vendors = await VendorModel.find({
    isTestSeed: true,
    name: 'E2E-Kovai Kitchen',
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

async function createSeedUser(email, displayName, roleName) {
  const passwordHash = await hashPassword(E2E_TEST_PASS);
  const user = await UserModel.create({
    email,
    displayName,
    passwordHash,
    isActive: true,
  });
  const role = await RoleModel.findOne({ name: roleName }).lean();
  if (!role) {
    throw new Error(`Missing canonical role ${roleName}`);
  }
  await UserRoleModel.create({
    userId: user._id,
    roleId: role._id,
    grantedBy: null,
  });
  return user._id.toString();
}

const mode = process.argv[2];
const uri = getSafeE2eMongoUri();
const seedPath = path.resolve(process.cwd(), 'e2e/.seed-ids.json');

await connectDatabase(uri);
try {
  if (mode === 'setup') {
    await initializeDatabase();
    await cleanupE2eRecords();

    await createSeedUser('e2e-customer@example.com', 'E2E Customer', 'customer');
    const vendorUserId = await createSeedUser('e2e-vendor@example.com', 'E2E Vendor', 'vendor');
    const partnerId = await createSeedUser('e2e-partner@example.com', 'E2E Partner', 'partner');
    await createSeedUser('e2e-ops@example.com', 'E2E Ops', 'ops');

    const vendor = await VendorModel.create({
      name: 'E2E-Kovai Kitchen',
      description: 'Coimbatore E2E test kitchen',
      city: 'Coimbatore',
      pincode: '641018',
      cuisineTypes: ['South Indian'],
      onboardingStatus: 'active',
      acceptingOrders: true,
      isTestSeed: true,
    });

    await VendorUserModel.create({
      vendorId: vendor._id,
      userId: vendorUserId,
      storeRole: 'owner',
      isActive: true,
    });

    const item = await MenuItemModel.create({
      vendorId: vendor._id,
      categoryName: 'Tiffin',
      name: 'E2E Masala Dosa',
      description: 'Crispy dosa with chutney',
      priceMinor: 10000,
      currency: 'INR',
      isAvailable: true,
    });

    await fs.writeFile(
      seedPath,
      JSON.stringify(
        {
          vendorId: vendor._id.toString(),
          partnerId,
          itemId: item._id.toString(),
        },
        null,
        2,
      ),
      'utf8',
    );
  } else if (mode === 'teardown') {
    await cleanupE2eRecords();
    await fs.rm(seedPath, { force: true });
  } else {
    throw new Error(`Unknown mode: ${String(mode)}`);
  }
} finally {
  await disconnectDatabase();
}
