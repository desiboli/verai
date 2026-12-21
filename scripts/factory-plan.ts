import { componentFeatureIds, correctionsPath, mapPath } from "./factory-catalog.ts";

const labels = new Set(process.argv.slice(2));
const serverContracts = ["api", "auth", "migration"];
const supported = [
  ...serverContracts,
  "requirements",
  "coordination",
  "architecture",
  "dependency",
  "security",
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
const backend = contract || has("backend");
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
if (contract || has("security", "dependency")) agents.push("security-reviewer");
if (frontend) agents.push("ux-reviewer");

const verification = {
  skill: "verify-verai",
  map: mapPath,
  features: [
    "factory",
    ...(backend ? ["backend-health"] : []),
    ...(has("auth") ? ["auth-readiness"] : []),
    ...(frontend ? componentFeatureIds : []),
    ...(has("auth") || frontend ? ["web-auth"] : []),
    ...(frontend ? ["example-panel"] : []),
    ...(has("invoice") ? ["invoice-review"] : []),
  ],
  corrections: correctionsPath,
};
console.log(
  JSON.stringify(
    { agents, baseline: has("refactor") ? "characterization" : "RED", verification },
    null,
    2,
  ),
);
