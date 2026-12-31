import { defineConfig, devices } from "@playwright/test";

// Browser tests use development mocks. Production bundles exclude all mocks.
const url = "http://localhost:4319";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Playwright's usual half leaves the computer idle; CI machines are smaller.
  workers: process.env.CI ? undefined : "70%",
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: url, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Its own cache, so it can run beside an open dev server.
    command: "bun run dev --port 4319 --strictPort --bypass-lock",
    // An empty address keeps the tests on sample data, whatever .env.local says.
    env: { VITE_CACHE_DIR: "node_modules/.vite-e2e", VITE_API_URL: "" },
    url,
    reuseExistingServer: false,
  },
});
