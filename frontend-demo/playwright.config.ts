import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL: "http://localhost:3201", browserName: "chromium", headless: true },
  webServer: { command: "npm run start -- --port 3201", url: "http://localhost:3201", reuseExistingServer: false, timeout: 120_000 },
  reporter: [["list"], ["json", { outputFile: "validation/playwright.json" }]],
});
