import fs from 'node:fs/promises';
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
import {
  buildSeedIdentities,
  cleanupRunRecords,
  getSafeE2eMongoUri,
  getSeedMetadataPath,
} from './seed-helpers.mjs';

const E2E_TEST_PASS = 'E2eTestPass#123';

const MODELS = {
  AuditLogModel,
  MenuItemModel,
  OrderEventModel,
  OrderModel,
  PartnerAssignmentModel,
  SessionModel,
  UserModel,
  UserRoleModel,
  VendorModel,
  VendorUserModel,
};

async function readSeedMetadata(seedPath) {
  try {
    const raw = await fs.readFile(seedPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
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
const runId = process.env['E2E_RUN_ID'];
if (!runId) {
  throw new Error('E2E_RUN_ID environment variable is required');
}
const uri = getSafeE2eMongoUri();
const seedPath = getSeedMetadataPath(runId);

await connectDatabase(uri);
try {
  if (mode === 'setup') {
    await initializeDatabase();

    const identities = buildSeedIdentities(runId);

    await createSeedUser(identities.emails.customer, `E2E Customer ${identities.runId}`, 'customer');
    const vendorUserId = await createSeedUser(
      identities.emails.vendor,
      `E2E Vendor ${identities.runId}`,
      'vendor',
    );
    const partnerId = await createSeedUser(
      identities.emails.partner,
      `E2E Partner ${identities.runId}`,
      'partner',
    );
    await createSeedUser(identities.emails.ops, `E2E Ops ${identities.runId}`, 'ops');

    const vendor = await VendorModel.create({
      name: identities.vendorName,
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
      name: identities.itemName,
      description: 'Crispy dosa with chutney',
      priceMinor: 10000,
      currency: 'INR',
      isAvailable: true,
    });

    await fs.writeFile(
      seedPath,
      JSON.stringify(
        {
          runId: identities.runId,
          emails: identities.emails,
          vendorId: vendor._id.toString(),
          vendorName: identities.vendorName,
          partnerId,
          itemId: item._id.toString(),
          itemName: identities.itemName,
        },
        null,
        2,
      ),
      'utf8',
    );
  } else if (mode === 'teardown') {
    const currentSeed = await readSeedMetadata(seedPath);
    if (currentSeed?.emails) {
      await cleanupRunRecords(MODELS, currentSeed);
    }
    await fs.rm(seedPath, { force: true });
  } else {
    throw new Error(`Unknown mode: ${String(mode)}`);
  }
} finally {
  await disconnectDatabase();
}
