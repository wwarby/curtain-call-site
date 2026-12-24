import { defineConfig, devices } from '@playwright/test';
// Read-only smoke test of the deployed site. Never submits the form. `SITE_URL=... npm run test:live`.
export default defineConfig({
  testDir: 'tests/live',
  retries: 1,
  reporter: 'list',
  use: { baseURL: process.env.SITE_URL || 'https://curtaincall.wwarby.com' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'phone', use: { ...devices['Pixel 7'] } }],
});
