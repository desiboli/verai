import { z } from "zod";
import { runVitest } from "./factory-checks.ts";
import { coversProjects } from "./suite-reporter.ts";

const commands = {
  unit: ["exec", "vp", "test", "run"],
  storybook: ["--filter", "@verai/storybook", "exec", "vitest", "run"],
  web: ["exec", "vp", "test", "run", "--config", "apps/web/vitest.browser.config.ts"],
};

function runSuite(suite: keyof typeof commands) {
  const report = runVitest(commands[suite], "full");
  return coversProjects(
    suite,
    report.map(({ project }) => project),
  );
}

const args = z.tuple([z.enum(["unit", "storybook", "web"])]).safeParse(process.argv.slice(2));
if (!args.success || !runSuite(args.data[0])) {
  console.error("Incomplete Vitest run. Check expected projects, skips and expected failures.");
  process.exitCode = 1;
}
