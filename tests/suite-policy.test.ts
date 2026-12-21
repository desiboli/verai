import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "vite-plus/test";
import { loadCatalog } from "../scripts/quality/factory-catalog.ts";
import { coversProjects } from "../scripts/quality/suite-reporter.ts";

test("full browser checks require every configured project to contribute passed tests", () => {
  const stories = "stories (chromium)";
  const interactions = "interactions (chromium)";
  expect(coversProjects("storybook", [stories, interactions])).toBe(true);
  expect(coversProjects("storybook", [stories])).toBe(false);
  expect(coversProjects("storybook", [interactions])).toBe(false);
  expect(coversProjects("web", [stories])).toBe(false);
  expect(coversProjects("web", ["web (chromium)"])).toBe(true);
  expect(coversProjects("unit", [])).toBe(false);
  expect(coversProjects("unit", [stories])).toBe(false);
  expect(coversProjects("unit", ["unit"])).toBe(true);
});

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "verai-suite-check-"));
  mkdirSync(join(cwd, "node_modules"));
  for (const entry of ["vite-plus", ".bin"]) {
    symlinkSync(resolve("node_modules", entry), join(cwd, "node_modules", entry), "dir");
  }
  writeFileSync(join(cwd, "package.json"), '{"name":"synthetic","type":"module"}');
  return cwd;
}

const passing =
  'import { test, expect } from "vite-plus/test"; test("ok", () => expect(true).toBe(true));';

const readinessTests = [
  "apps/server/src/readiness.test.ts",
  "apps/server/src/request-logging.test.ts",
];

test("the auth route still runs readiness and logging checks", () => {
  const suite = loadCatalog().suites.find((entry) => entry.id === "auth-readiness");
  expect(suite).toMatchObject({ coverage: "route", tests: expect.arrayContaining(readinessTests) });
});

test("focused factory checks require genuine passes in every requested file", ({
  onTestFinished,
}) => {
  const cwd = fixture();
  onTestFinished(() => rmSync(cwd, { force: true, recursive: true }));
  const directory = join(cwd, "apps/server/src");
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "readiness.test.ts"), passing);
  const logging = join(directory, "request-logging.test.ts");
  const moduleUrl = pathToFileURL(resolve("scripts/quality/factory-checks.ts")).href;
  const suite = { id: "synthetic-route", coverage: "route", tests: readinessTests };
  const command = `import { verifySuite } from "${moduleUrl}"; console.log(JSON.stringify(verifySuite(JSON.parse(process.argv[1]))));`;
  function verify() {
    return spawnSync(
      process.execPath,
      ["--input-type=module", "-e", command, JSON.stringify(suite)],
      {
        cwd,
        encoding: "utf8",
      },
    );
  }
  expect(verify().status).toBe(1);
  writeFileSync(logging, passing);
  const valid = verify();
  expect(valid.status).toBe(0);
  expect(JSON.parse(valid.stdout)).toMatchObject([
    { file: "apps/server/src/readiness.test.ts", project: "unit", passed: 1 },
    { file: "apps/server/src/request-logging.test.ts", project: "unit", passed: 1 },
  ]);
  for (const extra of [
    'test.fails("expected failure", () => expect(true).toBe(false));',
    'test.only("focused", () => expect(true).toBe(true));',
  ]) {
    writeFileSync(logging, passing + "\n" + extra);
    expect(verify().status).toBe(1);
  }
}, 20000);

test("an ordinary pass cannot hide pending or expected failures", ({ onTestFinished }) => {
  const cwd = fixture();
  onTestFinished(() => rmSync(cwd, { force: true, recursive: true }));
  function run(extra: string) {
    writeFileSync(join(cwd, "example.test.ts"), passing + "\n" + extra);
    return spawnSync(process.execPath, [resolve("scripts/quality/check-suites.ts"), "unit"], {
      cwd,
      encoding: "utf8",
    });
  }
  const passed = run("");
  expect(passed.status).toBe(0);
  for (const extra of [
    'test.todo("pending");',
    'test("skipped", (context) => context.skip());',
    'test.fails("expected failure", () => expect(true).toBe(false));',
    'test.only("focused", () => expect(true).toBe(true));',
  ]) {
    const incomplete = run(extra);
    expect(incomplete.status).toBe(1);
    expect(incomplete.stderr).toContain("Incomplete Vitest run");
  }
}, 20000);
