import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

import { featureId, fixedChecks, registry, suitesPath, uniqueIds } from "./feature-suites.ts";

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
const feature = z.strictObject({
  id: featureId,
  title: text,
  coverage: text,
  entry: text,
  steps: z.array(text).min(1),
  expected: text,
  counterexample: text,
  evidence: text,
  sources: z.array(file).min(1),
});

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
  const suites = registry.parse(readDocument(suitesPath));
  const coverage = new Map(fixedChecks);
  for (const suite of suites) coverage.set(suite.id, suite.coverage);
  const features = z
    .array(feature)
    .length(coverage.size)
    .refine(uniqueIds)
    .parse(readDocument(mapPath));
  for (const entry of features) {
    if (coverage.get(entry.id) !== entry.coverage) throw new Error("Unregistered feature");
  }
  for (const { id, tests } of suites) {
    const entry = features.find((feature) => feature.id === id);
    if (!entry || !tests.every((file) => entry.sources.includes(file)))
      throw new Error("Unlisted test file");
  }
  const corrections = z
    .array(correction)
    .min(1)
    .refine(uniqueIds)
    .refine((entries) => entries.every((entry) => coverage.has(entry.feature)))
    .parse(readDocument(correctionsPath));
  return { features, corrections, suites };
}
