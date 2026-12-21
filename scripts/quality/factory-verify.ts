import { loadCatalog } from "./factory-catalog.ts";
import { verifyFactory, verifyHealth, verifySuite } from "./factory-checks.ts";
import { rehearseInvoice } from "./rehearse-invoice.ts";

function failure(reason: string, id?: string) {
  process.exitCode = 1;
  return { id, status: "failed", reason };
}

function collectEvidence(id: string, coverage: string, run: () => unknown) {
  const rehearsal = coverage === "rehearsal";
  try {
    return { id, status: rehearsal ? "rehearsed" : "passed", coverage, evidence: run() };
  } catch {
    return failure(
      rehearsal
        ? "Check the synthetic response against its amount, source cells and incomplete outcomes."
        : "The driver failed or returned incomplete evidence. Use show with this ID to find the focused checks.",
      id,
    );
  }
}

function verify(args: string[]) {
  const { features, corrections, suites } = loadCatalog();
  const [action, id] = args;
  if (args.length === 1 && action === "list") return features;
  if (args.length === 1 && action === "check") {
    return { status: "valid", features: features.length, corrections: corrections.length };
  }
  const feature = features.find((entry) => entry.id === id);
  if (!feature || args.length !== 2)
    return failure("Use list, check, show <id>, run <id> or rehearse invoice-review.");
  const suite = suites.find((entry) => entry.id === feature.id);
  if (action === "show") {
    return {
      ...feature,
      tests: suite?.tests,
      corrections: corrections.filter((entry) => entry.feature === id),
    };
  }
  if (action === "rehearse" && feature.id === "invoice-review") {
    return collectEvidence(feature.id, feature.coverage, rehearseInvoice);
  }
  if (action !== "run") return failure("Use show or run with this feature ID.");
  if (feature.id === "invoice-review") {
    process.exitCode = 1;
    return {
      id,
      status: "unavailable",
      reason:
        "Invoice review is not implemented. Use rehearse invoice-review for the synthetic contract only.",
    };
  }
  if (feature.id === "factory") return collectEvidence(feature.id, feature.coverage, verifyFactory);
  if (feature.id === "backend-health")
    return collectEvidence(feature.id, feature.coverage, verifyHealth);
  if (!suite) return failure("No registered test suite.", feature.id);
  return collectEvidence(feature.id, feature.coverage, () => verifySuite(suite));
}

try {
  console.log(JSON.stringify(verify(process.argv.slice(2)), null, 2));
} catch {
  console.log(
    JSON.stringify(
      failure(
        "Check docs/feature-map.json, docs/feature-suites.json, docs/corrections.json and their file references.",
      ),
    ),
  );
}
