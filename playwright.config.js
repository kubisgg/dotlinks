import { defineConfig, devices } from "@playwright/test";

const PORT = 4329;

export default defineConfig({
  testDir: "e2e",
  // Every test is timing-based, so parallel workers on a small CI runner would
  // only add noise.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  // Device presets set their own viewport, so it goes after the spread.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // Safari's engine: the film request once relied on a preload WebKit ignores.
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `astro dev --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // The inline film request is only rendered when this is set. Tests mock
    // /api/letterboxd, so the value never reaches Letterboxd.
    env: { LETTERBOXD_USER: "e2e" },
  },
});
