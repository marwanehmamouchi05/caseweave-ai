import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const expected = JSON.parse(
  readFileSync("fixtures/impact/expected.v1.json", "utf8"),
) as {
  folder: string;
  primary: string;
  duplicate: string;
  period: string;
  recorded: string;
  paid: string;
  difference: string;
  approval: string;
  missing: string;
  note: string;
}[];

for (const example of expected) {
  test(`fictional reviewer tasks for ${example.folder}`, async ({ page }) => {
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("New case").click();
    await page
      .getByLabel("Case title")
      .fill(`Reviewer exercise ${example.folder}`);
    await button("Save case").click();
    const fileNames = [
      "claim.txt",
      "approval-policy.txt",
      "timesheets.csv",
      "payroll.csv",
      "payroll-supplement.csv",
    ];
    await page.getByLabel("Import evidence files").setInputFiles(
      fileNames.map((name) => ({
        name,
        mimeType: name.endsWith(".csv") ? "text/csv" : "text/plain",
        buffer: readFileSync(`fixtures/impact/${example.folder}/${name}`),
      })),
    );
    await expect(
      page.getByRole("heading", { name: "approval-policy.txt" }),
    ).toBeVisible();
    await button("Analyze evidence").click();
    await button("Investigation").click();
    const mainGroup = page
      .locator(".reconciliation")
      .filter({ hasText: example.primary });
    await expect(mainGroup).toContainText(example.period);
    await expect(mainGroup.locator("tbody")).toContainText(
      `${example.recorded} h`,
    );
    await expect(mainGroup.locator("tbody")).toContainText(`${example.paid} h`);
    await expect(mainGroup.locator(".difference strong")).toHaveText(
      `${example.difference} h`,
    );
    await expect(
      mainGroup.getByRole("button", { name: /timesheets.csv.*line [23]/ }),
    ).toHaveCount(2);
    await expect(
      mainGroup.getByRole("button", { name: /payroll.csv.*line 2/ }),
    ).toBeVisible();
    const duplicate = page
      .locator(".reconciliation")
      .filter({ hasText: example.duplicate });
    await expect(duplicate.locator(".difference strong")).toHaveText(
      "Withheld",
    );
    await expect(duplicate).toContainText("Repeated payroll record ID");
    await expect(
      duplicate.getByRole("button", { name: /payroll-supplement.csv.*line 2/ }),
    ).toBeVisible();

    await button("Documents").click();
    const reader = page.getByRole("dialog", { name: "Source evidence" });
    for (const name of ["claim.txt", "approval-policy.txt"]) {
      await page
        .locator("article")
        .filter({ has: page.getByRole("heading", { name, exact: true }) })
        .getByRole("button", { name: "Inspect source" })
        .click();
      if (name === "approval-policy.txt") {
        await expect(reader).toContainText(example.approval);
        await expect(reader).toContainText(example.missing);
      }
      await reader
        .getByRole("button", { name: "Compare passage 2", exact: true })
        .click();
      if (name === "claim.txt") await button("Close source").click();
    }
    await button("Compare selected passages").click();
    await page.getByLabel("Investigator note").fill(example.note);
    await button("Save comparison to findings").click();
    const finding = page
      .locator(".finding")
      .filter({ hasText: "Investigator-selected comparison" });
    await finding.getByText("Review finding", { exact: true }).click();
    await finding.getByLabel("Review status").selectOption("accepted");
    await expect(finding.locator(".review-state")).toHaveText("accepted");
    await button("Reports").click();
    const brief = page.getByRole("region", { name: "Follow-up brief" });
    await expect(brief).toContainText(example.note);
    const downloadable = page.waitForEvent("download");
    await brief.getByRole("button", { name: "Export follow-up brief" }).click();
    const handoff = readFileSync(await (await downloadable).path(), "utf8");
    expect(handoff).toContain(example.note);
    expect(handoff).toContain("approval-policy.txt, Characters");
    expect(handoff).toContain("claim.txt, Characters");
    expect(handoff).not.toContain(example.approval);
  });
}
