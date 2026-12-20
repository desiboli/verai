# Architecture

A summary of sections 6–9 and 11–12 of the design doc "Verai – designdokument" (revision 2026-12-16): https://linear.app/verai/document/verai-designdokument-354495db1d3c. When this file and the design doc disagree, the design doc wins. Section numbers (§) refer to the design doc.

Decisions marked **[proposal]** in the design doc are the architect's, not yet confirmed by the product owner. **[recommendation]** means the product owner still decides (§12).

## Status

The repo is a Better-T-Stack scaffold that predates the design doc. What exists today:

- a FastAPI app with `/health`
- a Hono server that mounts Better Auth
- a React web app with sign-in
- a Storybook workspace for the shared components, starting with the Button from Figma
- Drizzle for the auth tables

Not added yet: Temporal, Alembic, the domain modules, the generated API client, object storage, the document engine and the AI port.

## Overview (§7.1)

```
Browser: React + TypeScript + PDF.js
   │ /auth/* (cookie)                 │ /api/v1/* (Bearer JWT, short-lived)
   ▼                                  ▼
auth (Hono + Better Auth)        api (FastAPI, modular monolith)
users, sessions, orgs,           owns the business domain
memberships, invitations              │ starts and queries workflows
   │          ▲ JWKS                  ▼
   ▼          └────────────────  Temporal Cloud ── task queues ── workers (same Python codebase)
Neon Postgres (Frankfurt)                                          worker-core, worker-documents, worker-ai
  schema auth: auth service                                              │
  schema app: api (Alembic)          object storage (GCS, Frankfurt) ◄───┤
                                     Claude via Vertex AI (EU)       ◄───┘
```

## Components (§7.2)

| Component        | Responsible for                                                                                                                                       | Must not                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| frontend         | Screens, document viewer with highlights, sign-in through the Better Auth client, generated API client                                                | Hold business rules the server does not also enforce |
| auth             | Users, sessions, organizations, memberships, invitations, Microsoft and email one-time-code sign-in, 2FA. Issues short-lived JWTs and publishes JWKS. | Contain or know about the business domain            |
| api              | The whole business domain, authorization, the API contract, starting workflows, the audit log                                                         | Handle passwords or sessions                         |
| worker-core      | Workflows and light activities (database, storage, deterministic checks, export)                                                                      | Run Docling or a language model                      |
| worker-documents | The document engine (Docling, RapidOCR, orientation, geometry)                                                                                        | Call language models or the internet                 |
| worker-ai        | Language-model calls through the AI port, with concurrency limits and cost control                                                                    | Write domain state without validation                |

The api and the three worker roles are one Python codebase, deployed as four container roles. Docling and its model files are only in the documents worker image.

## Repo mapping

The design doc (§7.3) names the folders `backend/`, `auth/` and `frontend/`. In this repo they are `apps/backend`, `apps/server` and `apps/web`. The design doc's `evals/`, `infra/` and `justfile` don't exist yet. `apps/native` is not part of the design doc.

| Path              | What                                       | Design doc name  | Dev URL        |
| ----------------- | ------------------------------------------ | ---------------- | -------------- |
| `apps/web`        | React 19, TanStack Router, Tailwind v4     | frontend         | localhost:3001 |
| `apps/storybook`  | Storybook for `packages/ui`, not deployed  | -                | localhost:6006 |
| `apps/server`     | Hono on Bun, Better Auth                   | auth             | localhost:3000 |
| `apps/backend`    | FastAPI, Python 3.12, package `verai`      | backend (api)    | localhost:8000 |
| `apps/native`     | Expo and React Native scaffold             | not in MVP scope | Metro on 8081  |
| `packages/db`     | Drizzle schema and migrations for `auth`   | -                | -              |
| `packages/auth`   | Better Auth setup (`createAuth`)           | -                | -              |
| `packages/ui`     | shadcn/ui components and tokens (web only) | -                | -              |
| `packages/config` | Shared `tsconfig.base.json`                | -                | -              |

