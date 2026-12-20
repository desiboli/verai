---
name: fab-linear
description: Break an approved Verai spec into testable Linear issues for team VER or prepare a local backlog draft.
---

Use the [issue template](../../../docs/templates/linear-issue.md). Preserve spec revision and criterion IDs. A draft can be decomposed locally if its assumptions remain labeled.

1. Ask `product-owner` for slices that each leave the app working. Give each a stable key such as `SPEC-014/s1` independent of revision. Map every criterion to a slice, record real blockers and identify intentional overlaps. Have `team-lead` check order when contracts or files overlap.
2. Return local drafts by default. For local-only work skip external calls. Only publish when the user explicitly requests it, the revision is approved, and the workspace and VER team are confirmed.
3. Before any write, search the target team by stable key and spec link, including closed issues. Check exact matches and linked issues. An incomplete search or ambiguous match blocks the write. Keep manual fields and status intact. Only update agreed fields when requested. Never reopen automatically.
4. Read back the issue after a write or timeout before considering a retry. Report each key as drafted, created, updated, unchanged or blocked, with verified links when available. Leave implementation, approval and status transitions to their owners.
