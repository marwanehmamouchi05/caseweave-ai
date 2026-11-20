import { readFileSync, readdirSync } from "node:fs";
import { Buffer } from "node:buffer";
import console from "node:console";
import process from "node:process";
import { parseEnv } from "node:util";
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
  );
}
const secrets = new Set([process.env.VITE_APPCHECK_DEBUG_TOKEN]);
for (const name of [
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
]) {
  try {
    secrets.add(parseEnv(readFileSync(name, "utf8")).VITE_APPCHECK_DEBUG_TOKEN);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.error("Could not check the local environment files.");
      process.exit(1);
    }
  }
}
const needles = [...secrets]
  .filter(Boolean)
  .flatMap((secret) =>
    [
      secret,
      encodeURIComponent(secret),
      JSON.stringify(secret).slice(1, -1),
    ].map((value) => Buffer.from(value)),
  );
if (
  needles.length &&
  files("dist").some((file) => {
    const contents = readFileSync(file);
    return needles.some((needle) => contents.includes(needle));
  })
)
  throw new Error(
    "Private App Check debug token found in build. Do not publish.",
  );
console.log(
  "Production artifact scan passed: no known App Check debug token was found.",
);