Planned Python modules under `apps/backend/src/verai/`:

| Module       | Holds                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `core`       | config, database, tenant context, logging, telemetry, errors, ids, money (`Decimal`)                       |
| `identity`   | JWT verification, principal, membership lookup                                                             |
| `projects`   | projects, counterparties, business relations                                                               |
| `agreements` | agreements, versions, terms profile, compensation parts, term types (registry), payment plans, ÄTA, policy |
| `ledger`     | allocation (hänförning), settlement position (avräkning), opening position                                 |
| `refdata`    | reference data: index series, holidays, VAT                                                                |
| `documents`  | files, storage port (GCS, S3), processing runs, elements                                                   |
| `docengine`  | Docling adapter, orientation, geometry, normalization. Pure code: no database, no network.                 |
| `extraction` | classification, splitting, structuring, corrections                                                        |
| `review`     | check registry, applicability, calculations with traces, runs, findings, evidence, fingerprints            |
| `outcomes`   | decisions, claims, settlements, links, review memory                                                       |
| `ai`         | model port, adapters, prompts, provenance, cost                                                            |
| `reporting`  | PDF and Excel summaries                                                                                    |
| `audit`      | audit log                                                                                                  |
| `api`        | the FastAPI app and one router per module                                                                  |
| `workflows`  | Temporal workflows, activities, worker startup                                                             |

The design proposes these module boundaries. The [import-linter contracts](../apps/backend/pyproject.toml) check layers and cycles. Reviewers still check public interfaces, table access and where the business rules live.

- A module uses other modules only through their public interface (`<module>/api.py`), never their tables.
- `docengine` and `ai` don't depend on domain modules.
- `api` and `workflows` are thin layers over module services.

## Identity and access (§7.4)

- **Ownership:** Better Auth owns users, sessions, organizations, memberships and invitations, in schema `auth`. FastAPI owns everything else. Business logic is never duplicated between the services.
- **[proposal] JWT + JWKS:**
  - The browser signs in at `/auth/*` with an httpOnly cookie, on the same origin with no CORS.
  - For API calls, the frontend fetches a short-lived JWT (5–15 min) from Better Auth's JWT plugin and sends it as `Authorization: Bearer`.
  - FastAPI verifies the signature, `iss`, `aud` and `exp` locally against a cached JWKS, refetching it on an unknown `kid`.
- **[proposal] Membership view:** the auth migrations publish a stable read-only view, for example `auth.membership_v1(user_id, organization_id, role)`.
  - FastAPI reads it per request with a cache under 60 s, so a removed membership stops working within seconds.
  - The view is the contract, not Better Auth's internal tables.
- **Tenant in the URL:** `/api/v1/orgs/{org_id}/...`, and every request checks membership in `{org_id}`.
- **[proposal] Project access:** the `project_access(organization_id, project_id, user_id, role)` table, with the roles `reader`, `reviewer` and `project_admin`. It is domain data in FastAPI.
  - Owners and admins see all projects.
  - Lists and search are filtered to accessible projects.
  - No access gives 404, not 403.
- **[proposal] Fresh sign-in:** deleting, downloading all of a project's documents, exporting and changing access need a sign-in from the last 5 minutes (`auth_time` in the JWT). Otherwise the answer is `reauth_required`.
- **Sign-in in the MVP:**
  - self-registration, where the person who signs up becomes the owner of a new organization
  - invitations
  - Microsoft (`common`)
  - Google
  - **[proposal]** an email one-time code
  - no passwords
  - **[proposal]** 2FA offered in settings for email accounts
- **Guests (later):** suppliers get a hashed, scoped, expiring access token owned by the domain, not a Better Auth user.

## Multi-tenancy (§7.5)

