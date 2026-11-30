import { connectDatabase, disconnectDatabase } from './connection.js';
import { initializeDatabase } from './init.js';

async function main(): Promise<void> {
  const uri = process.env['MONGODB_URI'] ?? 'mongodb://localhost:27017/bzybees?replicaSet=rs0';
  await connectDatabase(uri);
  try {
    const result = await initializeDatabase();
    process.stdout.write(
      `Database initialized: ${String(result.indexesSynced)} models indexed, ${String(result.rolesEnsured)} roles ensured.\n`,
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err: unknown) => {
  process.stderr.write(`Database initialization failed: ${err instanceof Error ? err.message : 'unknown error'}\n`);
  process.exit(1);
});
