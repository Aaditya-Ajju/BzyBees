import crypto from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

process.env['E2E_RUN_ID'] ??= crypto.randomBytes(6).toString('hex');

const e2eMongoUri =
  process.env['MONGODB_URI'] ?? 'mongodb://localhost:27017/bzybees_e2e?replicaSet=rs0';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  webServer: [
    {
      command: 'pnpm --filter @bzybees/api start',
      url: 'http://localhost:4000/api/v1/health/ready',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        PORT: '4000',
        MONGODB_URI: e2eMongoUri,
        CORS_ORIGIN: 'http://localhost:5173',
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: 'pnpm --filter @bzybees/web preview --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
