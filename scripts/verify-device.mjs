// Real Firebase/Nano verification in a dedicated headed Chrome test profile.
// Model generation occurs only through the app's Firebase AI Logic adapter.
import { chromium, expect } from "@playwright/test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import console from "node:console";
import process from "node:process";
import { setTimeout as pause } from "node:timers/promises";
import { openWorkspaceView } from "./workspace-nav.mjs";
mkdirSync("release", { recursive: true });
const folder = mkdtempSync("release/device-verification-");
const started = Date.now();
const context = await chromium.launchPersistentContext(
  resolve("release/nano-test-profile"),
  {
    channel: "chrome",
    headless: false,
    viewport: { width: 1440, height: 1000 },
    // Playwright normally blocks model component delivery in automated profiles.
    ignoreDefaultArgs: [
      "--disable-background-networking",
      "--disable-component-update",
    ],
    args: [
      "--enable-features=OptimizationGuideOnDeviceModel,AIPromptAPIMultimodalInput",
    ],
  },
);
const page = context.pages()[0] ?? (await context.newPage());
const evidence = {
  checkedAt: new Date().toISOString(),
  profile: "dedicated persistent headed Chrome",
  removedTestArguments: [
    "--disable-background-networking",
    "--disable-component-update",
  ],
  enabledTestFeatures: [
    "OptimizationGuideOnDeviceModel",
    "AIPromptAPIMultimodalInput",
  ],
  samples: [],
  local: null,
  hybrid: null,
};
try {
  await page.goto(process.env.CASEWEAVE_DEVICE_URL || "http://127.0.0.1:5173");
  await openWorkspaceView(page, "Privacy center");
  for (let i = 0; i < 7; i++) {
    await page
      .getByRole("button", { name: "Check device availability" })
      .click();
    const status = await page.locator("dl").innerText();
    console.log(JSON.stringify({ phase: "eligibility", status }));
    if (!status.includes("Unavailable on this device")) break;
    await pause(20000);
  }
  await page.getByRole("button", { name: "Test real local inference" }).click();
  for (let i = 0; i < 50; i++) {
    const busy = await page
      .getByRole("button", { name: "Test real local inference" })
      .isDisabled();
    const status = await page.locator("dl").innerText();
    const sample = {
      elapsedSeconds: Math.round((Date.now() - started) / 1000),
      status,
    };
    evidence.samples.push(sample);
    console.log(JSON.stringify(sample));
    if (!busy) {
      evidence.local = {
        source: await page
          .getByTestId("inference-output")
          .getAttribute("data-source")
          .catch(() => null),
        output: await page.getByTestId("inference-output").allTextContents(),
        error: await page.getByRole("alert").allTextContents(),
      };
      break;
    }
    await pause(20000);
  }
  if (evidence.local?.source?.toLowerCase() === "on_device") {
    await page
      .getByRole("button", { name: "Generate safe hybrid checklist" })
      .click();
    await expect(
      page.getByRole("button", { name: "Test real local inference" }),
    ).toBeEnabled({ timeout: 120000 });
    evidence.hybrid = {
      source: await page
        .getByTestId("inference-output")
        .getAttribute("data-source")
        .catch(() => null),
      output: await page.getByTestId("inference-output").allTextContents(),
    };
  }
  await page.screenshot({
    path: folder + "/device-verification.png",
    fullPage: true,
  });
} catch (error) {
  evidence.error = error instanceof Error ? error.name : "Error";
} finally {
  writeFileSync(
    folder + "/device-verification.json",
    JSON.stringify(evidence, null, 2),
  );
  await context.close();
}
