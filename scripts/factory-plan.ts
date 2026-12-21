import { correctionsPath, loadCatalog, mapPath } from "./quality/factory-catalog.ts";
import { suitesPath } from "./quality/feature-suites.ts";

const labels = new Set(process.argv.slice(2));
const serverContracts = ["api", "auth", "migration", "database"];
const criticalLabels = [...serverContracts, "security", "dependency", "ai", "critical"];
const supported = [
  ...criticalLabels,
  "simple",
  "normal",
  "requirements",
  "coordination",
  "architecture",
  "backend",
  "frontend",
  "figma",
  "composition",
  "invoice",
  "refactor",
];

for (const label of labels) {
  if (!supported.includes(label)) {
    console.error("Unknown label. Choose from", supported.join(", "));
    process.exit(1);
  }
}

const has = (...choices: string[]) => choices.some((choice) => labels.has(choice));
const frontend = has("frontend", "figma", "composition");
const contract = has(...serverContracts);
const backend = contract || has("backend", "ai");
const risk = has(...criticalLabels)
  ? "critical"
  : labels.size === 1 && has("simple")
    ? "simple"
    : "normal";

function selectAgents() {
  if (risk === "simple") return [];
  const agents: string[] = [];
  if (has("requirements")) agents.push("product-owner");
  if (contract || (frontend && backend) || has("architecture", "dependency", "composition"))
    agents.push("architect");
  if (has("coordination")) agents.push("team-lead");
  agents.push("test-engineer");
  if (backend) agents.push("backend-developer");
  if (frontend) agents.push("frontend-developer");
  if (!frontend && !backend) agents.push("developer");
  agents.push("code-reviewer");
  if (risk === "critical") agents.push("security-reviewer");
  if (frontend) agents.push("ux-reviewer");
  return agents;
}

function selectedFeatures() {
  const { suites } = loadCatalog();
  const ids = ["factory"];
  if (backend) ids.push("backend-health");
  for (const { id, coverage } of suites) {
    if (
      (coverage === "component" && frontend) ||
      (coverage === "browser" && (frontend || has("auth"))) ||
      (coverage === "route" && backend) ||
      (coverage === "unit" && risk !== "simple")
    )
      ids.push(id);
  }
  if (has("invoice")) ids.push("invoice-review");
  return ids;
}

try {
  const verification = {
    skill: "verify-verai",
    map: mapPath,
    suites: suitesPath,
    features: selectedFeatures(),
    corrections: correctionsPath,
  };
  const baseline = risk === "simple" ? "focused" : has("refactor") ? "characterization" : "RED";
  const plan = {
    risk,
    localQuality: risk !== "simple",
    ciRequired: true,
    agents: selectAgents(),
    baseline,
    verification,
  };
  console.log(JSON.stringify(plan, null, 2));
} catch {
  console.error("Cannot plan with an invalid factory catalog. Run pnpm run factory:check.");
  process.exitCode = 1;
}