1. Every tenant row has `organization_id NOT NULL`, and foreign keys within tenant data are composite: `(organization_id, id)`.
2. RLS is on for every tenant table, with `organization_id = current_setting('app.org_id')`. The app role has no `BYPASSRLS`. Each transaction sets `SET LOCAL app.org_id`, which works with Neon's pooler in transaction mode. Migrations run with a separate role.
3. Database sessions require a tenant context in their type.
4. Object keys are `{org_id}/{document_id}/...`. There are no public buckets. Downloads use presigned URLs (60–120 s), issued after authorization.
5. Temporal workflow ids carry the org id, never names or content. Payloads hold only ids and are encrypted.
6. Logs and traces carry ids, never document content or personal names.
7. An isolation test suite calls every endpoint:
   - with another organization's ids, expecting 404
   - as a member without project access, expecting 404
   - as a reader on writes, expecting 403

## Data and storage (§7.9)

- **Database:** Neon Postgres in AWS Frankfurt (`aws-eu-central-1`), with a separate Neon project per environment. Branches are for previews and migration tests. Scale-to-zero is off in production.
- **Roles:** `auth_svc`, `app_svc` (no `BYPASSRLS`, read access to the membership view), `migrator`, and read roles for support.
- **ORM:** SQLAlchemy 2 and Alembic on standard Postgres, with no Neon-specific features.
- **Ids:** UUIDv7 for domain records. Better Auth ids are stored as text in `app`, with no foreign key across the schema boundary.
- **Money:**
  - `numeric` with a currency, and all calculation in `Decimal`
  - rounding rules (öresutjämning) are documented and tested
  - index ratios use the precision the contract states
- **Terms:** typed JSONB documents (type + schema version) in one shared table. A new term type needs no migration. Payment plans, ÄTA, allocations and the settlement position get their own tables. The settlement position is always recomputed from its sources, never edited by hand.
- **Migrations:** expand–contract, run as a separate step before new code.
- **[proposal] Object storage:** GCS in `europe-west3` behind a storage port, with a GCS adapter (Workload Identity, no keys) and an S3 adapter (MinIO locally).
  - Originals are immutable and addressed by sha256.
  - Versioning is on.
  - The app role can't delete.
- **Retention:** set per organization. **[proposal]** 1, 3 or 7 years, defaulting to 7. Deletion goes through the `DeleteData` workflow.
- **Search:** Postgres full text. If vector search is needed, pgvector in the same database.

## Background processing: Temporal (§7.6)

**Queues:**

| Queue             | Worker           | Runs                                                          |
| ----------------- | ---------------- | ------------------------------------------------------------- |
| `verai-core`      | worker-core      | workflows, database and storage, deterministic checks, export |
| `verai-documents` | worker-documents | Docling reads                                                 |
| `verai-ai`        | worker-ai        | language-model calls                                          |

**Workflows in the MVP:** `IngestDocument`, `ProcessAgreement`, `AllocateCharges`, `RunReview`, `GenerateReport`, `DeleteData` and `Reconcile` (scheduled). Each workflow id is deterministic, for example `{org}:review:{review_run_id}`.

**Rules:**

1. Workflows orchestrate, and activities do the work. Workflows are deterministic and hold no business rules.
2. No sensitive content goes into Temporal. Inputs and outputs are ids and short statuses, and payloads are also encrypted (AES-GCM, key in Cloud KMS).
3. Everything is idempotent. Workflow ids are deterministic, activities upsert on `(run, step, key)`, and APIs that start work take an `Idempotency-Key`.
4. The domain is the source of truth for business status, and Temporal for execution. If a start fails, `Reconcile` restarts it.
5. No workflow waits for a human. Confirmations and decisions are ordinary API calls.
6. Long activities send heartbeats.
7. Deploys use Worker Versioning, and workflows stay pinned to their version.
8. Tests use Temporal's test environment and replay of saved histories.

## Review engine (§6)

Pipeline:

1. intake
2. read (document engine)
3. understand (classification and splitting)
4. structure
5. validate
6. agreement (terms profile, confirmed by the user)
7. allocation
8. settlement position
9. review (applicability, then deterministic and AI-assisted checks)
10. result

