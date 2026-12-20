# Choosing a test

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

Use the [factory guide](factory.md) to find and run the checks for each affected feature. `pnpm run factory:check` validates the map, correction records and source comment policy during `pnpm run check`. The invoice rehearsal checks the synthetic contract only. Keep the product check open until the review module and viewer are exercised.

From the root run `pnpm run test:unit` for Vitest, or append a file and `-t` with a test name. In `apps/backend` run `uv run pytest tests/test_health.py` for an example. Run `pnpm run quality` from the root for the full local gate. A missing suite, empty collection, skipped check or tool failure cannot prove a criterion.

Today the gate covers the developer workflow, the FastAPI scaffold and the shared components. Each story in `apps/storybook` runs as a Vitest browser test in headless Chromium (`pnpm run test:storybook`): it must render, pass its play function and pass axe. Hover, pressed and keyboard focus are tested with Playwright's real input in `apps/storybook/src/**/*.test.tsx`. Story tests compare computed styles with the values measured in Figma, but they cannot replace looking at the render next to the Figma frame. Playwright flows in the web app, generated-client checks, tenant fixtures, workflow replay and model evaluations still need their respective systems. Add the relevant harness with the first slice that needs it. Record manual checks and gaps separately. A green developer workflow cannot establish invoice accuracy.
