# Verai API

Run from `apps/backend` with uv and Python 3.12. Use `uv sync --locked` to install the workspace and development tools. Start the API with `pnpm run dev`, which runs uvicorn through Varlock. Startup needs `DATABASE_URL`: Varlock reads it from `.env.local`, which `neon env pull` writes, and `.env.schema` declares it. The [health endpoint](http://localhost:8000/health) needs no database, while the [readiness endpoint](http://localhost:8000/health/ready) runs `SELECT 1` and answers 503 `database_unavailable` when that fails.

Run `uv run pytest` for focused development and `pnpm run check:backend` **from the repository root** for all Python checks. See [module ownership](../../docs/architecture.md#repo-mapping) before adding packages. Add an `__init__.py` in each Python package so import-linter sees it. Read [backend](../../.claude/rules/backend.md) and [database](../../.claude/rules/database.md) conventions before adding a tenant endpoint.
