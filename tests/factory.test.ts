import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";

function preview(...labels: string[]) {
  const result = spawnSync(process.execPath, ["scripts/factory-plan.ts", ...labels], {
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  return JSON.parse(result.stdout);
}

test("the smallest behavior change gets one writer after RED and an independent reviewer", () => {
  expect(preview()).toMatchObject({
    agents: ["test-engineer", "developer", "code-reviewer"],
    baseline: "RED",
  });
});

test("an access change across API and UI uses both specialists in order and reviews both risks", () => {
  const plan = preview("requirements", "coordination", "backend", "figma", "security");
  expect(plan.agents).toEqual([
    "product-owner",
    "architect",
    "team-lead",
    "test-engineer",
    "backend-developer",
    "frontend-developer",
    "code-reviewer",
    "security-reviewer",
    "ux-reviewer",
  ]);
  for (const role of plan.agents) {
    const definition = readFileSync(`.claude/agents/${role}.md`, "utf8");
    expect(definition.split("---")[1]).toContain(`name: ${role}\n`);
  }
});

test("a dependency refactor checks compatibility and security against a green baseline", () => {
  expect(preview("dependency", "refactor")).toMatchObject({
    agents: ["architect", "test-engineer", "developer", "code-reviewer", "security-reviewer"],
    baseline: "characterization",
  });
});

test.each(["auth", "migration", "api"])(
  "%s triggers server, architecture and isolation review",
  (label) => {
    expect(preview(label).agents).toEqual([
      "architect",
      "test-engineer",
      "backend-developer",
      "code-reviewer",
      "security-reviewer",
    ]);
  },
);

test("unknown labels cannot silently omit a review", () => {
  const result = spawnSync(process.execPath, ["scripts/factory-plan.ts", "securty"], {
    encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Unknown label");
});

test("the test engineer can open the rules it hands off with RED", () => {
  const agent = readFileSync(".claude/agents/test-engineer.md", "utf8");
  const rules = [...agent.matchAll(/\x60\.claude\/rules\/([^/\x60]+\.md)\x60/g)].map(
    (match) => match[1],
  );
  expect(rules).toContain("testing.md");
  expect(readdirSync(".claude/rules")).toEqual(expect.arrayContaining(rules));
});

test("each workflow entry resolves to a project skill and a usable template", () => {
  const workflows = {
    "fab-spec": "docs/specs/_template.md",
    "fab-linear": "docs/templates/linear-issue.md",
    "fab-ui": "docs/design-system.md",
    "fab-implement": "docs/testing-strategy.md",
    "implement-feature": "docs/definition-of-ready.md",
    "fab-pr": ".github/pull_request_template.md",
  };
  expect(readdirSync(".claude/skills")).toEqual(expect.arrayContaining(Object.keys(workflows)));
  for (const [name, template] of Object.entries(workflows)) {
    const skill = readFileSync(join(".claude/skills", name, "SKILL.md"), "utf8");
    expect(skill.split("---")[1]).toContain(`name: ${name}\n`);
    expect(readFileSync(template, "utf8").trim()).not.toBe("");
  }
});
