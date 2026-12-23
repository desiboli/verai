import { spawnSync } from "node:child_process";
import {
  cpSync,
  linkSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import settings from "../.claude/settings.json";

const root = process.cwd();
const temporary: string[] = [];

function fixture(name: string, content: string) {
  const directory = mkdtempSync(join(root, "tmp-hooks-"));
  temporary.push(directory);
  const path = join(directory, name);
  writeFileSync(path, content);
  return path;
}

afterEach(() => {
  for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true });
});

function runHook(event: string, tool: string, input: object) {
  const hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]> =
    settings.hooks;
  const group = hooks[event]?.find(({ matcher }) => !matcher || new RegExp(matcher).test(tool));
  const command = group?.hooks[0]?.command;
  if (!command) throw new Error(`Missing ${event} hook for ${tool}`);
  const result = spawnSync("sh", ["-c", 'export CLAUDE_PROJECT_DIR="$PWD"\n' + command], {
    input: JSON.stringify({
      hook_event_name: event,
      cwd: root,
      tool_name: tool,
      tool_input: input,
    }),
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  return result.stdout.trim() ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
}

function hooksCopy() {
  const cwd = mkdtempSync(join(tmpdir(), "verai-clean-checkout-"));
  temporary.push(cwd);
  cpSync(".claude/hooks", join(cwd, ".claude/hooks"), { recursive: true });
  return cwd;
}

function runCopiedHook(cwd: string, tool_name: string, tool_input: object) {
  return spawnSync(process.execPath, [".claude/hooks/files.ts"], {
    cwd,
    input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name, tool_input }),
    encoding: "utf8",
  });
}

test.each([
  ["Read", ".env"],
  ["Edit", "apps/backend/.env.production"],
  ["Write", "apps/../.env.local"],
  ["Read", "secrets/customer.json"],
  ["Write", "test.key"],
  ["Edit", "apps/web/src/routeTree.gen.ts"],
  ["Write", "packages/db/src/schema/auth.ts"],
  ["Edit", "apps/server/src/env.ts"],
])("%s is denied for %s", (tool, file_path) => {
  expect(runHook("PreToolUse", tool, { file_path })).toMatchObject({
    hookEventName: "PreToolUse",
    permissionDecision: "deny",
  });
});

test.each([
  ["Read", "apps/backend/.env.production", "deny"],
  ["Write", ".env.local", "deny"],
  ["Edit", "apps/web/src/routeTree.gen.ts", "deny"],
  ["Read", "apps/web/src/main.tsx", undefined],
  ["Edit", ".claude/hooks/review.ts", "ask"],
  ["Edit", "apps/web/src/main.tsx", "ask"],
])("with a broken review module, %s of %s gives the decision %s", (tool, file_path, expected) => {
  const cwd = hooksCopy();
  writeFileSync(join(cwd, ".claude/hooks/review.ts"), "export function reviewReason( {");
  const { status, stdout } = runCopiedHook(cwd, tool, { file_path });
  const decision = stdout.trim()
    ? JSON.parse(stdout).hookSpecificOutput.permissionDecision
    : undefined;
  expect({ status, decision }).toEqual({ status: 0, decision: expected });
});

test("schema reads and ordinary source edits keep the existing permission checks", () => {
  expect(runHook("PreToolUse", "Read", { file_path: "apps/web/.env.schema" })).toBeUndefined();
  expect(runHook("PreToolUse", "Edit", { file_path: "apps/web/src/main.tsx" })).toBeUndefined();
});

test.each([
  "docs/feature-map.json",
  "docs/corrections.json",
  "docs/definition-of-invoice.md",
  "docs/reference-implementations.md",
  "docs/testing-strategy.md",
  "apps/web/src/factory-plan.ts",
  "scripts/export-report.ts",
  "scripts/check-export.ts",
])("leaves ordinary changes to %s to the existing permission checks", (file_path) => {
  const content = file_path.endsWith(".json") ? "[]" : "const rows = [];";
  expect(runHook("PreToolUse", "Edit", { file_path, new_string: content })).toBeUndefined();
  expect(runHook("PreToolUse", "Write", { file_path, content })).toBeUndefined();
});

