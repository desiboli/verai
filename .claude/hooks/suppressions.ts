import { parseSync } from "rolldown/experimental";

function testModifier(node: unknown): string | undefined {
  if (!node || typeof node !== "object" || !("type" in node)) return;
  if (node.type === "Identifier" && "name" in node && typeof node.name === "string")
    return node.name;
  if (node.type === "CallExpression" && "callee" in node) return testModifier(node.callee);
  if ("expression" in node) return testModifier(node.expression);
  if (node.type !== "MemberExpression" || !("object" in node) || !("property" in node)) return;
  const owner = testModifier(node.object);
  const property = node.property;
  if (!owner || !property || typeof property !== "object") return;
  const name =
    "computed" in node && node.computed
      ? "value" in property && property.value
      : "name" in property && property.name;
  if (typeof name === "string") return owner + "." + name;
}

function suppressions(path: string, source: string) {
  const parsed = parseSync(path, source);
  if (parsed.errors.length) throw new Error("Cannot parse source");
  const matches = parsed.comments
    .map(({ value }) => value.trim())
    .filter((comment) =>
      /^[\s/*]*(?:@ts-(?:ignore|nocheck|expect-error)|oxlint-disable|eslint-disable)\b/m.test(
        comment,
      ),
    );
  function visit(node: unknown) {
    if (!node || typeof node !== "object") return;
    if ("type" in node && (node.type === "CallExpression" || node.type === "MemberExpression")) {
      const modifier = testModifier(node);
      if (
        modifier &&
        /(?:^|\.)(?:test|it|describe|suite)(?:\.\w+)*\.(?:only|skip|skipIf|runIf|todo|fails)\b/.test(
          modifier,
        ) &&
        "start" in node &&
        typeof node.start === "number" &&
        "end" in node &&
        typeof node.end === "number"
      )
        matches.push(source.slice(node.start, node.end));
    }
    for (const child of Object.values(node)) visit(child);
  }
  visit(parsed.program);
  return matches;
}

export function addsSuppression(path: string, before: string, after: string) {
  const current = suppressions(path, after);
  if (!current.length) return false;
  const previous = suppressions(path, before);
  return current.some((match) => {
    const index = previous.indexOf(match);
    if (index < 0) return true;
    previous.splice(index, 1);
    return false;
  });
}
