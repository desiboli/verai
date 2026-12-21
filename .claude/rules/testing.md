# Testing

How Verai is tested: test-first, which test goes where, what a test may replace, and where test data comes from. The full strategy is in the design doc, §7.16.

## Test-first

- Work red, green, refactor:
  - write one failing test for the next behavior
  - run it, and check that it fails for the reason you expect: a failed assertion, not an import error or a typo
  - make the smallest change that passes, then refactor while the tests stay green
- A bug fix starts with a test that reproduces the bug.
- For a pure refactor, run characterization tests before and after the change. For documentation or configuration with no behavior change, verify the affected commands, references and configuration. Never manufacture a failing test.
- Test behavior through the public interface: a module's `api.py`, an endpoint, or a component queried by role and text. Don't test private functions or assert on internals.
- Name a test after the behavior it proves, in the domain names from `coding-standards.md`: `test_charged_hourly_rate_above_agreed_rate_gives_finding`.
- Never weaken, skip or delete a test to make a check pass. Never report a test as passing unless you ran it in this session.

## What to test where

- **Unit tests** cover pure code, and most tests belong here: checks, the number parser, geometry, amounts with their calculation trail, fingerprints and status derivation. A check is a pure function, so its tests need no mocks.
- **Integration tests** cover:
  - the API against real Postgres with RLS on
  - Temporal workflows in Temporal's test environment with time skipping, and replay of saved histories against new code
  - `docengine` against the synthetic corpus, marked `@pytest.mark.slow` (register the marker in `pyproject.toml` with the first one)
- **Isolation tests** for every new endpoint and workflow:
  - with another organization's ids, it answers 404
  - for a member without access to the project, it answers 404
  - when a reader attempts a write, it answers 403
- **Contract tests** keep the generated TypeScript client in step with the OpenAPI.
- **Browser tests** (Playwright) cover the core flow, including that highlights stay in place at four zoom levels and four rotations.
- **AI evaluation** is not a test: tests prove that code behaves, and the evaluation measures how well a model does a task. Never assert on a real model's answer in a test.

When you change code that guards a product rule in `AGENTS.md`, add a test that fails if the rule breaks. For example:

- a check without the data it needs ends as not reviewed, never as passed
- an ambiguous number such as "1,000" is flagged, not guessed
- an AI suggestion whose evidence lacks the claimed value is rejected
- an AI result never dismisses a deterministic check result
- instructions written in a document don't change the review
- an amount equals an exact `Decimal` and comes with its calculation trail. Never compare money with a float tolerance.

## Mocking

Replace only what lies outside Verai and is slow, costly or nondeterministic. Verai's own code and its database run for real.

- Never mock the database. A mocked session can't prove that RLS keeps organizations apart. Integration tests connect with the app role, which lacks `BYPASSRLS`.
- Never mock Verai's own modules. A test that needs another module calls its `api.py`. If code is hard to test without mocks, separate the deciding from the doing, as `coding-standards.md` describes. One exception: workflow tests may replace activities, since a workflow only orchestrates and each activity has its own tests.
- Replace an outside service at its port, with a small fake that implements the port. Use `mock.patch` only where there is no port. Assert on the outcome, not on which calls were made.
- **Language model:** tests never call a real model. Fake the `ai.LanguageModel` port with scripted structured answers, and never mock a provider SDK or its HTTP. Real models run only in the evaluation.
- **Object storage:** an in-memory fake in unit tests, and MinIO in integration tests.
- **Auth:** backend tests don't start the auth service. They sign short-lived JWTs with a test key and verify them against a test JWKS. Never add a switch that turns verification off.
- **Time:** pass in a clock or a date rather than reading the current time, and use Temporal's time skipping. Don't sleep in tests.
- **Web:** fake the backend at the network boundary, and type the fake responses with the generated client's types, so a contract change breaks the test. Playwright runs the real apps on synthetic data, with only the language model faked.

## Test data

- All test data is synthetic. Real customer documents never go into fixtures, snapshots, test logs or git: they exist only in production and in the protected evaluation environment. Don't make a fixture by editing a real document.
- Build unit test data in code, with small builders that have valid defaults. Set only the fields the test is about, so the reader sees what matters.
- Document fixtures (PDF, scans, Excel, Word) come from the synthetic corpus generator, which is not built yet. Until it is, use a small synthetic file and name the behavior it covers in the test title.
- Expected values come from the test's inputs or the generator's parameters. Never take them from a language model, and never copy them from what the code under test returns.
- Integration tests create at least two organizations, so a query that ignores the tenant returns too much and fails.
- Each test creates the data it needs and leaves nothing behind. Don't depend on test order or on a shared seed.
- Tests run against a local Postgres or a Neon branch made for them, never a shared database.
- Include the hard cases: Swedish number formats such as "1 234,50", ambiguous numbers, rotated and noisy scans, PDF annotations, and documents whose text tries to steer the review.

## AI evaluation

The `evals/` folder doesn't exist yet. When you work on an AI task, its prompt, its schema or the model choice:

- Each AI task has a versioned prompt, a versioned schema and its own evaluation against an answer key. It measures classification accuracy, exact critical values, evidence that points to the right place, findings per check (precision and recall), cost and latency.
- Each PR runs a quick smoke evaluation on synthetic data. The full evaluation on real data runs nightly in the protected environment.
- A change of model, prompt or Docling version needs the full evaluation to pass.
- A new check or term type ships with evaluation cases. It is activated in production only after it passes its gate. Until then its result is not reviewed, never passed.
- Each evaluation result is labeled with where its data came from: synthetic or real.

## Tools

- Python (`apps/backend`): pytest and pytest-asyncio, with tests in `apps/backend/tests/`. `uv run pytest` exiting with code 5 means no tests were collected, and that is not a pass.
- TypeScript uses Vitest through Vite+. Import from `vite-plus/test` and run `pnpm run test:unit` from the root. Keep behavior tests next to their owner and repo tooling tests in `tests/`. Use `pnpm run test:unit tests/hooks.test.ts` for a focused run.
- Components in `packages/ui` are tested through their stories in `apps/storybook`, so Storybook's dependencies stay out of the package. Each story renders, runs its play function and passes axe as a Vitest browser test in headless Chromium: `pnpm run test:storybook`. Hover, pressed and keyboard states need real input, so they are tested in `apps/storybook/src/**/*.test.tsx` with Playwright, which is why these behavior tests live in Storybook and not next to the component. The root `pnpm run test:unit` excludes `apps/storybook`. This suite runs Vitest directly, at the version Vite+ bundles, because `@storybook/addon-vitest` needs the `vitest` package. Install the browser once with `pnpm --filter @verai/storybook exec playwright install --only-shell chromium`.
- `pnpm run test:web` runs `apps/web/src/**/*.browser.tsx` with Chromium. The authentication failure tests use synthetic requests.
- Register tenant operations in [the isolation cases](../../apps/backend/tests/test_isolation.py). `pnpm run test:postgres` checks the database guard on a temporary local cluster. Run the actual operation with the required actors as well.
- `pnpm run quality` runs the same checks as CI. See `docs/testing-strategy.md` for checks that still need feature-specific infrastructure, including Playwright flows in the web app.
- Follow [verify-verai](../skills/verify-verai/SKILL.md) for the affected feature IDs. Keep the [feature map and corrections](../../docs/factory.md) current. Treat rehearsal, unavailable and failed runs as gaps in product verification.
