import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const generated = new Set([
  "apps/native/src/env.ts",
  "apps/server/src/env.ts",
  "apps/web/src/env.ts",
  "apps/web/src/routeTree.gen.ts",
  "packages/db/src/env.ts",
  "packages/db/src/schema/auth.ts",
]);

export function readSource(file: string) {
  let path = ".";
  for (const part of file.split("/")) {
    path = join(path, part);
    const info = lstatSync(path, { throwIfNoEntry: false });
    if (!info) return;
    if (info.isSymbolicLink() || (path === file && (!info.isFile() || info.nlink !== 1))) {
      throw new Error("Checks require regular source files without links.");
    }
  }
  return readFileSync(file, "utf8").replaceAll("\r\n", "\n");
}

export function projectFiles() {
  const files = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
    encoding: "utf8",
  });
  if (files.status !== 0)
    throw new Error("Cannot list sources. Run the check in the Git worktree.");
  return files.stdout.split("\0").filter(Boolean);
}
