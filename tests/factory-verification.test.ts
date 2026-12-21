import { spawnSync } from "node:child_process";
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { componentFeatureIds, loadCatalog } from "../scripts/factory-catalog.ts";
import { storybookSuites, webBrowserSuites } from "../scripts/factory-checks.ts";
import { rehearseInvoice } from "../scripts/rehearse-invoice.ts";

const scripts: Record<string, string> = JSON.parse(readFileSync("package.json", "utf8")).scripts;
const temporary: string[] = [];

afterEach(() => {
  for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true });
});

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "verai-verification-"));
  temporary.push(cwd);
  function write(path: string, content: string) {
    const target = resolve(cwd, path);
    expect(target.startsWith(cwd + sep)).toBe(true);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  return { cwd, write };
}

function verify(args: string[], cwd = process.cwd()) {
  expect(scripts["factory:verify"]).toBe("node scripts/factory-verify.ts");
  expect(existsSync("scripts/factory-verify.ts")).toBe(true);
  return spawnSync(process.execPath, [resolve("scripts/factory-verify.ts"), ...args], {
    cwd,
    encoding: "utf8",
  });
}

test("the quality gate checks the feature map and corrections", () => {
  expect(scripts.check).toContain("pnpm run factory:check");
  expect(scripts["factory:check"] ?? "").toContain("factory-verify.ts check");
  expect(verify(["check"]).status).toBe(0);
});

test("the feature map describes the available checks and their limits", () => {
  const listing = verify(["list"]);
  expect(listing.status).toBe(0);
  const features: { id: string; sources: string[] }[] = JSON.parse(listing.stdout);
  expect(features.map(({ id }) => id)).toEqual(
    expect.arrayContaining(["backend-health", "button", "invoice-review"]),
  );
  for (const feature of features) {
    expect(feature).toMatchObject({
      steps: expect.anything(),
      expected: expect.anything(),
      counterexample: expect.anything(),
      evidence: expect.anything(),
      coverage: expect.stringMatching(/\S/),
    });
    expect(feature.sources.length).toBeGreaterThan(0);
  }
});

test("running the health check produces structured evidence", { timeout: 30000 }, () => {
  const run = verify(["run", "backend-health"]);
  expect(run.status).toBe(0);
  expect(JSON.parse(run.stdout)).toMatchObject({
    id: "backend-health",
    status: "passed",
    evidence: expect.anything(),
  });
});

test("unknown and extra arguments cannot select a check or leak input", () => {
  const untrusted = "private-synthetic-value";
  for (const args of [
    ["run", untrusted],
    ["run", "backend-health", untrusted],
  ]) {
    const run = verify(args);
    expect(run.status).toBeGreaterThan(0);
    expect(run.stdout + run.stderr).not.toContain(untrusted);
  }
});

const mapPath = "docs/feature-map.json";
const correctionsPath = "docs/corrections.json";
const invoicePath = "tests/fixtures/invoice-review.json";

function catalogFixture() {
  expect(verify(["check"]).status).toBe(0);
  const { cwd, write } = fixture();
  const { features, corrections } = loadCatalog();
  for (const feature of features) {
    for (const path of feature.sources) write(path, "");
  }
  for (const correction of corrections) {
    write(correction.guard, "");
    write(correction.regression, "");
  }
  write(mapPath, JSON.stringify(features));
  write(correctionsPath, JSON.stringify(corrections));
  expect(verify(["check"], cwd).status).toBe(0);
  return { cwd, write, features, corrections };
}

test("check rejects an incomplete map, stale references and invalid corrections", () => {
  const { cwd, write, features, corrections } = catalogFixture();
  const [first, ...others] = features;
  for (const invalid of [
    [...features, first],
    others,
    [...features, { ...first, id: "unknown-check" }],
    [{ ...first, expected: "" }, ...others],
    [{ ...first, sources: ["missing.ts"] }, ...others],
  ]) {
    write(mapPath, JSON.stringify(invalid));
    expect(verify(["check"], cwd).status).toBeGreaterThan(0);
  }
  write(mapPath, JSON.stringify(features));
  write(correctionsPath, JSON.stringify([{ ...corrections[0], feature: "unknown-check" }]));
  expect(verify(["check"], cwd).status).toBeGreaterThan(0);
});

