import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const webPath = new URL("../apps/web/.env.local", import.meta.url);
const apiPath = new URL("../apps/api/.env.local", import.meta.url);
const original = await readFile(webPath, "utf8");
const lines = original.split(/\r?\n/).filter(Boolean);
const values = new Map(
  lines
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => {
      const separator = line.indexOf("=");
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);

for (const name of ["DATABASE_URL", "DATABASE_MIGRATION_URL"]) {
  if (!values.get(name)) throw new Error(`${name} is missing from the current web environment.`);
}

const internalKey = randomBytes(48).toString("base64url");
const apiEnvironment = [
  `DATABASE_URL=${values.get("DATABASE_URL")}`,
  `DATABASE_MIGRATION_URL=${values.get("DATABASE_MIGRATION_URL")}`,
  `INTERNAL_API_KEY=${internalKey}`,
  "API_HOST=127.0.0.1",
  "API_PORT=4000",
  "LOG_LEVEL=info",
  "",
].join("\n");

const removedFromWeb = new Set([
  "DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  "INTERNAL_API_KEY",
  "API_INTERNAL_URL",
]);
const webEnvironment = [
  ...lines.filter((line) => {
    const separator = line.indexOf("=");
    return separator < 0 || !removedFromWeb.has(line.slice(0, separator));
  }),
  "API_INTERNAL_URL=http://127.0.0.1:4000",
  `INTERNAL_API_KEY=${internalKey}`,
  "",
].join("\n");

await Promise.all([
  writeFile(apiPath, apiEnvironment, { encoding: "utf8", mode: 0o600 }),
  writeFile(webPath, webEnvironment, { encoding: "utf8", mode: 0o600 }),
]);

console.log("Separated API and web environment files without displaying secrets.");
