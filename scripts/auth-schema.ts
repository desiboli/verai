import { spawnSync } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";

import { readSource } from "./project-files.ts";

const schema = "packages/db/src/schema/auth.ts";

function pnpm(cwd: string, args: string[]) {
  const result = spawnSync("pnpm", args, {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (result.status !== 0) throw new Error("Cannot run pnpm");
  return result.stdout;
}

function generateSchema() {
  const catalog = pnpm(process.cwd(), ["config", "get", "catalog", "--json"]);
  const versions = z.object({ "better-auth": z.string().regex(/^\d+\.\d+\.\d+$/) });
  const version = versions.parse(JSON.parse(catalog))["better-auth"];
  const directory = mkdtempSync(join(tmpdir(), "verai-auth-"));
  try {
    const config = `
import { randomUUID } from "node:crypto";
import { createAuth } from ${JSON.stringify(resolve("packages/auth/src/index.ts"))};
import { createDb } from ${JSON.stringify(resolve("packages/db/src/index.ts"))};

const db = createDb({ DATABASE_URL: "postgresql://test@db.invalid/verai" });
export const auth = createAuth({
  BETTER_AUTH_URL: "https://auth.example.invalid",
  BETTER_AUTH_SECRET: randomUUID(),
  CORS_ORIGIN: "https://app.example.invalid",
}, db);
`;
    writeFileSync(join(directory, "auth.ts"), config);
    pnpm(directory, [
      "dlx",
      `auth@${version}`,
      "generate",
      "--config",
      "./auth.ts",
      "--output",
      "./generated.ts",
      "--yes",
    ]);
    const output = join(directory, "generated.ts");
    const info = lstatSync(output);
    if (!info.isFile() || info.nlink !== 1 || !info.size) throw new Error("Invalid output");
    return readFileSync(output, "utf8");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function run(args: string[]) {
  const action = z.tuple([z.enum(["check", "generate"])]).parse(args)[0];
  const current = readSource(schema);
  const generated = generateSchema();
  if (readSource(schema) !== current) {
    console.error(`${schema} changed during generation. Review the file and rerun.`);
    process.exitCode = 1;
    return;
  }
  if (current === generated) return;
  if (action === "generate") {
    writeFileSync(schema, generated);
    return;
  }
  console.error(`${schema} is out of date. Run pnpm run auth:generate and review the diff.`);
  process.exitCode = 1;
}

try {
  run(process.argv.slice(2));
} catch {
  console.error(
    "Cannot verify the auth schema. Check the schema path, pinned catalog version and CLI access.",
  );
  process.exitCode = 1;
}
