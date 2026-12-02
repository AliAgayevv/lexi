import { defineConfig, devices } from '@playwright/test';

/**
 * Screen snapshots for design review (not a regression suite): every API call is mocked
 * with fixtures from e2e/fixtures.ts, so no server or database is needed.
 *   npm run screenshots -w @lexi/client   → apps/client/screenshots/*.png
 */
const PORT = 5199;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  reporter: 'list',
  fullyParallel: true,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: false,
    hasTouch: true,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    // The dev service worker would cache and answer requests the tests mock.
    serviceWorkers: 'block',
  },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
