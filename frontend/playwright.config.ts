import { defineConfig, devices } from '@playwright/test';

const PORT = 4100;
// Recording talks to a real node, which can take seconds per answer.
const RECORDING = Boolean(process.env.E2E_API_URL);

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/results',
  fullyParallel: true,
  timeout: RECORDING ? 120_000 : 30_000,
  expect: { timeout: RECORDING ? 60_000 : 5_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node e2e/serve.mjs',
    url: `http://localhost:${PORT}/imls`,
    // A running server may not pass /api/ on to the node, so recording always starts its own.
    reuseExistingServer: !process.env.CI && !RECORDING,
    env: { E2E_PORT: String(PORT), E2E_API_URL: process.env.E2E_API_URL ?? '' },
  },
});
