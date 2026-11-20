import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";

test("cleans and analyzes a private CSV locally with physical source lines", async ({
  page,
  context,
  baseURL,
}) => {
  const unexpected: string[] = [];
  context.on("request", (request) => {
    const origin = new URL(request.url()).origin;
    if (origin !== new URL(baseURL!).origin || request.postDataBuffer())
      unexpected.push(request.method() + " " + origin);
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined });
  });
  await page.goto("/");
  await openWorkspaceView(page, "Data workbench");
  const file = page.getByLabel("CSV file");
  await file.setInputFiles({
    name: "ledger.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      ' id ,hours,note\r\n001,0.1, local-csv-canary \r\n001,0.2,"=1+1"\r\n,,\r\n002,3000\r\n',
    ),
  });
  await expect(
    page.getByText("Affected source line 5 (2 fields).", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "2 001 0.1 local-csv-canary" }),
  ).toBeVisible();
  await page.getByLabel("Numeric column").selectOption({ label: "hours" });
  await page.getByLabel("Key column").selectOption({ label: "id" });
  await page.getByRole("button", { name: "Run column analysis" }).click();
  await expect(page.getByTestId("csv-sum")).toHaveText("0.3");
  await expect(
    page.getByText("1 repeated entry · 2 checked · 0 blank."),
  ).toBeVisible();

  const save = page.getByRole("button", { name: "Download cleaned CSV" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Omit 1 irregular record from this copy").check();
  const csvPromise = page.waitForEvent("download");
  await save.click();
  const csv = await csvPromise;
  expect(csv.suggestedFilename()).toBe("ledger-cleaned.csv");
  expect(await readFile(await csv.path(), "utf8")).toBe(
    "id,hours,note,caseweave_source_line\r\n001,0.1,local-csv-canary,2\r\n001,0.2,'=1+1,3\r\n",
  );
  await expect(page.getByTestId("csv-receipt")).toContainText(
    "Trimmed 1 cell and protected 1.",
  );
  const auditPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download audit JSON" }).click();
  const audit = await readFile(await (await auditPromise).path(), "utf8");
  expect(audit).not.toContain("local-csv-canary");
  expect(JSON.parse(audit)).toMatchObject({
    profile: { numeric: { sum: "0.3" }, key: { repeats: 1 } },
    lastExport: {
      receipt: { outputRows: 2, irregularRowsOmitted: 1, blankRowsOmitted: 1 },
    },
  });
  expect(unexpected).toEqual([]);
  await page.reload();
  await openWorkspaceView(page, "Data workbench");
  await expect(page.getByRole("heading", { name: "Open a CSV" })).toBeVisible();
});

test("recovers from invalid CSV and keeps wide tables usable on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Go to view").selectOption("Data workbench");
  await page.getByLabel("CSV file").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('id,note\n1,"unclosed'),
  });
  await expect(page.getByRole("alert")).toContainText(
    "record starting on line 2",
  );
  await expect(page.getByRole("button", { name: "Choose CSV" })).toBeEnabled();
  const columns = Array.from(
    { length: 16 },
    (_, index) => "column_" + (index + 1),
  );
  await page.getByLabel("CSV file").setInputFiles({
    name: "wide.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      columns.join(",") + "\n" + columns.map(() => "value").join(","),
    ),
  });
  const ledger = page.getByRole("region", { name: "CSV source preview" });
  await expect(ledger).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await ledger.focus();
  await expect(ledger).toBeFocused();
  await ledger.press("ArrowRight");
  await expect
    .poll(() => ledger.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
