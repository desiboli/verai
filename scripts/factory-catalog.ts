import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const coverage = {
  factory: "tooling",
  "backend-health": "api",
  "auth-readiness": "route",
  "web-auth": "browser",
  "example-panel": "browser",
  button: "component",
  "sign-in-button": "component",
  "input-field": "component",
  typography: "component",
  logo: "component",
  "invoice-review": "rehearsal",
} as const;

const featureId = z.enum(Object.keys(coverage) as (keyof typeof coverage)[]);
export const componentFeatureIds = Object.entries(coverage)
  .filter(([, kind]) => kind === "component")
  .map(([id]) => id);
const text = z.string().trim().min(1);

function isProjectFile(path: string) {
  if (
    path !== "vite.config.ts" &&
    !/^(apps|packages|scripts|tests|docs|\.claude)\/[\w./+-]+$/.test(path)
  )
    return false;
  if (path.split("/").some((part) => ["..", "secrets"].includes(part) || part.startsWith(".env")))
    return false;
  const info = lstatSync(path, { throwIfNoEntry: false });
  return info?.isFile() && info.nlink === 1 && realpathSync(path) === resolve(path);
}

const file = text.refine(isProjectFile);
const feature = z
  .strictObject({
    id: featureId,
    title: text,
    coverage: text,
    entry: text,
    steps: z.array(text).min(1),
    expected: text,
    counterexample: text,
    evidence: text,
    sources: z.array(file).min(1),
  })
  .refine((entry) => coverage[entry.id] === entry.coverage);

const correction = z.strictObject({
  id: text.regex(/^[a-z][a-z0-9-]*$/),
  feature: featureId,
  pattern: text,
  prevention: text,
  layer: z.enum(["architecture", "types", "static-analysis", "test", "workflow", "review"]),
  guard: file,
  regression: file.refine((path) =>
    /(?:\.test\.[cm]?[jt]sx?|\.browser\.tsx|\/test_[^/]+\.py)$/.test(path),
  ),
});

function uniqueIds(entries: { id: string }[]) {
  return new Set(entries.map((entry) => entry.id)).size === entries.length;
}

export function readDocument(path: string): unknown {
  if (!isProjectFile(path)) throw new Error("Missing or linked factory document");
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("Cannot read factory JSON");
  }
}

export const correctionsPath = "docs/corrections.json";
export const mapPath = "docs/feature-map.json";

export function loadCatalog() {
  const features = z
    .array(feature)
    .length(featureId.options.length)
    .refine(uniqueIds)
    .parse(readDocument(mapPath));
  const corrections = z
    .array(correction)
    .min(1)
    .refine(uniqueIds)
    .parse(readDocument(correctionsPath));
  return { features, corrections };
}
