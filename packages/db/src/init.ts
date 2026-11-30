import { ALL_ROLES } from '@bzybees/contracts/roles';
import { AuditLogModel } from './models/audit-log.model.js';
import { IdempotencyRecordModel } from './models/idempotency-record.model.js';
import { MenuItemModel } from './models/menu-item.model.js';
import { OrderEventModel } from './models/order-event.model.js';
import { OrderModel } from './models/order.model.js';
import { OutboxEventModel } from './models/outbox-event.model.js';
import { PartnerAssignmentModel } from './models/partner-assignment.model.js';
import { RoleModel } from './models/role.model.js';
import { SessionModel } from './models/session.model.js';
import { UserRoleModel } from './models/user-role.model.js';
import { UserModel } from './models/user.model.js';
import { VendorUserModel } from './models/vendor-user.model.js';
import { VendorModel } from './models/vendor.model.js';

const CORE_MODELS = [
  UserModel,
  RoleModel,
  UserRoleModel,
  SessionModel,
  AuditLogModel,
  IdempotencyRecordModel,
  OutboxEventModel,
  OrderModel,
  OrderEventModel,
  PartnerAssignmentModel,
  VendorModel,
  VendorUserModel,
  MenuItemModel,
] as const;

export interface InitDatabaseResult {
  indexesSynced: number;
  rolesEnsured: number;
}

/**
 * Drops legacy sparse unique indexes on `users` (`email_1`, `phoneE164_1`) if present
 * so `createIndexes()` can recreate them with `partialFilterExpression` without
 * touching any other indexes on the collection.
 */
async function migrateLegacyUserSparseIndexes(): Promise<void> {
  try {
    const indexes = await UserModel.collection.indexes();
    for (const indexName of ['email_1', 'phoneE164_1'] as const) {
      const existing = indexes.find((idx) => idx.name === indexName);
      if (existing && (existing.sparse || !existing.partialFilterExpression)) {
        await UserModel.collection.dropIndex(indexName);
      }
    }
  } catch (err) {
    const maybeErr = err as { code?: unknown; codeName?: unknown };
    if (maybeErr.code === 26 || maybeErr.codeName === 'NamespaceNotFound') {
      return;
    }
    throw err;
  }
}

/**
 * Explicitly creates indexes and idempotently seeds canonical roles.
 * Safe to invoke repeatedly; never drops user data or unrelated indexes.
 */
export async function initializeDatabase(): Promise<InitDatabaseResult> {
  await migrateLegacyUserSparseIndexes();
  await Promise.all(CORE_MODELS.map((model) => model.createIndexes()));

  const roleOps = ALL_ROLES.map((name) => ({
    updateOne: {
      filter: { name },
      update: { $setOnInsert: { name } },
      upsert: true,
    },
  }));

  await RoleModel.bulkWrite(roleOps, { ordered: false });

  return {
    indexesSynced: CORE_MODELS.length,
    rolesEnsured: ALL_ROLES.length,
  };
}

export async function verifyReplicaSetTransaction(): Promise<number> {
  const { withDatabaseTransaction } = await import('./connection.js');
  return withDatabaseTransaction(async (session) => {
    const roles = await RoleModel.find().session(session).limit(1);
    return roles.length;
  });
}
