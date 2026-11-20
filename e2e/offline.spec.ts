import { test, expect } from "@playwright/test";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";
test("production shell reloads offline with retained evidence and PDF export", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.CASEWEAVE_PRODUCTION_TEST !== "true",
    "Service worker is registered only in production builds.",
  );
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await page.getByRole("button", { name: "Turn off guided mode" }).click();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Your investigation workspace" }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Next step" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Page help", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "How to use the dashboard" }),
  ).toContainText("fictional overtime records");
  const mark = page.locator("img.brand-icon");
  await expect(mark).toBeVisible();
  await expect
    .poll(() =>
      mark.evaluate((image) =>
        image instanceof HTMLImageElement ? image.naturalWidth : 0,
      ),
    )
    .toBeGreaterThan(0);
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Case 001 — Overtime Payment Discrepancy" });
  await page
    .getByRole("button", { name: "Investigation", exact: true })
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: false }).click();
  expect((await download).suggestedFilename()).toBe("caseweave-report.pdf");
  await openWorkspaceView(page, "Data workbench");
  await page.getByRole("button", { name: "Try example" }).click();
  await expect(
    page.getByRole("heading", { name: "Source preview" }),
  ).toBeVisible();
  await page.getByLabel("Numeric column").selectOption({ label: "amount" });
  await page.getByRole("button", { name: "Run column analysis" }).click();
  await expect(page.getByTestId("csv-sum")).toHaveText("326");
  await context.setOffline(false);
});
