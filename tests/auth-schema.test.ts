import { spawnSync } from "node:child_process";
import {
  cpSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vite-plus/test";

function schemaFixture(onGenerate = "") {
  const cwd = mkdtempSync(join(tmpdir(), "verai-schema-test-"));
  onTestFinished(() => rmSync(cwd, { force: true, recursive: true }));
  const directory = join(cwd, "packages/db/src/schema");
  mkdirSync(directory, { recursive: true });
  const schema = join(directory, "auth.ts");
  const pnpm = join(cwd, "pnpm");
  writeFileSync(
    pnpm,
    `#!/bin/sh
case "$1" in
  config) echo '{"better-auth":"1.2.3"}' ;;
  dlx)
    test "$2" = auth@1.2.3 && test "$3" = generate || exit 1
    test -f "$5" && test "$6" = --output || exit 1
    printf 'export const user = {};\n' > "$7"
    ${onGenerate}
    ;;
  *) exit 1 ;;
esac`,
    { mode: 0o700 },
  );
  function run(action: string) {
    return spawnSync(process.execPath, [resolve("scripts/quality/auth-schema.ts"), action], {
      cwd,
      encoding: "utf8",
      env: { PATH: cwd },
    });
  }
  return { cwd, schema, run };
}

test("the schema check reports drift without rewriting until regeneration", () => {
  const { schema, run } = schemaFixture();
  writeFileSync(schema, "synthetic-private-drift");
  const drift = run("check");
  expect(drift.status).toBe(1);
  expect(drift.stderr).toContain("pnpm run auth:generate");
  expect(drift.stderr + drift.stdout).not.toContain("synthetic-private-drift");
  expect(readFileSync(schema, "utf8")).toBe("synthetic-private-drift");
  expect(run("generate").status).toBe(0);
  expect(readFileSync(schema, "utf8")).toBe("export const user = {};\n");
  expect(run("check").status).toBe(0);
});

test.each([linkSync, symlinkSync])("refuses a linked schema (%s)", (link) => {
  const { run, schema } = schemaFixture();
  const target = schema + ".original";
  writeFileSync(target, "untouched");
  link(target, schema);
  expect(run("check").status).toBe(1);
  expect(run("generate").status).toBe(1);
  expect(readFileSync(target, "utf8")).toBe("untouched");
});

test("a failed generator cannot replace the last usable schema or expose its logs", () => {
  const { run, schema } = schemaFixture("echo synthetic-private-log >&2\nexit 1");
  writeFileSync(schema, "untouched");
  const failure = run("generate");
  expect(failure.status).toBe(1);
  expect(failure.stdout + failure.stderr).not.toContain("synthetic-private-log");
  expect(readFileSync(schema, "utf8")).toBe("untouched");
});

test("regeneration preserves an edit made while the CLI is running", () => {
  const { run, schema } = schemaFixture(
    'printf changed > "${0%/*}/packages/db/src/schema/auth.ts"',
  );
  writeFileSync(schema, "initial");
  expect(run("generate").status).toBe(1);
  expect(readFileSync(schema, "utf8")).toBe("changed");
});

test("generation can load auth settings with no generated tables or database connection", () => {
  const { cwd, schema, run } = schemaFixture(`"${process.execPath}" "$5" || exit 1`);
  const auth = join(cwd, "packages/auth");
  cpSync("packages/auth/src", join(auth, "src"), { recursive: true });
  symlinkSync(resolve("packages/auth/node_modules"), join(auth, "node_modules"), "dir");
  expect(run("generate").status).toBe(0);
  expect(readFileSync(schema, "utf8")).toBe("export const user = {};\n");
});