A check's outcome is one of:

- _Godkänd_ (passed)
- _Fynd_ (finding)
- _Ej granskad – underlag saknas_ (not reviewed: data missing)
- _Ej granskad – kunde inte tolkas säkert_ (not reviewed: could not be read reliably)
- _Ej tillämplig_ (not applicable)
- _Tekniskt fel_ (technical error)

**[proposal]** Three registries let new terms and checks be added without architectural change:

1. **Term types:** a versioned Pydantic schema, an extraction task, validation rules and an optional UI view.
2. **Calculations:** pure, deterministic code per pricing form, which returns an expected amount and a calculation trace whose leaves point to evidence.
3. **Checks:** each declares an id, a version, the term types and records it needs, and whether it is deterministic or AI-assisted. A check is a pure function over the review run's snapshot. It is activated in production only after it passes its evaluation gate.

## AI (§7.8)

- **[proposal]** Domain code talks only to the `ai.LanguageModel` port (for example `extract_structured(task, input, schema)`). Adapters use Pydantic AI.
- Pydantic AI's `TemporalDurability` is not used in the MVP, because it would put document content into Temporal history.
- Every call records the provider, model, region, prompt version, schema version, input hash, tokens, latency and cost.
- Defenses against instructions hidden in documents:
  - documents are sent as delimited data
  - project rules are sent separately, and only once confirmed
  - only structured output is accepted
  - the model has no tools with side effects
  - every claim is validated against the evidence
- Personal names in time rows are replaced with pseudonyms when the task doesn't need them.
- The first candidate is Claude via Vertex AI in the `eu` multi-region (`aiplatform.eu.rep.googleapis.com`), with Workload Identity. Never the global endpoint, and never `claude.googleapis.com`.

## API contract (§7.10)

- FastAPI's OpenAPI is the contract, under `/api/v1/orgs/{org_id}/...`. Long operations return `202` with a status resource.
- The TypeScript types and client are generated, and CI fails on drift.
- Errors use RFC 9457 problem details with stable codes.
- Create and start calls take an `Idempotency-Key`.
- Status uses polling in the MVP.
- The auth service's API is Better Auth's own, and is not part of the generated contract.

## Observability and security (§7.12–7.13)

- **Observability:** OpenTelemetry across frontend, auth, api and workers. Logs are structured JSON (structlog) with `trace_id`, `request_id`, `org_id` and record ids, and never document content or personal data.
- **Web:** TLS, HSTS, strict CSP, and cookies that are `httpOnly`, `Secure` and `SameSite=Lax`.
- **Uploads:**
  - size and page limits
  - type detected from content
  - virus scan before processing
- **Document workers:**
  - run as non-root, with a read-only filesystem
  - only egress to the database, storage and Temporal
- **Secrets:** stored in Secret Manager. Services reach Google services with Workload Identity, with no keys.
- **Customer data:** real customer data never goes into development or staging.

## Deliberately not doing (§11)

- microservices
- Kubernetes or a service mesh
- multiple regions
- event sourcing everywhere
- a database per customer
- a separate vector database
- GraphQL
- a customer rule language or rule engine
- a general ledger
- a table per term type
- our own job engine
- our own authentication
- realtime channels in the MVP

## Open decisions (§12)

| #    | Decision                        | Recommendation in the design doc                                                 |
| ---- | ------------------------------- | -------------------------------------------------------------------------------- |
| 12.1 | Hosting platform                | Google Cloud, Frankfurt (`europe-west3`)                                         |
| 12.2 | AI provider                     | Claude via Vertex AI in the `eu` region; the evaluations choose the model        |
| 12.3 | Pilot with NCC                  | A real project with a contract and at least three months of supporting documents |
| 12.4 | Email provider                  | A provider that processes data in the EU                                         |
| 12.5 | Limits for self-registered orgs | A cap per organization until there is a pricing model                            |
