# From a Linear spec to main in Verai

Use Linear for the approved behavior and delivery status, Figma for appearance, and GitHub for the implementation and proof. Start with one project for an outcome that needs several PRs. For a small change, a VER issue with a linked spec is enough.

**An architecture decision record (ADR) answers a different question.** A spec says what happens when someone submits an invalid email. [ADR 005](adr/005-forms-own-field-validity.md) explains why the form owns field validity across screens. Reuse that reasoning and check its decision status on your base branch. Write a new ADR only for a significant technical decision future changes should respect. A login page can use several existing ADRs and require zero new ones.

## 1. Set up the work in Linear

Open [Verai → Projects](https://linear.app/verai/team/VER/projects/all). Check for an existing project and related issues first. For this example choose **New project**, select team **Verai (VER)**, apply **SDD · Feature delivery** and name it **Passwordless sign-in**. Keep the overview short. Link the spec and track dependencies there.

All four [team templates](https://linear.app/verai/settings/teams/VER/templates) are optional. The links below open settings for maintenance. Apply the templates from the relevant creation screen.

| When                            | Template                                                                                                                          | What to keep there                                                        |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Several issues share an outcome | [SDD · Feature delivery](https://linear.app/verai/settings/teams/VER/templates/project/50a408ae-4d68-4e33-9607-465aeaf3961b/edit) | Goal, scope, order, owner and links                                       |
| Agree on behavior               | [SDD · Feature spec](https://linear.app/verai/settings/teams/VER/templates/document/9bbd87dc-764c-448d-8eee-548fa48a04d7/edit)    | One versioned document with examples and human decisions                  |
| Implement one reviewable change | [SDD · Delivery slice](https://linear.app/verai/settings/teams/VER/templates/issue/d0ab3476-03c1-4540-afe2-513bb606e38c/edit)     | Stable key, approved revision, relevant criterion IDs, blockers and proof |
| Existing behavior breaks        | [SDD · Regression](https://linear.app/verai/settings/teams/VER/templates/issue/43bacf5f-1532-4ca7-9d1b-50cd93fd0eb5/edit)         | Reproduction, violated criterion and regression test                      |

Use **one authoritative revision**. The [repo workflow](templates/feature-spec.md) accepts an approved Linear spec. A draft in [docs/specs](specs/_template.md) can be useful offline. Once approved in Linear, keep just a reference in Git if one is needed. Leave the broad [design document](https://linear.app/verai/document/verai-designdokument-354495db1d3c) as background. Its header calls it a draft and references a mirror source absent from this checkout. Resolve ownership before editing that document.

## 2. Draft the login spec

Create a [document inside the project](https://linear.app/docs/documents) with **SDD · Feature spec**. Use the following as a starting point. For help drafting, paste this prompt into Codex at the repo root. In Claude Code the equivalent entry point is `/fab-spec`. These prompts are separate steps. Changing a Linear status starts no agent.

> Follow .claude/skills/fab-spec/SKILL.md. Draft SPEC-LOGIN r1 inline for returning users. Compare design §7.4, Figma 2.1, the auth rules and the current scaffold. Include stable AC IDs, synthetic tests, counterexamples and decisions I need to make. Keep Linear and code unchanged.

### SPEC-LOGIN · Returning users can sign in · r1 · Draft

A returning user with a linked identity can reach an authorized destination and recover from an interrupted sign-in. Registration, invitation acceptance, changing memberships and configuring a second factor are separate flows. This example proposes **Alla projekt** as the destination, subject to approval and availability.

Use [2.1 Logga in](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=22-1392) at **1440 × 900**, desktop light. Also review [2.1b incomplete](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=68-8644), [2.1c unavailable](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=68-8701) and the separate [2.1f second step](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=110-14444). A frame is a reference. Record which states the owner approves.

| ID  | Given and when                                                                   | Expected observation                                                                                                                     | Proposed proof                                                                                                                                              |
| --- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | A signed-out visitor opens a protected URL                                       | They reach `/login` with “Välkommen tillbaka”, the approved methods and no password form. No protected content flashes.                  | Browser with an empty session, keyboard and frame comparison                                                                                                |
| AC2 | A returning user completes “Fortsätt med Microsoft” or “Fortsätt med Google”     | The session survives refresh. They reach the approved destination with unchanged access. A sign-in is audited.                           | Parameterized auth integration and browser round trip with synthetic linked work and personal accounts. Verify a project outside their access stays hidden. |
| AC3 | The user cancels or the provider fails                                           | The page distinguishes interruption from outage in Swedish and offers retry. No session, success message or raw provider detail appears. | Exercise both failures with a synthetic error marker. Reopen the protected URL and verify denial. Check sanitized logs.                                     |
| AC4 | A session succeeds but navigation fails                                          | The user sees Swedish recovery guidance without false confirmation or an unnecessary second login.                                       | Reject navigation after session creation, retry and check the destination.                                                                                  |
| AC5 | With email approved, the user submits `abc`                                      | No code is sent. A visible Swedish correction describes E-post when focus lands. Enter in the focused field announces the same error.    | Browser test of submit, focus timing, repeated Enter and accessibility tree                                                                                 |
| AC6 | With email approved, a returning user requests a code for `test@example.invalid` | Request alone grants no session. A valid code works once. Wrong, expired and reused codes leave a fresh browser signed out.              | Isolated auth integration with a test mail sink, controlled time and browser checks                                                                         |

**Decisions before implementation**

- Product owner chooses the included methods. §7.4 names Microsoft (`common`) and Google, including personal accounts. It labels email codes a proposal, while the [auth rules](../.claude/rules/auth.md) and Figma include them. Confirm AC5–6, email delivery approval, code states and retry policy. If deferred, record the decision and get a matching frame. Avoid dead controls.
- Product and design owners confirm the landing route, existing session, unlinked identities, second-step requirements, “Skapa konto” and footer destinations. Agree how existing accounts retain access when passwords go away. Confirm approved frames, copy and any narrower layouts.
- Engineering confirms the provider test setup, same-origin routing, sign-in audit, access checks and dependencies. A linked account grants no new membership. Keep real addresses, credentials, codes, customer content and raw traces out of shared artifacts.

## 3. Approve an exact revision

Review [Ready to implement](definition-of-ready.md). Resolve each material question, update the examples, and record the human decision, date and revision in Linear. For example, after resolving those questions, the owner can write “I approve SPEC-LOGIN r1, AC1–AC6, with the linked frames and decisions above.” Link the approval and the revision heading from each issue. If a criterion changes, preserve the approved text, draft r2, keep stable IDs and reapprove affected work. Pause any issue that conflicts with the new decision.

## 4. Turn the approved work into VER issues

> Follow fab-linear for [spec link and approved revision]. Draft locally only. Map every AC to a stable slice key, named owner, dependencies and public test. Flag any split that would break main.

One possible split assumes all six criteria were approved. AC2 and AC3 intentionally span the service and browser.

| Key             | Candidate issue and owner                                   | Proof before the next step                                                                                        |
| --------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `SPEC-LOGIN/s1` | Support linked Microsoft and Google accounts · auth service | AC2–3 at the service boundary. Check session, audit, failure and unchanged access. Keep current clients working.  |
| `SPEC-LOGIN/s2` | Support single-use email sign-in · auth service             | AC6 with isolated delivery. Depends on approved email handling and the shared session contract.                   |
| `SPEC-LOGIN/s3` | Deliver the Swedish sign-in page · web and auth             | Requires s1, plus s2 if email is included. Verify AC1–6 in the assembled flow, including AC4–5 and both failures. |

Only land a prerequisite separately if it works safely with current clients. Keep any incompatible server and web switch together. Put a compatible schema expansion first if needed. If a service prerequisite would expose unfinished sign-in, revise the split before issuing tickets.

In the project, create each [issue from a template](https://linear.app/docs/issue-templates) with **SDD · Delivery slice**. Or, after approval, explicitly authorize creation with this prompt.

> In workspace Verai, team VER, project [link], create only the approved slices for [revision link] using SDD · Delivery slice. Search by stable key and spec link including closed issues first. Preserve existing issues and status. Stop on ambiguous matches. Read back the keys, dependencies and URLs.

For the last slice, fill in the real links and blocker IDs in this example.

> **Deliver the Swedish sign-in page**
>
> SPEC-LOGIN/s3 · r1 · [approved revision and decision] · Blocked by [s1 and s2 issue IDs]
>
> Returning users can sign in and retry from /login. Leave account creation and membership changes outside this issue. Verify AC1–6 against 2.1, 2.1b and 2.1c. In particular, cancellation must leave a protected route inaccessible. Run web-auth, auth-readiness, affected component checks and the new full login flow. Attach synthetic screenshots and per-criterion results to the PR.

## 5. Start one issue from current main

Replace `VER-123` with the real issue ID and `ver-123-swedish-sign-in` with its lowercase ID and short English branch summary. Repeat steps 5–9 for each issue in dependency order. Read its comments, linked PRs including closed ones, blockers and approved revision first. Work in a clean checkout. If there are unrelated edits, use a separate worktree or finish that work first. Follow the [setup guide](../README.md#first-local-check) for dependencies.

```bash
git status --short --branch
git fetch origin
git switch --no-track -c ver-123-swedish-sign-in origin/main
git rev-parse HEAD
pnpm run factory:plan requirements coordination auth frontend figma security
pnpm run factory:verify list
pnpm run factory:verify show web-auth
pnpm run factory:verify show auth-readiness
VITE_SERVER_URL=http://localhost:3000 pnpm run quality
```

Record the base SHA and baseline failures. The plan previews roles. In Codex use the prompt below. In Claude Code run `/implement-feature VER-123 --local`. Both use one coordinator.

> Follow .claude/skills/implement-feature/SKILL.md for VER-123 in local mode. Read the issue, discussion, approved spec and frames. Check readiness and the baseline. Work test-first, verify each AC and its counterexample, obtain independent code, security and UX review and draft the PR locally. No commits, pushes, migrations, external writes or deployment.

## 6. Implement one criterion at a time

1. **RED** — For AC1, start signed out at a protected URL. Check that protected content never renders, the browser redirects to `/login` and “Välkommen tillbaka” and the approved actions appear by role. Also visit `/login` directly. Run `pnpm run test:web` if registered there. The [starting route](../apps/web/src/routes/login.tsx) opens sign-up. Record the actual failed assertion. A setup failure proves nothing.
2. **GREEN** — Make the smallest change that passes. Use `@verai/ui`, Swedish document language and light mode. Follow the [form rules](design-system.md) for AC5. Test validity and description at the moment focus arrives.
3. **Refactor and repeat** — Rerun the same test and neighboring tests. For AC3, try cancellation followed by a direct protected visit. Record the observed result per criterion in the [test plan](templates/test-plan.md).
4. **Integrate safely** — Plan auth changes before editing. Coordinate Better Auth, Hono and the web client. The target is same-origin `/auth/*` with HttpOnly, Secure, SameSite=Lax cookies. Retire scaffold password paths and cross-origin assumptions together with working replacements. Check native scaffold impact. Use `pnpm run auth:generate` after auth option changes and `pnpm run db:generate` for changed tables. Review generated changes. Applying a migration requires separate authorization.

## 7. Verify and review the final diff

```bash
pnpm run factory:verify run web-auth
pnpm run factory:verify run auth-readiness
pnpm run factory:verify run button
pnpm run factory:verify run input-field
VITE_SERVER_URL=http://localhost:3000 pnpm run quality
```

The current drivers cover synthetic web failures, service readiness and sanitized logging, and shared components. **None proves provider login.** Add the missing browser flow against the real apps and disposable database, update the [feature map and drivers](factory.md#keep-the-map-current), and run the new check. Record provider test-account results separately from simulated failures. Report missing evidence explicitly.

Compare synthetic screenshots from [localhost](http://localhost:3001/login) with the approved frames at matching sizes. Check keyboard, focus, 200% zoom, accessibility tree and manual screen-reader coverage. Use [fab-pr](../.claude/skills/fab-pr/SKILL.md) within the same workflow. Review all new and changed files against the [definition of done](definition-of-done.md). Independent code, security and UX reviewers check the final version. Reverify after changes.

## 8. Publish the feature branch and a draft PR

Once satisfied, give the agent this **separate instruction** or perform the same actions yourself. Use the [PR template](../.github/pull_request_template.md).

> For VER-123, confirm the remote, branch, approved scope and existing PRs. Stage only named task files. Inspect git diff --cached and git diff --cached --check. Commit the reviewed changes, verify the SHA, push only the feature branch with git push -u origin ver-123-swedish-sign-in and open one draft PR targeting main. Title it “Deliver the Swedish sign-in page (VER-123)”. Include Fixes VER-123, spec revision, AC results, checks, screenshots, reviews, gaps, recovery and risks. Report the URL and SHA. Do not merge or deploy.

Use `Part of VER-123` if work remains on that issue. Keep the PR in draft while evidence is missing. To inspect the current run, replace 456 with the PR number.

```bash
gh pr view 456 --json url,state,baseRefName,headRefOid,isDraft
gh pr checks 456 --json name,workflow,event,state,bucket
gh pr view 456 --json url,state,baseRefName,headRefOid,isDraft
```

## 9. Squash-merge and close the loop

Verify the same head SHA before and after the checks, target `main`, and require **Quality / verify** on `pull_request` with `SUCCESS` plus all required checks. Mark ready once the evidence is complete. Resolve review threads and recheck the latest commit. **You** choose **Squash and merge** in GitHub and delete the merged branch. The [Git workflow](../.claude/rules/git-workflow.md) reserves merging for a human and prohibits direct pushes to main.

Confirm the merged commit on main. Check that the VER issue links to the PR and closed as intended. If automation is absent, update it manually. Only close the project once all approved criteria have evidence. Check deployment status separately from the merge.
