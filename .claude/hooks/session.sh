#!/bin/sh
cd "${CLAUDE_PROJECT_DIR:?}" || exit 1
for tool in node pnpm uv git; do
  command -v "$tool" >/dev/null || printf 'Verai needs %s on PATH. See README.md.\n' "$tool"
done
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' 2>/dev/null ||
  printf 'Verai hooks and scripts need Node 24 or newer.\n'
test -x node_modules/.bin/vp || printf 'Missing Vite+. Run pnpm install --frozen-lockfile.\n'
test -x .venv/bin/pytest || printf 'Missing pytest. Run uv sync --locked in apps/backend.\n'
if [ "$(git branch --show-current 2>/dev/null)" = main ]; then
  printf 'Verai is on main. Use a feature branch before committing.\n'
fi
