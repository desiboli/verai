# Coding standards

These apply to all code in the repo: naming, readability, responsibility and complexity first, then what is specific to each language, and last the reference implementations to copy.

## Naming

- Code and identifiers are in English. UI text is in Swedish.
- Give each domain concept one English name, and use it everywhere: Python, TypeScript, tables, API paths and tests. Never use a synonym, such as issue or deviation for a finding. The names come from the design doc's domain model (§5) and glossary (appendix A). When a concept is missing, choose a name, add it here and use only that one.
  - `projects`: organization (organisation), project (projekt), counterparty (motpart), business relationship (affärsrelation), direction (riktning): inbound or outbound, project access (projektåtkomst)
  - `agreements`: agreement (avtal), framework agreement (ramavtal), agreement version (avtalsversion), terms profile (villkorsprofil), term (villkor), term type (villkorstyp), compensation part (ersättningsdel), compensation form (ersättningsform): fixed price, cost-plus or unit price, payment schedule (betalningsplan), payment item (betalningspost), change order (ÄTA), review policy (granskningspolicy), project rule (projektregel)
  - `ledger` and `refdata`: attribution (hänförning), reconciliation (avräkning), opening position (ingående ställning), reference data (referensdata), index series (indexserie)
  - `documents` and `extraction`: document (dokument), processing run (bearbetningskörning), element (element), document part (deldokument), submission (underlag), invoice (faktura), invoice line (fakturarad), voucher (verifikat), time entry (tidrad), extracted value (utvunnet värde), correction (rättelse)
  - `review`: review run (granskningskörning), check (kontroll), check result (kontrollutfall), finding (fynd), evidence (bevis), fingerprint (fingeravtryck), severity (allvarlighet), certainty (säkerhet)
  - `outcomes`: decision (beslut), claim (anspråk), settlement (reglering), link (koppling)
- Keep certainty and confidence apart. Certainty (säkerhet) belongs to a finding, and confidence (konfidens) to a value that was read from a document. Neither is ever called security.
- Name a thing for what it means, not for its type or how it is stored. `data`, `info`, `item`, `result`, `obj`, `manager`, `helper` and `handle` say nothing: `findings_without_evidence` beats `filtered_data`.
- Say whose value it is. Evidence has roles such as charged value and agreed value, so write `charged_hourly_rate` and `agreed_hourly_rate`, never `rate` and `rate2`. Put the unit in the name when the type doesn't carry it: `hours`, `timeout_ms`.
- Let the form of a name show what it is:
  - booleans ask a yes-or-no question: `is_confirmed`, `has_evidence`, `can_write`
  - functions start with a verb: `parse_amount`, `attach_evidence`
  - events are in the past tense, because history is only ever appended to: `FindingDismissed`, `TermConfirmed`
- Write words out. Abbreviations that everyone knows are fine: `id`, `org`, `url`, `api`, `vat`, `ocr`, `pdf`.

## Readability