test.each([
  ["tests/check.test.ts", 'test.skip("required evidence", () => {})'],
  ["scripts/export-report.ts", 'test.skip("required evidence", () => {})'],
  ["tests/example.test.ts", 'it.only("example", () => {})'],
  ["apps/backend/tests/test_access.py", "@pytest.mark.skip\ndef test_example(): pass"],
  ["tests/example.py", 'pytest.skip("example")'],
  ["apps/web/src/main.tsx", "// @ts-nocheck"],
  ["example.ts", "/// @ts-ignore\nconst value: number = 'text';"],
  ["apps/backend/src/verai/api/router.py", "import unused  # noqa"],
  ["tests/skip-alias.test.ts", "const run = process.env.CI ? test.skip : test;"],
  ["tests/skip-each-template.test.ts", 'test.skip.each`value\n${1}`("example", () => {});'],
  ["tests/skip-in-parentheses.test.ts", '(test.skip)("example", () => {});'],
  ["tests/skip-after-cast.test.ts", '(test as any).skip("example", () => {});'],
  [
    "tests/skip-through-namespace.test.ts",
    'import * as v from "vite-plus/test";\nv.test.skip("example", () => {});',
  ],
  ["scripts/jsdoc-directive.ts", '/** @ts-ignore */\nconst value: number = "text";'],
  [
    "scripts/directive-after-reason.ts",
    '/*\n * reason\n * @ts-ignore */\nconst value: number = "text";',
  ],
  ["apps/backend/src/verai/noqa_after_reason.py", "x = 1  # reason # noqa"],
  ["apps/backend/tests/test_skip_alias.py", "import pytest\nskip = pytest.skip"],
  [
    "apps/backend/tests/test_skip_exception.py",
    'import pytest\nraise pytest.skip.Exception("example")',
  ],
  ["tests/expected-failure.test.ts", 'test.fails("example", () => {});'],
  ["tests/unwritten.test.ts", 'test.todo("example");'],
  ["apps/backend/tests/test_imported_skip.py", 'from pytest import skip\nskip("example")'],
  ["apps/backend/tests/test_renamed_skip.py", "from pytest import skip as omit\nrun = omit"],
  [
    "apps/backend/tests/test_imported_mark.py",
    "from pytest import mark\n@mark.skip\ndef test_example(): pass",
  ],
  ["apps/backend/tests/test_renamed_module.py", 'import pytest as p\np.skip("example")'],
  ["apps/backend/tests/test_optional_import.py", 'import pytest\npytest.importorskip("example")'],
  ["apps/backend/src/verai/ruff_file.py", "# ruff: noqa\nx = 1"],
  ["apps/backend/src/verai/flake8_file.py", "# flake8: noqa\nx = 1"],
  ["apps/backend/src/verai/pyright_file.py", "# pyright: basic\nx = 1"],
  [
    "apps/backend/src/verai/pyright_exception.py",
    "# pyright: strict, reportPrivateUsage=false\nx = 1",
  ],
])("asks for review before adding a suppression to %s", (file_path, new_string) => {
  expect(runHook("PreToolUse", "Edit", { file_path, new_string })?.permissionDecision).toBe("ask");
  expect(
    runHook("PreToolUse", "Write", { file_path, content: new_string })?.permissionDecision,
  ).toBe("ask");
});

test.each([
  ["apps/backend/src/verai/reader.py", "def skip(count): return count\nskip(2)\nrows.skip(2)"],
  [
    "apps/backend/src/verai/parser_use.py",
    "from parsers import skip\nimport reader as p\nskip(2)\np.skip(2)",
  ],
  ["apps/backend/src/verai/strict_file.py", "# pyright: strict\nx = 1"],
  ["apps/web/src/tasks.ts", "tasks.todo(1);\nlogin.fails(2);\nrows.skip(3);"],
])("names that only resemble a suppression in %s need no review", (file_path, content) => {
  expect(runHook("PreToolUse", "Edit", { file_path, new_string: content })).toBeUndefined();
  expect(runHook("PreToolUse", "Write", { file_path, content })).toBeUndefined();
});

