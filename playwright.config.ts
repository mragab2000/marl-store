import { defineConfig, devices } from "@playwright/test";
import { env, PORT, STAND_IN } from "./tests/test-env";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  workers: 1, // Tests share one shop, so they run in order.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: env.APP_URL, trace: "retain-on-failure", launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /responsive/ },
  ],
  webServer: [
    { command: "npx tsx tests/stripe-stand-in.ts", url: `http://localhost:${STAND_IN}/_test/state`, env, reuseExistingServer: false },
    { command: `npx next start -p ${PORT}`, url: env.APP_URL + "/api/health", env, reuseExistingServer: false },
  ],
});
