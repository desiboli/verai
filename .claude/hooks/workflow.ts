import { readFileSync } from "node:fs";

const competing = new Set([
  "brainstorming",
  "writing-plans",
  "executing-plans",
  "subagent-driven-development",
  "dispatching-parallel-agents",
  "requesting-code-review",
  "finishing-a-development-branch",
  "using-git-worktrees",
]);

function deny(reason: string) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
}

try {
  const event = JSON.parse(readFileSync(0, "utf8"));
  const skill = event.tool_input?.skill;
  if (typeof skill !== "string") throw new Error("Missing skill");
  if (
    event.tool_name === "Skill" &&
    competing.has(skill.trim().replace(/^\/?(superpowers:)?/, ""))
  ) {
    deny("Keep this delivery in implement-feature. Use a separate session for another workflow.");
  }
} catch {
  deny("Could not check the skill name.");
}
