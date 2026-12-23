# 004 — Verify features and prevent repeated mistakes in the factory

Local implementation · Requested by the user · Developer workflow · Extends [ADR 001](001-local-verification.md)

## Context

A clean build leaves questions about which behaviors ran, what a reviewer can reproduce and how corrections survive the next session. The scaffold has no invoice review path. A synthetic example must never certify that path.

## Decision

Use a versioned feature map, a registry of test files and fixed runners in reviewed code. Each ID identifies the boundary under test. Keep synthetic rehearsals separate from product runs and fail unavailable runs. A correction points to its prevention mechanism and regression test. The shared quality command checks the map, the registry and the corrections, and enforces the source comment ban requested by the user. Rationale belongs in documentation and behavior belongs in executable tests.

Storing commands in the map would allow an edit to documentation to choose what a process executes. The first version therefore had one driver in code per feature. Since 2026-12-22 the [suite registry](../feature-suites.json) lists the test files of each feature as data, so a new suite needs no new driver. The registry accepts only test file paths that the map also lists, and [the runners](../../scripts/quality/factory-checks.ts) alone choose executables, projects and options. The tooling check, backend health check and invoice rehearsal keep fixed drivers. A diff-only comment rule would need Git history and would leave existing workarounds for agents to copy. Scan the current sources with language parsers instead.

## Consequences

The [factory guide](../factory.md) defines maintenance steps and evidence limits. Updating features requires updating their entry and registered test files. Adding a test file needs no extra approval, while the file hook asks before coverage is removed. Reviewers still check that the entry matches reality and the guard catches the reported failure. The [engineering notes](../engineering-notes.md) preserve implementation rationale removed from source. Revisit the rule if a tool requires a new directive. Keep exemptions narrow and tested.