test.each([
  ["example.ts", 'const example = "test.skip() it.only() // @ts-ignore";'],
  ["example.py", 'example = "pytest.mark.skip() # noqa"'],
])("suppression examples inside strings in %s need no review", (name, content) => {
  const file_path = fixture(name, content.replace("skip", "run"));
  expect(runHook("PreToolUse", "Write", { file_path, content })).toBeUndefined();
  expect(
    runHook("PreToolUse", "Edit", { file_path, old_string: "run", new_string: "skip" }),
  ).toBeUndefined();
});

test("the Python check can read ordinary strings before the backend environment exists", () => {
  const result = runCopiedHook(hooksCopy(), "Write", {
    file_path: "example.py",
    content: 'example = "pytest.skip()"',
  });
  expect(result.status).toBe(0);
  expect(result.stdout).toBe("");
});

test.each([
  ["example.ts", "test.todo('example');", "todo", "skip"],
  ["example.py", "@pytest.mark.slow\ndef test_example(): pass", "slow", "skip"],
  ["example.py", "@pytest.mark.skipif(False)\ndef test_example(): pass", "False", "True"],
  [
    "example.ts",
    "const first = test.skip;\nconst second = test;",
    "second = test",
    "second = test.skip",
  ],
  [
    "example.py",
    "import pytest\nfirst = pytest.skip\nsecond = pytest",
    "second = pytest",
    "second = pytest.skip",
  ],
  ["example.ts", "/* eslint-disable\n   no-console */", "no-console", "no-console, no-debugger"],
  ["example.py", 'from pytest import skip\nskip("one")\nrun("two")', "run", "skip"],
])(
  "an edit that completes a suppression in %s requires review",
  (name, content, old_string, new_string) => {
    const file_path = fixture(name, content);
    const decision = runHook("PreToolUse", "Edit", { file_path, old_string, new_string });
    expect(decision?.permissionDecision).toBe("ask");
  },
);

test.each([
  [
    "example.ts",
    [
      'const label = "before";',
      "const run = process.env.CI ? test.skip : test;",
      'test.skip.each`value\n${1}`("example", () => {});',
      '(test.skip)("example", () => {});',
      '(test as any).skip("example", () => {});',
      "/** @ts-ignore */",
      'const first: number = "text";',
      "/*\n * reason\n * @ts-ignore */",
      'const second: number = "text";',
    ],
  ],
  [
    "example.py",
    [
      "import pytest",
      'label = "before"',
      "x = 1  # reason # noqa",
      "skip = pytest.skip",
      'raise pytest.skip.Exception("example")',
    ],
  ],
])("ordinary edits beside unchanged suppressions in %s need no review", (name, lines) => {
  const source = lines.join("\n");
  const file_path = fixture(name, source);
  const edit = { file_path, old_string: "before", new_string: "changed label" };
  const content = source.replace("before", "changed label");
  expect(runHook("PreToolUse", "Edit", edit)).toBeUndefined();
  expect(runHook("PreToolUse", "Write", { file_path, content })).toBeUndefined();
});

const manifest = {
  name: "example",
  description: "before",
  scripts: { check: "verify" },
  dependencies: { example: "1.0.0" },
};

test("editing only a package description keeps the existing permission checks", () => {
  const file_path = fixture("package.json", JSON.stringify(manifest));
  const edit = { file_path, old_string: "before", new_string: "after" };
  const content = JSON.stringify({ ...manifest, description: "after" }, null, 2);
  expect(runHook("PreToolUse", "Edit", edit)).toBeUndefined();
  expect(runHook("PreToolUse", "Write", { file_path, content })).toBeUndefined();
});

test.each([
  ["verify", "exit 0"],
  ["1.0.0", "2.0.0"],
  ["example", "other"],
])("changes to protected package values require review for %s", (old_string, new_string) => {
  const source = JSON.stringify(manifest);
  const file_path = fixture("package.json", source);
  const content = source.replace(old_string, new_string);
  const edit = { file_path, old_string, new_string };
  expect(runHook("PreToolUse", "Edit", edit)?.permissionDecision).toBe("ask");
  expect(runHook("PreToolUse", "Write", { file_path, content })?.permissionDecision).toBe("ask");
});

