# Verify a change in Verai

The [feature map](feature-map.json) describes each behavior. The [suite registry](feature-suites.json) assigns test files to features. Only the [verification code](../scripts/quality/factory-checks.ts) selects executables, projects and options.

## Choose the workflow

Run `pnpm run factory:plan` with the [applicable labels](../CLAUDE.md#coordinating-work). The plan interprets labels. The coordinator checks the actual diff against the criteria below before starting and again before handoff. Raise the level as soon as the scope changes.

| Level      | Scope                                                                                                                                                                                                     | Local work                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `simple`   | Spelling, explanatory prose, reference links and descriptive package metadata only                                                                                                                        | The coordinator checks changed facts, links, formatting and affected commands, runs focused checks and reviews the diff. No mandatory handoff. |
| `normal`   | Default for behavior changes, bug fixes, components, new test registrations and refactors                                                                                                                 | Run focused tests and full local quality. Use the applicable specialists and an independent reviewer.                                          |
| `critical` | Auth, permissions, secrets, customer data, uploads, external input, AI, database, migrations, API contracts, logging, audit log, integrations, dependencies, agent policy, hooks, verification code or CI | Run all normal checks and the applicable domain checks. Include an independent security reviewer.                                              |

Use `simple` alone. Adding a work label such as `frontend` raises the minimum to normal. The labels `api`, `auth`, `migration`, `database`, `ai`, `dependency` and `security` select critical even alongside a lower label. Add `security` when critical work has no label of its own, such as an upload check labeled `backend` or document text shown by a `frontend` change. Rules, skills, other agent instructions, this guide and the definitions of ready and done are agent policy, never `simple`. Use test-first for changed behavior and characterization tests for refactors. Every merge needs the full CI gate. Risk levels never grant permission to publish, migrate or change access.

## Run a check

| Command from the repository root                  | Evidence and limits                                                                                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run factory:verify list`                    | Read the entire map including unsupported product paths.                                                                                                 |
| `pnpm run factory:verify show button`             | Inspect one entry, the counterexample and earlier corrections.                                                                                           |
| `pnpm run factory:verify run backend-health`      | Exercise FastAPI in process. Verify liveness and the failure response when the synthetic database cannot be reached.                                     |
| `pnpm run factory:verify run auth-readiness`      | Run the Hono readiness tests including sanitized logs.                                                                                                   |
| `pnpm run factory:verify run web-auth`            | Verify error handling for sign-in, sign-up and sign-out in Chromium with synthetic responses.                                                            |
| `pnpm run factory:verify run example-panel`       | Check the example's amounts, then its layout, reading order and corners in Chromium on synthetic data. Compare the UI with Figma.                        |
| `pnpm run factory:verify run button`              | Run the Button stories and interaction tests in Chromium. A reviewer still compares the UI with Figma.                                                   |
| `pnpm run factory:verify run sign-in-button`      | Run the SignInButton stories and interaction tests in Chromium. Compare the UI with Figma. Signing in with a provider is not covered.                    |
| `pnpm run factory:verify run input-field`         | Run the Input stories, the interaction and validity tests, including Chromium's accessibility tree, and the InputGroup guard. Compare the UI with Figma. |
| `pnpm run factory:verify run typography`          | Run the heading size stories and check Figma's line breaks on screen 1.1. The cn unit test runs in test:unit. Compare the UI with Figma.                 |
| `pnpm run factory:verify run logo`                | Run the Logo stories on both surfaces and inside a link. Compare the UI with Figma.                                                                      |
| `pnpm run factory:verify run factory`             | Check the catalog, comments, workspace dependencies and runtime rules.                                                                                   |
| `pnpm run factory:verify rehearse invoice-review` | Compare a synthetic response with the three source cells and check two failure outcomes.                                                                 |
| `pnpm run factory:verify run invoice-review`      | Exit unsuccessfully with `unavailable` until the product can perform the review.                                                                         |

Keep the JSON result with the criterion, command and revision. If a driver fails, run the focused test listed in the entry's sources to diagnose it locally. Restrict shared evidence to synthetic data. Missing, skipped and blocked checks leave the criterion open.

## Invoice rehearsal

The [synthetic response](../tests/fixtures/invoice-review.json) describes a finding for one hour-based charge and two separate outcomes for a missing and an unreadable time report. The [rehearsal](../scripts/quality/rehearse-invoice.ts) holds the independent source cells in Swedish decimal notation. It checks the charged and agreed rates, time, exact amount, currency and role of each cell. It rejects either incomplete outcome if it claims a pass or reports an amount.

The arithmetic uses integer hundredths for this single example, which requires no rounding. This fixture provides no business rounding policy. It cannot verify extraction, agreement confirmation, the review engine, document highlighting or access control. When the review module exists, add a separate driver against its public interface and keep the negative examples.

## Keep the map current

1. Choose a stable ID for each independently verifiable feature. Add or revise its [entry](feature-map.json) alongside the implementation. Include how to reach it, the user actions, expected state, a plausible failure, evidence limits and implementation and test paths. Link the ID in the spec and PR.
2. Add a matching `id`, `coverage` and nonempty `tests` array to [feature-suites.json](feature-suites.json). Include every test in the map entry's `sources`. Use existing regular files and repository-relative paths. For a component, follow the `button` entry. The frontend plan discovers it automatically.
3. Run `pnpm run factory:check`, inspect `pnpm run factory:verify show <id>`, then run `pnpm run factory:verify run <id>`. Verify every listed file and project in the evidence. Run the full local gate for normal and critical work.

| Coverage    | Accepted files                                                                       |
| ----------- | ------------------------------------------------------------------------------------ |
| `component` | A Storybook story in `apps/storybook/src` and any associated interaction tests       |
| `browser`   | At least one `.browser.tsx` file in `apps/web/src`, optionally with unit tests there |
| `route`     | Unit tests in `apps/server/src`                                                      |
| `unit`      | Unit tests in `tests`, web, server or package source directories                     |

The registry rejects commands, arbitrary options, duplicate entries and mismatched or unlisted tests. The tooling check, backend health check and invoice rehearsal retain fixed drivers. A new runner requires a reviewed change in `scripts/quality/`.

## When Claude asks for review

Ordinary scripts, reference examples and feature descriptions use normal session permissions. Adding a valid suite or extending its test list needs no additional hook approval. Removing a suite, changing its coverage or dropping a test asks for review. Review the registry diff for lost coverage in every delivery, including edits made outside Claude's file tools.

The hook protects `scripts/quality/`, the [planner](../scripts/factory-plan.ts), the risk policy (this file), project instructions, CI, readiness and completion criteria, environment schemas, tool configuration and `pnpm-workspace.yaml`. It compares package manifests and allows changes to description, keywords, authorship, license, homepage, issue tracker, repository and funding metadata. Scripts, dependencies and other settings require review.

The hook parses JavaScript, TypeScript and Python to distinguish test restrictions and suppression directives from example strings. An ambiguous edit or unavailable parser requires review. It recognizes the restrictions that the full test runners reject, written on `test`, `it`, `describe`, `suite` or `pytest`, including names imported from `pytest`. It doesn't follow renamed or destructured names in TypeScript, a `skip` option or a skip inside a running test. The hook is an early warning: the full test runners reject a run that reports a skipped, unwritten or expected-failure test, and the comment check rejects suppression comments in authored code.

If the review module can't load, deny rules still apply and every other edit asks for review.

## Turn corrections into checks

The coordinator owns each correction through review. When someone corrects the work, identify the smallest failing example and ask what would prevent a repeat.

1. Prefer a design or type that rules out the mistake. Otherwise choose a parser, lint rule or regression test. Use workflow guidance or review for decisions that need judgment.
2. Capture the failure on synthetic data, implement the guard and rerun it. Record the pattern, prevention, layer, feature, guard and regression paths in [corrections.json](corrections.json). Keep one entry per recurring cause. Avoid raw prompts, logs and personal information.
3. Review the entry via `pnpm run factory:verify show <id>`. Look for other occurrences, update the affected feature and have an independent reviewer try the counterexample. Record any follow-up without claiming a guard exists before it runs.

For example, the Button overview can make a simulated state look correct. The interaction project uses real input to measure the states a keyboard or mouse user experiences. The [Button entry](feature-map.json) leads a future developer to that test before editing.

## Automatic checks

| Command                  | What it checks                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run factory:check` | [Catalog integrity](../scripts/quality/factory-catalog.ts), [comments](../scripts/quality/check-comments.ts), [workspace dependencies](../scripts/quality/check-workspaces.ts) and [runtime code](../scripts/quality/runtime-rules.ts). |
| `pnpm run check`         | Runs the factory checks and workspace type checks first. The web build generates the router types before [Vite+](../vite.config.ts) checks formatting and runs type-aware lint with warnings treated as failures.                       |
| `pnpm run auth:check`    | Regenerates Better Auth tables in a temporary directory with synthetic settings. A mismatch fails without modifying the checkout.                                                                                                       |
| `pnpm run quality`       | Includes all of the above plus [complete test suites](testing-strategy.md), Python checks, disposable PostgreSQL and builds.                                                                                                            |

Use the public package exports for allowed dependencies. The workspace checker inspects package manifests and resolves static imports, re-exports, literal dynamic imports and aliases. The runtime checker flags direct environment access, common persistent storage APIs, HTML writes and hardcoded colors or arbitrary spacing in component styles. Derived colors based on theme variables are allowed. Review dynamically constructed paths, computed styles, indirect data flow and the meaning of domain names separately.

`pnpm run format` sorts imports within existing groups and orders Tailwind classes in web, UI and Storybook TSX. Review any class conflicts and side-effect imports. The formatter leaves generated output to its owning generator. The size and complexity guidelines stay advisory.

The backend supplements import-linter with [Python syntax checks](../apps/backend/tests/test_module_boundaries.py). Domain modules use each other’s public `api.py`. Storage and model SDK imports belong in `documents.adapters` and `ai.adapters`. The document engine must remain free of I/O. Review indirect calls and actual table ownership separately.

## Code comments

Use names and tests to describe behavior. Put decisions in an ADR and maintenance details in [engineering notes](engineering-notes.md). `pnpm run factory:check` scans tracked files and untracked files that Git would include. It parses JavaScript and TypeScript (including JSX and TSX), tokenizes Python, and checks CSS and shell scripts while respecting quoted strings. The CSS and shell checks cover the syntax currently used here. Inspect more complex constructs like shell here-documents manually. Inline suppressions, JSDoc, JSX comments and commented-out code fail. There is no grandfathered list.

Interpreter lines, Python runtime docstrings, tool configuration and generated code have distinct semantics. Keep required metadata. Never use a docstring or a suppression to explain away a workaround. Keep shell code comment-free apart from its interpreter line.
