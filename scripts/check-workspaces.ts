import { execFileSync } from "node:child_process";
import { dirname, relative, resolve } from "node:path";
import ts from "typescript";
import { z } from "zod";

import { generated, projectFiles, readSource } from "./project-files.ts";
import { checkRuntime } from "./runtime-rules.ts";

const allowed: Record<string, string[]> = {
  "apps/web": ["@verai/ui"],
  "apps/storybook": ["@verai/ui"],
  "apps/server": ["@verai/auth", "@verai/db"],
  "packages/auth": ["@verai/db"],
};

const dependencies = z.record(z.string(), z.string()).default({});
const manifest = z.object({
  name: z.string(),
  exports: z.record(z.string(), z.unknown()).default({}),
  dependencies,
  devDependencies: dependencies,
  optionalDependencies: dependencies,
  peerDependencies: dependencies,
});

function complain(file: string, line: number, remedy: string) {
  console.error(JSON.stringify(file).slice(1, -1) + ":" + line + " " + remedy);
  process.exitCode = 1;
}

function readManifests(files: string[]) {
  const workspaces = new Map<string, z.infer<typeof manifest>>();
  for (const file of files) {
    if (!/^(?:(?:apps|packages)\/[^/]+\/)?package\.json$/.test(file)) continue;
    const source = readSource(file);
    if (source) workspaces.set(dirname(file), manifest.parse(JSON.parse(source)));
  }
  return workspaces;
}

function checkManifests(workspaces: ReturnType<typeof readManifests>) {
  const catalog = z
    .record(z.string(), z.unknown())
    .parse(
      JSON.parse(
        execFileSync("pnpm", ["config", "get", "catalog", "--json"], { encoding: "utf8" }),
      ),
    );
  const names = new Set([...workspaces.values()].map(({ name }) => name));
  for (const [owner, pkg] of workspaces) {
    const file = owner === "." ? "package.json" : owner + "/package.json";
    for (const group of [
      pkg.dependencies,
      pkg.devDependencies,
      pkg.peerDependencies,
      pkg.optionalDependencies,
    ]) {
      for (const [name, version] of Object.entries(group)) {
        if (Object.hasOwn(catalog, name) && version !== "catalog:")
          complain(file, 1, "Use catalog: for " + name + ".");
        if (!names.has(name) && !name.startsWith("@verai/") && !version.startsWith("workspace:"))
          continue;
        const config = name === "@verai/config" && group === pkg.devDependencies;
        if ((!config && !allowed[owner]?.includes(name)) || !version.startsWith("workspace:"))
          complain(file, 1, "Declare only approved workspace dependencies with workspace:.");
      }
    }
  }
}

function workspace(path: string) {
  return /^(apps|packages)\/[^/]+/.exec(path)?.[0];
}

function compilerOptions(owner: string) {
  const config = owner + "/tsconfig.json";
  const source = readSource(config);
  if (!source) return {};
  const parsed = ts.parseConfigFileTextToJson(config, source);
  if (parsed.error) throw new Error("Cannot read tsconfig.");
  const { options } = ts.parseJsonConfigFileContent(parsed.config, ts.sys, resolve(owner));
  if (owner === "apps/web") {
    const keys = [
      "strict",
      "noUncheckedIndexedAccess",
      "verbatimModuleSyntax",
      "noUnusedLocals",
      "noUnusedParameters",
      "noFallthroughCasesInSwitch",
    ] as const;
    for (const key of keys)
      if (!options[key]) complain(config, 1, "Enable " + key + " in the web compiler settings.");
  }
  return options;
}

function moduleName(node: ts.Node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier;
  if (ts.isExternalModuleReference(node)) return node.expression;
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
    return node.argument.literal;
  if (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === "require"))
  )
    return node.arguments[0];
}

