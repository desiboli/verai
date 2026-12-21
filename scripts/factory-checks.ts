import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";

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

export const storybookSuites = {
  button: [
    { file: "src/components/button.stories.tsx", project: "stories (chromium)" },
    { file: "src/components/button.test.tsx", project: "interactions (chromium)" },
  ],
  "sign-in-button": [
    { file: "src/components/sign-in-button.stories.tsx", project: "stories (chromium)" },
    { file: "src/components/sign-in-button.test.tsx", project: "interactions (chromium)" },
  ],
  "input-field": [
    { file: "src/components/input.stories.tsx", project: "stories (chromium)" },
    { file: "src/components/input.test.tsx", project: "interactions (chromium)" },
    { file: "src/components/input.validity.test.tsx", project: "interactions (chromium)" },
    { file: "src/components/input-group.test.tsx", project: "interactions (chromium)" },
  ],
  typography: [{ file: "src/foundations/typography.stories.tsx", project: "stories (chromium)" }],
  logo: [{ file: "src/components/logo.stories.tsx", project: "stories (chromium)" }],
};

function verifyStorybook(suites: { file: string; project: string }[]) {
  return verifyVitest(
    ["--filter", "@verai/storybook", "exec", "vitest", "run", ...suites.map((suite) => suite.file)],
    suites,
    "apps/storybook",
  );
}

export function verifyButton() {
  return verifyStorybook(storybookSuites.button);
}

export function verifySignInButton() {
  return verifyStorybook(storybookSuites["sign-in-button"]);
}

export function verifyInputField() {
  return verifyStorybook(storybookSuites["input-field"]);
}

export function verifyTypography() {
  return verifyStorybook(storybookSuites.typography);
}

export function verifyLogo() {
  return verifyStorybook(storybookSuites.logo);
}

export function verifyAuthReadiness() {
  const files = ["apps/server/src/readiness.test.ts", "apps/server/src/request-logging.test.ts"];
  return verifyVitest(
    ["exec", "vp", "test", "run", ...files],
    files.map((file) => ({ file, project: "unit" })),
  );
}

export const webBrowserSuites = {
  "web-auth": ["apps/web/src/components/auth.browser.tsx"],
  "example-panel": ["apps/web/src/components/example-panel/example-panel.browser.tsx"],
};

function verifyInBrowser(files: string[]) {
  return verifyVitest(
    ["exec", "vp", "test", "run", "--config", "apps/web/vitest.browser.config.ts", ...files],
    files.map((file) => ({ file, project: "web (chromium)" })),
  );
}

export function verifyWebAuth() {
  return verifyInBrowser(webBrowserSuites["web-auth"]);
}

export function verifyExamplePanel() {
  const contentTest = "apps/web/src/components/example-panel/example-content.test.ts";
  return [
    ...verifyVitest(
      ["exec", "vp", "test", "run", contentTest],
      [{ file: contentTest, project: "unit" }],
    ),
    ...verifyInBrowser(webBrowserSuites["example-panel"]),
  ];
}

export function verifyFactory() {
  run(process.execPath, ["scripts/check-comments.ts"]);
  run(process.execPath, ["scripts/check-workspaces.ts"]);
  return { catalog: "valid", commentPolicy: "clean", workspaces: "clean" };
}
