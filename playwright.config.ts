import { defineConfig } from '@playwright/test'

const port = 3100
const DATA = '.data-e2e'
// E2E_BROWSER=firefox or webkit runs the app project in that browser. The accounts project stays in Chromium: only Chromium
// has a virtual passkey, and its signed-in sessions work in the other browsers.
const browserName = (process.env.E2E_BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit'
// The context spec reads a page from a server of its own on localhost, which the installation refuses by default.

// The accounts project runs first, on an empty installation, and leaves a signed-in owner for the app project.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'accounts', testMatch: 'onboarding.spec.ts', fullyParallel: false },
    { name: 'app', testIgnore: 'onboarding.spec.ts', dependencies: ['accounts'], use: { storageState: 'tests/e2e/.auth/owner.json', browserName } }
  ],
  webServer: {
    command: `rm -rf ${DATA} && pnpm build && PORT=${port} node .output/server/index.mjs`,
    env: { BLAZONRY_DATA_DIR: DATA, BLAZONRY_SETUP_TOKEN: 'e2e-setup-token', BLAZONRY_MODEL: '', BLAZONRY_CONTEXT_ALLOW_PRIVATE: 'true', BLAZONRY_NO_LOOKUPS: 'true', NUXT_PUBLIC_MARKETING: 'true' },
    url: `http://localhost:${port}`,
    timeout: 300_000,
    reuseExistingServer: false
  }
})
