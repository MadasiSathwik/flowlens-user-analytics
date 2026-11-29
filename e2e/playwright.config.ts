import { defineConfig, devices } from '@playwright/test';

const API_PORT = process.env.E2E_API_PORT || '4010';
const CLIENT_PORT = process.env.E2E_CLIENT_PORT || '5179';
const externalServer = process.env.E2E_EXTERNAL_SERVER === '1';

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${CLIENT_PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  ...(externalServer
    ? {}
    : {
        webServer: {
          command: 'node ./scripts/start-e2e-stack.mjs',
          url: `http://127.0.0.1:${CLIENT_PORT}`,
          reuseExistingServer: false,
          timeout: 60_000,
          env: {
            E2E_API_PORT: API_PORT,
            E2E_CLIENT_PORT: CLIENT_PORT,
          },
        },
      }),
});
