# Reference implementations

Use the [selection and maintenance rules](../.claude/rules/coding-standards.md#reference-implementations) before adding or replacing an example.

- A factory verification driver is [verifyStorybook](../scripts/quality/factory-checks.ts). It matches each registered story and interaction test to its Chromium project before reporting a pass.
- a check in `review`, with its calculation trail and unit tests: none yet
- a term type in the `agreements` registry: none yet
- an endpoint in `api` that calls a module's `api.py`, with its isolation tests: none yet
- a port with its adapter and the fake that tests use, such as object storage: none yet
- a Temporal workflow with its activities and replay test: none yet
- an Alembic migration, as an expand step: none yet
- a screen in `apps/web` with its loading, empty and error states: none yet
- a component in `packages/ui`: none yet
