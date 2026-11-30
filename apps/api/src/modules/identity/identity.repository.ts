import type { PublicUser } from '@bzybees/contracts/auth';
import { ROLES, type Role } from '@bzybees/contracts/roles';
import {
  AuditLogModel,
  RoleModel,
  SessionModel,
  UserModel,
  UserRoleModel,
  withDatabaseTransaction,
} from '@bzybees/db';
import type { Types } from 'mongoose';

export interface StoredUserRecord {
  id: string;
  email: string | null;
  displayName: string;
  passwordHash: string | null;
  isActive: boolean;
  roles: Role[];
}

export interface StoredSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AuditEventInput {
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipAddress: string;
  requestId: string;
}

export interface CreateUserWithSessionInput {
  email: string;
  passwordHash: string;
  displayName: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string;
  ipAddress: string;
  requestId: string;
}

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string;
  ipAddress: string;
}

export interface IdentityRepository {
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserById(userId: string): Promise<StoredUserRecord | null>;
  createCustomerWithSession(input: CreateUserWithSessionInput): Promise<PublicUser>;
  createSession(input: CreateSessionInput): Promise<StoredSessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<StoredSessionRecord | null>;
  revokeSessionById(sessionId: string): Promise<void>;
  recordAudit(event: AuditEventInput): Promise<void>;
}

export function toPublicUser(user: StoredUserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles,
  };
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const maybeErr = err as { code?: unknown; errorResponse?: { code?: unknown } };
  return maybeErr.code === 11000 || maybeErr.errorResponse?.code === 11000;
}

export class MongooseIdentityRepository implements IdentityRepository {
  private async loadRolesForUser(userId: Types.ObjectId | string): Promise<Role[]> {
    const assignments = await UserRoleModel.find({ userId }).lean();
    if (assignments.length === 0) {
      return [];
    }
    const roleIds = assignments.map((item) => item.roleId);
    const roles = await RoleModel.find({ _id: { $in: roleIds } }).lean();
    return roles.map((r) => r.name);
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const user = await UserModel.findOne({ email: email.toLowerCase() })
      .select('+passwordHash')
      .lean();
    if (!user) {
      return null;
    }
    const roles = await this.loadRolesForUser(user._id);
    return {
      id: user._id.toString(),
      email: user.email ?? null,
      displayName: user.displayName,
      passwordHash: user.passwordHash ?? null,
      isActive: user.isActive,
      roles,
    };
  }

  async findUserById(userId: string): Promise<StoredUserRecord | null> {
    const user = await UserModel.findById(userId).lean();
    if (!user) {
      return null;
    }
    const roles = await this.loadRolesForUser(user._id);
    return {
      id: user._id.toString(),
      email: user.email ?? null,
      displayName: user.displayName,
      passwordHash: null,
      isActive: user.isActive,
      roles,
    };
  }

  async createCustomerWithSession(input: CreateUserWithSessionInput): Promise<PublicUser> {
    try {
      return await withDatabaseTransaction(async (session) => {
        const existing = await UserModel.findOne({ email: input.email.toLowerCase() })
          .session(session)
          .lean();
        if (existing) {
          throw new ConflictError('An account with these details could not be created');
        }

        const customerRole = await RoleModel.findOne({ name: ROLES.CUSTOMER })
          .session(session)
          .lean();
        if (!customerRole) {
          throw new Error('Customer role is not initialized');
        }

        const [createdUser] = await UserModel.create(
          [
            {
              email: input.email.toLowerCase(),
              passwordHash: input.passwordHash,
              displayName: input.displayName,
              isActive: true,
            },
          ],
          { session },
        );

        if (!createdUser) {
          throw new Error('Failed to create user');
        }

        await UserRoleModel.create(
          [
            {
              userId: createdUser._id,
              roleId: customerRole._id,
              grantedBy: null,
            },
          ],
          { session },
        );

        await SessionModel.create(
          [
            {
              userId: createdUser._id,
              tokenHash: input.tokenHash,
              userAgent: input.userAgent,
              ipAddress: input.ipAddress,
              expiresAt: input.expiresAt,
              revokedAt: null,
            },
          ],
          { session },
        );

        await AuditLogModel.create(
          [
            {
              actorId: createdUser._id,
              actorRole: ROLES.CUSTOMER,
              action: 'auth.register',
              resourceType: 'user',
              resourceId: createdUser._id.toString(),
              metadata: { method: 'email_password' },
              ipAddress: input.ipAddress,
              requestId: input.requestId,
            },
          ],
          { session },
        );

        return {
          id: createdUser._id.toString(),
          email: createdUser.email ?? null,
          displayName: createdUser.displayName,
          roles: [ROLES.CUSTOMER],
        };
      });
    } catch (err) {
      if (err instanceof ConflictError) {
        throw err;
      }
      if (isMongoDuplicateKeyError(err)) {
        throw new ConflictError('An account with these details could not be created');
      }
      throw err;
    }
  }

  async createSession(input: CreateSessionInput): Promise<StoredSessionRecord> {
    const created = await SessionModel.create({
      userId: input.userId,
      tokenHash: input.tokenHash,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });
    return {
      id: created._id.toString(),
      userId: created.userId.toString(),
      tokenHash: created.tokenHash,
      expiresAt: created.expiresAt,
      revokedAt: created.revokedAt ?? null,
    };
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredSessionRecord | null> {
    const doc = await SessionModel.findOne({ tokenHash }).lean();
    if (!doc) {
      return null;
    }
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      tokenHash: doc.tokenHash,
      expiresAt: doc.expiresAt,
      revokedAt: doc.revokedAt ?? null,
    };
  }

  async revokeSessionById(sessionId: string): Promise<void> {
    await SessionModel.updateOne(
      { _id: sessionId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  async recordAudit(event: AuditEventInput): Promise<void> {
    await AuditLogModel.create({
      actorId: event.actorId,
      actorRole: event.actorRole,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      metadata: event.metadata ?? {},
      ipAddress: event.ipAddress,
      requestId: event.requestId,
    });
  }
}
