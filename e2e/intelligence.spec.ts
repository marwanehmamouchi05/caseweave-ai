import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openWorkspaceView } from "../scripts/workspace-nav.mjs";
test("source-grounded intelligence review and export (explicit UI fixture; no model inference)", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const storagePath = "/src/storage.ts",
      domainPath = "/src/domain.ts",
      enginePath = "/src/intelligence.ts";
    const { db } = await import(storagePath),
      { createCase } = await import(domainPath),
      { resolveEvidence, ENGINE_VERSION } = await import(enginePath);
    const c = createCase("Intelligence UI test fixture", true);
    c.documents = [
      {
        id: "doc",
        name: "test-fixture.txt",
        type: "txt",
        anchors: [
          {
            id: "a",
            text: "Avery reports approval on 2026-09-01.",
            start: 0,
            end: 36,
          },
          {
            id: "a2",
            text: "Overtime is payable only if written approval exists.",
            start: 37,
            end: 95,
          },
        ],
      },
    ];
    const item = {
      anchorId: "a",
      domain: "HR",
      kind: "statement",
      interpretation: "Avery reports approval; the record needs confirmation.",
      quote: "Avery reports approval on 2026-09-01.",
      subject: "Avery",
      date: "2026-09-01",
      modality: "asserted",
      condition: "",
    };
    const items = resolveEvidence(
      JSON.stringify({
        items: [
          item,
          {
            ...item,
            anchorId: "a2",
            kind: "clause",
            domain: "Legal",
            interpretation: "Written approval is a condition.",
            quote: "Overtime is payable only if written approval exists.",
            modality: "conditional",
            condition: "Written approval exists",
          },
        ],
      }),
      c.documents[0],
    );
    c.intelligence = {
      version: ENGINE_VERSION,
      generatedAt: new Date().toISOString(),
      status: "complete",
      documents: [
        {
          documentId: "doc",
          digest: "test-fixture-not-a-real-extraction-hash",
          items,
          source: "TEST_FIXTURE_NO_MODEL_EXECUTION",
        },
      ],
      comparisons: [
        {
          id: "pair",
          leftId: items[0].id,
          rightId: items[1].id,
          relationship: "requires_clarification",
          explanation:
            "The reported approval requires documentary confirmation.",
          question: "Where is the written approval?",
          review: "unresolved",
          notes: "",
        },
      ],
      warnings: ["UI TEST FIXTURE — no Nano inference was executed."],
    };
    await db.cases.put(c);
  });
  await page.reload();
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Intelligence UI test fixture" });
  await openWorkspaceView(page, "Case intelligence");
  await expect(
    page.getByText("UI TEST FIXTURE — no Nano inference was executed."),
  ).toBeVisible();
  await expect(page.locator(".intelligence-item")).toHaveCount(2);
  await page
    .getByRole("tab", { name: "Overview", exact: true })
    .press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "Statements", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".intelligence-item")).toHaveCount(1);
  await page.getByRole("tab", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: /^test-fixture\.txt/ })
    .first()
    .click();
  await expect(page.getByRole("dialog").locator("mark")).toHaveText(
    "Avery reports approval on 2026-09-01.",
  );
  await expect(page.getByRole("dialog")).toContainText(
    "only if written approval",
  );
  await page.getByRole("button", { name: "Close source" }).click();
  await page.getByLabel("Compare passage").nth(0).check();
  await page.getByLabel("Compare passage").nth(1).check();
  await expect(page.locator(".comparison-desk .quoted-evidence")).toHaveCount(
    2,
  );
  await page
    .getByLabel("Comparison notes")
    .fill("Request the signed approval; do not infer wrongdoing.");
  await page
    .getByRole("button", { name: "Accept as a review question" })
    .click();
  await expect(page.locator(".semantic-comparison")).toContainText("accepted");
  await page
    .getByRole("button", { name: "Send to review queue" })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "In review queue" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  const handoff = page.getByRole("region", { name: "Follow-up brief" });
  await expect(handoff).toContainText("Question accepted by investigator");
  await expect(handoff).toContainText("Request the signed approval");
  await expect(
    handoff.getByRole("button", { name: /^test-fixture.txt/ }),
  ).toHaveCount(2);
  await expect(page.locator(".report-preview")).toContainText(
    "Request the signed approval",
  );
  await expect(page.locator(".report-preview")).toContainText(
    "TEST_FIXTURE_NO_MODEL_EXECUTION",
  );
  await openWorkspaceView(page, "Case intelligence");
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() =>
    Array.from(document.querySelectorAll("*"))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.right > innerWidth + 1 && r.width > 0;
      })
      .slice(0, 20)
      .map((e) => ({
        tag: e.tagName,
        class: e.className,
        width: e.getBoundingClientRect().width,
        right: e.getBoundingClientRect().right,
      })),
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    JSON.stringify(overflow),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("intelligence-ui-fixture-mobile.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath("intelligence-ui-fixture.png"),
    fullPage: true,
  });
});
test("unavailable local intelligence fails closed and remains honest", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .first()
    .click();
  await openWorkspaceView(page, "Case intelligence");
  const setup = page.getByRole("region", { name: "Device model setup" });
  await setup
    .getByRole("button", { name: "Check device availability" })
    .click();
  await expect(setup.getByRole("status")).not.toHaveText("Not checked");
  await page
    .getByRole("button", { name: "Generate local intelligence" })
    .click();
  await expect(
    page.getByText("Local intelligence could not finish.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("No inference completed", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".intelligence-item")).toHaveCount(0);
});

test("legacy AI assertions and missing financial differences stay out of current views and disclosures", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const sp = "/src/storage.ts",
      dp = "/src/domain.ts";
    const { db } = await import(sp),
      { createCase } = await import(dp);
    const c = createCase("Legacy safety and missing records", true);
    c.documents = [
      {
        id: "text",
        name: "account.txt",
        type: "txt",
        anchors: [
          {
            id: "a",
            text: "Avery denies approving overtime. No approval record has been supplied.",
            start: 0,
            end: 70,
          },
        ],
      },
      {
        id: "csv",
        name: "timesheet.csv",
        type: "csv",
        anchors: [
          {
            id: "r",
            text: JSON.stringify({
              record_type: "timesheet",
              employee_id: "A",
              period: "2026-09",
              overtime_hours: "20",
            }),
            row: 2,
            start: 0,
            end: 100,
          },
        ],
      },
    ];
    c.findings = [
      {
        id: "old",
        title: "UNSUPPORTED_GUILT",
        body: "UNSUPPORTED_GUILT",
        kind: "AI interpretation",
        domain: "HR",
        references: [{ documentId: "text", anchorId: "a" }],
        review: "unresolved",
        notes: "",
      },
    ];
    c.reconciliation = [
      {
        employee: "A",
        period: "2026-09",
        recorded: "20",
        paid: "0",
        difference: "20",
        references: [],
        warnings: [],
      },
    ];
    c.intelligence = {
      version: "evidence-review-v2",
      generatedAt: new Date().toISOString(),
      status: "complete",
      documents: [],
      comparisons: [],
      warnings: ["UNSUPPORTED_GUILT"],
    };
    await db.cases.put(c);
  });
  await page.reload();
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Legacy safety and missing records" });
  await page.getByRole("button", { name: /^Findings/ }).click();
  await expect(page.locator("main")).not.toContainText("UNSUPPORTED_GUILT");
  await expect(page.locator("main")).toContainText(
    "Avery denies approving overtime.",
  );
  await page.getByText("Review finding", { exact: true }).first().click();
  await page.getByLabel("Review status").first().selectOption("accepted");
  await expect(page.locator("main")).not.toContainText("UNSUPPORTED_GUILT");
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-preview")).not.toContainText(
    "UNSUPPORTED_GUILT",
  );
  await expect(page.locator(".report-preview")).toContainText(
    "difference withheld",
  );
  await openWorkspaceView(page, "Case intelligence");
  await expect(
    page.getByText("Older AI proposals are withheld", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Generate local intelligence" })
    .click();
  await expect(
    page.getByRole("button", { name: "Refresh local intelligence" }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Investigation", exact: true })
    .click();
  await expect(page.locator(".difference strong")).toHaveText("Withheld");
  await expect(page.locator(".calculation")).toContainText("Not supplied");
  await openWorkspaceView(page, "Privacy center");
  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  await expect(page.getByRole("alert")).toContainText("Disclosure withheld");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("unmatched model text cannot be promoted or enter the neutral report", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const sp = "/src/storage.ts",
      dp = "/src/domain.ts",
      ip = "/src/intelligence.ts";
    const { db } = await import(sp),
      { createCase } = await import(dp),
      { resolveEvidence, ENGINE_VERSION } = await import(ip);
    const c = createCase("Withheld model text", true);
    c.documents = [
      {
        id: "d",
        name: "account.txt",
        type: "txt",
        anchors: [
          {
            id: "a",
            text: "The witness denied approving the expense.",
            start: 0,
            end: 40,
          },
        ],
      },
    ];
    c.intelligence = {
      version: ENGINE_VERSION,
      generatedAt: new Date().toISOString(),
      status: "partial",
      documents: [
        {
          documentId: "d",
          digest: "UI_TEST_FIXTURE",
          source: "TEST_FIXTURE_NO_MODEL_EXECUTION",
          items: resolveEvidence(
            JSON.stringify({
              items: [
                {
                  anchorId: "a",
                  quote: "Invented signed approval",
                  kind: "statement",
                  domain: "HR",
                  interpretation: "UNSUPPORTED_APPROVAL",
                },
              ],
            }),
            c.documents[0],
          ),
        },
      ],
      comparisons: [],
      warnings: [],
    };
    await db.cases.put(c);
  });
  await page.reload();
  await page
    .getByLabel("Current case")
    .selectOption({ label: "Withheld model text" });
  await openWorkspaceView(page, "Case intelligence");
  await expect(
    page.getByRole("button", { name: "Send to review queue" }),
  ).toBeDisabled();
  await expect(page.locator("main")).not.toContainText("UNSUPPORTED_APPROVAL");
  await expect(page.locator("main")).not.toContainText(
    "Invented signed approval",
  );
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-preview")).not.toContainText(
    "UNSUPPORTED_APPROVAL",
  );
  await expect(page.locator(".report-preview")).not.toContainText(
    "Invented signed approval",
  );
});
