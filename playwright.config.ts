import { defineConfig } from "@playwright/test";
const production = process.env.CASEWEAVE_PRODUCTION_TEST === "true";
export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: production ? "http://127.0.0.1:4173" : "http://127.0.0.1:5174",
    channel: "chrome",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: production
      ? "npm run preview -- --port 4173"
      : "npm run dev -- --mode e2e --port 5174",
    url: production ? "http://127.0.0.1:4173" : "http://127.0.0.1:5174",
    reuseExistingServer: true,
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
