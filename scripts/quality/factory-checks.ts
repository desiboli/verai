import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";
import type { FeatureSuite } from "./feature-suites.ts";

const checkTimeoutMs = 120_000;

function run(command: string, args: string[]) {
  const child = spawnSync(command, args, {
    encoding: "utf8",
    timeout: checkTimeoutMs,
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (child.status !== 0) throw new Error("Check failed");
  return child.stdout;
}

export function verifyHealth() {
  const tests = [
    "tests/test_api_contract.py",
    "tests/test_health.py::test_health_returns_only_service_status",
    "tests/test_readiness.py::test_health_answers_while_database_is_unreachable",
    "tests/test_readiness.py::test_readiness_reports_database_unavailable_when_database_is_unreachable",
  ];
  const summary = run("uv", [
    "run",
    "--locked",
    "--directory",
    "apps/backend",
    "pytest",
    "-q",
    "--color=no",
    "--disable-warnings",
    "--require-all",
    ...tests,
  ]);
  const passed = /^([0-9]+) passed(?:, \d+ warnings?)? in [\d.]+s/m.exec(summary);
  if (!passed || Number(passed[1]) < 7) throw new Error("Incomplete pytest run");
  return { tests, passed: Number(passed[1]), health: 200, unavailableDatabase: 503 };
}

const vitestReport = z.array(
  z.strictObject({
    file: z.string().min(1),
    project: z.string().min(1),
    passed: z.number().int().positive(),
  }),
);

export function runVitest(args: string[], scope: "focused" | "full") {
  const directory = mkdtempSync(join(tmpdir(), "verai-proof-"));
  const path = join(directory, "tests.json");
  try {
    const options = [
      ...args,
      "--allowOnly=false",
      "--passWithNoTests=false",
      `--reporter=${join(import.meta.dirname, "suite-reporter.ts")}`,
      `--outputFile=${path}`,
    ];
    if (scope === "focused") {
      run("pnpm", options);
    } else {
      const runner = spawnSync("pnpm", [...options, "--reporter=default"], { stdio: "inherit" });
      if (runner.status !== 0) return [];
    }
    return vitestReport.parse(JSON.parse(readFileSync(path, "utf8")));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function verifyVitest(args: string[], required: { file: string; project: string }[], root = ".") {
  const report = runVitest(args, "focused");
  return required.map(({ file, project }) => {
    const suite = report.find(
      (test) => test.file === resolve(root, file) && test.project === project,
    );
    if (!suite) throw new Error("Missing suite");
    return { file, project, passed: suite.passed };
  });
}

function verifyUnits(files: string[]) {
  return verifyVitest(
    ["exec", "vp", "test", "run", ...files],
    files.map((file) => ({ file, project: "unit" })),
  );
}

function verifyStorybook(files: string[]) {
  const suites = files.map((path) => ({
    file: path.slice("apps/storybook/".length),
    project: path.endsWith(".test.tsx") ? "interactions (chromium)" : "stories (chromium)",
  }));
  return verifyVitest(
    ["--filter", "@verai/storybook", "exec", "vitest", "run", ...suites.map((suite) => suite.file)],
    suites,
    "apps/storybook",
  );
}

export function verifySuite({ coverage, tests }: FeatureSuite) {
  if (coverage === "component") return verifyStorybook(tests);
  if (coverage !== "browser") return verifyUnits(tests);
  const browser = tests.filter((file) => file.endsWith(".browser.tsx"));
  const units = tests.filter((file) => !file.endsWith(".browser.tsx"));
  return [
    ...(units.length ? verifyUnits(units) : []),
    ...verifyVitest(
      ["exec", "vp", "test", "run", "--config", "apps/web/vitest.browser.config.ts", ...browser],
      browser.map((file) => ({ file, project: "web (chromium)" })),
    ),
  ];
}

export function verifyFactory() {
  run(process.execPath, ["scripts/quality/check-comments.ts"]);
  run(process.execPath, ["scripts/quality/check-workspaces.ts"]);
  return { catalog: "valid", commentPolicy: "clean", workspaces: "clean" };
}
