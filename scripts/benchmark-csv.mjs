import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rmdir, stat, unlink } from "node:fs/promises";
import { availableParallelism, cpus, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { URL } from "node:url";
import { chromium, expect } from "@playwright/test";
import { openWorkspaceView } from "./workspace-nav.mjs";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:4173/");
const rows = Number(process.argv[3] ?? 1_000_000);
assert.equal(
  url.hostname,
  "127.0.0.1",
  "Run this benchmark against the local app.",
);
assert.ok(Number.isInteger(rows) && rows >= 100_000 && rows <= 2_000_000);

const header = "entry_id,amount,department,notes";
const tail =
  ',1.25,Operations,"Synthetic invoice review, verify the ""reference"" and preserve source details. Café export."';
const entry = (index) => String(index % 100_000).padStart(6, "0") + tail;
const directory = await mkdtemp(join(tmpdir(), "caseweave-csv-check-"));
const source = join(directory, "synthetic-ledger.csv");
const output = "synthetic-ledger-cleaned.csv";
const hash = createHash("sha256");
const number = new Intl.NumberFormat("en-US");
let browser;

function* batches() {
  hash.update(header + "\n");
  yield header + "\n";
  for (let offset = 0; offset < rows; offset += 4096) {
    let batch = "";
    for (let index = offset; index < Math.min(rows, offset + 4096); index++) {
      batch += entry(index) + "\n";
    }
    hash.update(batch);
    yield batch;
  }
}

try {
  await pipeline(
    Readable.from(batches()),
    createWriteStream(source, { flags: "wx" }),
  );
  const { size: sourceBytes } = await stat(source);
  assert.ok(sourceBytes <= 250 * 1024 * 1024);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  let externalRequests = 0;
  let requestsWithBody = 0;
  context.on("request", (request) => {
    if (new URL(request.url()).origin !== url.origin) externalRequests++;
    if (request.postDataBuffer()) requestsWithBody++;
  });
  // Bypass the system dialog while exercising a real browser file handle and worker writer.
  await context.addInitScript(
    ({ filename }) => {
      globalThis.showSaveFilePicker = async () => {
        const directory = await globalThis.navigator.storage.getDirectory();
        return directory.getFileHandle(filename, { create: true });
      };
    },
    { filename: output },
  );
  const page = await context.newPage();
  await page.goto(url.href);
  await openWorkspaceView(page, "Data workbench");
  const input = page.getByLabel("CSV file", { exact: true });
  await input.setInputFiles(source);
  const cancel = page.getByRole("button", { name: "Cancel", exact: true });
  await cancel.click();
  await expect(page.getByRole("status")).toHaveText("Scan canceled.");

  const startProfile = performance.now();
  await page.getByRole("button", { name: "Scan again" }).click();
  const quality = page.getByRole("region", { name: "Data quality" });
  await expect(
    quality.getByText(number.format(rows), { exact: true }),
  ).toHaveCount(2, { timeout: 60_000 });
  const profileMs = Math.round(performance.now() - startProfile);
  await page.getByLabel("Numeric column").selectOption({ label: "amount" });
  await page.getByLabel("Key column").selectOption({ label: "entry_id" });
  const startAnalysis = performance.now();
  await page.getByRole("button", { name: "Run column analysis" }).click();
  const expectedTotal = String(rows * 1.25);
  await expect(page.getByTestId("csv-sum")).toHaveText(expectedTotal, {
    timeout: 60_000,
  });
  await expect(
    page.getByText(number.format(rows - 100_000) + " repeated entries", {
      exact: false,
    }),
  ).toBeVisible();
  const analysisMs = Math.round(performance.now() - startAnalysis);
  await page.evaluate(() => globalThis.scrollTo(0, 0));

  const startExport = performance.now();
  await page.getByRole("button", { name: "Save cleaned CSV" }).click();
  const receipt = page.getByTestId("csv-receipt");
  await expect(receipt).toContainText(number.format(rows) + " records", {
    timeout: 60_000,
  });
  const exportMs = Math.round(performance.now() - startExport);
  const written = await page.evaluate(async (filename) => {
    const directory = await globalThis.navigator.storage.getDirectory();
    const file = await (await directory.getFileHandle(filename)).getFile();
    return {
      bytes: file.size,
      first: (await file.slice(0, 512).text()).split("\r\n").slice(0, 2),
      last: (await file.slice(-512).text()).split("\r\n").at(-2),
    };
  }, output);
  assert.ok(
    written.first[0] === header + ",caseweave_source_line",
    "Missing the original source line column.",
  );
  assert.ok(
    written.first[1] === entry(0) + ",2",
    "First exported row changed.",
  );
  assert.ok(
    written.last === entry(rows - 1) + "," + (rows + 1),
    "Last exported row changed.",
  );
  const bytesAdded =
    ",".length * rows + rows + ",caseweave_source_line".length + 1;
  let lineNumberBytes = 0;
  for (let line = 2; line <= rows + 1; line++)
    lineNumberBytes += String(line).length;
  assert.equal(written.bytes, sourceBytes + bytesAdded + lineNumberBytes);
  assert.equal(externalRequests, 0);
  assert.equal(requestsWithBody, 0);

  process.stdout.write(
    JSON.stringify(
      {
        date: new Date().toISOString(),
        chrome: browser.version(),
        platform: process.platform,
        cpu: cpus()[0]?.model.trim(),
        availableThreads: availableParallelism(),
        ramGiB: Math.round(totalmem() / 1024 ** 3),
        source: {
          synthetic: true,
          records: rows,
          bytes: sourceBytes,
          sha256: hash.digest("hex"),
        },
        profileMs,
        analysisMs,
        exportMs,
        numericTotal: expectedTotal,
        repeatedEntries: rows - 100_000,
        export: {
          bytes: written.bytes,
          records: rows,
          firstAndLastSourceRowsVerified: true,
          sink: "Chrome origin-private file handle",
        },
        canceledScanVerified: true,
        network: { externalRequests, requestsWithBody },
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser?.close();
  await unlink(source).catch(() => {});
  await rmdir(directory);
}
