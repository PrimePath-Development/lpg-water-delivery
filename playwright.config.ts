import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  // One worker keeps the laptop light (CLAUDE.md).
  workers: 1,
  fullyParallel: false,
  forbidOnly: isCI,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  // Customers and drivers use low-cost Android phones.
  projects: [{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "pnpm dev",
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
