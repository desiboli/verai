#!/bin/sh
case "$1" in
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs | *.json | *.jsonc | *.md | *.css | *.yaml | *.yml | *.toml)
    exec node_modules/.bin/vp fmt "$1" ;;
  *.py)
    exec .venv/bin/ruff format "$1" ;;
esac
