import { defineConfig } from "@playwright/test";

const e2ePort = Number(process.env.PLAYWRIGHT_E2E_PORT ?? 3100);
const e2eBaseUrl = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: e2eBaseUrl,
    trace: "on-first-retry",
  },
  webServer: {
    command: `rm -rf .next && PORT=${e2ePort} BIGBOSS_TEST_MODE=1 npm run dev`,
    url: e2eBaseUrl,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
