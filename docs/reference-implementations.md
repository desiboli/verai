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
- A component in `packages/ui` is [Notice](../packages/ui/src/components/notice.tsx). It maps the tones of a Figma component set to typed values and tokens, and its [stories](../apps/storybook/src/components/notice.stories.tsx) and [tests](../apps/storybook/src/components/notice.test.tsx) check it against the [Figma reference](../apps/storybook/src/components/notice.reference.ts) and real input. `attempt` is specific to a live region, so don't copy it to other components.
