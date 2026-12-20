# 004 — Verify features and prevent repeated mistakes in the factory

Local implementation · Requested by the user · Developer workflow · Extends [ADR 001](001-local-verification.md)

## Context

A clean build leaves questions about which behaviors ran, what a reviewer can reproduce and how corrections survive the next session. The scaffold has no invoice review path. A synthetic example must never certify that path.

## Decision

Use a versioned feature map and fixed local drivers. Each ID identifies the boundary under test. Keep synthetic rehearsals separate from product runs and fail unavailable runs. A correction points to its prevention mechanism and regression test. The shared quality command checks both catalogs and enforces the source comment ban requested by the user. Rationale belongs in documentation and behavior belongs in executable tests.

Storing commands in the map would allow an edit to documentation to choose what a process executes. Validating against registered IDs keeps command selection in reviewed code. A diff-only comment rule would need Git history and would leave existing workarounds for agents to copy. Scan the current sources with language parsers instead.

## Consequences

The [factory guide](../factory.md) defines maintenance steps and evidence limits. Updating features requires updating their entry. Reviewers still check that the entry matches reality and the guard catches the reported failure. The [engineering notes](../engineering-notes.md) preserve implementation rationale removed from source. Revisit the rule if a tool requires a new directive. Keep exemptions narrow and tested.
