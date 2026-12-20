import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vite-plus/test";
import { z } from "zod";

test("the Vite+ gate rejects synthetic shortcuts in authored browser code", ({
  onTestFinished,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), "verai-vite-"));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");
  copyFileSync("vite.config.ts", join(cwd, "vite.config.ts"));
  writeFileSync(join(cwd, "package.json"), '{"name":"synthetic","type":"module"}');
  writeFileSync(
    join(cwd, "tsconfig.json"),
    '{"compilerOptions":{"strict":true,"target":"ESNext","jsx":"react-jsx"}}',
  );
  mkdirSync(join(cwd, "apps/web/src"), { recursive: true });
  function lint(lines: string[]) {
    writeFileSync(join(cwd, "apps/web/src/example.tsx"), lines.join("\n"));
    return spawnSync(
      resolve("node_modules/.bin/vp"),
      ["lint", "--deny-warnings", "--format", "json"],
      { cwd, encoding: "utf8" },
    );
  }
  const clean = lint(["export async function save(){await Promise.resolve(1);}"]);
  expect(clean.status).toBe(0);
  const rejected = lint([
    'import {db} from "@verai/db";',
    "export function Example({ready}:{ready:boolean}) {",
    "if(ready) useState(0);",
    "try { db(); } catch {}",
    'void Promise.reject(new Error("ignored"));',
    "console.log(process.env.SYNTHETIC);",
    'return <div><img src="logo.png"/><p dangerouslySetInnerHTML={{__html:"raw"}} /></div>;',
    "}",
  ]);
  expect(rejected.status).toBe(1);
  const report = z
    .object({ diagnostics: z.array(z.object({ code: z.string() })) })
    .parse(JSON.parse(rejected.stdout));
  const codes = report.diagnostics.map(({ code }) => code);
  expect(codes).toEqual(
    expect.arrayContaining([
      "eslint(no-restricted-imports)",
      "react-hooks(rules-of-hooks)",
      "eslint(no-empty)",
      "typescript(no-floating-promises)",
      "eslint(no-console)",
      "node(no-process-env)",
      "jsx-a11y(alt-text)",
      "react(no-danger)",
    ]),
  );
}, 15000);
