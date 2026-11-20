import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";

test("the demo shows the calculation in one step and all views fit a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  const view = page.getByLabel("Go to view", { exact: true });
  const demo = page.getByRole("button", {
    name: "Load demo case",
    exact: true,
  });
  await expect(demo).toHaveCount(1);
  await demo.click();
  await expect(view).toHaveValue("Investigation");
  await expect(page.locator(".difference strong")).toHaveText("20 h");

  const views = {
    Dashboard: "Your investigation workspace",
    Documents: "Evidence register",
    "Data workbench": "Open a CSV",
    Investigation: "Financial reconciliation",
    "Case intelligence": "Case intelligence",
    "Evidence graph": "Unified review question",
    Findings: "Findings",
    Reports: "Investigation report",
    "Privacy center": "Control what leaves this device",
    Settings: "Settings",
  };
  for (const [name, heading] of Object.entries(views)) {
    await view.selectOption(name);
    await expect(
      page.getByRole("heading", { name: heading, exact: true }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Page help", exact: true }).click();
    await expect(page.locator("#page-guide").getByRole("listitem")).toHaveCount(
      3,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      name,
    ).toBe(320);
  }
});

test("guided tips can be disabled while on-demand help stays available", async ({
  page,
}) => {
  const outsidePosts: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "POST" && url.hostname !== "127.0.0.1")
      outsidePosts.push(url.hostname);
  });
  await page.goto("/");
  const tip = page.getByRole("complementary", { name: "Next step" });
  const help = page.getByRole("button", { name: "Page help", exact: true });
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  const moreTools = nav.locator("summary");
  await expect(tip).toContainText("Load demo case");
  await expect(nav.getByRole("button")).toHaveText([
    "Dashboard",
    "Documents",
    "Investigation",
    "Findings",
    "Reports",
  ]);
  await expect(moreTools).toHaveText("More tools");

  await tip.getByRole("button", { name: "Turn off guided mode" }).click();
  await expect(tip).toHaveCount(0);
  await expect(help).toBeFocused();
  await page.reload();
  await expect(tip).toHaveCount(0);
  await help.click();
  const guide = page.getByRole("region", { name: "How to use the dashboard" });
  await expect(guide).toContainText("fictional overtime records");
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await guide.getByRole("button", { name: "Explain with AI" }).click();
  await expect(
    guide.getByText("AI help is unavailable right now.", { exact: false }),
  ).toBeVisible();
  await expect(guide.getByRole("listitem")).toHaveCount(3);
  expect(outsidePosts).toEqual([]);

  await moreTools.focus();
  await page.keyboard.press("Enter");
  await expect(
    nav.getByRole("button", { name: "Settings", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(moreTools).toBeFocused();
  await expect(
    nav.getByRole("button", { name: "Settings", exact: true }),
  ).toBeHidden();
  await moreTools.click();
  const settingsLink = nav.getByRole("button", {
    name: "Settings",
    exact: true,
  });
  await expect(settingsLink).toBeVisible();
  await page
    .getByText("Review workplace records, compare source passages", {
      exact: false,
    })
    .click();
  await expect(settingsLink).toBeHidden();
  await openWorkspaceView(page, "Settings");
  await expect(help).toHaveAttribute("aria-expanded", "false");
  const guided = page.getByRole("checkbox", { name: "Show guided tips" });
  await expect(guided).not.toBeChecked();
  await guided.check();
  await expect(tip).toBeVisible();
  await openWorkspaceView(page, "Documents");
  await expect(tip).toContainText("Choose a current case");
  await help.click();
  await expect(
    page.getByRole("region", { name: "How to use Documents" }),
  ).toContainText("Import evidence");
  await page.getByRole("button", { name: "New case", exact: true }).click();
  await page.getByLabel("Case title").fill("Synthetic guided entry");
  await page.getByRole("button", { name: "Save case", exact: true }).click();
  await expect(page.getByLabel("Current case")).toHaveValue(/.+/);
  await expect(page.getByRole("main")).toHaveAttribute(
    "data-page",
    "Documents",
  );
  await expect(tip).toContainText("Import evidence");
});

test("a late CSV citation opens at the cited record and Escape returns to the citation", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  const rows = Array.from({ length: 30 }, (_, index) =>
    [
      "timesheet",
      "EMP-" + (index + 1),
      "2026-09",
      "2026-09-08",
      "1.25",
      "TS-" + (index + 1),
    ].join(","),
  );
  await page.getByRole("button", { name: "Documents", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "long-timesheet.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      [
        "record_type,employee_id,period,date,overtime_hours,record_id",
        ...rows,
      ].join("\n"),
    ),
  });
  await expect(
    page.getByRole("heading", { name: "long-timesheet.csv" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(page.getByRole("main")).toHaveAttribute(
    "data-page",
    "Investigation",
  );
  const citation = page
    .getByRole("button", { name: "long-timesheet.csv · line 31", exact: true })
    .first();
  await citation.click();
  const reader = page.getByRole("dialog", { name: "Source evidence" });
  const record = reader.locator(".source-passage.highlighted");
  await expect(record).toContainText(
    "timesheet,EMP-30,2026-09,2026-09-08,1.25,TS-30",
  );
  await expect(record).toBeInViewport({ ratio: 0.8 });
  await expect(
    reader.getByRole("button", { name: "Close source" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(reader).toHaveCount(0);
  await expect(citation).toBeFocused();
});

test("case settings persist and the text report preserves multilingual evidence", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New case", exact: true }).click();
  await page.getByLabel("Case title").fill("Synthetic international review");
  await page.getByRole("button", { name: "Save case", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "synthetic-statement.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "The employee reported unpaid overtime. مراجعة السجلات",
    ),
  });
  await expect(
    page.getByRole("heading", { name: "synthetic-statement.txt" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await openWorkspaceView(page, "Settings");
  await page.getByLabel("Appearance").selectOption("dark");
  await page.getByRole("button", { name: "Archive case", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Restore case", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Synthetic international review" });
  await expect(page.getByText("Archived case", { exact: true })).toBeVisible();
  await openWorkspaceView(page, "Settings");
  await page.getByRole("button", { name: "Restore case", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Archive case", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Export PDF", exact: true }),
  ).toBeDisabled();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export text", exact: true }).click();
  expect(await readFile(await (await pending).path(), "utf8")).toContain(
    "مراجعة السجلات",
  );
});
