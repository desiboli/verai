---
name: fab-pr
description: Independently review a Verai diff against its criteria and prepare PR text, with publication only when the user requests it.
---

Use the [definition of done](../../../docs/definition-of-done.md), [Git rules](../../rules/git-workflow.md) and [PR template](../../../.github/pull_request_template.md).

Review the [feature map](../../../docs/feature-map.json) and [suite registry](../../../docs/feature-suites.json) against the changed behavior. Require explicit review of removed coverage. For normal and critical work ask the independent reviewer to replay the counterexample, inspect the [correction records](../../../docs/corrections.json) and flag missing guards. Link [verification evidence](../verify-verai/SKILL.md) by feature and criterion. Keep a rehearsal out of the verified product results.

1. Confirm the base, approved scope and current revision. Inspect the whole change, including staged, unstaged and new files. Exclude unrelated user work from the proposed PR. Follow the [risk levels](../../../docs/factory.md#choose-the-workflow). Simple changes require focused checks and self-review. For normal and critical changes run `pnpm run quality` and all applicable checks outside it. Report missing evidence separately.
2. For normal and critical changes give `code-reviewer` the criteria, sanitized diff and real results. Include `security-reviewer` for all critical changes and `ux-reviewer` for UI. Reuse an independent review only for the same version. Check findings against the actual code. Require a concrete counterexample, file and line for a blocker. Reverify and request review after fixes.
3. Produce English draft text locally. If a review, applicable check or criterion is missing, mark the gap. A self-review cannot replace a required independent review. A review-only request never authorizes fixes.
4. Only the main session may publish, within explicit user authorization. Recheck requirements, remote, base, feature branch and linked PRs including closed ones. Avoid duplicate PRs. Stage only named task files and inspect `git diff --cached` and `git diff --cached --check`. Verify the exact commit before pushing. Create a draft, preserving manual text on any requested update. After a timeout read back before retrying.
5. On a published PR, read the repo, number, state, head SHA and base before and after `gh pr checks <number> --json name,workflow,event,state,bucket`. Require `Quality` / `verify` with event `pull_request` and state `SUCCESS`, plus all required checks. A changed head invalidates prior results. Missing, skipped, pending or failed checks leave it a draft. Report verified URL, SHA and status. Never merge or deploy.
