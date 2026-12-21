# CLAUDE.md

@AGENTS.md

## Claude Code

- **Where instructions go:** rules live as one file per topic in `.claude/rules/`. A file without `paths:` loads in every session; one with `paths:` loads when you work on matching files. Put a new rule in the file for its topic. A new rule file also needs a row in the rule table in `AGENTS.md`, so other tools find it. Product rules, commands and the workflow stay in `AGENTS.md`. Personal preferences go in `CLAUDE.local.md`, which is gitignored.
- **Plan mode:** use it before you change `packages/auth`, `packages/db/src/schema` or any `.env.schema`, and before any change that touches both the auth service and the backend.
- **Linear:** for a live VER issue use Linear MCP to read the issue and comments before planning. For offline drafts and rehearsals use only supplied or local sources. The design doc is about 140k characters, so read only the section you need.

## Coordinating work

Use the matching entry point in AGENTS.md for the requested task. For a full VER implementation invoke `implement-feature` through Skill so its workflow guard is active. The main session owns scope, delegation, external tools and Git. A specialist completes only the assigned phase. Answer routine questions directly. Use the [risk levels](docs/factory.md#choose-the-workflow) for edits.

For implementation preview the roles with `pnpm run factory:plan` and the applicable fixed labels below. Never interpolate issue text into a command. The preview makes no agent calls. Use Agent to delegate the indicated phases automatically. The main session handles simple work directly. Reclassify when scope changes.

| When                                                                          | Label and handoff                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation, spelling or descriptive metadata only                          | Use `simple` alone for focused checks. `normal` is the default. `critical` requires security review.                                                                                                              |
| AI or database changes                                                        | `ai` or `database` selects backend and security specialists                                                                                                                                                       |
| Spec, backlog or unclear criteria                                             | `requirements` selects `product-owner` for proposed criteria and unresolved decisions                                                                                                                             |
| Cross-module design or contract                                               | `architecture` selects `architect`. Use `api`, `auth` or `migration` for a server contract, which also adds backend and security specialists                                                                      |
| Several dependent slices                                                      | `coordination` selects `team-lead` to check order and file ownership. The main session still delegates                                                                                                            |
| New behavior or bug                                                           | `test-engineer` establishes RED first. Use `refactor` for green characterization of unchanged behavior                                                                                                            |
| Production code                                                               | `backend` selects `backend-developer`. `frontend`, `figma` or `composition` selects `frontend-developer`. Shared component APIs and cross-stack work also need the architect. Pure domain changes use `developer` |
| Implemented change                                                            | `code-reviewer` independently checks the current diff. Frontend changes also need `ux-reviewer`                                                                                                                   |
| Access, customer data, AI, uploads, external input, integrations, hooks or CI | `security` adds `security-reviewer`. Use `dependency` for both architecture and security reviews                                                                                                                  |

The `invoice` label adds the invoice rehearsal to the verification plan. Combine it with the relevant implementation labels. Follow [verify-verai](.claude/skills/verify-verai/SKILL.md) for the applicable feature IDs. Review the [corrections](docs/corrections.json) before delegation and check for missing entries during handoff.

Send each role only the relevant criteria, rules, sanitized evidence, permitted paths and expected deliverable. Use one writer at a time. Agree the contract before server and client work. Supply read-only reviewers with the actual diff and results, including local renderings for UX. Recheck their findings and request fresh review after changes. Report missing specialists and withhold publication if required evidence is absent.

The existing Superpowers preloads support TDD and verification. If installed, use `superpowers:systematic-debugging` for unexpected failures and `superpowers:receiving-code-review` for proposed corrections. Local rules cover the same steps when a plugin is unavailable. Avoid competing planning, worktree, delegation or publishing workflows. Never infer that a method ran from a preload or a plan.
