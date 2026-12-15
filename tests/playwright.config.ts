import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = process.env.ACADEMY_TEST_PORT ?? "3109";
const baseURL = process.env.ACADEMY_TEST_URL ?? "http://127.0.0.1:" + port;
const db = mkdtempSync(join(tmpdir(), "academy-e2e-"));
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { executablePath: process.env.ACADEMY_CHROMIUM },
    trace: "retain-on-failure",
  },
  outputDir: join(db, "test-results"),
  webServer: process.env.ACADEMY_TEST_URL
    ? undefined
    : {
        command: "npm run dev -- --port " + port,
        cwd: join(__dirname, ".."),
        url: baseURL + "/api/state",
        reuseExistingServer: false,
        timeout: 120000,
        env: {
          ACADEMY_DB_PATH: join(db, "test.sqlite"),
          ACADEMY_RUNTIME_ENABLED: "0",
          ACADEMY_OLLAMA: "0",
        },
      },
});
