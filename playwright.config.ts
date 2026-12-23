import { defineConfig } from '@playwright/test'

const port = 3100

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: `pnpm build && PORT=${port} node .output/server/index.mjs`,
    url: `http://localhost:${port}`,
    timeout: 300_000,
    reuseExistingServer: false
  }
})
