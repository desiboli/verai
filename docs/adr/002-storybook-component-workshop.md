# 002 — Build and test shared components in a Storybook workspace

Proposed for review · 2026-12-19 · Workspace dependency approved by the user · Design doc 7.16, `docs/design-system.md` · Supersedes nothing

## Context

`packages/ui` had no place to build a component against its Figma frame, document its props, or test it in a real browser. `docs/testing-strategy.md` listed the component harness as missing. The first Figma component, the Button ("Knapp", node 4:26), needs computed styles, focus and keyboard behaviour checked in a browser.

## Options and decision

- **Stories inside `packages/ui`.** This would add Storybook and test dependencies to a production package. Rejected.
- **A dedicated workspace `apps/storybook` (`@verai/storybook`)** that depends only on `@verai/ui` and `@verai/config`. Chosen, and the user approved the dependency. Stories import components through the package's public exports, so Storybook renders exactly what the web app renders. Unlike the web app, Storybook has no `@verai/ui/*` path alias, so `tsc` and the build both reject a path the package doesn't export.
- **Version.** Storybook 10.6.11, pinned. It supports Vite 8 (the `vite-plus-core` override), React 19, TypeScript 6 and Vitest 5, and its primary story format is CSF 3 (`Meta` and `StoryObj`). Storybook 11.0 was three weeks old, deprecates CSF 3 and lists temporary regressions in source snippets.
- **Tests.** `@storybook/addon-vitest` turns every story into a Vitest browser test in headless Chromium through Playwright 1.66.1: render, play function and axe with `a11y.test: "error"`. It runs Vitest 5.1.2 directly, the version Vite+ bundles, because the addon needs the `vitest` package. The suite and the static build are part of `pnpm run quality`, in line with ADR 001, and CI installs the headless Chromium shell first.
- **States.** `storybook-addon-pseudo-states` forces the component's real `:hover`, `:active` and `:focus-visible` CSS in the overview matrix, for looking at them next to Figma. It rewrites stylesheets only on Storybook's render events, which the Vitest run does not emit. A play function's simulated events never set `:hover` or `:active`, and `:focus-visible` after them depends on the browser's heuristics. So a second Vitest project, `interactions`, renders the composed story and asserts hover, pressed and focus with Playwright's real pointer and keyboard. We did not emit Storybook events by hand to trigger the addon, because that relies on its internals. No production prop exists only for demos.
- **Isolation.** The workspace has no `dev` or `build` script, so `pnpm run dev` and `pnpm run build` leave it out. The restricted-import lint rule covers it, so it cannot import `@verai/auth` or `@verai/db`. Usage telemetry, crash reports and the update check are off (`core.disableTelemetry` plus the `--disable-telemetry` and `--no-version-updates` flags, which hold even if the config fails to load), the onboarding checklist is hidden, and the dev server listens on localhost only with `--exact-port`. The static build writes no `project.json` (`core.disableProjectJson`). Storybook 10 still fetches its "what's new" post from storybook.js.org each time the dev UI loads. The request carries no project data, and no setting stops it, so we accept it for local development.

## Consequences

- Running `pnpm run quality` locally needs the Chromium shell once: `pnpm --filter @verai/storybook exec playwright install --only-shell chromium`. CI downloads it on every run from Playwright's CDN, with `--with-deps`, which adds time to the 20-minute job. The browser revision is fixed by the locked Playwright version, and the job has read-only permissions and no secrets. Measure the time on the first pull request, and consider a Playwright container image pinned by digest if it is slow.
- Storybook carries a second entry point to Vitest next to Vite+. Keep both on the same version when either is updated.
- Moving to Storybook 11 means migrating the stories to CSF 4. Do it in its own pull request with the updated dependency.
- Revisit this decision if the component tests get slow enough to split the CI job, or if the web app gains its own Playwright harness that could host the component checks.
- The static build is for local use and is not deployed. Before the web app or the static Storybook is published, ship the copyright notice and the full OFL-1.1 text for DM Sans and Bricolage Grotesque with the build, and keep the notices for other bundled code such as axe-core (MPL-2.0). Neither build includes the license text today: the font files carry only the copyright notice and a link to the license in their metadata, and the static Storybook has no axe-core notice.
