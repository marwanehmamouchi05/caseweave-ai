import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";
test("investigator views pass automated WCAG A/AA checks in both themes", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") {
      await openWorkspaceView(page, "Settings");
      await page.getByLabel("Appearance").selectOption("dark");
      await page
        .getByRole("button", { name: "Dashboard", exact: true })
        .click();
    }
    for (const name of [
      "Dashboard",
      "Documents",
      "Data workbench",
      "Investigation",
      "Case intelligence",
      "Evidence graph",
      "Findings",
      "Reports",
      "Privacy center",
      "Settings",
    ]) {
      await openWorkspaceView(page, name);
      if (name === "Data workbench") {
        await expect(
          page.getByRole("heading", { name: "Open a CSV" }),
        ).toBeVisible();
        await page.getByRole("button", { name: "Try example" }).click();
        await expect(
          page.getByRole("heading", { name: "Source preview" }),
        ).toBeVisible();
      }
      if (name === "Case intelligence") {
        await expect(
          page.getByRole("button", { name: "Generate local intelligence" }),
        ).toBeVisible();
      }
      if (name === "Dashboard") {
        await page
          .getByRole("button", { name: "Page help", exact: true })
          .click();
      }
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
      ).toEqual([]);
    }
  }
});
