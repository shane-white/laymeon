import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// E2E_* values live in .env.local alongside the app's own secrets.
// Next loads that file for the dev server, but Playwright doesn't, so load it here.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const LOCAL_URL = "http://localhost:3000";
// Points the suite at an already-running app, such as a Vercel preview.
const externalUrl = process.env.E2E_BASE_URL || undefined;

export default defineConfig({
  testDir: "./e2e",
  // Resets each test persona to its fixture and signs it in: see e2e/fixtures.ts.
  globalSetup: "./e2e/global-setup.ts",
  // Tests share persona accounts in the production database, so run them one
  // at a time until each test owns its own data.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],

  // Turbopack compiles each route on first visit, which can take well over the
  // defaults on Windows.
  timeout: 90_000,
  expect: { timeout: 15_000 },

  use: {
    baseURL: externalUrl ?? LOCAL_URL,
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  // `npm run dev`, not `next dev`: see scripts/dev.mjs.
  webServer: externalUrl
    ? undefined
    : {
        command: "npm run dev",
        url: LOCAL_URL,
        reuseExistingServer: true,
        timeout: 180_000,
        stdout: "ignore",
        stderr: "pipe",
      },
});