test("show factory surfaces linked corrections", () => {
  const run = verify(["show", "factory"]);
  expect(run.status).toBe(0);
  expect(JSON.parse(run.stdout).corrections).toContainEqual(
    expect.objectContaining({ feature: "factory" }),
  );
});

test("a correction cannot cite a synthetic fixture as its regression test", () => {
  const { cwd, write, corrections } = catalogFixture();
  const [first, ...others] = corrections;
  write(correctionsPath, JSON.stringify([{ ...first, regression: invoicePath }, ...others]));
  expect(verify(["check"], cwd).status).toBeGreaterThan(0);
});

test("the catalog rejects a hard-linked feature map", () => {
  const { cwd } = catalogFixture();
  linkSync(join(cwd, mapPath), join(cwd, "second-name.json"));
  expect(verify(["check"], cwd).status).toBeGreaterThan(0);
});

test("rehearsal refuses a linked invoice even when its source is omitted from the map", () => {
  const { cwd, write, features } = catalogFixture();
  for (const feature of features) {
    feature.sources = feature.sources.filter((path) => path !== invoicePath);
  }
  write(mapPath, JSON.stringify(features));
  write(invoicePath, JSON.stringify(rehearseInvoice()));
  const args = ["rehearse", "invoice-review"];
  expect(verify(args, cwd).status).toBe(0);
  const copy = join(cwd, "synthetic-copy.json");
  renameSync(join(cwd, invoicePath), copy);
  symlinkSync(copy, join(cwd, invoicePath));
  expect(verify(args, cwd).status).toBeGreaterThan(0);
});

test("running invoice review cannot substitute a rehearsal for live evidence", () => {
  const run = verify(["run", "invoice-review"]);
  expect(run.status).toBeGreaterThan(0);
  expect(JSON.parse(run.stdout)).toMatchObject({ id: "invoice-review", status: "unavailable" });
});

test("invoice rehearsal shows exact values and sources and preserves uncertainty", () => {
  const run = verify(["rehearse", "invoice-review"]);
  expect(run.status).toBe(0);
  expect(JSON.parse(run.stdout)).toMatchObject({
    id: "invoice-review",
    status: "rehearsed",
    evidence: {
      finding: {
        amount: "157.50",
        currency: "SEK",
        trail: { chargedHourlyRate: "650.00", agreedHourlyRate: "605.00", hours: "3.50" },
        locations: {
          chargedHourlyRate: "invoice:B2",
          agreedHourlyRate: "agreement:B2",
          hours: "report:B2",
        },
      },
      missing: { status: "not_reviewed_missing", amount: null },
      unreliable: { status: "not_reviewed_unreliable", amount: null },
    },
  });
});

test("invoice rehearsal rejects incorrect evidence and false passes without leaking input", () => {
  const { cwd, write } = catalogFixture();
  const original = rehearseInvoice();
  const { finding, missing, unreliable } = original;
  const args = ["rehearse", "invoice-review"];
  write(invoicePath, JSON.stringify(original));
  expect(verify(args, cwd).status).toBe(0);
  const privateText = "synthetic-private-value";
  for (const change of [
    { finding: { ...finding, amount: "157.51" } },
    { finding: { ...finding, trail: { ...finding.trail, hours: "3.60" } } },
    { finding: { ...finding, locations: { ...finding.locations, hours: "report:B3" } } },
    { finding: { ...finding, currency: privateText } },
    { missing: { ...missing, status: "passed" } },
    { unreliable: { ...unreliable, status: "passed" } },
  ]) {
    write(invoicePath, JSON.stringify({ finding, missing, unreliable, ...change }));
    const run = verify(args, cwd);
    expect(run.status).toBeGreaterThan(0);
    expect(run.stdout + run.stderr).not.toContain(privateText);
    expect(run.stdout).toContain('"failed"');
    expect(JSON.parse(run.stdout)).toMatchObject({ id: "invoice-review", status: "failed" });
  }
});

