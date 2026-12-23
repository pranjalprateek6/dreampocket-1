import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4399);
// Point this at an installed Chrome or Chromium to skip `npx playwright install chromium`.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

/** Drives the built app, served by the real API with a throwaway in-memory PostgreSQL. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 3,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', launchOptions: { executablePath } },
  webServer: {
    command: 'npx vite build && npx tsx tests/e2e/server.ts',
    url: `http://localhost:${PORT}/api/health`,
    env: { E2E_PORT: String(PORT), BCRYPT_COST: '4' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
