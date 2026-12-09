import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:18173';

export default defineConfig({
  testDir: './tests',
  testMatch: 'upload-failure.spec.mjs',
  use: { baseURL: origin, serviceWorkers: 'block' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 18173 --strictPort',
    url: origin,
    timeout: 45_000,
    reuseExistingServer: false,
    env: { VITE_API_URL: `${origin}/__test/api`, VITE_SUPABASE_URL: `${origin}/__test/auth`,
      VITE_SUPABASE_ANON_KEY: 'synthetic-local-client' },
  },
});
