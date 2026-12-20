import ts from "typescript";

function member(node: ts.Node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression))
    return node.argumentExpression.text;
}

function isWrite(node: ts.Node) {
  const parent = node.parent;
  return (
    ts.isBinaryExpression(parent) &&
    parent.left === node &&
    parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  );
}

function styleContext(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isJsxAttribute(parent)) return parent.name.getText();
    if (ts.isCallExpression(parent) && ["cn", "cva", "clsx"].includes(parent.expression.getText()))
      return "className";
    if (ts.isStatement(parent)) return;
  }
}

const hardcodedColor =
  /#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})\b|(?:rgb|hsl|oklch|lab|lch)a?\((?!from[_ ]var\()/i;
const palette =
  /(?:^|:)(?:bg|text|border(?:-[trblxy])?|ring|outline|fill|stroke|shadow|from|via|to|accent|caret|decoration)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)(?:$|\/)/;
const spacing = /(?:^|:)-?(?:[mp][xytrblse]?|gap(?:-[xy])?|space-[xy])-\[/;

function literalValue(node: ts.Node) {
  if (
    ts.isStringLiteralLike(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  )
    return node.text;
  if (!ts.isIdentifier(node)) return;
  for (let scope = node.parent; scope; scope = scope.parent) {
    if (!ts.isSourceFile(scope) && !ts.isBlock(scope)) continue;
    for (const statement of scope.statements) {
      if (!ts.isVariableStatement(statement)) continue;
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.name.text === node.text) {
          const value = declaration.initializer;
          return value && ts.isStringLiteralLike(value) ? value.text : undefined;
        }
      }
    }
  }
}

function usesRawStyle(node: ts.Node) {
  const context = styleContext(node);
  if (!context || !["style", "className", "fill", "stroke", "color", "bgcolor"].includes(context))
    return false;
  const value = literalValue(node);
  if (!value) return false;
  if (hardcodedColor.test(value)) return true;
  if (context !== "className") return /^(red|white|black|green|blue)$/i.test(value);
  return value.split(/\s+/).some((token) => palette.test(token) || spacing.test(token));
}

function usesEnvironment(node: ts.Node) {
  if (
    ts.isImportDeclaration(node) &&
    ts.isStringLiteralLike(node.moduleSpecifier) &&
    ["node:process", "process", "bun"].includes(node.moduleSpecifier.text)
  ) {
    const bindings = node.importClause?.namedBindings;
    return (
      !!bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) => (element.propertyName ?? element.name).text === "env")
    );
  }
  if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
    const declaration = node.parent.parent;
    if (
      (node.propertyName ?? node.name).getText() !== "env" ||
      !ts.isVariableDeclaration(declaration)
    )
      return false;
    return !!declaration.initializer && environmentSource(declaration.initializer);
  }
  return (
    (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
    member(node) === "env" &&
    environmentSource(node.expression)
  );
}

function environmentSource(node: ts.Node) {
  return ["Bun", "process", "import.meta", "globalThis.process", "globalThis.Bun"].includes(
    node.getText(),
  );
}

const storage = new Set(["localStorage", "sessionStorage", "indexedDB"]);

function usesStorage(node: ts.Node) {
  if (ts.isIdentifier(node) && storage.has(node.text)) {
    if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) return false;
    return !ts.isPropertyAssignment(node.parent) || node.parent.name !== node;
  }
  return storage.has(member(node) ?? "");
}

export function checkRuntime(file: string, node: ts.Node, issue: (message: string) => void) {
  if (usesEnvironment(node))
    issue("Use generated Varlock ENV or inject application configuration.");
  if (!/^(?:apps\/(?:web|storybook)|packages\/ui)\/src\//.test(file)) return;
  if (usesRawStyle(node)) issue("Use semantic color tokens and the Tailwind spacing scale.");
  if (/\.(?:test|browser|stories)\.[jt]sx?$/.test(file)) return;
  const property = member(node);
  if (usesStorage(node) || (property === "cookie" && isWrite(node)))
    issue(
      "Keep customer data and credentials in memory. Use the app theme provider for theme preferences.",
    );
  if (
    (isWrite(node) && (property === "innerHTML" || property === "outerHTML")) ||
    property === "insertAdjacentHTML" ||
    ((property === "write" || property === "writeln") &&
      (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
      ["document", "window.document", "globalThis.document"].includes(node.expression.getText())) ||
    (ts.isJsxAttribute(node) && node.name.getText() === "srcDoc")
  )
    issue("Render untrusted content as text.");
}
