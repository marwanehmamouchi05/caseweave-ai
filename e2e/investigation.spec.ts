import { test, expect } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";
test("complete local investigation, privacy denial and deletion", async ({
  page,
  context,
}, testInfo) => {
  const requests: { url: string; method: string; body: string | null }[] = [];
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method(), body: r.postData() }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Case 001 — Overtime Payment Discrepancy",
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("columnheader", { name: "Recorded minus paid" }),
  ).toBeVisible();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await page
    .getByRole("button", { name: /^employment-agreement\.txt .*passage/ })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: "Source evidence" }),
  ).toContainText("Clause 8");
  await page.getByRole("button", { name: "Close source" }).click();
  await page
    .getByRole("button", { name: "Findings", exact: false })
    .first()
    .click();
  await page.getByText("Review finding", { exact: true }).first().click();
  await page.getByLabel("Review status").first().selectOption("accepted");
  await expect(
    page.getByText("accepted", { exact: true }).first(),
  ).toBeVisible();
  await openWorkspaceView(page, "Evidence graph");
  await expect(
    page.getByRole("heading", { name: "Unified review question" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-preview")).toContainText("20 hours");
  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: false }).click();
  expect((await pdfDownload).suggestedFilename()).toBe("caseweave-report.pdf");
  await openWorkspaceView(page, "Privacy center");
  await page.getByRole("button", { name: "Check device availability" }).click();
  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    '"differenceHours": "20"',
  );
  await expect(page.getByRole("dialog").locator("pre")).not.toContainText(
    "Avery",
  );
  const before = requests.length;
  await page.getByRole("button", { name: "Reject and keep local" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    requests.slice(before).filter((r) => r.method === "POST"),
  ).toHaveLength(0);
  await page.getByRole("button", { name: "Test real local inference" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Firebase is not configured",
  );
  await page.getByRole("button", { name: "Dismiss error" }).click();
  await page
    .getByRole("button", { name: "Generate safe hybrid checklist" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Firebase is not configured",
  );
  await page.getByRole("button", { name: "Dismiss error" }).click();
  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  await page.getByRole("button", { name: "Authorize this payload" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Firebase is not configured",
  );
  await expect(
    page.getByRole("button", { name: "Reject and keep local" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close preview" }).click();
  await page.getByRole("button", { name: "Dismiss error" }).click();
  const external = requests.filter(
    (r) =>
      !r.url.startsWith("http://127.0.0.1:5174") &&
      !r.url.startsWith("ws://127.0.0.1:5174"),
  );
  expect(external).toEqual([]);
  mkdirSync(testInfo.outputDir, { recursive: true });
  const runtime = await page.evaluate(async () => ({
    userAgent: navigator.userAgent,
    languageModelAvailable: "LanguageModel" in globalThis,
    availability:
      "LanguageModel" in globalThis
        ? await (
            globalThis as unknown as {
              LanguageModel: { availability: () => Promise<string> };
            }
          ).LanguageModel.availability()
        : null,
  }));
  writeFileSync(
    testInfo.outputPath("browser-runtime.json"),
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        ...runtime,
        externalRequests: external,
        requestCount: requests.length,
        note: "No Firebase configuration supplied. No live SDK inference succeeded.",
      },
      null,
      2,
    ),
  );
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.screenshot({
    path: testInfo.outputPath("dashboard.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Investigation", exact: true })
    .click();
  await page.screenshot({
    path: testInfo.outputPath("investigation.png"),
    fullPage: true,
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Investigation", exact: true })
    .click();
  // Case selection is explicit after reload; evidence remains in IndexedDB.
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Case 001 — Overtime Payment Discrepancy" });
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-preview")).toContainText("20 hours");
  await context.setOffline(false);
  await openWorkspaceView(page, "Settings");
  await page.getByRole("button", { name: "Delete case", exact: true }).click();
  await page.getByRole("button", { name: "Delete case and evidence" }).click();
  await expect(
    page.getByText("Your first investigation starts here"),
  ).toBeVisible();
});
test("compares source passages without AI and exports the persisted human decision", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await page.getByRole("button", { name: "Documents", exact: true }).click();
  const reader = page.getByRole("dialog", { name: "Source evidence" });
  for (const name of ["employee-complaint.txt", "employment-agreement.txt"]) {
    await page
      .locator("article")
      .filter({ has: page.getByRole("heading", { name, exact: true }) })
      .getByRole("button", { name: "Inspect source" })
      .click();
    await reader
      .getByRole("button", { name: "Compare passage 2", exact: true })
      .click();
    if (name === "employee-complaint.txt") {
      await page.keyboard.press("Escape");
      await expect(reader).toHaveCount(0);
      await expect(
        page
          .locator("article")
          .filter({ has: page.getByRole("heading", { name, exact: true }) })
          .getByRole("button", { name: "Inspect source" }),
      ).toBeFocused();
    }
  }
  await reader
    .getByRole("button", { name: "Compare selected passages" })
    .click();
  const comparison = page.locator(".source-comparison");
  await expect(comparison).toContainText("Avery Rowan reported");
  await expect(comparison).toContainText("Clause 8");
  await comparison.getByText("Adjacent source context").first().click();
  await expect(
    comparison.getByText(/This allegation requires verification/),
  ).toBeVisible();
  const note = "Request the signed approval and the rate schedule.";
  await comparison.getByLabel("Investigator note").fill(note);
  await comparison
    .getByRole("button", { name: "Save comparison to findings" })
    .click();
  const finding = page
    .locator(".finding")
    .filter({ hasText: "Investigator-selected comparison" });
  await finding.getByText("Review finding", { exact: true }).click();
  await finding.getByLabel("Review status").selectOption("accepted");
  await expect(finding.locator(".review-state")).toHaveText("accepted");
  await page.reload();
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Case 001 — Overtime Payment Discrepancy" });
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-preview")).toContainText(note);
  const brief = page.getByRole("region", { name: "Follow-up brief" });
  await expect(brief).toContainText(note);
  await expect(
    brief.getByRole("button", { name: /^employment-agreement.txt/ }),
  ).toBeVisible();
  const followUp = page.waitForEvent("download");
  await brief.getByRole("button", { name: "Export follow-up brief" }).click();
  const handoff = readFileSync(await (await followUp).path(), "utf8");
  expect(handoff).toContain(note);
  expect(handoff).toContain("employment-agreement.txt, Characters");
  expect(handoff).toContain("employee-complaint.txt, Characters");
  expect(handoff).not.toContain("Avery Rowan reported");
  expect(handoff).not.toContain("Signed 2026-01-12");
  const txt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export text", exact: true }).click();
  const written = readFileSync(await (await txt).path(), "utf8");
  expect(written).toMatch(
    /Investigator-selected comparison\s+Type: documentary; review: accepted/,
  );
  expect(written).toContain(note);
  expect(written).toContain("20 hours in the supplied records");
  expect(written).toContain("Clause 8");
  const pdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: false }).click();
  const encoded = readFileSync(await (await pdf).path()).toString("base64");
  const exportedPdfText = await page.evaluate(async (base64) => {
    const path = "/src/parsing.ts";
    const { parseFile } = await import(path);
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const pdf = await parseFile(new File([bytes], "export.pdf"));
    return pdf.anchors.map((item: { text: string }) => item.text).join(" ");
  }, encoded);
  expect(exportedPdfText).toContain("20 hours");
  expect(exportedPdfText).toContain(note);
  await page.getByRole("button", { name: "Documents", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "new-approval-response.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "Fictional update: the draft approval was withdrawn. Recheck the record.",
    ),
  });
  await expect(
    page.getByRole("heading", { name: "new-approval-response.txt" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    brief.getByRole("button", { name: "Export follow-up brief" }),
  ).toHaveCount(0);
  await expect(page.locator(".report-preview")).toContainText(
    "Historical findings and notes",
  );
  await expect(page.locator(".report-preview")).toContainText(note);
});

test("a change from another tab invalidates a prepared cloud disclosure", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await openWorkspaceView(page, "Privacy center");
  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  const authorize = page.getByRole("button", {
    name: "Authorize this payload",
  });
  await expect(authorize).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/");
  await other
    .getByLabel("Current case")
    .selectOption({ label: "Case 001 — Overtime Payment Discrepancy" });
  await openWorkspaceView(other, "Settings");
  await other.getByRole("button", { name: "Rename case", exact: true }).click();
  await other.getByLabel("Case title").fill("Updated in the other tab");
  await other.getByRole("button", { name: "Save case", exact: true }).click();
  await expect(authorize).toBeDisabled();
  await expect(page.getByRole("dialog")).toContainText("The case changed");
});
test("extracts a real PDF text layer locally and rejects an empty scanned page", async ({
  page,
}) => {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  pdf.text("Clause 8: overtime compensation requires approval.", 20, 20);
  const blank = new jsPDF();
  await page.goto("/");
  await page.getByRole("button", { name: "New case", exact: true }).click();
  await page.getByLabel("Case title").fill("PDF extraction");
  await page.getByRole("button", { name: "Save case", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "agreement.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf.output("arraybuffer")),
  });
  await expect(
    page.getByRole("heading", { name: "agreement.pdf" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Inspect source", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Clause 8");
  await expect(page.getByRole("dialog")).toContainText("Page 1");
  await page.getByRole("button", { name: "Close source" }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(blank.output("arraybuffer")),
  });
  await expect(page.getByRole("alert")).toContainText("OCR");
});
test("import text and CSV, display malicious text safely, remain responsive", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New case", exact: true }).click();
  await page.getByLabel("Case title").fill("Local import test");
  await page.getByRole("button", { name: "Save case", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles([
    {
      name: "statement.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "2026-10-01: overtime allegation. <script>window.hacked=true</script>",
      ),
    },
    {
      name: "records.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "record_type,employee_id,period,overtime_hours\ntimesheet,T1,2026-09,35\npayroll,T1,2026-09,15",
      ),
    },
  ]);
  await expect(
    page.getByRole("heading", { name: "statement.txt" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Investigation", exact: true })
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  expect(await page.evaluate(() => Object.hasOwn(window, "hacked"))).toBe(
    false,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
