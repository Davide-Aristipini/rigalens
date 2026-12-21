import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4177/';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: './e2e/test-results',
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    serviceWorkers: 'block',
    acceptDownloads: true,
    actionTimeout: 8_000,
    launchOptions: {
      args: [
        '--no-proxy-server',
        '--disable-background-networking',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ],
    },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'firefox',
      use: { browserName: 'firefox', viewport: { width: 1366, height: 768 }, launchOptions: { args: [] } },
    },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit', viewport: { width: 390, height: 844 },
        hasTouch: true, isMobile: true, launchOptions: { args: [] },
      },
    },
  ],
  webServer: {
    command: 'node e2e/serve.mjs',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