test.each(["scripts/python_comments.py", "scripts/check-comments.ts", mapPath, correctionsPath])(
  "edits to %s require review",
  (file_path) => {
    const hook = spawnSync(process.execPath, [".claude/hooks/files.ts"], {
      encoding: "utf8",
      input: JSON.stringify({
        hook_event_name: "PreToolUse",
        tool_name: "Edit",
        tool_input: { file_path, new_string: "change" },
      }),
    });
    expect(hook.status).toBe(0);
    expect(JSON.parse(hook.stdout || "{}").hookSpecificOutput?.permissionDecision).toBe("ask");
  },
);

test("the factory plan selects applicable verification and the correction record", () => {
  const plan = spawnSync(process.execPath, ["scripts/factory-plan.ts", "backend", "frontend"], {
    encoding: "utf8",
  });
  expect(plan.status).toBe(0);
  expect(JSON.parse(plan.stdout).verification).toMatchObject({
    skill: "verify-verai",
    features: expect.arrayContaining(["backend-health", "button"]),
    corrections: "docs/corrections.json",
  });
  expect(readFileSync(".claude/skills/verify-verai/SKILL.md", "utf8").split("---")[1]).toContain(
    "name: verify-verai\n",
  );
});

function checkComments(cwd: string) {
  expect(scripts["factory:check"] ?? "").toContain("node scripts/check-comments.ts");
  return spawnSync(process.execPath, [resolve("scripts/check-comments.ts")], {
    cwd,
    encoding: "utf8",
  });
}

test.each([
  ["example.sh", '#!/bin/sh\nprintf "%s" "# text"', "# private detail"],
  ["example.css", 'p::after { content: "/* text */"; }', "/* private detail */"],
])("the comment check distinguishes literals from comments in %s", (path, valid, comment) => {
  const { cwd, write } = fixture();
  expect(spawnSync("git", ["init", "--quiet"], { cwd }).status).toBe(0);
  write(path, valid);
  expect(checkComments(cwd).status).toBe(0);
  write(path, valid + "\n" + comment);
  const failure = checkComments(cwd);
  expect(failure.status).toBeGreaterThan(0);
  const output = failure.stdout + failure.stderr;
  expect(output).toContain(`${path}:${valid.split("\n").length + 1}`);
  expect(output).not.toContain("private detail");
});

test("the comment check distinguishes syntax from literals and generated files", () => {
  const { cwd, write } = fixture();
  expect(spawnSync("git", ["init", "--quiet"], { cwd }).status).toBe(0);
  write("example.ts", 'const url = "https://example.invalid"; const markers = `/* # */`;');
  write("example.js", "#!/usr/bin/env node\nconst slashes = /[//]/;");
  write("example.tsx", "const content = <span>// text</span>;");
  write("example.py", '#!/usr/bin/env python\nvalue = "# inside a string"');
  write("apps/web/src/routeTree.gen.ts", "// generated");
  write("apps/server/src/env.ts", "// generated");
  write("packages/db/src/schema/auth.ts", "// generated");
  expect(checkComments(cwd).status).toBe(0);

  write("example.ts", "const value = 2; // private detail");
  write("example.js", "const value =\n /* private detail */ 2;");
  write("example.tsx", "const content = <span>{/* private detail */}</span>;");
  write("example.py", "value = 2\n# private detail");
  write("other/src/env.ts", "// private detail");
  const failure = checkComments(cwd);
  expect(failure.status).toBeGreaterThan(0);
  const output = failure.stdout + failure.stderr;
  for (const location of [
    "example.ts:1",
    "example.js:2",
    "example.tsx:1",
    "example.py:2",
    "other/src/env.ts:1",
  ]) {
    expect(output).toContain(location);
  }
  expect(output).not.toContain("private detail");
});

