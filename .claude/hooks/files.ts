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

function formatFile(target: string) {
  if (/[*?{}[\]]/.test(target)) return;
  const result = spawnSync("sh", [".claude/hooks/format.sh", target], {
    cwd: root,
    stdio: "ignore",
  });
  if (result.status !== 0)
    console.log(JSON.stringify({ systemMessage: "Formatting failed. Run the project checks." }));
}

async function askReason(path: string, target: string, tool: string, input: object) {
  try {
    const { reviewReason } = await import("./review.ts");
    return await reviewReason(path, target, tool, input);
  } catch {
    return "Det gick inte att analysera ändringen säkert. Granska den manuellt.";
  }
}

async function checkFile() {
  const event = JSON.parse(readFileSync(0, "utf8"));
  const file = event.tool_input?.file_path ?? event.tool_input?.notebook_path;
  if (typeof file !== "string" || !file) throw new Error("Missing file path");
  const requested = resolve(event.cwd ?? root, file);
  const target = canonicalPath(requested);
  const path = relative(root, target);
  const before = event.hook_event_name === "PreToolUse";

  if ([requested, target].some((name) => sensitive(name.toLowerCase()))) {
    if (before)
      decide("deny", "Agenten får inte läsa eller ändra hemligheter. Använd projektets schema.");
    return;
  }
  const fileInfo = lstatSync(target, { throwIfNoEntry: false });
  if (fileInfo?.isFile() && fileInfo.nlink > 1) {
    if (before) decide("deny", "Det går inte att verifiera alla namn på en hårdlänkad fil.");
    return;
  }
  if (event.tool_name === "Read") return;
  if (!target.startsWith(root + sep) || requested !== target || (fileInfo && !fileInfo.isFile())) {
    if (before) decide("deny", "Redigera en vanlig fil direkt i projektet.");
    return;
  }
  if (generated(path.toLowerCase())) {
    if (before) decide("deny", "Filen är genererad. Använd kommandot i AGENTS.md.");
    return;
  }
  if (before) {
    const reason = await askReason(path.toLowerCase(), target, event.tool_name, event.tool_input);
    if (reason) decide("ask", reason);
    return;
  }
  if (event.hook_event_name === "PostToolUse" && fileInfo) formatFile(target);
}

try {
  await checkFile();
} catch {
  decide("deny", "Det gick inte att verifiera filsökvägen.");
}
