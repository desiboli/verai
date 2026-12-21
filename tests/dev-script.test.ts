import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { z } from "zod";

const plannedProcess = z.object({ program: z.string(), args: z.array(z.string()) });
const plannedTask = z.object({
  package: z.string(),
  get steps() {
    return z.array(z.union([plannedProcess, nestedPlan]));
  },
});
const nestedPlan = z.object({
  get plan() {
    return z.record(z.string(), plannedTask);
  },
});

type PackageProcess = { package: string; args: string[] };

function collectImmediateProcesses(plan: z.infer<typeof nestedPlan>["plan"]): PackageProcess[] {
  return Object.values(plan).flatMap((task) => {
    const [firstStep] = task.steps;
    if (!firstStep) return [];
    return "plan" in firstStep
      ? collectImmediateProcesses(firstStep.plan)
      : [{ package: task.package, args: firstStep.args }];
  });
}

let runtimeStubs: string;

beforeAll(() => {
  runtimeStubs = mkdtempSync(join(tmpdir(), "verai-dev-script-"));
  writeFileSync(join(runtimeStubs, "bun"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
});

afterAll(() => rmSync(runtimeStubs, { recursive: true, force: true }));

function planRootScript(script: string) {
  const dryRun = spawnSync(
    resolve("node_modules/.bin/vp"),
    ["run", "-w", "--dry-run", "--json", script],
    {
      encoding: "utf8",
      env: { ...process.env, PATH: [process.env.PATH, runtimeStubs].join(delimiter) },
    },
  );
  expect(dryRun.status, dryRun.stderr).toBe(0);
  return collectImmediateProcesses(nestedPlan.parse(JSON.parse(dryRun.stdout)).plan);
}

function findPort(args: string[]) {
  return parseArgs({
    args,
    options: { port: { type: "string", short: "p" } },
    strict: false,
  }).values.port;
}

test("the root dev script starts the backend, auth server, Storybook and web once each without waiting for another to finish", () => {
  const startedPackages = planRootScript("dev").map((process) => process.package);
  expect(startedPackages.toSorted()).toEqual([
    "apps/backend",
    "apps/server",
    "apps/storybook",
    "apps/web",
  ]);
});

test("the root dev script serves Storybook on port 6006", () => {
  const storybookPorts = planRootScript("dev")
    .filter((process) => process.package === "apps/storybook")
    .map((process) => findPort(process.args));
  expect(storybookPorts).toEqual(["6006"]);
});

test("the root dev:native script starts only the Expo app", () => {
  const startedPackages = planRootScript("dev:native").map((process) => process.package);
  expect(startedPackages).toEqual(["apps/native"]);
});