test("frontend, figma and composition work select the verification of every Storybook component", () => {
  const componentFeatures = loadCatalog()
    .features.filter((feature) => feature.coverage === "component")
    .map((feature) => feature.id);
  expect(componentFeatures).toEqual(expect.arrayContaining(["button", "input-field"]));
  for (const label of ["frontend", "figma", "composition"]) {
    const plan = spawnSync(process.execPath, ["scripts/factory-plan.ts", label], {
      encoding: "utf8",
    });
    expect(plan.status).toBe(0);
    expect(JSON.parse(plan.stdout).verification.features).toEqual(
      expect.arrayContaining(componentFeatures),
    );
  }
  for (const id of componentFeatures) expect(verify(["show", id]).status).toBe(0);
});

test("every Storybook story and test file runs in the verification of a catalog component", () => {
  expect(Object.keys(storybookSuites).sort()).toEqual([...componentFeatureIds].sort());
  const verifiedFiles = Object.values(storybookSuites)
    .flat()
    .map((suite) => suite.file);
  const storybookFiles = readdirSync("apps/storybook/src", { recursive: true })
    .map((path) => String(path).split(sep).join("/"))
    .filter((path) => /\.stories\.tsx?$|\.test\.tsx$/.test(path))
    .map((path) => `src/${path}`);
  expect(storybookFiles).toContain("src/components/input.validity.test.tsx");
  expect(verifiedFiles).toEqual(expect.arrayContaining(storybookFiles));
});

test("every browser test file in the web app runs in the verification of a browser feature", () => {
  const browserFeatures = loadCatalog().features.filter(({ coverage }) => coverage === "browser");
  const browserFeatureIds = browserFeatures.map(({ id }) => id);
  expect(webBrowserSuites).toMatchObject(
    Object.fromEntries(browserFeatureIds.map((id) => [id, expect.any(Array)])),
  );
  expect(Object.keys(webBrowserSuites).sort()).toEqual(browserFeatureIds.sort());
  const browserFiles = readdirSync("apps/web/src", { recursive: true })
    .map((path) => `apps/web/src/${String(path).split(sep).join("/")}`)
    .filter((path) => path.endsWith(".browser.tsx"));
  expect(browserFiles).toContain("apps/web/src/components/auth.browser.tsx");
  expect(Object.values(webBrowserSuites).flat()).toEqual(expect.arrayContaining(browserFiles));
  expect(browserFeatures.flatMap(({ sources }) => sources)).toEqual(
    expect.arrayContaining(browserFiles),
  );
  const plan = spawnSync(process.execPath, ["scripts/factory-plan.ts", "frontend"], {
    encoding: "utf8",
  });
  expect(plan.status).toBe(0);
  expect(JSON.parse(plan.stdout).verification.features).toEqual(
    expect.arrayContaining(browserFeatureIds),
  );
});

test("auth and frontend work select the browser error paths and live guard files", () => {
  for (const label of ["auth", "frontend"]) {
    const plan = spawnSync(process.execPath, ["scripts/factory-plan.ts", label], {
      encoding: "utf8",
    });
    expect(plan.status).toBe(0);
    expect(JSON.parse(plan.stdout).verification.features).toContain("web-auth");
  }
  expect(verify(["show", "web-auth"]).status).toBe(0);
  expect(scripts["factory:check"]).toContain("node scripts/check-workspaces.ts");
  expect(scripts.quality).toContain("pnpm run auth:check");
  for (const suite of ["unit", "web", "storybook"]) {
    expect(scripts.quality).toContain("node scripts/check-suites.ts " + suite);
  }
  expect(scripts["check:backend"]).toContain("pytest . --require-all");
  expect(scripts.quality).toContain("pnpm run test:postgres");
  expect(scripts.check).toMatch(/vp run -r check-types.*vp check --deny-warnings/);
});
