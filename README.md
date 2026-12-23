# Verai

Verai helps reviewers compare inbound construction invoices with agreements and supporting documents. This repository still contains the Better-T-Stack scaffold. See [product scope](docs/product.md), [what exists today](docs/architecture.md#status) and [agent instructions](AGENTS.md).

## First local check

Use Node 24, pnpm 12.29.0, uv with Python 3.12 and PostgreSQL server tools on macOS or Linux. The full gate finds `initdb` and `pg_ctl` through `pg_config --bindir`. It starts a disposable cluster on a private Unix socket with synthetic data. No running database or model credentials are required.

```bash
pnpm install --frozen-lockfile
pnpm --filter @verai/storybook exec playwright install --only-shell chromium  # once, for the Storybook tests
VITE_SERVER_URL=http://localhost:3000 pnpm run quality
```

The public URL supplies the web build when no local configuration exists. [Quality](.github/workflows/quality.yml) runs the same command on pull requests, merge groups and pushes to main. It checks factory policies, formatting, type-aware lint, types, schema drift and builds. It runs unit, web, Storybook, backend and PostgreSQL tests. See [test selection](docs/testing-strategy.md) for what still needs separate evidence.

## Working with AI

Open the root in Claude Code. Check `/agents`, `/skills` and `/hooks` after reviewing the project configuration. Other tools can follow the same Markdown through [AGENTS.md](AGENTS.md). Use one entry point for a task.

| Start with                             | Outcome                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `/implement-feature --demo`            | Rehearse locally on a synthetic missing time report without changing product code |
| `/fab-spec <idea>`                     | Draft measurable criteria in [docs/specs](docs/specs/)                            |
| `/fab-linear <spec> local draft only`  | Prepare small VER issues with stable keys and dependencies                        |
| `/fab-implement <approved local spec>` | Work one behavior at a time with RED, GREEN and refactoring evidence              |
| `/verify-verai <feature ID>`           | Reproduce an observable result and report the limits of the evidence              |
| `/fab-ui <frame and task>`             | Map the approved frame to components and compare the rendered result              |
| `/fab-pr`                              | Review the diff and prepare [PR text](.github/pull_request_template.md)           |
| `/implement-feature VER-123 --local`   | Replace the example ID with a real ticket for the full local workflow             |

Preview roles without an AI call with `pnpm run factory:plan api figma`. [CLAUDE.md](CLAUDE.md) lists all labels. The coordinator delegates work and verifies the handoffs. Publication needs an explicit request. No background job watches Linear. Check access to Linear team VER, the approved Figma node and GitHub separately before relying on live integrations. Keep credentials outside the repo.

The [factory guide](docs/factory.md) explains the feature map, corrections and automatic guardrails. Try `pnpm run factory:verify show backend-health` and `pnpm run factory:verify run backend-health` for a real API check. Use `pnpm run factory:verify rehearse invoice-review` for synthetic evidence only. `pnpm run factory:check` checks the records, comment policy, workspace imports and runtime restrictions as part of the shared gate. See the [engineering notes](docs/engineering-notes.md) for implementation rationale.

Claude's [file hooks](.claude/hooks/files.ts) guard direct file operations and format the edited file. They deny hard-linked files, which can include files in package caches. The [factory guide](docs/factory.md#choose-the-workflow) describes how to choose a risk level, register test files and recognize edits that require review. The hook explains each review request in Swedish.

Hooks cannot isolate shell commands or external tools. The delivery guard applies to competing Skill calls when the feature workflow is active.

To opt in to local agent timing, create an empty `.claude/agent-activity.log` with `touch .claude/agent-activity.log`. It records only timestamps, event names, roles and agent IDs. Keep this ignored log local.

After the workflow first runs on GitHub, require the `verify` job from `Quality` in the main branch rules and configure the intended independent approval policy. A passing job alone cannot establish that the criteria or design were correct.

## Running the apps

Use Bun for the auth service and configure local development with synthetic data following the committed app schemas. Use a disposable Postgres database for auth development. Agents must ask before applying migrations or pushing a schema. See [database rules](.claude/rules/database.md).

`pnpm run dev` starts the web app, the auth service, the backend and Storybook. The [web app](http://localhost:3001) uses the [auth service](http://localhost:3000). The [FastAPI backend](apps/backend/README.md) runs on port 8000 and [Storybook](http://localhost:6006) on port 6006. If one of them exits with an error, `pnpm run dev` ends, but the backend can keep running and hold port 8000. Storybook and the backend exit when their port is taken. The web app moves to the next free port instead, and the auth service keeps running without answering. Expo is outside the MVP, so start it on its own with `pnpm run dev:native`.

## Storybook

Storybook in `apps/storybook` is where the shared components in `packages/ui` are built and documented against Figma. It needs no auth service, backend or database. `pnpm run dev` starts it with the other apps, and `pnpm run storybook` starts it alone.

```bash
pnpm run storybook        # http://localhost:6006
pnpm run build:storybook  # static site in apps/storybook/storybook-static
pnpm run test:storybook   # every story as a browser test with axe, also part of quality
```

- A component lives in `packages/ui/src/components/<name>.tsx`.
- Its stories live in `apps/storybook/src/components/<name>.stories.tsx`, next to `<name>.reference.ts` with the Figma node and the measured values. Stories import the component through `@verai/ui/components/<name>`, like the web app.
- Tokens are the CSS variables in `packages/ui/src/styles/globals.css`, named as the Figma variables.

[docs/design-system.md](docs/design-system.md) describes how to add the next Figma component, map its tokens and check that the render matches Figma. The Button stories are the example.

## UI Customization

React web apps in this stack share shadcn/ui primitives through `packages/ui`.

- Change design tokens and global styles in `packages/ui/src/styles/globals.css`
- Update shared primitives in `packages/ui/src/components/*`
- Adjust shadcn aliases or style config in `packages/ui/components.json` and `apps/web/components.json`

### Add more shared components

Run this from the project root to add more primitives to the shared UI package:

```bash
pnpm dlx shadcn@latest add accordion -c packages/ui
```

Import shared components like this:

```tsx
import { Button } from "@verai/ui/components/button";
```

### Add app-specific blocks

If you want to add app-specific blocks instead of shared primitives, run the shadcn CLI from `apps/web`.

## Environment Configuration

Each app owns its environment schema in `.env.schema`. Varlock generates `src/env.ts` during installation; run `pnpm run env:generate` after changing a schema. Commit schemas, and keep secrets in ignored env files or your deployment platform.

Import the generated `ENV` accessor in application code. Shared database and auth packages receive configuration or initialized clients from the application. See [Varlock's monorepo guide](https://varlock.dev/guides/monorepos/).

Bun's automatic env loading is disabled in `bunfig.toml`; the framework integration or server bootstrap loads Varlock. Node deployments must include Varlock and its dependencies alongside the app schema.

Run standalone Node/Bun tools that use Varlock from the owning app directory so they load that app's schema and env files. `env:generate` only generates TypeScript files; it does not initialize environment values in a subsequent command.

## Deployment

### Docker Compose

- Target: server
- Config: `docker-compose.yml` (app Dockerfiles live in `apps/*/Dockerfile`)
- Build images: pnpm run docker:build
- Start: pnpm run docker:up
- Logs: pnpm run docker:logs
- Stop: pnpm run docker:down

Environment variables are read from each app's `.env` file (baked into web builds for public variables) and overridden in `docker-compose.yml` for container networking.

For more details, see the guide on [Deploying with Docker Compose](https://www.better-t-stack.dev/docs/guides/docker).

## Git Hooks and Formatting

- Optional native Vite+ hooks: `pnpm run hooks:setup`
- Docs: [Vite+ commit hooks](https://viteplus.dev/guide/commit-hooks)
- Run checks: `pnpm run check`

## Project Structure

```
verai/
├── apps/
│   ├── web/         # Frontend application (React + TanStack Router)
│   ├── native/      # Mobile application (React Native, Expo)
│   ├── server/      # Auth service (Hono)
│   ├── backend/     # Domain API (FastAPI)
│   └── storybook/   # Component workshop for packages/ui (Storybook)
├── packages/
│   ├── ui/          # Shared shadcn/ui components and styles
│   ├── auth/        # Authentication configuration & logic
│   └── db/          # Database schema & queries
```

## Available Scripts

- `pnpm run dev`: Start web, server, backend and Storybook in development mode
- `pnpm run build`: Build all applications
- `pnpm run dev:web`: Start only the web application
- `pnpm run storybook`: Start Storybook at http://localhost:6006
- `pnpm run build:storybook`: Build the static Storybook
- `pnpm run test:storybook`: Run every story as a browser test with accessibility checks
- Run `pnpm run test:web` for web authentication failures in Chromium.
- Run `pnpm run test:postgres` for isolated PostgreSQL row security checks.
- `pnpm run dev:server`: Start only the server
- `pnpm run check-types`: Check TypeScript types across all apps
- `pnpm run dev:native`: Start the React Native/Expo development server
- `pnpm run db:push`: Push schema changes to database
- `pnpm run db:generate`: Generate SQL migrations for the auth schema
- `pnpm run db:migrate`: Run database migrations
- `pnpm run db:studio`: Open database studio UI
- `pnpm run check`: Run Vite+ format/lint checks and workspace TypeScript checks
- `pnpm run lint`: Run Vite+ lint checks
- `pnpm run format`: Run Vite+ formatting
- `pnpm run staged`: Run Vite+ checks against staged files
- `pnpm run hooks:setup`: Install Vite+ native Git hooks with `vp config`
- `pnpm run docker:build`: Build the Docker Compose images
- `pnpm run docker:up`: Build and start the Docker Compose stack
- `pnpm run docker:logs`: Tail logs from the Docker Compose stack
- `pnpm run docker:down`: Stop the Docker Compose stack

## Better Auth Schema Generation

After changing auth plugins or schema options, run `pnpm run auth:generate` at the root and review the diff. The [generator](scripts/quality/auth-schema.ts) uses the catalog version of the Better Auth CLI and [shared auth settings](packages/auth/src/config.ts) with synthetic values and no database connection. A cold CLI cache needs npm registry access. `pnpm run auth:check` compares the result without overwriting tracked files. When the tables change, run `pnpm run db:generate` and review the migration before applying it.
