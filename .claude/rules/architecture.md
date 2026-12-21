# Architecture

How Verai is put together: the services and their contracts, which dependencies are allowed, the boundaries between Python modules, and the patterns to use and avoid. The full picture, with references to the design doc, is in `docs/architecture.md`. Read it before structural changes.

## Services and contracts

- `apps/backend` (FastAPI) is a modular monolith. It owns the whole business domain, authorization and the API contract. Background processing will run on Temporal, which is not added yet.
- `apps/server` (Hono + Better Auth) is the auth service. It owns users, sessions, organizations, memberships and invitations, and has no domain logic.
- `apps/web` is the frontend. `apps/native` (Expo) is a scaffold outside the MVP scope.
- TypeScript and Python meet only through three contracts. They share no code, and neither reads the other's tables.
  - FastAPI verifies short-lived JWTs locally against Better Auth's JWKS.
  - FastAPI reads memberships from a stable view, `auth.membership_v1`, and nothing else in `auth`.
  - The web app calls FastAPI through the client generated from its OpenAPI.
- Postgres (Neon) has two schemas:
  - `auth` belongs to the auth service, with Drizzle migrations in `packages/db`.
  - `app` belongs to Alembic in `apps/backend`. Domain tables never go in Drizzle.

## Dependencies between workspaces

- Keep dependencies one-way. Apps depend on packages, and a package never imports from an app.
- These are the allowed dependencies between workspaces. Ask before you add another.
  - `apps/web` uses `@verai/ui`
  - `apps/storybook` uses `@verai/ui`, and only through its public exports
  - `apps/server` uses `@verai/auth` and `@verai/db`
  - `@verai/auth` uses `@verai/db`
  - every TypeScript workspace uses `@verai/config` for the shared tsconfig
- `apps/web` never imports `@verai/auth` or `@verai/db`. It reaches the auth service through the Better Auth client, and the backend through the generated client. Vite+ checks these restricted imports in web, Storybook and shared UI source. Storybook runs without the auth service, the backend or a database.
- Keep code that only one app uses in that app's `src/`. Move it into a package when a second app needs it.

## Python modules

The backend is one package, `verai`, with one folder per module in `apps/backend/src/verai/`. What each module owns is listed in `docs/architecture.md`. Put new code in the module that owns its concept, and ask before you add a module.

- `core` holds config, the database, tenant context, logging, errors, ids and money. It imports no other Verai module, and every module may import it.
- `docengine` and `ai` import only `core`, never a domain module. `docengine` is pure code: no database, no network and no storage.
- The domain modules are `identity`, `projects`, `agreements`, `ledger`, `refdata`, `documents`, `extraction`, `review`, `outcomes`, `reporting` and `audit`. They use each other only through `<module>/api.py`, the module's public interface. That file is not the `api` module, which holds the FastAPI app.
  - Never import another module's internals.
  - Each table in `app` belongs to one module, and only that module reads or writes it.
- Domain modules never import each other in a cycle. When two seem to need each other, move the shared part into the lower one, or pass the data in as arguments.
- `api` and `workflows` sit on top, and no module imports them. They stay thin: they take the input, call module services through `api.py` and return the result. No business rules or queries go there.
- `uv run lint-imports` enforces layer direction, declared module names and cycles between top-level modules. Put an `__init__.py` in every Python package. [Architecture tests](../../apps/backend/tests/test_module_boundaries.py) also check direct `api.py` imports, SDK placement and document engine I/O. Review indirect calls, table ownership and handler responsibilities.

## Patterns to use

- Put external services behind a port. Domain code talks to `ai.LanguageModel` for language models and to the storage port in `documents` for object storage, never to a provider SDK. Adapters live next to their port: the GCS and S3 adapters in `documents`, the Pydantic AI adapter in `ai`.
- The review engine grows through three registries (design doc 6.6): term types in `agreements`, and calculations and checks in `review`. A term type is a versioned Pydantic schema, stored as typed JSONB in one shared table, so a new one needs no migration.
- A review run freezes what it used: documents, processing runs, terms version, check versions, and model and prompt versions. A new reading or correction affects only later runs.
- Business history and the audit log are separate, and both are append-only.
  - Business history is decisions, corrections, confirmed terms, claims and settlements. Each module records the events for the concepts it owns, and current state is derived from them.
  - The audit log lives in `audit` and records access and security events, such as document downloads, exports and deletions. The app role can't update or delete its rows.

## Patterns we don't use

The design doc rules these out (§11). If a task seems to need one, stop and ask, and record the decision as an ADR.

- microservices, or a service per domain module
- a job engine of our own (Temporal does that) or authentication of our own (Better Auth does that)
- event sourcing beyond business history and the audit log
- a table per term type
- a rule language or rule engine for customers: project rules map to existing checks
- a general ledger: reconciliation is derived per business relationship
- GraphQL, a separate vector database or search engine, and realtime channels in the MVP

## Scaffold and decisions

- The code is a Better-T-Stack scaffold that predates the design doc. Where the two disagree, the design doc wins. Don't extend a scaffold pattern that conflicts with it; point out the gap instead.
- Record significant decisions as ADRs in `docs/adr/`, one file per decision.
