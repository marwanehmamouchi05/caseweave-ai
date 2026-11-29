import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a case receives one client balance and a declined request returns no data", async ({
  page,
}) => {
  await page.goto("/firmweave.html");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const department = (name: string) =>
    page
      .getByRole("navigation", { name: "Departments" })
      .getByRole("button", { name, exact: true });
  const handoffs = page.getByText("Department handoffs and access check");
  await button("Try the sample company").click();
  await button("Approve and turn on").click();
  await button("Legal Case review").click();
  await handoffs.click();
  const client = page.getByLabel("Request a specific client balance");
  await client.fill("Northlake");
  await button("Request client balance").click();
  await expect(page.getByText("Requested client:")).toContainText("Northlake");
  await client.fill("Harbor Studio");
  await button("Request client balance").click();
  await expect(
    page.getByText("Requested client:").filter({ hasText: "Harbor Studio" }),
  ).toBeVisible();
  await button("Home").click();
  await button("Northlake balance request Finance").click();
  const request = (name: string) =>
    page.locator(".fw-handoff").filter({ hasText: name });
  await request("Northlake")
    .getByRole("button", { name: "Preview aggregate release" })
    .click();
  await expect(
    request("Northlake").getByText("Outstanding balance: 60000", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(request("Northlake")).toContainText("Recipient: Legal");
  await expect(request("Northlake")).toContainText(
    "Source rows used in this calculation: 3",
  );
  const proof = request("Northlake").getByRole("region", {
    name: "Calculation proof",
  });
  await expect(proof.getByRole("row")).toHaveCount(4);
  await expect(
    request("Northlake").getByRole("region", { name: "Release preview" }),
  ).toContainText("0 source rows shared");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth),
    )
    .toBeLessThanOrEqual(390);
  await request("Northlake")
    .getByRole("button", { name: "Approve aggregate release" })
    .click();
  await request("Harbor Studio")
    .getByRole("button", { name: "Decline request" })
    .click();
  await department("Legal").click();
  if (!(await request("Northlake").isVisible())) await handoffs.click();
  await request("Northlake").getByText("View release receipt").click();
  await expect(
    request("Northlake").locator("dd").getByText("Outstanding balance: 60000"),
  ).toBeVisible();
  await expect(request("Northlake")).not.toContainText(
    /93000|187000|280000|Billing export\.csv|Source rows used in this calculation/,
  );
  await expect(request("Northlake").getByRole("table")).toHaveCount(0);
  await expect(request("Harbor Studio")).toContainText(
    "Declined. No balance was shared.",
  );
  await expect(request("Harbor Studio")).not.toContainText(
    "Outstanding balance:",
  );
});

