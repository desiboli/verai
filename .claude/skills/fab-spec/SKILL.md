---
name: fab-spec
description: Draft, revise or review a Verai feature specification from an idea before creating Linear issues.
---

Use the user's request, [spec template](../../../docs/specs/_template.md) and [readiness checklist](../../../docs/definition-of-ready.md). A review returns gaps and proposed corrections only.

1. Find any existing spec, linked VER issue, decision and implementation. Check the relevant design section. Keep proposals separate from confirmed behavior and name any unavailable source.
2. Have `product-owner` challenge the scope and examples. Preserve stable spec and criterion IDs. Keep the smallest useful slice that a reviewer can verify. Include the actor, synthetic input, observable result and one counterexample for each critical rule. For example, distinguish a missing time report from one that cannot be read reliably.
3. Link the affected module, access rules, tests and Figma nodes where relevant. Identify conflicting sources and the decision each conflict requires.
4. Save the requested draft under `docs/specs/` with revision and status, or return it inline when requested. An agent cannot approve a revision. Report what is ready and which criteria are blocked. Leave Linear and product code unchanged.
