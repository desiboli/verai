import { spawnSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import settings from "../.claude/settings.json";

const root = process.cwd();
const temporary: string[] = [];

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

test("schema reads and ordinary source edits keep the existing permission checks", () => {
  expect(runHook("PreToolUse", "Read", { file_path: "apps/web/.env.schema" })).toBeUndefined();
  expect(runHook("PreToolUse", "Edit", { file_path: "apps/web/src/main.tsx" })).toBeUndefined();
});

test.each([
  ["tests/check.test.ts", 'test.skip("required evidence", () => {})'],
  ["apps/backend/tests/test_access.py", "@pytest.mark.skip"],
  ["apps/web/src/main.tsx", "// @ts-nocheck"],
  ["apps/backend/src/verai/api/router.py", "import unused  # noqa"],
])("asks for review before adding a suppression to %s", (file_path, new_string) => {
  expect(runHook("PreToolUse", "Edit", { file_path, new_string })?.permissionDecision).toBe("ask");
  expect(
    runHook("PreToolUse", "Write", { file_path, content: new_string })?.permissionDecision,
  ).toBe("ask");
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
])("requests review for edits to %s", (file_path) => {
  expect(runHook("PreToolUse", "Edit", { file_path })?.permissionDecision).toBe("ask");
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
