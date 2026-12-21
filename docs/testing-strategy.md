# Choosing a test

Select the [workflow by risk](factory.md#choose-the-workflow) first. Simple edits need focused checks and a diff review. The full local gate applies to normal and critical changes. Every merge requires full CI.

Use the smallest public boundary that can disprove a criterion. Follow the [testing rules](../.claude/rules/testing.md) for data, fakes, isolation and AI evaluation.

| Change                      | First check                                                             | Additional evidence before delivery                                                                                      |
| --------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Pure check or amount        | pytest with exact Decimal inputs, a boundary and a missing input        | Calculation trail, evidence location and every applicable outcome                                                        |
| Endpoint or workflow        | Request or workflow test for the actor and action                       | Two organizations on real Postgres with RLS, denied project and reader write, generated contract or replay as applicable |
| Shared component            | Story play function with roles, Swedish names and the Figma reference   | Rendered comparison with the Figma frame at the same size and state, keyboard and accessibility tree                     |
| Web behavior                | Vitest with observable roles and Swedish names                          | Rendered comparison, keyboard and accessibility tree, core flow in Playwright                                            |
| Prompt, model or extraction | Deterministic validation against scripted replies                       | Synthetic smoke evaluation and the required protected evaluation                                                         |
| Developer tooling           | Exercise the actual command, event or refusal using a temporary fixture | Rerun the whole gate and inspect the resulting diff                                                                      |

## Running checks

Use the [factory guide](factory.md) to find and run the checks for each affected feature. `pnpm run factory:check` validates the map, corrections, source comments, workspace dependencies and runtime restrictions during `pnpm run check`. The invoice rehearsal checks the synthetic contract only. Keep the product check open until the review module and viewer are exercised.

From the root run `pnpm run test:unit` for Vitest, or append a file and `-t` with a test name. In `apps/backend` run `uv run pytest tests/test_health.py` for an example. Run `pnpm run quality` from the root for the full local gate. A missing suite, empty collection, skipped check or tool failure cannot prove a criterion.

The [full-suite runner](../scripts/quality/check-suites.ts) requires every Vitest module to report genuine passes and every configured browser project to contribute tests. A focused test, skip, todo or expected failure blocks the full run. The [pytest hook](../apps/backend/tests/conftest.py) checks for skips, deselection and expected failures under `--require-all`. Keep using the focused commands during development.

- `pnpm run test:web` renders the authentication forms and menu in Chromium with synthetic HTTP responses and a controlled router. It checks returned errors, rejected requests and failed navigation.
- `pnpm run test:storybook` runs the stories, their play functions and axe. The interactions project covers real keyboard and pointer input. Computed styles and Chromium’s accessibility tree complement manual Figma and screen-reader review.
- `pnpm run check:backend` checks the OpenAPI contract and [route inventory](../apps/backend/tests/test_isolation.py). A new tenant operation needs a case with a dedicated test database, concrete URL and separate actors. The authorized operation must succeed. Another organization and a member without project access must both get 404. A reader attempting a write must get 403.
- `pnpm run test:postgres` exercises the row security guard with [disposable tables](../apps/backend/tests/postgres_isolation.py). It tests cross-tenant reads and writes and deliberately broken policies. No product tenant routes exist yet, so the inventory has no product cases.

Generated-client compatibility, complete invoice flows, Temporal replay and model evaluations still require their respective systems. Keep those evidence gaps visible.