- Write for the next reader. Someone checking a finding must be able to follow the code from the evidence to the amount. Plain code beats clever code.
- Return early. Handle errors and edge cases first, and keep the main path unindented.
- Name every threshold and magic number: `MIN_OCR_CONFIDENCE`, not `0.85` inside a condition. Thresholds are set through evaluation, so each one lives in one named place.
- Model a status as an enum or a union of string literals, never a free string or a pair of booleans. A check result is one of six values: passed, finding, not reviewed because data is missing, not reviewed because it could not be read reliably, not applicable, and technical error. The type alone then stops "not reviewed" from passing as "passed".
- Keep authored code and tests free of comments, including inline suppressions and TODOs. Express intent through names, types and observable tests. Keep work items in Linear, implementation rationale in [engineering notes](../../docs/engineering-notes.md) and significant decisions in ADRs. Link the design section there.
- Run `pnpm run factory:check`. The [comment policy](../../docs/factory.md#code-comments) covers generated code and required metadata. Never hide a workaround in a string or docstring.

## Responsibility

- Give each function one job and each module one concept. If a name needs "and" to be honest, split it.
- Keep business logic in plain modules, with no framework, UI or database-client imports.
- Separate deciding from doing. Compute in pure functions, and keep I/O (database, storage, model calls, HTTP) at the edges. A check takes its inputs (extracted values, confirmed terms, reference data) and returns its result. It never loads data, writes to the database or calls a model, so it is easy to test and a review run can be reproduced.
- Calculate each amount in one place. That function returns the amount together with its calculation trail, such as `(650 − 605) × 3,5 h = 157,50 kr`, and no other code calculates it again. The frontend only shows it.
- Keep reads and writes apart. A function either answers a question or changes state, and its name says which: `get_`, `find_` and `is_` never write.

## Complexity

- Build what the current issue needs. Add an abstraction, option or extension point when a second real use appears, not for one you guess at. Three similar lines are cheaper than the wrong abstraction.
- Don't build what the design doc rules out in §11, such as a rule engine, a job engine, a general ledger, a table per term type or a service per module.
- Extend through the registries the design names. A new term type or check goes into its registry, never into a new branch of a switch on its type (design doc 6.6).
- Derive state instead of storing a copy of it. A finding's current state comes from its decisions, and the reconciliation from invoices, credits and ordered change orders. Neither is a field that someone can edit (design doc 5.3).
- Keep units small enough to read in one go. These are guides, and no linter enforces them yet:
  - a function fits on one screen, about 40 lines
  - nesting goes at most three levels deep
  - more than four parameters become one typed object
  - a file of more than about 300 lines is a sign to split it
- Add a dependency only when it saves real work. Check the standard library and the packages you already have first.

## Errors, input and generated files

- Validate external input where it enters: zod in TypeScript, pydantic in Python.
- Never swallow errors with an empty `catch {}` or a bare `except: pass`. Handle them, or rethrow them with context.
- Never edit generated files by hand. Regenerate them with the command that owns them:
  - each `src/env.ts`: `pnpm run env:generate` (Varlock)
  - `apps/web/src/routeTree.gen.ts`: TanStack Router, which writes it during dev and build
  - `packages/db/src/schema/auth.ts`: `pnpm run auth:generate` (Better Auth CLI)

## TypeScript

- Name variables and functions in `camelCase`, and components and types in `PascalCase`. File names are `kebab-case`: `user-menu.tsx` exports `UserMenu`.
- Strict mode is on everywhere. The shared base config adds `noUncheckedIndexedAccess` and `verbatimModuleSyntax`, so use `import type` for type-only imports.
- Don't write explicit `any`. Use `unknown` and narrow it, or parse with zod.
- Import other workspace packages as `@verai/<name>`, never through relative paths like `../../packages/db/src`. The `@/` alias points to `src/` in web and server, and to the app root in native.
- Shared dependency versions live in the pnpm `catalog:` in `pnpm-workspace.yaml`.
- Vite+ (`vp`) owns lint and format. Don't add ESLint, Prettier or Biome config.
- `vite` is aliased to `@voidzero-dev/vite-plus-core` on purpose. Leave it.

## Python

- Name functions, variables and modules in `snake_case`, classes in `PascalCase` and constants in `UPPER_SNAKE_CASE`. Tables and columns in the `app` schema are `snake_case`.
- Type every function signature, so pyright can check every call.
- The backend uses Python 3.12, managed with uv. Add a dependency with `uv add <pkg>`, never `pip install`.
- ruff lints and formats, and pyright checks types.

## Reference implementations

Use these examples to see how each kind of feature fits the codebase. Fill in missing references as the code arrives.

- Before you build something, read the reference for its kind, if there is one, and follow its shape: file layout, names, tests and error handling.
- As soon as code you write or review meets all of the following, make it the reference for its kind:
  - it follows this file and the rule file for its area
  - it has tests that you ran in this session, and they pass
  - it is small and complete: one concept, end to end
  - its kind has no reference yet, or it is clearly better than the current one
- Scaffold code is never a reference, because it predates the design doc.
- Replace "none yet" with the file path, the name of the function, class or component, and one sentence on what it shows. Leave out line numbers, which drift. Paste an excerpt only when the pattern fits in about ten lines.
- Add the reference in the same pull request as the code, and say so in your report, so the user can veto it.
- Keep the references true. When linked code moves, update the link. When it stops following the rules, fix it or remove the link. When an example and a rule disagree, the rule wins.
- When a feature fits none of the kinds, add a new kind.

The kinds:

- a factory verification driver: `scripts/factory-checks.ts`, `verifyStorybook` runs a component's `storybookSuites` entry and checks both stories and interaction results before reporting browser evidence
- a check in `review`, with its calculation trail and unit tests: none yet
- a term type in the `agreements` registry: none yet
- an endpoint in `api` that calls a module's `api.py`, with its isolation tests: none yet
- a port with its adapter and the fake that tests use, such as object storage: none yet
- a Temporal workflow with its activities and replay test: none yet
- an Alembic migration, as an expand step: none yet
- a screen in `apps/web` with its loading, empty and error states: none yet
- a component in `packages/ui`: none yet
