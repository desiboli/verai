import { writeFileSync } from "node:fs";
import type { Reporter, TestModule, Vitest } from "vite-plus/test/node";

const requiredProjects = {
  unit: ["unit"],
  storybook: ["stories (chromium)", "interactions (chromium)"],
  web: ["web (chromium)"],
};

export function coversProjects(suite: keyof typeof requiredProjects, projects: string[]) {
  return projects.length > 0 && requiredProjects[suite].every((name) => projects.includes(name));
}

function passedTests(module: TestModule) {
  const tests = [...module.children.allTests()];
  if (module.state() !== "passed" || !tests.length) return 0;
  for (const test of tests) {
    if (test.result().state !== "passed" || test.options.fails || test.options.mode !== "run") {
      return 0;
    }
  }
  return tests.length;
}

export default class SuiteReporter implements Reporter {
  private outputFile?: string;

  onInit(vitest: Vitest) {
    const output = vitest.config.outputFile;
    if (typeof output !== "string") throw new Error("Missing suite output file.");
    this.outputFile = output;
  }

  onTestRunEnd(modules: readonly TestModule[]) {
    if (!this.outputFile) throw new Error("Missing suite output file.");
    const suites = modules.map((module) => {
      const passed = passedTests(module);
      if (!passed) {
        console.error(`Incomplete Vitest run in ${module.relativeModuleId}. Every test must pass.`);
      }
      return { file: module.moduleId, project: module.project.name || "unit", passed };
    });
    writeFileSync(
      this.outputFile,
      JSON.stringify(suites.every((suite) => suite.passed) ? suites : []),
    );
  }
}
