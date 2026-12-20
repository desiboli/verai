# Git workflow

Keep `main` ready to release. The deployment plan in design doc §7.17 calls for automatic staging from `main` and approved production releases. The repository's quality workflow performs checks only. Merge criteria are in `docs/definition-of-done.md`, and exclusions from Git are in `security.md`.

## Branches

- `main` is the only long-lived branch. Every change reaches it through a pull request, so never commit or push to `main` directly. There are no `develop`, release or environment branches.
- Make one branch per Linear issue, from an up-to-date `main`. Name it after the issue id and a short English summary in kebab-case: `ver-123-hourly-rate-check`. The id links the branch and its pull request to the issue in Linear. Work without an issue, such as a typo fix, gets a short English name with no id: `fix-readme-typo`.
- Keep a branch short-lived, a few days at most, so it doesn't drift from `main`. Update it by rebasing onto `main`, not by merging `main` into it.
- Delete the branch once its pull request is merged.

## Commits

- Write commit messages in English, like the code, with the domain names from `coding-standards.md`: a finding is never an issue or a deviation.
- The subject says what the commit does, in the imperative, in at most 72 characters and with no period at the end: `Add hourly rate check for cost-plus invoices`. When the reason isn't clear from the diff, add a body after a blank line, and cite the design doc section or ADR behind the decision.
- Make each commit one coherent step. Keep formatting, renames and moved files out of commits that change behavior, so the reviewer sees what really changed.
- Commit what belongs together in the same commit: a lockfile with its manifest (`pnpm-lock.yaml` with `package.json`, `uv.lock` with `pyproject.toml`), and a regenerated file with the change that caused it, such as `packages/db/src/schema/auth.ts` and its migration after an auth config change. Generated files that git ignores, such as `routeTree.gen.ts` and each `src/env.ts`, stay out.
- Never commit a secret, an `.env` file, real customer data, or build output and caches such as `dist/` and `__pycache__/` (`security.md`).
- No pre-commit hook runs yet: `vite.config.ts` has a `staged` block, but no hook calls it. Until one does, run the checks yourself before you push. Once there is a hook, never skip it with `--no-verify` or `VP_GIT_HOOKS=0`.

## Pull requests

- Open one pull request per issue, and keep it to one concern, small enough to review in one sitting. Split larger work into pull requests that each leave `main` working, such as a migration first and then the code that uses it.
- The title becomes the commit subject on `main`, so write it like one and end it with the issue id: `Add hourly rate check for cost-plus invoices (VER-123)`. The commit on `main` then points back to the issue.
- Write the description in English, with:
  - what changed and why, in a few sentences
  - `Fixes VER-123`, which closes the issue when the pull request merges, or `Part of VER-123` when the issue needs more pull requests
  - the report from `docs/definition-of-done.md`: the commands you ran and their results, what you did not verify, and the risks that remain
  - for a UI change, a screenshot from http://localhost:3001 that shows synthetic data only
- Never put customer data, document text, personal data or a secret in a branch name, a commit message, a pull request or its screenshots (`security.md`).
- Open the pull request as a draft while the work goes on, and mark it ready for review when the definition of done holds.
- Before asking for review, read the whole diff. Remove debug code, code comments and unrelated changes. Track outstanding work in Linear (`coding-standards.md`).

## Changes that need more

- **Migrations** follow expand–contract (`database.md`). A migration may share a pull request with code only if it also works with the code running now. The contract step, which drops the old shape, comes in a later pull request, once production no longer runs code that uses it. Say in the description which step it is.
- **The API contract:** a change to FastAPI's OpenAPI and the regenerated TypeScript client go in the same pull request, so the contract test stays green (`testing.md`).
- **Temporal workflows:** a change to workflow code passes replay of the saved histories (`testing.md`).
- **AI:** a change of model, prompt or Docling version needs the full evaluation to pass, and its result goes in the description (`testing.md`).
- **Dependencies** are updated in their own pull request. Code changes go in it only when the update needs them.

## Merging

- Merge with squash, so each pull request becomes one commit on `main`. Don't use merge commits or rebase merges.
- Merge only when the checks pass and every review comment is resolved. The GitHub Actions workflow `Quality` runs `pnpm run quality` in the `verify` job. Confirm success for the current PR revision and report any separate required checks. A local pass alone cannot confirm CI.
- Never force-push to `main` or rewrite its history. On your own branch, push a rebase with `git push --force-with-lease`, never `--force`.
- Undo a merged change with a revert, in a pull request of its own. A migration that has run is never reverted: roll forward with a new one (`database.md`).

## Agents

- Commit, push and open a pull request only when the user asks. Never merge a pull request: the user does that.
- If you are on `main` when asked to commit, create a branch first.
- Stage files by name, never with `git add -A` or `git add .`, and read the staged diff before you commit, so a stray file or an `.env` can't slip in.
- Ask before any command that throws away work or rewrites history: `reset --hard`, `clean`, `checkout -- .`, `restore .`, `branch -D`, or any force push, even with `--force-with-lease`.
