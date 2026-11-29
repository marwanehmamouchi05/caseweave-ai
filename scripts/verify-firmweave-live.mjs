import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";

const url = new URL(
  process.env.FIRMW_EVIDENCE_URL ?? "http://127.0.0.1:4173/firmweave.html",
);
const profile = process.env.FIRMW_CHROME_TEST_PROFILE;
const requestTimeout = 45_000;
if (
  url.pathname !== "/firmweave.html" ||
  (url.protocol !== "https:" && url.hostname !== "127.0.0.1")
)
  throw new Error(
    "Use the Firmweave HTML page on an authorized HTTPS host or loopback.",
  );

const browser = profile
  ? undefined
  : await chromium.launch({ channel: "chrome" });
const context = browser
  ? await browser.newContext()
  : await chromium.launchPersistentContext(resolve(profile), {
      channel: "chrome",
      headless: false,
      ignoreDefaultArgs: [
        "--disable-background-networking",
        "--disable-component-update",
      ],
    });
const page = context.pages()[0] ?? (await context.newPage());
await page.addInitScript(() => {
  const directives = new Set();
  Reflect.set(globalThis, "__firmweavePolicyDirectives", directives);
  globalThis.addEventListener("securitypolicyviolation", (event) => {
    directives.add(event.effectiveDirective);
  });
});
page.setDefaultTimeout(15_000);
let phase = "setup";
const report = {
  checkedAt: new Date().toISOString(),
  origin: url.origin,
  profile: profile ? "Dedicated Chrome profile" : "Disposable headless Chrome",
  availability: null,
  private: { outcome: "not run", generationPosts: 0, checkedCitations: 0 },
  hybrid: {
    outcome: "not run",
    generationPosts: 0,
    httpStatus: null,
    networkError: null,
  },
  syntheticHandbookSeenOutsideOrigin: false,
  blockedPolicyDirectives: [],
};
const isGeneration = (request) =>
  request.method() === "POST" &&
  /:(?:streamGenerateContent|generateContent)$/.test(
    new URL(request.url()).pathname,
  );
page.on("request", (request) => {
  if (new URL(request.url()).origin === url.origin) return;
  if (phase === "private" && isGeneration(request))
    report.private.generationPosts++;
  if (phase === "hybrid" && isGeneration(request))
    report.hybrid.generationPosts++;
  const syntheticMarkers = [
    "People handbook.txt",
    "five working days before planned leave",
  ];
  if (
    syntheticMarkers.some((marker) =>
      (request.postData() ?? "").includes(marker),
    )
  )
    report.syntheticHandbookSeenOutsideOrigin = true;
});
page.on("response", (response) => {
  if (phase === "hybrid" && isGeneration(response.request()))
    report.hybrid.httpStatus = response.status();
});
page.on("requestfailed", (request) => {
  if (phase !== "hybrid" || !isGeneration(request)) return;
  const code = request.failure()?.errorText ?? "";
  report.hybrid.networkError = /^net::ERR_[A-Z_]+$/.test(code)
    ? code
    : "request failed";
});
try {
  await page.goto(url.href);
  await page.getByRole("button", { name: "Privacy & Access" }).click();
  report.availability = await page.evaluate(async () => {
    if (typeof globalThis.LanguageModel?.availability !== "function")
      return "unsupported";
    return globalThis.LanguageModel.availability({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    });
  });
  const privateButton = page.getByRole("button", {
    name: "Verify with fictional data",
  });
  if (await privateButton.isEnabled()) {
    phase = "private";
    await privateButton.click();
    const result = page.getByRole("region", {
      name: "Private AI verification result",
    });
    await result
      .or(page.getByRole("alert"))
      .waitFor({ timeout: requestTimeout });
    if (await result.isVisible()) {
      report.private.outcome = "on_device";
      report.private.checkedCitations = await result.locator("ol li").count();
    } else {
      report.private.outcome = /unavailable|not ready/i.test(
        await page.getByRole("alert").innerText(),
      )
        ? "model unavailable"
        : "verification failed";
    }
  } else report.private.outcome = "Firebase configuration unavailable";

  phase = "hybrid";
  report.hybrid.outcome = "waiting for response";
  await page
    .getByRole("button", { name: "Try public guidance", exact: true })
    .click();
  const route = page.locator(".fw-route");
  await route.or(page.getByRole("alert")).waitFor({ timeout: requestTimeout });
  report.hybrid.outcome = (await route.isVisible())
    ? (await route.innerText()).toLowerCase()
    : "no successful response";
} catch (error) {
  report.failure = error instanceof Error ? error.name : "Unknown error";
  if (phase === "hybrid" && report.hybrid.outcome === "waiting for response")
    report.hybrid.outcome =
      report.failure === "TimeoutError" ? "timed out" : "verification failed";
} finally {
  report.blockedPolicyDirectives = await page
    .evaluate(() => [...(Reflect.get(globalThis, "__firmweavePolicyDirectives") ?? [])])
    .catch(() => []);
  const evidence = "release/firmweave-live-verification.json";
  await mkdir("release", { recursive: true });
  await writeFile(evidence, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
  await context.close();
  await browser?.close();
}
if (
  report.private.outcome !== "on_device" ||
  report.private.checkedCitations < 1 ||
  report.private.generationPosts !== 0 ||
  report.syntheticHandbookSeenOutsideOrigin ||
  report.blockedPolicyDirectives.length !== 0 ||
  !["on_device", "in_cloud"].includes(report.hybrid.outcome)
)
  process.exitCode = 1;
