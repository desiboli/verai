---
paths:
  - "apps/backend/**"
---

# Backend

Rules for the FastAPI backend: package `verai`, running at localhost:8000. This file covers API design, access, validation and error handling, then config, logs, Temporal and AI. The modules and the boundaries between them are in `architecture.md`, tests in `testing.md` and the database in `database.md`. In the design doc, the API contract is §7.10 and access is §7.4.

## API design

- Treat FastAPI's OpenAPI as the contract. The web app's client is generated from it, so whatever the OpenAPI doesn't describe doesn't exist for the frontend.
  - Every route declares its request model, its response model and every status it can answer, with their problem codes in `responses=`.
  - Return a Pydantic response model, never a dict or a SQLAlchemy object, so a new column can't leak into the contract.
  - Set `generate_unique_id_function` so the operation id is the route function's name, and the generated client gets names like `listFindings`. Route function names must then be unique across all modules.
- Routes are tenant-explicit: `/api/v1/orgs/{org_id}/...`. Put a resource that belongs to a project under that project, and nest no deeper: `/api/v1/orgs/{org_id}/projects/{project_id}/findings/{finding_id}`. Filter with query parameters instead, such as `findings?review_run_id=...`. The service loads a record by every id in the path, so a finding from another project answers 404.
- Name paths and fields with the domain names from `coding-standards.md`. Paths are plural and kebab-case (`change-orders`, `review-runs`), and JSON fields are snake_case, as in the models.
- Record business history by appending, never by editing. A decision is `POST .../findings/{finding_id}/decisions`, never a PATCH of the finding's status, because current state is derived from the events (design doc 5.3). The same goes for corrections, confirmed terms, claims and settlements.
- Long operations answer `202 Accepted` with a status resource, and its URL in `Location`. The web app polls it, since the MVP has no realtime channels. For example, `POST .../review-runs` starts a review run, and `GET .../review-runs/{review_run_id}` reports its progress.
- Create and start calls take an `Idempotency-Key` header, scoped to the organization and the user.
  - The same key with the same body returns the first response and starts nothing new.
  - The same key with a different body answers 422 `idempotency_key_reused`.
  - While the first request is still running, a repeat answers 409 `request_in_progress`.
- Page every list with a cursor. The request takes `cursor` and a capped `limit`, and the response returns `next_cursor`. Lists and search include only the projects the user has access to.
- Keep values exact on the wire:
  - Money is a decimal string with its currency, `{"amount": "157.50", "currency": "SEK"}`, never a JSON number, which passes through a float.
  - An amount that could not be calculated is `null`, never `0` (design doc 6.3).
  - A date without a time, such as a due date, is a `date`. Timestamps are ISO 8601 in UTC.
  - Statuses are string enums in the schema, so the generated client gets a union type.
- Send data and codes, never UI text. The web app writes the Swedish text. A calculation trail goes out as a structure whose leaves point to evidence, not as the string `(650 − 605) × 3,5 h = 157,50 kr`.
- Never hide uncertainty in a response. This guards the product rules in `AGENTS.md`.
  - A review run returns every check result, including not reviewed and not applicable, so the web app can show what was checked.
  - An extracted value always comes with its confidence and its flags.
  - An amount from an AI-assisted check is marked as to be verified, and is never summed with amounts from deterministic checks (design doc 6.3).

## Access

- Check membership of `{org_id}` on every request, in a FastAPI dependency, never by hand in the route.
- Each action declares its lowest project role: `reader`, `reviewer` or `project_admin`. Owners and admins of the organization reach every project. Project access lives in the `project_access` table in `app`, not in Better Auth.
- Answer 404, never 403, when the user has no access: another organization's ids, a project the user can't access, or a document in one. The body is the same as for an id that doesn't exist, so it never reveals that the record exists.
- Answer 403 only to a member who can see the record but whose role can't do the action, such as a reader who records a decision.
- Sensitive actions need a sign-in from the last 5 minutes, read from `auth_time` in the JWT. They are deleting, downloading all of a project's documents, exporting, and changing project access or memberships. An older sign-in answers 401 `reauth_required`, and the web app asks the user to sign in again.
- Issue a presigned download URL (60–120 s) only after the access check, and record the download in the audit log. Exports and deletions go in the audit log as well.