test("sets up six assistants, verifies results, and releases only an approved aggregate", async ({
  page,
}) => {
  await page.goto("/firmweave.html");
  await page.getByRole("button", { name: "Try the sample company" }).click();
  await expect(
    page.getByRole("heading", { name: "Review Company Blueprint" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Approve and turn on" }).click();
  await expect(
    page.getByRole("heading", { name: "Aster Vale Group" }),
  ).toBeVisible();
  for (const name of [
    "Legal",
    "Finance",
    "HR",
    "Operations",
    "IT",
    "Client Services",
  ]) {
    await expect(
      page.getByRole("button", { name: new RegExp(`^${name} `) }),
    ).toBeVisible();
  }

  await page.getByRole("button", { name: "Legal Case review" }).click();
  await page.getByText("Timeline from dated source passages").click();
  await expect(
    page.getByText("Supply agreement.txt · Passage 1"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Build cited timeline" }).click();
  await expect(
    page.getByRole("heading", { name: "Cited case timeline" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Work result" })).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(
    page.getByRole("button", { name: "Export reviewed brief" }),
  ).toBeVisible();

  await page.getByText("Department handoffs and access check").click();
  await page
    .getByRole("button", { name: "Request billing total from Finance" })
    .click();
  await expect(page.getByText("Awaiting Finance review")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Departments" })
    .getByRole("button", { name: "Finance" })
    .click();
  await page.getByRole("button", { name: "Calculate dashboard" }).click();
  const dashboard = page.getByRole("region", { name: "Billing dashboard" });
  await expect(dashboard.getByText("93000", { exact: true })).toBeVisible();
  await dashboard.getByText("Show proof").click();
  await expect(
    dashboard.getByText(
      "Outstanding = 280000 billed − 187000 collected = 93000.",
    ),
  ).toBeVisible();
  if (
    !(await page
      .getByRole("button", { name: "Preview aggregate release" })
      .isVisible())
  ) {
    await page.getByText("Department handoffs and access check").click();
  }
  await page
    .getByRole("button", { name: "Try restricted Legal request" })
    .click();
  await expect(page.getByRole("status")).toContainText("Access blocked");
  await page.getByRole("button", { name: "Preview aggregate release" }).click();
  await expect(
    page.getByText(
      "Only this total will be shared. Source rows stay with Finance.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Approve aggregate release" }).click();
  await expect(
    page
      .getByRole("strong")
      .filter({ hasText: /^Outstanding balance: 93000$/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Departments" })
    .getByRole("button", { name: "Legal" })
    .click();
  if (
    !(await page
      .getByRole("strong")
      .filter({ hasText: /^Outstanding balance: 93000$/ })
      .isVisible())
  ) {
    await page.getByText("Department handoffs and access check").click();
  }
  await expect(
    page
      .getByRole("strong")
      .filter({ hasText: /^Outstanding balance: 93000$/ }),
  ).toBeVisible();
  await page.getByText("View release receipt").click();
  const receipt = page
    .locator("details[open]")
    .filter({
      has: page.getByText("Approved payload", { exact: true }),
    })
    .last();
  await expect(receipt.getByText("Finance", { exact: true })).toBeVisible();
  await expect(receipt.getByText("Legal", { exact: true })).toBeVisible();
  await expect(
    receipt.getByText(
      "None. The receiving department sees the approved total.",
    ),
  ).toBeVisible();
  await expect(receipt.getByText(/billing\.csv|280000|187000/i)).toHaveCount(0);
  await page.getByText("View release receipt").click();
  await page.getByRole("button", { name: "Privacy & Access" }).click();
  await expect(
    page.getByText("Restricted document request blocked before retrieval"),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Aster Vale Group" }),
  ).toBeVisible();
});

test("core Firmweave views pass automated accessibility checks", async ({
  page,
}) => {
  await page.goto("/firmweave.html");
  await page.getByRole("button", { name: "Try the sample company" }).click();
  await expect(
    page.getByRole("heading", { name: "Review Company Blueprint" }),
  ).toBeVisible();
  async function scan(name: string) {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map((node) => node.target),
      })),
      name,
    ).toEqual([]);
  }
  await scan("Blueprint");
  await page.getByRole("button", { name: "Approve and turn on" }).click();
  await page.getByRole("button", { name: "Legal Case review" }).click();
  await page.getByRole("button", { name: "Build cited timeline" }).click();
  await page
    .getByRole("region", { name: "Work result" })
    .getByText("Show proof")
    .click();
  await scan("Legal and sources");
  await page
    .getByRole("navigation", { name: "Departments" })
    .getByRole("button", { name: "Finance" })
    .click();
  await page.getByRole("button", { name: "Calculate dashboard" }).click();
  await expect(
    page.getByRole("region", { name: "Billing dashboard" }),
  ).toBeVisible();
  await scan("Finance dashboard");
  await page.getByRole("button", { name: "Privacy & Access" }).click();
  await scan("Privacy and Access");
});

test("a first-time owner starts without a template and assigns a local file", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/firmweave.html");
  await page.getByRole("button", { name: "Set up my company" }).click();
  await page.getByLabel("Company name").fill("Harbor Creative");
  await page
    .getByLabel("How does your company work?")
    .fill("Our People team helps staff use the handbook.");
  await page.locator('input[type="file"]').setInputFiles({
    name: "handbook.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Request planned leave from the team lead."),
  });
  await page.getByRole("button", { name: "Add assistant" }).click();
  await page.getByText("New assistant", { exact: false }).click();
  await page.getByLabel("Assistant name").fill("People");
  const file = page.getByRole("checkbox", { name: /handbook.txt/ });
  await expect(file).not.toBeChecked();
  await file.check();
  await page.getByRole("button", { name: "Approve and turn on" }).click();
  await page.getByRole("button", { name: "People Policy Q&A" }).click();
  await page.getByRole("button", { name: "Find sources" }).click();
  await page.getByText("Show proof").click();
  await page.getByText("handbook.txt · Passage 1").click();
  await expect(
    page.getByText("Request planned leave from the team lead."),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("production workspace opens after disconnecting", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.CASEWEAVE_PRODUCTION_TEST !== "true",
    "Requires the production service worker",
  );
  await page.goto("/firmweave.html");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole("button", { name: "Try the sample company" }).click();
  await page.getByRole("button", { name: "Approve and turn on" }).click();
  await expect(
    page.getByRole("heading", { name: "Aster Vale Group" }),
  ).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Finance Billing dashboard" }).click();
  await page.getByRole("button", { name: "Calculate dashboard" }).click();
  await expect(
    page
      .getByRole("region", { name: "Billing dashboard" })
      .getByText("93000", { exact: true }),
  ).toBeVisible();
});
