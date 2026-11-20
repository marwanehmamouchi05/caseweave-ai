// Opt-in. Run against local Vite development with an owner-configured Spark
// project. Only this script's disposable synthetic case and public prompts run.
import { chromium, expect } from "@playwright/test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { URL } from "node:url";
import console from "node:console";
import process from "node:process";
import { openWorkspaceView } from "./workspace-nav.mjs";

const base = new URL(process.env.CASEWEAVE_LIVE_URL || "http://127.0.0.1:5173");
if (base.protocol !== "http:" || base.hostname !== "127.0.0.1")
  throw new Error("Run this verification against the local development app.");
mkdirSync("release", { recursive: true });
const output = mkdtempSync("release/live-inference-");
const browser = await chromium.launch({ channel: "chrome" });
const caseMarker = "CASEWEAVE_SYNTHETIC_PRIVATE_MARKER_71c";
const summary = {
  checkedAt: new Date().toISOString(),
  profile: "Disposable Chrome profile",
  hybridSource: null,
  approvedSource: null,
  exactPreviewSent: false,
  protectedMarkerSent: false,
  noPostOnRejection: false,
  sourceProcessingBlocked: false,
  aiPosts: 0,
};
const page = await browser.newPage();
let preview;
let externalPosts = 0;
page.on("request", (request) => {
  const url = new URL(request.url());
  if (url.origin === base.origin || request.method() !== "POST") return;
  externalPosts++;
  const body = request.postData() ?? "";
  summary.protectedMarkerSent ||=
    body.includes(caseMarker) || body.includes("Avery Rowan");
  if (!url.pathname.includes(":generateContent")) return;
  summary.aiPosts++;
  try {
    const input = request
      .postDataJSON()
      .contents?.flatMap((content) => content.parts ?? [])
      .map((part) => part.text);
    summary.exactPreviewSent ||= Boolean(
      preview && input?.length === 1 && input[0] === preview,
    );
  } catch {
    // Missing or malformed transport data cannot establish a payload match.
  }
});
try {
  await page.goto(base.href);
  await page
    .getByRole("button", { name: "Load demo case", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Analyze evidence", exact: true })
    .first()
    .click();
  await expect(page.locator(".difference strong")).toHaveText("20 h");
  await openWorkspaceView(page, "Privacy center");
  await page
    .getByRole("button", { name: "Generate safe hybrid checklist" })
    .click();
  const outputBlock = page.getByTestId("inference-output");
  await expect(outputBlock).toHaveAttribute("data-source", /in_cloud/i, {
    timeout: 90_000,
  });
  summary.hybridSource = await outputBlock.getAttribute("data-source");
  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  const beforeReject = externalPosts;
  await page.getByRole("button", { name: "Reject and keep local" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  summary.noPostOnRejection = externalPosts === beforeReject;

  await page.getByRole("button", { name: "Prepare disclosure" }).click();
  preview = await page.getByRole("dialog").locator("pre").textContent();
  await page.getByRole("button", { name: "Authorize this payload" }).click();
  const approvedBlock = page.getByTestId("cloud-output");
  await expect(approvedBlock).toHaveAttribute("data-source", /in_cloud/i, {
    timeout: 90_000,
  });
  summary.approvedSource = await approvedBlock.getAttribute("data-source");

  await page.getByRole("button", { name: "Documents", exact: true }).click();
  await page.getByLabel("Import evidence files").setInputFiles({
    name: "synthetic-canary.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      caseMarker + " reports an overtime approval requiring review.",
    ),
  });
  await expect(
    page.getByRole("heading", { name: "synthetic-canary.txt" }),
  ).toBeVisible();
  await openWorkspaceView(page, "Case intelligence");
  await page
    .getByRole("button", { name: "Generate local intelligence" })
    .click();
  await expect(
    page.getByText("No inference completed", { exact: true }),
  ).toBeVisible({ timeout: 90_000 });
  summary.sourceProcessingBlocked = true;
  if (
    summary.protectedMarkerSent ||
    !summary.exactPreviewSent ||
    !summary.noPostOnRejection
  )
    throw new Error("A routing assertion failed.");
} catch (error) {
  summary.failure = error instanceof Error ? error.name : "Error";
  process.exitCode = 1;
} finally {
  writeFileSync(output + "/result.json", JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ...summary, output }, null, 2));
  await browser.close();
}