test("unresolved or ambiguous package edits require review", () => {
  const file_path = fixture("package.json", JSON.stringify(manifest));
  for (const old_string of ["unknown", "example"]) {
    const edit = { file_path, old_string, new_string: "after" };
    expect(runHook("PreToolUse", "Edit", edit)?.permissionDecision).toBe("ask");
  }
});

test("review reasons identify changed package scripts and dependencies", () => {
  const file_path = fixture("package.json", JSON.stringify(manifest));
  const reason = (old_string: string) =>
    runHook("PreToolUse", "Edit", { file_path, old_string, new_string: "changed" })
      ?.permissionDecisionReason;
  expect(reason("verify")).toMatch(/kommando|skript/i);
  expect(reason("1.0.0")).toMatch(/beroende/i);
});

test("review reasons distinguish quality checks, instructions and suppressions", () => {
  const reasons = ["scripts/quality/check-suites.ts", "AGENTS.md", "example.ts"].map(
    (file_path) => {
      const content = file_path === "example.ts" ? "test.skip('example');" : "change";
      const decision = runHook("PreToolUse", "Write", { file_path, content });
      expect(decision?.permissionDecision).toBe("ask");
      expect(decision.permissionDecisionReason).toMatch(/\S/);
      return decision.permissionDecisionReason;
    },
  );
  expect(new Set(reasons).size).toBe(reasons.length);
});

test("the formatter leaves files with another hard link alone", () => {
  const inside = mkdtempSync(join(root, "tmp-hooks-"));
  temporary.push(inside);
  const target = join(inside, "linked.ts");
  writeFileSync(target, "const x=1");
  linkSync(target, join(inside, "original.ts"));
  expect(runHook("PreToolUse", "Edit", { file_path: target })?.permissionDecision).toBe("deny");
  runHook("PostToolUse", "Write", { file_path: target });
  expect(readFileSync(target, "utf8")).toBe("const x=1");
});

test("a second name for a secret cannot bypass the read guard", () => {
  const inside = mkdtempSync(join(root, "tmp-hooks-"));
  temporary.push(inside);
  const alias = join(inside, "notes.txt");
  writeFileSync(join(inside, ".env.test"), "");
  linkSync(join(inside, ".env.test"), alias);
  expect(runHook("PreToolUse", "Read", { file_path: alias })?.permissionDecision).toBe("deny");
});

test.each([
  "tsconfig.json",
  ".github/workflows/quality.yml",
  ".claude/settings.json",
  "apps/backend/pyproject.toml",
  "AGENTS.md",
  "CLAUDE.md",
  "scripts/AGENTS.md",
  "scripts/team/CLAUDE.md",
  "scripts/.claude/settings.json",
  "docs/definition-of-ready.md",
  "docs/definition-of-done.md",
  "docs/factory.md",
  "pnpm-workspace.yaml",
  "scripts/factory-plan.ts",
  "apps/web/vitest.browser.config.ts",
  "scripts/quality/check-suites.ts",
  "scripts/quality/check-workspaces.ts",
  "scripts/quality/factory-checks.ts",
  "scripts/quality/auth-schema.ts",
  "scripts/quality/runtime-rules.ts",
  "scripts/quality/project-files.ts",
  "scripts/quality/suite-reporter.ts",
  "scripts/quality/rehearse-invoice.ts",
  "scripts/quality/nested/new-check.ts",
])("requests review for edits to %s", (file_path) => {
  expect(runHook("PreToolUse", "Edit", { file_path })?.permissionDecision).toBe("ask");
  expect(runHook("PreToolUse", "Write", { file_path })?.permissionDecision).toBe("ask");
});

