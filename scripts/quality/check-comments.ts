import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { parseSync } from "rolldown/experimental";
import { z } from "zod";

import { generated, projectFiles, readSource } from "./project-files.ts";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function javascriptComments(file: string, source: string): number[] {
  const parsed = parseSync(file, source);
  if (parsed.errors.length) fail(`Cannot parse ${JSON.stringify(file)} for comments.`);
  return parsed.comments
    .filter(({ start }) => start !== 0 || !source.startsWith("#!"))
    .map(({ start }) => source.slice(0, start).split(/[\n\r\u2028\u2029]/).length);
}

function stylesheetOrShellComments(file: string, source: string) {
  const css = /\\.|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?(?:\*\/|$)/gs;
  const shell = /\\.|"(?:\\.|[^"\\])*"|'[^']*'|(?<![^\s;|&()<>])#[^\n]*/gs;
  const stylesheet = file.endsWith(".css");
  const lines: number[] = [];
  for (const token of source.matchAll(stylesheet ? css : shell)) {
    if (!token[0].startsWith(stylesheet ? "/*" : "#")) continue;
    if (token.index === 0 && token[0].startsWith("#!")) continue;
    lines.push(source.slice(0, token.index).split("\n").length);
  }
  return lines;
}

function pythonComments(sources: string[]) {
  if (!sources.length) return [];
  const script = join(import.meta.dirname, "python_comments.py");
  const run = spawnSync(
    "uv",
    ["run", "--no-project", "--python", "3.12", "python", "-I", "-B", script],
    { input: JSON.stringify(sources), encoding: "utf8" },
  );
  if (run.status !== 0) fail("Cannot tokenize Python. Check uv, Python 3.12 and source syntax.");
  const lines = z.array(z.number().int().positive());
  return z.array(lines).length(sources.length).parse(JSON.parse(run.stdout));
}

function collectComments() {
  const byFile = new Map<string, number[]>();
  const python = new Map<string, string>();
  for (const file of projectFiles()) {
    if (!/\.(?:[cm]?[tj]sx?|pyi?|css|sh|bash|zsh)$/i.test(file) || generated.has(file)) continue;
    if (/(^|\/)(?:secrets\/|\.env[./])/i.test(file)) continue;
    const source = readSource(file);
    if (!source) continue;
    if (/\.pyi?$/i.test(file)) python.set(file, source);
    else if (/\.(css|sh|bash|zsh)$/i.test(file))
      byFile.set(file, stylesheetOrShellComments(file.toLowerCase(), source));
    else byFile.set(file, javascriptComments(file, source));
  }
  const comments = pythonComments([...python.values()]);
  [...python.keys()].forEach((file, index) =>
    byFile.set(file, comments[index] ?? fail("Missing Python result.")),
  );
  return byFile;
}

try {
  for (const [file, lines] of collectComments()) {
    for (const line of lines) {
      console.error(
        `${JSON.stringify(file).slice(1, -1)}:${line} Remove the comment. Put rationale in tests or docs.`,
      );
      process.exitCode = 1;
    }
  }
} catch {
  fail("Cannot check comments. Verify the source files.");
}
