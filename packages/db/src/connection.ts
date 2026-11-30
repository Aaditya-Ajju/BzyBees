import mongoose, { Types } from 'mongoose';

export function isValidObjectId(id: string): boolean {
  return Types.ObjectId.isValid(id);
}

export function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export type DbObjectId = Types.ObjectId;

export interface DatabaseReadiness {
  mongodb: 'up' | 'down';
  replicaSet: 'ready' | 'unavailable';
}

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    return mongoose;
  }

  return mongoose.connect(uri, {
    autoIndex: false,
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.disconnected) {
    await mongoose.disconnect();
  }
}

function isTransientMongoError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const maybeErr = err as { code?: unknown; errorLabels?: unknown };
  if (maybeErr.code === 112) {
    return true;
  }
  return (
    Array.isArray(maybeErr.errorLabels) &&
    maybeErr.errorLabels.includes('TransientTransactionError')
  );
}

export async function withDatabaseTransaction<T>(
  fn: (session: mongoose.ClientSession) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(async () => fn(session));
    } catch (err) {
      lastError = err;
      if (!isTransientMongoError(err) || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
    } finally {
      await session.endSession();
    }
  }
  throw lastError;
}

export async function checkDatabaseReadiness(): Promise<DatabaseReadiness> {
  if (
    mongoose.connection.readyState !== mongoose.ConnectionStates.connected ||
    !mongoose.connection.db
  ) {
    return { mongodb: 'down', replicaSet: 'unavailable' };
  }

  try {
    const admin = mongoose.connection.db.admin();
    await admin.command({ ping: 1 });

    const hello = (await admin.command({ hello: 1 })) as {
      isWritablePrimary?: boolean;
      setName?: string;
    };

    const replicaReady = Boolean(hello.setName && hello.isWritablePrimary);

    return {
      mongodb: 'up',
      replicaSet: replicaReady ? 'ready' : 'unavailable',
    };
  } catch {
    return { mongodb: 'down', replicaSet: 'unavailable' };
  }
}
