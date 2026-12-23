import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

type Edit = {
  old_string?: string;
  new_string?: string;
  replace_all?: boolean;
  content?: string;
};

function proposedSource(before: string, tool: string, input: Edit) {
  if (tool === "Write") return typeof input.content === "string" ? input.content : undefined;
  const { old_string: original, new_string: replacement, replace_all: all } = input;
  if (tool !== "Edit" || typeof replacement !== "string") return;
  if (!before && !original) return replacement;
  if (typeof original !== "string" || !original || !before.includes(original)) return;
  if (all === true) return before.replaceAll(original, () => replacement);
  if (before.indexOf(original) !== before.lastIndexOf(original)) return;
  return before.replace(original, () => replacement);
}

const metadata = new Set([
  "description",
  "keywords",
  "author",
  "contributors",
  "license",
  "homepage",
  "bugs",
  "repository",
  "funding",
]);

function packageSettings(source: string) {
  const manifest: unknown = JSON.parse(source);
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest))
    throw new Error("Expected a package manifest");
  return new Map(Object.entries(manifest).map(([key, value]) => [key, JSON.stringify(value)]));
}

function packageReview(before: string, after: string) {
  const previous = packageSettings(before);
  const next = packageSettings(after);
  const keys = new Set([...previous.keys(), ...next.keys()]);
  const changed = [...keys].filter(
    (key) => !metadata.has(key) && previous.get(key) !== next.get(key),
  );
  if (changed.includes("scripts")) return "Ändringen påverkar vilka kommandon paketet kan köra.";
  if (changed.some((key) => /dependencies$|^(overrides|resolutions)$/i.test(key)))
    return "Ändringen påverkar paketets beroenden eller deras versioner.";
  if (changed.length)
    return "Ändringen påverkar paketets identitet eller andra skyddade inställningar.";
}

function pythonSuppression(before: string, after: string) {
  const script = join(import.meta.dirname, "suppressions.py");
  const result = spawnSync(
    "uv",
    [
      "run",
      "--offline",
      "--no-cache",
      "--no-project",
      "--python",
      "3.12",
      "python",
      "-I",
      "-B",
      script,
    ],
    {
      input: JSON.stringify([before, after]),
      encoding: "utf8",
      timeout: 2500,
    },
  );
  if (result.status !== 0) throw new Error("Cannot inspect Python source");
  return result.stdout.trim() !== "clear";
}

async function changeReview(path: string, target: string, tool: string, input: Edit) {
  const manifest = basename(path) === "package.json";
  const suites = path === "docs/feature-suites.json";
  const python = /\.pyi?$/.test(path);
  if (!manifest && !suites && !python && !/\.[cm]?[tj]sx?$/.test(path)) return;
  if (!manifest && !suites && input.content === undefined && input.new_string === undefined) return;
  const before = existsSync(target) ? readFileSync(target, "utf8") : "";
  const fragment = !manifest && !suites && tool === "Edit" && input.old_string === undefined;
  const after = fragment ? input.new_string : proposedSource(before, tool, input);
  if (typeof after !== "string")
    return "Det går inte att avgöra exakt hur ändringen påverkar filen.";
  if (manifest) return packageReview(before, after);
  if (suites) {
    const { preservesCoverage } = await import("../../scripts/quality/feature-suites.ts");
    if (!preservesCoverage(before, after))
      return "Ändringen kan minska testtäckningen för en befintlig funktion.";
    return;
  }
  const suppressed = python
    ? pythonSuppression(before, after)
    : (await import("./suppressions.ts")).addsSuppression(path, before, after);
  if (suppressed) return "Ändringen begränsar vilka tester som körs eller stänger av en kontroll.";
}

export async function reviewReason(path: string, target: string, tool: string, input: Edit) {
  if (path.startsWith("scripts/quality/"))
    return "Skriptet ingår i projektets kvalitetskontroller.";
  if (path === "scripts/factory-plan.ts" || path === "docs/factory.md")
    return "Filen avgör ändringars risknivå och vilka granskningar de kräver.";
  if (path === "pnpm-workspace.yaml")
    return "Filen styr beroendenas versioner och vilka installationsskript som får köras.";
  if (path.startsWith(".github/workflows/"))
    return "Ändringen påverkar projektets CI-arbetsflöden.";
  if (
    /^(?:scripts\/(?:[^/]+\/)*)?(?:\.claude\/|agents(?:\.override)?\.md$|claude(?:\.local)?\.md$)/.test(
      path,
    )
  )
    return "Filen styr agenternas instruktioner eller behörigheter.";
  if (/^docs\/definition-of-(ready|done)\.md$/.test(path))
    return "Filen anger kraven för att påbörja eller slutföra en uppgift.";
  if (basename(path) === ".env.schema") return "Schemat styr vilka miljövariabler som exponeras.";
  if (
    /^(tsconfig(\..+)?\.json|pyproject\.toml|(vite|vitest|playwright)(\..+)?\.config\..+)$/.test(
      basename(path),
    )
  )
    return "Konfigurationen styr beroenden, byggsteg eller vilka kontroller som körs.";
  return changeReview(path, target, tool, input);
}
