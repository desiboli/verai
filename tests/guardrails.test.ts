import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "vite-plus/test";

test("the factory rejects unsafe shortcuts without printing source values", ({
  onTestFinished,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), "verai-boundaries-"));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  function write(path: string, value: string) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), value);
  }
  function check() {
    return spawnSync(process.execPath, [resolve("scripts/quality/check-workspaces.ts")], {
      cwd,
      encoding: "utf8",
    });
  }
  expect(spawnSync("git", ["init", "--quiet"], { cwd }).status).toBe(0);
  write("pnpm-workspace.yaml", "packages: ['apps/*', 'packages/*']\ncatalog:\n  zod: ^4.0.0\n");
  write("package.json", '{"name":"root","devDependencies":{"zod":"catalog:"}}');
  write("apps/web/package.json", '{"name":"web","dependencies":{"@verai/ui":"workspace:*"}}');
  write("apps/server/package.json", '{"name":"server","dependencies":{"@verai/db":"workspace:*"}}');
  write("packages/db/package.json", '{"name":"@verai/db","exports":{".":"./src/index.ts"}}');
  write(
    "packages/ui/package.json",
    '{"name":"@verai/ui","exports":{"./components/*":"./src/components/*.tsx"}}',
  );
  write("packages/db/src/index.ts", "export const x = 1;");
  write(
    "packages/ui/src/components/button.tsx",
    'export const Button = () => <button className="text-primary p-3" />;',
  );
  write(
    "apps/web/tsconfig.json",
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noUncheckedIndexedAccess: true,
        verbatimModuleSyntax: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
        paths: { "@secret/*": ["../../packages/db/src/*"] },
      },
    }),
  );
  write(
    "apps/web/src/app.tsx",
    'import { Button } from "@verai/ui/components/button"; if (!root.innerHTML) render(Button);',
  );
  write("apps/server/src/app.ts", 'export { x } from "@verai/db";');
  const valid = check();
  expect(valid.stderr).toBe("");
  expect(valid.status).toBe(0);
  write(
    "apps/web/src/app.tsx",
    [
      'export * from "@verai/db";',
      'const read = import("@secret/index");',
      'const value = require("../../../packages/db/src");',
      'import "@verai/ui/src/internal";',
      "const secret = Bun.env.SYNTHETIC_PRIVATE;",
      "const bypass = import.meta.env;",
      'const data = window.localStorage.getItem("value");',
      'window["sessionStorage"].setItem("key", input);',
      'indexedDB.open("test");',
      "document.cookie = input;",
      "root.innerHTML = text;",
      'root.insertAdjacentHTML("beforeend", text);',
      'const a = <p className="hover:text-red-500" />;',
      'const b = cn("sm:p-[13px]");',
      'const c = <span style={{color:"#fafafa"}}/>;',
      'const d = <span className="bg-[#efefff]"/>;',
      'const e = <span className={enabled ? "gap-[8px]" : "gap-2"}/>;',
      'import { env as raw } from "node:process";',
      "const { env: config } = import.meta;",
      "const { env } = Bun;",
      'import "../../../scripts/bridge";',
      "document.write(content);",
      "document.writeln(content);",
      'const style = "p-[13px] text-red-500"; const control = <p className={style}/>;',
      "const { sessionStorage: cache } = window;",
      "const secretPath = globalThis.process.env;",
    ].join("\n"),
  );
  write("apps/server/src/app.ts", 'import "../../../packages/db/src/index";');
  write(
    "packages/db/src/index.ts",
    'export * from "../../../apps/web/src/app";\nimport {ENV} from "./env";',
  );
  write(
    "packages/ui/package.json",
    '{"name":"@verai/ui","dependencies":{"zod":"^4.0.0","@verai/auth":"workspace:*"}}',
  );
  write("apps/native/app/main.tsx", 'import "@verai/ui/components/button";');
  write("apps/web/src/routeTree.gen.ts", "export {};");
  write("apps/web/private.pem", "SYNTHETIC_PRIVATE");
  write("scripts/bridge.ts", 'export * from "../packages/db/src/index";');
  const invalid = check();
  expect(invalid.status).toBe(1);
  expect(invalid.stderr).not.toContain("SYNTHETIC_PRIVATE");
  for (let line = 1; line <= 26; line++)
    expect(invalid.stderr).toContain(`apps/web/src/app.tsx:${line} `);
  for (const path of [
    "apps/server/src/app.ts:1",
    "packages/db/src/index.ts:1",
    "packages/db/src/index.ts:2",
    "packages/ui/package.json",
    "apps/native/app/main.tsx:1",
    "apps/web/src/routeTree.gen.ts",
    "apps/web/private.pem",
    "catalog:",
  ])
    expect(invalid.stderr).toContain(path);
}, 15000);
