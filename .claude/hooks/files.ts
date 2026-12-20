import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "../..");

function decide(permissionDecision: "deny" | "ask", permissionDecisionReason: string) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision,
        permissionDecisionReason,
      },
    }),
  );
}

function canonicalPath(path: string): string {
  const parent = dirname(path);
  if (existsSync(path)) return realpathSync(path);
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() || parent === path) {
    throw new Error("Unresolved path");
  }
  return join(canonicalPath(parent), basename(path));
}

function sensitive(path: string) {
  const name = basename(path);
  return (
    path.split(sep).includes("secrets") ||
    /\.(pem|key|p12|pfx)$/.test(name) ||
    (/^\.env($|\.)/.test(name) && ![".env.schema", ".env.example"].includes(name))
  );
}

function generated(path: string) {
  return /(^|\/)(src\/env\.ts|routetree\.gen\.ts|packages\/db\/src\/schema\/auth\.ts)$/.test(path);
}

function qualityControl(path: string) {
  return (
    /^(scripts\/|docs\/(?:feature-map|corrections)\.json$)/.test(path) ||
    /^(\.github\/workflows\/|\.claude\/|AGENTS\.md$|CLAUDE\.md$|docs\/definition-of-)/.test(path) ||
    /^(tsconfig(\..+)?\.json|pyproject\.toml|package\.json|\.env\.schema|(vite|vitest|playwright)\.config\..+)$/.test(
      basename(path),
    )
  );
}

function suppressesCheck(path: string, change: unknown) {
  if (typeof change !== "string") return false;
  if (path.endsWith(".py")) {
    return /\bpytest\.(mark\.)?(skip(if)?|xfail)\b|#\s*(noqa|type:\s*ignore|pyright:\s*ignore)/.test(
      change,
    );
  }
  return (
    /\.[cm]?[tj]sx?$/.test(path) &&
    /\b(test|describe|it)\.(skip|only)\b|@ts-(ignore|nocheck)|oxlint-disable/.test(change)
  );
}

function formatFile(target: string) {
  if (/[*?{}[\]]/.test(target)) return;
  const result = spawnSync("sh", [".claude/hooks/format.sh", target], {
    cwd: root,
    stdio: "ignore",
  });
  if (result.status !== 0)
    console.log(JSON.stringify({ systemMessage: "Formatting failed. Run the project checks." }));
}

function checkFile() {
  const event = JSON.parse(readFileSync(0, "utf8"));
  const file = event.tool_input?.file_path ?? event.tool_input?.notebook_path;
  if (typeof file !== "string" || !file) throw new Error("Missing file path");
  const requested = resolve(event.cwd ?? root, file);
  const target = canonicalPath(requested);
  const path = relative(root, target);
  const before = event.hook_event_name === "PreToolUse";

  if ([requested, target].some((name) => sensitive(name.toLowerCase()))) {
    if (before) decide("deny", "Keep secrets outside agent context. Use the committed schema.");
    return;
  }
  const fileInfo = lstatSync(target, { throwIfNoEntry: false });
  if (fileInfo?.isFile() && fileInfo.nlink > 1) {
    if (before) decide("deny", "Cannot verify the other names of a hard-linked file.");
    return;
  }
  if (event.tool_name === "Read") return;
  if (!target.startsWith(root + sep) || requested !== target || (fileInfo && !fileInfo.isFile())) {
    if (before) decide("deny", "Edit a regular project path directly.");
    return;
  }
  if (generated(path.toLowerCase())) {
    if (before) decide("deny", "Run the generator documented in AGENTS.md.");
    return;
  }
  if (before) {
    const change = event.tool_input.new_string ?? event.tool_input.content;
    if (qualityControl(path) || suppressesCheck(path, change))
      decide("ask", "Review the effect on project instructions, permissions and checks.");
    return;
  }
  if (event.hook_event_name === "PostToolUse" && fileInfo) formatFile(target);
}

try {
  checkFile();
} catch {
  decide("deny", "Could not verify the file path.");
}