function isExported(path: string, exports: Record<string, unknown>) {
  return (
    !path
      .split("/")
      .slice(1)
      .some((part) => part === ".." || part === "." || !part) &&
    Object.keys(exports).some((key) => {
      const [start, end] = key.split("*");
      return (
        exports[key] !== null &&
        (key === path || (end !== undefined && path.startsWith(start ?? "") && path.endsWith(end)))
      );
    })
  );
}

function inspectImports(workspaces: ReturnType<typeof readManifests>) {
  const names = new Map([...workspaces].map(([owner, pkg]) => [pkg.name, owner]));
  const configs = new Map<string, ts.CompilerOptions>();
  const cache = ts.createModuleResolutionCache(process.cwd(), (path) => path);
  return (file: string, owner: string, specifier: string, issue: (message: string) => void) => {
    if (!configs.has(owner)) configs.set(owner, compilerOptions(owner));
    const options = configs.get(owner) ?? {};
    const name = specifier
      .split("/")
      .slice(0, specifier.startsWith("@") ? 2 : 1)
      .join("/");
    const target = names.get(name);
    if (target || name.startsWith("@verai/")) {
      const pkg = target && workspaces.get(target);
      if (
        !pkg ||
        (target !== owner &&
          (!allowed[owner]?.includes(name) || !workspaces.get(owner)?.dependencies[name]))
      ) {
        issue("Use only approved workspace dependencies.");
        return;
      }
      if (!isExported("." + specifier.slice(name.length), pkg.exports))
        issue("Use a public workspace export.");
    }
    const resolved = ts.resolveModuleName(
      specifier,
      resolve(file),
      options,
      ts.sys,
      cache,
    ).resolvedModule;
    const path = resolved
      ? relative(process.cwd(), resolved.resolvedFileName)
      : relative(process.cwd(), resolve(dirname(file), specifier));
    const destination = workspace(path);
    const external = resolved?.isExternalLibraryImport || path.split("/").includes("node_modules");
    if (
      !destination &&
      !external &&
      (resolved || specifier.startsWith(".") || specifier.startsWith("/"))
    ) {
      issue("Keep application and package imports inside approved workspaces.");
    }
    if (destination && destination !== owner && destination !== target)
      issue("Use a public @verai/ import across workspaces.");
    if (
      owner.startsWith("packages/") &&
      file.startsWith(owner + "/src/") &&
      (path.endsWith("/src/env.ts") ||
        /(?:^|\/)env(?:\.ts)?$/.test(specifier) ||
        specifier.startsWith("varlock/"))
    )
      issue("Pass app configuration into shared packages.");
  };
}

function checkWorkspaces() {
  const files = projectFiles();
  const workspaces = readManifests(files);
  checkManifests(workspaces);
  const checkImport = inspectImports(workspaces);
  for (const file of files) {
    if (
      /(^|\/)(?:secrets|node_modules|dist|__pycache__|storybook-static)(?:\/|$)|(^|\/)\.env(?!\.(?:schema|example)$)(?:\.|$)|\.(?:pem|pfx|p12|key|pyc)$/.test(
        file,
      ) ||
      (generated.has(file) && file !== "packages/db/src/schema/auth.ts")
    ) {
      complain(file, 1, "Keep secret files, generated local types and build outputs outside Git.");
      continue;
    }
    const owner = workspace(file);
    if (!owner || !/\.[cm]?[jt]sx?$/.test(file) || generated.has(file)) continue;
    const source = readSource(file);
    if (!source) continue;
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node) => {
      const issue = (message: string) =>
        complain(file, tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, message);
      const specifier = moduleName(node);
      if (specifier && ts.isStringLiteralLike(specifier))
        checkImport(file, owner, specifier.text, issue);
      checkRuntime(file, node, issue);
      ts.forEachChild(node, visit);
    };
    ts.forEachChild(tree, visit);
  }
}

try {
  checkWorkspaces();
} catch {
  console.error("Could not verify workspace sources, manifests, tsconfigs or the pnpm catalog.");
  process.exitCode = 1;
}
