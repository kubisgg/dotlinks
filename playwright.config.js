import { defineConfig, devices } from "@playwright/test";

const PORT = 4329;
const LINKS_PORT = 4330;

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  // Device presets set their own viewport, so it goes after the spread.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // Safari's engine: the film request once relied on a preload WebKit ignores.
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: `node tests/fixtures/links-server.js ${LINKS_PORT}`,
      url: `http://localhost:${LINKS_PORT}`,
    },
    {
      command: `astro dev --port ${PORT} --ignore-lock`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      env: {
        // The inline film request is only rendered when this is set. Tests mock
        // /api/letterboxd, so the value never reaches Letterboxd.
        LETTERBOXD_USER: "e2e",
        LINKS_URL: `http://localhost:${LINKS_PORT}/links.json`,
        // Overrides a real URL from a local .env.
        BIO_URL: "",
      },
    },
  ],
});