## Validation

- Validate everything that enters at the edge with Pydantic: body, path, query and headers.
  - Request models set `extra="forbid"`, so an unknown field fails instead of being ignored.
  - Domain ids are `UUID` and statuses are enums. Better Auth ids, such as `org_id`, are strings. Free text has a maximum length.
  - Money arrives as a decimal string with its currency. Reject a JSON number rather than parse it through a float.
- Pydantic checks the form of the input, and the module checks the business rules. The `api` layer only parses the input and passes it on (`architecture.md`). For example, the `outcomes` module rejects a dismissal without a reason, with its own problem code.
- Check every upload before any processing:
  - enforce the size and page limits
  - detect the type from the content, never from the file name or `Content-Type`
  - scan it for viruses
  - rate-limit uploads
- Never echo a submitted value back, in the response or in the logs, since it can hold personal data. Drop Pydantic's `input` and `ctx` from validation errors.

## Error handling

- Every error answer is problem details (RFC 9457), sent as `application/problem+json`, with two extension members:
  - `code`: a stable snake_case code. The web app switches on it, never on `title`, `detail` or the status alone, and maps it to Swedish text.
  - `request_id`, so support can find the request in the logs.
- Override FastAPI's handlers for `RequestValidationError` and Starlette's `HTTPException`, so framework errors such as an unknown route are problem details too. A 422 lists its field errors in `errors`, each with a JSON `pointer` and a `code`, as in RFC 9457's example.
- Domain modules raise domain errors, never `HTTPException`, since they know nothing about HTTP. `core` defines the kinds of error: not found, forbidden, conflict and broken rule. Each module subclasses them with its own codes, and one handler in `api` maps each kind to a status.
- Use these statuses:
  - 401 `unauthenticated`: the JWT is missing, invalid or expired. Or `reauth_required`, as above.
  - 403 `forbidden`: the user's role can't do the action.
  - 404 `not_found`: the record doesn't exist, or the user has no access to it.
  - 409: the request conflicts with the record's current state, with a code that names the conflict.
  - 422: invalid input, as `validation_failed`, or a broken business rule, with the module's code.
  - 429 `rate_limited`, with `Retry-After`.
  - 500 `internal_error`.
- Never put a stack trace, SQL, a file path, document text or personal data in an error. A 500 carries only `internal_error` and the `request_id`, and the full exception is logged with its ids.
- Never use an error for a review outcome. An error means the request failed. A review that finds deviations, or a check that could not run, is a successful answer with check results. Technical error is one of the six check results, not a 500.
- A long operation that fails says so in its status resource, as `failed` with a problem object of the same shape. The `GET` itself still answers 200.
- Never rename a code or change its meaning once the web app uses it. Add a new code instead.

## Config, logs, Temporal and AI

- Config uses pydantic-settings. Logs are structlog JSON with `trace_id`, `request_id`, `org_id` and record ids. Log a 5xx as an error with its stack trace, and a 4xx at info level without the request body.
- Temporal: workflows only orchestrate and are deterministic. All I/O happens in activities. Payloads carry ids, never content, and no workflow waits for a human.
- The AI adapters call Vertex AI's EU endpoint, never the global one. The port rule is in `architecture.md`.

## Before and after you add an endpoint

- Before: read the design doc section for its concept, and follow the routes that already exist in `src/verai/api/`.
- After:
  - the isolation tests in `testing.md` pass for it
  - its models, statuses and problem codes show in http://localhost:8000/openapi.json
  - `pnpm run check:backend` passes from the repo root
