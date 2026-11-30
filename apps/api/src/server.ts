import { connectDatabase, disconnectDatabase } from '@bzybees/db';
import { createApp } from './app.js';
import { loadApiConfig } from './common/env.js';
import { logger } from './common/logger.js';

async function start(): Promise<void> {
  const config = loadApiConfig();

  await connectDatabase(config.mongodbUri);
  logger.info('Connected to MongoDB');

  const app = createApp({ config });
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'BzyBees API listening');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down API');
    server.close(() => {
      void disconnectDatabase().finally(() => {
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => {
    shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    shutdown('SIGTERM');
  });
}

start().catch((err: unknown) => {
  logger.error({ err }, 'Failed to start BzyBees API');
  process.exit(1);
});
