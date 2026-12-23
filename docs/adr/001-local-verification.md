# 001 — Run the same quality checks locally and in CI

Proposed for review · Developer workflow · Design sections 7.16 and 7.17

## Context

The scaffold has two language ecosystems and several agent clients. Instructions can guide a review, but a missing test suite or invalid dependency must also fail when the contributor works outside Claude Code.

## Decision

Use `pnpm run quality` as the entry point in GitHub Actions and for normal and critical changes in development. Keep Vite+, Vitest, uv, Ruff, Pyright, import-linter and pytest in their existing toolchains. Separate app-specific checks remain where the evidence is produced. Keeping distinct local and CI command lists would make it easier for one to miss a check.

Since 2026-12-22 the [risk level](../factory.md#choose-the-workflow) decides the local work. The first version made no distinction by risk. A `simple` change now runs focused checks and leaves the full gate to CI. A `critical` change adds a security review. Every merge still needs the full gate, so a level set too low can miss a review or a check outside the gate, such as an AI evaluation, but no check in the gate. The coordinator therefore classifies the actual diff before starting and again before handoff.

Claude's hooks provide feedback during edits. They ask for review of changes to the quality scripts, policy and dependencies, but they don't see shell commands and don't replace the gate. The project workflows prepare local results by default. Publication stays under the user's control.

## Consequences

The shared gate requires both toolchains. A passing run establishes only what the current suites cover. Reviewers still need criterion-level evidence and must inspect changes to checks. GitHub must separately require the job on the protected branch. Revisit job splitting if measured run time or a new protected evaluation environment calls for it.
