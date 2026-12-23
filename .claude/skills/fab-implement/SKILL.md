---
name: fab-implement
description: Implement a bounded local Verai spec, behavior change, bug fix or refactor with test-first evidence. Use implement-feature for a full VER ticket.
---

Use [readiness](../../../docs/definition-of-ready.md), [test selection](../../../docs/testing-strategy.md) and the applicable rules. When called as a phase, keep the parent scope, base and mode. For a standalone task inspect the working tree, baseline and relevant reference first. Only the main session delegates.

First select the [risk level](../../../docs/factory.md#choose-the-workflow). For simple work the main session edits directly, checks the affected links, commands or metadata, runs the relevant focused checks and reviews the diff. Report the scope and evidence. Stop there unless publishing was requested. Escalate as soon as the work exceeds that scope. For normal and critical work follow the full sequence below.

1. Map one criterion to a public observation. Use `pnpm run factory:verify show <id>` to check the path and prior corrections for each affected feature. For a bug reproduce it and trace the first wrong value. Use `test-engineer` for tests and synthetic fixtures only. For a pure refactor run characterization tests before and after and skip the RED step. For documentation alone check factual claims, commands and links, then go to review.
2. **RED** — Run the focused test against unchanged production code. Inspect the test diff and confirm the expected failure yourself. Record test name, command, expected and actual observation. Fix setup errors first. If it already passes, check whether the behavior exists or the test misses it. Never manufacture failure.
3. **GREEN** — Give the responsible developer the verified test and a narrow set of production files. Implement just the missing behavior. Rerun the same test and neighboring tests. Return a faulty test to its author with evidence. Never relax expectations, gates or baselines for a pass.
4. **REFACTOR** — Remove unnecessary branches and abstractions. Check domain names and the boundary between pure decisions and I/O. Run the tests again. Repeat per criterion. When a product rule is at stake include a negative test that would catch a plausible wrong implementation.
5. Follow [verify-verai](../verify-verai/SKILL.md). Update the map with the behavior. For corrections, reproduce the error, choose the strongest practical prevention and record its regression test using the [factory guide](../../../docs/factory.md). Include the observed outcome and limitations in the handoff.
6. For UI follow [fab-ui](../fab-ui/SKILL.md) before editing and after rendering. For standalone delivery finish with the checks and review in [fab-pr](../fab-pr/SKILL.md). Keep work local.