test("a link cannot expose an env file or make the formatter write outside the repo", () => {
  const outside = mkdtempSync(join(tmpdir(), "verai-hooks-"));
  const inside = mkdtempSync(join(root, "tmp-hooks-"));
  temporary.push(inside, outside);
  symlinkSync(outside, join(inside, "linked"));
  const source = "let x=1";
  writeFileSync(join(outside, "file.ts"), source);
  runHook("PostToolUse", "Write", { file_path: join(inside, "linked/file.ts") });
  expect(readFileSync(join(outside, "file.ts"), "utf8")).toBe(source);
  writeFileSync(join(outside, ".env.test"), "");
  symlinkSync(join(outside, ".env.test"), join(inside, "alias"));
  expect(
    runHook("PreToolUse", "Read", { file_path: join(inside, "alias") })?.permissionDecision,
  ).toBe("deny");
});

test("the formatter changes only the edited file, including paths with spaces", () => {
  const inside = mkdtempSync(join(root, "tmp-hooks-"));
  temporary.push(inside);
  const target = join(inside, "my file.ts");
  const other = join(inside, "other.ts");
  writeFileSync(target, "const x=1");
  writeFileSync(other, "const y=2");
  runHook("PostToolUse", "Write", { file_path: target });
  expect(readFileSync(target, "utf8")).toBe("const x = 1;\n");
  expect(readFileSync(other, "utf8")).toBe("const y=2");
});

test.each([
  ["superpowers:writing-plans", "deny"],
  ["finishing-a-development-branch", "deny"],
  ["superpowers:test-driven-development", undefined],
  ["figma:figma-design-to-code", undefined],
])("the delivery guard handles %s without granting permissions", (skill, expected) => {
  const result = spawnSync(process.execPath, [".claude/hooks/workflow.ts"], {
    input: JSON.stringify({
      tool_name: "Skill",
      hook_event_name: "PreToolUse",
      tool_input: { skill },
    }),
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  const output = result.stdout.trim() ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
  expect(output?.permissionDecision).toBe(expected);
});

test("agent activity is opt-in and excludes transcript contents and paths", () => {
  const directory = mkdtempSync(join(tmpdir(), "verai-activity-"));
  temporary.push(directory);
  const log = join(directory, "agent-activity.log");
  function record(hook_event_name: string) {
    const result = spawnSync(process.execPath, [".claude/hooks/activity.ts", log], {
      input: JSON.stringify({
        hook_event_name,
        agent_type: "developer",
        agent_id: "agent-42",
        last_assistant_message: "synthetic content",
        transcript_path: "synthetic path",
      }),
    });
    expect(result.status).toBe(0);
  }
  record("SubagentStart");
  expect(() => readFileSync(log)).toThrow(/ENOENT/);
  writeFileSync(log, "");
  record("SubagentStart");
  record("SubagentStop");
  const events = readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(events).toEqual(
    ["SubagentStart", "SubagentStop"].map((event) => ({
      time: expect.any(String),
      event,
      role: "developer",
      id: "agent-42",
    })),
  );
});

test("adding feature suites preserves existing coverage while removal requires review", () => {
  const file_path = "docs/feature-suites.json";
  const suites: { id: string; coverage: string; tests: string[] }[] = JSON.parse(
    readFileSync(file_path, "utf8"),
  );
  const route = suites.find((entry) => entry.id === "auth-readiness");
  if (!route) throw new Error("Missing auth-readiness");
  const others = suites.filter((entry) => entry !== route);
  const addition = { id: "new-unit", coverage: "unit", tests: ["tests/hooks.test.ts"] };
  const write = (value: unknown) =>
    runHook("PreToolUse", "Write", { file_path, content: JSON.stringify(value) });
  expect(write([addition, ...suites.toReversed()])).toBeUndefined();
  expect(
    write([{ ...route, tests: [...route.tests, "apps/server/src/other.test.ts"] }, ...others]),
  ).toBeUndefined();
  expect(write(others)?.permissionDecision).toBe("ask");
  expect(write([{ ...route, tests: route.tests.slice(1) }, ...others])?.permissionDecision).toBe(
    "ask",
  );
  expect(write([{ ...route, coverage: "unit" }, ...others])?.permissionDecision).toBe("ask");
  expect(
    runHook("PreToolUse", "Edit", {
      file_path,
      old_string: route.tests[0],
      new_string: "tests/hooks.test.ts",
    })?.permissionDecision,
  ).toBe("ask");
});
