import { defineConfig, devices } from "@playwright/test";

// README screenshots (--project screens) and the walkthrough video (--project tour). Run each one on a freshly
// migrated and seeded database, see the comments in the specs.
export default defineConfig({
  testDir: "./tests/screenshots",
  timeout: 120_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    timezoneId: "Asia/Bangkok",
    locale: "en-GB",
    launchOptions: { args: ["--lang=en-GB"] },
  },
  projects: [
    { name: "screens", testMatch: /screens\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    { name: "tour", testMatch: /tour\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
  ],
});
