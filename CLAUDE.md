# Project Instructions

## Project purpose

Describe the product, its users and business goals.

## Technology stack

- TypeScript with strict mode
- React
- PostgreSQL
- Vitest
- Playwright
- Storybook

## Architecture

Read docs/architecture.md before structural changes.
Keep business logic independent of UI and infrastructure.
Reuse established project patterns.

## Development workflow

1. Read the specification and acceptance criteria.
2. Investigate existing implementation patterns.
3. Identify affected code and dependencies.
4. Write a failing test before changing behavior.
5. Implement the smallest correct solution.
6. Refactor while keeping tests green.
7. Run all relevant quality checks.
8. Review the complete diff.
9. Update documentation when necessary.

## Code quality

- Prefer explicit and readable code.
- Use meaningful domain-specific names.
- Avoid unnecessary abstractions.
- Avoid explicit any.
- Handle errors deliberately.
- Validate external input.
- Never silently suppress errors.
- Reuse existing components and utilities.

## Testing

Follow RED → GREEN → REFACTOR.

Never weaken tests to make a build pass.
Never claim that unexecuted tests have passed.

## Design

Use the approved design system.
Use existing components and semantic tokens.
Follow docs/design-system.md.

## Commands

- pnpm run lint
- pnpm run typecheck
- pnpm test
- pnpm run build
- pnpm run verify

## Completion criteria

Follow docs/definition-of-done.md.

Report implementation, verification results,
remaining risks and anything not verified.