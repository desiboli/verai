# Definition of done

A change is done when every item below that applies to it holds. Agents report against this list.

## Behavior

- [ ] It meets the issue's acceptance criteria and matches the relevant section of the design doc.
- [ ] UI matches its frame in the Figma file Verai, in desktop light mode.
- [ ] The product rules in the root `AGENTS.md` still hold:
  - no check is shown as passed without the data it needs
  - every finding has validated evidence
  - uncertain values remain uncertain and amounts come from code, never from a model
  - model suggestions cannot dismiss deterministic results or act on document instructions
  - access stays within the organization and permitted projects
  - payment decisions stay with people

## Tests

- [ ] Each changed behavior has a test that failed for the expected reason before the change and passed afterwards. Record the command and rerun after refactoring. For pure refactors record a green baseline. For documentation verify references and commands.
- [ ] New endpoints have isolation tests:
  - another organization's ids give 404
  - no access to the project gives 404
  - a reader attempting a write gets 403
- [ ] No test was weakened, skipped or deleted to get a check to pass.

## Checks

Record the [risk level](factory.md#choose-the-workflow). For simple changes run focused local checks, review the diff and report which full checks are deferred to CI. For normal and critical changes run `pnpm run quality` at the root on the final revision and confirm every step. Every merge requires the full CI gate.

- [ ] `pnpm run check`, `pnpm run auth:check`, `pnpm run test:unit`, `pnpm run test:web`, `pnpm run test:storybook`, `pnpm run build` and `pnpm run build:storybook` pass.
- [ ] `pnpm run check:backend` passes Ruff formatting and lint, Pyright, import-linter and pytest. The separate `pnpm run test:postgres` passes. An empty suite, a skipped test or an expected failure blocks the full gate.
- [ ] Relevant contract, isolation, replay, browser, accessibility and evaluation evidence is present. See [test selection](testing-strategy.md). Identify missing checks explicitly.
- [ ] `pnpm run factory:check` passes. Affected [feature entries](feature-map.json) match the implementation. Record each driver, observable outcome and counterexample. List rehearsals and unavailable product checks separately.

## Data and security

- [ ] The diff contains no secrets, no `.env` files and no real customer data.
- [ ] Logs contain no document content and no personal data.
- [ ] Migrations have been reviewed and follow expand–contract. None was run against a shared database without asking first.

## Docs and review

- [ ] The complete diff has been reviewed, and it contains no debug code and no unrelated changes.
- [ ] Each addition serves a criterion or regression. No speculative abstraction, duplicate business rule, new suppression or unapproved baseline change remains.
- [ ] The coordinator reviewed simple changes. Normal and critical work received independent review, plus security review for critical work and UX review for UI changes. Open blockers prevent publication. For a published change verify the actual PR checks on the latest revision.
- [ ] If commands, conventions or architecture changed, the matching rule file in `.claude/rules/`, `AGENTS.md` or `docs/` is updated.
- [ ] If the change is the best example yet of its kind, it is linked in the [reference list](reference-implementations.md) under the [selection rules](../.claude/rules/coding-standards.md#reference-implementations). The report says so.
- [ ] Each significant decision has an ADR in `docs/adr/`.
- [ ] For each recurring correction, the reviewer checked the [guard and regression test](corrections.json) or recorded the remaining gap. Implementation rationale lives in docs and tests.

## Report

End with:

- what changed
- the commands you ran, and their results
- what you did not verify
- the risks that remain
