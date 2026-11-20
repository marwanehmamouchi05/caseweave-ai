import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep, basename } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
const directory = mkdtempSync(join(tmpdir(), "caseweave-build-scan-"));
try {
  mkdirSync(join(directory, "dist"));
  writeFileSync(
    join(directory, ".env.local"),
    "VITE_APPCHECK_DEBUG_TOKEN=synthetic-private-canary",
  );
  writeFileSync(
    join(directory, "dist", "asset.js"),
    "synthetic-private-canary",
  );
  const script = resolve("scripts/check-build.mjs");
  assert.notEqual(
    spawnSync(process.execPath, [script], { cwd: directory }).status,
    0,
    "Token-containing build must be rejected.",
  );
  writeFileSync(
    join(directory, ".env.production"),
    'VITE_APPCHECK_DEBUG_TOKEN="production dummy with spaces"',
  );
  writeFileSync(
    join(directory, "dist", "asset.js"),
    "production%20dummy%20with%20spaces",
  );
  assert.notEqual(
    spawnSync(process.execPath, [script], { cwd: directory }).status,
    0,
    "A URL-encoded production token must be rejected.",
  );
  writeFileSync(
    join(directory, "dist", "asset.js"),
    "process-environment-dummy",
  );
  assert.notEqual(
    spawnSync(process.execPath, [script], {
      cwd: directory,
      env: {
        ...process.env,
        VITE_APPCHECK_DEBUG_TOKEN: "process-environment-dummy",
      },
    }).status,
    0,
    "A process environment token must be rejected.",
  );
  writeFileSync(join(directory, "dist", "asset.js"), "public code");
  assert.equal(
    spawnSync(process.execPath, [script], { cwd: directory }).status,
    0,
    "Clean build must pass.",
  );
  console.log("Build scan positive and negative controls passed.");
} finally {
  // This exact newly created temporary directory is the sole deletion target.
  const target = resolve(directory),
    root = resolve(tmpdir());
  assert.ok(
    target.startsWith(root + sep) &&
      basename(target).startsWith("caseweave-build-scan-"),
  );
  rmSync(target, { recursive: true, force: true });
}
