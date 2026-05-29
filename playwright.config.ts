import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'node build/serve.mjs 4173 .',
    url: 'http://localhost:4173/dist/holistiqs-deck.css',
    reuseExistingServer: !process.env.CI,
  },
});
