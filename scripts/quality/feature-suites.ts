import { z } from "zod";

export const suitesPath = "docs/feature-suites.json";
export const featureId = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);

const storybook = /^apps\/storybook\/src\/.+\.(?:stories\.tsx?|test\.tsx)$/;
const browser = /^apps\/web\/src\/.+\.browser\.tsx$/;
const unit = /^(?:(?:apps\/(?:server|web)|packages\/[\w-]+)\/src|tests)\/.+\.test\.tsx?$/;
const testFile = z.string().regex(/^(?:[a-zA-Z0-9_-]+\/)+[\w-]+(?:\.[\w-]+)+$/);

const suite = z
  .strictObject({
    id: featureId,
    coverage: z.enum(["component", "browser", "route", "unit"]),
    tests: z.array(testFile).min(1),
  })
  .refine(({ coverage, tests }) => {
    if (new Set(tests).size !== tests.length) return false;
    switch (coverage) {
      case "component":
        return (
          tests.every((file) => storybook.test(file)) &&
          tests.some((file) => /\.stories\.tsx?$/.test(file))
        );
      case "browser":
        return (
          tests.some((file) => browser.test(file)) &&
          tests.every(
            (file) => browser.test(file) || (file.startsWith("apps/web/") && unit.test(file)),
          )
        );
      case "route":
        return tests.every((file) => file.startsWith("apps/server/") && unit.test(file));
      case "unit":
        return tests.every((file) => unit.test(file));
    }
  });

export type FeatureSuite = z.infer<typeof suite>;

export function uniqueIds(entries: { id: string }[]) {
  return new Set(entries.map((entry) => entry.id)).size === entries.length;
}

export const fixedChecks = new Map([
  ["factory", "tooling"],
  ["backend-health", "api"],
  ["invoice-review", "rehearsal"],
]);

export const registry = z
  .array(suite)
  .min(1)
  .refine(uniqueIds)
  .refine((entries) => entries.every((entry) => !fixedChecks.has(entry.id)));

export function preservesCoverage(before: string, after: string) {
  try {
    const current = registry.parse(JSON.parse(before));
    const proposed = registry.parse(JSON.parse(after));
    return current.every(({ id, coverage, tests }) => {
      const match = proposed.find((entry) => entry.id === id);
      return match?.coverage === coverage && tests.every((file) => match.tests.includes(file));
    });
  } catch {
    return false;
  }
}
